using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Showtimes.Dtos;
using CineX.Application.Showtimes.Interfaces;
using CineX.Application.Showtimes.Services;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Showtimes;

public sealed class ShowtimeManagementService(CinemaDbContext db) : IShowtimeManagementService
{
    public async Task<IReadOnlyList<MovieOptionDto>> GetMovieOptionsAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Movies.AsNoTracking()
            .Where(m => m.Status == MovieStatuses.Active && m.Duration != null)
            .OrderBy(m => m.Title)
            .Select(m => new { m.Id, m.Title, m.Duration, m.Poster })
            .ToListAsync(cancellationToken);
        return rows.Select(m => new MovieOptionDto(m.Id, m.Title ?? "", (int)m.Duration!.Value.TotalMinutes, m.Poster)).ToList();
    }

    public async Task<OperationResult<WeekScheduleDto>> GetWeekAsync(int roomId, DateOnly? weekStart, CancellationToken cancellationToken)
    {
        var room = await db.Rooms.AsNoTracking().Include(r => r.Cinema).FirstOrDefaultAsync(r => r.Id == roomId, cancellationToken);
        if (room is null) return Errors.NotFound("Không tìm thấy phòng chiếu.");

        var start = ShowtimePolicy.WeekStartOf(weekStart ?? DateOnly.FromDateTime(DateTime.Today));
        var from = start.ToDateTime();
        var to = from.AddDays(7);
        var showtimes = await Query(db.Showtimes.Where(s => s.RoomId == roomId && s.Date >= from && s.Date < to), cancellationToken);
        return new WeekScheduleDto(room.Id, room.Name, room.Cinema?.Name, start, showtimes);
    }

    public async Task<OperationResult<CreateShowtimesResult>> CreateAsync(CreateShowtimeRequest request, CancellationToken cancellationToken)
    {
        var roomStatus = await db.Rooms.Where(r => r.Id == request.RoomId).Select(r => new { r.Status }).FirstOrDefaultAsync(cancellationToken);
        if (roomStatus is null)
            return Errors.Field("roomId", "Phòng chiếu không tồn tại.");
        if (!RoomStatuses.IsActive(roomStatus.Status))
            return Errors.Conflict("Phòng chiếu đang tạm ngưng hoạt động, không thể xếp suất mới.", "room_inactive");
        var (movie, error) = await LoadMovieAsync(request.MovieId!.Value, cancellationToken);
        if (error is not null) return error;

        var date = request.Date!.Value.ToDateTime();
        var start = request.StartTime!.Value.ToTimeSpan();
        var duration = ShowtimePolicy.ScreeningLength(movie!.Duration!.Value);
        error = CheckTiming(date, start, duration);
        if (error is not null) return error;

        var sameDay = await SameDayAsync(request.RoomId, date, null, cancellationToken);
        if (sameDay.Any(s => ShowtimePolicy.Overlaps(start, start + duration, s.StartTime!.Value, s.EndTime!.Value)))
            return Errors.Conflict("Khung giờ này trùng với một suất chiếu khác trong phòng.", "showtime_overlap");

        var created = new List<Showtime>();
        var skipped = 0;
        var current = start;
        do
        {
            var end = current + duration;
            if (!ShowtimePolicy.FitsInDay(current, duration)) break;
            if (sameDay.Any(s => ShowtimePolicy.Overlaps(current, end, s.StartTime!.Value, s.EndTime!.Value)))
            {
                skipped++;
            }
            else
            {
                var showtime = new Showtime { RoomId = request.RoomId, MovieId = movie.Id, Date = date, StartTime = current, EndTime = end };
                created.Add(showtime);
                sameDay.Add(showtime);
            }
            current = end + ShowtimePolicy.CleaningGap;
        }
        while (request.AutoFill);

        db.Showtimes.AddRange(created);
        await db.SaveChangesAsync(cancellationToken);
        var ids = created.Select(s => s.Id).ToList();
        var dtos = await Query(db.Showtimes.Where(s => ids.Contains(s.Id)), cancellationToken);
        return new CreateShowtimesResult(created.Count, skipped, dtos);
    }

    public async Task<OperationResult<ShowtimeDto>> UpdateAsync(int id, UpdateShowtimeRequest request, CancellationToken cancellationToken)
    {
        var showtime = await db.Showtimes.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (showtime is null) return Errors.NotFound("Không tìm thấy suất chiếu.");
        if (await HasBookingsAsync(id, cancellationToken))
            return Errors.Conflict("Suất chiếu đã có vé được bán nên không thể thay đổi.", "showtime_has_bookings");

        var (movie, error) = await LoadMovieAsync(request.MovieId!.Value, cancellationToken);
        if (error is not null) return error;
        var date = request.Date!.Value.ToDateTime();
        var start = request.StartTime!.Value.ToTimeSpan();
        var duration = ShowtimePolicy.ScreeningLength(movie!.Duration!.Value);
        error = CheckTiming(date, start, duration);
        if (error is not null) return error;

        var sameDay = await SameDayAsync(showtime.RoomId!.Value, date, id, cancellationToken);
        if (sameDay.Any(s => ShowtimePolicy.Overlaps(start, start + duration, s.StartTime!.Value, s.EndTime!.Value)))
            return Errors.Conflict("Khung giờ này trùng với một suất chiếu khác trong phòng.", "showtime_overlap");

        showtime.MovieId = movie.Id;
        showtime.Date = date;
        showtime.StartTime = start;
        showtime.EndTime = start + duration;
        await db.SaveChangesAsync(cancellationToken);
        return (await Query(db.Showtimes.Where(s => s.Id == id), cancellationToken))[0];
    }

    public async Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken)
    {
        var showtime = await db.Showtimes.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (showtime is null) return Errors.NotFound("Không tìm thấy suất chiếu.");
        if (await HasBookingsAsync(id, cancellationToken))
            return Errors.Conflict("Suất chiếu đã có vé được bán nên không thể xoá.", "showtime_has_bookings");
        db.Showtimes.Remove(showtime);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    private async Task<(Movie?, OperationError?)> LoadMovieAsync(int movieId, CancellationToken cancellationToken)
    {
        var movie = await db.Movies.AsNoTracking().FirstOrDefaultAsync(m => m.Id == movieId, cancellationToken);
        if (movie is null || movie.Status != MovieStatuses.Active)
            return (null, Errors.Field("movieId", "Phim không tồn tại hoặc đã ngừng chiếu."));
        if (movie.Duration is null || movie.Duration <= TimeSpan.Zero)
            return (null, Errors.Field("movieId", "Phim chưa có thời lượng; hãy cập nhật phim trước."));
        return (movie, null);
    }

    private static OperationError? CheckTiming(DateTime date, TimeSpan start, TimeSpan duration)
    {
        if (date.Date + start <= DateTime.Now) return Errors.Field("startTime", "Không thể xếp suất chiếu trong quá khứ.");
        if (!ShowtimePolicy.FitsInDay(start, duration))
            return Errors.Field("startTime", "Suất chiếu phải kết thúc trước 23:59 cùng ngày.");
        return null;
    }

    private Task<List<Showtime>> SameDayAsync(int roomId, DateTime date, int? excludeId, CancellationToken cancellationToken)
        => db.Showtimes.Where(s => s.RoomId == roomId && s.Date == date && s.Id != excludeId
            && s.StartTime != null && s.EndTime != null).ToListAsync(cancellationToken);

    private Task<bool> HasBookingsAsync(int showtimeId, CancellationToken cancellationToken)
        => db.Bookings.AnyAsync(b => b.ShowtimeId == showtimeId, cancellationToken);

    private static async Task<List<ShowtimeDto>> Query(IQueryable<Showtime> showtimes, CancellationToken cancellationToken)
    {
        var rows = await showtimes.AsNoTracking().OrderBy(s => s.Date).ThenBy(s => s.StartTime)
            .Select(s => new
            {
                s.Id, s.MovieId, Title = s.Movie!.Title, s.Movie.Poster, s.RoomId, RoomName = s.Room!.Name, s.Date,
                s.StartTime, s.EndTime,
                Booked = s.Bookings.Where(b => !BookingStatuses.CanceledValues.Contains(b.Status))
                    .SelectMany(b => b.BookingSeatsDetails).Count(),
            })
            .ToListAsync(cancellationToken);
        return rows.Select(s => new ShowtimeDto(s.Id, s.MovieId, s.Title, s.Poster, s.RoomId, s.RoomName,
            s.Date!.Value.ToDateOnly(), s.StartTime.ToTimeOnly(), s.EndTime.ToTimeOnly(), s.Booked)).ToList();
    }
}

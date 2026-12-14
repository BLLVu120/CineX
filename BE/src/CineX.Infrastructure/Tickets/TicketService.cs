using Microsoft.EntityFrameworkCore;
using CineX.Application.Bookings.Dtos;
using CineX.Application.Common;
using CineX.Application.Tickets.Dtos;
using CineX.Application.Tickets.Interfaces;
using CineX.Domain.Common;
using CineX.Infrastructure.Bookings;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Tickets;

public sealed class TicketService(CinemaDbContext db) : ITicketService
{
    /// <summary>Cho phép soát vé từ 60 phút trước giờ chiếu.</summary>
    private static readonly TimeSpan EarlyCheckIn = TimeSpan.FromMinutes(60);

    public async Task<OperationResult<TicketLookupDto>> LookupAsync(string ticketCode, CancellationToken cancellationToken)
    {
        var code = ticketCode.Trim().ToUpperInvariant();
        var detail = await BookingQueries.LoadDetailAsync(db, b => b.TicketCode == code, cancellationToken);
        if (detail is null) return Errors.NotFound($"Không tìm thấy vé có mã {code}.", "ticket_not_found");
        var (can, reason) = Evaluate(detail);
        return new TicketLookupDto(detail, can, reason);
    }

    public async Task<OperationResult<TicketLookupDto>> CheckInAsync(string ticketCode, CancellationToken cancellationToken)
    {
        var lookup = await LookupAsync(ticketCode, cancellationToken);
        if (!lookup.IsSuccess) return lookup;
        if (!lookup.Value!.CanCheckIn) return Errors.Conflict(lookup.Value.Reason!, "check_in_not_allowed");

        var booking = await db.Bookings.FirstAsync(b => b.Id == lookup.Value.Booking.Id, cancellationToken);
        booking.Status = BookingStatuses.Confirmed;
        await db.SaveChangesAsync(cancellationToken);
        return await LookupAsync(ticketCode, cancellationToken);
    }

    public async Task<StaffTodayDto> GetTodayAsync(CancellationToken cancellationToken)
    {
        var today = DateTime.Today;
        var showtimes = await db.Showtimes.AsNoTracking().Where(s => s.Date == today)
            .OrderBy(s => s.StartTime)
            .Select(s => new
            {
                s.Id, Title = s.Movie!.Title, CinemaName = s.Room!.Cinema!.Name, RoomName = s.Room.Name, s.StartTime, s.EndTime,
                Booked = s.Bookings.Where(b => b.Status == BookingStatuses.Pending || b.Status == BookingStatuses.Confirmed)
                    .SelectMany(b => b.BookingSeatsDetails).Count(),
                CheckedIn = s.Bookings.Where(b => b.Status == BookingStatuses.Confirmed).SelectMany(b => b.BookingSeatsDetails).Count(),
                Bookings = s.Bookings.Count(b => b.Status == BookingStatuses.Pending || b.Status == BookingStatuses.Confirmed),
                CheckedInBookings = s.Bookings.Count(b => b.Status == BookingStatuses.Confirmed),
            })
            .ToListAsync(cancellationToken);
        var now = DateTime.Now.TimeOfDay;
        var upcoming = showtimes.Where(s => s.EndTime >= now)
            .Select(s => new TodayShowtimeDto(s.Id, s.Title, s.CinemaName, s.RoomName, s.StartTime.ToTimeOnly(),
                s.EndTime.ToTimeOnly(), s.Booked, s.CheckedIn))
            .ToList();
        return new StaffTodayDto(showtimes.Count, showtimes.Sum(s => s.Bookings), showtimes.Sum(s => s.CheckedInBookings), upcoming);
    }

    private static (bool, string?) Evaluate(BookingDetailDto detail)
    {
        switch (detail.Status)
        {
            case BookingStatuses.Confirmed: return (false, "Vé đã được soát trước đó.");
            case BookingStatuses.Expired: return (false, "Vé đã hết hạn (suất chiếu đã kết thúc).");
            case BookingStatuses.Canceled: return (false, "Vé đã bị huỷ.");
        }
        if (detail.ShowDate is { } date && detail.StartTime is { } start
            && date.ToDateTime(start) - EarlyCheckIn > DateTime.Now)
            return (false, $"Chưa đến giờ soát vé (mở từ {start.Add(-EarlyCheckIn):HH\\:mm} ngày {date:dd/MM/yyyy}).");
        return (true, null);
    }
}

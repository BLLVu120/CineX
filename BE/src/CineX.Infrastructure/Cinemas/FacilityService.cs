using Microsoft.EntityFrameworkCore;
using CineX.Application.Cinemas.Dtos;
using CineX.Application.Cinemas.Interfaces;
using CineX.Application.Common;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Cinemas;

public sealed class FacilityService(CinemaDbContext db) : IFacilityService
{
    public async Task<IReadOnlyList<CinemaDto>> GetCinemasAsync(CancellationToken cancellationToken)
        => await db.Cinemas.AsNoTracking().OrderBy(c => c.Name)
            .Select(c => new CinemaDto(c.Id, c.Name, c.Location, c.City, c.Status, c.Rooms.Count))
            .ToListAsync(cancellationToken);

    public async Task<OperationResult<CinemaDto>> CreateCinemaAsync(CreateCinemaRequest request, CancellationToken cancellationToken)
    {
        var name = request.Name.Trim();
        if (await db.Cinemas.AnyAsync(c => c.Name == name, cancellationToken))
            return Errors.Field("name", "Đã có rạp cùng tên.");
        var cinema = new Cinema { Name = name, Location = request.Location.Trim(), City = request.City.Trim(), Status = "Active" };
        db.Cinemas.Add(cinema);
        await db.SaveChangesAsync(cancellationToken);
        return new CinemaDto(cinema.Id, cinema.Name, cinema.Location, cinema.City, cinema.Status, 0);
    }

    public async Task<OperationResult> DeleteCinemaAsync(int cinemaId, CancellationToken cancellationToken)
    {
        var cinema = await db.Cinemas.FirstOrDefaultAsync(c => c.Id == cinemaId, cancellationToken);
        if (cinema is null) return Errors.NotFound("Không tìm thấy rạp.");
        if (await db.Rooms.AnyAsync(r => r.CinemaId == cinemaId, cancellationToken))
            return Errors.Conflict("Rạp còn phòng chiếu nên không thể xoá.", "cinema_has_rooms");
        if (await db.Revenues.AnyAsync(r => r.CinemaId == cinemaId, cancellationToken))
            return Errors.Conflict("Rạp đã có dữ liệu doanh thu nên không thể xoá.", "cinema_has_revenue");
        db.Cinemas.Remove(cinema);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult<IReadOnlyList<RoomDto>>> GetRoomsAsync(int cinemaId, CancellationToken cancellationToken)
    {
        if (!await db.Cinemas.AnyAsync(c => c.Id == cinemaId, cancellationToken)) return Errors.NotFound("Không tìm thấy rạp.");
        return OperationResult<IReadOnlyList<RoomDto>>.Success(await Rooms(db.Rooms.Where(r => r.CinemaId == cinemaId), cancellationToken));
    }

    public async Task<IReadOnlyList<RoomDto>> GetAllRoomsAsync(CancellationToken cancellationToken)
        => await Rooms(db.Rooms, cancellationToken);

    public async Task<OperationResult<RoomLayoutDto>> CreateRoomAsync(CreateRoomRequest request, CancellationToken cancellationToken)
    {
        if (!await db.Cinemas.AnyAsync(c => c.Id == request.CinemaId, cancellationToken))
            return Errors.Field("cinemaId", "Rạp không tồn tại.");
        var name = request.Name.Trim();
        if (await db.Rooms.AnyAsync(r => r.CinemaId == request.CinemaId && r.Name == name, cancellationToken))
            return Errors.Field("name", "Rạp đã có phòng cùng tên.");

        var rowNames = request.Rows.Select(r => r.Name.Trim().ToUpperInvariant()).ToList();
        if (rowNames.Distinct().Count() != rowNames.Count) return Errors.Field("rows", "Tên các hàng ghế không được trùng nhau.");
        if (request.Rows.Any(r => r.Type != RowTypes.Regular && r.Type != RowTypes.Vip))
            return Errors.Field("rows", "Loại hàng ghế chỉ là Regular hoặc VIP.");

        var room = new Room { Name = name, CinemaId = request.CinemaId, NumberOfRows = request.Rows.Count, Status = request.IsActive ? RoomStatuses.Active : RoomStatuses.Inactive };
        foreach (var spec in request.Rows)
        {
            var rowName = spec.Name.Trim().ToUpperInvariant();
            var row = new Row { RowName = rowName, Type = spec.Type, NumberOfColumns = spec.SeatCount };
            for (var i = 1; i <= spec.SeatCount; i++)
                row.Seats.Add(new Seat { SeatName = $"{rowName}{i}", Status = SeatStatuses.Available });
            room.Rows.Add(row);
        }
        db.Rooms.Add(room);
        await db.SaveChangesAsync(cancellationToken);
        return await GetRoomLayoutAsync(room.Id, cancellationToken);
    }

    public async Task<OperationResult<RoomLayoutDto>> GetRoomLayoutAsync(int roomId, CancellationToken cancellationToken)
    {
        var room = await db.Rooms.AsNoTracking().Include(r => r.Cinema).Include(r => r.Rows).ThenInclude(r => r.Seats)
            .FirstOrDefaultAsync(r => r.Id == roomId, cancellationToken);
        if (room is null) return Errors.NotFound("Không tìm thấy phòng chiếu.");

        return new RoomLayoutDto(room.Id, room.Name, room.CinemaId, room.Cinema?.Name,
            room.Rows.OrderBy(r => r.RowName!.Length).ThenBy(r => r.RowName)
                .Select(r => new RowLayoutDto(r.Id, r.RowName, r.Type,
                    r.Seats.OrderBy(s => SeatNumber(s.SeatName)).Select(s => new SeatDto(s.Id, s.SeatName, s.Status)).ToList()))
                .ToList());
    }

    public async Task<OperationResult<SeatDto>> UpdateSeatStatusAsync(int seatId, UpdateSeatStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Status is not (SeatStatuses.Available or SeatStatuses.Inactive))
            return Errors.Field("status", "Trạng thái ghế chỉ là Available hoặc Inactive.");
        var seat = await db.Seats.FirstOrDefaultAsync(s => s.Id == seatId, cancellationToken);
        if (seat is null) return Errors.NotFound("Không tìm thấy ghế.");
        seat.Status = request.Status;
        await db.SaveChangesAsync(cancellationToken);
        return new SeatDto(seat.Id, seat.SeatName, seat.Status);
    }

    public async Task<OperationResult> DeleteRoomAsync(int roomId, CancellationToken cancellationToken)
    {
        var room = await db.Rooms.Include(r => r.Rows).ThenInclude(r => r.Seats)
            .FirstOrDefaultAsync(r => r.Id == roomId, cancellationToken);
        if (room is null) return Errors.NotFound("Không tìm thấy phòng chiếu.");
        if (await db.Showtimes.AnyAsync(s => s.RoomId == roomId, cancellationToken))
            return Errors.Conflict("Phòng đã có suất chiếu nên không thể xoá. Hãy chuyển sang tạm ngưng.", "room_has_showtimes");
        var seatIds = room.Rows.SelectMany(r => r.Seats).Select(s => s.Id).ToList();
        if (await db.BookingSeatsDetails.AnyAsync(b => b.SeatId != null && seatIds.Contains(b.SeatId.Value), cancellationToken))
            return Errors.Conflict("Ghế trong phòng đã được đặt nên không thể xoá. Hãy chuyển sang tạm ngưng.", "room_has_bookings");
        db.Seats.RemoveRange(room.Rows.SelectMany(r => r.Seats));
        db.Rows.RemoveRange(room.Rows);
        db.Rooms.Remove(room);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    public async Task<OperationResult<RoomDto>> UpdateRoomStatusAsync(int roomId, UpdateRoomStatusRequest request,
        CancellationToken cancellationToken)
    {
        var room = await db.Rooms.FirstOrDefaultAsync(r => r.Id == roomId, cancellationToken);
        if (room is null) return Errors.NotFound("Không tìm thấy phòng chiếu.");
        room.Status = request.IsActive ? RoomStatuses.Active : RoomStatuses.Inactive;
        await db.SaveChangesAsync(cancellationToken);
        return (await Rooms(db.Rooms.Where(r => r.Id == roomId), cancellationToken))[0];
    }

    public async Task<OperationResult<SeatDto>> AddSeatAsync(int rowId, CancellationToken cancellationToken)
    {
        var row = await db.Rows.Include(r => r.Seats).FirstOrDefaultAsync(r => r.Id == rowId, cancellationToken);
        if (row is null) return Errors.NotFound("Không tìm thấy hàng ghế.");
        if (row.Seats.Count >= 30) return Errors.Conflict("Mỗi hàng có tối đa 30 ghế.", "row_full");

        var next = row.Seats.Select(s => SeatNumber(s.SeatName)).DefaultIfEmpty(0).Max() + 1;
        var seat = new Seat { SeatName = $"{row.RowName}{next}", Status = SeatStatuses.Available };
        row.Seats.Add(seat);
        row.NumberOfColumns = row.Seats.Count;
        await db.SaveChangesAsync(cancellationToken);
        return new SeatDto(seat.Id, seat.SeatName, seat.Status);
    }

    /// <summary>Số thứ tự ghế trong tên (A12 → 12).</summary>
    internal static int SeatNumber(string? seatName)
    {
        var digits = new string((seatName ?? "").SkipWhile(c => !char.IsDigit(c)).TakeWhile(char.IsDigit).ToArray());
        return int.TryParse(digits, out var n) ? n : 0;
    }

    private static async Task<IReadOnlyList<RoomDto>> Rooms(IQueryable<Room> rooms, CancellationToken cancellationToken)
        => await rooms.AsNoTracking().OrderBy(r => r.Cinema!.Name).ThenBy(r => r.Name)
            .Select(r => new RoomDto(r.Id, r.Name, r.CinemaId, r.Cinema!.Name, r.Rows.Count,
                r.Rows.SelectMany(x => x.Seats).Count(),
                r.Rows.SelectMany(x => x.Seats).Count(s => s.Status == null || s.Status == SeatStatuses.Available),
                r.Rows.Where(x => x.Type == RowTypes.Vip).SelectMany(x => x.Seats).Count(),
                r.Status == null || r.Status == RoomStatuses.Active))
            .ToListAsync(cancellationToken);
}

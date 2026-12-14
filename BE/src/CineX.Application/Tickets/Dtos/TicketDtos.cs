using CineX.Application.Bookings.Dtos;

namespace CineX.Application.Tickets.Dtos;

public sealed record TicketLookupDto(BookingDetailDto Booking, bool CanCheckIn, string? Reason);

public sealed record StaffTodayDto(int ShowtimesToday, int TicketsToday, int CheckedInToday,
    IReadOnlyList<TodayShowtimeDto> Upcoming);

public sealed record TodayShowtimeDto(int Id, string? MovieTitle, string? CinemaName, string? RoomName,
    TimeOnly StartTime, TimeOnly EndTime, int Booked, int CheckedIn);

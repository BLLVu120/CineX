using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Bookings.Dtos;

public sealed record ShowtimeSummaryDto(int Id, int? MovieId, string? MovieTitle, string? Poster, int? DurationMinutes,
    string? CinemaName, string? CinemaLocation, string? RoomName, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime);

public static class SeatStates
{
    public const string Available = "available";
    public const string Booked = "booked";
    public const string Unavailable = "unavailable";
}

public sealed record SeatMapSeatDto(int Id, string? Name, string State);

public sealed record SeatMapRowDto(string? Name, string? Type, int Price, IReadOnlyList<SeatMapSeatDto> Seats);

public sealed record SeatMapDto(ShowtimeSummaryDto Showtime, IReadOnlyList<SeatMapRowDto> Rows, int MaxSeatsPerBooking);

public sealed record CheckoutItem
{
    [Required]
    public int FoodId { get; init; }

    [Range(1, 20, ErrorMessage = "Số lượng mỗi món từ 1 đến 20.")]
    public int Quantity { get; init; }
}

public sealed record CheckoutRequest
{
    [Required]
    public int ShowtimeId { get; init; }

    [MinLength(1, ErrorMessage = "Vui lòng chọn ít nhất một ghế.")]
    public List<int> SeatIds { get; init; } = [];

    public List<CheckoutItem> Items { get; init; } = [];

    [StringLength(50)]
    public string? DiscountCode { get; init; }
}

public sealed record QuoteSeatDto(int Id, string? Name, string? Type, int Price);

public sealed record QuoteItemDto(int FoodId, string? Name, int Quantity, int UnitPrice, int Amount);

public sealed record QuoteDto(IReadOnlyList<QuoteSeatDto> Seats, IReadOnlyList<QuoteItemDto> Items, int SeatsTotal,
    int FoodTotal, int Subtotal, string? DiscountCode, int DiscountPercent, int DiscountAmount, int Total);

public sealed record CheckoutResponse(string OrderId, string PaymentUrl, DateTime ExpiresAt, QuoteDto Quote);

public sealed record PaymentResultDto(bool Success, string Message, int? BookingId, string? TicketCode);

public sealed record BookingSeatDto(string? Name, string? Type, int? Price);

public sealed record BookingItemDto(string? Name, int? Quantity, int? Amount);

public sealed record BookingSummaryDto(int Id, string? TicketCode, int? MovieId, string? MovieTitle, string? Poster,
    string? CinemaName, string? RoomName, DateOnly? ShowDate, TimeOnly? StartTime, IReadOnlyList<string?> Seats,
    int? Total, string Status, DateTime? BookedAt);

public sealed record BookingDetailDto(int Id, string? TicketCode, int? MovieId, string? MovieTitle, string? Poster,
    string? CinemaName, string? CinemaLocation, string? RoomName, DateOnly? ShowDate, TimeOnly? StartTime,
    TimeOnly? EndTime, IReadOnlyList<BookingSeatDto> Seats, IReadOnlyList<BookingItemDto> Items, int? Total,
    string? DiscountCode, int? DiscountPercent, string Status, DateTime? BookedAt, string? CustomerName,
    string? CustomerPhone);

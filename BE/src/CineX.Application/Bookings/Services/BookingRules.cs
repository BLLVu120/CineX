using CineX.Domain.Common;

namespace CineX.Application.Bookings.Services;

public static class BookingRules
{
    public const int MaxSeatsPerBooking = 8;
    public const int MaxItemsPerBooking = 20;

    /// <summary>Thời gian giữ đơn chờ thanh toán.</summary>
    public static readonly TimeSpan PaymentWindow = TimeSpan.FromMinutes(15);

    public static int DiscountAmount(int subtotal, int percent)
        => (int)Math.Round(subtotal * Math.Clamp(percent, 0, 100) / 100.0, MidpointRounding.AwayFromZero);

    /// <summary>Trạng thái hiển thị: vé chưa dùng mà suất chiếu đã kết thúc được coi là hết hạn.</summary>
    public static string EffectiveStatus(string? status, DateTime? showDate, TimeSpan? endTime, DateTime now)
    {
        if (BookingStatuses.IsCanceled(status)) return BookingStatuses.Canceled;
        if (status == BookingStatuses.Pending && showDate.HasValue)
        {
            var end = showDate.Value.Date + (endTime ?? TimeSpan.Zero);
            if (end < now) return BookingStatuses.Expired;
        }
        return status ?? BookingStatuses.Pending;
    }

    public static string NewTicketCode()
    {
        const string letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        var r = Random.Shared;
        return $"{letters[r.Next(letters.Length)]}{letters[r.Next(letters.Length)]}{r.Next(100000, 1000000)}";
    }
}

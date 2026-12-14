namespace CineX.Domain.Common;

public static class MovieStatuses
{
    /// <summary>Đang hiển thị cho khách (đang chiếu hoặc sắp chiếu theo ngày phát hành).</summary>
    public const string Active = "Active";
    /// <summary>Đã ẩn.</summary>
    public const string Inactive = "Inactive";
    public static readonly string[] All = [Active, Inactive];
}

public static class BookingStatuses
{
    /// <summary>Đã thanh toán, chưa sử dụng.</summary>
    public const string Pending = "Pending";
    /// <summary>Đã soát vé tại rạp.</summary>
    public const string Confirmed = "Confirmed";
    public const string Expired = "Expired";
    public const string Canceled = "Canceled";
    /// <summary>Cách viết cũ của <see cref="Canceled"/> còn trong dữ liệu.</summary>
    public const string CanceledLegacy = "Cancelled";

    /// <summary>Mọi giá trị nghĩa là đã huỷ (dùng được trong truy vấn EF: <c>!CanceledValues.Contains(b.Status)</c>).</summary>
    public static readonly string[] CanceledValues = [Canceled, CanceledLegacy];

    public static bool IsCanceled(string? status)
        => status is Canceled or CanceledLegacy;
}

public static class SeatStatuses
{
    public const string Available = "Available";
    /// <summary>Ghế hỏng / khoá, không bán.</summary>
    public const string Inactive = "Inactive";

    public static bool IsSellable(string? status) => status is null or Available;
}

public static class RoomStatuses
{
    public const string Active = "Active";
    /// <summary>Tạm ngưng: không xếp suất mới, khách không thấy và không đặt được suất của phòng.</summary>
    public const string Inactive = "Inactive";

    public static bool IsActive(string? status) => status is null or Active;
}

public static class AccountStatuses
{
    public const string Active = "Active";
    public const string Inactive = "Inactive";
}

public static class RowTypes
{
    public const string Regular = "Regular";
    public const string Vip = "VIP";

    public static bool IsVip(string? type) => string.Equals(type, Vip, StringComparison.OrdinalIgnoreCase);
}

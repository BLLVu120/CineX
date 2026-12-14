namespace CineX.Infrastructure.Common;

internal static class Conversions
{
    public static DateOnly? ToDateOnly(this DateTime? value) => value.HasValue ? DateOnly.FromDateTime(value.Value) : null;
    public static DateOnly ToDateOnly(this DateTime value) => DateOnly.FromDateTime(value);
    public static DateTime ToDateTime(this DateOnly value) => value.ToDateTime(TimeOnly.MinValue);
    public static TimeOnly ToTimeOnly(this TimeSpan? value) => value.HasValue ? TimeOnly.FromTimeSpan(value.Value) : TimeOnly.MinValue;
    public static TimeOnly? ToNullableTimeOnly(this TimeSpan? value) => value.HasValue ? TimeOnly.FromTimeSpan(value.Value) : null;
    public static int? ToMinutes(this TimeSpan? value) => value.HasValue ? (int)value.Value.TotalMinutes : null;

    /// <summary>Ký tự thoát dùng kèm <see cref="LikePattern"/> trong ILIKE (Npgsql mặc định không có ký tự thoát).</summary>
    public const string LikeEscape = "\\";

    /// <summary>Tìm kiếm không phân biệt hoa thường (ILIKE), escape ký tự đại diện.</summary>
    public static string LikePattern(string term)
        => "%" + term.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
}

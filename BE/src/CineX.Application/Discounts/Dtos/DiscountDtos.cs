using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Discounts.Dtos;

public static class DiscountStates
{
    public const string Active = "active";
    public const string Upcoming = "upcoming";
    public const string Expired = "expired";
}

public sealed record DiscountDto(int Id, string? Code, int Percent, DateOnly? StartDate, DateOnly? EndDate,
    string State, int UsageCount);

public sealed record DiscountUpsertRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mã.")]
    [RegularExpression("^[A-Za-z0-9_-]{3,30}$", ErrorMessage = "Mã gồm 3–30 chữ, số, '-' hoặc '_'.")]
    public string Code { get; init; } = string.Empty;

    [Range(1, 100, ErrorMessage = "Mức giảm từ 1% đến 100%.")]
    public int Percent { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn ngày bắt đầu.")]
    public DateOnly? StartDate { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn ngày kết thúc.")]
    public DateOnly? EndDate { get; init; }
}

public sealed record DiscountCheckDto(string Code, int Percent, DateOnly? EndDate);

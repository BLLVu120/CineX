using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Foods.Dtos;

public sealed record FoodDto(int Id, string? Name, int Price, string? Image, int? Stock, string? Status);

public sealed record FoodUpsertRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên món.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Tên món dài 2–100 ký tự.")]
    public string Name { get; init; } = string.Empty;

    [Range(1000, 10_000_000, ErrorMessage = "Giá từ 1.000đ đến 10.000.000đ.")]
    public int Price { get; init; }

    [Range(0, 100_000, ErrorMessage = "Tồn kho từ 0 đến 100.000.")]
    public int Stock { get; init; }

    [Required]
    public string Status { get; init; } = "Active";
}

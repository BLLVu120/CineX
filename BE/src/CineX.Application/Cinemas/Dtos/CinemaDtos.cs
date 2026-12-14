using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Cinemas.Dtos;

public sealed record CinemaDto(int Id, string? Name, string? Location, string? City, string? Status, int RoomCount);

public sealed record CreateCinemaRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên rạp.")]
    [StringLength(100, MinimumLength = 2)]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập địa chỉ.")]
    [StringLength(255)]
    public string Location { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập thành phố.")]
    [StringLength(100)]
    public string City { get; init; } = string.Empty;
}

public sealed record RoomDto(int Id, string? Name, int? CinemaId, string? CinemaName, int RowCount, int SeatCount,
    int ActiveSeatCount, int VipSeatCount, bool IsActive);

public sealed record RowSpec
{
    [Required(ErrorMessage = "Vui lòng nhập tên hàng.")]
    [RegularExpression("^[A-Za-z]{1,2}$", ErrorMessage = "Tên hàng là 1–2 chữ cái (A, B, AA...).")]
    public string Name { get; init; } = string.Empty;

    [Required]
    public string Type { get; init; } = "Regular";

    [Range(1, 30, ErrorMessage = "Mỗi hàng có 1–30 ghế.")]
    public int SeatCount { get; init; }
}

public sealed record CreateRoomRequest
{
    [Required]
    public int CinemaId { get; init; }

    [Required(ErrorMessage = "Vui lòng nhập tên phòng.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Tên phòng dài 2–100 ký tự.")]
    public string Name { get; init; } = string.Empty;

    [MinLength(1, ErrorMessage = "Phòng cần ít nhất một hàng ghế.")]
    [MaxLength(26, ErrorMessage = "Phòng có tối đa 26 hàng ghế.")]
    public List<RowSpec> Rows { get; init; } = [];

    /// <summary>Tắt thì phòng tạo ra ở trạng thái tạm ngưng.</summary>
    public bool IsActive { get; init; } = true;
}

public sealed record SeatDto(int Id, string? Name, string? Status);

public sealed record RowLayoutDto(int Id, string? Name, string? Type, IReadOnlyList<SeatDto> Seats);

public sealed record RoomLayoutDto(int Id, string? Name, int? CinemaId, string? CinemaName, IReadOnlyList<RowLayoutDto> Rows);

/// <summary>Bật/tắt phòng chiếu.</summary>
public sealed record UpdateRoomStatusRequest
{
    public bool IsActive { get; init; }
}

public sealed record UpdateSeatStatusRequest
{
    [Required]
    public string Status { get; init; } = string.Empty;
}

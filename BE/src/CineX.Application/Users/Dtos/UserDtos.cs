using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Users.Dtos;

public sealed record ProfileDto(int Id, string? FullName, string Email, string? PhoneNumber,
    DateOnly? DateOfBirth, string Role, string? Status);

public sealed record UpdateProfileRequest
{
    [Required(ErrorMessage = "Vui lòng nhập họ tên.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Họ tên dài 2–100 ký tự.")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập email.")]
    [EmailAddress(ErrorMessage = "Email không hợp lệ.")]
    [StringLength(100)]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập số điện thoại.")]
    [RegularExpression("^0\\d{9,10}$", ErrorMessage = "Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.")]
    public string PhoneNumber { get; init; } = string.Empty;

    public DateOnly? DateOfBirth { get; init; }
}

public sealed record ChangePasswordRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mật khẩu hiện tại.")]
    public string CurrentPassword { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu mới.")]
    [StringLength(100, MinimumLength = 6, ErrorMessage = "Mật khẩu mới có ít nhất 6 ký tự.")]
    public string NewPassword { get; init; } = string.Empty;
}

public sealed record AdminUserQuery
{
    public string? Search { get; init; }
    public string? Role { get; init; }
    public string? Status { get; init; }
    /// <summary>Sắp xếp theo họ tên: "asc" (A-Z), "desc" (Z-A) hoặc bỏ trống (mặc định theo vai trò).</summary>
    public string? Sort { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed record AdminUserDto(int Id, string? FullName, string Email, string? PhoneNumber,
    string Role, string? Status);

public sealed record CreateUserRequest
{
    [Required(ErrorMessage = "Vui lòng nhập họ tên.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Họ tên dài 2–100 ký tự.")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập email.")]
    [EmailAddress(ErrorMessage = "Email không hợp lệ.")]
    public string Email { get; init; } = string.Empty;

    [RegularExpression("^0\\d{9,10}$", ErrorMessage = "Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.")]
    public string? PhoneNumber { get; init; }

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu ban đầu.")]
    [StringLength(100, MinimumLength = 6, ErrorMessage = "Mật khẩu có ít nhất 6 ký tự.")]
    public string Password { get; init; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng chọn vai trò.")]
    public string Role { get; init; } = string.Empty;

    public bool IsActive { get; init; } = true;
}

public sealed record UpdateUserRequest
{
    [Required(ErrorMessage = "Vui lòng chọn vai trò.")]
    public string Role { get; init; } = string.Empty;

    public bool IsActive { get; init; }
}

public sealed record CreateUserResult(AdminUserDto User, bool EmailSent);

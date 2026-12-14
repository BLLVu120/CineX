namespace CineX.Infrastructure.Common;

/// <summary>Email là định danh đăng nhập: luôn lưu và so sánh ở dạng chữ thường, bỏ khoảng trắng.</summary>
internal static class Emails
{
    public static string Normalize(string email) => email.Trim().ToLowerInvariant();
}

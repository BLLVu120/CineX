namespace CineX.Infrastructure.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "CineX.API";
    public string Audience { get; set; } = "CineX.Web";
    /// <summary>Khoá ký HMAC-SHA256, tối thiểu 32 ký tự. Bắt buộc cấu hình (user-secrets / biến môi trường Jwt__SigningKey).</summary>
    public string SigningKey { get; set; } = string.Empty;
    public int ExpiresMinutes { get; set; } = 480;
}

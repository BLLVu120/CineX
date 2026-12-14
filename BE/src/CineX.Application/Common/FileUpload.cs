namespace CineX.Application.Common;

/// <summary>Tệp ảnh tải lên (poster phim, ảnh đồ ăn) tách khỏi IFormFile của ASP.NET Core.</summary>
public sealed record FileUpload(Stream Content, string FileName, string ContentType, long Length);

public static class ImageRules
{
    public const long MaxBytes = 5 * 1024 * 1024;
    public static readonly string[] Extensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];

    public static OperationError? Check(FileUpload? file, string field)
    {
        if (file is null) return null;
        if (file.Length == 0 || file.Length > MaxBytes)
            return Errors.Field(field, "Ảnh phải có dung lượng từ 1 byte đến 5 MB.");
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        return Extensions.Contains(ext) ? null : Errors.Field(field, "Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF.");
    }
}

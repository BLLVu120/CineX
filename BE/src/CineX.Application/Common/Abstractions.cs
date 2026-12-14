namespace CineX.Application.Common;

public interface IFileStorage
{
    /// <summary>Lưu ảnh vào thư mục ảnh công khai, trả về tên tệp đã lưu.</summary>
    Task<string> SaveImageAsync(FileUpload file, CancellationToken cancellationToken);
    void DeleteImage(string? fileName);
}

public interface IEmailSender
{
    /// <summary>Gửi email HTML. Trả về false khi chưa cấu hình SMTP hoặc gửi thất bại (đã ghi log).</summary>
    Task<bool> SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken);
}

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string? hash);
}

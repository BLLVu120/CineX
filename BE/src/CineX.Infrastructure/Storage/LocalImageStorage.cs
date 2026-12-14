using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Logging;
using CineX.Application.Common;

namespace CineX.Infrastructure.Storage;

/// <summary>Lưu ảnh tải lên vào wwwroot/img của API (phục vụ tĩnh tại /img/{tên tệp}).</summary>
public sealed class LocalImageStorage(IWebHostEnvironment environment, ILogger<LocalImageStorage> logger) : IFileStorage
{
    private string Directory_
    {
        get
        {
            var root = environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot");
            var dir = Path.Combine(root, "img");
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public async Task<string> SaveImageAsync(FileUpload file, CancellationToken cancellationToken)
    {
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        var fileName = $"{Guid.NewGuid():N}{ext}";
        await using var target = File.Create(Path.Combine(Directory_, fileName));
        await file.Content.CopyToAsync(target, cancellationToken);
        return fileName;
    }

    public void DeleteImage(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName) || fileName != Path.GetFileName(fileName)) return;
        var path = Path.Combine(Directory_, fileName);
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch (IOException ex)
        {
            logger.LogWarning(ex, "Không xoá được ảnh cũ {FileName}", fileName);
        }
    }
}

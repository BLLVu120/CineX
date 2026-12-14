namespace CineX.API.Extensions;

/// <summary>
/// Đọc file <c>.env</c> (KEY=VALUE mỗi dòng) vào biến môi trường trước khi tạo WebApplication,
/// để cấu hình qua tên biến chuẩn của ASP.NET Core (vd <c>ConnectionStrings__DefaultConnection</c>).
/// </summary>
/// <remarks>
/// - Không ghi đè biến môi trường đã có sẵn (biến của hệ thống/CI luôn được ưu tiên).
/// - Bỏ qua dòng trống, dòng chú thích (#) và giá trị rỗng, nên để trống một khóa trong .env
///   thì giá trị lấy từ User Secrets / appsettings.json vẫn được giữ.
/// - Không có file .env thì không làm gì.
/// </remarks>
public static class DotEnv
{
    public static void Load(string? path = null)
    {
        path ??= Find();
        if (path is null || !File.Exists(path)) return;

        foreach (var rawLine in File.ReadAllLines(path))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            if (line.StartsWith("export ", StringComparison.Ordinal)) line = line["export ".Length..].TrimStart();

            var separator = line.IndexOf('=');
            if (separator <= 0) continue;

            var key = line[..separator].Trim();
            var value = Unquote(line[(separator + 1)..].Trim());
            if (value.Length == 0 || Environment.GetEnvironmentVariable(key) is not null) continue;

            Environment.SetEnvironmentVariable(key, value);
        }
    }

    /// <summary>
    /// Tìm .env ở thư mục đang chạy, rồi đi ngược lên từ thư mục build (bin/Debug/net8.0)
    /// tới thư mục chứa .csproj, để chạy bằng <c>dotnet run --project</c> hay Visual Studio đều thấy.
    /// </summary>
    private static string? Find()
    {
        var candidate = Path.Combine(Directory.GetCurrentDirectory(), ".env");
        if (File.Exists(candidate)) return candidate;

        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            candidate = Path.Combine(dir.FullName, ".env");
            if (File.Exists(candidate)) return candidate;
            if (dir.EnumerateFiles("*.csproj").Any()) break; // dừng ở thư mục project
        }
        return null;
    }

    private static string Unquote(string value)
    {
        // Giá trị trong nháy: lấy tới dấu nháy đóng, bỏ phần sau (vd chú thích): KEY="a b" # ghi chú
        if (value.Length >= 2 && (value[0] == '"' || value[0] == '\''))
        {
            var close = value.IndexOf(value[0], 1);
            if (close > 0) return value[1..close];
        }

        // Chú thích cuối dòng chỉ áp dụng cho giá trị không đặt trong nháy: KEY=abc # ghi chú
        var comment = value.IndexOf(" #", StringComparison.Ordinal);
        return comment >= 0 ? value[..comment].TrimEnd() : value;
    }
}

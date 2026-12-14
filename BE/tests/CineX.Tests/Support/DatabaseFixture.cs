using Microsoft.EntityFrameworkCore;
using Npgsql;
using CineX.Infrastructure.Persistence;

namespace CineX.Tests.Support;

/// <summary>
/// Tạo một database mẫu từ <c>BE/Database/Cinema.sql</c> một lần cho cả lượt chạy test,
/// rồi mỗi test chép ra một database riêng (CREATE DATABASE ... TEMPLATE) để dữ liệu không lẫn nhau.
/// Không bao giờ đụng tới database thật: mọi database tạo ra đều có tiền tố <c>cinex_test_</c> và bị xoá khi xong.
/// </summary>
/// <remarks>
/// Chuỗi kết nối lấy từ biến môi trường <c>CINEX_TEST_CONNECTION</c>, nếu không có thì dùng
/// <c>ConnectionStrings__DefaultConnection</c> trong <c>BE/src/CineX.API/.env</c> (chỉ dùng host/user/mật khẩu, đổi tên database).
/// </remarks>
public sealed class DatabaseFixture : IAsyncLifetime
{
    private readonly string _template = $"cinex_test_tpl_{Guid.NewGuid():N}"[..30];
    private NpgsqlConnectionStringBuilder _server = null!;

    public async Task InitializeAsync()
    {
        // Giống cấu hình của API (Infrastructure/DependencyInjection.cs): timestamp không múi giờ, dùng giờ địa phương.
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        _server = new NpgsqlConnectionStringBuilder(ResolveConnectionString()) { Database = "postgres", Pooling = false };
        await ExecAsync(_server.ConnectionString, $"CREATE DATABASE \"{_template}\" ENCODING 'UTF8' TEMPLATE template0");

        var script = string.Join('\n', File.ReadAllLines(Paths.Find("Database/Cinema.sql"))
            .Where(l => !l.StartsWith("CREATE DATABASE", StringComparison.Ordinal) && !l.StartsWith('\\')));
        await ExecAsync(ConnectionFor(_template), script);
    }

    public async Task DisposeAsync()
        => await ExecAsync(_server.ConnectionString, $"DROP DATABASE IF EXISTS \"{_template}\" WITH (FORCE)");

    /// <summary>Database mới, sạch (chỉ có schema + 4 vai trò), dành riêng cho một test.</summary>
    public async Task<TestDatabase> CreateDatabaseAsync()
    {
        var name = $"cinex_test_{Guid.NewGuid():N}"[..30];
        await ExecAsync(_server.ConnectionString, $"CREATE DATABASE \"{name}\" TEMPLATE \"{_template}\"");
        return new TestDatabase(ConnectionFor(name), async () =>
            await ExecAsync(_server.ConnectionString, $"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)"));
    }

    private string ConnectionFor(string database)
        => new NpgsqlConnectionStringBuilder(_server.ConnectionString) { Database = database, Pooling = false }.ConnectionString;

    private static async Task ExecAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    private static string ResolveConnectionString()
    {
        var fromEnv = Environment.GetEnvironmentVariable("CINEX_TEST_CONNECTION");
        if (!string.IsNullOrWhiteSpace(fromEnv)) return fromEnv;

        const string key = "ConnectionStrings__DefaultConnection=";
        var line = File.ReadAllLines(Paths.Find("src/CineX.API/.env"))
            .Select(l => l.Trim())
            .FirstOrDefault(l => l.StartsWith(key, StringComparison.Ordinal) && l.Length > key.Length);
        return line?[key.Length..].Trim().Trim('"')
            ?? throw new InvalidOperationException(
                "Chưa có chuỗi kết nối PostgreSQL cho test: đặt CINEX_TEST_CONNECTION hoặc ConnectionStrings__DefaultConnection trong BE/src/CineX.API/.env.");
    }
}

/// <summary>Một database tạm cho một test; xoá khi dispose.</summary>
public sealed class TestDatabase(string connectionString, Func<Task> drop) : IAsyncDisposable
{
    public string ConnectionString { get; } = connectionString;

    public CinemaDbContext CreateContext()
        => new(new DbContextOptionsBuilder<CinemaDbContext>().UseNpgsql(ConnectionString).Options);

    public ValueTask DisposeAsync() => new(drop());
}

[CollectionDefinition(Name)]
public sealed class DatabaseCollection : ICollectionFixture<DatabaseFixture>
{
    public const string Name = "database";
}

/// <summary>Lớp cơ sở cho test cần database: mỗi test có database và DbContext riêng.</summary>
[Collection(DatabaseCollection.Name)]
public abstract class DbTest(DatabaseFixture fixture) : IAsyncLifetime
{
    private TestDatabase _database = null!;
    protected CinemaDbContext Db { get; private set; } = null!;
    protected Seed Seed { get; private set; } = null!;

    /// <summary>DbContext mới trên cùng database, để đọc lại dữ liệu không qua bộ nhớ đệm của context đang dùng.</summary>
    protected CinemaDbContext NewContext() => _database.CreateContext();

    public async Task InitializeAsync()
    {
        _database = await fixture.CreateDatabaseAsync();
        Db = _database.CreateContext();
        Seed = new Seed(_database.CreateContext());
    }

    public async Task DisposeAsync()
    {
        await Db.DisposeAsync();
        await Seed.DisposeAsync();
        await _database.DisposeAsync();
    }
}

internal static class Paths
{
    /// <summary>Tìm đường dẫn tương đối tính từ thư mục BE, đi ngược lên từ thư mục build.</summary>
    public static string Find(string relative)
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var candidate = Path.Combine(dir.FullName, relative);
            if (File.Exists(candidate)) return candidate;
        }
        throw new FileNotFoundException($"Không tìm thấy {relative}.");
    }
}

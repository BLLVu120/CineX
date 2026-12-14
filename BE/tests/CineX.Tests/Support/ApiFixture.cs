using System.Net.Http.Headers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using CineX.Application.Auth.Dtos;
using CineX.Application.Auth.Interfaces;
using CineX.Application.Common;
using CineX.Application.Payments;
using CineX.Domain.Entities;

namespace CineX.Tests.Support;

/// <summary>
/// Chạy API thật trong bộ nhớ (TestServer) trên một database tạm riêng.
/// Email, cổng thanh toán và lưu ảnh được thay bằng bản giả: không gửi email, không gọi VNPay, không ghi vào wwwroot.
/// </summary>
public sealed class ApiFixture : IAsyncLifetime
{
    private readonly DatabaseFixture _databases = new();
    private TestDatabase _database = null!;
    private WebApplicationFactory<Program> _factory = null!;

    public FakeEmail Email { get; } = new();
    public FakeGateway Gateway { get; } = new();
    public FakeStorage Storage { get; } = new();
    public Seed Seed { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await _databases.InitializeAsync();
        _database = await _databases.CreateDatabaseAsync();
        Seed = new Seed(_database.CreateContext());

        // Program.cs đọc cấu hình ngay khi đăng ký dịch vụ, nên đặt qua biến môi trường (DotEnv không ghi đè biến đã có).
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", _database.ConnectionString);
        Environment.SetEnvironmentVariable("Jwt__SigningKey", "integration-test-signing-key-0123456789");

        var contentRoot = Path.GetDirectoryName(Paths.Find("src/CineX.API/CineX.API.csproj"))!;
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseContentRoot(contentRoot);
            builder.ConfigureTestServices(services =>
            {
                services.AddSingleton<IEmailSender>(Email);
                services.AddSingleton<IPaymentGateway>(Gateway);
                services.AddSingleton<IFileStorage>(Storage);
            });
        });
    }

    public HttpClient Client(User? user = null)
    {
        var client = _factory.CreateClient();
        if (user is not null)
        {
            var tokens = _factory.Services.GetRequiredService<ITokenService>();
            var role = Domain.Common.SystemRoles.NameOf(user.RoleId);
            var (token, _) = tokens.CreateToken(new AuthUserDto(user.Id, user.FullName ?? user.Email, user.Email, role));
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }
        return client;
    }

    public async Task DisposeAsync()
    {
        await _factory.DisposeAsync();
        await Seed.DisposeAsync();
        await _database.DisposeAsync();
        await _databases.DisposeAsync();
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", null);
        Environment.SetEnvironmentVariable("Jwt__SigningKey", null);
    }
}

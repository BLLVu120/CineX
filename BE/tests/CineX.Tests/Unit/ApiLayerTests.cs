using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using CineX.API.Controllers;
using CineX.API.Extensions;
using CineX.API.Middlewares;
using CineX.Application.Common;
using CineX.Infrastructure.Email;
using CineX.Infrastructure.Storage;

namespace CineX.Tests.Unit;

public class ApiControllerBaseTests
{
    /// <summary>Controller thử để gọi các hàm protected của lớp cơ sở.</summary>
    private sealed class TestController : ApiControllerBase
    {
        public TestController(ClaimsPrincipal? user = null)
        {
            var http = new DefaultHttpContext { User = user ?? new ClaimsPrincipal(new ClaimsIdentity()) };
            http.Request.Path = "/api/test";
            ControllerContext = new ControllerContext { HttpContext = http };
        }

        public int? UserId => CurrentUserId;
        public int Required => RequiredUserId;
        public IActionResult Map<T>(OperationResult<T> r) => FromResult(r);
        public IActionResult MapCreated<T>(OperationResult<T> r) => FromResult(r, v => StatusCode(201, v));
        public IActionResult Map(OperationResult r) => FromResult(r);
        public static FileUpload? Upload(IFormFile? f) => ToUpload(f);
    }

    [Theory]
    [InlineData(ErrorType.Validation, 400)]
    [InlineData(ErrorType.Unauthorized, 401)]
    [InlineData(ErrorType.Forbidden, 403)]
    [InlineData(ErrorType.NotFound, 404)]
    [InlineData(ErrorType.Conflict, 409)]
    [InlineData(ErrorType.Unavailable, 503)]
    [InlineData((ErrorType)99, 500)]
    public void Problem_MapsErrorTypeToStatus(ErrorType type, int status)
    {
        var result = (ObjectResult)new TestController().Map(OperationResult.Failure(new OperationError(type, "c", "Thông báo")));
        var details = Assert.IsAssignableFrom<ProblemDetails>(result.Value);
        Assert.Equal((status, status, "Thông báo", "/api/test", "c"),
            (result.StatusCode!.Value, details.Status!.Value, details.Detail, details.Instance, (string)details.Extensions["code"]!));
    }

    [Fact]
    public void Problem_FieldErrorsBecomeValidationProblem()
    {
        var result = (ObjectResult)new TestController().Map(OperationResult.Failure(Errors.Field("email", "Sai")));
        var details = Assert.IsType<ValidationProblemDetails>(result.Value);
        Assert.Equal(["Sai"], details.Errors["email"]);
    }

    [Fact]
    public void FromResult_SuccessShapes()
    {
        var controller = new TestController();
        Assert.Equal(5, Assert.IsType<OkObjectResult>(controller.Map(OperationResult<int>.Success(5))).Value);
        Assert.Equal(201, ((ObjectResult)controller.MapCreated(OperationResult<int>.Success(5))).StatusCode);
        Assert.IsType<NoContentResult>(controller.Map(OperationResult.Success()));
    }

    [Fact]
    public void CurrentUser_FromNameIdentifierClaim()
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "42")], "test"));
        Assert.Equal(42, new TestController(user).UserId);
        Assert.Equal(42, new TestController(user).Required);
        Assert.Null(new TestController().UserId);
        Assert.Throws<InvalidOperationException>(() => new TestController().Required);
    }

    [Fact]
    public void ToUpload_IgnoresMissingOrEmptyFiles()
    {
        Assert.Null(TestController.Upload(null));
        Assert.Null(TestController.Upload(new FormFile(Stream.Null, 0, 0, "f", "a.jpg")));
        var upload = TestController.Upload(new FormFile(new MemoryStream([1, 2, 3]), 0, 3, "f", "a.jpg") { Headers = new HeaderDictionary(), ContentType = "image/jpeg" });
        Assert.Equal(("a.jpg", 3L, "image/jpeg"), (upload!.FileName, upload.Length, upload.ContentType));
    }
}

public class TimeOnlyJsonConverterTests
{
    private static readonly JsonSerializerOptions Options = new() { Converters = { new TimeOnlyJsonConverter() } };

    [Theory]
    [InlineData("\"09:30\"", 9, 30)]
    [InlineData("\"09:30:00\"", 9, 30)]
    [InlineData("\"9:05\"", 9, 5)]
    public void Read_AcceptsCommonFormats(string json, int hour, int minute)
        => Assert.Equal(new TimeOnly(hour, minute), JsonSerializer.Deserialize<TimeOnly>(json, Options));

    [Fact]
    public void Read_RejectsInvalid()
        => Assert.Throws<JsonException>(() => JsonSerializer.Deserialize<TimeOnly>("\"25:99\"", Options));

    [Fact]
    public void Write_UsesHourMinute() => Assert.Equal("\"07:05\"", JsonSerializer.Serialize(new TimeOnly(7, 5, 30), Options));
}

public class DotEnvTests : IDisposable
{
    private readonly string _file = Path.GetTempFileName();
    private readonly string _prefix = "CINEX_DOTENV_TEST_" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();

    [Fact]
    public void Load_ParsesValuesQuotesCommentsAndExport()
    {
        Environment.SetEnvironmentVariable($"{_prefix}_KEEP", "system");
        File.WriteAllLines(_file,
        [
            "# chú thích",
            "",
            $"{_prefix}_PLAIN=abc # ghi chú",
            $"export {_prefix}_EXPORTED=1",
            $"{_prefix}_QUOTED=\"a b # c\" # ghi chú",
            $"{_prefix}_SINGLE='x'",
            $"{_prefix}_EMPTY=",
            $"{_prefix}_KEEP=file",
            "=khong-co-khoa",
            "dong-khong-hop-le",
        ]);

        DotEnv.Load(_file);

        Assert.Equal("abc", Environment.GetEnvironmentVariable($"{_prefix}_PLAIN"));
        Assert.Equal("1", Environment.GetEnvironmentVariable($"{_prefix}_EXPORTED"));
        Assert.Equal("a b # c", Environment.GetEnvironmentVariable($"{_prefix}_QUOTED"));
        Assert.Equal("x", Environment.GetEnvironmentVariable($"{_prefix}_SINGLE"));
        Assert.Null(Environment.GetEnvironmentVariable($"{_prefix}_EMPTY"));
        Assert.Equal("system", Environment.GetEnvironmentVariable($"{_prefix}_KEEP")); // không ghi đè biến hệ thống
    }

    [Fact]
    public void Load_MissingFileDoesNothing() => DotEnv.Load(Path.Combine(Path.GetTempPath(), "khong-ton-tai.env"));

    public void Dispose()
    {
        File.Delete(_file);
        foreach (var suffix in new[] { "PLAIN", "EXPORTED", "QUOTED", "SINGLE", "EMPTY", "KEEP" })
            Environment.SetEnvironmentVariable($"{_prefix}_{suffix}", null);
    }
}

public class MiddlewareTests
{
    private static async Task<(int Status, JsonElement Body)> RunAsync(Func<HttpContext, Task> action, HttpContext? context = null)
    {
        context ??= new DefaultHttpContext();
        context.Request.Path = "/api/x";
        var body = new MemoryStream();
        context.Response.Body = body;
        await action(context);
        body.Position = 0;
        return (context.Response.StatusCode, await JsonSerializer.DeserializeAsync<JsonElement>(body));
    }

    [Fact]
    public async Task GlobalExceptionHandler_Returns500ProblemWithoutDetails()
    {
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance);
        var (status, body) = await RunAsync(async c => Assert.True(await handler.TryHandleAsync(c, new Exception("bí mật"), default)));
        Assert.Equal(500, status);
        Assert.Equal("internal_error", body.GetProperty("code").GetString());
        Assert.DoesNotContain("bí mật", body.ToString());
    }

    [Fact]
    public async Task GlobalExceptionHandler_IgnoresClientAbort()
    {
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance);
        using var cts = new CancellationTokenSource();
        cts.Cancel();
        var context = new DefaultHttpContext { RequestAborted = cts.Token };
        Assert.True(await handler.TryHandleAsync(context, new OperationCanceledException(), default));
        Assert.Equal(200, context.Response.StatusCode);
    }

    [Fact]
    public async Task JwtEvents_WriteVietnameseProblemDetails()
    {
        var events = JwtProblemDetailsEvents.Create();
        var scheme = new Microsoft.AspNetCore.Authentication.AuthenticationScheme("Bearer", null, typeof(Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerHandler));
        var options = new Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerOptions();

        var (status401, body401) = await RunAsync(c => events.OnChallenge(
            new Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerChallengeContext(c, scheme, options, new())));
        Assert.Equal((401, "unauthorized"), (status401, body401.GetProperty("code").GetString()));

        var (status403, body403) = await RunAsync(c => events.OnForbidden(
            new Microsoft.AspNetCore.Authentication.JwtBearer.ForbiddenContext(c, scheme, options)));
        Assert.Equal((403, "forbidden"), (status403, body403.GetProperty("code").GetString()));
    }
}

public class LocalImageStorageTests : IDisposable
{
    private sealed class Env(string root) : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = root;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = "test";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = root;
        public string EnvironmentName { get; set; } = "Test";
    }

    private readonly string _root = Path.Combine(Path.GetTempPath(), "cinex-img-" + Guid.NewGuid().ToString("N"));
    private LocalImageStorage Storage => new(new Env(_root), NullLogger<LocalImageStorage>.Instance);

    [Fact]
    public async Task SaveAndDelete()
    {
        var name = await Storage.SaveImageAsync(new FileUpload(new MemoryStream([1, 2, 3]), "Poster.JPG", "image/jpeg", 3), default);
        var path = Path.Combine(_root, "img", name);
        Assert.EndsWith(".jpg", name);
        Assert.Equal([1, 2, 3], await File.ReadAllBytesAsync(path));

        Storage.DeleteImage(name);
        Assert.False(File.Exists(path));
    }

    [Fact]
    public void Delete_IgnoresBlankMissingAndPathTraversal()
    {
        var outside = Path.Combine(_root, "secret.txt");
        Directory.CreateDirectory(_root);
        File.WriteAllText(outside, "x");

        Storage.DeleteImage(null);
        Storage.DeleteImage("khong-co.jpg");
        Storage.DeleteImage("../secret.txt");
        Assert.True(File.Exists(outside));
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, true);
    }
}

public class SmtpEmailSenderTests
{
    private static SmtpEmailSender Sender(SmtpOptions options) => new(Options.Create(options), NullLogger<SmtpEmailSender>.Instance);

    [Fact]
    public void IsConfigured_NeedsServerAndSender()
    {
        Assert.False(new SmtpOptions().IsConfigured);
        Assert.True(new SmtpOptions { Server = "smtp.test", SenderEmail = "a@test.local" }.IsConfigured);
    }

    [Fact]
    public async Task Send_SkipsWhenNotConfiguredOrNoRecipient()
    {
        Assert.False(await Sender(new SmtpOptions()).SendAsync("a@test.local", "s", "b", default));
        Assert.False(await Sender(new SmtpOptions { Server = "smtp.test", SenderEmail = "a@test.local" }).SendAsync(" ", "s", "b", default));
    }

    [Fact]
    public async Task Send_ReturnsFalseWhenServerUnreachable()
    {
        // Cổng 1 trên máy cục bộ không có SMTP: lỗi kết nối được bắt lại, không gửi email thật.
        var sender = Sender(new SmtpOptions { Server = "127.0.0.1", Port = 1, SenderEmail = "a@test.local", Username = "u", Password = "p", EnableSsl = false });
        Assert.False(await sender.SendAsync("b@test.local", "Tiêu đề", "<p>x</p>", default));
    }
}

using CineX.Application.Auth.Dtos;
using CineX.Application.Auth.Interfaces;
using CineX.Application.Common;
using CineX.Application.Payments;

namespace CineX.Tests.Support;

/// <summary>Băm mật khẩu giả: "hash:" + mật khẩu (nhanh, dễ kiểm tra).</summary>
public sealed class FakeHasher : IPasswordHasher
{
    public string Hash(string password) => "hash:" + password;
    public bool Verify(string password, string? hash) => hash == "hash:" + password;
}

public sealed class FakeTokens : ITokenService
{
    public List<AuthUserDto> Issued { get; } = [];

    public (string Token, DateTime ExpiresAt) CreateToken(AuthUserDto user)
    {
        Issued.Add(user);
        return ($"token-{user.Id}", new DateTime(2030, 1, 1, 0, 0, 0, DateTimeKind.Utc));
    }
}

public sealed class FakeEmail : IEmailSender
{
    public bool Result { get; set; } = true;
    public List<(string To, string Subject, string Body)> Sent { get; } = [];

    public Task<bool> SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken)
    {
        Sent.Add((to, subject, htmlBody));
        return Task.FromResult(Result);
    }
}

public sealed class FakeStorage : IFileStorage
{
    private int _n;
    public List<string> Saved { get; } = [];
    public List<string?> Deleted { get; } = [];

    public Task<string> SaveImageAsync(FileUpload file, CancellationToken cancellationToken)
    {
        var name = $"saved{++_n}{Path.GetExtension(file.FileName)}";
        Saved.Add(name);
        return Task.FromResult(name);
    }

    public void DeleteImage(string? fileName) => Deleted.Add(fileName);

    public static FileUpload Image(string name = "a.jpg", long length = 10)
        => new(new MemoryStream(new byte[Math.Max(0, Math.Min(length, 16))]), name, "image/jpeg", length);
}

/// <summary>Cổng thanh toán giả: URL chứa mã đơn; kết quả trả về do test đặt sẵn qua <see cref="NextReturn"/>.</summary>
public sealed class FakeGateway : IPaymentGateway
{
    public bool IsConfigured { get; set; } = true;
    public List<PaymentRequest> Requests { get; } = [];
    public PaymentReturn? NextReturn { get; set; }

    public string CreatePaymentUrl(PaymentRequest request)
    {
        Requests.Add(request);
        return $"https://pay.test/?order={request.OrderId}";
    }

    public PaymentReturn ParseReturn(IReadOnlyDictionary<string, string> query)
        => NextReturn ?? new PaymentReturn(false, false, null, null, null, null);
}

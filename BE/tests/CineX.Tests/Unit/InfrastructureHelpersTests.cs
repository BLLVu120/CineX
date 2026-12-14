using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Options;
using CineX.Application.Auth.Dtos;
using CineX.Application.Payments;
using CineX.Infrastructure.Auth;
using CineX.Infrastructure.Bookings;
using CineX.Infrastructure.Cinemas;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Payments;

namespace CineX.Tests.Unit;

public class ConversionsTests
{
    [Fact]
    public void DateAndTimeConversions()
    {
        DateTime? none = null;
        TimeSpan? noTime = null;
        Assert.Null(none.ToDateOnly());
        Assert.Equal(new DateOnly(2026, 5, 6), ((DateTime?)new DateTime(2026, 5, 6, 7, 8, 9)).ToDateOnly());
        Assert.Equal(new DateOnly(2026, 5, 6), new DateTime(2026, 5, 6, 7, 8, 9).ToDateOnly());
        Assert.Equal(new DateTime(2026, 5, 6), new DateOnly(2026, 5, 6).ToDateTime());
        Assert.Equal(TimeOnly.MinValue, noTime.ToTimeOnly());
        Assert.Equal(new TimeOnly(9, 30), ((TimeSpan?)new TimeSpan(9, 30, 0)).ToTimeOnly());
        Assert.Null(noTime.ToNullableTimeOnly());
        Assert.Equal(new TimeOnly(9, 30), ((TimeSpan?)new TimeSpan(9, 30, 0)).ToNullableTimeOnly());
        Assert.Null(noTime.ToMinutes());
        Assert.Equal(135, ((TimeSpan?)TimeSpan.FromMinutes(135)).ToMinutes());
    }

    [Fact]
    public void LikePattern_EscapesWildcards()
        => Assert.Equal(@"%a\%b\_c\\d%", Conversions.LikePattern(@"  a%b_c\d "));

    [Fact]
    public void Emails_NormalizeTrimsAndLowercases() => Assert.Equal("a@b.vn", Emails.Normalize("  A@B.VN "));

    [Fact]
    public void CategoryNames_JoinSkipsBlanks()
    {
        Assert.Equal("Hài, Hành động", CategoryNames.Join(["Hài", null, " ", "Hành động"]));
        Assert.Null(CategoryNames.Join([null, ""]));
    }

    [Theory]
    [InlineData("A12", 12)]
    [InlineData("AA3", 3)]
    [InlineData("B", 0)]
    [InlineData(null, 0)]
    public void SeatNumber_ParsesDigits(string? name, int expected) => Assert.Equal(expected, FacilityService.SeatNumber(name));
}

public class PasswordAndTokenTests
{
    [Fact]
    public void Bcrypt_HashAndVerify()
    {
        var hasher = new BcryptPasswordHasher();
        var hash = hasher.Hash("Demo@123");
        Assert.NotEqual("Demo@123", hash);
        Assert.True(hasher.Verify("Demo@123", hash));
        Assert.False(hasher.Verify("sai", hash));
        Assert.False(hasher.Verify("x", null));
        Assert.False(hasher.Verify("x", "khong-phai-bcrypt"));
    }

    [Fact]
    public void JwtToken_ContainsUserClaims()
    {
        var service = new JwtTokenService(Options.Create(new JwtOptions
        {
            SigningKey = "test-signing-key-0123456789-abcdefghijkl",
            Issuer = "iss",
            Audience = "aud",
            ExpiresMinutes = 30,
        }));
        var before = DateTime.UtcNow;
        var (token, expires) = service.CreateToken(new AuthUserDto(7, "Tên", "a@b.vn", "Admin"));

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal("iss", jwt.Issuer);
        Assert.Contains("aud", jwt.Audiences);
        Assert.Equal("7", jwt.Subject);
        Assert.Contains(jwt.Claims, c => c.Type == ClaimTypes.Role && c.Value == "Admin");
        Assert.Contains(jwt.Claims, c => c.Type == "full_name" && c.Value == "Tên");
        Assert.InRange(expires, before.AddMinutes(29), DateTime.UtcNow.AddMinutes(31));
    }
}

public class SeatHoldStoreTests
{
    private static readonly DateTime Later = DateTime.UtcNow.AddMinutes(10);

    [Fact]
    public void Hold_IsHiddenFromOwnerAndVisibleToOthers()
    {
        var store = new SeatHoldStore();
        Assert.True(store.TryHold(1, [10, 11], userId: 5, "o1", Later));
        Assert.Empty(store.HeldByOthers(1, 5));
        Assert.Equal([10, 11], store.HeldByOthers(1, 6).Order());
        Assert.Equal([10, 11], store.HeldByOthers(1, null).Order());
        Assert.Empty(store.HeldByOthers(2, 6));
    }

    [Fact]
    public void TryHold_FailsWhenAnotherUserHoldsSeat()
    {
        var store = new SeatHoldStore();
        store.TryHold(1, [10], 5, "o1", Later);
        Assert.False(store.TryHold(1, [10, 12], 6, "o2", Later));
        Assert.Equal([10], store.HeldByOthers(1, 6));
    }

    [Fact]
    public void TryHold_ReplacesPreviousHoldsOfSameUser()
    {
        var store = new SeatHoldStore();
        store.TryHold(1, [10, 11], 5, "o1", Later);
        Assert.True(store.TryHold(1, [12], 5, "o2", Later));
        Assert.Equal([12], store.HeldByOthers(1, 6));
    }

    [Fact]
    public void ExpiredHolds_ArePurged()
    {
        var store = new SeatHoldStore();
        store.TryHold(1, [10], 5, "o1", DateTime.UtcNow.AddSeconds(-1));
        Assert.Empty(store.HeldByOthers(1, 6));
        Assert.True(store.TryHold(1, [10], 6, "o2", Later));
    }

    [Fact]
    public void Release_ByOrderAndByUser()
    {
        var store = new SeatHoldStore();
        store.TryHold(1, [10], 5, "o1", Later);
        store.TryHold(1, [11], 6, "o2", Later);
        store.Release("o1");
        Assert.Equal([11], store.HeldByOthers(1, 7));
        store.ReleaseUser(1, 6);
        store.ReleaseUser(99, 6); // suất không có ai giữ: không lỗi
        Assert.Empty(store.HeldByOthers(1, 7));
    }
}

public class VnPayGatewayTests
{
    private static VnPayGateway Gateway(string secret = "SECRET") => new(Options.Create(new VnPayOptions
    {
        TmnCode = "TMN",
        HashSecret = secret,
        BaseUrl = "https://sandbox.test/pay",
        ReturnUrl = "http://localhost:5173/payment/result",
    }));

    private static Dictionary<string, string> QueryOf(string url)
        => new Uri(url).Query.TrimStart('?').Split('&')
            .Select(p => p.Split('=', 2))
            .ToDictionary(p => Uri.UnescapeDataString(p[0]), p => Uri.UnescapeDataString(p[1].Replace('+', ' ')));

    [Fact]
    public void IsConfigured_RequiresAllSettings()
    {
        Assert.True(Gateway().IsConfigured);
        Assert.False(new VnPayGateway(Options.Create(new VnPayOptions())).IsConfigured);
    }

    [Fact]
    public void CreatePaymentUrl_SignsAndRoundTrips()
    {
        var gateway = Gateway();
        var url = gateway.CreatePaymentUrl(new PaymentRequest("ORDER1", 250_000, "Thanh toan don ORDER1", ""));
        Assert.StartsWith("https://sandbox.test/pay?", url);

        var query = QueryOf(url);
        Assert.Equal("25000000", query["vnp_Amount"]);
        Assert.Equal("127.0.0.1", query["vnp_IpAddr"]);
        Assert.Equal("TMN", query["vnp_TmnCode"]);

        // Giả lập VNPay trả về: thêm mã kết quả rồi ký lại bằng chính cổng (ParseReturn kiểm tra chữ ký).
        query["vnp_ResponseCode"] = "00";
        query["vnp_TransactionStatus"] = "00";
        query["vnp_TransactionNo"] = "999";
        query.Remove("vnp_SecureHash");
        var signed = QueryOf(SignedUrl(gateway, query));
        var result = gateway.ParseReturn(signed);

        Assert.True(result.SignatureValid);
        Assert.True(result.Success);
        Assert.Equal("ORDER1", result.OrderId);
        Assert.Equal(250_000, result.Amount);
        Assert.Equal("999", result.TransactionNo);
    }

    [Fact]
    public void ParseReturn_RejectsTamperedData()
    {
        var gateway = Gateway();
        var query = QueryOf(gateway.CreatePaymentUrl(new PaymentRequest("O2", 100_000, "x", "1.2.3.4")));
        query["vnp_Amount"] = "100"; // sửa số tiền sau khi ký
        var result = gateway.ParseReturn(query);
        Assert.False(result.SignatureValid);
        Assert.False(result.Success);
    }

    [Fact]
    public void ParseReturn_FailedResponseCodeIsNotSuccess()
    {
        var gateway = Gateway();
        var query = QueryOf(gateway.CreatePaymentUrl(new PaymentRequest("O3", 100_000, "x", "1.2.3.4")));
        query["vnp_ResponseCode"] = "24";
        query.Remove("vnp_SecureHash");
        var result = gateway.ParseReturn(QueryOf(SignedUrl(gateway, query)));
        Assert.True(result.SignatureValid);
        Assert.False(result.Success);
        Assert.Equal("24", result.ResponseCode);
    }

    [Fact]
    public void ParseReturn_MissingHashIsInvalid()
    {
        var result = Gateway().ParseReturn(new Dictionary<string, string> { ["vnp_TxnRef"] = "X", ["vnp_Amount"] = "abc" });
        Assert.False(result.SignatureValid);
        Assert.Equal("X", result.OrderId);
        Assert.Null(result.Amount);
    }

    /// <summary>Ký bộ tham số theo cùng thuật toán của cổng: tạo URL tạm có đúng các khoá này.</summary>
    private static string SignedUrl(VnPayGateway gateway, Dictionary<string, string> data)
    {
        var sorted = new SortedList<string, string>(data, StringComparer.Ordinal);
        var query = string.Join("&", sorted.Where(kv => !string.IsNullOrEmpty(kv.Value))
            .Select(kv => $"{System.Net.WebUtility.UrlEncode(kv.Key)}={System.Net.WebUtility.UrlEncode(kv.Value)}"));
        using var hmac = new System.Security.Cryptography.HMACSHA512(System.Text.Encoding.UTF8.GetBytes("SECRET"));
        var hash = Convert.ToHexString(hmac.ComputeHash(System.Text.Encoding.UTF8.GetBytes(query))).ToLowerInvariant();
        return $"https://sandbox.test/pay?{query}&vnp_SecureHash={hash}";
    }
}

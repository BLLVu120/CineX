using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using CineX.Application.Payments;

namespace CineX.Infrastructure.Payments;

public sealed class VnPayOptions
{
    public const string SectionName = "VNPay";

    public string TmnCode { get; set; } = string.Empty;
    public string HashSecret { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = string.Empty;
    public string Command { get; set; } = "pay";
    public string CurrCode { get; set; } = "VND";
    public string Version { get; set; } = "2.1.0";
    public string Locale { get; set; } = "vn";
    /// <summary>Trang kết quả của FE mà VNPay chuyển về, vd http://localhost:5173/payment/result.</summary>
    public string ReturnUrl { get; set; } = string.Empty;
}

/// <summary>Tạo URL thanh toán và kiểm tra chữ ký kết quả theo đặc tả VNPay 2.1.0 (HMAC-SHA512).</summary>
public sealed class VnPayGateway(IOptions<VnPayOptions> options) : IPaymentGateway
{
    private readonly VnPayOptions _options = options.Value;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_options.TmnCode)
        && !string.IsNullOrWhiteSpace(_options.HashSecret)
        && !string.IsNullOrWhiteSpace(_options.BaseUrl)
        && !string.IsNullOrWhiteSpace(_options.ReturnUrl);

    public string CreatePaymentUrl(PaymentRequest request)
    {
        var vietnamTime = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, VietnamTimeZone());
        var data = new SortedList<string, string>(StringComparer.Ordinal)
        {
            ["vnp_Version"] = _options.Version,
            ["vnp_Command"] = _options.Command,
            ["vnp_TmnCode"] = _options.TmnCode,
            ["vnp_Amount"] = ((long)request.Amount * 100).ToString(CultureInfo.InvariantCulture),
            ["vnp_CreateDate"] = vietnamTime.ToString("yyyyMMddHHmmss"),
            ["vnp_ExpireDate"] = vietnamTime.AddMinutes(15).ToString("yyyyMMddHHmmss"),
            ["vnp_CurrCode"] = _options.CurrCode,
            ["vnp_IpAddr"] = string.IsNullOrWhiteSpace(request.IpAddress) ? "127.0.0.1" : request.IpAddress,
            ["vnp_Locale"] = _options.Locale,
            ["vnp_OrderInfo"] = request.Description,
            ["vnp_OrderType"] = "other",
            ["vnp_ReturnUrl"] = _options.ReturnUrl,
            ["vnp_TxnRef"] = request.OrderId,
        };
        var query = BuildQuery(data);
        return $"{_options.BaseUrl}?{query}&vnp_SecureHash={Sign(query)}";
    }

    public PaymentReturn ParseReturn(IReadOnlyDictionary<string, string> query)
    {
        var data = new SortedList<string, string>(StringComparer.Ordinal);
        foreach (var (key, value) in query)
        {
            if (key.StartsWith("vnp_", StringComparison.Ordinal) && key is not "vnp_SecureHash" and not "vnp_SecureHashType"
                && !string.IsNullOrEmpty(value))
            {
                data[key] = value;
            }
        }

        query.TryGetValue("vnp_SecureHash", out var hash);
        var valid = !string.IsNullOrEmpty(hash) && IsConfigured
            && CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(Sign(BuildQuery(data)).ToLowerInvariant()),
                Encoding.ASCII.GetBytes(hash.ToLowerInvariant()));

        data.TryGetValue("vnp_ResponseCode", out var responseCode);
        data.TryGetValue("vnp_TransactionStatus", out var transactionStatus);
        data.TryGetValue("vnp_TxnRef", out var orderId);
        data.TryGetValue("vnp_TransactionNo", out var transactionNo);
        int? amount = data.TryGetValue("vnp_Amount", out var rawAmount) && long.TryParse(rawAmount, out var a)
            ? (int)(a / 100)
            : null;

        var success = valid && responseCode == "00" && (transactionStatus is null or "00");
        return new PaymentReturn(valid, success, orderId, amount, transactionNo, responseCode);
    }

    private static string BuildQuery(SortedList<string, string> data)
        => string.Join("&", data.Where(kv => !string.IsNullOrEmpty(kv.Value))
            .Select(kv => $"{WebUtility.UrlEncode(kv.Key)}={WebUtility.UrlEncode(kv.Value)}"));

    private string Sign(string data)
    {
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(_options.HashSecret));
        return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(data))).ToLowerInvariant();
    }

    private static TimeZoneInfo VietnamTimeZone()
    {
        foreach (var id in new[] { "SE Asia Standard Time", "Asia/Ho_Chi_Minh", "Asia/Bangkok" })
        {
            if (TimeZoneInfo.TryFindSystemTimeZoneById(id, out var tz)) return tz;
        }
        return TimeZoneInfo.CreateCustomTimeZone("ICT", TimeSpan.FromHours(7), "ICT", "ICT");
    }
}

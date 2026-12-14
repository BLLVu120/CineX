namespace CineX.Application.Payments;

public sealed record PaymentRequest(string OrderId, int Amount, string Description, string IpAddress);

public sealed record PaymentReturn(bool SignatureValid, bool Success, string? OrderId, int? Amount,
    string? TransactionNo, string? ResponseCode);

/// <summary>Cổng thanh toán (VNPay).</summary>
public interface IPaymentGateway
{
    bool IsConfigured { get; }
    string CreatePaymentUrl(PaymentRequest request);
    PaymentReturn ParseReturn(IReadOnlyDictionary<string, string> query);
}

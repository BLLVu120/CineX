using CineX.Application.Bookings.Dtos;
using CineX.Application.Common;

namespace CineX.Application.Bookings.Interfaces;

public interface IBookingService
{
    /// <summary>Sơ đồ ghế; ghế do chính <paramref name="userId"/> đang giữ hiện là còn trống.</summary>
    Task<OperationResult<SeatMapDto>> GetSeatMapAsync(int showtimeId, int? userId, CancellationToken cancellationToken);
    /// <summary>Nhả các ghế người dùng đang giữ ở suất chiếu (đơn chưa thanh toán bị bỏ dở).</summary>
    void ReleaseHolds(int showtimeId, int userId);
    Task<OperationResult<QuoteDto>> QuoteAsync(CheckoutRequest request, CancellationToken cancellationToken);
    Task<OperationResult<CheckoutResponse>> CheckoutAsync(int userId, CheckoutRequest request, string clientIp,
        CancellationToken cancellationToken);
    Task<OperationResult<PaymentResultDto>> CompletePaymentAsync(int userId, IReadOnlyDictionary<string, string> gatewayQuery,
        CancellationToken cancellationToken);
    Task<IReadOnlyList<BookingSummaryDto>> GetMyBookingsAsync(int userId, CancellationToken cancellationToken);
    Task<OperationResult<BookingDetailDto>> GetMyBookingAsync(int userId, int bookingId, CancellationToken cancellationToken);
}

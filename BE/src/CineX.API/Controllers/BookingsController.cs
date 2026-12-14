using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Bookings.Dtos;
using CineX.Application.Bookings.Interfaces;
using CineX.Application.Discounts.Interfaces;
using CineX.Application.Foods.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

/// <summary>
/// Luồng đặt vé: sơ đồ ghế → đồ ăn → mã giảm giá → thanh toán VNPay → vé.
/// Chỉ tài khoản Khách hàng được giữ ghế, đặt vé và xem vé; xem sơ đồ ghế và thực đơn thì không cần đăng nhập.
/// </summary>
[Route("api")]
public sealed class BookingsController(IBookingService bookings, IFoodService foods, IDiscountService discounts) : ApiControllerBase
{
    [HttpGet("showtimes/{id:int}/seats")]
    public async Task<IActionResult> SeatMap(int id, CancellationToken cancellationToken)
        => FromResult(await bookings.GetSeatMapAsync(id, CurrentUserId, cancellationToken));

    /// <summary>Nhả ghế người dùng đang giữ ở suất chiếu (quay lại trang đặt vé khi chưa thanh toán).</summary>
    [HttpDelete("showtimes/{id:int}/hold")]
    [Authorize(Roles = SystemRoles.Customer)]
    public IActionResult ReleaseHold(int id)
    {
        bookings.ReleaseHolds(id, RequiredUserId);
        return NoContent();
    }

    [HttpGet("foods")]
    public async Task<IActionResult> Menu(CancellationToken cancellationToken)
        => Ok(await foods.GetMenuAsync(cancellationToken));

    [HttpGet("discounts/check")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> CheckDiscount([FromQuery] string code, CancellationToken cancellationToken)
        => FromResult(await discounts.CheckAsync(code ?? string.Empty, cancellationToken));

    /// <summary>Danh sách mã giảm giá khách có thể dùng hôm nay.</summary>
    [HttpGet("discounts/available")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> AvailableDiscounts(CancellationToken cancellationToken)
        => Ok(await discounts.GetAvailableAsync(cancellationToken));

    /// <summary>Tính tiền phía server (không giữ chỗ).</summary>
    [HttpPost("bookings/quote")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> Quote(CheckoutRequest request, CancellationToken cancellationToken)
        => FromResult(await bookings.QuoteAsync(request, cancellationToken));

    /// <summary>Giữ ghế 15 phút và tạo URL thanh toán VNPay.</summary>
    [HttpPost("bookings/checkout")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> Checkout(CheckoutRequest request, CancellationToken cancellationToken)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.MapToIPv4().ToString() ?? "127.0.0.1";
        return FromResult(await bookings.CheckoutAsync(RequiredUserId, request, ip, cancellationToken));
    }

    /// <summary>FE chuyển nguyên query string VNPay trả về (vnp_*) để xác nhận và xuất vé.</summary>
    [HttpGet("bookings/payment-result")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> PaymentResult(CancellationToken cancellationToken)
    {
        var query = Request.Query.ToDictionary(kv => kv.Key, kv => kv.Value.ToString());
        return FromResult(await bookings.CompletePaymentAsync(RequiredUserId, query, cancellationToken));
    }

    [HttpGet("bookings/me")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> MyBookings(CancellationToken cancellationToken)
        => Ok(await bookings.GetMyBookingsAsync(RequiredUserId, cancellationToken));

    [HttpGet("bookings/{id:int}")]
    [Authorize(Roles = SystemRoles.Customer)]
    public async Task<IActionResult> MyBooking(int id, CancellationToken cancellationToken)
        => FromResult(await bookings.GetMyBookingAsync(RequiredUserId, id, cancellationToken));
}

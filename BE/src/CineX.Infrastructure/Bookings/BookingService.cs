using System.Data;
using System.Globalization;
using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using CineX.Application.Bookings.Dtos;
using CineX.Application.Bookings.Interfaces;
using CineX.Application.Bookings.Services;
using CineX.Application.Common;
using CineX.Application.Payments;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Bookings;

public sealed class BookingService(
    CinemaDbContext db,
    IPaymentGateway gateway,
    IMemoryCache cache,
    SeatHoldStore holds,
    IEmailSender email,
    ILogger<BookingService> logger) : IBookingService
{
    /// <summary>Số tiền tối thiểu VNPay chấp nhận.</summary>
    private const int MinimumPayment = 5_000;

    /// <summary>Xử lý kết quả thanh toán tuần tự để không bán trùng ghế giữa hai đơn.</summary>
    private static readonly SemaphoreSlim CompletionLock = new(1, 1);

    private sealed record Draft(string OrderId, int UserId, int ShowtimeId, List<int> SeatIds,
        List<(int FoodId, int Quantity)> Items, int? DiscountId, QuoteDto Quote, DateTime ExpiresAt);

    private sealed record Pricing(QuoteDto Quote, int? DiscountId);

    // ------------------------------------------------------------------ Sơ đồ ghế

    public async Task<OperationResult<SeatMapDto>> GetSeatMapAsync(int showtimeId, int? userId, CancellationToken cancellationToken)
    {
        var (showtime, error) = await LoadShowtimeAsync(showtimeId, cancellationToken);
        if (error is not null) return error;

        var booked = await BookedSeatIdsAsync(showtimeId, cancellationToken);
        booked.UnionWith(holds.HeldByOthers(showtimeId, userId));

        var rows = showtime!.Room!.Rows
            .OrderBy(r => r.RowName!.Length).ThenBy(r => r.RowName)
            .Select(r => new SeatMapRowDto(r.RowName, r.Type, SeatPricing.PriceOf(r.Type),
                r.Seats.OrderBy(s => Cinemas.FacilityService.SeatNumber(s.SeatName))
                    .Select(s => new SeatMapSeatDto(s.Id, s.SeatName,
                        !SeatStatuses.IsSellable(s.Status) ? SeatStates.Unavailable
                        : booked.Contains(s.Id) ? SeatStates.Booked
                        : SeatStates.Available))
                    .ToList()))
            .ToList();
        return new SeatMapDto(Summary(showtime), rows, BookingRules.MaxSeatsPerBooking);
    }

    public void ReleaseHolds(int showtimeId, int userId) => holds.ReleaseUser(showtimeId, userId);

    // ------------------------------------------------------------------ Báo giá / thanh toán

    public async Task<OperationResult<QuoteDto>> QuoteAsync(CheckoutRequest request, CancellationToken cancellationToken)
    {
        var result = await PriceAsync(request, null, cancellationToken);
        return result.IsSuccess ? result.Value!.Quote : result.Error!;
    }

    public async Task<OperationResult<CheckoutResponse>> CheckoutAsync(int userId, CheckoutRequest request, string clientIp,
        CancellationToken cancellationToken)
    {
        if (!gateway.IsConfigured)
            return Errors.Unavailable("Cổng thanh toán VNPay chưa được cấu hình. Vui lòng thử lại sau.", "payment_unavailable");

        var priced = await PriceAsync(request, userId, cancellationToken);
        if (!priced.IsSuccess) return priced.Error!;
        var (quote, discountId) = priced.Value!;
        if (quote.Total < MinimumPayment)
            return Errors.Validation($"Số tiền thanh toán tối thiểu là {MinimumPayment:N0}đ.", "amount_too_small");

        var orderId = $"{DateTime.Now:yyyyMMddHHmmss}{Random.Shared.Next(1000, 10000)}";
        var expiresAt = DateTime.UtcNow.Add(BookingRules.PaymentWindow);
        var seatIds = request.SeatIds.Distinct().ToList();
        if (!holds.TryHold(request.ShowtimeId, seatIds, userId, orderId, expiresAt))
            return Errors.Conflict("Một số ghế vừa được người khác giữ chỗ. Vui lòng chọn ghế khác.", "seat_taken");

        var draft = new Draft(orderId, userId, request.ShowtimeId, seatIds,
            quote.Items.Select(i => (i.FoodId, i.Quantity)).ToList(), discountId, quote, expiresAt);
        cache.Set(DraftKey(orderId), draft, TimeSpan.FromMinutes(BookingRules.PaymentWindow.TotalMinutes + 10));

        var url = gateway.CreatePaymentUrl(new PaymentRequest(orderId, quote.Total,
            $"Thanh toan ve xem phim don {orderId}", clientIp));
        return new CheckoutResponse(orderId, url, expiresAt, quote);
    }

    public async Task<OperationResult<PaymentResultDto>> CompletePaymentAsync(int userId,
        IReadOnlyDictionary<string, string> gatewayQuery, CancellationToken cancellationToken)
    {
        var payment = gateway.ParseReturn(gatewayQuery);
        if (!payment.SignatureValid || string.IsNullOrEmpty(payment.OrderId))
            return Errors.Validation("Kết quả thanh toán không hợp lệ (sai chữ ký).", "invalid_signature");

        await CompletionLock.WaitAsync(cancellationToken);
        try
        {
            if (cache.TryGetValue(ResultKey(payment.OrderId), out PaymentResultDto? done) && done is not null)
                return done;

            if (!cache.TryGetValue(DraftKey(payment.OrderId), out Draft? draft) || draft is null)
                return Errors.NotFound(payment.Success
                    ? $"Không tìm thấy đơn {payment.OrderId}. Nếu tài khoản đã bị trừ tiền, vui lòng liên hệ rạp kèm mã giao dịch {payment.TransactionNo}."
                    : "Đơn hàng không tồn tại hoặc đã hết hạn.", "order_not_found");
            if (draft.UserId != userId) return Errors.Forbidden("Đơn hàng không thuộc tài khoản này.");

            PaymentResultDto result;
            if (!payment.Success)
            {
                result = new PaymentResultDto(false, FailureMessage(payment.ResponseCode), null, null);
            }
            else if (payment.Amount != draft.Quote.Total)
            {
                logger.LogWarning("Số tiền VNPay ({Amount}) khác đơn {OrderId} ({Total})", payment.Amount, draft.OrderId, draft.Quote.Total);
                result = new PaymentResultDto(false, "Số tiền thanh toán không khớp với đơn hàng. Vui lòng liên hệ rạp.", null, null);
            }
            else
            {
                result = await CreateBookingAsync(draft, cancellationToken);
            }

            holds.Release(draft.OrderId);
            cache.Remove(DraftKey(draft.OrderId));
            cache.Set(ResultKey(draft.OrderId), result, TimeSpan.FromHours(2));
            return result;
        }
        finally
        {
            CompletionLock.Release();
        }
    }

    // ------------------------------------------------------------------ Vé của tôi

    public async Task<IReadOnlyList<BookingSummaryDto>> GetMyBookingsAsync(int userId, CancellationToken cancellationToken)
    {
        var rows = await db.Bookings.AsNoTracking().Where(b => b.UserId == userId)
            .OrderByDescending(b => b.BookingDate)
            .Select(b => new
            {
                b.Id, b.TicketCode, b.Status, b.TotalPrice, b.BookingDate,
                b.Showtime!.MovieId, b.Showtime.Movie!.Title, b.Showtime.Movie.Poster,
                CinemaName = b.Showtime.Room!.Cinema!.Name, RoomName = b.Showtime.Room.Name,
                b.Showtime.Date, b.Showtime.StartTime, b.Showtime.EndTime,
                Seats = b.BookingSeatsDetails.Select(d => d.Seat!.SeatName).ToList(),
            })
            .ToListAsync(cancellationToken);
        var now = DateTime.Now;
        return rows.Select(b => new BookingSummaryDto(b.Id, b.TicketCode, b.MovieId, b.Title, b.Poster, b.CinemaName,
            b.RoomName, b.Date.ToDateOnly(), b.StartTime.ToNullableTimeOnly(), b.Seats.OrderBy(s => s).ToList(), b.TotalPrice,
            BookingRules.EffectiveStatus(b.Status, b.Date, b.EndTime, now), b.BookingDate)).ToList();
    }

    public async Task<OperationResult<BookingDetailDto>> GetMyBookingAsync(int userId, int bookingId, CancellationToken cancellationToken)
    {
        var detail = await BookingQueries.LoadDetailAsync(db, b => b.Id == bookingId && b.UserId == userId, cancellationToken);
        return detail is null ? Errors.NotFound("Không tìm thấy vé.") : detail;
    }

    // ------------------------------------------------------------------ Nội bộ

    private async Task<(Showtime?, OperationError?)> LoadShowtimeAsync(int showtimeId, CancellationToken cancellationToken)
    {
        var showtime = await db.Showtimes.AsNoTracking()
            .Include(s => s.Movie)
            .Include(s => s.Room).ThenInclude(r => r!.Cinema)
            .Include(s => s.Room).ThenInclude(r => r!.Rows).ThenInclude(r => r.Seats)
            .FirstOrDefaultAsync(s => s.Id == showtimeId, cancellationToken);
        if (showtime?.Movie is null || showtime.Room is null || showtime.Date is null || showtime.StartTime is null)
            return (null, Errors.NotFound("Không tìm thấy suất chiếu."));
        if (showtime.Movie.Status != MovieStatuses.Active)
            return (null, Errors.NotFound("Phim của suất chiếu này đã ngừng bán vé."));
        if (!RoomStatuses.IsActive(showtime.Room.Status))
            return (null, Errors.Conflict("Phòng chiếu đang tạm ngưng, suất chiếu này không bán vé.", "room_inactive"));
        if (showtime.Date.Value.Date + showtime.StartTime.Value <= DateTime.Now)
            return (null, Errors.Conflict("Suất chiếu đã bắt đầu, không thể đặt vé.", "showtime_started"));
        return (showtime, null);
    }

    private async Task<HashSet<int>> BookedSeatIdsAsync(int showtimeId, CancellationToken cancellationToken)
    {
        var ids = await db.BookingSeatsDetails
            .Where(d => d.Booking!.ShowtimeId == showtimeId && d.SeatId != null
                && !BookingStatuses.CanceledValues.Contains(d.Booking.Status))
            .Select(d => d.SeatId!.Value)
            .ToListAsync(cancellationToken);
        return ids.ToHashSet();
    }

    /// <summary>Kiểm tra ghế, món, mã giảm giá và tính tiền phía server.</summary>
    private async Task<OperationResult<Pricing>> PriceAsync(CheckoutRequest request, int? userId, CancellationToken cancellationToken)
    {
        var (showtime, error) = await LoadShowtimeAsync(request.ShowtimeId, cancellationToken);
        if (error is not null) return error;

        var seatIds = request.SeatIds.Distinct().ToList();
        if (seatIds.Count == 0) return Errors.Field("seatIds", "Vui lòng chọn ít nhất một ghế.");
        if (seatIds.Count > BookingRules.MaxSeatsPerBooking)
            return Errors.Field("seatIds", $"Mỗi lần đặt tối đa {BookingRules.MaxSeatsPerBooking} ghế.");

        var seats = showtime!.Room!.Rows.SelectMany(r => r.Seats.Select(s => (Seat: s, Row: r)))
            .Where(x => seatIds.Contains(x.Seat.Id)).ToList();
        if (seats.Count != seatIds.Count) return Errors.Field("seatIds", "Ghế không thuộc phòng chiếu của suất này.");
        if (seats.Any(x => !SeatStatuses.IsSellable(x.Seat.Status)))
            return Errors.Conflict("Có ghế đang tạm ngưng sử dụng. Vui lòng chọn ghế khác.", "seat_unavailable");

        var taken = await BookedSeatIdsAsync(request.ShowtimeId, cancellationToken);
        taken.UnionWith(holds.HeldByOthers(request.ShowtimeId, userId));
        var conflicted = seats.Where(x => taken.Contains(x.Seat.Id)).Select(x => x.Seat.SeatName).ToList();
        if (conflicted.Count > 0)
            return Errors.Conflict($"Ghế {string.Join(", ", conflicted)} vừa có người đặt. Vui lòng chọn ghế khác.", "seat_taken");

        // Đồ ăn
        var wanted = request.Items.Where(i => i.Quantity > 0).GroupBy(i => i.FoodId)
            .Select(g => (FoodId: g.Key, Quantity: g.Sum(i => i.Quantity))).ToList();
        if (wanted.Sum(w => w.Quantity) > BookingRules.MaxItemsPerBooking)
            return Errors.Field("items", $"Mỗi đơn tối đa {BookingRules.MaxItemsPerBooking} phần đồ ăn.");
        var foodIds = wanted.Select(w => w.FoodId).ToList();
        var foods = await db.FoodAndDrinks.AsNoTracking().Where(f => foodIds.Contains(f.Id)).ToDictionaryAsync(f => f.Id, cancellationToken);
        var items = new List<QuoteItemDto>();
        foreach (var (foodId, quantity) in wanted)
        {
            if (!foods.TryGetValue(foodId, out var food) || food.Status != "Active")
                return Errors.Field("items", "Có món không còn bán.");
            if ((food.Quantity ?? 0) < quantity)
                return Errors.Conflict($"Món \"{food.Name}\" chỉ còn {food.Quantity ?? 0} phần.", "food_out_of_stock");
            items.Add(new QuoteItemDto(food.Id, food.Name, quantity, food.Price, food.Price * quantity));
        }

        // Mã giảm giá
        int percent = 0;
        int? discountId = null;
        string? code = null;
        if (!string.IsNullOrWhiteSpace(request.DiscountCode))
        {
            var discount = await Discounts.DiscountService.FindValidAsync(db, request.DiscountCode, cancellationToken);
            if (discount is null) return Errors.Field("discountCode", "Mã giảm giá không tồn tại hoặc đã hết hạn.");
            percent = discount.DiscountValue ?? 0;
            discountId = discount.Id;
            code = discount.Code;
        }

        var seatLines = seats.OrderBy(x => x.Seat.SeatName)
            .Select(x => new QuoteSeatDto(x.Seat.Id, x.Seat.SeatName, x.Row.Type, SeatPricing.PriceOf(x.Row.Type))).ToList();
        var seatsTotal = seatLines.Sum(s => s.Price);
        var foodTotal = items.Sum(i => i.Amount);
        var subtotal = seatsTotal + foodTotal;
        var discountAmount = BookingRules.DiscountAmount(subtotal, percent);
        var quote = new QuoteDto(seatLines, items, seatsTotal, foodTotal, subtotal, code, percent, discountAmount,
            subtotal - discountAmount);
        return new Pricing(quote, discountId);
    }

    private async Task<PaymentResultDto> CreateBookingAsync(Draft draft, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var taken = await BookedSeatIdsAsync(draft.ShowtimeId, cancellationToken);
        if (draft.SeatIds.Any(taken.Contains))
        {
            logger.LogWarning("Đơn {OrderId} đã thanh toán nhưng ghế đã bị đặt", draft.OrderId);
            return new PaymentResultDto(false,
                $"Ghế đã được người khác đặt trước khi thanh toán hoàn tất. Vui lòng liên hệ rạp để được hoàn tiền (mã đơn {draft.OrderId}).",
                null, null);
        }

        string code;
        do code = BookingRules.NewTicketCode();
        while (await db.Bookings.AnyAsync(b => b.TicketCode == code, cancellationToken));

        var booking = new Booking
        {
            UserId = draft.UserId,
            ShowtimeId = draft.ShowtimeId,
            BookingDate = DateTime.Now,
            Status = BookingStatuses.Pending,
            TotalPrice = draft.Quote.Total,
            TicketCode = code,
        };
        foreach (var seat in draft.Quote.Seats)
            booking.BookingSeatsDetails.Add(new BookingSeatsDetail { SeatId = seat.Id, Price = seat.Price });

        foreach (var item in draft.Quote.Items)
        {
            var food = await db.FoodAndDrinks.FirstAsync(f => f.Id == item.FoodId, cancellationToken);
            // Thiếu hàng sau khi đã thanh toán: vẫn xuất vé, ghi log để rạp xử lý.
            if ((food.Quantity ?? 0) < item.Quantity)
                logger.LogWarning("Đơn {OrderId}: món {Food} không đủ tồn kho", draft.OrderId, food.Name);
            food.Quantity = Math.Max(0, (food.Quantity ?? 0) - item.Quantity);
            // Bán hết thì tự chuyển sang ngừng bán (mở bán lại cần nhập tồn kho, xem FoodService).
            if (food.Quantity == 0) food.Status = "Inactive";
            booking.BookingItems.Add(new BookingItem { FoodAndDrinksId = item.FoodId, Quantity = item.Quantity, Price = item.Amount });
        }
        booking.Payments.Add(new Payment { Amount = draft.Quote.Total, DiscountId = draft.DiscountId });

        db.Bookings.Add(booking);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        await SendConfirmationAsync(booking.Id, cancellationToken);
        return new PaymentResultDto(true, "Thanh toán thành công. Vé của bạn đã sẵn sàng!", booking.Id, code);
    }

    private async Task SendConfirmationAsync(int bookingId, CancellationToken cancellationToken)
    {
        var detail = await BookingQueries.LoadDetailAsync(db, b => b.Id == bookingId, cancellationToken);
        var to = await db.Bookings.Where(b => b.Id == bookingId).Select(b => b.User!.Email).FirstOrDefaultAsync(cancellationToken);
        if (detail is null || string.IsNullOrWhiteSpace(to)) return;

        static string H(string? s) => WebUtility.HtmlEncode(s ?? "");
        var vi = CultureInfo.GetCultureInfo("vi-VN");
        var body = $"""
            <h2>Cảm ơn bạn đã đặt vé tại CineX!</h2>
            <p>Mã vé: <strong style="font-size:20px">{H(detail.TicketCode)}</strong></p>
            <p><strong>{H(detail.MovieTitle)}</strong><br/>
            {H(detail.CinemaName)} · {H(detail.RoomName)}<br/>
            {detail.ShowDate?.ToString("dddd, dd/MM/yyyy", vi)} lúc {detail.StartTime:HH\:mm}</p>
            <p>Ghế: {H(string.Join(", ", detail.Seats.Select(s => s.Name)))}</p>
            <p>Tổng thanh toán: <strong>{detail.Total?.ToString("N0", vi)}đ</strong></p>
            <p>Vui lòng xuất trình mã vé tại quầy soát vé.</p>
            """;
        await email.SendAsync(to, $"Xác nhận đặt vé {detail.TicketCode}", body, cancellationToken);
    }

    private static ShowtimeSummaryDto Summary(Showtime s)
        => new(s.Id, s.MovieId, s.Movie?.Title, s.Movie?.Poster, s.Movie?.Duration.ToMinutes(), s.Room?.Cinema?.Name,
            s.Room?.Cinema?.Location, s.Room?.Name, s.Date!.Value.ToDateOnly(), s.StartTime.ToTimeOnly(), s.EndTime.ToTimeOnly());

    private static string FailureMessage(string? code) => code switch
    {
        "24" => "Bạn đã huỷ giao dịch. Ghế đã được trả lại.",
        "11" => "Đã hết thời gian chờ thanh toán. Vui lòng đặt lại.",
        "12" => "Thẻ/Tài khoản đang bị khoá.",
        "51" => "Tài khoản không đủ số dư.",
        "65" => "Tài khoản đã vượt hạn mức giao dịch trong ngày.",
        "75" => "Ngân hàng thanh toán đang bảo trì.",
        _ => "Thanh toán không thành công. Vui lòng thử lại.",
    };

    private static string DraftKey(string orderId) => $"booking-draft:{orderId}";
    private static string ResultKey(string orderId) => $"booking-result:{orderId}";
}

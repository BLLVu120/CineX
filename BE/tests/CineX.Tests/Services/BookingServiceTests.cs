using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using CineX.Application.Bookings.Dtos;
using CineX.Application.Common;
using CineX.Application.Payments;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Bookings;
using CineX.Tests.Support;

namespace CineX.Tests.Services;

public class BookingServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private readonly FakeGateway _gateway = new();
    private readonly FakeEmail _email = new();
    private readonly SeatHoldStore _holds = new();
    private readonly MemoryCache _cache = new(new MemoryCacheOptions());

    private BookingService Service => new(Db, _gateway, _cache, _holds, _email, NullLogger<BookingService>.Instance);

    private Showtime _showtime = null!;
    private Room _room = null!;
    private User _user = null!;
    private List<Seat> _seats = null!; // A1..A5 thường, B1..B3 VIP

    private async Task SetupAsync(string movieStatus = MovieStatuses.Active, string roomStatus = RoomStatuses.Active,
        DateTime? date = null, TimeSpan? start = null)
    {
        _room = await Seed.RoomAsync(await Seed.CinemaAsync("Rạp Test"), "Phòng 1", roomStatus);
        _showtime = await Seed.ShowtimeAsync(await Seed.MovieAsync("Phim Test", movieStatus), _room, date, start);
        _user = await Seed.UserAsync("khach@test.local", fullName: "Khách");
        _seats = Seed.SeatsOf(_room);
    }

    private CheckoutRequest Request(IEnumerable<Seat> seats, string? code = null, params CheckoutItem[] items)
        => new() { ShowtimeId = _showtime.Id, SeatIds = seats.Select(s => s.Id).ToList(), DiscountCode = code, Items = items.ToList() };

    private static CheckoutItem Item(FoodAndDrink food, int quantity) => new() { FoodId = food.Id, Quantity = quantity };

    private void GatewayReturns(string orderId, int amount, bool success = true, string code = "00")
        => _gateway.NextReturn = new PaymentReturn(true, success, orderId, amount, "TXN1", code);

    // ------------------------------------------------------------------ Sơ đồ ghế

    [Fact]
    public async Task SeatMap_ShowsBookedHeldAndUnavailableSeats()
    {
        await SetupAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[0]]);
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[1]], BookingStatuses.Canceled);
        await Db.Seats.Where(s => s.Id == _seats[2].Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, SeatStatuses.Inactive));
        _holds.TryHold(_showtime.Id, [_seats[3].Id], userId: 999, "other", DateTime.UtcNow.AddMinutes(5));
        _holds.TryHold(_showtime.Id, [_seats[4].Id], _user.Id, "mine", DateTime.UtcNow.AddMinutes(5));

        var map = (await Service.GetSeatMapAsync(_showtime.Id, _user.Id, default)).Value!;

        Assert.Equal(("Phim Test", "Rạp Test", "Phòng 1", 8), (map.Showtime.MovieTitle, map.Showtime.CinemaName, map.Showtime.RoomName, map.MaxSeatsPerBooking));
        Assert.Equal([SeatPricing.Regular, SeatPricing.Vip], map.Rows.Select(r => r.Price));
        var states = map.Rows[0].Seats.Select(s => s.State).ToList();
        Assert.Equal([SeatStates.Booked, SeatStates.Available, SeatStates.Unavailable, SeatStates.Booked, SeatStates.Available], states);
    }

    [Fact]
    public async Task SeatMap_LegacyCancelledBookingFreesSeat()
    {
        await SetupAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[0]], BookingStatuses.CanceledLegacy);

        var map = (await Service.GetSeatMapAsync(_showtime.Id, _user.Id, default)).Value!;

        Assert.Equal(SeatStates.Available, map.Rows[0].Seats[0].State);
    }

    [Fact]
    public async Task SeatMap_RejectsUnsellableShowtimes()
    {
        await SetupAsync(movieStatus: MovieStatuses.Inactive);
        Assert.Contains("ngừng bán", (await Service.GetSeatMapAsync(_showtime.Id, null, default)).Error!.Message);
        Assert.Equal(ErrorType.NotFound, (await Service.GetSeatMapAsync(9999, null, default)).Error!.Type);

        var inactiveRoom = await Seed.RoomAsync(status: RoomStatuses.Inactive);
        var s1 = await Seed.ShowtimeAsync(await Seed.MovieAsync(), inactiveRoom);
        Assert.Equal("room_inactive", (await Service.GetSeatMapAsync(s1.Id, null, default)).Error!.Code);

        var started = await Seed.ShowtimeAsync(await Seed.MovieAsync(), await Seed.RoomAsync(), DateTime.Today.AddDays(-1));
        Assert.Equal("showtime_started", (await Service.GetSeatMapAsync(started.Id, null, default)).Error!.Code);
    }

    [Fact]
    public async Task ReleaseHolds_FreesUserSeats()
    {
        await SetupAsync();
        _holds.TryHold(_showtime.Id, [_seats[0].Id], 999, "o", DateTime.UtcNow.AddMinutes(5));
        Service.ReleaseHolds(_showtime.Id, 999);
        Assert.Empty(_holds.HeldByOthers(_showtime.Id, _user.Id));
    }

    // ------------------------------------------------------------------ Báo giá

    [Fact]
    public async Task Quote_SumsSeatsFoodAndDiscount()
    {
        await SetupAsync();
        var popcorn = await Seed.FoodAsync("Bắp", 50_000, stock: 5);
        await Seed.DiscountAsync("SALE10", 10);

        var quote = (await Service.QuoteAsync(Request([_seats[0], _seats[5]], "sale10", Item(popcorn, 1), Item(popcorn, 1)), default)).Value!;

        Assert.Equal(["A1", "B1"], quote.Seats.Select(s => s.Name));
        Assert.Equal((270_000, 100_000, 370_000), (quote.SeatsTotal, quote.FoodTotal, quote.Subtotal));
        Assert.Equal(2, Assert.Single(quote.Items).Quantity); // gộp cùng món
        Assert.Equal(("SALE10", 10, 37_000, 333_000), (quote.DiscountCode, quote.DiscountPercent, quote.DiscountAmount, quote.Total));
    }

    [Fact]
    public async Task Quote_ValidatesSeats()
    {
        await SetupAsync();
        var otherRoom = await Seed.RoomAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[0]]);
        await Db.Seats.Where(s => s.Id == _seats[1].Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, SeatStatuses.Inactive));

        Assert.True((await Service.QuoteAsync(Request([]), default)).Error!.Details!.ContainsKey("seatIds"));
        var nine = Request(_seats) with { SeatIds = _seats.Select(s => s.Id).Append(Seed.SeatsOf(otherRoom)[0].Id).ToList() };
        Assert.Contains("tối đa 8", (await Service.QuoteAsync(nine, default)).Error!.Message);
        Assert.Contains("không thuộc", (await Service.QuoteAsync(Request([Seed.SeatsOf(otherRoom)[0]]), default)).Error!.Message);
        Assert.Equal("seat_unavailable", (await Service.QuoteAsync(Request([_seats[1]]), default)).Error!.Code);
        Assert.Equal("seat_taken", (await Service.QuoteAsync(Request([_seats[0]]), default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.QuoteAsync(Request([_seats[2]]) with { ShowtimeId = 9999 }, default)).Error!.Type);
    }

    [Fact]
    public async Task Quote_ValidatesFoodAndDiscount()
    {
        await SetupAsync();
        var inStock = await Seed.FoodAsync("Còn", stock: 2);
        var hidden = await Seed.FoodAsync("Ngừng", status: "Inactive");

        Assert.True((await Service.QuoteAsync(Request([_seats[0]], null, Item(inStock, 21)), default)).Error!.Details!.ContainsKey("items"));
        Assert.True((await Service.QuoteAsync(Request([_seats[0]], null, Item(hidden, 1)), default)).Error!.Details!.ContainsKey("items"));
        Assert.True((await Service.QuoteAsync(Request([_seats[0]], null, new CheckoutItem { FoodId = 9999, Quantity = 1 }), default)).Error!.Details!.ContainsKey("items"));
        Assert.Equal("food_out_of_stock", (await Service.QuoteAsync(Request([_seats[0]], null, Item(inStock, 3)), default)).Error!.Code);
        Assert.True((await Service.QuoteAsync(Request([_seats[0]], "NOPE"), default)).Error!.Details!.ContainsKey("discountCode"));
        // Số lượng 0 bị bỏ qua
        Assert.Empty((await Service.QuoteAsync(Request([_seats[0]], null, Item(hidden, 0)), default)).Value!.Items);
    }

    // ------------------------------------------------------------------ Thanh toán

    [Fact]
    public async Task Checkout_HoldsSeatsAndReturnsPaymentUrl()
    {
        await SetupAsync();
        var result = (await Service.CheckoutAsync(_user.Id, Request([_seats[0], _seats[1]]), "1.2.3.4", default)).Value!;

        Assert.Equal($"https://pay.test/?order={result.OrderId}", result.PaymentUrl);
        Assert.Equal((240_000, "1.2.3.4"), (_gateway.Requests[0].Amount, _gateway.Requests[0].IpAddress));
        Assert.Equal([_seats[0].Id, _seats[1].Id], _holds.HeldByOthers(_showtime.Id, 999).Order());
        // Người khác không đặt được ghế đang được giữ
        Assert.Equal("seat_taken", (await Service.CheckoutAsync(999, Request([_seats[0]]), "", default)).Error!.Code);
    }

    [Fact]
    public async Task Checkout_RequiresGatewayAndMinimumAmount()
    {
        await SetupAsync();
        await Seed.DiscountAsync("FREE", 100);
        Assert.Equal("amount_too_small", (await Service.CheckoutAsync(_user.Id, Request([_seats[0]], "FREE"), "", default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]) with { ShowtimeId = 9999 }, "", default)).Error!.Type);

        _gateway.IsConfigured = false;
        Assert.Equal("payment_unavailable", (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Error!.Code);
    }

    [Fact]
    public async Task CompletePayment_CreatesBookingUpdatesStockAndSendsEmail()
    {
        await SetupAsync();
        var food = await Seed.FoodAsync("Combo", 60_000, stock: 1);
        var discount = await Seed.DiscountAsync("TEN", 10);
        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0], _seats[5]], "ten", Item(food, 1)), "", default)).Value!;
        GatewayReturns(checkout.OrderId, checkout.Quote.Total);

        var result = (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!;

        Assert.True(result.Success);
        Assert.Matches("^[A-Z]{2}[0-9]{6}$", result.TicketCode!);
        var ctx = NewContext();
        var booking = await ctx.Bookings.Include(b => b.BookingSeatsDetails).Include(b => b.BookingItems).Include(b => b.Payments)
            .SingleAsync(b => b.Id == result.BookingId);
        Assert.Equal((BookingStatuses.Pending, checkout.Quote.Total, 2), (booking.Status, booking.TotalPrice!.Value, booking.BookingSeatsDetails.Count));
        Assert.Equal(discount.Id, Assert.Single(booking.Payments).DiscountId);
        Assert.Equal(60_000, Assert.Single(booking.BookingItems).Price);
        var savedFood = await ctx.FoodAndDrinks.SingleAsync(f => f.Id == food.Id);
        Assert.Equal((0, "Inactive"), (savedFood.Quantity!.Value, savedFood.Status)); // bán hết thì tự ngừng bán
        var mail = Assert.Single(_email.Sent);
        Assert.Equal("khach@test.local", mail.To);
        Assert.Contains(result.TicketCode!, mail.Subject);
        Assert.Empty(_holds.HeldByOthers(_showtime.Id, 999)); // đã nhả ghế giữ

        // Gọi lại (người dùng tải lại trang kết quả) trả về cùng kết quả, không tạo vé thứ hai
        var again = (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!;
        Assert.Equal(result.BookingId, again.BookingId);
        Assert.Equal(1, await NewContext().Bookings.CountAsync());
    }

    [Fact]
    public async Task CompletePayment_FailedPaymentReleasesSeats()
    {
        await SetupAsync();
        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Value!;
        GatewayReturns(checkout.OrderId, checkout.Quote.Total, success: false, code: "24");

        var result = (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!;
        Assert.False(result.Success);
        Assert.Contains("huỷ giao dịch", result.Message);
        Assert.Empty(_holds.HeldByOthers(_showtime.Id, 999));
        Assert.False(await NewContext().Bookings.AnyAsync());
    }

    [Theory]
    [InlineData("11", "hết thời gian")]
    [InlineData("12", "bị khoá")]
    [InlineData("51", "không đủ số dư")]
    [InlineData("65", "hạn mức")]
    [InlineData("75", "bảo trì")]
    [InlineData("99", "không thành công")]
    public async Task CompletePayment_FailureMessages(string code, string expected)
    {
        await SetupAsync();
        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Value!;
        GatewayReturns(checkout.OrderId, checkout.Quote.Total, success: false, code: code);
        Assert.Contains(expected, (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!.Message);
    }

    [Fact]
    public async Task CompletePayment_AmountMismatchIsRejected()
    {
        await SetupAsync();
        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Value!;
        GatewayReturns(checkout.OrderId, 1_000);
        var result = (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!;
        Assert.False(result.Success);
        Assert.Contains("không khớp", result.Message);
    }

    [Fact]
    public async Task CompletePayment_SeatTakenMeanwhileIsReportedForRefund()
    {
        await SetupAsync();
        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Value!;
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[0]]); // đặt tại quầy trong lúc chờ thanh toán
        GatewayReturns(checkout.OrderId, checkout.Quote.Total);

        var result = (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Value!;
        Assert.False(result.Success);
        Assert.Contains("hoàn tiền", result.Message);
    }

    [Fact]
    public async Task CompletePayment_GuardsSignatureOwnerAndUnknownOrder()
    {
        await SetupAsync();
        _gateway.NextReturn = new PaymentReturn(false, false, "X", 1, null, "00");
        Assert.Equal("invalid_signature", (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Error!.Code);

        GatewayReturns("UNKNOWN", 1);
        Assert.Contains("liên hệ rạp", (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Error!.Message);
        GatewayReturns("UNKNOWN", 1, success: false);
        Assert.Equal("order_not_found", (await Service.CompletePaymentAsync(_user.Id, new Dictionary<string, string>(), default)).Error!.Code);

        var checkout = (await Service.CheckoutAsync(_user.Id, Request([_seats[0]]), "", default)).Value!;
        GatewayReturns(checkout.OrderId, checkout.Quote.Total);
        Assert.Equal(ErrorType.Forbidden, (await Service.CompletePaymentAsync(999, new Dictionary<string, string>(), default)).Error!.Type);
    }

    // ------------------------------------------------------------------ Vé của tôi

    [Fact]
    public async Task MyBookings_ListAndDetail()
    {
        await SetupAsync();
        var discount = await Seed.DiscountAsync("MINE", 5);
        var food = await Seed.FoodAsync("Nước");
        var older = await Seed.BookingAsync(_user, _showtime, [_seats[2], _seats[0]], bookedAt: DateTime.Now.AddDays(-1), discount: discount, food: food);
        var newer = await Seed.BookingAsync(_user, _showtime, [_seats[1]]);
        await Seed.BookingAsync(await Seed.UserAsync(), _showtime, [_seats[3]]);

        var list = await Service.GetMyBookingsAsync(_user.Id, default);
        Assert.Equal([newer.Id, older.Id], list.Select(b => b.Id));
        Assert.Equal(["A1", "A3"], list[1].Seats);

        var detail = (await Service.GetMyBookingAsync(_user.Id, older.Id, default)).Value!;
        Assert.Equal(("MINE", 5, "Nước", "Rạp Test"), (detail.DiscountCode, detail.DiscountPercent!.Value, detail.Items[0].Name, detail.CinemaName));
        Assert.Equal(["A1", "A3"], detail.Seats.Select(s => s.Name));
        Assert.Equal(ErrorType.NotFound, (await Service.GetMyBookingAsync(999, older.Id, default)).Error!.Type);
    }
}

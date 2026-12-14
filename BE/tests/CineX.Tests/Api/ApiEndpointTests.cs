using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CineX.Application.Payments;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Tests.Support;

namespace CineX.Tests.Api;

[CollectionDefinition(Name)]
public sealed class ApiCollection
{
    public const string Name = "api";
}

/// <summary>Gọi từng endpoint qua HTTP: định tuyến, phân quyền, ràng buộc DTO và cách trả lỗi.</summary>
[Collection(ApiCollection.Name)]
public class ApiEndpointTests(ApiEndpointTests.Fixture fx) : IClassFixture<ApiEndpointTests.Fixture>
{
    public sealed class Fixture : IAsyncLifetime
    {
        public ApiFixture Api { get; } = new();
        public User Admin { get; private set; } = null!;
        public User Owner { get; private set; } = null!;
        public User Staff { get; private set; } = null!;
        public User Customer { get; private set; } = null!;

        public async Task InitializeAsync()
        {
            await Api.InitializeAsync();
            Admin = await Api.Seed.UserAsync("admin@test.local", SystemRoles.AdminId, fullName: "Quản trị");
            Owner = await Api.Seed.UserAsync("owner@test.local", SystemRoles.OwnerId);
            Staff = await Api.Seed.UserAsync("staff@test.local", SystemRoles.StaffId);
            // Mật khẩu BCrypt thật vì API dùng BcryptPasswordHasher
            Customer = await Api.Seed.UserAsync("khach@test.local", password: BCrypt.Net.BCrypt.HashPassword("Demo@123"), fullName: "Khách");
        }

        public Task DisposeAsync() => Api.DisposeAsync();
    }

    private ApiFixture Api => fx.Api;
    private Seed Seed => fx.Api.Seed;

    private static async Task<JsonElement> Json(HttpResponseMessage response, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"{(int)response.StatusCode} {response.RequestMessage?.RequestUri}: {text}");
        return text.Length == 0 ? default : JsonDocument.Parse(text).RootElement;
    }

    private static string Code(JsonElement problem) => problem.GetProperty("code").GetString()!;

    // ------------------------------------------------------------------ Công khai

    [Fact]
    public async Task Public_HealthHomeCatalogAndMenu()
    {
        var movie = await Seed.MovieAsync("Phim công khai");
        await Seed.FoodAsync("Bắp API");
        var client = Api.Client();

        Assert.Equal("ok", (await Json(await client.GetAsync("/api/health"))).GetProperty("status").GetString());
        Assert.True((await Json(await client.GetAsync("/api/movies/home"))).GetProperty("nowShowing").GetArrayLength() >= 1);
        Assert.True((await Json(await client.GetAsync("/api/movies?search=công khai&page=1&pageSize=5"))).GetProperty("totalItems").GetInt32() >= 1);
        Assert.True((await Json(await client.GetAsync("/api/categories"))).GetArrayLength() >= 1);
        Assert.Equal("Phim công khai", (await Json(await client.GetAsync($"/api/movies/{movie.Id}"))).GetProperty("title").GetString());
        Assert.Equal(JsonValueKind.Array, (await Json(await client.GetAsync($"/api/movies/{movie.Id}/showtimes"))).ValueKind);
        Assert.False((await Json(await client.GetAsync($"/api/movies/{movie.Id}/reviews"))).GetProperty("canReview").GetBoolean());
        Assert.Contains((await Json(await client.GetAsync("/api/foods"))).EnumerateArray(), f => f.GetProperty("name").GetString() == "Bắp API");

        Assert.Equal("not_found", Code(await Json(await client.GetAsync("/api/movies/999999"), HttpStatusCode.NotFound)));
    }

    [Fact]
    public async Task Auth_RequiredAndRolesEnforced()
    {
        var anonymous = await Json(await Api.Client().GetAsync("/api/bookings/me"), HttpStatusCode.Unauthorized);
        Assert.Equal("unauthorized", Code(anonymous));
        var forbidden = await Json(await Api.Client(fx.Customer).GetAsync("/api/admin/users"), HttpStatusCode.Forbidden);
        Assert.Equal("forbidden", Code(forbidden));
        await Json(await Api.Client(fx.Staff).GetAsync("/api/manage/cinemas"), HttpStatusCode.Forbidden);
        await Json(await Api.Client(fx.Owner).GetAsync("/api/admin/movies"), HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Auth_LoginRegisterAndMe()
    {
        var client = Api.Client();
        var login = await Json(await client.PostAsJsonAsync("/api/auth/login", new { email = "khach@test.local", password = "Demo@123" }));
        Assert.Equal("Customer", login.GetProperty("user").GetProperty("role").GetString());

        var wrong = await Json(await client.PostAsJsonAsync("/api/auth/login", new { email = "khach@test.local", password = "sai" }), HttpStatusCode.Unauthorized);
        Assert.Equal("invalid_credentials", Code(wrong));

        var registered = await Json(await client.PostAsJsonAsync("/api/auth/register", new
        {
            email = "moi@test.local", password = "Moi@12345", fullName = "Người mới", phoneNumber = "0901234567", dateOfBirth = "2000-01-01",
        }), HttpStatusCode.Created);
        Assert.False(string.IsNullOrEmpty(registered.GetProperty("accessToken").GetString()));

        Assert.Equal("khach@test.local", (await Json(await Api.Client(fx.Customer).GetAsync("/api/auth/me"))).GetProperty("email").GetString());
    }

    [Fact]
    public async Task Validation_ReturnsCamelCaseFieldErrors()
    {
        var bad = await Json(await Api.Client(fx.Owner).PostAsJsonAsync("/api/manage/rooms", new
        {
            cinemaId = 1, name = "P", rows = new[] { new { name = "A1", type = "Regular", seatCount = 99 } },
        }), HttpStatusCode.BadRequest);
        Assert.Equal("validation_failed", Code(bad));
        var errors = bad.GetProperty("errors");
        Assert.True(errors.TryGetProperty("name", out _));
        Assert.True(errors.TryGetProperty("rows[0].seatCount", out _));
        Assert.True(errors.TryGetProperty("rows[0].name", out _));

        // Giá trị sai kiểu JSON: thông báo thân thiện, không lộ thông điệp kỹ thuật
        var badJson = await Json(await Api.Client(fx.Owner).PostAsJsonAsync("/api/manage/showtimes", new { roomId = "abc" }), HttpStatusCode.BadRequest);
        Assert.DoesNotContain("could not be converted", badJson.ToString());
        var badTime = await Json(await Api.Client(fx.Owner).PostAsJsonAsync("/api/manage/showtimes",
            new { roomId = 1, movieId = 1, date = "2030-01-01", startTime = "25:00" }), HttpStatusCode.BadRequest);
        Assert.Contains("Giờ không hợp lệ", badTime.ToString());
        var missing = await Json(await Api.Client(fx.Owner).PostAsJsonAsync("/api/manage/cinemas", new { }), HttpStatusCode.BadRequest);
        Assert.Contains("Vui lòng nhập tên rạp", missing.ToString());
    }

    // ------------------------------------------------------------------ Hồ sơ

    [Fact]
    public async Task Profile_GetUpdateAndChangePassword()
    {
        var user = await Seed.UserAsync(password: BCrypt.Net.BCrypt.HashPassword("Cu@12345"));
        var client = Api.Client(user);

        Assert.Equal(user.Email, (await Json(await client.GetAsync("/api/users/me"))).GetProperty("email").GetString());
        var updated = await Json(await client.PutAsJsonAsync("/api/users/me", new { fullName = "Tên Mới", email = user.Email, phoneNumber = "0909090909" }));
        Assert.Equal("Tên Mới", updated.GetProperty("fullName").GetString());
        var changed = await client.PutAsJsonAsync("/api/users/me/password", new { currentPassword = "Cu@12345", newPassword = "Moi@12345" });
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
    }

    // ------------------------------------------------------------------ Quản trị người dùng

    [Fact]
    public async Task AdminUsers_Crud()
    {
        var client = Api.Client(fx.Admin);
        Assert.True((await Json(await client.GetAsync("/api/admin/users?sort=asc&pageSize=50"))).GetProperty("totalItems").GetInt32() >= 4);

        var created = await Json(await client.PostAsJsonAsync("/api/admin/users",
            new { fullName = "NV Mới", email = "nvmoi@test.local", password = "Pass@1234", role = "Staff", isActive = true }), HttpStatusCode.Created);
        var id = created.GetProperty("user").GetProperty("id").GetInt32();
        Assert.Contains(Api.Email.Sent, m => m.To == "nvmoi@test.local");

        Assert.Equal("Staff", (await Json(await client.GetAsync($"/api/admin/users/{id}"))).GetProperty("role").GetString());
        Assert.Equal("Owner", (await Json(await client.PutAsJsonAsync($"/api/admin/users/{id}", new { role = "Owner", isActive = true }))).GetProperty("role").GetString());
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/admin/users/{id}")).StatusCode);
        Assert.Equal("self_delete", Code(await Json(await client.DeleteAsync($"/api/admin/users/{fx.Admin.Id}"), HttpStatusCode.Conflict)));
    }

    // ------------------------------------------------------------------ Quản trị phim (multipart)

    [Fact]
    public async Task AdminMovies_CreateUpdateStatusAndList()
    {
        var category = await Seed.CategoryAsync("Thể loại API");
        var client = Api.Client(fx.Admin);

        MultipartFormDataContent Form(bool withPoster)
        {
            var form = new MultipartFormDataContent
            {
                { new StringContent("Phim API"), "title" },
                { new StringContent(category.Id.ToString()), "categoryIds" },
                { new StringContent("2030-01-01"), "releaseDate" },
                { new StringContent("100"), "durationMinutes" },
                { new StringContent("Active"), "status" },
            };
            if (withPoster) form.Add(new ByteArrayContent([1, 2, 3]) { Headers = { ContentType = new("image/jpeg") } }, "poster", "p.jpg");
            return form;
        }

        var created = await Json(await client.PostAsync("/api/admin/movies", Form(true)), HttpStatusCode.Created);
        var id = created.GetProperty("id").GetInt32();
        Assert.StartsWith("saved", created.GetProperty("poster").GetString());

        Assert.Equal("Phim API", (await Json(await client.PutAsync($"/api/admin/movies/{id}", Form(false)))).GetProperty("title").GetString());
        Assert.Equal("Inactive", (await Json(await client.PatchAsJsonAsync($"/api/admin/movies/{id}/status", new { status = "Inactive" }))).GetProperty("status").GetString());
        Assert.Equal(id, (await Json(await client.GetAsync($"/api/admin/movies/{id}"))).GetProperty("id").GetInt32());
        Assert.True((await Json(await client.GetAsync("/api/admin/movies?sortBy=release&sort=asc"))).GetProperty("totalItems").GetInt32() >= 1);
        Assert.Equal("validation_failed", Code(await Json(await client.PostAsync("/api/admin/movies", Form(false)), HttpStatusCode.BadRequest)));
    }

    // ------------------------------------------------------------------ Quản lý rạp, phòng, ghế

    [Fact]
    public async Task Facilities_FullLifecycle()
    {
        var client = Api.Client(fx.Owner);
        var cinema = await Json(await client.PostAsJsonAsync("/api/manage/cinemas", new { name = "Rạp API", location = "1 Lê Lợi", city = "Huế" }), HttpStatusCode.Created);
        var cinemaId = cinema.GetProperty("id").GetInt32();
        Assert.Contains((await Json(await client.GetAsync("/api/manage/cinemas"))).EnumerateArray(), c => c.GetProperty("id").GetInt32() == cinemaId);

        var room = await Json(await client.PostAsJsonAsync("/api/manage/rooms", new
        {
            cinemaId, name = "Phòng API", rows = new[] { new { name = "A", type = "Regular", seatCount = 2 } },
        }), HttpStatusCode.Created);
        var roomId = room.GetProperty("id").GetInt32();
        var rowId = room.GetProperty("rows")[0].GetProperty("id").GetInt32();
        var seatId = room.GetProperty("rows")[0].GetProperty("seats")[0].GetProperty("id").GetInt32();

        Assert.Single((await Json(await client.GetAsync($"/api/manage/cinemas/{cinemaId}/rooms"))).EnumerateArray());
        Assert.True((await Json(await client.GetAsync("/api/manage/rooms"))).GetArrayLength() >= 1);
        Assert.Equal("Phòng API", (await Json(await client.GetAsync($"/api/manage/rooms/{roomId}/layout"))).GetProperty("name").GetString());
        Assert.Equal("A3", (await Json(await client.PostAsync($"/api/manage/rows/{rowId}/seats", null), HttpStatusCode.Created)).GetProperty("name").GetString());
        Assert.Equal("Inactive", (await Json(await client.PutAsJsonAsync($"/api/manage/seats/{seatId}/status", new { status = "Inactive" }))).GetProperty("status").GetString());
        Assert.False((await Json(await client.PutAsJsonAsync($"/api/manage/rooms/{roomId}/status", new { isActive = false }))).GetProperty("isActive").GetBoolean());

        Assert.Equal("cinema_has_rooms", Code(await Json(await client.DeleteAsync($"/api/manage/cinemas/{cinemaId}"), HttpStatusCode.Conflict)));
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/manage/rooms/{roomId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/manage/cinemas/{cinemaId}")).StatusCode);
    }

    // ------------------------------------------------------------------ Suất chiếu, đồ ăn, mã giảm giá

    [Fact]
    public async Task Showtimes_CreateUpdateWeekAndDelete()
    {
        var movie = await Seed.MovieAsync("Phim lịch chiếu", minutes: 90);
        var room = await Seed.RoomAsync();
        var client = Api.Client(fx.Admin);
        var date = DateOnly.FromDateTime(Seed.Tomorrow).ToString("yyyy-MM-dd");

        Assert.Contains((await Json(await client.GetAsync("/api/manage/movie-options"))).EnumerateArray(), m => m.GetProperty("id").GetInt32() == movie.Id);
        var created = await Json(await client.PostAsJsonAsync("/api/manage/showtimes",
            new { roomId = room.Id, movieId = movie.Id, date, startTime = "09:00" }), HttpStatusCode.Created);
        var showtime = created.GetProperty("showtimes")[0];
        Assert.Equal("10:45", showtime.GetProperty("endTime").GetString()); // 90 phút + 15 phút quảng cáo
        var id = showtime.GetProperty("id").GetInt32();

        Assert.Equal("13:00", (await Json(await client.PutAsJsonAsync($"/api/manage/showtimes/{id}",
            new { movieId = movie.Id, date, startTime = "13:00" }))).GetProperty("startTime").GetString());
        Assert.Single((await Json(await client.GetAsync($"/api/manage/rooms/{room.Id}/showtimes?weekStart={date}"))).GetProperty("showtimes").EnumerateArray());
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/manage/showtimes/{id}")).StatusCode);
    }

    [Fact]
    public async Task Foods_CrudWithMultipart()
    {
        var client = Api.Client(fx.Owner);
        var form = new MultipartFormDataContent
        {
            { new StringContent("Nước API"), "name" }, { new StringContent("25000"), "price" },
            { new StringContent("3"), "stock" }, { new StringContent("Active"), "status" },
            { new ByteArrayContent([1]) { Headers = { ContentType = new("image/png") } }, "image", "n.png" },
        };
        var created = await Json(await client.PostAsync("/api/manage/foods", form), HttpStatusCode.Created);
        var id = created.GetProperty("id").GetInt32();
        Assert.Contains((await Json(await client.GetAsync("/api/manage/foods"))).EnumerateArray(), f => f.GetProperty("id").GetInt32() == id);

        var update = new MultipartFormDataContent
        {
            { new StringContent("Nước API 2"), "name" }, { new StringContent("26000"), "price" },
            { new StringContent("0"), "stock" }, { new StringContent("Inactive"), "status" },
        };
        Assert.Equal("Nước API 2", (await Json(await client.PutAsync($"/api/manage/foods/{id}", update))).GetProperty("name").GetString());
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/manage/foods/{id}")).StatusCode);
    }

    [Fact]
    public async Task Discounts_CrudCheckAndAvailable()
    {
        var owner = Api.Client(fx.Owner);
        var today = DateOnly.FromDateTime(DateTime.Today);
        var created = await Json(await owner.PostAsJsonAsync("/api/manage/discounts",
            new { code = "apiten", percent = 10, startDate = today.ToString("yyyy-MM-dd"), endDate = today.AddDays(5).ToString("yyyy-MM-dd") }), HttpStatusCode.Created);
        var id = created.GetProperty("id").GetInt32();
        Assert.Equal("APITEN", created.GetProperty("code").GetString());
        Assert.True((await Json(await owner.GetAsync("/api/manage/discounts"))).GetArrayLength() >= 1);
        Assert.Equal(20, (await Json(await owner.PutAsJsonAsync($"/api/manage/discounts/{id}",
            new { code = "APITEN", percent = 20, startDate = today.ToString("yyyy-MM-dd"), endDate = today.AddDays(5).ToString("yyyy-MM-dd") }))).GetProperty("percent").GetInt32());

        var customer = Api.Client(fx.Customer);
        Assert.Equal(20, (await Json(await customer.GetAsync("/api/discounts/check?code=apiten"))).GetProperty("percent").GetInt32());
        Assert.Contains((await Json(await customer.GetAsync("/api/discounts/available"))).EnumerateArray(), d => d.GetProperty("code").GetString() == "APITEN");
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/manage/discounts/{id}")).StatusCode);
    }

    // ------------------------------------------------------------------ Đặt vé, soát vé, báo cáo

    [Fact]
    public async Task Booking_QuoteCheckoutPayAndCheckIn()
    {
        var room = await Seed.RoomAsync();
        var showtime = await Seed.ShowtimeAsync(await Seed.MovieAsync("Phim đặt vé API"), room, DateTime.Today.AddDays(1));
        var seat = Seed.SeatsOf(room)[0];
        var customer = Api.Client(fx.Customer);
        var request = new { showtimeId = showtime.Id, seatIds = new[] { seat.Id }, items = Array.Empty<object>() };

        Assert.Equal(8, (await Json(await customer.GetAsync($"/api/showtimes/{showtime.Id}/seats"))).GetProperty("maxSeatsPerBooking").GetInt32());
        Assert.Equal(SeatPricing.Regular, (await Json(await customer.PostAsJsonAsync("/api/bookings/quote", request))).GetProperty("total").GetInt32());

        var checkout = await Json(await customer.PostAsJsonAsync("/api/bookings/checkout", request));
        var orderId = checkout.GetProperty("orderId").GetString()!;
        Assert.Equal(HttpStatusCode.NoContent, (await customer.DeleteAsync($"/api/showtimes/{showtime.Id}/hold")).StatusCode);

        Api.Gateway.NextReturn = new PaymentReturn(true, true, orderId, SeatPricing.Regular, "T1", "00");
        var paid = await Json(await customer.GetAsync($"/api/bookings/payment-result?vnp_TxnRef={orderId}"));
        Assert.True(paid.GetProperty("success").GetBoolean());
        var code = paid.GetProperty("ticketCode").GetString()!;
        var bookingId = paid.GetProperty("bookingId").GetInt32();

        Assert.Contains((await Json(await customer.GetAsync("/api/bookings/me"))).EnumerateArray(), b => b.GetProperty("id").GetInt32() == bookingId);
        Assert.Equal(code, (await Json(await customer.GetAsync($"/api/bookings/{bookingId}"))).GetProperty("ticketCode").GetString());

        var staff = Api.Client(fx.Staff);
        Assert.Equal(JsonValueKind.Object, (await Json(await staff.GetAsync("/api/staff/today"))).ValueKind);
        Assert.Contains("Chưa đến giờ", (await Json(await staff.GetAsync($"/api/staff/tickets/{code}"))).GetProperty("reason").GetString());
        Assert.Equal("check_in_not_allowed", Code(await Json(await staff.PostAsync($"/api/staff/tickets/{code}/check-in", null), HttpStatusCode.Conflict)));

        var report = await Json(await Api.Client(fx.Owner).GetAsync("/api/reports/dashboard?months=3"));
        Assert.Equal(3, report.GetProperty("revenueByMonth").GetArrayLength());
    }

    [Fact]
    public async Task Reviews_PostRequiresWatchedMovie()
    {
        var movie = await Seed.MovieAsync();
        var response = await Json(await Api.Client(fx.Customer).PostAsJsonAsync($"/api/movies/{movie.Id}/reviews",
            new { rating = 5, comment = "Hay lắm" }), HttpStatusCode.Forbidden);
        Assert.Equal("review_not_allowed", Code(response));
    }
}

/// <summary>Giới hạn tần suất đăng nhập: chạy trên ứng dụng riêng để không ảnh hưởng các test đăng nhập khác.</summary>
[Collection(ApiCollection.Name)]
public class RateLimitTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    [Fact]
    public async Task Login_TooManyRequestsReturns429()
    {
        var client = api.Client();
        HttpResponseMessage? last = null;
        for (var i = 0; i < 12; i++)
            last = await client.PostAsJsonAsync("/api/auth/login", new { email = "x@test.local", password = "x" });

        Assert.Equal((HttpStatusCode)429, last!.StatusCode);
        var body = JsonDocument.Parse(await last.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal("too_many_requests", body.GetProperty("code").GetString());
    }
}

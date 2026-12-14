using Microsoft.EntityFrameworkCore;
using CineX.Application.Cinemas.Dtos;
using CineX.Application.Common;
using CineX.Application.Discounts.Dtos;
using CineX.Application.Foods.Dtos;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Cinemas;
using CineX.Infrastructure.Discounts;
using CineX.Infrastructure.Foods;
using CineX.Tests.Support;

namespace CineX.Tests.Services;

public class FacilityServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private FacilityService Service => new(Db);

    private static CreateRoomRequest RoomRequest(int cinemaId, string name = "Phòng 1", bool active = true, params RowSpec[] rows)
        => new()
        {
            CinemaId = cinemaId,
            Name = name,
            IsActive = active,
            Rows = rows.Length > 0 ? rows.ToList() : [new RowSpec { Name = "a", Type = "Regular", SeatCount = 3 }, new RowSpec { Name = "B", Type = "VIP", SeatCount = 2 }],
        };

    [Fact]
    public async Task Cinemas_ListAndCreate()
    {
        var created = await Service.CreateCinemaAsync(new CreateCinemaRequest { Name = " Rạp Mới ", Location = " 1 Lê Lợi ", City = " Huế " }, default);
        Assert.Equal(("Rạp Mới", "1 Lê Lợi", "Huế", "Active", 0),
            (created.Value!.Name, created.Value.Location, created.Value.City, created.Value.Status, created.Value.RoomCount));

        var duplicate = await Service.CreateCinemaAsync(new CreateCinemaRequest { Name = "Rạp Mới", Location = "x", City = "y" }, default);
        Assert.True(duplicate.Error!.Details!.ContainsKey("name"));

        await Seed.RoomAsync(await Seed.CinemaAsync("A Rạp"));
        var list = await Service.GetCinemasAsync(default);
        Assert.Equal(["A Rạp", "Rạp Mới"], list.Select(c => c.Name));
        Assert.Equal(1, list[0].RoomCount);
    }

    [Fact]
    public async Task DeleteCinema_OnlyWhenEmpty()
    {
        var empty = await Seed.CinemaAsync();
        var withRoom = await Seed.CinemaAsync();
        await Seed.RoomAsync(withRoom);
        var withRevenue = await Seed.CinemaAsync();
        await Seed.AddAsync(new Revenue { CinemaId = withRevenue.Id, Year = 2026, Quarter = 1, TotalRevenue = 1 });

        Assert.True((await Service.DeleteCinemaAsync(empty.Id, default)).IsSuccess);
        Assert.Equal("cinema_has_rooms", (await Service.DeleteCinemaAsync(withRoom.Id, default)).Error!.Code);
        Assert.Equal("cinema_has_revenue", (await Service.DeleteCinemaAsync(withRevenue.Id, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteCinemaAsync(9999, default)).Error!.Type);
        Assert.False(await NewContext().Cinemas.AnyAsync(c => c.Id == empty.Id));
    }

    [Fact]
    public async Task CreateRoom_BuildsRowsAndSeats()
    {
        var cinema = await Seed.CinemaAsync();
        var result = await Service.CreateRoomAsync(RoomRequest(cinema.Id, active: false), default);

        var layout = result.Value!;
        Assert.Equal(["A", "B"], layout.Rows.Select(r => r.Name));
        Assert.Equal(["A1", "A2", "A3"], layout.Rows[0].Seats.Select(s => s.Name));
        Assert.Equal("VIP", layout.Rows[1].Type);
        Assert.Equal(RoomStatuses.Inactive, (await NewContext().Rooms.SingleAsync()).Status);
    }

    [Fact]
    public async Task CreateRoom_Validates()
    {
        var cinema = await Seed.CinemaAsync();
        await Seed.RoomAsync(cinema, "Phòng 1");

        Assert.True((await Service.CreateRoomAsync(RoomRequest(9999), default)).Error!.Details!.ContainsKey("cinemaId"));
        Assert.True((await Service.CreateRoomAsync(RoomRequest(cinema.Id, " Phòng 1 "), default)).Error!.Details!.ContainsKey("name"));
        var dupRows = RoomRequest(cinema.Id, "P2", true, new RowSpec { Name = "A", SeatCount = 1 }, new RowSpec { Name = "a", SeatCount = 1 });
        Assert.Contains("trùng", (await Service.CreateRoomAsync(dupRows, default)).Error!.Message);
        var badType = RoomRequest(cinema.Id, "P3", true, new RowSpec { Name = "A", Type = "Gold", SeatCount = 1 });
        Assert.Contains("Regular hoặc VIP", (await Service.CreateRoomAsync(badType, default)).Error!.Message);
    }

    [Fact]
    public async Task Rooms_ListWithCounts()
    {
        var cinema = await Seed.CinemaAsync("Rạp X");
        var room = await Seed.RoomAsync(cinema, "P1");
        var seat = Seed.SeatsOf(room)[0];
        seat.Status = SeatStatuses.Inactive;
        await Db.Seats.Where(s => s.Id == seat.Id).ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, SeatStatuses.Inactive));

        var rooms = (await Service.GetRoomsAsync(cinema.Id, default)).Value!;
        var dto = Assert.Single(rooms);
        Assert.Equal((2, 8, 7, 3, true), (dto.RowCount, dto.SeatCount, dto.ActiveSeatCount, dto.VipSeatCount, dto.IsActive));
        Assert.Single(await Service.GetAllRoomsAsync(default));
        Assert.Equal(ErrorType.NotFound, (await Service.GetRoomsAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task RoomLayout_SortsSeatsNumerically()
    {
        var room = await Seed.RoomAsync(rows: [("A", "Regular", 11)]);
        var layout = (await Service.GetRoomLayoutAsync(room.Id, default)).Value!;
        Assert.Equal("A11", layout.Rows[0].Seats[^1].Name);
        Assert.Equal(ErrorType.NotFound, (await Service.GetRoomLayoutAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task SeatStatus_Updates()
    {
        var room = await Seed.RoomAsync();
        var seat = Seed.SeatsOf(room)[0];
        Assert.Equal("Inactive", (await Service.UpdateSeatStatusAsync(seat.Id, new UpdateSeatStatusRequest { Status = "Inactive" }, default)).Value!.Status);
        Assert.True((await Service.UpdateSeatStatusAsync(seat.Id, new UpdateSeatStatusRequest { Status = "Broken" }, default)).Error!.Details!.ContainsKey("status"));
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateSeatStatusAsync(9999, new UpdateSeatStatusRequest { Status = "Available" }, default)).Error!.Type);
    }

    [Fact]
    public async Task RoomStatus_Toggles()
    {
        var room = await Seed.RoomAsync();
        Assert.False((await Service.UpdateRoomStatusAsync(room.Id, new UpdateRoomStatusRequest { IsActive = false }, default)).Value!.IsActive);
        Assert.True((await Service.UpdateRoomStatusAsync(room.Id, new UpdateRoomStatusRequest { IsActive = true }, default)).Value!.IsActive);
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateRoomStatusAsync(9999, new UpdateRoomStatusRequest(), default)).Error!.Type);
    }

    [Fact]
    public async Task AddSeat_AppendsNextNumberUpToThirty()
    {
        var room = await Seed.RoomAsync(rows: [("C", "Regular", 2), ("D", "Regular", 30)]);
        var rowC = room.Rows.Single(r => r.RowName == "C");
        var rowD = room.Rows.Single(r => r.RowName == "D");

        Assert.Equal("C3", (await Service.AddSeatAsync(rowC.Id, default)).Value!.Name);
        Assert.Equal(3, (await NewContext().Rows.SingleAsync(r => r.Id == rowC.Id)).NumberOfColumns);
        Assert.Equal("row_full", (await Service.AddSeatAsync(rowD.Id, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.AddSeatAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task DeleteRoom_RemovesRowsAndSeats()
    {
        var room = await Seed.RoomAsync();
        Assert.True((await Service.DeleteRoomAsync(room.Id, default)).IsSuccess);
        var ctx = NewContext();
        Assert.False(await ctx.Rooms.AnyAsync());
        Assert.False(await ctx.Rows.AnyAsync());
        Assert.False(await ctx.Seats.AnyAsync());
    }

    [Fact]
    public async Task DeleteRoom_BlockedByShowtimesOrBookings()
    {
        var withShowtime = await Seed.RoomAsync();
        await Seed.ShowtimeAsync(await Seed.MovieAsync(), withShowtime);
        Assert.Equal("room_has_showtimes", (await Service.DeleteRoomAsync(withShowtime.Id, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteRoomAsync(9999, default)).Error!.Type);

        // Vé cũ trỏ tới ghế của phòng nhưng suất chiếu đã bị xoá
        var booked = await Seed.RoomAsync();
        var user = await Seed.UserAsync();
        var booking = await Seed.AddAsync(new Booking { UserId = user.Id, Status = "Pending", TicketCode = "OLD1" });
        await Seed.AddAsync(new BookingSeatsDetail { BookingId = booking.Id, SeatId = Seed.SeatsOf(booked)[0].Id, Price = 1 });
        Assert.Equal("room_has_bookings", (await Service.DeleteRoomAsync(booked.Id, default)).Error!.Code);
    }
}

public class FoodServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private readonly FakeStorage _storage = new();
    private FoodService Service => new(Db, _storage);

    private static FoodUpsertRequest Request(string status = "Active", int stock = 5) => new()
    {
        Name = "  Bắp rang  ",
        Price = 45_000,
        Stock = stock,
        Status = status,
    };

    [Fact]
    public async Task Menu_OnlyActiveSortedByPrice_AllSortedByName()
    {
        await Seed.FoodAsync("Coca", 30_000);
        await Seed.FoodAsync("Bắp", 20_000);
        await Seed.FoodAsync("Ẩn", 10_000, status: "Inactive");

        Assert.Equal(["Bắp", "Coca"], (await Service.GetMenuAsync(default)).Select(f => f.Name));
        Assert.Equal(3, (await Service.GetAllAsync(default)).Count);
    }

    [Fact]
    public async Task Create_WithImage()
    {
        var result = await Service.CreateAsync(Request(), FakeStorage.Image("pop.png"), default);
        Assert.Equal(("Bắp rang", 45_000, 5, "saved1.png"), (result.Value!.Name, result.Value.Price, result.Value.Stock!.Value, result.Value.Image));
    }

    [Theory]
    [InlineData("Paused", 5, "status")]
    [InlineData("Active", 0, "status")] // hết hàng thì không được mở bán
    public async Task Create_ValidatesStatus(string status, int stock, string field)
        => Assert.True((await Service.CreateAsync(Request(status, stock), null, default)).Error!.Details!.ContainsKey(field));

    [Fact]
    public async Task Create_InactiveWithZeroStockIsAllowed_BadImageRejected()
    {
        Assert.True((await Service.CreateAsync(Request("Inactive", 0), null, default)).IsSuccess);
        Assert.True((await Service.CreateAsync(Request(), FakeStorage.Image("a.exe"), default)).Error!.Details!.ContainsKey("image"));
    }

    [Fact]
    public async Task Update_ReplacesImageAndDeletesOldOne()
    {
        var food = await Seed.FoodAsync(image: "old.jpg");
        var result = await Service.UpdateAsync(food.Id, Request(), FakeStorage.Image(), default);
        Assert.Equal("saved1.jpg", result.Value!.Image);
        Assert.Equal(["old.jpg"], _storage.Deleted);

        Assert.True((await Service.UpdateAsync(food.Id, Request(), null, default)).IsSuccess);
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateAsync(9999, Request(), null, default)).Error!.Type);
        Assert.NotNull((await Service.UpdateAsync(food.Id, Request("Active", 0), null, default)).Error);
    }

    [Fact]
    public async Task Update_KeepsImageSharedWithAnotherFood()
    {
        var food = await Seed.FoodAsync(image: "shared.jpg");
        await Seed.FoodAsync(image: "shared.jpg");
        await Service.UpdateAsync(food.Id, Request(), FakeStorage.Image(), default);
        Assert.Empty(_storage.Deleted);
    }

    [Fact]
    public async Task Delete_RemovesUnusedFood()
    {
        var food = await Seed.FoodAsync(image: "x.jpg");
        Assert.True((await Service.DeleteAsync(food.Id, default)).IsSuccess);
        Assert.Equal(["x.jpg"], _storage.Deleted);
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteAsync(food.Id, default)).Error!.Type);
    }

    [Fact]
    public async Task Delete_BlockedWhenSold()
    {
        var food = await Seed.FoodAsync();
        var room = await Seed.RoomAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), await Seed.ShowtimeAsync(await Seed.MovieAsync(), room), Seed.SeatsOf(room).Take(1), food: food);
        Assert.Equal("food_in_use", (await Service.DeleteAsync(food.Id, default)).Error!.Code);
    }
}

public class DiscountServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private DiscountService Service => new(Db);
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.Today);

    private static DiscountUpsertRequest Request(string code = "sale10", int percent = 10, int startOffset = 0, int endOffset = 5)
        => new() { Code = code, Percent = percent, StartDate = Today.AddDays(startOffset), EndDate = Today.AddDays(endOffset) };

    [Fact]
    public async Task GetAll_ReportsStateAndUsage()
    {
        var active = await Seed.DiscountAsync("ACTIVE");
        await Seed.DiscountAsync("SOON", start: DateTime.Today.AddDays(2), end: DateTime.Today.AddDays(20));
        await Seed.DiscountAsync("OLD", start: DateTime.Today.AddDays(-9), end: DateTime.Today.AddDays(-1));
        var room = await Seed.RoomAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), await Seed.ShowtimeAsync(await Seed.MovieAsync(), room), Seed.SeatsOf(room).Take(1), discount: active);

        var all = (await Service.GetAllAsync(default)).ToDictionary(d => d.Code!);
        Assert.Equal((DiscountStates.Active, 1), (all["ACTIVE"].State, all["ACTIVE"].UsageCount));
        Assert.Equal(DiscountStates.Upcoming, all["SOON"].State);
        Assert.Equal(DiscountStates.Expired, all["OLD"].State);
    }

    [Fact]
    public async Task Create_UppercasesCode()
    {
        var result = await Service.CreateAsync(Request(" sale10 "), default);
        Assert.Equal(("SALE10", 10, 0), (result.Value!.Code, result.Value.Percent, result.Value.UsageCount));
    }

    [Fact]
    public async Task Create_Validates()
    {
        await Seed.DiscountAsync("TAKEN");
        Assert.True((await Service.CreateAsync(Request("taken"), default)).Error!.Details!.ContainsKey("code"));
        Assert.True((await Service.CreateAsync(Request(startOffset: 3, endOffset: 1), default)).Error!.Details!.ContainsKey("endDate"));
        Assert.True((await Service.CreateAsync(Request(startOffset: -1), default)).Error!.Details!.ContainsKey("startDate"));
    }

    [Fact]
    public async Task Update_AllowsPastStartButNotPastEnd()
    {
        var discount = await Seed.DiscountAsync("CODE1");
        await Seed.DiscountAsync("CODE2");

        Assert.Equal(30, (await Service.UpdateAsync(discount.Id, Request("code1", 30, -5, 5), default)).Value!.Percent);
        Assert.True((await Service.UpdateAsync(discount.Id, Request("code1", 30, -5, -1), default)).Error!.Details!.ContainsKey("endDate"));
        Assert.True((await Service.UpdateAsync(discount.Id, Request("CODE2"), default)).Error!.Details!.ContainsKey("code"));
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateAsync(9999, Request(), default)).Error!.Type);
    }

    [Fact]
    public async Task Delete_OnlyUnusedCodes()
    {
        var unused = await Seed.DiscountAsync("UNUSED");
        var used = await Seed.DiscountAsync("USED");
        var room = await Seed.RoomAsync();
        await Seed.BookingAsync(await Seed.UserAsync(), await Seed.ShowtimeAsync(await Seed.MovieAsync(), room), Seed.SeatsOf(room).Take(1), discount: used);

        Assert.True((await Service.DeleteAsync(unused.Id, default)).IsSuccess);
        Assert.Equal("discount_in_use", (await Service.DeleteAsync(used.Id, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task Check_ValidCodeIsCaseInsensitive()
    {
        await Seed.DiscountAsync("WELCOME", 15);
        await Seed.DiscountAsync("EXPIRED", start: DateTime.Today.AddDays(-5), end: DateTime.Today.AddDays(-1));

        var ok = await Service.CheckAsync(" welcome ", default);
        Assert.Equal(("WELCOME", 15), (ok.Value!.Code, ok.Value.Percent));
        Assert.Equal("discount_invalid", (await Service.CheckAsync("EXPIRED", default)).Error!.Code);
        Assert.Equal("discount_invalid", (await Service.CheckAsync("NOPE", default)).Error!.Code);
    }

    [Fact]
    public async Task Available_OnlyCurrentCodesBestFirst()
    {
        await Seed.DiscountAsync("TEN", 10);
        await Seed.DiscountAsync("TWENTY", 20);
        await Seed.DiscountAsync("FUTURE", 50, DateTime.Today.AddDays(1), DateTime.Today.AddDays(9));
        Assert.Equal(["TWENTY", "TEN"], (await Service.GetAvailableAsync(default)).Select(d => d.Code));
    }
}

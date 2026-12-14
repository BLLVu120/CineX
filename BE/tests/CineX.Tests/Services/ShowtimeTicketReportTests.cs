using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Showtimes.Dtos;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Reports;
using CineX.Infrastructure.Showtimes;
using CineX.Infrastructure.Tickets;
using CineX.Tests.Support;

namespace CineX.Tests.Services;

public class ShowtimeManagementServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private ShowtimeManagementService Service => new(Db);
    private static readonly DateOnly Tomorrow = DateOnly.FromDateTime(Seed.Tomorrow);

    private static CreateShowtimeRequest Create(int roomId, int movieId, int hour, int minute = 0, bool autoFill = false, DateOnly? date = null)
        => new() { RoomId = roomId, MovieId = movieId, Date = date ?? Tomorrow, StartTime = new TimeOnly(hour, minute), AutoFill = autoFill };

    [Fact]
    public async Task MovieOptions_OnlyActiveWithDuration()
    {
        await Seed.MovieAsync("B phim", minutes: 90);
        await Seed.MovieAsync("A phim", minutes: 100);
        await Seed.MovieAsync("Ẩn", MovieStatuses.Inactive);
        var options = await Service.GetMovieOptionsAsync(default);
        Assert.Equal(["A phim", "B phim"], options.Select(o => o.Title));
        Assert.Equal(100, options[0].DurationMinutes);
    }

    [Fact]
    public async Task Create_SingleShowtimeAddsAdTime()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync(minutes: 120);
        var result = await Service.CreateAsync(Create(room.Id, movie.Id, 10), default);

        var created = Assert.Single(result.Value!.Showtimes);
        Assert.Equal((new TimeOnly(10, 0), new TimeOnly(12, 15), 0), (created.StartTime, created.EndTime, created.BookedSeats));
        Assert.Equal((1, 0), (result.Value.Created, result.Value.Skipped));
    }

    [Fact]
    public async Task Create_AutoFillSkipsOverlapsUntilEndOfDay()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync(minutes: 105); // mỗi suất 120 phút + 15 phút dọn
        var other = await Seed.MovieAsync();
        await Seed.ShowtimeAsync(other, room, start: new TimeSpan(12, 30, 0), length: TimeSpan.FromMinutes(60));

        var result = (await Service.CreateAsync(Create(room.Id, movie.Id, 8, autoFill: true), default)).Value!;
        // 08:00, 10:15 (trùng 12:30 → bỏ), 12:30 bỏ ..., các suất còn lại tới trước 23:59
        Assert.True(result.Created >= 4);
        Assert.True(result.Skipped >= 1);
        Assert.All(result.Showtimes, s => Assert.True(s.EndTime <= new TimeOnly(23, 59, 59)));
        Assert.DoesNotContain(result.Showtimes, s => s.StartTime < new TimeOnly(13, 30) && s.EndTime > new TimeOnly(12, 30));
    }

    [Fact]
    public async Task Create_Validates()
    {
        var room = await Seed.RoomAsync();
        var inactive = await Seed.RoomAsync(status: RoomStatuses.Inactive);
        var movie = await Seed.MovieAsync();
        var hidden = await Seed.MovieAsync(status: MovieStatuses.Inactive);
        await Seed.ShowtimeAsync(movie, room, start: new TimeSpan(10, 0, 0));

        Assert.True((await Service.CreateAsync(Create(9999, movie.Id, 10), default)).Error!.Details!.ContainsKey("roomId"));
        Assert.Equal("room_inactive", (await Service.CreateAsync(Create(inactive.Id, movie.Id, 10), default)).Error!.Code);
        Assert.True((await Service.CreateAsync(Create(room.Id, hidden.Id, 15), default)).Error!.Details!.ContainsKey("movieId"));
        Assert.Equal("showtime_overlap", (await Service.CreateAsync(Create(room.Id, movie.Id, 11), default)).Error!.Code);
        Assert.Contains("23:59", (await Service.CreateAsync(Create(room.Id, movie.Id, 23), default)).Error!.Message);
        var past = DateOnly.FromDateTime(DateTime.Today.AddDays(-1));
        Assert.Contains("quá khứ", (await Service.CreateAsync(Create(room.Id, movie.Id, 10, date: past), default)).Error!.Message);
    }

    [Fact]
    public async Task Create_MovieWithoutDurationIsRejected()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync();
        await Db.Movies.Where(m => m.Id == movie.Id).ExecuteUpdateAsync(m => m.SetProperty(x => x.Duration, (TimeSpan?)null));
        Assert.Contains("thời lượng", (await Service.CreateAsync(Create(room.Id, movie.Id, 10), default)).Error!.Message);
    }

    [Fact]
    public async Task Week_ReturnsShowtimesOfThatWeek()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync();
        var monday = new DateOnly(2030, 1, 7);
        await Seed.ShowtimeAsync(movie, room, date: new DateTime(2030, 1, 9));
        await Seed.ShowtimeAsync(movie, room, date: new DateTime(2030, 1, 14)); // tuần sau

        var week = (await Service.GetWeekAsync(room.Id, new DateOnly(2030, 1, 10), default)).Value!;
        Assert.Equal(monday, week.WeekStart);
        Assert.Single(week.Showtimes);
        Assert.Equal(ErrorType.NotFound, (await Service.GetWeekAsync(9999, null, default)).Error!.Type);
        Assert.True((await Service.GetWeekAsync(room.Id, null, default)).IsSuccess);
    }

    [Fact]
    public async Task Update_MovesShowtimeAndChecksOverlap()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync(minutes: 60);
        var target = await Seed.ShowtimeAsync(movie, room, start: new TimeSpan(9, 0, 0));
        await Seed.ShowtimeAsync(movie, room, start: new TimeSpan(14, 0, 0));
        var request = new UpdateShowtimeRequest { MovieId = movie.Id, Date = Tomorrow, StartTime = new TimeOnly(11, 0) };

        var updated = (await Service.UpdateAsync(target.Id, request, default)).Value!;
        Assert.Equal((new TimeOnly(11, 0), new TimeOnly(12, 15)), (updated.StartTime, updated.EndTime));
        Assert.Equal("showtime_overlap",
            (await Service.UpdateAsync(target.Id, request with { StartTime = new TimeOnly(13, 30) }, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateAsync(9999, request, default)).Error!.Type);
        Assert.NotNull((await Service.UpdateAsync(target.Id, request with { MovieId = 9999 }, default)).Error);
        Assert.NotNull((await Service.UpdateAsync(target.Id, request with { StartTime = new TimeOnly(23, 30) }, default)).Error);
    }

    [Fact]
    public async Task UpdateAndDelete_BlockedWhenTicketsSold()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync();
        var sold = await Seed.ShowtimeAsync(movie, room);
        await Seed.BookingAsync(await Seed.UserAsync(), sold, Seed.SeatsOf(room).Take(1));
        var request = new UpdateShowtimeRequest { MovieId = movie.Id, Date = Tomorrow, StartTime = new TimeOnly(15, 0) };

        Assert.Equal("showtime_has_bookings", (await Service.UpdateAsync(sold.Id, request, default)).Error!.Code);
        Assert.Equal("showtime_has_bookings", (await Service.DeleteAsync(sold.Id, default)).Error!.Code);
    }

    [Fact]
    public async Task Delete_RemovesEmptyShowtime()
    {
        var showtime = await Seed.ShowtimeAsync(await Seed.MovieAsync(), await Seed.RoomAsync());
        Assert.True((await Service.DeleteAsync(showtime.Id, default)).IsSuccess);
        Assert.False(await NewContext().Showtimes.AnyAsync());
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteAsync(showtime.Id, default)).Error!.Type);
    }
}

public class TicketServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private TicketService Service => new(Db);

    private async Task<(Showtime Showtime, Room Room, User User)> ShowAsync(DateTime date, TimeSpan start, TimeSpan? length = null)
    {
        var room = await Seed.RoomAsync();
        var showtime = await Seed.ShowtimeAsync(await Seed.MovieAsync("Phim soát vé"), room, date, start, length);
        return (showtime, room, await Seed.UserAsync(fullName: "Khách", phone: "0909"));
    }

    /// <summary>Suất bắt đầu sau 30 phút (đã vào giờ soát vé), không vượt quá 23:59:59 kể cả khi chạy gần nửa đêm.</summary>
    private Task<(Showtime, Room, User)> SoonAsync()
    {
        var start = DateTime.Now.AddMinutes(30);
        var length = TimeSpan.FromMinutes(Math.Min(10, (new TimeSpan(23, 59, 59) - start.TimeOfDay).TotalMinutes));
        return ShowAsync(start.Date, new TimeSpan(start.Hour, start.Minute, 0), length);
    }

    [Fact]
    public async Task Lookup_FindsTicketCaseInsensitive()
    {
        var (showtime, room, user) = await SoonAsync();
        await Seed.BookingAsync(user, showtime, Seed.SeatsOf(room).Take(2), code: "AB123456");

        var result = (await Service.LookupAsync(" ab123456 ", default)).Value!;
        Assert.True(result.CanCheckIn);
        Assert.Equal(("Phim soát vé", "Khách", "0909", 2), (result.Booking.MovieTitle, result.Booking.CustomerName, result.Booking.CustomerPhone, result.Booking.Seats.Count));
        Assert.Equal("ticket_not_found", (await Service.LookupAsync("ZZ000000", default)).Error!.Code);
    }

    [Fact]
    public async Task CheckIn_ConfirmsOnceThenRejects()
    {
        var (showtime, room, user) = await SoonAsync();
        await Seed.BookingAsync(user, showtime, Seed.SeatsOf(room).Take(1), code: "CK000001");

        var first = await Service.CheckInAsync("CK000001", default);
        Assert.Equal(BookingStatuses.Confirmed, first.Value!.Booking.Status);
        Assert.False(first.Value.CanCheckIn);

        var second = await Service.CheckInAsync("CK000001", default);
        Assert.Equal("check_in_not_allowed", second.Error!.Code);
        Assert.Contains("đã được soát", second.Error.Message);
        Assert.Equal("ticket_not_found", (await Service.CheckInAsync("NOPE", default)).Error!.Code);
    }

    [Fact]
    public async Task Lookup_TooEarlyExpiredAndCanceled()
    {
        var (future, room, user) = await ShowAsync(DateTime.Today.AddDays(2), new TimeSpan(10, 0, 0));
        await Seed.BookingAsync(user, future, Seed.SeatsOf(room).Take(1), code: "EARLY001");
        Assert.Contains("Chưa đến giờ", (await Service.LookupAsync("EARLY001", default)).Value!.Reason);

        var (past, room2, user2) = await ShowAsync(DateTime.Today.AddDays(-1), new TimeSpan(10, 0, 0));
        await Seed.BookingAsync(user2, past, Seed.SeatsOf(room2).Take(1), code: "LATE0001");
        await Seed.BookingAsync(user2, past, Seed.SeatsOf(room2).Skip(1).Take(1), BookingStatuses.Canceled, code: "CANC0001");
        Assert.Contains("hết hạn", (await Service.LookupAsync("LATE0001", default)).Value!.Reason);
        Assert.Contains("huỷ", (await Service.LookupAsync("CANC0001", default)).Value!.Reason);
    }

    [Fact]
    public async Task Today_CountsBookingsAndCheckIns()
    {
        var room = await Seed.RoomAsync();
        var movie = await Seed.MovieAsync();
        var user = await Seed.UserAsync();
        var later = await Seed.ShowtimeAsync(movie, room, DateTime.Today, new TimeSpan(23, 0, 0), TimeSpan.FromMinutes(59));
        await Seed.ShowtimeAsync(movie, room, DateTime.Today, new TimeSpan(0, 0, 0), TimeSpan.FromMinutes(1)); // đã chiếu xong
        await Seed.ShowtimeAsync(movie, room, Seed.Tomorrow);
        var seats = Seed.SeatsOf(room);
        await Seed.BookingAsync(user, later, seats.Take(2));
        await Seed.BookingAsync(user, later, seats.Skip(2).Take(1), BookingStatuses.Confirmed);
        await Seed.BookingAsync(user, later, seats.Skip(3).Take(1), BookingStatuses.Canceled);

        var today = await Service.GetTodayAsync(default);
        Assert.Equal((2, 2, 1), (today.ShowtimesToday, today.TicketsToday, today.CheckedInToday));
        var upcoming = Assert.Single(today.Upcoming);
        Assert.Equal((3, 1), (upcoming.Booked, upcoming.CheckedIn));
    }
}

public class ReportServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    [Fact]
    public async Task Dashboard_AggregatesRevenue()
    {
        var cinemaA = await Seed.CinemaAsync("Rạp A");
        var cinemaB = await Seed.CinemaAsync("Rạp B");
        var roomA = await Seed.RoomAsync(cinemaA);
        var roomB = await Seed.RoomAsync(cinemaB);
        var hit = await Seed.MovieAsync("Phim ăn khách");
        var flop = await Seed.MovieAsync("Phim ế");
        await Seed.MovieAsync("Ẩn", MovieStatuses.Inactive);
        var customer = await Seed.UserAsync();
        await Seed.UserAsync(roleId: SystemRoles.StaffId);
        var s1 = await Seed.ShowtimeAsync(hit, roomA);
        var s2 = await Seed.ShowtimeAsync(flop, roomB);
        var thisMonth = new DateTime(DateTime.Today.Year, DateTime.Today.Month, 1);

        await Seed.BookingAsync(customer, s1, Seed.SeatsOf(roomA).Take(2), total: 300_000, bookedAt: thisMonth.AddHours(1));
        await Seed.BookingAsync(customer, s2, Seed.SeatsOf(roomB).Take(1), total: 100_000, bookedAt: thisMonth.AddHours(2));
        await Seed.BookingAsync(customer, s1, Seed.SeatsOf(roomA).Skip(2).Take(1), BookingStatuses.Canceled, total: 999_000, bookedAt: thisMonth.AddHours(3));
        await Seed.BookingAsync(customer, s1, Seed.SeatsOf(roomA).Skip(3).Take(1), total: 50_000, bookedAt: thisMonth.AddMonths(-1).AddDays(1));

        var dashboard = await new ReportService(Db).GetDashboardAsync(3, default);

        Assert.Equal((1, 1, 2, 2), (dashboard.TotalCustomers, dashboard.TotalStaffAccounts, dashboard.ActiveMovies, dashboard.UpcomingShowtimes));
        Assert.Equal((400_000L, 50_000L, 3, 2), (dashboard.RevenueThisMonth, dashboard.RevenueLastMonth, dashboard.TicketsThisMonth, dashboard.BookingsThisMonth));
        Assert.Equal(3, dashboard.RevenueByMonth.Count);
        Assert.Equal((thisMonth.ToString("yyyy-MM"), 400_000L), (dashboard.RevenueByMonth[^1].Month, dashboard.RevenueByMonth[^1].Revenue));
        Assert.Equal(["Phim ăn khách", "Phim ế"], dashboard.TopMovies.Select(m => m.Title));
        Assert.Equal(350_000L, dashboard.TopMovies[0].Revenue);
        Assert.Equal(["Rạp A", "Rạp B"], dashboard.RevenueByCinema.Select(c => c.CinemaName));
    }

    [Fact]
    public async Task Dashboard_ClampsMonths()
    {
        var service = new ReportService(Db);
        Assert.Single((await service.GetDashboardAsync(0, default)).RevenueByMonth);
        Assert.Equal(24, (await service.GetDashboardAsync(100, default)).RevenueByMonth.Count);
    }
}

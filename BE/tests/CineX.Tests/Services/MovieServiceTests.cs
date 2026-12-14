using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Movies.Dtos;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Movies;
using CineX.Tests.Support;

namespace CineX.Tests.Services;

public class MovieCatalogServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private MovieCatalogService Service => new(Db);

    [Fact]
    public async Task Home_SplitsNowShowingAndComingSoon()
    {
        var now = await Seed.MovieAsync("Đang chiếu", release: DateTime.Today.AddDays(-1));
        await Seed.MovieAsync("Sắp chiếu", release: DateTime.Today.AddDays(5));
        await Seed.MovieAsync("Đã ẩn", MovieStatuses.Inactive);
        var user = await Seed.UserAsync();
        await Seed.AddAsync(new Feedback { MovieId = now.Id, UserId = user.Id, Rate = 4, Comments = "Hay" });
        await Seed.AddAsync(new Feedback { MovieId = now.Id, UserId = user.Id, Rate = 5, Comments = "Rất hay" });

        var home = await Service.GetHomeAsync(default);
        Assert.Equal(["Đang chiếu"], home.NowShowing.Select(m => m.Title));
        Assert.Equal(["Sắp chiếu"], home.ComingSoon.Select(m => m.Title));
        Assert.Equal((4.5, 2), (home.NowShowing[0].AverageRating, home.NowShowing[0].ReviewCount));
        Assert.Equal(["Đang chiếu"], home.Featured.Select(m => m.Title));
    }

    [Fact]
    public async Task Home_FeaturedOrdersByUpcomingShowtimes()
    {
        var few = await Seed.MovieAsync("Ít suất");
        var many = await Seed.MovieAsync("Nhiều suất");
        var room = await Seed.RoomAsync();
        await Seed.ShowtimeAsync(many, room, start: new TimeSpan(9, 0, 0));
        await Seed.ShowtimeAsync(many, room, start: new TimeSpan(14, 0, 0));
        await Seed.ShowtimeAsync(few, room, start: new TimeSpan(19, 0, 0));

        Assert.Equal(["Nhiều suất", "Ít suất"], (await Service.GetHomeAsync(default)).Featured.Select(m => m.Title));
    }

    [Fact]
    public async Task Search_FiltersAndPaginates()
    {
        var action = await Seed.CategoryAsync("Hành động");
        var comedy = await Seed.CategoryAsync("Hài");
        await Seed.MovieAsync("Spider 100%", release: DateTime.Today.AddDays(-3), categories: [action, comedy]);
        await Seed.MovieAsync("Batman", release: DateTime.Today.AddDays(-2), categories: [action]);
        await Seed.MovieAsync("Toy Story", release: DateTime.Today.AddDays(3), categories: [comedy]);

        Assert.Equal(["Spider 100%"], (await Service.SearchAsync(new MovieQuery { Search = "100%" }, default)).Items.Select(m => m.Title));
        Assert.Equal(["Batman", "Spider 100%"], (await Service.SearchAsync(new MovieQuery { CategoryId = action.Id }, default)).Items.Select(m => m.Title));
        Assert.Equal(["Toy Story"], (await Service.SearchAsync(new MovieQuery { Tab = MovieTabs.ComingSoon }, default)).Items.Select(m => m.Title));
        Assert.Equal(2, (await Service.SearchAsync(new MovieQuery { Tab = MovieTabs.NowShowing }, default)).TotalItems);
        Assert.Equal("Hài, Hành động", (await Service.SearchAsync(new MovieQuery { Search = "spider" }, default)).Items[0].Category);

        var page = await Service.SearchAsync(new MovieQuery { Page = 2, PageSize = 2 }, default);
        Assert.Equal((3, 2, 1), (page.TotalItems, page.TotalPages, page.Items.Count));
    }

    [Fact]
    public async Task Categories_SortedByName()
    {
        await Seed.CategoryAsync("Kinh dị");
        await Seed.CategoryAsync("Hài");
        Assert.Equal(["Hài", "Kinh dị"], (await Service.GetCategoriesAsync(default)).Select(c => c.Name));
    }

    [Fact]
    public async Task Detail_ActiveMovieWithStats()
    {
        var movie = await Seed.MovieAsync("Matrix", release: DateTime.Today.AddDays(1));
        await Db.Movies.Where(m => m.Id == movie.Id)
            .ExecuteUpdateAsync(m => m.SetProperty(x => x.TrailerUrl, "https://youtu.be/abc"));
        var hidden = await Seed.MovieAsync(status: MovieStatuses.Inactive);

        var detail = (await Service.GetDetailAsync(movie.Id, default)).Value!;
        Assert.Equal(("Matrix", 0, false, "https://www.youtube.com/embed/abc"),
            (detail.Title, detail.ReviewCount, detail.IsNowShowing, detail.TrailerEmbedUrl));
        Assert.Single(detail.CategoryIds);
        Assert.Equal(ErrorType.NotFound, (await Service.GetDetailAsync(hidden.Id, default)).Error!.Type);
    }

    [Fact]
    public async Task Showtimes_GroupedByDayAndCinemaWithAvailableSeats()
    {
        var movie = await Seed.MovieAsync();
        var cinemaB = await Seed.CinemaAsync("B Rạp");
        var cinemaA = await Seed.CinemaAsync("A Rạp");
        var roomA = await Seed.RoomAsync(cinemaA);
        var roomB = await Seed.RoomAsync(cinemaB);
        var inactiveRoom = await Seed.RoomAsync(cinemaA, status: RoomStatuses.Inactive);
        var s1 = await Seed.ShowtimeAsync(movie, roomA, start: new TimeSpan(18, 0, 0));
        await Seed.ShowtimeAsync(movie, roomA, start: new TimeSpan(9, 0, 0));
        await Seed.ShowtimeAsync(movie, roomB, date: Seed.Tomorrow.AddDays(1));
        await Seed.ShowtimeAsync(movie, inactiveRoom);
        await Seed.ShowtimeAsync(movie, roomA, date: Seed.Tomorrow.AddDays(10)); // ngoài 7 ngày
        await Seed.ShowtimeAsync(movie, roomA, date: DateTime.Today.AddDays(-1));
        await Seed.BookingAsync(await Seed.UserAsync(), s1, Seed.SeatsOf(roomA).Take(2));

        var days = (await Service.GetShowtimesAsync(movie.Id, default)).Value!;
        Assert.Equal(2, days.Count);
        var first = Assert.Single(days[0].Cinemas);
        Assert.Equal("A Rạp", first.CinemaName);
        Assert.Equal([new TimeOnly(9, 0), new TimeOnly(18, 0)], first.Showtimes.Select(s => s.StartTime));
        Assert.Equal([8, 6], first.Showtimes.Select(s => s.AvailableSeats));
        Assert.Equal("B Rạp", days[1].Cinemas[0].CinemaName);

        Assert.Equal(ErrorType.NotFound, (await Service.GetShowtimesAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task Reviews_ListAndPermission()
    {
        var movie = await Seed.MovieAsync();
        var reviewer = await Seed.UserAsync(fullName: "Người xem");
        var watcher = await Seed.UserAsync();
        var stranger = await Seed.UserAsync();
        await Seed.AddAsync(new Feedback { MovieId = movie.Id, UserId = reviewer.Id, Rate = 3, Comments = "Ổn", CreateAt = DateTime.Now });
        var room = await Seed.RoomAsync();
        await Seed.BookingAsync(watcher, await Seed.ShowtimeAsync(movie, room), Seed.SeatsOf(room).Take(1), BookingStatuses.Confirmed);

        var anonymous = (await Service.GetReviewsAsync(movie.Id, null, default)).Value!;
        Assert.Equal((1, 3.0, false), (anonymous.Count, anonymous.AverageRating, anonymous.CanReview));
        Assert.Equal("Người xem", anonymous.Items[0].FullName);
        Assert.Contains("Đăng nhập", anonymous.CannotReviewReason);

        Assert.Contains("đã đánh giá", (await Service.GetReviewsAsync(movie.Id, reviewer.Id, default)).Value!.CannotReviewReason);
        Assert.True((await Service.GetReviewsAsync(movie.Id, watcher.Id, default)).Value!.CanReview);
        Assert.Contains("sau khi đã xem", (await Service.GetReviewsAsync(movie.Id, stranger.Id, default)).Value!.CannotReviewReason);
        Assert.Equal(ErrorType.NotFound, (await Service.GetReviewsAsync(9999, null, default)).Error!.Type);
    }

    [Fact]
    public async Task AddReview_OnlyAfterWatching()
    {
        var movie = await Seed.MovieAsync();
        var watcher = await Seed.UserAsync(fullName: "Khán giả");
        var stranger = await Seed.UserAsync();
        var room = await Seed.RoomAsync();
        await Seed.BookingAsync(watcher, await Seed.ShowtimeAsync(movie, room), Seed.SeatsOf(room).Take(1), BookingStatuses.Confirmed);
        var request = new CreateReviewRequest { Rating = 5, Comment = "  Tuyệt vời  " };

        var ok = await Service.AddReviewAsync(movie.Id, watcher.Id, request, default);
        Assert.Equal(("Khán giả", 5.0, "Tuyệt vời"), (ok.Value!.FullName, ok.Value.Rating, ok.Value.Comment));
        Assert.Equal("review_not_allowed", (await Service.AddReviewAsync(movie.Id, watcher.Id, request, default)).Error!.Code);
        Assert.Equal("review_not_allowed", (await Service.AddReviewAsync(movie.Id, stranger.Id, request, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.AddReviewAsync(9999, watcher.Id, request, default)).Error!.Type);
    }
}

public class AdminMovieServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private readonly FakeStorage _storage = new();
    private AdminMovieService Service => new(Db, _storage);

    private static MovieUpsertRequest Request(params int[] categoryIds) => new()
    {
        Title = "  Phim Mới ",
        Description = " Mô tả ",
        CategoryIds = categoryIds.ToList(),
        ReleaseDate = new DateOnly(2026, 12, 1),
        DurationMinutes = 130,
        TrailerUrl = " ",
        Actors = " A, B ",
        Director = " Đạo diễn ",
        AgeRating = "T13",
        Language = " Tiếng Việt ",
        Status = "Active",
    };

    [Fact]
    public async Task Create_SavesMovieWithCategoriesAndPoster()
    {
        var c1 = await Seed.CategoryAsync("Hành động");
        var c2 = await Seed.CategoryAsync("Hài");

        var result = await Service.CreateAsync(Request(c2.Id, c1.Id), FakeStorage.Image("p.jpg"), default);

        var dto = result.Value!;
        Assert.Equal(("Phim Mới", "saved1.jpg", 130, "Hài, Hành động"), (dto.Title, dto.Poster, dto.DurationMinutes!.Value, dto.Category));
        Assert.Equal([c2.Id, c1.Id], dto.CategoryIds); // thể loại chính đứng đầu
        Assert.Null(dto.TrailerUrl);
        Assert.Equal(("A, B", "Tiếng Việt", "T13"), (dto.Actors, dto.Language, dto.AgeRating));
    }

    [Fact]
    public async Task Create_Validates()
    {
        var category = await Seed.CategoryAsync();
        Assert.True((await Service.CreateAsync(Request(category.Id), null, default)).Error!.Details!.ContainsKey("poster"));
        Assert.True((await Service.CreateAsync(Request(), FakeStorage.Image(), default)).Error!.Details!.ContainsKey("categoryIds"));
        Assert.True((await Service.CreateAsync(Request(9999), FakeStorage.Image(), default)).Error!.Details!.ContainsKey("categoryIds"));
        Assert.True((await Service.CreateAsync(Request(category.Id) with { Status = "Poster" }, FakeStorage.Image(), default)).Error!.Details!.ContainsKey("status"));
        Assert.True((await Service.CreateAsync(Request(category.Id), FakeStorage.Image("x.txt"), default)).Error!.Details!.ContainsKey("poster"));
        Assert.Empty(_storage.Saved);
    }

    [Fact]
    public async Task Update_ReplacesCategoriesAndPoster()
    {
        var c1 = await Seed.CategoryAsync("Một");
        var c2 = await Seed.CategoryAsync("Hai");
        var movie = await Seed.MovieAsync(categories: [c1]);

        var result = await Service.UpdateAsync(movie.Id, Request(c2.Id), FakeStorage.Image(), default);

        Assert.Equal([c2.Id], result.Value!.CategoryIds);
        Assert.Equal(["poster.jpg"], _storage.Deleted);
        Assert.Equal(c2.Id, (await NewContext().Movies.SingleAsync(m => m.Id == movie.Id)).CategoryId);
    }

    [Fact]
    public async Task Update_WithoutPosterKeepsIt_AndHandlesErrors()
    {
        var category = await Seed.CategoryAsync();
        var movie = await Seed.MovieAsync(categories: [category]);
        Assert.Equal("poster.jpg", (await Service.UpdateAsync(movie.Id, Request(category.Id), null, default)).Value!.Poster);
        Assert.Empty(_storage.Deleted);
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateAsync(9999, Request(category.Id), null, default)).Error!.Type);
        Assert.NotNull((await Service.UpdateAsync(movie.Id, Request(), null, default)).Error);
    }

    [Fact]
    public async Task UpdateStatus()
    {
        var movie = await Seed.MovieAsync();
        Assert.Equal("Inactive", (await Service.UpdateStatusAsync(movie.Id, new UpdateMovieStatusRequest { Status = "Inactive" }, default)).Value!.Status);
        Assert.True((await Service.UpdateStatusAsync(movie.Id, new UpdateMovieStatusRequest { Status = "Poster" }, default)).Error!.Details!.ContainsKey("status"));
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateStatusAsync(9999, new UpdateMovieStatusRequest { Status = "Active" }, default)).Error!.Type);
    }

    [Fact]
    public async Task GetMovie_FoundAndNotFound()
    {
        var movie = await Seed.MovieAsync("Có");
        await Seed.ShowtimeAsync(movie, await Seed.RoomAsync());
        var dto = (await Service.GetMovieAsync(movie.Id, default)).Value!;
        Assert.Equal(("Có", 1), (dto.Title, dto.ShowtimeCount));
        Assert.Equal(ErrorType.NotFound, (await Service.GetMovieAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task GetMovies_FiltersAndSorts()
    {
        var drama = await Seed.CategoryAsync("Chính kịch");
        await Seed.MovieAsync("Beta", release: new DateTime(2026, 1, 1), categories: [drama]);
        await Seed.MovieAsync("Alpha", release: new DateTime(2026, 3, 1));
        await Seed.MovieAsync("Gamma", MovieStatuses.Inactive, new DateTime(2026, 2, 1));

        async Task<IEnumerable<string>> Titles(AdminMovieQuery q) => (await Service.GetMoviesAsync(q, default)).Items.Select(m => m.Title);
        Assert.Equal(["Alpha", "Gamma", "Beta"], await Titles(new AdminMovieQuery()));
        Assert.Equal(["Alpha", "Beta", "Gamma"], await Titles(new AdminMovieQuery { Sort = "asc" }));
        Assert.Equal(["Gamma", "Beta", "Alpha"], await Titles(new AdminMovieQuery { Sort = "desc" }));
        Assert.Equal(["Beta", "Gamma", "Alpha"], await Titles(new AdminMovieQuery { SortBy = "release", Sort = "asc" }));
        Assert.Equal(["Alpha", "Gamma", "Beta"], await Titles(new AdminMovieQuery { SortBy = "release", Sort = "desc" }));
        Assert.Equal(["Beta"], await Titles(new AdminMovieQuery { CategoryId = drama.Id }));
        Assert.Equal(["Gamma"], await Titles(new AdminMovieQuery { Status = "Inactive" }));
        Assert.Equal(["Alpha"], await Titles(new AdminMovieQuery { Search = "ALP" }));
        Assert.Equal(3, (await Service.GetMoviesAsync(new AdminMovieQuery { Search = "diễn" }, default)).TotalItems);
    }
}

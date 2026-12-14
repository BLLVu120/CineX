using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Movies.Dtos;
using CineX.Application.Movies.Interfaces;
using CineX.Application.Movies.Services;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Movies;

public sealed class MovieCatalogService(CinemaDbContext db) : IMovieCatalogService
{
    /// <summary>Số ngày lịch chiếu hiển thị cho khách.</summary>
    private const int ShowtimeDays = 7;

    public async Task<HomeDto> GetHomeAsync(CancellationToken cancellationToken)
    {
        var today = DateTime.Today;
        var nowShowing = await Cards(db.Movies.Where(m => m.Status == MovieStatuses.Active && m.ReleaseDate <= today)
            .OrderByDescending(m => m.ReleaseDate), 12, cancellationToken);
        var comingSoon = await Cards(db.Movies.Where(m => m.Status == MovieStatuses.Active && m.ReleaseDate > today)
            .OrderBy(m => m.ReleaseDate), 12, cancellationToken);

        // Banner: tất cả phim đang chiếu, phim có nhiều suất sắp tới nhất đứng đầu
        var featuredRows = await db.Movies.AsNoTracking()
            .Where(m => m.Status == MovieStatuses.Active && m.ReleaseDate <= today)
            .OrderByDescending(m => m.Showtimes.Count(s => s.Date >= today)).ThenByDescending(m => m.ReleaseDate)
            .Select(m => new
            {
                m.Id, m.Title, m.Poster, Categories = m.Categories.OrderBy(c => c.Name).Select(c => c.Name).ToList(), m.Duration, m.ReleaseDate, m.Description, m.Director, m.TrailerUrl, m.AgeRating,
                Avg = m.Feedbacks.Select(f => f.Rate ?? 0).DefaultIfEmpty().Average(),
            })
            .ToListAsync(cancellationToken);
        var featured = featuredRows.Select(m => new FeaturedMovieDto(m.Id, m.Title ?? "", m.Poster, CategoryNames.Join(m.Categories),
            m.Duration.ToMinutes(), m.ReleaseDate.ToDateOnly(), Math.Round(m.Avg, 1), m.Description, m.Director,
            TrailerUrl.ToEmbedUrl(m.TrailerUrl), m.AgeRating)).ToList();
        return new HomeDto(featured, nowShowing, comingSoon);
    }

    public async Task<PagedResult<MovieCardDto>> SearchAsync(MovieQuery query, CancellationToken cancellationToken)
    {
        var (page, pageSize) = Paging.Normalize(query.Page, query.PageSize);
        var today = DateTime.Today;
        var movies = db.Movies.Where(m => m.Status == MovieStatuses.Active);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = Conversions.LikePattern(query.Search);
            movies = movies.Where(m => (m.Title != null && EF.Functions.ILike(m.Title, pattern, Conversions.LikeEscape))
                || (m.Actor != null && EF.Functions.ILike(m.Actor, pattern, Conversions.LikeEscape))
                || (m.Director != null && EF.Functions.ILike(m.Director, pattern, Conversions.LikeEscape)));
        }
        if (query.CategoryId.HasValue) movies = movies.Where(m => m.Categories.Any(c => c.Id == query.CategoryId));
        movies = query.Tab switch
        {
            MovieTabs.NowShowing => movies.Where(m => m.ReleaseDate <= today),
            MovieTabs.ComingSoon => movies.Where(m => m.ReleaseDate > today),
            _ => movies,
        };

        var total = await movies.CountAsync(cancellationToken);
        var ordered = query.Tab == MovieTabs.ComingSoon
            ? movies.OrderBy(m => m.ReleaseDate)
            : movies.OrderByDescending(m => m.ReleaseDate);
        var items = await Cards(ordered.Skip((page - 1) * pageSize), pageSize, cancellationToken);
        return new PagedResult<MovieCardDto>(items, page, pageSize, total);
    }

    public async Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(CancellationToken cancellationToken)
        => await db.MovieCategories.AsNoTracking().OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name ?? "")).ToListAsync(cancellationToken);

    public async Task<OperationResult<MovieDetailDto>> GetDetailAsync(int id, CancellationToken cancellationToken)
    {
        var movie = await db.Movies.AsNoTracking().Include(m => m.Categories)
            .FirstOrDefaultAsync(m => m.Id == id && m.Status == MovieStatuses.Active, cancellationToken);
        if (movie is null) return Errors.NotFound("Không tìm thấy phim.");

        var stats = await db.Feedbacks.Where(f => f.MovieId == id)
            .GroupBy(f => 1).Select(g => new { Avg = g.Average(f => f.Rate ?? 0), Count = g.Count() })
            .FirstOrDefaultAsync(cancellationToken);

        var categories = movie.Categories.OrderBy(c => c.Name).ToList();
        return new MovieDetailDto(movie.Id, movie.Title ?? "", movie.Description, movie.Poster,
            categories.Select(c => c.Id).ToList(), CategoryNames.Join(categories.Select(c => c.Name)),
            movie.ReleaseDate.ToDateOnly(), movie.Duration.ToMinutes(), movie.Director,
            movie.Actor, movie.TrailerUrl, TrailerUrl.ToEmbedUrl(movie.TrailerUrl), Math.Round(stats?.Avg ?? 0, 1),
            stats?.Count ?? 0, movie.ReleaseDate <= DateTime.Today, movie.AgeRating, movie.Language);
    }

    public async Task<OperationResult<IReadOnlyList<ShowtimeDayDto>>> GetShowtimesAsync(int movieId, CancellationToken cancellationToken)
    {
        if (!await db.Movies.AnyAsync(m => m.Id == movieId && m.Status == MovieStatuses.Active, cancellationToken))
            return Errors.NotFound("Không tìm thấy phim.");

        var now = DateTime.Now;
        var today = now.Date;
        var showtimes = await db.Showtimes.AsNoTracking()
            .Where(s => s.MovieId == movieId && s.Date >= today && s.Date < today.AddDays(ShowtimeDays)
                && (s.Room!.Status == null || s.Room.Status == RoomStatuses.Active))
            .Select(s => new
            {
                s.Id,
                s.Date,
                s.StartTime,
                s.EndTime,
                RoomName = s.Room!.Name,
                CinemaId = s.Room.CinemaId,
                CinemaName = s.Room.Cinema!.Name,
                s.Room.Cinema.Location,
                s.Room.Cinema.City,
                TotalSeats = s.Room.Rows.SelectMany(r => r.Seats).Count(seat => seat.Status == null || seat.Status == SeatStatuses.Available),
                Booked = s.Bookings.Where(b => !BookingStatuses.CanceledValues.Contains(b.Status))
                    .SelectMany(b => b.BookingSeatsDetails).Count(),
            })
            .ToListAsync(cancellationToken);

        IReadOnlyList<ShowtimeDayDto> days = showtimes
            .Where(s => s.Date!.Value.Date + (s.StartTime ?? TimeSpan.Zero) > now)
            .GroupBy(s => s.Date!.Value.Date)
            .OrderBy(g => g.Key)
            .Select(day => new ShowtimeDayDto(day.Key.ToDateOnly(), day
                .GroupBy(s => new { s.CinemaId, s.CinemaName, s.Location, s.City })
                .OrderBy(c => c.Key.CinemaName)
                .Select(c => new CinemaShowtimesDto(c.Key.CinemaId ?? 0, c.Key.CinemaName, c.Key.Location, c.Key.City,
                    c.OrderBy(s => s.StartTime)
                        .Select(s => new ShowtimeSlotDto(s.Id, s.StartTime.ToTimeOnly(), s.EndTime.ToTimeOnly(), s.RoomName,
                            Math.Max(0, s.TotalSeats - s.Booked)))
                        .ToList()))
                .ToList()))
            .ToList();
        return OperationResult<IReadOnlyList<ShowtimeDayDto>>.Success(days);
    }

    public async Task<OperationResult<ReviewListDto>> GetReviewsAsync(int movieId, int? userId, CancellationToken cancellationToken)
    {
        if (!await db.Movies.AnyAsync(m => m.Id == movieId, cancellationToken)) return Errors.NotFound("Không tìm thấy phim.");

        var reviews = await db.Feedbacks.AsNoTracking().Where(f => f.MovieId == movieId)
            .OrderByDescending(f => f.CreateAt)
            .Select(f => new ReviewDto(f.Id, f.User!.FullName, f.Rate ?? 0, f.Comments, f.CreateAt))
            .ToListAsync(cancellationToken);

        var (canReview, reason) = userId is null
            ? (false, "Đăng nhập để viết đánh giá.")
            : await CheckCanReviewAsync(movieId, userId.Value, cancellationToken);
        var avg = reviews.Count == 0 ? 0 : Math.Round(reviews.Average(r => r.Rating), 1);
        return new ReviewListDto(reviews, avg, reviews.Count, canReview, reason);
    }

    public async Task<OperationResult<ReviewDto>> AddReviewAsync(int movieId, int userId, CreateReviewRequest request,
        CancellationToken cancellationToken)
    {
        if (!await db.Movies.AnyAsync(m => m.Id == movieId, cancellationToken)) return Errors.NotFound("Không tìm thấy phim.");
        var (canReview, reason) = await CheckCanReviewAsync(movieId, userId, cancellationToken);
        if (!canReview) return Errors.Forbidden(reason!, "review_not_allowed");

        var feedback = new Feedback
        {
            MovieId = movieId,
            UserId = userId,
            Rate = request.Rating,
            Comments = request.Comment.Trim(),
            CreateAt = DateTime.Now,
        };
        db.Feedbacks.Add(feedback);
        await db.SaveChangesAsync(cancellationToken);
        var user = await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId, cancellationToken);
        return new ReviewDto(feedback.Id, user.FullName, request.Rating, feedback.Comments, feedback.CreateAt);
    }

    /// <summary>Chỉ khách đã xem phim (vé đã soát) mới được đánh giá, mỗi người một lần.</summary>
    private async Task<(bool, string?)> CheckCanReviewAsync(int movieId, int userId, CancellationToken cancellationToken)
    {
        if (await db.Feedbacks.AnyAsync(f => f.MovieId == movieId && f.UserId == userId, cancellationToken))
            return (false, "Bạn đã đánh giá phim này.");
        var watched = await db.Bookings.AnyAsync(b => b.UserId == userId && b.Showtime!.MovieId == movieId
            && b.Status == BookingStatuses.Confirmed, cancellationToken);
        return watched ? (true, null) : (false, "Bạn có thể đánh giá sau khi đã xem phim tại rạp.");
    }

    private async Task<IReadOnlyList<MovieCardDto>> Cards(IQueryable<Movie> movies, int take, CancellationToken cancellationToken)
    {
        if (take <= 0) return [];
        var rows = await movies.AsNoTracking().Take(take)
            .Select(m => new
            {
                m.Id,
                m.Title,
                m.Poster,
                Categories = m.Categories.OrderBy(c => c.Name).Select(c => c.Name).ToList(),
                m.Duration,
                m.ReleaseDate,
                Avg = m.Feedbacks.Select(f => f.Rate ?? 0).DefaultIfEmpty().Average(),
                Count = m.Feedbacks.Count,
                m.AgeRating,
            })
            .ToListAsync(cancellationToken);
        return rows.Select(m => new MovieCardDto(m.Id, m.Title ?? "", m.Poster, CategoryNames.Join(m.Categories), m.Duration.ToMinutes(),
            m.ReleaseDate.ToDateOnly(), m.Count == 0 ? 0 : Math.Round(m.Avg, 1), m.Count, m.AgeRating)).ToList();
    }
}

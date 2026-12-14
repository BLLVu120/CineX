using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Movies.Dtos;
using CineX.Application.Movies.Interfaces;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Movies;

public sealed class AdminMovieService(CinemaDbContext db, IFileStorage storage) : IAdminMovieService
{
    public async Task<PagedResult<AdminMovieDto>> GetMoviesAsync(AdminMovieQuery query, CancellationToken cancellationToken)
    {
        var (page, pageSize) = Paging.Normalize(query.Page, query.PageSize);
        var movies = db.Movies.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = Conversions.LikePattern(query.Search);
            movies = movies.Where(m => (m.Title != null && EF.Functions.ILike(m.Title, pattern, Conversions.LikeEscape))
                || (m.Director != null && EF.Functions.ILike(m.Director, pattern, Conversions.LikeEscape)));
        }
        if (query.CategoryId.HasValue) movies = movies.Where(m => m.Categories.Any(c => c.Id == query.CategoryId));
        if (!string.IsNullOrWhiteSpace(query.Status)) movies = movies.Where(m => m.Status == query.Status);

        var total = await movies.CountAsync(cancellationToken);
        var byRelease = query.SortBy == "release";
        var ordered = query.Sort switch
        {
            SortDirections.Asc when byRelease => movies.OrderBy(m => m.ReleaseDate).ThenBy(m => m.Title),
            SortDirections.Desc when byRelease => movies.OrderByDescending(m => m.ReleaseDate).ThenBy(m => m.Title),
            SortDirections.Asc => movies.OrderBy(m => m.Title).ThenBy(m => m.Id),
            SortDirections.Desc => movies.OrderByDescending(m => m.Title).ThenBy(m => m.Id),
            _ => movies.OrderByDescending(m => m.ReleaseDate).ThenBy(m => m.Title),
        };
        var items = await Project(ordered
            .Skip((page - 1) * pageSize).Take(pageSize), cancellationToken);
        return new PagedResult<AdminMovieDto>(items, page, pageSize, total);
    }

    public async Task<OperationResult<AdminMovieDto>> GetMovieAsync(int id, CancellationToken cancellationToken)
    {
        var items = await Project(db.Movies.AsNoTracking().Where(m => m.Id == id), cancellationToken);
        return items.Count == 0 ? Errors.NotFound("Không tìm thấy phim.") : items[0];
    }

    public async Task<OperationResult<AdminMovieDto>> CreateAsync(MovieUpsertRequest request, FileUpload? poster,
        CancellationToken cancellationToken)
    {
        if (poster is null) return Errors.Field("poster", "Vui lòng chọn ảnh poster.");
        var error = await ValidateAsync(request, poster, cancellationToken);
        if (error is not null) return error;

        var movie = new Movie();
        Apply(movie, request);
        movie.Categories = await LoadCategoriesAsync(request, cancellationToken);
        movie.Poster = await storage.SaveImageAsync(poster, cancellationToken);
        db.Movies.Add(movie);
        await db.SaveChangesAsync(cancellationToken);
        return await GetMovieAsync(movie.Id, cancellationToken);
    }

    public async Task<OperationResult<AdminMovieDto>> UpdateAsync(int id, MovieUpsertRequest request, FileUpload? poster,
        CancellationToken cancellationToken)
    {
        var movie = await db.Movies.Include(m => m.Categories).FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (movie is null) return Errors.NotFound("Không tìm thấy phim.");
        var error = await ValidateAsync(request, poster, cancellationToken);
        if (error is not null) return error;

        // Đổi thời lượng không ảnh hưởng các suất đã xếp; chỉ áp dụng cho suất tạo mới.
        Apply(movie, request);
        movie.Categories.Clear();
        foreach (var category in await LoadCategoriesAsync(request, cancellationToken)) movie.Categories.Add(category);
        string? oldPoster = null;
        if (poster is not null)
        {
            oldPoster = movie.Poster;
            movie.Poster = await storage.SaveImageAsync(poster, cancellationToken);
        }
        await db.SaveChangesAsync(cancellationToken);
        if (oldPoster is not null && !await db.Movies.AnyAsync(m => m.Poster == oldPoster, cancellationToken))
            storage.DeleteImage(oldPoster);
        return await GetMovieAsync(id, cancellationToken);
    }

    public async Task<OperationResult<AdminMovieDto>> UpdateStatusAsync(int id, UpdateMovieStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (!MovieStatuses.All.Contains(request.Status)) return Errors.Field("status", "Trạng thái không hợp lệ.");
        var movie = await db.Movies.FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (movie is null) return Errors.NotFound("Không tìm thấy phim.");
        movie.Status = request.Status;
        await db.SaveChangesAsync(cancellationToken);
        return await GetMovieAsync(id, cancellationToken);
    }

    private async Task<OperationError?> ValidateAsync(MovieUpsertRequest request, FileUpload? poster, CancellationToken cancellationToken)
    {
        if (!MovieStatuses.All.Contains(request.Status)) return Errors.Field("status", "Trạng thái không hợp lệ.");
        var ids = request.CategoryIds.Distinct().ToList();
        if (ids.Count == 0) return Errors.Field("categoryIds", "Vui lòng chọn ít nhất một thể loại.");
        if (await db.MovieCategories.CountAsync(c => ids.Contains(c.Id), cancellationToken) != ids.Count)
            return Errors.Field("categoryIds", "Thể loại không tồn tại.");
        return ImageRules.Check(poster, "poster");
    }

    private static void Apply(Movie movie, MovieUpsertRequest request)
    {
        movie.Title = request.Title.Trim();
        movie.Description = request.Description?.Trim();
        movie.CategoryId = request.CategoryIds[0];
        movie.ReleaseDate = request.ReleaseDate!.Value.ToDateTime();
        movie.Duration = TimeSpan.FromMinutes(request.DurationMinutes);
        movie.TrailerUrl = string.IsNullOrWhiteSpace(request.TrailerUrl) ? null : request.TrailerUrl.Trim();
        movie.Actor = request.Actors?.Trim();
        movie.Director = request.Director?.Trim();
        movie.AgeRating = string.IsNullOrWhiteSpace(request.AgeRating) ? null : request.AgeRating;
        movie.Language = string.IsNullOrWhiteSpace(request.Language) ? null : request.Language.Trim();
        movie.Status = request.Status;
    }

    private async Task<List<MovieCategory>> LoadCategoriesAsync(MovieUpsertRequest request, CancellationToken cancellationToken)
    {
        var ids = request.CategoryIds.Distinct().ToList();
        return await db.MovieCategories.Where(c => ids.Contains(c.Id)).ToListAsync(cancellationToken);
    }

    private static async Task<List<AdminMovieDto>> Project(IQueryable<Movie> movies, CancellationToken cancellationToken)
    {
        var rows = await movies.Select(m => new
        {
            m.Id, m.Title, m.Poster, m.CategoryId,
            Categories = m.Categories.OrderBy(c => c.Name).Select(c => new { c.Id, c.Name }).ToList(),
            m.ReleaseDate, m.Duration,
            m.Director, m.Actor, m.TrailerUrl, m.Description, m.Status, Showtimes = m.Showtimes.Count, m.AgeRating, m.Language,
        }).ToListAsync(cancellationToken);
        // Thể loại chính đứng đầu danh sách id (form dùng thứ tự này khi lưu lại).
        return rows.Select(m => new AdminMovieDto(m.Id, m.Title ?? "", m.Poster,
            m.Categories.OrderByDescending(c => c.Id == m.CategoryId).Select(c => c.Id).ToList(),
            CategoryNames.Join(m.Categories.Select(c => c.Name)),
            m.ReleaseDate.ToDateOnly(), m.Duration.ToMinutes(), m.Director, m.Actor, m.TrailerUrl, m.Description,
            m.Status, m.Showtimes, m.AgeRating, m.Language)).ToList();
    }
}

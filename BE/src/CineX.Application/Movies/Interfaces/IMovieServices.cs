using CineX.Application.Common;
using CineX.Application.Movies.Dtos;

namespace CineX.Application.Movies.Interfaces;

public interface IMovieCatalogService
{
    Task<HomeDto> GetHomeAsync(CancellationToken cancellationToken);
    Task<PagedResult<MovieCardDto>> SearchAsync(MovieQuery query, CancellationToken cancellationToken);
    Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(CancellationToken cancellationToken);
    Task<OperationResult<MovieDetailDto>> GetDetailAsync(int id, CancellationToken cancellationToken);
    Task<OperationResult<IReadOnlyList<ShowtimeDayDto>>> GetShowtimesAsync(int movieId, CancellationToken cancellationToken);
    Task<OperationResult<ReviewListDto>> GetReviewsAsync(int movieId, int? userId, CancellationToken cancellationToken);
    Task<OperationResult<ReviewDto>> AddReviewAsync(int movieId, int userId, CreateReviewRequest request, CancellationToken cancellationToken);
}

public interface IAdminMovieService
{
    Task<PagedResult<AdminMovieDto>> GetMoviesAsync(AdminMovieQuery query, CancellationToken cancellationToken);
    Task<OperationResult<AdminMovieDto>> GetMovieAsync(int id, CancellationToken cancellationToken);
    Task<OperationResult<AdminMovieDto>> CreateAsync(MovieUpsertRequest request, FileUpload? poster, CancellationToken cancellationToken);
    Task<OperationResult<AdminMovieDto>> UpdateAsync(int id, MovieUpsertRequest request, FileUpload? poster, CancellationToken cancellationToken);
    Task<OperationResult<AdminMovieDto>> UpdateStatusAsync(int id, UpdateMovieStatusRequest request, CancellationToken cancellationToken);
}

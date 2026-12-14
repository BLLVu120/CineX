using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Movies.Dtos;
using CineX.Application.Movies.Interfaces;

namespace CineX.API.Controllers;

/// <summary>Danh mục phim công khai.</summary>
[Route("api")]
public sealed class MoviesController(IMovieCatalogService service) : ApiControllerBase
{
    [HttpGet("movies/home")]
    public async Task<IActionResult> Home(CancellationToken cancellationToken)
        => Ok(await service.GetHomeAsync(cancellationToken));

    [HttpGet("movies")]
    public async Task<IActionResult> Search([FromQuery] MovieQuery query, CancellationToken cancellationToken)
        => Ok(await service.SearchAsync(query, cancellationToken));

    [HttpGet("categories")]
    public async Task<IActionResult> Categories(CancellationToken cancellationToken)
        => Ok(await service.GetCategoriesAsync(cancellationToken));

    [HttpGet("movies/{id:int}")]
    public async Task<IActionResult> Detail(int id, CancellationToken cancellationToken)
        => FromResult(await service.GetDetailAsync(id, cancellationToken));

    /// <summary>Lịch chiếu 7 ngày tới, nhóm theo ngày và rạp.</summary>
    [HttpGet("movies/{id:int}/showtimes")]
    public async Task<IActionResult> Showtimes(int id, CancellationToken cancellationToken)
        => FromResult(await service.GetShowtimesAsync(id, cancellationToken));

    [HttpGet("movies/{id:int}/reviews")]
    public async Task<IActionResult> Reviews(int id, CancellationToken cancellationToken)
        => FromResult(await service.GetReviewsAsync(id, CurrentUserId, cancellationToken));

    [HttpPost("movies/{id:int}/reviews")]
    [Authorize]
    public async Task<IActionResult> AddReview(int id, CreateReviewRequest request, CancellationToken cancellationToken)
        => FromResult(await service.AddReviewAsync(id, RequiredUserId, request, cancellationToken),
            v => StatusCode(StatusCodes.Status201Created, v));
}

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Movies.Dtos;
using CineX.Application.Movies.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

[Route("api/admin/movies")]
[Authorize(Roles = SystemRoles.Admin)]
public sealed class AdminMoviesController(IAdminMovieService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] AdminMovieQuery query, CancellationToken cancellationToken)
        => Ok(await service.GetMoviesAsync(query, cancellationToken));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id, CancellationToken cancellationToken)
        => FromResult(await service.GetMovieAsync(id, cancellationToken));

    /// <summary>multipart/form-data: các trường phim + tệp <c>poster</c> (bắt buộc).</summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> Create([FromForm] MovieUpsertRequest request, IFormFile? poster, CancellationToken cancellationToken)
        => FromResult(await service.CreateAsync(request, ToUpload(poster), cancellationToken),
            v => StatusCode(StatusCodes.Status201Created, v));

    /// <summary>multipart/form-data: các trường phim + tệp <c>poster</c> (tuỳ chọn, giữ ảnh cũ nếu bỏ trống).</summary>
    [HttpPut("{id:int}")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> Update(int id, [FromForm] MovieUpsertRequest request, IFormFile? poster, CancellationToken cancellationToken)
        => FromResult(await service.UpdateAsync(id, request, ToUpload(poster), cancellationToken));

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, UpdateMovieStatusRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateStatusAsync(id, request, cancellationToken));
}

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Showtimes.Dtos;
using CineX.Application.Showtimes.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

[Route("api/manage")]
[Authorize(Roles = SystemRoles.Management)]
public sealed class ManageShowtimesController(IShowtimeManagementService service) : ApiControllerBase
{
    [HttpGet("movie-options")]
    public async Task<IActionResult> MovieOptions(CancellationToken cancellationToken)
        => Ok(await service.GetMovieOptionsAsync(cancellationToken));

    /// <summary>Lịch chiếu một tuần (thứ Hai → Chủ nhật) của phòng.</summary>
    [HttpGet("rooms/{roomId:int}/showtimes")]
    public async Task<IActionResult> Week(int roomId, [FromQuery] DateOnly? weekStart, CancellationToken cancellationToken)
        => FromResult(await service.GetWeekAsync(roomId, weekStart, cancellationToken));

    [HttpPost("showtimes")]
    public async Task<IActionResult> Create(CreateShowtimeRequest request, CancellationToken cancellationToken)
        => FromResult(await service.CreateAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpPut("showtimes/{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateShowtimeRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateAsync(id, request, cancellationToken));

    [HttpDelete("showtimes/{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
        => FromResult(await service.DeleteAsync(id, cancellationToken));
}

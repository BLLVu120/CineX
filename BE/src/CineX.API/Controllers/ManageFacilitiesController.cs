using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Cinemas.Dtos;
using CineX.Application.Cinemas.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

/// <summary>Rạp, phòng chiếu, sơ đồ ghế (chủ rạp, quản trị viên).</summary>
[Route("api/manage")]
[Authorize(Roles = SystemRoles.Management)]
public sealed class ManageFacilitiesController(IFacilityService service) : ApiControllerBase
{
    [HttpGet("cinemas")]
    public async Task<IActionResult> Cinemas(CancellationToken cancellationToken)
        => Ok(await service.GetCinemasAsync(cancellationToken));

    [HttpPost("cinemas")]
    public async Task<IActionResult> CreateCinema(CreateCinemaRequest request, CancellationToken cancellationToken)
        => FromResult(await service.CreateCinemaAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpDelete("cinemas/{cinemaId:int}")]
    public async Task<IActionResult> DeleteCinema(int cinemaId, CancellationToken cancellationToken)
        => FromResult(await service.DeleteCinemaAsync(cinemaId, cancellationToken));

    [HttpGet("cinemas/{cinemaId:int}/rooms")]
    public async Task<IActionResult> Rooms(int cinemaId, CancellationToken cancellationToken)
        => FromResult(await service.GetRoomsAsync(cinemaId, cancellationToken));

    [HttpGet("rooms")]
    public async Task<IActionResult> AllRooms(CancellationToken cancellationToken)
        => Ok(await service.GetAllRoomsAsync(cancellationToken));

    [HttpPost("rooms")]
    public async Task<IActionResult> CreateRoom(CreateRoomRequest request, CancellationToken cancellationToken)
        => FromResult(await service.CreateRoomAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpDelete("rooms/{roomId:int}")]
    public async Task<IActionResult> DeleteRoom(int roomId, CancellationToken cancellationToken)
        => FromResult(await service.DeleteRoomAsync(roomId, cancellationToken));

    [HttpPut("rooms/{roomId:int}/status")]
    public async Task<IActionResult> UpdateRoomStatus(int roomId, UpdateRoomStatusRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateRoomStatusAsync(roomId, request, cancellationToken));

    [HttpGet("rooms/{roomId:int}/layout")]
    public async Task<IActionResult> Layout(int roomId, CancellationToken cancellationToken)
        => FromResult(await service.GetRoomLayoutAsync(roomId, cancellationToken));

    [HttpPost("rows/{rowId:int}/seats")]
    public async Task<IActionResult> AddSeat(int rowId, CancellationToken cancellationToken)
        => FromResult(await service.AddSeatAsync(rowId, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpPut("seats/{seatId:int}/status")]
    public async Task<IActionResult> UpdateSeat(int seatId, UpdateSeatStatusRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateSeatStatusAsync(seatId, request, cancellationToken));
}

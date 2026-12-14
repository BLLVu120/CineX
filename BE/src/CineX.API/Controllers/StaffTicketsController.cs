using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Tickets.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

[Route("api/staff")]
[Authorize(Roles = SystemRoles.Staff + "," + SystemRoles.Management)]
public sealed class StaffTicketsController(ITicketService service) : ApiControllerBase
{
    [HttpGet("today")]
    public async Task<IActionResult> Today(CancellationToken cancellationToken)
        => Ok(await service.GetTodayAsync(cancellationToken));

    [HttpGet("tickets/{code}")]
    public async Task<IActionResult> Lookup(string code, CancellationToken cancellationToken)
        => FromResult(await service.LookupAsync(code, cancellationToken));

    [HttpPost("tickets/{code}/check-in")]
    public async Task<IActionResult> CheckIn(string code, CancellationToken cancellationToken)
        => FromResult(await service.CheckInAsync(code, cancellationToken));
}

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Reports.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

[Route("api/reports")]
[Authorize(Roles = SystemRoles.Management)]
public sealed class ReportsController(IReportService service) : ApiControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard([FromQuery] int months = 6, CancellationToken cancellationToken = default)
        => Ok(await service.GetDashboardAsync(months, cancellationToken));
}

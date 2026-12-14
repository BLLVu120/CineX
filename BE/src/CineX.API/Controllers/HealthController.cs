using Microsoft.AspNetCore.Mvc;

namespace CineX.API.Controllers;

[Route("api/health")]
public sealed class HealthController : ApiControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new { status = "ok" });
}

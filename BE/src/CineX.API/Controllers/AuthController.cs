using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using CineX.API.Extensions;
using CineX.Application.Auth.Dtos;
using CineX.Application.Auth.Interfaces;

namespace CineX.API.Controllers;

[Route("api/auth")]
public sealed class AuthController(IAuthService service) : ApiControllerBase
{
    /// <summary>Đăng nhập, trả về JWT.</summary>
    [HttpPost("login")]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimit)]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken cancellationToken)
        => FromResult(await service.LoginAsync(request, cancellationToken));

    /// <summary>Đăng ký tài khoản khách hàng và đăng nhập luôn.</summary>
    [HttpPost("register")]
    [EnableRateLimiting(ServiceCollectionExtensions.AuthRateLimit)]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken cancellationToken)
        => FromResult(await service.RegisterAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
        => FromResult(await service.GetCurrentUserAsync(RequiredUserId, cancellationToken));
}

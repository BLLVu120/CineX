using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Users.Dtos;
using CineX.Application.Users.Interfaces;

namespace CineX.API.Controllers;

[Route("api/users/me")]
[Authorize]
public sealed class ProfileController(IUserProfileService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
        => FromResult(await service.GetAsync(RequiredUserId, cancellationToken));

    [HttpPut]
    public async Task<IActionResult> Update(UpdateProfileRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateAsync(RequiredUserId, request, cancellationToken));

    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken cancellationToken)
        => FromResult(await service.ChangePasswordAsync(RequiredUserId, request, cancellationToken));
}

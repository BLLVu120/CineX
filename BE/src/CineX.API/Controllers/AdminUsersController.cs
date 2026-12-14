using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using CineX.Application.Users.Dtos;
using CineX.Application.Users.Interfaces;
using CineX.Domain.Common;

namespace CineX.API.Controllers;

[Route("api/admin/users")]
[Authorize(Roles = SystemRoles.Admin)]
public sealed class AdminUsersController(IAdminUserService service) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] AdminUserQuery query, CancellationToken cancellationToken)
        => FromResult(await service.GetUsersAsync(query, cancellationToken));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id, CancellationToken cancellationToken)
        => FromResult(await service.GetUserAsync(id, cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Create(CreateUserRequest request, CancellationToken cancellationToken)
        => FromResult(await service.CreateUserAsync(request, cancellationToken), v => StatusCode(StatusCodes.Status201Created, v));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateUserRequest request, CancellationToken cancellationToken)
        => FromResult(await service.UpdateUserAsync(id, RequiredUserId, request, cancellationToken));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
        => FromResult(await service.DeleteUserAsync(id, RequiredUserId, cancellationToken));
}

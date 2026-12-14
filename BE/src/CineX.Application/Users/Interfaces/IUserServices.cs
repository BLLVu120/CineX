using CineX.Application.Common;
using CineX.Application.Users.Dtos;

namespace CineX.Application.Users.Interfaces;

public interface IUserProfileService
{
    Task<OperationResult<ProfileDto>> GetAsync(int userId, CancellationToken cancellationToken);
    Task<OperationResult<ProfileDto>> UpdateAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken);
    Task<OperationResult> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken);
}

public interface IAdminUserService
{
    Task<OperationResult<PagedResult<AdminUserDto>>> GetUsersAsync(AdminUserQuery query, CancellationToken cancellationToken);
    Task<OperationResult<AdminUserDto>> GetUserAsync(int id, CancellationToken cancellationToken);
    Task<OperationResult<CreateUserResult>> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken);
    Task<OperationResult<AdminUserDto>> UpdateUserAsync(int id, int currentUserId, UpdateUserRequest request, CancellationToken cancellationToken);
    Task<OperationResult> DeleteUserAsync(int id, int currentUserId, CancellationToken cancellationToken);
}

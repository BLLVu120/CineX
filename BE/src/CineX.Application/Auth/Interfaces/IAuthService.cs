using CineX.Application.Auth.Dtos;
using CineX.Application.Common;

namespace CineX.Application.Auth.Interfaces;

public interface IAuthService
{
    Task<OperationResult<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken cancellationToken);
    Task<OperationResult<AuthResponse>> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken);
    Task<OperationResult<AuthUserDto>> GetCurrentUserAsync(int userId, CancellationToken cancellationToken);
}

public interface ITokenService
{
    (string Token, DateTime ExpiresAt) CreateToken(AuthUserDto user);
}

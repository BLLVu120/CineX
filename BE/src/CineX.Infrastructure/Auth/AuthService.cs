using Microsoft.EntityFrameworkCore;
using CineX.Application.Auth.Dtos;
using CineX.Application.Auth.Interfaces;
using CineX.Application.Common;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Auth;

public sealed class AuthService(CinemaDbContext db, IPasswordHasher hasher, ITokenService tokens) : IAuthService
{
    public async Task<OperationResult<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var email = Emails.Normalize(request.Email);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email, cancellationToken);
        if (user is null || !hasher.Verify(request.Password, user.Password))
            return Errors.Unauthorized("Email hoặc mật khẩu không đúng.", "invalid_credentials");
        if (user.Status == AccountStatuses.Inactive)
            return Errors.Forbidden("Tài khoản đã bị khoá. Vui lòng liên hệ quản trị viên.", "account_locked");

        return Issue(user);
    }

    public async Task<OperationResult<AuthResponse>> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken)
    {
        var email = Emails.Normalize(request.Email);
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email, cancellationToken))
            return Errors.Field("email", "Email đã được sử dụng.");

        var dob = request.DateOfBirth!.Value;
        if (dob > DateOnly.FromDateTime(DateTime.Today).AddYears(-6) || dob.Year < 1900)
            return Errors.Field("dateOfBirth", "Ngày sinh không hợp lệ.");

        var user = new User
        {
            Password = hasher.Hash(request.Password),
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = request.PhoneNumber.Trim(),
            Dob = dob.ToDateTime(),
            Status = AccountStatuses.Active,
            RoleId = SystemRoles.CustomerId,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);
        return Issue(user);
    }

    public async Task<OperationResult<AuthUserDto>> GetCurrentUserAsync(int userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null) return Errors.Unauthorized("Phiên đăng nhập không còn hợp lệ.");
        if (user.Status == AccountStatuses.Inactive) return Errors.Forbidden("Tài khoản đã bị khoá.", "account_locked");
        return OperationResult<AuthUserDto>.Success(ToDto(user));
    }

    private OperationResult<AuthResponse> Issue(User user)
    {
        var dto = ToDto(user);
        var (token, expires) = tokens.CreateToken(dto);
        return OperationResult<AuthResponse>.Success(new AuthResponse(token, expires, dto));
    }

    private static AuthUserDto ToDto(User user)
        => new(user.Id, user.FullName ?? user.Email, user.Email, SystemRoles.NameOf(user.RoleId));
}

using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Users.Dtos;
using CineX.Application.Users.Interfaces;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Users;

public sealed class UserProfileService(CinemaDbContext db, IPasswordHasher hasher) : IUserProfileService
{
    public async Task<OperationResult<ProfileDto>> GetAsync(int userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        return user is null
            ? Errors.NotFound("Không tìm thấy tài khoản.")
            : OperationResult<ProfileDto>.Success(ToDto(user));
    }

    public async Task<OperationResult<ProfileDto>> UpdateAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null) return Errors.NotFound("Không tìm thấy tài khoản.");

        var email = Emails.Normalize(request.Email);
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email && u.Id != userId, cancellationToken))
            return Errors.Field("email", "Email đã được sử dụng bởi tài khoản khác.");
        if (request.DateOfBirth is { } dob && (dob > DateOnly.FromDateTime(DateTime.Today) || dob.Year < 1900))
            return Errors.Field("dateOfBirth", "Ngày sinh không hợp lệ.");

        user.FullName = request.FullName.Trim();
        user.Email = email;
        user.PhoneNumber = request.PhoneNumber.Trim();
        user.Dob = request.DateOfBirth?.ToDateTime();
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<ProfileDto>.Success(ToDto(user));
    }

    public async Task<OperationResult> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null) return Errors.NotFound("Không tìm thấy tài khoản.");
        if (!hasher.Verify(request.CurrentPassword, user.Password))
            return Errors.Field("currentPassword", "Mật khẩu hiện tại không đúng.");
        if (request.CurrentPassword == request.NewPassword)
            return Errors.Field("newPassword", "Mật khẩu mới phải khác mật khẩu hiện tại.");

        user.Password = hasher.Hash(request.NewPassword);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    internal static ProfileDto ToDto(User user)
        => new(user.Id, user.FullName, user.Email, user.PhoneNumber, user.Dob.ToDateOnly(),
            SystemRoles.NameOf(user.RoleId), user.Status);
}

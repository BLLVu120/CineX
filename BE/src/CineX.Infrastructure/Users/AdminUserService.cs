using System.Net;
using Microsoft.EntityFrameworkCore;
using CineX.Application.Common;
using CineX.Application.Users.Dtos;
using CineX.Application.Users.Interfaces;
using CineX.Domain.Common;
using CineX.Domain.Entities;
using CineX.Infrastructure.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Users;

public sealed class AdminUserService(CinemaDbContext db, IPasswordHasher hasher, IEmailSender email) : IAdminUserService
{
    private static readonly Dictionary<string, int> RoleIds = new(StringComparer.OrdinalIgnoreCase)
    {
        [SystemRoles.Admin] = SystemRoles.AdminId,
        [SystemRoles.Customer] = SystemRoles.CustomerId,
        [SystemRoles.Owner] = SystemRoles.OwnerId,
        [SystemRoles.Staff] = SystemRoles.StaffId,
    };

    public async Task<OperationResult<PagedResult<AdminUserDto>>> GetUsersAsync(AdminUserQuery query, CancellationToken cancellationToken)
    {
        var (page, pageSize) = Paging.Normalize(query.Page, query.PageSize);
        var users = db.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = Conversions.LikePattern(query.Search);
            users = users.Where(u => EF.Functions.ILike(u.Email, pattern, Conversions.LikeEscape)
                || (u.FullName != null && EF.Functions.ILike(u.FullName, pattern, Conversions.LikeEscape))
                || (u.PhoneNumber != null && EF.Functions.ILike(u.PhoneNumber, pattern, Conversions.LikeEscape)));
        }
        if (!string.IsNullOrWhiteSpace(query.Role))
        {
            if (!RoleIds.TryGetValue(query.Role, out var roleId)) return Errors.Field("role", "Vai trò không hợp lệ.");
            users = users.Where(u => u.RoleId == roleId);
        }
        if (!string.IsNullOrWhiteSpace(query.Status))
            users = users.Where(u => u.Status == query.Status);

        var total = await users.CountAsync(cancellationToken);
        var ordered = query.Sort switch
        {
            SortDirections.Asc => users.OrderBy(u => u.FullName ?? u.Email).ThenBy(u => u.Email),
            SortDirections.Desc => users.OrderByDescending(u => u.FullName ?? u.Email).ThenByDescending(u => u.Email),
            _ => users.OrderBy(u => u.RoleId).ThenBy(u => u.Email),
        };
        var items = await ordered
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(cancellationToken);
        return OperationResult<PagedResult<AdminUserDto>>.Success(new PagedResult<AdminUserDto>(items.Select(ToDto).ToList(), page, pageSize, total));
    }

    public async Task<OperationResult<AdminUserDto>> GetUserAsync(int id, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        return user is null ? Errors.NotFound("Không tìm thấy người dùng.") : OperationResult<AdminUserDto>.Success(ToDto(user));
    }

    public async Task<OperationResult<CreateUserResult>> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken)
    {
        if (!RoleIds.TryGetValue(request.Role, out var roleId)) return Errors.Field("role", "Vai trò không hợp lệ.");
        var mail = Emails.Normalize(request.Email);
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == mail, cancellationToken))
            return Errors.Field("email", "Email đã được sử dụng.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = mail,
            PhoneNumber = string.IsNullOrWhiteSpace(request.PhoneNumber) ? null : request.PhoneNumber.Trim(),
            Password = hasher.Hash(request.Password),
            RoleId = roleId,
            Status = request.IsActive ? AccountStatuses.Active : AccountStatuses.Inactive,
        };
        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);

        var sent = await email.SendAsync(mail, "Tài khoản CineX của bạn đã được tạo",
            $"<p>Xin chào {WebUtility.HtmlEncode(user.FullName)},</p>" +
            $"<p>Quản trị viên đã tạo tài khoản đăng nhập bằng email <strong>{WebUtility.HtmlEncode(mail)}</strong> " +
            $"với vai trò {SystemRoles.NameOf(roleId)}. Mật khẩu ban đầu do quản trị viên cung cấp; " +
            "vui lòng đổi mật khẩu sau lần đăng nhập đầu tiên.</p>", cancellationToken);
        return OperationResult<CreateUserResult>.Success(new CreateUserResult(ToDto(user), sent));
    }

    public async Task<OperationResult<AdminUserDto>> UpdateUserAsync(int id, int currentUserId, UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        if (!RoleIds.TryGetValue(request.Role, out var roleId)) return Errors.Field("role", "Vai trò không hợp lệ.");
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return Errors.NotFound("Không tìm thấy người dùng.");
        if (id == currentUserId && (roleId != SystemRoles.AdminId || !request.IsActive))
            return Errors.Conflict("Bạn không thể tự khoá hoặc đổi vai trò tài khoản của chính mình.", "self_update");

        user.RoleId = roleId;
        user.Status = request.IsActive ? AccountStatuses.Active : AccountStatuses.Inactive;
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult<AdminUserDto>.Success(ToDto(user));
    }

    public async Task<OperationResult> DeleteUserAsync(int id, int currentUserId, CancellationToken cancellationToken)
    {
        if (id == currentUserId) return Errors.Conflict("Bạn không thể xoá tài khoản của chính mình.", "self_delete");
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return Errors.NotFound("Không tìm thấy người dùng.");

        var hasHistory = await db.Bookings.AnyAsync(b => b.UserId == id, cancellationToken)
            || await db.Feedbacks.AnyAsync(f => f.UserId == id, cancellationToken)
            || await db.News.AnyAsync(n => n.CreateBy == id, cancellationToken);
        if (hasHistory)
            return Errors.Conflict("Người dùng đã có lịch sử đặt vé hoặc đánh giá. Hãy khoá tài khoản thay vì xoá.", "has_history");

        db.Users.Remove(user);
        await db.SaveChangesAsync(cancellationToken);
        return OperationResult.Success();
    }

    private static AdminUserDto ToDto(User u)
        => new(u.Id, u.FullName, u.Email, u.PhoneNumber, SystemRoles.NameOf(u.RoleId), u.Status);
}

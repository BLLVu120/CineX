using Microsoft.EntityFrameworkCore;
using CineX.Application.Auth.Dtos;
using CineX.Application.Common;
using CineX.Application.Users.Dtos;
using CineX.Domain.Common;
using CineX.Infrastructure.Auth;
using CineX.Infrastructure.Users;
using CineX.Tests.Support;

namespace CineX.Tests.Services;

public class AuthServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private readonly FakeTokens _tokens = new();
    private AuthService Service => new(Db, new FakeHasher(), _tokens);

    private static RegisterRequest Register(string email = "new@test.local", DateOnly? dob = null) => new()
    {
        Email = email,
        Password = "Secret@1",
        FullName = "  Nguyễn Văn A ",
        PhoneNumber = " 0901234567 ",
        DateOfBirth = dob ?? new DateOnly(2000, 1, 1),
    };

    [Fact]
    public async Task Login_Succeeds_CaseInsensitiveEmail()
    {
        var user = await Seed.UserAsync("khach@test.local", password: "hash:pw", fullName: "Khách");
        var result = await Service.LoginAsync(new LoginRequest { Email = " KHACH@test.local ", Password = "pw" }, default);

        Assert.True(result.IsSuccess);
        Assert.Equal($"token-{user.Id}", result.Value!.AccessToken);
        Assert.Equal(new AuthUserDto(user.Id, "Khách", "khach@test.local", "Customer"), result.Value.User);
    }

    [Fact]
    public async Task Login_WrongPasswordOrUnknownEmail_IsUnauthorized()
    {
        await Seed.UserAsync("a@test.local", password: "hash:pw");
        var wrong = await Service.LoginAsync(new LoginRequest { Email = "a@test.local", Password = "x" }, default);
        var unknown = await Service.LoginAsync(new LoginRequest { Email = "b@test.local", Password = "pw" }, default);
        Assert.Equal("invalid_credentials", wrong.Error!.Code);
        Assert.Equal(ErrorType.Unauthorized, unknown.Error!.Type);
    }

    [Fact]
    public async Task Login_LockedAccount_IsForbidden()
    {
        await Seed.UserAsync("a@test.local", password: "hash:pw", status: AccountStatuses.Inactive);
        var result = await Service.LoginAsync(new LoginRequest { Email = "a@test.local", Password = "pw" }, default);
        Assert.Equal("account_locked", result.Error!.Code);
    }

    [Fact]
    public async Task Register_CreatesCustomerWithNormalizedData()
    {
        var result = await Service.RegisterAsync(Register(" New@Test.Local "), default);

        Assert.True(result.IsSuccess);
        var saved = await NewContext().Users.SingleAsync(u => u.Email == "new@test.local");
        Assert.Equal("Nguyễn Văn A", saved.FullName);
        Assert.Equal("0901234567", saved.PhoneNumber);
        Assert.Equal("hash:Secret@1", saved.Password);
        Assert.Equal(SystemRoles.CustomerId, saved.RoleId);
        Assert.Equal(AccountStatuses.Active, saved.Status);
        Assert.Equal("Customer", result.Value!.User.Role);
    }

    [Fact]
    public async Task Register_DuplicateEmail_IsFieldError()
    {
        await Seed.UserAsync("dup@test.local");
        var result = await Service.RegisterAsync(Register("DUP@test.local"), default);
        Assert.True(result.Error!.Details!.ContainsKey("email"));
    }

    [Theory]
    [InlineData(1899)]
    [InlineData(0)] // 0 = hôm nay (dưới 6 tuổi)
    public async Task Register_InvalidDateOfBirth(int year)
    {
        var dob = year == 0 ? DateOnly.FromDateTime(DateTime.Today) : new DateOnly(year, 1, 1);
        var result = await Service.RegisterAsync(Register(dob: dob), default);
        Assert.True(result.Error!.Details!.ContainsKey("dateOfBirth"));
    }

    [Fact]
    public async Task GetCurrentUser_HandlesMissingAndLocked()
    {
        var active = await Seed.UserAsync(fullName: null);
        var locked = await Seed.UserAsync(status: AccountStatuses.Inactive);

        Assert.True((await Service.GetCurrentUserAsync(active.Id, default)).IsSuccess);
        Assert.Equal(ErrorType.Unauthorized, (await Service.GetCurrentUserAsync(9999, default)).Error!.Type);
        Assert.Equal("account_locked", (await Service.GetCurrentUserAsync(locked.Id, default)).Error!.Code);
    }
}

public class UserProfileServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private UserProfileService Service => new(Db, new FakeHasher());

    private static UpdateProfileRequest Update(string email, DateOnly? dob = null) => new()
    {
        FullName = " Tên Mới ",
        Email = email,
        PhoneNumber = " 0911 ",
        DateOfBirth = dob,
    };

    [Fact]
    public async Task Get_ReturnsProfileOrNotFound()
    {
        var user = await Seed.UserAsync(roleId: SystemRoles.StaffId);
        var result = await Service.GetAsync(user.Id, default);
        Assert.Equal("Staff", result.Value!.Role);
        Assert.Equal(ErrorType.NotFound, (await Service.GetAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task Update_SavesTrimmedValues()
    {
        var user = await Seed.UserAsync();
        var result = await Service.UpdateAsync(user.Id, Update(" ME@Test.Local", new DateOnly(1995, 5, 5)), default);

        Assert.True(result.IsSuccess);
        var saved = await NewContext().Users.SingleAsync(u => u.Id == user.Id);
        Assert.Equal(("Tên Mới", "me@test.local", "0911"), (saved.FullName, saved.Email, saved.PhoneNumber));
        Assert.Equal(new DateTime(1995, 5, 5), saved.Dob);
    }

    [Fact]
    public async Task Update_RejectsTakenEmailFutureDobAndUnknownUser()
    {
        var user = await Seed.UserAsync();
        await Seed.UserAsync("taken@test.local");

        Assert.True((await Service.UpdateAsync(user.Id, Update("taken@test.local"), default)).Error!.Details!.ContainsKey("email"));
        var future = DateOnly.FromDateTime(DateTime.Today.AddDays(1));
        Assert.True((await Service.UpdateAsync(user.Id, Update("ok@test.local", future), default)).Error!.Details!.ContainsKey("dateOfBirth"));
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateAsync(9999, Update("x@test.local"), default)).Error!.Type);
    }

    [Fact]
    public async Task Update_KeepingOwnEmailIsAllowed()
    {
        var user = await Seed.UserAsync("me@test.local");
        Assert.True((await Service.UpdateAsync(user.Id, Update("me@test.local"), default)).IsSuccess);
    }

    [Fact]
    public async Task ChangePassword_ValidatesAndSaves()
    {
        var user = await Seed.UserAsync(password: "hash:old");

        var wrong = await Service.ChangePasswordAsync(user.Id, new ChangePasswordRequest { CurrentPassword = "x", NewPassword = "new" }, default);
        Assert.True(wrong.Error!.Details!.ContainsKey("currentPassword"));
        var same = await Service.ChangePasswordAsync(user.Id, new ChangePasswordRequest { CurrentPassword = "old", NewPassword = "old" }, default);
        Assert.True(same.Error!.Details!.ContainsKey("newPassword"));
        var missing = await Service.ChangePasswordAsync(9999, new ChangePasswordRequest { CurrentPassword = "a", NewPassword = "b" }, default);
        Assert.Equal(ErrorType.NotFound, missing.Error!.Type);

        Assert.True((await Service.ChangePasswordAsync(user.Id, new ChangePasswordRequest { CurrentPassword = "old", NewPassword = "new" }, default)).IsSuccess);
        Assert.Equal("hash:new", (await NewContext().Users.SingleAsync(u => u.Id == user.Id)).Password);
    }
}

public class AdminUserServiceTests(DatabaseFixture fixture) : DbTest(fixture)
{
    private readonly FakeEmail _email = new();
    private AdminUserService Service => new(Db, new FakeHasher(), _email);

    [Fact]
    public async Task GetUsers_FiltersBySearchRoleAndStatus()
    {
        await Seed.UserAsync("an@test.local", fullName: "Nguyễn An", phone: "0901");
        await Seed.UserAsync("binh@test.local", roleId: SystemRoles.StaffId, fullName: "Trần Bình");
        await Seed.UserAsync("chi@test.local", status: AccountStatuses.Inactive, fullName: "Lê Chi");

        Assert.Equal(["an@test.local"], (await Service.GetUsersAsync(new AdminUserQuery { Search = "nguyễn" }, default)).Value!.Items.Select(u => u.Email));
        Assert.Equal(["an@test.local"], (await Service.GetUsersAsync(new AdminUserQuery { Search = "0901" }, default)).Value!.Items.Select(u => u.Email));
        Assert.Equal(["binh@test.local"], (await Service.GetUsersAsync(new AdminUserQuery { Role = "staff" }, default)).Value!.Items.Select(u => u.Email));
        Assert.Equal(["chi@test.local"], (await Service.GetUsersAsync(new AdminUserQuery { Status = "Inactive" }, default)).Value!.Items.Select(u => u.Email));
        Assert.True((await Service.GetUsersAsync(new AdminUserQuery { Role = "Boss" }, default)).Error!.Details!.ContainsKey("role"));
    }

    [Fact]
    public async Task GetUsers_SortsAndPaginates()
    {
        await Seed.UserAsync("c@test.local", fullName: "Cường");
        await Seed.UserAsync("a@test.local", fullName: "An", roleId: SystemRoles.AdminId);
        await Seed.UserAsync("b@test.local", fullName: "Bình");

        var asc = await Service.GetUsersAsync(new AdminUserQuery { Sort = "asc" }, default);
        Assert.Equal(["An", "Bình", "Cường"], asc.Value!.Items.Select(u => u.FullName));
        var desc = await Service.GetUsersAsync(new AdminUserQuery { Sort = "desc" }, default);
        Assert.Equal(["Cường", "Bình", "An"], desc.Value!.Items.Select(u => u.FullName));
        var byRole = await Service.GetUsersAsync(new AdminUserQuery(), default);
        Assert.Equal("a@test.local", byRole.Value!.Items[0].Email);

        var page2 = await Service.GetUsersAsync(new AdminUserQuery { Sort = "asc", Page = 2, PageSize = 2 }, default);
        Assert.Equal(["Cường"], page2.Value!.Items.Select(u => u.FullName));
        Assert.Equal((3, 2), (page2.Value.TotalItems, page2.Value.TotalPages));
    }

    [Fact]
    public async Task GetUser_FoundAndNotFound()
    {
        var user = await Seed.UserAsync();
        Assert.Equal(user.Email, (await Service.GetUserAsync(user.Id, default)).Value!.Email);
        Assert.Equal(ErrorType.NotFound, (await Service.GetUserAsync(9999, default)).Error!.Type);
    }

    [Fact]
    public async Task CreateUser_SavesAndSendsEmail()
    {
        var result = await Service.CreateUserAsync(new CreateUserRequest
        {
            FullName = " Nhân <b>viên</b> ",
            Email = "Staff2@Test.Local",
            PhoneNumber = " ",
            Password = "Pass@123",
            Role = "Staff",
            IsActive = false,
        }, default);

        Assert.True(result.IsSuccess);
        Assert.True(result.Value!.EmailSent);
        var saved = await NewContext().Users.SingleAsync(u => u.Email == "staff2@test.local");
        Assert.Equal((SystemRoles.StaffId, AccountStatuses.Inactive, (string?)null, "hash:Pass@123"),
            (saved.RoleId!.Value, saved.Status, saved.PhoneNumber, saved.Password));
        var mail = Assert.Single(_email.Sent);
        Assert.Equal("staff2@test.local", mail.To);
        Assert.Contains("&lt;b&gt;", mail.Body); // tên được mã hoá HTML
    }

    [Fact]
    public async Task CreateUser_RejectsBadRoleAndDuplicateEmail()
    {
        await Seed.UserAsync("dup@test.local");
        var request = new CreateUserRequest { FullName = "X", Email = "dup@test.local", Password = "p", Role = "Customer" };
        Assert.True((await Service.CreateUserAsync(request, default)).Error!.Details!.ContainsKey("email"));
        Assert.True((await Service.CreateUserAsync(request with { Role = "Boss" }, default)).Error!.Details!.ContainsKey("role"));
        Assert.Empty(_email.Sent);
    }

    [Fact]
    public async Task UpdateUser_ChangesRoleAndStatus()
    {
        var user = await Seed.UserAsync();
        var result = await Service.UpdateUserAsync(user.Id, 9999, new UpdateUserRequest { Role = "Owner", IsActive = false }, default);
        Assert.Equal(("Owner", AccountStatuses.Inactive), (result.Value!.Role, result.Value.Status));
    }

    [Fact]
    public async Task UpdateUser_GuardsSelfAndInvalidInput()
    {
        var me = await Seed.UserAsync(roleId: SystemRoles.AdminId);
        Assert.Equal("self_update", (await Service.UpdateUserAsync(me.Id, me.Id, new UpdateUserRequest { Role = "Staff", IsActive = true }, default)).Error!.Code);
        Assert.Equal("self_update", (await Service.UpdateUserAsync(me.Id, me.Id, new UpdateUserRequest { Role = "Admin", IsActive = false }, default)).Error!.Code);
        Assert.True((await Service.UpdateUserAsync(me.Id, me.Id, new UpdateUserRequest { Role = "Admin", IsActive = true }, default)).IsSuccess);
        Assert.True((await Service.UpdateUserAsync(me.Id, 9999, new UpdateUserRequest { Role = "Boss" }, default)).Error!.Details!.ContainsKey("role"));
        Assert.Equal(ErrorType.NotFound, (await Service.UpdateUserAsync(9999, 8888, new UpdateUserRequest { Role = "Staff" }, default)).Error!.Type);
    }

    [Fact]
    public async Task DeleteUser_RemovesUserWithoutHistory()
    {
        var user = await Seed.UserAsync();
        Assert.True((await Service.DeleteUserAsync(user.Id, 9999, default)).IsSuccess);
        Assert.False(await NewContext().Users.AnyAsync(u => u.Id == user.Id));
    }

    [Fact]
    public async Task DeleteUser_GuardsSelfMissingAndHistory()
    {
        var me = await Seed.UserAsync();
        Assert.Equal("self_delete", (await Service.DeleteUserAsync(me.Id, me.Id, default)).Error!.Code);
        Assert.Equal(ErrorType.NotFound, (await Service.DeleteUserAsync(9999, me.Id, default)).Error!.Type);

        var customer = await Seed.UserAsync();
        var room = await Seed.RoomAsync();
        var showtime = await Seed.ShowtimeAsync(await Seed.MovieAsync(), room);
        await Seed.BookingAsync(customer, showtime, Seed.SeatsOf(room).Take(1));
        Assert.Equal("has_history", (await Service.DeleteUserAsync(customer.Id, me.Id, default)).Error!.Code);
    }
}

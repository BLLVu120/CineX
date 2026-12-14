namespace CineX.Domain.Common;

/// <summary>Vai trò hệ thống. ID trùng với bảng "Role" (seed trong Database/Cinema.sql).</summary>
public static class SystemRoles
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
    public const string Owner = "Owner";
    public const string Staff = "Staff";

    public const int AdminId = 1;
    public const int CustomerId = 2;
    public const int OwnerId = 3;
    public const int StaffId = 4;

    /// <summary>Quản lý rạp (phòng, ghế, suất chiếu, mã giảm giá, đồ ăn).</summary>
    public const string Management = Owner + "," + Admin;

    public static string NameOf(int? roleId) => roleId switch
    {
        AdminId => Admin,
        OwnerId => Owner,
        StaffId => Staff,
        _ => Customer
    };
}

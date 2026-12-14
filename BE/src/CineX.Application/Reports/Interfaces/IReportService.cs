using CineX.Application.Reports.Dtos;

namespace CineX.Application.Reports.Interfaces;

public interface IReportService
{
    /// <summary>Số liệu tổng quan và doanh thu <paramref name="months"/> tháng gần nhất.</summary>
    Task<DashboardDto> GetDashboardAsync(int months, CancellationToken cancellationToken);
}

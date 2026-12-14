using Microsoft.EntityFrameworkCore;
using CineX.Application.Reports.Dtos;
using CineX.Application.Reports.Interfaces;
using CineX.Domain.Common;
using CineX.Infrastructure.Persistence;

namespace CineX.Infrastructure.Reports;

public sealed class ReportService(CinemaDbContext db) : IReportService
{
    public async Task<DashboardDto> GetDashboardAsync(int months, CancellationToken cancellationToken)
    {
        months = Math.Clamp(months, 1, 24);
        var today = DateTime.Today;
        var thisMonth = new DateTime(today.Year, today.Month, 1);
        var from = thisMonth.AddMonths(-(months - 1));

        // Doanh thu: các đơn đã thanh toán (chưa dùng, đã dùng, hết hạn), không tính đơn huỷ
        var sales = await db.Bookings.AsNoTracking()
            .Where(b => b.BookingDate >= from && !BookingStatuses.CanceledValues.Contains(b.Status))
            .Select(b => new
            {
                b.BookingDate,
                Total = b.TotalPrice ?? 0,
                Tickets = b.BookingSeatsDetails.Count,
                b.Showtime!.MovieId,
                MovieTitle = b.Showtime.Movie!.Title,
                b.Showtime.Movie.Poster,
                CinemaId = b.Showtime.Room!.CinemaId,
                CinemaName = b.Showtime.Room.Cinema!.Name,
            })
            .ToListAsync(cancellationToken);

        var byMonth = Enumerable.Range(0, months).Select(i => from.AddMonths(i)).Select(m =>
        {
            var inMonth = sales.Where(s => s.BookingDate >= m && s.BookingDate < m.AddMonths(1)).ToList();
            return new MonthlyRevenueDto(m.ToString("yyyy-MM"), inMonth.Sum(s => (long)s.Total), inMonth.Sum(s => s.Tickets));
        }).ToList();

        var current = sales.Where(s => s.BookingDate >= thisMonth).ToList();
        var lastMonthStart = thisMonth.AddMonths(-1);
        var lastMonthRevenue = await db.Bookings.AsNoTracking()
            .Where(b => b.BookingDate >= lastMonthStart && b.BookingDate < thisMonth
                && !BookingStatuses.CanceledValues.Contains(b.Status))
            .SumAsync(b => (long)(b.TotalPrice ?? 0), cancellationToken);

        var topMovies = sales.GroupBy(s => new { s.MovieId, s.MovieTitle, s.Poster })
            .Select(g => new TopMovieDto(g.Key.MovieId, g.Key.MovieTitle, g.Key.Poster, g.Sum(s => s.Tickets), g.Sum(s => (long)s.Total)))
            .OrderByDescending(m => m.Revenue).Take(5).ToList();
        var byCinema = sales.GroupBy(s => new { s.CinemaId, s.CinemaName })
            .Select(g => new CinemaRevenueDto(g.Key.CinemaId, g.Key.CinemaName, g.Sum(s => (long)s.Total), g.Sum(s => s.Tickets)))
            .OrderByDescending(c => c.Revenue).ToList();

        return new DashboardDto(
            await db.Users.CountAsync(u => u.RoleId == SystemRoles.CustomerId, cancellationToken),
            await db.Users.CountAsync(u => u.RoleId != SystemRoles.CustomerId, cancellationToken),
            await db.Movies.CountAsync(m => m.Status == MovieStatuses.Active, cancellationToken),
            await db.Showtimes.CountAsync(s => s.Date >= today, cancellationToken),
            current.Sum(s => (long)s.Total),
            lastMonthRevenue,
            current.Sum(s => s.Tickets),
            current.Count,
            byMonth, topMovies, byCinema);
    }
}

namespace CineX.Application.Reports.Dtos;

public sealed record MonthlyRevenueDto(string Month, long Revenue, int Tickets);

public sealed record TopMovieDto(int? MovieId, string? Title, string? Poster, int Tickets, long Revenue);

public sealed record CinemaRevenueDto(int? CinemaId, string? CinemaName, long Revenue, int Tickets);

public sealed record DashboardDto(
    int TotalCustomers,
    int TotalStaffAccounts,
    int ActiveMovies,
    int UpcomingShowtimes,
    long RevenueThisMonth,
    long RevenueLastMonth,
    int TicketsThisMonth,
    int BookingsThisMonth,
    IReadOnlyList<MonthlyRevenueDto> RevenueByMonth,
    IReadOnlyList<TopMovieDto> TopMovies,
    IReadOnlyList<CinemaRevenueDto> RevenueByCinema);

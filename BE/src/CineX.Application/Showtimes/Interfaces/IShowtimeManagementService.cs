using CineX.Application.Common;
using CineX.Application.Showtimes.Dtos;

namespace CineX.Application.Showtimes.Interfaces;

public interface IShowtimeManagementService
{
    Task<IReadOnlyList<MovieOptionDto>> GetMovieOptionsAsync(CancellationToken cancellationToken);
    Task<OperationResult<WeekScheduleDto>> GetWeekAsync(int roomId, DateOnly? weekStart, CancellationToken cancellationToken);
    Task<OperationResult<CreateShowtimesResult>> CreateAsync(CreateShowtimeRequest request, CancellationToken cancellationToken);
    Task<OperationResult<ShowtimeDto>> UpdateAsync(int id, UpdateShowtimeRequest request, CancellationToken cancellationToken);
    Task<OperationResult> DeleteAsync(int id, CancellationToken cancellationToken);
}

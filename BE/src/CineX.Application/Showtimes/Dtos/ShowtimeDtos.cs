using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Showtimes.Dtos;

public sealed record ShowtimeDto(int Id, int? MovieId, string? MovieTitle, string? Poster, int? RoomId, string? RoomName,
    DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, int BookedSeats);

public sealed record WeekScheduleDto(int RoomId, string? RoomName, string? CinemaName, DateOnly WeekStart,
    IReadOnlyList<ShowtimeDto> Showtimes);

public sealed record MovieOptionDto(int Id, string Title, int DurationMinutes, string? Poster);

public sealed record CreateShowtimeRequest
{
    [Required]
    public int RoomId { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn phim.")]
    public int? MovieId { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn ngày chiếu.")]
    public DateOnly? Date { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn giờ bắt đầu.")]
    public TimeOnly? StartTime { get; init; }

    /// <summary>Tự tạo các suất tiếp theo trong ngày (cách nhau 15 phút dọn phòng) tới hết ngày.</summary>
    public bool AutoFill { get; init; }
}

public sealed record UpdateShowtimeRequest
{
    [Required(ErrorMessage = "Vui lòng chọn phim.")]
    public int? MovieId { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn ngày chiếu.")]
    public DateOnly? Date { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn giờ bắt đầu.")]
    public TimeOnly? StartTime { get; init; }
}

public sealed record CreateShowtimesResult(int Created, int Skipped, IReadOnlyList<ShowtimeDto> Showtimes);

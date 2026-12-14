namespace CineX.Application.Showtimes.Services;

/// <summary>Quy tắc xếp lịch chiếu trong một phòng.</summary>
public static class ShowtimePolicy
{
    /// <summary>Thời gian dọn phòng giữa hai suất.</summary>
    public static readonly TimeSpan CleaningGap = TimeSpan.FromMinutes(15);
    /// <summary>Thời gian chiếu quảng cáo trước phim, cộng vào thời lượng của suất.</summary>
    public static readonly TimeSpan AdTime = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan LastEnd = new(23, 59, 59);

    /// <summary>Độ dài một suất chiếu: thời lượng phim + quảng cáo.</summary>
    public static TimeSpan ScreeningLength(TimeSpan movieDuration) => movieDuration + AdTime;

    public static bool FitsInDay(TimeSpan start, TimeSpan duration) => start + duration <= LastEnd;

    /// <summary>Hai khoảng [start, end] giao nhau (tính cả điểm chạm, như quy tắc cũ).</summary>
    public static bool Overlaps(TimeSpan start, TimeSpan end, TimeSpan otherStart, TimeSpan otherEnd)
        => start <= otherEnd && end >= otherStart;

    /// <summary>Thứ Hai của tuần chứa ngày đã cho.</summary>
    public static DateOnly WeekStartOf(DateOnly date)
    {
        var diff = ((int)date.DayOfWeek + 6) % 7;
        return date.AddDays(-diff);
    }
}

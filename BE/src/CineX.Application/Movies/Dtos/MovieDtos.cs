using System.ComponentModel.DataAnnotations;

namespace CineX.Application.Movies.Dtos;

public sealed record CategoryDto(int Id, string Name);

public sealed record MovieCardDto(int Id, string Title, string? Poster, string? Category, int? DurationMinutes,
    DateOnly? ReleaseDate, double AverageRating, int ReviewCount, string? AgeRating);

public sealed record FeaturedMovieDto(int Id, string Title, string? Poster, string? Category, int? DurationMinutes,
    DateOnly? ReleaseDate, double AverageRating, string? Description, string? Director, string? TrailerEmbedUrl, string? AgeRating);

public sealed record HomeDto(IReadOnlyList<FeaturedMovieDto> Featured, IReadOnlyList<MovieCardDto> NowShowing,
    IReadOnlyList<MovieCardDto> ComingSoon);

public static class MovieTabs
{
    public const string NowShowing = "now";
    public const string ComingSoon = "soon";
}

public sealed record MovieQuery
{
    public string? Search { get; init; }
    public int? CategoryId { get; init; }
    /// <summary>"now" (đang chiếu), "soon" (sắp chiếu) hoặc bỏ trống (tất cả).</summary>
    public string? Tab { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 12;
}

public sealed record MovieDetailDto(int Id, string Title, string? Description, string? Poster,
    IReadOnlyList<int> CategoryIds, string? Category, DateOnly? ReleaseDate, int? DurationMinutes, string? Director, string? Actors,
    string? TrailerUrl, string? TrailerEmbedUrl, double AverageRating, int ReviewCount, bool IsNowShowing,
    string? AgeRating, string? Language);

public sealed record ReviewDto(int Id, string? FullName, double Rating, string? Comment, DateTime? CreatedAt);

public sealed record ReviewListDto(IReadOnlyList<ReviewDto> Items, double AverageRating, int Count,
    bool CanReview, string? CannotReviewReason);

public sealed record CreateReviewRequest
{
    [Range(1, 5, ErrorMessage = "Vui lòng chọn từ 1 đến 5 sao.")]
    public int Rating { get; init; }

    [Required(ErrorMessage = "Vui lòng nhập nội dung đánh giá.")]
    [StringLength(1000, MinimumLength = 2, ErrorMessage = "Nội dung dài 2–1000 ký tự.")]
    public string Comment { get; init; } = string.Empty;
}

public sealed record ShowtimeSlotDto(int Id, TimeOnly StartTime, TimeOnly EndTime, string? RoomName, int AvailableSeats);

public sealed record CinemaShowtimesDto(int CinemaId, string? CinemaName, string? Location, string? City,
    IReadOnlyList<ShowtimeSlotDto> Showtimes);

public sealed record ShowtimeDayDto(DateOnly Date, IReadOnlyList<CinemaShowtimesDto> Cinemas);

// ---- Quản trị phim ----

public sealed record AdminMovieQuery
{
    public string? Search { get; init; }
    public int? CategoryId { get; init; }
    public string? Status { get; init; }
    /// <summary>Cột sắp xếp: "title" (tên phim, mặc định) hoặc "release" (ngày khởi chiếu).</summary>
    public string? SortBy { get; init; }
    /// <summary>"asc" hoặc "desc"; bỏ trống là thứ tự mặc định (ngày khởi chiếu mới nhất trước).</summary>
    public string? Sort { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 10;
}

public sealed record AdminMovieDto(int Id, string Title, string? Poster, IReadOnlyList<int> CategoryIds, string? Category,
    DateOnly? ReleaseDate, int? DurationMinutes, string? Director, string? Actors, string? TrailerUrl,
    string? Description, string? Status, int ShowtimeCount, string? AgeRating, string? Language);

public sealed record MovieUpsertRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên phim.")]
    [StringLength(255, MinimumLength = 1)]
    public string Title { get; init; } = string.Empty;

    [StringLength(4000)]
    public string? Description { get; init; }

    /// <summary>Các thể loại (ít nhất một); thể loại đầu tiên là thể loại chính.</summary>
    [MinLength(1, ErrorMessage = "Vui lòng chọn ít nhất một thể loại.")]
    [MaxLength(5, ErrorMessage = "Chọn tối đa 5 thể loại.")]
    public List<int> CategoryIds { get; init; } = [];

    [Required(ErrorMessage = "Vui lòng chọn ngày phát hành.")]
    public DateOnly? ReleaseDate { get; init; }

    [Range(1, 600, ErrorMessage = "Thời lượng từ 1 đến 600 phút.")]
    public int DurationMinutes { get; init; }

    [StringLength(255)]
    [Url(ErrorMessage = "Đường dẫn trailer không hợp lệ.")]
    public string? TrailerUrl { get; init; }

    [StringLength(255)]
    public string? Actors { get; init; }

    [StringLength(255)]
    public string? Director { get; init; }

    [RegularExpression("^(P|K|T13|T16|T18)$", ErrorMessage = "Độ tuổi không hợp lệ.")]
    public string? AgeRating { get; init; }

    [StringLength(100)]
    public string? Language { get; init; }

    [Required(ErrorMessage = "Vui lòng chọn trạng thái.")]
    public string Status { get; init; } = "Active";
}

public sealed record UpdateMovieStatusRequest
{
    [Required]
    public string Status { get; init; } = string.Empty;
}

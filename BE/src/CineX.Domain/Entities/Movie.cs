namespace CineX.Domain.Entities;

public class Movie
{
    public int Id { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    /// <summary>Thể loại chính (thể loại đầu tiên được chọn); danh sách đầy đủ nằm ở <see cref="Categories"/>.</summary>
    public int? CategoryId { get; set; }
    public DateTime? ReleaseDate { get; set; }
    public TimeSpan? Duration { get; set; }
    public string? TrailerUrl { get; set; }
    public string? Actor { get; set; }
    public string? Director { get; set; }
    public string? Poster { get; set; }
    public string? Status { get; set; }
    /// <summary>Phân loại độ tuổi: P, K, T13, T16, T18.</summary>
    public string? AgeRating { get; set; }
    public string? Language { get; set; }

    /// <summary>Các thể loại của phim (bảng nối MovieCategoryMap).</summary>
    public virtual ICollection<MovieCategory> Categories { get; set; } = new List<MovieCategory>();
    public virtual ICollection<Feedback> Feedbacks { get; set; } = new List<Feedback>();
    public virtual ICollection<Showtime> Showtimes { get; set; } = new List<Showtime>();
}

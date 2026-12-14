namespace CineX.Domain.Entities;

public class Room
{
    public int Id { get; set; }
    public string? Name { get; set; }
    public int? CinemaId { get; set; }
    public int? NumberOfRows { get; set; }
    /// <summary>Active hoặc Inactive; null coi như đang hoạt động.</summary>
    public string? Status { get; set; }

    public virtual Cinema? Cinema { get; set; }
    public virtual ICollection<Row> Rows { get; set; } = new List<Row>();
    public virtual ICollection<Showtime> Showtimes { get; set; } = new List<Showtime>();
}

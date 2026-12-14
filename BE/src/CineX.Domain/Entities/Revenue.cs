namespace CineX.Domain.Entities;

public class Revenue
{
    public int Id { get; set; }
    public int? CinemaId { get; set; }
    public int? Quarter { get; set; }
    public int? Year { get; set; }
    public int? TotalRevenue { get; set; }

    public virtual Cinema? Cinema { get; set; }
}

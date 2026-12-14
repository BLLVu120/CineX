namespace CineX.Domain.Entities;

public class Showtime
{
    public int Id { get; set; }
    public int? MovieId { get; set; }
    public int? RoomId { get; set; }
    public TimeSpan? StartTime { get; set; }
    public TimeSpan? EndTime { get; set; }
    public DateTime? Date { get; set; }

    public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();
    public virtual Movie? Movie { get; set; }
    public virtual Room? Room { get; set; }
}

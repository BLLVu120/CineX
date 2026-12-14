namespace CineX.Domain.Entities;

public class BookingSeatsDetail
{
    public int Id { get; set; }
    public int? SeatId { get; set; }
    public int? Price { get; set; }
    public int? BookingId { get; set; }

    public virtual Booking? Booking { get; set; }
    public virtual Seat? Seat { get; set; }
}

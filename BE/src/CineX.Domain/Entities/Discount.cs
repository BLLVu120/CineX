namespace CineX.Domain.Entities;

public class Discount
{
    public int Id { get; set; }
    public string? Code { get; set; }
    /// <summary>Phần trăm giảm trên tổng tiền (1–100).</summary>
    public int? DiscountValue { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }

    public virtual ICollection<Payment> Payments { get; set; } = new List<Payment>();
}

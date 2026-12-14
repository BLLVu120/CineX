namespace CineX.Domain.Entities;

public class MovieCategory
{
    public int Id { get; set; }
    public string? Name { get; set; }

    public virtual ICollection<Movie> Movies { get; set; } = new List<Movie>();
}

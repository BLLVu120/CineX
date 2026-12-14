namespace CineX.Infrastructure.Common;

/// <summary>Ghép tên các thể loại của một phim để hiển thị (vd "Hành động, Hài").</summary>
internal static class CategoryNames
{
    public static string? Join(IEnumerable<string?> names)
    {
        var list = names.Where(n => !string.IsNullOrWhiteSpace(n)).ToList();
        return list.Count == 0 ? null : string.Join(", ", list);
    }
}

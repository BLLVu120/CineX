namespace CineX.Application.Movies.Services;

/// <summary>Đổi link YouTube (watch?v=, youtu.be/, shorts/) sang link nhúng.</summary>
public static class TrailerUrl
{
    public static string? ToEmbedUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)) return null;

        string? id = null;
        var host = uri.Host.ToLowerInvariant();
        if (host.EndsWith("youtu.be"))
        {
            id = uri.AbsolutePath.Trim('/');
        }
        else if (host.Contains("youtube.com"))
        {
            if (uri.AbsolutePath.StartsWith("/embed/")) return uri.ToString();
            if (uri.AbsolutePath.StartsWith("/shorts/")) id = uri.AbsolutePath["/shorts/".Length..];
            else id = System.Web.HttpUtility.ParseQueryString(uri.Query).Get("v");
        }

        if (string.IsNullOrWhiteSpace(id)) return null;
        id = id.Split('/', '?', '&')[0];
        return $"https://www.youtube.com/embed/{Uri.EscapeDataString(id)}";
    }
}

using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace CineX.API.Extensions;

/// <summary>Giờ dạng "HH:mm" (nhận cả "HH:mm:ss") — khớp với input type="time" của trình duyệt.</summary>
public sealed class TimeOnlyJsonConverter : JsonConverter<TimeOnly>
{
    private static readonly string[] Formats = ["HH:mm", "HH:mm:ss", "H:mm"];

    public override TimeOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var text = reader.GetString();
        if (TimeOnly.TryParseExact(text, Formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var value)) return value;
        throw new JsonException("Giờ không hợp lệ (định dạng HH:mm).");
    }

    public override void Write(Utf8JsonWriter writer, TimeOnly value, JsonSerializerOptions options)
        => writer.WriteStringValue(value.ToString("HH:mm", CultureInfo.InvariantCulture));
}

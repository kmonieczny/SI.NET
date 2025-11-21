using System.Text.Json.Serialization;

namespace WebApi.Models;

public class SensorPayload
{
    [JsonPropertyName("sensorId")]
    public string SensorId { get; set; } = string.Empty;

    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("value")]
    public double Value { get; set; }

    [JsonPropertyName("unit")]
    public string Unit { get; set; } = string.Empty;

    [JsonPropertyName("timestamp")]
    public string Timestamp { get; set; } = string.Empty;

    [JsonPropertyName("seq")]
    public int Seq { get; set; }
}


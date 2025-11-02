namespace WebApi.Models;

public class MqttOptions
{
    public string Server { get; set; } = string.Empty;
    public int Port { get; set; }
    public string ClientId { get; set; } = string.Empty;
    public string[] Topics { get; set; } = Array.Empty<string>();
}


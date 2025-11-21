namespace WebApi.Models;

public class SensorDataFilterDto
{
    public string? Type { get; set; }
    public string? SensorId { get; set; }
    public DateTime? DateFrom { get; set; }
    public DateTime? DateTo { get; set; }
    public string? SortField { get; set; }
    public string? SortOrder { get; set; } = "desc";
}


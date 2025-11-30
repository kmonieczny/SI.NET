namespace WebApi.Models;

public class SensorAddressWithBalanceDto
{
    public string SensorId { get; set; } = string.Empty;
    public string EthAddress { get; set; } = string.Empty;
    public decimal Balance { get; set; }
}


namespace WebApi.Models
{
    public class BlockchainOptions
    {
        public string InfuraUrl { get; set; } = string.Empty;
        public string ContractAddress { get; set; } = string.Empty;
        public string PrivateKey { get; set; } = string.Empty;
    }
}

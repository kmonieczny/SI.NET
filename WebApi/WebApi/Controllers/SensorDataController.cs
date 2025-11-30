using Microsoft.AspNetCore.Mvc;
using WebApi.Models;
using WebApi.Services;

namespace WebApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SensorDataController : ControllerBase
{
    private readonly MongoDbService _mongoDbService;
    private readonly BlockchainService _blockchainService;
    private readonly ILogger<SensorDataController> _logger;

    public SensorDataController(
        MongoDbService mongoDbService,
        BlockchainService blockchainService,
        ILogger<SensorDataController> logger)
    {
        _mongoDbService = mongoDbService;
        _blockchainService = blockchainService;
        _logger = logger;
    }

    /// <summary>
    /// Pobiera wszystkie dane z czujników
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        try
        {
            var data = await _mongoDbService.GetSensorReadingsAsync();
            return Ok(data);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych");
            return StatusCode(500, "Błąd serwera");
        }
    }

    /// <summary>
    /// Pobiera dane po ID
    /// </summary>
    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(string id)
    {
        try
        {
            var data = await _mongoDbService.GetSensorReadingByIdAsync(id);
            if (data == null)
            {
                return NotFound($"Nie znaleziono danych o ID: {id}");
            }
            return Ok(data);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych po ID: {Id}", id);
            return StatusCode(500, "Błąd serwera");
        }
    }

    /// <summary>
    /// Pobiera saldo tokenów dla danego czujnika
    /// </summary>
    [HttpGet("{sensorAddress}/balance")]
    public async Task<IActionResult> GetSensorBalance(string sensorAddress)
    {
        try
        {
            var balance = await _blockchainService.GetBalanceAsync(sensorAddress);
            return Ok(new { SensorAddress = sensorAddress, Balance = balance });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania salda dla czujnika: {SensorAddress}", sensorAddress);
            return StatusCode(500, "Błąd serwera");
        }
    }
    
    /// <summary>
    /// Pobiera przefiltrowane i posortowane dane z czujników
    /// </summary>
    [HttpGet("filtered")]
    public async Task<IActionResult> GetFiltered(
        [FromQuery] string? type = null,
        [FromQuery] string? sensorId = null,
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null,
        [FromQuery] string? sortField = null,
        [FromQuery] string? sortOrder = "desc")
    {
        try
        {
            var filterDto = new SensorDataFilterDto
            {
                Type = type,
                SensorId = sensorId,
                DateFrom = dateFrom,
                DateTo = dateTo,
                SortField = sortField,
                SortOrder = sortOrder
            };

            var data = await _mongoDbService.GetFilteredSensorReadingsAsync(filterDto);
            return Ok(data);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania przefiltrowanych danych");
            return StatusCode(500, "Błąd serwera");
        }
    }

    /// <summary>
    /// Zapisuje adresy sensorów (sensor_id: eth_address)
    /// </summary>
    [HttpPost("addresses")]
    public async Task<IActionResult> SaveSensorAddresses([FromBody] List<SensorAddressDto> addresses)
    {
        try
        {
            if (addresses == null || addresses.Count == 0)
            {
                return BadRequest("Lista adresów nie może być pusta");
            }

            await _mongoDbService.SaveSensorAddressesAsync(addresses);
            return Ok(new { Message = $"Zapisano {addresses.Count} adresów sensorów", Count = addresses.Count });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas zapisywania adresów sensorów");
            return StatusCode(500, "Błąd serwera");
        }
    }

    /// <summary>
    /// Pobiera wszystkie adresy sensorów z saldem
    /// </summary>
    [HttpGet("addresses")]
    public async Task<IActionResult> GetSensorAddresses()
    {
        try
        {
            var addresses = await _mongoDbService.GetSensorAddressesAsync();
            var result = new List<SensorAddressWithBalanceDto>();

            foreach (var address in addresses)
            {
                try
                {
                    var balance = await _blockchainService.GetBalanceAsync(address.EthAddress);
                    result.Add(new SensorAddressWithBalanceDto
                    {
                        SensorId = address.SensorId,
                        EthAddress = address.EthAddress,
                        Balance = balance
                    });
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Nie udało się pobrać salda dla adresu: {EthAddress}", address.EthAddress);
                    result.Add(new SensorAddressWithBalanceDto
                    {
                        SensorId = address.SensorId,
                        EthAddress = address.EthAddress,
                        Balance = 0
                    });
                }
            }

            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania adresów sensorów");
            return StatusCode(500, "Błąd serwera");
        }
    }

    /// <summary>
    /// Pobiera adres sensora po SensorId z saldem
    /// </summary>
    [HttpGet("addresses/{sensorId}")]
    public async Task<IActionResult> GetSensorAddressBySensorId(string sensorId)
    {
        try
        {
            var address = await _mongoDbService.GetSensorAddressBySensorIdAsync(sensorId);
            if (address == null)
            {
                return NotFound($"Nie znaleziono adresu dla sensora: {sensorId}");
            }

            try
            {
                var balance = await _blockchainService.GetBalanceAsync(address.EthAddress);
                var result = new SensorAddressWithBalanceDto
                {
                    SensorId = address.SensorId,
                    EthAddress = address.EthAddress,
                    Balance = balance
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Nie udało się pobrać salda dla adresu: {EthAddress}", address.EthAddress);
                var result = new SensorAddressWithBalanceDto
                {
                    SensorId = address.SensorId,
                    EthAddress = address.EthAddress,
                    Balance = 0
                };
                return Ok(result);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania adresu sensora: {SensorId}", sensorId);
            return StatusCode(500, "Błąd serwera");
        }
    }
}


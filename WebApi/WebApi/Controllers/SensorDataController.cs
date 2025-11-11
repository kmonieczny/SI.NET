using Microsoft.AspNetCore.Mvc;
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
            var data = await _mongoDbService.GetSensorDataAsync();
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
            var data = await _mongoDbService.GetSensorDataByIdAsync(id);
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
}


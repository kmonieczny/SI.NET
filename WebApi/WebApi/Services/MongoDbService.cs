using Microsoft.Extensions.Options;
using MongoDB.Driver;
using WebApi.Models;

namespace WebApi.Services;

public class MongoDbService
{
    private readonly IMongoCollection<SensorData> _sensorDataCollection;
    private readonly ILogger<MongoDbService> _logger;

    public MongoDbService(IOptions<MongoDbOptions> options, ILogger<MongoDbService> logger)
    {
        _logger = logger;
        var mongoClient = new MongoClient(options.Value.ConnectionString);
        var mongoDatabase = mongoClient.GetDatabase(options.Value.DatabaseName);
        _sensorDataCollection = mongoDatabase.GetCollection<SensorData>("sensorData");
        
        _logger.LogInformation("Połączono z MongoDB: {Database}", options.Value.DatabaseName);
    }

    public async Task SaveSensorDataAsync(SensorData data, CancellationToken cancellationToken = default)
    {
        try
        {
            await _sensorDataCollection.InsertOneAsync(data, cancellationToken: cancellationToken);
            _logger.LogInformation("Zapisano dane z topica: {Topic}", data.Topic);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas zapisywania danych do MongoDB");
            throw;
        }
    }

    public async Task<List<SensorData>> GetSensorDataAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorDataCollection
                .Find(_ => true)
                .SortByDescending(x => x.ReceivedAt)
                .ToListAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych z MongoDB");
            throw;
        }
    }

    public async Task<SensorData?> GetSensorDataByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorDataCollection
                .Find(x => x.Id == id)
                .FirstOrDefaultAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych z MongoDB po ID: {Id}", id);
            throw;
        }
    }
}


using Microsoft.Extensions.Options;
using MongoDB.Driver;
using WebApi.Models;

namespace WebApi.Services;

public class MongoDbService
{
    private readonly IMongoCollection<SensorReading> _sensorReadingCollection;
    private readonly ILogger<MongoDbService> _logger;

    public MongoDbService(IOptions<MongoDbOptions> options, ILogger<MongoDbService> logger)
    {
        _logger = logger;
        var mongoClient = new MongoClient(options.Value.ConnectionString);
        var mongoDatabase = mongoClient.GetDatabase(options.Value.DatabaseName);
        _sensorReadingCollection = mongoDatabase.GetCollection<SensorReading>("sensorReadings");
        
        _logger.LogInformation("Połączono z MongoDB: {Database}", options.Value.DatabaseName);
    }

    public async Task SaveSensorReadingAsync(SensorReading data, CancellationToken cancellationToken = default)
    {
        try
        {
            await _sensorReadingCollection.InsertOneAsync(data, cancellationToken: cancellationToken);
            _logger.LogInformation("Zapisano dane z sensora: {SensorId}", data.SensorId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas zapisywania danych do MongoDB");
            throw;
        }
    }

    public async Task<List<SensorReading>> GetSensorReadingsAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorReadingCollection
                .Find(_ => true)
                .SortByDescending(x => x.Timestamp)
                .ToListAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych z MongoDB");
            throw;
        }
    }

    public async Task<SensorReading?> GetSensorReadingByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorReadingCollection
                .Find(x => x.Id == id)
                .FirstOrDefaultAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania danych z MongoDB po ID: {Id}", id);
            throw;
        }
    }

    public async Task<List<SensorReading>> GetFilteredSensorReadingsAsync(
        SensorDataFilterDto filterDto, 
        CancellationToken cancellationToken = default)
    {
        try
        {
            var filterBuilder = Builders<SensorReading>.Filter;
            var filters = new List<FilterDefinition<SensorReading>>();

            if (!string.IsNullOrWhiteSpace(filterDto.Type))
            {
                filters.Add(filterBuilder.Eq(x => x.Type, filterDto.Type));
            }

            if (!string.IsNullOrWhiteSpace(filterDto.SensorId))
            {
                filters.Add(filterBuilder.Eq(x => x.SensorId, filterDto.SensorId));
            }

            if (filterDto.DateFrom.HasValue || filterDto.DateTo.HasValue)
            {
                if (filterDto.DateFrom.HasValue && filterDto.DateTo.HasValue)
                {
                    filters.Add(filterBuilder.And(
                        filterBuilder.Gte(x => x.Timestamp, filterDto.DateFrom.Value.ToUniversalTime()),
                        filterBuilder.Lte(x => x.Timestamp, filterDto.DateTo.Value.ToUniversalTime())
                    ));
                }
                else if (filterDto.DateFrom.HasValue)
                {
                    filters.Add(filterBuilder.Gte(x => x.Timestamp, filterDto.DateFrom.Value.ToUniversalTime()));
                }
                else if (filterDto.DateTo.HasValue)
                {
                    filters.Add(filterBuilder.Lte(x => x.Timestamp, filterDto.DateTo.Value.ToUniversalTime()));
                }
            }

            var combinedFilter = filters.Count > 0 
                ? filterBuilder.And(filters) 
                : filterBuilder.Empty;

            var sortField = filterDto.SortField?.ToLower() ?? "timestamp";
            var sortOrder = filterDto.SortOrder?.ToLower() == "asc";

            var query = _sensorReadingCollection.Find(combinedFilter);

            SortDefinition<SensorReading> sortDefinition;
            switch (sortField)
            {
                case "timestamp":
                    sortDefinition = sortOrder 
                        ? Builders<SensorReading>.Sort.Ascending(x => x.Timestamp)
                        : Builders<SensorReading>.Sort.Descending(x => x.Timestamp);
                    break;
                case "value":
                    sortDefinition = sortOrder 
                        ? Builders<SensorReading>.Sort.Ascending(x => x.Value)
                        : Builders<SensorReading>.Sort.Descending(x => x.Value);
                    break;
                case "type":
                    sortDefinition = sortOrder 
                        ? Builders<SensorReading>.Sort.Ascending(x => x.Type)
                        : Builders<SensorReading>.Sort.Descending(x => x.Type);
                    break;
                default:
                    sortDefinition = sortOrder 
                        ? Builders<SensorReading>.Sort.Ascending(x => x.Timestamp)
                        : Builders<SensorReading>.Sort.Descending(x => x.Timestamp);
                    break;
            }

            return await query
                .Sort(sortDefinition)
                .ToListAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas filtrowania danych z MongoDB");
            throw;
        }
    }
}


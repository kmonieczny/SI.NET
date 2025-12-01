using Microsoft.Extensions.Options;
using MongoDB.Driver;
using WebApi.Models;

namespace WebApi.Services;

public class MongoDbService
{
    private readonly IMongoCollection<SensorReading> _sensorReadingCollection;
    private readonly IMongoCollection<SensorAddress> _sensorAddressCollection;
    private readonly ILogger<MongoDbService> _logger;

    public MongoDbService(IOptions<MongoDbOptions> options, ILogger<MongoDbService> logger)
    {
        _logger = logger;
        var mongoClient = new MongoClient(options.Value.ConnectionString);
        var mongoDatabase = mongoClient.GetDatabase(options.Value.DatabaseName);
        _sensorReadingCollection = mongoDatabase.GetCollection<SensorReading>("sensorReadings");
        _sensorAddressCollection = mongoDatabase.GetCollection<SensorAddress>("sensorAddresses");
        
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
                    var dateFrom = filterDto.DateFrom.Value.Date.ToUniversalTime();
                    var dateTo = filterDto.DateTo.Value.Date.AddDays(1).AddMilliseconds(-1).ToUniversalTime();
                    filters.Add(filterBuilder.And(
                        filterBuilder.Gte(x => x.Timestamp, dateFrom),
                        filterBuilder.Lte(x => x.Timestamp, dateTo)
                    ));
                }
                else if (filterDto.DateFrom.HasValue)
                {
                    var dateFrom = filterDto.DateFrom.Value.Date.ToUniversalTime();
                    filters.Add(filterBuilder.Gte(x => x.Timestamp, dateFrom));
                }
                else if (filterDto.DateTo.HasValue)
                {
                    var dateTo = filterDto.DateTo.Value.Date.AddDays(1).AddMilliseconds(-1).ToUniversalTime();
                    filters.Add(filterBuilder.Lte(x => x.Timestamp, dateTo));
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

    public async Task SaveSensorAddressesAsync(List<SensorAddressDto> addresses, CancellationToken cancellationToken = default)
    {
        try
        {
            var operations = new List<WriteModel<SensorAddress>>();

            foreach (var addressDto in addresses)
            {
                if (string.IsNullOrWhiteSpace(addressDto.SensorId) || string.IsNullOrWhiteSpace(addressDto.EthAddress))
                {
                    _logger.LogWarning("Pominięto adres z pustym SensorId lub EthAddress");
                    continue;
                }

                var filter = Builders<SensorAddress>.Filter.Eq(x => x.SensorId, addressDto.SensorId);
                var update = Builders<SensorAddress>.Update
                    .Set(x => x.SensorId, addressDto.SensorId)
                    .Set(x => x.EthAddress, addressDto.EthAddress);

                var updateModel = new UpdateOneModel<SensorAddress>(
                    filter,
                    update)
                {
                    IsUpsert = true
                };

                operations.Add(updateModel);
            }

            if (operations.Count > 0)
            {
                await _sensorAddressCollection.BulkWriteAsync(operations, cancellationToken: cancellationToken);
                _logger.LogInformation("Zapisano {Count} adresów sensorów", operations.Count);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas zapisywania adresów sensorów do MongoDB");
            throw;
        }
    }

    public async Task<List<SensorAddress>> GetSensorAddressesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorAddressCollection
                .Find(_ => true)
                .ToListAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania adresów sensorów z MongoDB");
            throw;
        }
    }

    public async Task<SensorAddress?> GetSensorAddressBySensorIdAsync(string sensorId, CancellationToken cancellationToken = default)
    {
        try
        {
            return await _sensorAddressCollection
                .Find(x => x.SensorId == sensorId)
                .FirstOrDefaultAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas pobierania adresu sensora po SensorId: {SensorId}", sensorId);
            throw;
        }
    }
}


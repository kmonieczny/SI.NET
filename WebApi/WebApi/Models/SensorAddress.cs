using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace WebApi.Models;

[BsonIgnoreExtraElements]
public class SensorAddress
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }

    [BsonElement("sensorId")]
    public string SensorId { get; set; } = string.Empty;

    [BsonElement("ethAddress")]
    public string EthAddress { get; set; } = string.Empty;
}


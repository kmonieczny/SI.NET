using Microsoft.Extensions.Options;
using MQTTnet;
using MQTTnet.Client;
using MQTTnet.Protocol;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using WebApi.Models;

namespace WebApi.Services;

public class MqttListenerService : BackgroundService
{
    private readonly ILogger<MqttListenerService> _logger;
    private readonly MqttOptions _mqttOptions;
    private readonly MongoDbService _mongoDbService;
    private readonly BlockchainService _blockchainService;
    private IMqttClient? _mqttClient;
    private readonly MqttFactory _mqttFactory;

    public MqttListenerService(
        IOptions<MqttOptions> mqttOptions,
        MongoDbService mongoDbService,
        BlockchainService blockchainService,
        ILogger<MqttListenerService> logger)
    {
        _logger = logger;
        _mqttOptions = mqttOptions.Value;
        _mongoDbService = mongoDbService;
        _blockchainService = blockchainService;
        _mqttFactory = new MqttFactory();
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Inicjalizacja MQTT Listener Service...");

        var clientOptions = new MqttClientOptionsBuilder()
            .WithTcpServer(_mqttOptions.Server, _mqttOptions.Port)
            .WithClientId(_mqttOptions.ClientId)
            .WithCleanSession()
            .Build();

        _mqttClient = _mqttFactory.CreateMqttClient();

        _mqttClient.ConnectedAsync += OnConnectedAsync;
        _mqttClient.DisconnectedAsync += OnDisconnectedAsync;
        _mqttClient.ApplicationMessageReceivedAsync += OnMessageReceivedAsync;

        await ConnectWithRetryAsync(clientOptions, stoppingToken);

        if (_mqttClient.IsConnected && _mqttOptions.Topics.Length > 0)
        {
            await SubscribeToTopicsAsync(stoppingToken);
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            if (!_mqttClient.IsConnected)
            {
                _logger.LogWarning("Brak połączenia z brokerem MQTT. Próba ponownego połączenia...");
                await ConnectWithRetryAsync(clientOptions, stoppingToken);
                if (_mqttClient.IsConnected)
                {
                    await SubscribeToTopicsAsync(stoppingToken);
                }
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }

        if (_mqttClient.IsConnected)
        {
            await _mqttClient.DisconnectAsync(new MqttClientDisconnectOptions(), stoppingToken);
        }
    }

    private async Task ConnectWithRetryAsync(MqttClientOptions options, CancellationToken cancellationToken, int maxRetries = 5)
    {
        int retryCount = 0;
        while (retryCount < maxRetries && !cancellationToken.IsCancellationRequested)
        {
            try
            {
                if (_mqttClient != null)
                {
                    await _mqttClient.ConnectAsync(options, cancellationToken);
                    _logger.LogInformation("Połączono z brokerem MQTT: {Server}:{Port}", 
                        _mqttOptions.Server, _mqttOptions.Port);
                    return;
                }
            }
            catch (Exception ex)
            {
                retryCount++;
                _logger.LogWarning(ex, "Błąd połączenia z brokerem MQTT (próba {Retry}/{MaxRetries})", 
                    retryCount, maxRetries);
                
                if (retryCount < maxRetries)
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), cancellationToken);
                }
            }
        }

        if (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError("Nie udało się połączyć z brokerem MQTT po {MaxRetries} próbach", maxRetries);
        }
    }

    private async Task SubscribeToTopicsAsync(CancellationToken cancellationToken)
    {
        if (_mqttClient == null || !_mqttClient.IsConnected)
            return;

        var subscribeOptions = _mqttFactory.CreateSubscribeOptionsBuilder();

        foreach (var topic in _mqttOptions.Topics)
        {
            subscribeOptions.WithTopicFilter(f =>
            {
                f.WithTopic(topic);
                f.WithQualityOfServiceLevel(MQTTnet.Protocol.MqttQualityOfServiceLevel.AtLeastOnce);
            });
            _logger.LogInformation("Subskrypcja do tematu: {Topic}", topic);
        }

        if (_mqttOptions.Topics.Length > 0)
        {
            await _mqttClient.SubscribeAsync(subscribeOptions.Build(), cancellationToken);
            _logger.LogInformation("Subskrypcja zakończona. Nasłuchiwanie wiadomości...");
        }
    }

    private Task OnConnectedAsync(MqttClientConnectedEventArgs args)
    {
        _logger.LogInformation("Połączono z brokerem MQTT");
        return Task.CompletedTask;
    }

    private Task OnDisconnectedAsync(MqttClientDisconnectedEventArgs args)
    {
        _logger.LogWarning("Rozłączono z brokerem MQTT. Przyczyna: {Reason}", args.Reason);
        return Task.CompletedTask;
    }

    private async Task OnMessageReceivedAsync(MqttApplicationMessageReceivedEventArgs args)
    {
        try
        {
            var topic = args.ApplicationMessage.Topic;
            var payload = Encoding.UTF8.GetString(args.ApplicationMessage.PayloadSegment);

            _logger.LogInformation("Otrzymano wiadomość z tematu: {Topic}, Payload: {Payload}", topic, payload);

            // Parse JSON payload
            using var doc = JsonDocument.Parse(payload);
            var root = doc.RootElement;

            // Extract sensorAddress (if present)
            string? sensorAddress = null;
            if (root.TryGetProperty("sensorAddress", out var addrProp))
            {
                sensorAddress = addrProp.GetString();
            }

            var sensorData = new MqttMessage
            {
                Topic = topic,
                Payload = payload,
                ReceivedAt = DateTime.UtcNow
            };

            await ProcessAndSaveDataAsync(topic, payload);

            // Acknowledge message after saving
            await args.AcknowledgeAsync(CancellationToken.None);

            // Reward the sensor if an address was found
            if (!string.IsNullOrEmpty(sensorAddress))
            {
                await _blockchainService.RewardSensorAsync(sensorAddress, 0.01m);
                _logger.LogInformation("Rewarded sensor {SensorAddress} with 0.01 STK", sensorAddress);
            }
            else
            {
                _logger.LogWarning("sensorAddress not found in payload: {Payload}", payload);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas przetwarzania wiadomości MQTT");
        }
    }

    private async Task ProcessAndSaveDataAsync(string topic, string payload)
    {
        try
        {
            var payloadObj = JsonSerializer.Deserialize<SensorPayload>(payload);
            if (payloadObj == null)
            {
                _logger.LogWarning("Nie udało się zdeserializować payload: {Payload}", payload);
                return;
            }

            if (!DateTime.TryParse(payloadObj.Timestamp, out var timestamp))
            {
                _logger.LogWarning("Nie udało się sparsować timestamp: {Timestamp}", payloadObj.Timestamp);
                timestamp = DateTime.UtcNow;
            }

            var sensorReading = new SensorReading
            {
                Topic = topic,
                SensorId = payloadObj.SensorId,
                Type = payloadObj.Type,
                Value = payloadObj.Value,
                Unit = payloadObj.Unit,
                Timestamp = timestamp.ToUniversalTime(),
                Seq = payloadObj.Seq
            };

            await _mongoDbService.SaveSensorReadingAsync(sensorReading);
            
            _logger.LogInformation("Przetworzono i zapisano dane z tematu: {Topic}, SensorId: {SensorId}", topic, payloadObj.SensorId);
            
            await PublishToClientTopicAsync(sensorReading);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas przetwarzania i zapisywania danych z tematu: {Topic}", topic);
        }
    }

    private async Task PublishToClientTopicAsync(SensorReading sensorReading)
    {
        try
        {
            if (_mqttClient == null || !_mqttClient.IsConnected)
            {
                _logger.LogWarning("Nie można opublikować danych - brak połączenia z brokerem MQTT");
                return;
            }

            const string clientTopic = "sensors/client";

            var jsonOptions = new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            var jsonPayload = JsonSerializer.Serialize(sensorReading, jsonOptions);

            var message = new MqttApplicationMessageBuilder()
                .WithTopic(clientTopic)
                .WithPayload(jsonPayload)
                .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                .WithRetainFlag(true) 
                .Build();

            await _mqttClient.PublishAsync(message, CancellationToken.None);

            _logger.LogInformation("Opublikowano dane na temat: {Topic}", clientTopic);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Błąd podczas publikowania danych na temat sensors/client");
        }
    }


    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Zatrzymywanie MQTT Listener Service...");

        if (_mqttClient != null && _mqttClient.IsConnected)
        {
            await _mqttClient.DisconnectAsync(new MqttClientDisconnectOptions(), cancellationToken);
        }

        await base.StopAsync(cancellationToken);
    }

    public override void Dispose()
    {
        _mqttClient?.Dispose();
        base.Dispose();
    }
}


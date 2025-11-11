FROM python:3.11-slim

WORKDIR /app

COPY mqtt_generator.py .

RUN pip install --no-cache-dir paho-mqtt
RUN pip install eth-account

CMD ["python", "mqtt_generator.py", "--broker", "mosquitto", "--port", "1883"]

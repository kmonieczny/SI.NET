FROM python:3.11-slim

WORKDIR /app

COPY mqtt_generator.py .

RUN pip install --no-cache-dir paho-mqtt
RUN pip install eth-account
RUN pip install --no-cache-dir requests

CMD ["python", "mqtt_generator.py", "--broker", "mosquitto", "--port", "1883"]

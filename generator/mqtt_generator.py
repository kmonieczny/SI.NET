#!/usr/bin/env python3

import argparse
import asyncio
import json
import random
import sys
import time
from datetime import datetime, timezone
from typing import List, Dict, Any
from eth_account import Account

import paho.mqtt.client as mqtt

import requests

API_URL = "http://webapi:8080/api/SensorData/addresses"

def send_sensor_addresses_to_api(sensors: List[Dict[str,Any]], api_url: str = API_URL):
    """Wysyła listę adresów sensorów do API"""
    addresses = [
        {
            "sensorId": sensor["sensor_id"],
            "ethAddress": sensor["eth_address"]
        }
        for sensor in sensors
    ]
    
    try:
        response = requests.post(api_url, json=addresses, headers={"Content-Type": "application/json"})
        if response.status_code == 200:
            print(f"[API] Pomyślnie wysłano {len(addresses)} adresów sensorów do API")
            print(f"[API] Odpowiedź: {response.json()}")
        else:
            print(f"[API] Błąd podczas wysyłania adresów: {response.status_code}")
            print(f"[API] {response.text}")
    except Exception as e:
        print(f"[API] Nie udało się wysłać adresów do API: {e}")

TOPIC = "sensors/computer" 

DEFAULT_SENSOR_TYPES = [
    {"type": "cpu_usage", "unit": "%", "min": 0.0, "max": 100.0},
    {"type": "cpu_temp", "unit": "°C", "min": 30.0, "max": 95.0},
    {"type": "gpu_usage", "unit": "%", "min": 0.0, "max": 100.0},
    {"type": "gpu_temp", "unit": "°C", "min": 30.0, "max": 95.0},
]

GLOBAL_SENSOR_ADDRESSES = []

def make_default_sensors(group_count=4, instances_per_group=4) -> List[Dict[str,Any]]:
    sensors = []
    idx = 1
    for g in range(group_count):
        st = DEFAULT_SENSOR_TYPES[g % len(DEFAULT_SENSOR_TYPES)]
        for i in range(instances_per_group):
            sensor_id = f"{st['type'][:3].upper()}-{idx:02d}"
            rate = random.choice([2, 5, 7, 10])
            eth_address = Account.create().address
            GLOBAL_SENSOR_ADDRESSES.append(eth_address)
            sensors.append({
                "sensor_id": sensor_id,
                "sensor_type": st["type"],
                "unit": st["unit"],
                "min": st["min"],
                "max": st["max"],
                "rate_per_minute": rate,
                "jitter_pct": 0.05,
                "eth_address": eth_address
            })
            idx += 1
    return sensors

class MqttPublisher:
    def __init__(self, host: str, port: int):
        self.host = host
        self.port = port
        self.client = mqtt.Client()
        self.client.on_connect = self.on_connect
        self.client.on_disconnect = self.on_disconnect
        self._connected = False
        self.client.loop_start()
        self.client.connect_async(self.host, self.port)
        time.sleep(0.2)

    def on_connect(self, client, userdata, flags, rc):
        if rc == 0:
            self._connected = True
            print(f"[MQTT] Połączono z {self.host}:{self.port}")
        else:
            print(f"[MQTT] Błąd połączenia rc={rc}")

    def on_disconnect(self, client, userdata, rc):
        self._connected = False
        print("[MQTT] Rozłączono")

    def publish(self, topic: str, payload: str):
        self.client.publish(topic, payload=payload)

    def stop(self):
        try:
            self.client.loop_stop()
            self.client.disconnect()
        except Exception:
            pass

class SensorSimulator:
    def __init__(self, mqtt_pub: MqttPublisher, topic_template=TOPIC):
        self.mqtt = mqtt_pub
        self.topic = topic_template
        self.seq = 0

    def _gen_value(self, min_v, max_v, jitter_pct):
        v = random.uniform(min_v, max_v)
        jitter = (max_v - min_v) * jitter_pct * (random.random() - 0.5)
        return round(v + jitter, 3)

    def _make_payload(self, sensor: Dict[str,Any], value: float):
        self.seq += 1
        return {
            "sensorId": sensor["sensor_id"],
            "type": sensor["sensor_type"],
            "value": value,
            "unit": sensor.get("unit", ""),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "seq": self.seq,
            "sensorAddress": sensor["eth_address"]
        }

    async def run_sensor_loop(self, sensor: Dict[str,Any], stop_event: asyncio.Event, pause_event: asyncio.Event):
        rate = float(sensor.get("rate_per_minute", 10.0))
        if rate <= 0:
            return
        base_interval = 60.0 / rate
        jitter_pct = float(sensor.get("jitter_pct", 0.05))
        while not stop_event.is_set():
            await pause_event.wait()  # czekamy jeśli paused
            v = self._gen_value(sensor["min"], sensor["max"], jitter_pct)
            payload = self._make_payload(sensor, v)
            payload_str = json.dumps(payload)
            self.mqtt.publish(self.topic, payload_str)

            jitter = base_interval * jitter_pct * (random.random() - 0.5) * 2
            wait = max(0.01, base_interval + jitter)
            try:
                await asyncio.wait_for(stop_event.wait(), timeout=wait)
            except asyncio.TimeoutError:
                continue

    def inject_value_now(self, sensor: Dict[str,Any], value: float):
        payload = self._make_payload(sensor, value)
        payload_str = json.dumps(payload)
        self.mqtt.publish(self.topic, payload_str)
        print(f"[INJECT] {sensor['sensor_id']} -> {payload_str}")

async def console_command_loop(sim: SensorSimulator, sensors_by_id: Dict[str, Dict[str,Any]], stop_event: asyncio.Event, pause_event: asyncio.Event):
    loop = asyncio.get_event_loop()
    print("\n" + "="*60)
    print("MQTT Sensor Simulator")
    print("="*60)
    print("\nKomendy:")
    print("  start                     - rozpocznij automatyczne generowanie")
    print("  stop                      - zatrzymaj automatyczne generowanie (tylko inject działa)")
    print("  inject <sensor_id> <value> - wyślij pojedynczą wartość")
    print("  quit                      - zakończ program")
    print("="*60 + "\n")

    while not stop_event.is_set():
        line = await loop.run_in_executor(None, sys.stdin.readline)
        if not line:
            await asyncio.sleep(0.1)
            continue
        line = line.strip()
        if not line:
            continue
        
        parts = line.split()
        cmd = parts[0].lower()

        if cmd == "start":
            if not pause_event.is_set():
                pause_event.set()
                print("[START] Automatyczne generowanie włączone.")
            else:
                print("Automatyczne generowanie już działa!")
        
        elif cmd == "stop":
            pause_event.clear()
            print("[STOP] Automatyczne generowanie zatrzymane. Możesz używać tylko 'inject'.")
        
        elif cmd == "inject" and len(parts) >= 3:
            sid = parts[1]
            try:
                val = float(parts[2])
            except ValueError:
                print("Nieprawidłowa wartość. Użycie: inject <sensor_id> <value>")
                continue
            sensor = sensors_by_id.get(sid)
            if not sensor:
                print(f"Nie znaleziono sensora '{sid}'")
                continue
            sim.inject_value_now(sensor, val)

        elif cmd == "quit":
            stop_event.set()
            break

        else:
            print("Nieznana komenda. Dostępne: start, stop, inject <sensor_id> <value>, quit")

async def run_all(sensors: List[Dict[str,Any]], mqtt_host: str, mqtt_port: int):
    mqtt_pub = MqttPublisher(mqtt_host, mqtt_port)
    await asyncio.sleep(0.5)
    sim = SensorSimulator(mqtt_pub)
    stop_event = asyncio.Event()
    pause_event = asyncio.Event()
    #pause_event.set() 
    sensors_by_id = {s["sensor_id"]: s for s in sensors}
    tasks = []

    print("\nSkonfigurowane sensory:")
    for s in sensors:
        print(f"  {s['sensor_id']}: {s['sensor_type']} ({s['unit']})")

    for s in sensors:
        tasks.append(asyncio.create_task(sim.run_sensor_loop(s, stop_event, pause_event)))

    tasks.append(asyncio.create_task(console_command_loop(sim, sensors_by_id, stop_event, pause_event)))

    loop = asyncio.get_event_loop()
    def _signal_handler():
        print("\n[SIGNAL] Zatrzymywanie...")
        stop_event.set()
    try:
        loop.add_signal_handler(2, _signal_handler)
    except Exception:
        pass

    await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    stop_event.set()
    await asyncio.sleep(0.2)
    mqtt_pub.stop()

def parse_args():
    p = argparse.ArgumentParser(description="MQTT Sensor Data Generator - computer sensors")
    p.add_argument("--broker", "-b", default="localhost", help="Adres brokera MQTT")
    p.add_argument("--port", "-p", default=1883, type=int, help="Port brokera MQTT")
    return p.parse_args()

def main():
    args = parse_args()
    sensors = make_default_sensors()
    print("[INFO] Używam domyślnej konfiguracji 16 sensorów.")
    time.sleep(10)
    send_sensor_addresses_to_api(sensors)
    try:
        asyncio.run(run_all(sensors, args.broker, args.port))
    except KeyboardInterrupt:
        print("\n[STOP] Zatrzymano (KeyboardInterrupt).")

if __name__ == "__main__":
    main()

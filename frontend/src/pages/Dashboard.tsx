import { useState, useMemo, useEffect } from 'react';
import SensorCard from '@/components/SensorCard';
import { SensorType, SENSOR_CONFIG, SensorReading } from '@/types/sensor';
import mqtt from 'mqtt'; 

interface IncomingReading {
    id: string | null;
    topic: string;
    sensorId: string;
    type: string;
    value: number;
    unit: string;
    timestamp: string;
    seq: number;
}

interface SensorStats {
    currentValue: number | null;
    averageValue: number | null;
    unit: string;
}

type RecentReadingsMap = Record<SensorType, SensorReading[]>;

const mapIncomingToSensorReading = (data: IncomingReading): SensorReading | null => {
    if (!data.id || !data.timestamp) {
        return null;
    }
    
    const sensorType = data.type as SensorType;
    const unit = SENSOR_CONFIG[sensorType]?.unit || data.unit;
    const timestamp = new Date(data.timestamp);
    
    if (isNaN(timestamp.getTime())) {
        return null;
    }
    
    return {
        id: data.id,
        sensorType: sensorType,
        sensorInstance: data.sensorId || '',
        value: data.value,
        unit: unit,
        timestamp: timestamp,
    };
};

const Dashboard = () => {
    const [recentReadings, setRecentReadings] = useState<RecentReadingsMap>({} as RecentReadingsMap);
    const [status, setStatus] = useState<'LOADING' | 'CONNECTED' | 'ERROR'>('LOADING');

useEffect(() => {
    const saved = localStorage.getItem('recentReadings');
    if (!saved) return;

    try {
        const parsed = JSON.parse(saved) as Record<string, SensorReading[]>;
        const withDates: RecentReadingsMap = Object.fromEntries(
            Object.entries(parsed).map(([type, arr]) => [
                type as SensorType,
                arr.map(r => ({
                    ...r,
                    timestamp: new Date(r.timestamp), 
                })),
            ])
        ) as RecentReadingsMap;

        setRecentReadings(withDates);
    } catch (e) {
        console.error('Błąd odczytu recentReadings z localStorage:', e);
    }
}, []);

    useEffect(() => {
        const MQTT_BROKER_URL = 'ws://localhost:9001'; 
        const TOPIC = 'sensors/client/#';
        const client = mqtt.connect(MQTT_BROKER_URL);

        client.on('connect', () => {
            setStatus('CONNECTED');
            client.subscribe(TOPIC, (err) => {
                if (err) console.error(`Błąd subskrypcji na topic ${TOPIC}:`, err);
                else console.log(`Subskrypcja na topic ${TOPIC} udana.`);
            });
        });

        client.on('message', (topic, message) => {
            if (!topic.startsWith('sensors/client')) return;
            try {
                const rawData: IncomingReading = JSON.parse(message.toString());
                const newReading = mapIncomingToSensorReading(rawData);
                if (!newReading) {
                    console.warn('Odrzucono niepoprawne dane MQTT:', rawData);
                    return;
                }
             setRecentReadings(prevReadings => {
  const type = newReading.sensorType;
  const existingReadings = prevReadings[type] || [];

  const alreadyExists = existingReadings.some(r => r.id === newReading.id);
  if (alreadyExists) {
    return prevReadings;
  }

  const updatedReadings = [newReading, ...existingReadings]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 100);

  const next = {
    ...prevReadings,
    [type]: updatedReadings,
  };

  try {
    localStorage.setItem('recentReadings', JSON.stringify(next));
  } catch (e) {
    console.error('Błąd zapisu recentReadings do localStorage:', e);
  }

  return next;
});


            } catch (e) {
                console.error('Błąd parsowania payloadu MQTT:', e, message.toString());
            }
        });

        client.on('error', () => { setStatus('ERROR'); });
        client.on('close', () => { setStatus('ERROR'); });
        
        return () => {
            if (client.connected) {
                client.end();
            }
        };
    }, []);

    const sensorTypes: SensorType[] = ['cpu_temp', 'cpu_usage', 'gpu_temp', 'gpu_usage'];
    
    const stats: Record<SensorType, SensorStats> = useMemo(() => {
        const result: Record<SensorType, SensorStats> = {} as Record<SensorType, SensorStats>;
        sensorTypes.forEach(type => {
            const readings = recentReadings[type] || [];
            const current = readings.length > 0 ? readings[0].value : null;
            const average = readings.length > 0 
                ? readings.reduce((sum, r) => sum + r.value, 0) / readings.length 
                : null;
            const unit = SENSOR_CONFIG[type].unit;
            result[type] = { currentValue: current, averageValue: average, unit: unit };
        });
        return result;
    }, [recentReadings]);

    if (status === 'LOADING') {
        return <div className="text-center py-12 text-xl text-primary">Łączenie z brokerem MQTT...</div>;
    }

    if (status === 'ERROR') {
        return (
            <div className="text-center py-12">
                <h1 className="text-4xl font-bold text-destructive mb-4">Błąd połączenia MQTT</h1>
                <p className="text-lg text-muted-foreground">Nie udało się połączyć z brokerem, sprawdź konsolę, aby uzyskać szczegóły.</p>
            </div>
        );
    }
    
    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-4xl font-bold mb-2">
                    Monitoring Podzespołów Komputera
                </h1>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {sensorTypes.map((type) => {
                    const data = stats[type];
                    return (
                        <SensorCard
                            key={type}
                            sensorType={type as SensorType}
                            currentValue={data.currentValue}
                            averageValue={data.averageValue}
                            unit={data.unit}
                        />
                    );
                })}
            </div>
        </div>
    );
};

export default Dashboard;

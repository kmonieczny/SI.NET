export type SensorType = 'cpu_temp' | 'cpu_usage' | 'gpu_temp' | 'gpu_usage'; // <-- Zmieniono 'ram_usage' na 'gpu_usage' (choć w logice nie było to używane)

export interface SensorReading {
  id: string;
  sensorType: SensorType;
  sensorInstance: string;
  value: number;
  unit: string;
  timestamp: Date;
}

export interface SensorStats {
  current: number;
  average: number;
  unit: string;
}

export const SENSOR_CONFIG: Record<SensorType, { name: string; unit: string; color: string; icon: string }> = {
  cpu_temp: {
    name: 'Temperatura CPU',
    unit: '°C',
    color: 'text-warning',
    icon: 'thermometer',
  },
  cpu_usage: {
    name: 'Użycie CPU',
    unit: '%',
    color: 'text-primary',
    icon: 'cpu',
  },
  gpu_temp: {
    name: 'Temperatura GPU',
    unit: '°C',
    color: 'text-destructive',
    icon: 'thermometer',
  },
  gpu_usage: { 
    name: 'Zużycie GPU',
    unit: '%',
    color: 'text-success',
    icon: 'gauge', 
  },
};
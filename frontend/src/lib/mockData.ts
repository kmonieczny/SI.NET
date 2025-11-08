import { SensorReading, SensorType } from '@/types/sensor';

// Generate mock sensor data
export const generateMockData = (count: number = 100): SensorReading[] => {
  const data: SensorReading[] = [];
  const sensorTypes: SensorType[] = ['cpu_temp', 'cpu_usage', 'gpu_temp', 'ram_usage'];
  const instances = [1, 2, 3, 4];
  
  const now = new Date();
  
  for (let i = 0; i < count; i++) {
    sensorTypes.forEach(type => {
      instances.forEach(instance => {
        const timestamp = new Date(now.getTime() - (count - i) * 60000); // 1 minute intervals
        
        let value: number;
        let unit: string;
        
        switch (type) {
          case 'cpu_temp':
            value = 40 + Math.random() * 40; // 40-80°C
            unit = '°C';
            break;
          case 'cpu_usage':
            value = 20 + Math.random() * 60; // 20-80%
            unit = '%';
            break;
          case 'gpu_temp':
            value = 45 + Math.random() * 40; // 45-85°C
            unit = '°C';
            break;
          case 'ram_usage':
            value = 4 + Math.random() * 12; // 4-16 GB
            unit = 'GB';
            break;
          default:
            value = 0;
            unit = '';
        }
        
        data.push({
          id: `${type}-${instance}-${i}`,
          sensorType: type,
          sensorInstance: `${type.toUpperCase()}_${instance}`,
          value: parseFloat(value.toFixed(2)),
          unit,
          timestamp,
        });
      });
    });
  }
  
  return data.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
};

export const mockSensorData = generateMockData(100);

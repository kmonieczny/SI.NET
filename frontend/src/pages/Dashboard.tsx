import { useEffect, useState } from 'react';
import SensorCard from '@/components/SensorCard';
import { SensorType, SENSOR_CONFIG } from '@/types/sensor';
import { mockSensorData } from '@/lib/mockData';

interface SensorStats {
  current: number;
  average: number;
  unit: string;
}

const Dashboard = () => {
  const [stats, setStats] = useState<Record<SensorType, SensorStats>>({} as Record<SensorType, SensorStats>);
  
  useEffect(() => {
    // Calculate stats for each sensor type
    const calculateStats = () => {
      const sensorTypes: SensorType[] = ['cpu_temp', 'cpu_usage', 'gpu_temp', 'ram_usage'];
      const newStats = {} as Record<SensorType, SensorStats>;
      
      sensorTypes.forEach(type => {
        const readings = mockSensorData
          .filter(r => r.sensorType === type)
          .slice(0, 100);
        
        const current = readings[0]?.value || 0;
        const average = readings.reduce((sum, r) => sum + r.value, 0) / readings.length || 0;
        const unit = SENSOR_CONFIG[type].unit;
        
        newStats[type] = { current, average, unit };
      });
      
      setStats(newStats);
    };
    
    calculateStats();
    
    // Simulate real-time updates every 2 seconds
    const interval = setInterval(calculateStats, 2000);
    return () => clearInterval(interval);
  }, []);
  
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-bold mb-2">
          Monitoring Podzespołów Komputera
        </h1>
        <p className="text-muted-foreground">
          Real-time monitoring systemu z 16 czujnikami pomiarowymi
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Object.entries(stats).map(([type, data]) => (
          <SensorCard
            key={type}
            sensorType={type as SensorType}
            currentValue={data.current}
            averageValue={data.average}
            unit={data.unit}
          />
        ))}
      </div>
      
      <div className="bg-card/50 border border-border rounded-lg p-6 backdrop-blur-sm">
        <h2 className="text-xl font-semibold mb-3">Informacje o systemie</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Liczba aktywnych czujników:</p>
            <p className="text-lg font-semibold">16</p>
          </div>
          <div>
            <p className="text-muted-foreground">Typy czujników:</p>
            <p className="text-lg font-semibold">4</p>
          </div>
          <div>
            <p className="text-muted-foreground">Ostatnia aktualizacja:</p>
            <p className="text-lg font-semibold">{new Date().toLocaleTimeString('pl-PL')}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Status systemu:</p>
            <p className="text-lg font-semibold text-success">Online</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

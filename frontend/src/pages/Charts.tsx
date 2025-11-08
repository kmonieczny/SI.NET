import { useState, useMemo } from 'react';
import { mockSensorData } from '@/lib/mockData';
import { SensorType, SENSOR_CONFIG } from '@/types/sensor';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format as formatDate } from 'date-fns';

const Charts = () => {
  const [selectedType, setSelectedType] = useState<SensorType>('cpu_temp');
  
  const chartData = useMemo(() => {
    const filtered = mockSensorData
      .filter(r => r.sensorType === selectedType)
      .slice(0, 50)
      .reverse();
    
    // Group by timestamp and instance
    const grouped = filtered.reduce((acc, reading) => {
      const timeKey = formatDate(reading.timestamp, 'HH:mm');
      if (!acc[timeKey]) {
        acc[timeKey] = { time: timeKey };
      }
      acc[timeKey][reading.sensorInstance] = reading.value;
      return acc;
    }, {} as Record<string, any>);
    
    return Object.values(grouped);
  }, [selectedType]);
  
  const instances = useMemo(() => {
    const uniqueInstances = new Set(
      mockSensorData
        .filter(r => r.sensorType === selectedType)
        .map(r => r.sensorInstance)
    );
    return Array.from(uniqueInstances).sort();
  }, [selectedType]);
  
  const colors = ['#06b6d4', '#10b981', '#f59e0b', '#ef4444'];
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold mb-2">Wizualizacje</h1>
        <p className="text-muted-foreground">
          Wykresy przedstawiające dane z czujników
        </p>
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Wykres liniowy - Historia pomiarów</CardTitle>
            <div className="w-64">
              <Select value={selectedType} onValueChange={(v) => setSelectedType(v as SensorType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SENSOR_CONFIG).map(([key, config]) => (
                    <SelectItem key={key} value={key}>
                      {config.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis 
                dataKey="time" 
                stroke="#888"
                style={{ fontSize: '12px' }}
              />
              <YAxis 
                stroke="#888"
                style={{ fontSize: '12px' }}
                label={{ 
                  value: SENSOR_CONFIG[selectedType].unit, 
                  angle: -90, 
                  position: 'insideLeft',
                  style: { fill: '#888' }
                }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1a1a2e', 
                  border: '1px solid #333',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              {instances.map((instance, idx) => (
                <Line
                  key={instance}
                  type="monotone"
                  dataKey={instance}
                  stroke={colors[idx % colors.length]}
                  strokeWidth={2}
                  dot={false}
                  name={instance}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {Object.entries(SENSOR_CONFIG).map(([type, config]) => {
          const typeData = mockSensorData
            .filter(r => r.sensorType === type)
            .slice(0, 20);
          
          const avg = typeData.reduce((sum, r) => sum + r.value, 0) / typeData.length;
          const min = Math.min(...typeData.map(r => r.value));
          const max = Math.max(...typeData.map(r => r.value));
          
          return (
            <Card key={type}>
              <CardHeader>
                <CardTitle className="text-lg">{config.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Średnia:</span>
                    <span className="text-lg font-semibold text-primary">
                      {avg.toFixed(2)} {config.unit}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Min:</span>
                    <span className="text-lg font-semibold text-success">
                      {min.toFixed(2)} {config.unit}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Max:</span>
                    <span className="text-lg font-semibold text-warning">
                      {max.toFixed(2)} {config.unit}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default Charts;

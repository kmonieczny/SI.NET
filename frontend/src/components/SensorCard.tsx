import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Cpu, Thermometer, MemoryStick, Gauge } from 'lucide-react';
import { SensorType, SENSOR_CONFIG } from '@/types/sensor';
import { cn } from '@/lib/utils';

interface SensorCardProps {
  sensorType: SensorType;
  currentValue: number | null; // ZMIANA: może być null
  averageValue: number | null; // ZMIANA: może być null
  unit: string;
}

const iconMap = {
  thermometer: Thermometer,
  cpu: Cpu,
  memory: MemoryStick,
  gauge: Gauge,
};

const SensorCard = ({ sensorType, currentValue, averageValue, unit }: SensorCardProps) => {
  const config = SENSOR_CONFIG[sensorType];
  const Icon = iconMap[config.icon as keyof typeof iconMap] || Gauge;
  
  return (
    <Card className="relative overflow-hidden group hover:shadow-glow transition-all duration-300">
      <div className="absolute inset-0 bg-gradient-glow opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <CardHeader className="relative">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Icon className={cn('w-5 h-5', config.color)} />
          {config.name}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="relative">
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Aktualna wartość</p>
            {/* ZMIANA: Sprawdzanie czy currentValue jest null */}
            {currentValue !== null ? (
              <p className="text-3xl font-bold">
                {currentValue.toFixed(2)}
                <span className="text-lg ml-1 text-muted-foreground">{unit}</span>
              </p>
            ) : (
              <p className="text-xl font-semibold text-muted-foreground italic">
                Czekam na dane...
              </p>
            )}
          </div>
          
          <div className="pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground mb-1">Średnia (100 odczytów)</p>
            {/* ZMIANA: Sprawdzanie czy averageValue jest null */}
            {averageValue !== null ? (
              <p className="text-xl font-semibold text-primary">
                {averageValue.toFixed(2)}
                <span className="text-sm ml-1 text-muted-foreground">{unit}</span>
              </p>
            ) : (
              <p className="text-base font-semibold text-muted-foreground italic">
                Brak danych
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SensorCard;
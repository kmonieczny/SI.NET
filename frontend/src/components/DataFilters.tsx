import { useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SensorType, SENSOR_CONFIG, SensorReading } from '@/types/sensor';

interface DataFiltersProps {
  data: SensorReading[];
  filterType: 'all' | SensorType;
  setFilterType: (type: 'all' | SensorType) => void;
  filterInstance: string;
  setFilterInstance: (instance: string) => void;
  dateFrom: string;
  setDateFrom: (date: string) => void;
  dateTo: string;
  setDateTo: (date: string) => void;
}

export const DataFilters = ({
  data,
  filterType,
  setFilterType,
  filterInstance,
  setFilterInstance,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
}: DataFiltersProps) => {
  const availableInstances = useMemo(() => {
    const source =
      filterType === 'all'
        ? data
        : data.filter((r) => r.sensorType === filterType);

    const instances = new Set(source.map((r) => r.sensorInstance));
    return Array.from(instances).sort();
  }, [data, filterType]);

  return (
    <div className="bg-card border border-border rounded-lg p-6 space-y-4">
      <h2 className="text-xl font-semibold mb-4">Filtry</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="text-sm font-medium mb-2 block">Typ sensora</label>
          <Select
            value={filterType}
            onValueChange={(value) => setFilterType(value as 'all' | SensorType)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Wszystkie</SelectItem>
              {Object.entries(SENSOR_CONFIG).map(([key, config]) => (
                <SelectItem key={key} value={key}>
                  {config.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Instancja</label>
          <Select
            value={filterInstance}
            onValueChange={(value) => setFilterInstance(value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Wszystkie</SelectItem>
              {availableInstances.map((instance) => (
                <SelectItem key={instance} value={instance}>
                  {instance}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Data od</label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Data do</label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>
    </div>
  );
};
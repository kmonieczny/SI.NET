import { useMemo, useEffect } from 'react';
import { useDataFilters } from '@/hooks/use-dataFilters';
import { DataFilters } from '@/components/DataFilters';
import { SensorType, SENSOR_CONFIG } from '@/types/sensor';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format as formatDate } from 'date-fns';
import { useState } from 'react';

const Charts = () => {
  const {
    data,
    isLoading,
    isError,
    filterType,
    setFilterType,
    filterInstance,
    setFilterInstance,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
  } = useDataFilters();

  const [dataWindowStart, setDataWindowStart] = useState(0);
  const windowSize = 100;

  // Reset instancji gdy zmienia się typ
  useEffect(() => {
    if (filterType !== 'all') {
      const availableInstances = new Set(
        data.filter(r => r.sensorType === filterType).map(r => r.sensorInstance)
      );
      if (filterInstance !== 'all' && !availableInstances.has(filterInstance)) {
        setFilterInstance('all');
      }
    }
  }, [filterType, data, filterInstance, setFilterInstance]);

  useEffect(() => {
    if (dataWindowStart + windowSize >= data.length - 1) {
      setDataWindowStart(Math.max(0, data.length - windowSize));
    }
  }, [data]);

  const chartData = useMemo(() => {
    const filtered = data.slice(dataWindowStart, dataWindowStart + windowSize);

    const grouped = filtered.reduce((acc, reading) => {
      const timeKey = formatDate(reading.timestamp, 'HH:mm:ss');
      if (!acc[timeKey]) acc[timeKey] = { time: timeKey };
      acc[timeKey][reading.sensorInstance] = reading.value;
      return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped);
  }, [data, dataWindowStart]);

  
  const instances = useMemo(() => {
    const uniqueInstances = new Set(data.map(r => r.sensorInstance));
    return Array.from(uniqueInstances).sort();
  }, [data]);

  const statistics = useMemo(() => {
    const stats: Record<string, { avg: number; min: number; max: number; count: number }> = {};
    
    const typesToShow = filterType === 'all' 
      ? Object.keys(SENSOR_CONFIG) 
      : [filterType];
    
    typesToShow.forEach((type) => {
      const typeData = data.filter(r => r.sensorType === type);
      if (typeData.length > 0) {
        const values = typeData.map(r => r.value);
        stats[type] = {
          avg: values.reduce((sum, v) => sum + v, 0) / values.length,
          min: Math.min(...values),
          max: Math.max(...values),
          count: typeData.length,
        };
      }
    });
    
    return stats;
  }, [data, filterType]);
  
  const colors = ['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-xl text-primary">Ładowanie danych do wykresów...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-12">
        <h1 className="text-4xl font-bold text-destructive mb-4">Błąd ładowania danych</h1>
        <p className="text-lg text-muted-foreground">
          Nie udało się pobrać danych z serwera API. Sprawdź, czy serwer jest uruchomiony i dostępny.
        </p>
      </div>
    );
  }
  
  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-4xl font-bold mb-2">Wizualizacje</h1>
        <p className="text-muted-foreground">
          Wykresy przedstawiające dane z czujników
        </p>
      </div>

      {/* Filtry */}
      <DataFilters
        data={data}
        filterType={filterType}
        setFilterType={setFilterType}
        filterInstance={filterInstance}
        setFilterInstance={setFilterInstance}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
      />
      
      {data.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-lg text-muted-foreground">
              Brak danych do wyświetlenia dla wybranych filtrów.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Spróbuj wybrać inne filtry aby zobaczyć dane.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Wykres liniowy */}
          <Card>
            <CardHeader>
              <CardTitle>
                Wykres liniowy - Historia pomiarów (rekordy {dataWindowStart + 1} - {Math.min(dataWindowStart + windowSize, data.length)})
                {filterType !== 'all' && ` - ${SENSOR_CONFIG[filterType].name}`}
              </CardTitle>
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
                      value: filterType !== 'all' ? SENSOR_CONFIG[filterType].unit : '', 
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
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
              {data.length > windowSize && (
                <div className="mt-4 flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Starsze ←</span>
                  <input
                    type="range"
                    min={0}
                    max={data.length - windowSize}
                    value={data.length - windowSize - dataWindowStart}
                    onChange={(e) => setDataWindowStart(data.length - windowSize - Number(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-sm text-muted-foreground">→ Nowsze</span>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Karty statystyk */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Object.entries(statistics).map(([type, stats]) => {
              const config = SENSOR_CONFIG[type as SensorType];
              
              return (
                <Card key={type}>
                  <CardHeader>
                    <CardTitle className="text-lg">{config.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Pomiarów:</span>
                        <span className="text-lg font-semibold">
                          {stats.count}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Średnia:</span>
                        <span className="text-lg font-semibold text-primary">
                          {stats.avg.toFixed(2)} {config.unit}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Min:</span>
                        <span className="text-lg font-semibold text-green-500">
                          {stats.min.toFixed(2)} {config.unit}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Max:</span>
                        <span className="text-lg font-semibold text-orange-500">
                          {stats.max.toFixed(2)} {config.unit}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default Charts;
import { useState, useEffect } from 'react';
import { SensorReading, SensorType } from '@/types/sensor';

interface ApiSensorReading {
  id: string | null;
  topic: string;
  sensorId: string;
  type: string;
  value: number;
  unit: string;
  timestamp: string;
  seq: number;
}

type SortField = 'timestamp' | 'value';
type SortOrder = 'asc' | 'desc';

export const useDataFilters = () => {
  const [data, setData] = useState<SensorReading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const [filterType, setFilterType] = useState<'all' | SensorType>('all');
  const [filterInstance, setFilterInstance] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  useEffect(() => {
    const API_BASE_URL = import.meta.env.VITE_API_URL || '';
    
    const fetchData = async () => {
      setIsLoading(true);
      setIsError(false);
      try {
        const params = new URLSearchParams();
        if (filterType !== 'all') {
          params.append('type', filterType);
        }
        if (filterInstance !== 'all') {
          params.append('sensorId', filterInstance);
        }
        if (dateFrom) {
          params.append('dateFrom', dateFrom);
        }
        if (dateTo) {
          params.append('dateTo', dateTo);
        }
        if (sortField) {
          params.append('sortField', sortField);
        }
        if (sortOrder) {
          params.append('sortOrder', sortOrder);
        }

        const API_URL = `${API_BASE_URL}/api/SensorData/filtered?${params.toString()}`;
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const rawData: ApiSensorReading[] = await response.json();

        const formattedData: SensorReading[] = rawData
          .filter((raw) => raw.id && raw.timestamp)
          .map((raw) => ({
            id: raw.id || '',
            sensorType: raw.type as SensorType,
            sensorInstance: raw.sensorId || '',
            value: raw.value,
            unit: raw.unit || '',
            timestamp: new Date(raw.timestamp),
          }))
          .filter((reading) => !isNaN(reading.timestamp.getTime()));

        setData(formattedData);
      } catch (error) {
        console.error('Błąd podczas pobierania danych:', error);
        setIsError(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [filterType, filterInstance, dateFrom, dateTo, sortField, sortOrder]);

  return {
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
    sortField,
    setSortField,
    sortOrder,
    setSortOrder,
  };
};
import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, ArrowUpDown } from 'lucide-react';
import { SensorReading, SensorType, SENSOR_CONFIG } from '@/types/sensor';

type SortField = 'timestamp' | 'value';
type SortOrder = 'asc' | 'desc';

interface RawApiReading {
  id: string;
  topic: string;
  payload: string;
  receivedAt: string;
  processed: boolean;
  processedAt: string | null;
}

interface PayloadData {
  sensorId: string;
  type: SensorType;
  value: number;
  unit: string;
  timestamp: string;
  seq: number;
}

const DataTable = () => {
  const [data, setData] = useState<SensorReading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  // typ i instancja z opcją "all"
  const [filterType, setFilterType] = useState<'all' | SensorType>('all');
  const [filterInstance, setFilterInstance] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Ładowanie danych
  useEffect(() => {
    const API_BASE_URL = import.meta.env.VITE_API_URL || '';
    const API_URL = `${API_BASE_URL}/api/SensorData`;

    const fetchData = async () => {
      setIsLoading(true);
      setIsError(false);
      try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const rawData: RawApiReading[] = await response.json();

        const formattedData: SensorReading[] = rawData
          .map((raw) => {
            try {
              const payload: PayloadData = JSON.parse(raw.payload);
              return {
                id: raw.id,
                sensorType: payload.type,
                sensorInstance: payload.sensorId,
                value: payload.value,
                unit: payload.unit,
                timestamp: new Date(raw.receivedAt),
              } as SensorReading;
            } catch (e) {
              console.error('Błąd parsowania payloadu dla rekordu:', raw, e);
              return null;
            }
          })
          .filter((r): r is SensorReading => r !== null);

        setData(formattedData);
      } catch (error) {
        console.error('Błąd podczas pobierania danych:', error);
        setIsError(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // reset strony przy zmianie filtrów / sortowania / pageSize
  useEffect(() => {
    setPage(1);
  }, [filterType, filterInstance, dateFrom, dateTo, sortField, sortOrder, pageSize]);

  // 🔹 LISTA DOSTĘPNYCH INSTANCJI DLA WYBRANEGO TYPU
  const availableInstances = useMemo(() => {
    const source =
      filterType === 'all'
        ? data
        : data.filter((r) => r.sensorType === filterType);

    const instances = new Set(source.map((r) => r.sensorInstance));
    return Array.from(instances).sort();
  }, [data, filterType]);

  // jeśli zmiana typu powoduje, że wybrana instancja jest niepoprawna → reset do "all"
  useEffect(() => {
    if (filterInstance !== 'all' && !availableInstances.includes(filterInstance)) {
      setFilterInstance('all');
    }
  }, [availableInstances, filterInstance]);

  // Filtrowanie + sortowanie
  const filteredData = useMemo(() => {
    let result = [...data];

    if (filterType !== 'all') {
      result = result.filter((r) => r.sensorType === filterType);
    }
    if (filterInstance !== 'all') {
      result = result.filter((r) => r.sensorInstance === filterInstance);
    }

    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      result = result.filter((r) => r.timestamp >= fromDate);
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);
      result = result.filter((r) => r.timestamp <= toDate);
    }

    result.sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      if (sortField === 'timestamp') {
        aVal = a.timestamp.getTime();
        bVal = b.timestamp.getTime();
      }

      return sortOrder === 'asc'
        ? aVal > bVal
          ? 1
          : -1
        : aVal < bVal
        ? 1
        : -1;
    });

    return result;
  }, [data, filterType, filterInstance, dateFrom, dateTo, sortField, sortOrder]);

  const totalRecords = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return filteredData.slice(start, end);
  }, [filteredData, page, pageSize]);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const exportData = (format: 'csv' | 'json') => {
    if (format === 'csv') {
      const headers = ['ID', 'Typ sensora', 'Instancja', 'Wartość', 'Jednostka', 'Data i czas'];
      const rows = filteredData.map((r) => [
        r.id,
        SENSOR_CONFIG[r.sensorType]?.name ?? r.sensorType,
        r.sensorInstance,
        r.value,
        r.unit,
        formatDate(r.timestamp),
      ]);
      const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sensor-data-${Date.now()}.csv`;
      a.click();
    } else {
      const jsonString = JSON.stringify(filteredData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sensor-data-${Date.now()}.json`;
      a.click();
    }
  };

  if (isLoading)
    return (
      <div className="text-center py-12">
        <p className="text-xl text-primary">Ładowanie danych historycznych...</p>
      </div>
    );

  if (isError)
    return (
      <div className="text-center py-12">
        <h1 className="text-4xl font-bold text-destructive mb-4">Błąd ładowania danych</h1>
        <p className="text-lg text-muted-foreground">
          Nie udało się pobrać danych z serwera API. Sprawdź, czy serwer jest uruchomiony i dostępny.
        </p>
      </div>
    );

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-4xl font-bold mb-2">Dane Pomiarowe</h1>
        <p className="text-muted-foreground">Przeglądaj, filtruj i eksportuj dane z czujników</p>
      </div>

      {/* Filtry */}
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

        <div className="flex gap-2 pt-4">
          <Button onClick={() => exportData('csv')} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Eksportuj CSV
          </Button>
          <Button onClick={() => exportData('json')} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Eksportuj JSON
          </Button>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border space-y-2">
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground">
              Wyświetlono {paginatedData.length} z {filteredData.length} przefiltrowanych rekordów (łącznie {data.length}) — strona {page} z {totalPages}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Na stronę:</span>
              <Select
                value={pageSize.toString()}
                onValueChange={(value) => setPageSize(Number(value))}
              >
                <SelectTrigger className="w-[80px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Poprzednia
              </Button>
              <span className="text-sm">
                Strona {page} z {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Następna
              </Button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="after:content-none">
                  Typ sensora
                </TableHead>
                <TableHead>Instancja</TableHead>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort('value')}
                >
                  <div className="flex items-center gap-2">
                    Wartość
                    <ArrowUpDown className="w-4 h-4" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => handleSort('timestamp')}
                >
                  <div className="flex items-center gap-2">
                    Data i czas
                    <ArrowUpDown className="w-4 h-4" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((reading) => (
                <TableRow key={reading.id}>
                  <TableCell className="font-medium">
                    {SENSOR_CONFIG[reading.sensorType]?.name ?? reading.sensorType}
                  </TableCell>
                  <TableCell>{reading.sensorInstance}</TableCell>
                  <TableCell>
                    {reading.value.toFixed(2)} {reading.unit}
                  </TableCell>
                  <TableCell>{formatDate(reading.timestamp)}</TableCell>
                </TableRow>
              ))}
              {paginatedData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    Brak danych do wyświetlenia dla wybranych filtrów.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};

export default DataTable;

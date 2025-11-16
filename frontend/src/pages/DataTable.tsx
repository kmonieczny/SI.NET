import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Download, ArrowUpDown } from 'lucide-react';
import { SENSOR_CONFIG } from '@/types/sensor';
import { useDataFilters } from '@/hooks/use-dataFilters';
import { DataFilters } from '@/components/DataFilters';

type SortField = 'timestamp' | 'value';

const DataTable = () => {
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
    sortField,
    setSortField,
    sortOrder,
    setSortOrder,
  } = useDataFilters();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Reset strony przy zmianie filtrów / sortowania / pageSize
  useEffect(() => {
    setPage(1);
  }, [filterType, filterInstance, dateFrom, dateTo, sortField, sortOrder, pageSize]);

  const totalRecords = data.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return data.slice(start, end);
  }, [data, page, pageSize]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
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
      const rows = data.map((r) => [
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
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sensor-data-${Date.now()}.json`;
      a.click();
    }
  };

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-xl text-primary">Ładowanie danych historycznych...</p>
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
        <h1 className="text-4xl font-bold mb-2">Dane Pomiarowe</h1>
        <p className="text-muted-foreground">Przeglądaj, filtruj i eksportuj dane z czujników</p>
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

      {/* Przyciski eksportu */}
      <div className="flex gap-2">
        <Button onClick={() => exportData('csv')} variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Eksportuj CSV
        </Button>
        <Button onClick={() => exportData('json')} variant="outline">
          <Download className="w-4 h-4 mr-2" />
          Eksportuj JSON
        </Button>
      </div>

      {/* Tabela */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border space-y-2">
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground">
              Wyświetlono {paginatedData.length} z {data.length} przefiltrowanych rekordów — strona {page} z {totalPages}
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
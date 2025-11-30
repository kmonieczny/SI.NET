import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Wallet as WalletIcon, Search, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface SensorBalance {
  sensorAddress: string;
  balance: number;
}

const Wallet = () => {
  const [sensorAddress, setSensorAddress] = useState('');
  const [balances, setBalances] = useState<SensorBalance[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [sensorList, setSensorList] = useState<string[]>([]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/sensors`)
      .then(r => r.json())
      .then(setSensorList)
      .catch(console.error);
  }, []);

  const API_BASE_URL = import.meta.env.VITE_API_URL || '';

  const fetchBalance = async (address: string) => {
    if (!address.trim()) {
      setError('Wprowadź adres czujnika');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/SensorData/${address}/balance`);

      if (!response.ok) {
        throw new Error(`Błąd HTTP: ${response.status}`);
      }

      const data: SensorBalance = await response.json();

      const existingIndex = balances.findIndex(b => b.sensorAddress === data.sensorAddress);

      if (existingIndex >= 0) {
        const newBalances = [...balances];
        newBalances[existingIndex] = data;
        setBalances(newBalances);
      } else {
        setBalances([...balances, data]);
      }

      setSensorAddress('');
    } catch (err) {
      console.error('Błąd podczas pobierania salda:', err);
      setError('Nie udało się pobrać salda. Sprawdź adres czujnika i połączenie z API.');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshBalance = async (address: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/SensorData/${address}/balance`);

      if (!response.ok) {
        throw new Error(`Błąd HTTP: ${response.status}`);
      }

      const data: SensorBalance = await response.json();

      const newBalances = balances.map(b =>
        b.sensorAddress === address ? data : b
      );
      setBalances(newBalances);
    } catch (err) {
      console.error('Błąd podczas odświeżania salda:', err);
      setError('Nie udało się odświeżyć salda.');
    } finally {
      setIsLoading(false);
    }
  };

  const removeBalance = (address: string) => {
    setBalances(balances.filter(b => b.sensorAddress !== address));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      fetchBalance(sensorAddress);
    }
  };

  const totalBalance = balances.reduce((sum, b) => sum + b.balance, 0);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-4xl font-bold mb-2">Portfel Czujników</h1>
        <p className="text-muted-foreground">
          Sprawdź salda tokenów dla poszczególnych czujników
        </p>
      </div>

      {/* Formularz wyszukiwania */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="w-5 h-5" />
            Sprawdź saldo czujnika
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <select
              value={sensorAddress}
              onChange={(e) => setSensorAddress(e.target.value)}
              disabled={isLoading}
              className="flex-1 border rounded p-2 bg-background"
            >
              <option value="">Wybierz czujnik...</option>

              {sensorList.map((addr) => (
                <option key={addr} value={addr}>
                  {addr}
                </option>
              ))}
            </select>
            <Button
              onClick={() => fetchBalance(sensorAddress)}
              disabled={isLoading || !sensorAddress.trim()}
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Ładowanie...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Sprawdź
                </>
              )}
            </Button>
          </div>

          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Podsumowanie */}
      {balances.length > 0 && (
        <Card className="bg-primary/10 border-primary/20">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/20 rounded-full">
                  <WalletIcon className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Łączne saldo</p>
                  <p className="text-3xl font-bold text-primary">
                    {totalBalance.toFixed(2)} Tokenów
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Liczba czujników</p>
                <p className="text-2xl font-semibold">{balances.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista sald */}
      {balances.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {balances.map((balance) => (
            <Card key={balance.sensorAddress} className="relative">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg mb-2">Czujnik</CardTitle>
                    <p className="text-xs text-muted-foreground font-mono break-all">
                      {balance.sensorAddress}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeBalance(balance.sensorAddress)}
                    className="text-destructive hover:text-destructive"
                  >
                    ✕
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Saldo:</span>
                    <span className="text-2xl font-bold text-primary">
                      {balance.balance.toFixed(2)}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => refreshBalance(balance.sensorAddress)}
                    disabled={isLoading}
                    className="w-full"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Odśwież
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <WalletIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-lg text-muted-foreground mb-2">
              Brak dodanych czujników
            </p>
            <p className="text-sm text-muted-foreground">
              Wprowadź adres czujnika powyżej, aby sprawdzić jego saldo
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Wallet;
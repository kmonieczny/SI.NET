import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Wallet, Search, RefreshCw, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface SensorBalance {
  sensorAddress: string;
  balance: number;
}

interface SensorAddressWithBalance {
  sensorId: string;
  ethAddress: string;
  balance: number;
}

interface SensorReading {
  sensorId: string;
  sensorAddress?: string;
}

const WalletComponent = () => {
  const [selectedSensorAddress, setSelectedSensorAddress] = useState('');
  const [balances, setBalances] = useState<SensorBalance[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [sensorList, setSensorList] = useState<SensorAddressWithBalance[]>([]);
  const [isLoadingSensors, setIsLoadingSensors] = useState(true);

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '';

  useEffect(() => {
    const initializeSensors = async () => {
      setIsLoadingSensors(true);
      try {

        let addressesResponse = await fetch(`${API_BASE_URL}/api/SensorData/addresses`);
        
        if (addressesResponse.ok) {
          const addresses: SensorAddressWithBalance[] = await addressesResponse.json();

          if (addresses.length === 0) {
            console.log('Brak zapisanych adresów sensorów, próba utworzenia...');
            
            const sensorsResponse = await fetch(`${API_BASE_URL}/api/SensorData`);
            if (sensorsResponse.ok) {
              const readings: SensorReading[] = await sensorsResponse.json();
              
              const uniqueSensors = new Map<string, string>();
              readings.forEach(reading => {
                if (reading.sensorId && reading.sensorAddress && !uniqueSensors.has(reading.sensorId)) {
                  uniqueSensors.set(reading.sensorId, reading.sensorAddress);
                }
              });
              
              // Jeśli znaleziono sensory z adresami, zapisz je
              if (uniqueSensors.size > 0) {
                const addressesToSave = Array.from(uniqueSensors.entries()).map(([sensorId, ethAddress]) => ({
                  sensorId,
                  ethAddress
                }));
                
                const saveResponse = await fetch(`${API_BASE_URL}/api/SensorData/addresses`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify(addressesToSave)
                });
                
                if (saveResponse.ok) {
                  console.log(`Zapisano ${addressesToSave.length} adresów sensorów`);
                  
                  // Ponownie pobierz zapisane adresy
                  addressesResponse = await fetch(`${API_BASE_URL}/api/SensorData/addresses`);
                  if (addressesResponse.ok) {
                    const newAddresses: SensorAddressWithBalance[] = await addressesResponse.json();
                    setSensorList(newAddresses);
                  }
                } else {
                  console.error('Nie udało się zapisać adresów sensorów');
                }
              } else {
                setError('Nie znaleziono sensorów z adresami w danych');
              }
            }
          } else {
            // Są już zapisane adresy, użyj ich
            setSensorList(addresses);
          }
        } else {
          throw new Error(`Błąd HTTP: ${addressesResponse.status}`);
        }
      } catch (err) {
        console.error('Błąd podczas inicjalizacji sensorów:', err);
        setError('Nie udało się zainicjalizować listy sensorów.');
      } finally {
        setIsLoadingSensors(false);
      }
    };

    initializeSensors();
  }, [API_BASE_URL]);

  const fetchBalance = async (address: string) => {
    if (!address.trim()) {
      setError('Wybierz sensor z listy');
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

      setSelectedSensorAddress('');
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

  const totalBalance = balances.reduce((sum, b) => sum + b.balance, 0);

  const getSensorInfo = (ethAddress: string) => {
    return sensorList.find(s => s.ethAddress === ethAddress);
  };

  const createSensorAddresses = async () => {
    setIsLoadingSensors(true);
    setError('');
    try {
      console.log('Pobieranie danych z sensorów...');
      const sensorsResponse = await fetch(`${API_BASE_URL}/api/SensorData`);
      if (!sensorsResponse.ok) {
        throw new Error(`Błąd HTTP: ${sensorsResponse.status}`);
      }

      const readings: SensorReading[] = await sensorsResponse.json();
      
      const uniqueSensors = new Map<string, string>();
      readings.forEach(reading => {
        if (reading.sensorId && reading.sensorAddress && !uniqueSensors.has(reading.sensorId)) {
          uniqueSensors.set(reading.sensorId, reading.sensorAddress);
        }
      });
      
      if (uniqueSensors.size === 0) {
        setError('Nie znaleziono sensorów z adresami w danych');
        return;
      }

      const addressesToSave = Array.from(uniqueSensors.entries()).map(([sensorId, ethAddress]) => ({
        sensorId,
        ethAddress
      }));
      
      console.log('Zapisywanie adresów sensorów...', addressesToSave);
      
      const saveResponse = await fetch(`${API_BASE_URL}/api/SensorData/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(addressesToSave)
      });
      
      if (!saveResponse.ok) {
        throw new Error(`Błąd zapisu: ${saveResponse.status}`);
      }

      console.log(`Zapisano ${addressesToSave.length} adresów sensorów`);
      
      // Odśwież listę
      const addressesResponse = await fetch(`${API_BASE_URL}/api/SensorData/addresses`);
      if (addressesResponse.ok) {
        const newAddresses: SensorAddressWithBalance[] = await addressesResponse.json();
        setSensorList(newAddresses);
        setError('');
      }
    } catch (err) {
      console.error('Błąd podczas tworzenia adresów sensorów:', err);
      setError('Nie udało się utworzyć adresów sensorów. Sprawdź konsolę.');
    } finally {
      setIsLoadingSensors(false);
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-4xl font-bold mb-2">Portfel Czujników</h1>
        <p className="text-muted-foreground">
          Sprawdź salda tokenów dla poszczególnych czujników
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="w-5 h-5" />
            Sprawdź saldo czujnika
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sensorList.length === 0 && !isLoadingSensors && (
            <div className="mb-4">
              <Alert>
                <AlertDescription>
                  Brak zapisanych adresów sensorów. Kliknij przycisk poniżej, aby zaimportować adresy z danych.
                </AlertDescription>
              </Alert>
              <Button 
                onClick={createSensorAddresses}
                disabled={isLoadingSensors}
                className="mt-3 w-full"
              >
                {isLoadingSensors ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Importowanie...
                  </>
                ) : (
                  'Importuj adresy sensorów'
                )}
              </Button>
            </div>
          )}
          
          <div className="flex gap-2">
            <select
              value={selectedSensorAddress}
              onChange={(e) => setSelectedSensorAddress(e.target.value)}
              disabled={isLoading || isLoadingSensors}
              className="flex-1 border rounded p-2 bg-background text-foreground"
            >
              <option value="">
                {isLoadingSensors ? 'Ładowanie sensorów...' : 'Wybierz czujnik...'}
              </option>

              {sensorList.map((sensor) => (
                <option key={sensor.ethAddress} value={sensor.ethAddress}>
                  {sensor.sensorId} - {sensor.ethAddress.substring(0, 10)}...{sensor.ethAddress.substring(sensor.ethAddress.length - 8)}
                </option>
              ))}
            </select>
            <Button
              onClick={() => fetchBalance(selectedSensorAddress)}
              disabled={isLoading || !selectedSensorAddress.trim() || isLoadingSensors}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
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

          {isLoadingSensors && (
            <div className="flex items-center justify-center mt-4 text-muted-foreground">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Inicjalizacja listy sensorów...
            </div>
          )}
        </CardContent>
      </Card>

      {balances.length > 0 && (
        <Card className="bg-primary/10 border-primary/20">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/20 rounded-full">
                  <Wallet className="w-6 h-6 text-primary" />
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

      {balances.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {balances.map((balance) => {
            const sensorInfo = getSensorInfo(balance.sensorAddress);
            return (
              <Card key={balance.sensorAddress} className="relative">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">
                        {sensorInfo ? sensorInfo.sensorId : 'Czujnik'}
                      </CardTitle>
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
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Wallet className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-lg text-muted-foreground mb-2">
              Brak dodanych czujników
            </p>
            <p className="text-sm text-muted-foreground">
              Wybierz czujnik z listy powyżej, aby sprawdzić jego saldo
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default WalletComponent;
import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, View, Text } from 'react-native';
import { getDatabase } from './client';

interface DatabaseContextValue {
  db: ReturnType<typeof getDatabase>;
  isReady: boolean;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function initDatabase() {
      try {
        const db = getDatabase();
        await db.initialize();
        setIsReady(true);
        console.log('[DatabaseProvider] Database initialized');
      } catch (err) {
        console.error('[DatabaseProvider] Failed to initialize database:', err);
        setError(err as Error);
      }
    }

    initDatabase();
  }, []);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <Text style={{ color: 'red', textAlign: 'center' }}>
          Failed to initialize database: {error.message}
        </Text>
      </View>
    );
  }

  return (
    <DatabaseContext.Provider value={{ db: getDatabase(), isReady }}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase() {
  const context = useContext(DatabaseContext);

  if (!context) {
    throw new Error('useDatabase must be used within DatabaseProvider');
  }

  return context;
}

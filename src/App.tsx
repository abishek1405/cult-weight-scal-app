import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootNavigator } from './navigation/RootNavigator';
import { bleService } from './services/bluetooth/BleService';
import { useBleStore } from './store/useBleStore';
import { useSettingsStore } from './store/useSettingsStore';
import { ThemeProvider } from './theme/ThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';

const App: React.FC = () => {
  const initialiseBle = useBleStore(s => s.initialise);
  const autoReconnect = useSettingsStore(s => s.settings.autoReconnect);

  useEffect(() => {
    initialiseBle();
    return () => {
      useBleStore.getState().teardown();
      bleService.destroy();
    };
  }, [initialiseBle]);

  useEffect(() => {
    bleService.setAutoReconnect(autoReconnect);
  }, [autoReconnect]);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
};

export default App;

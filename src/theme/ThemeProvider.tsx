import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme, type Theme } from './index';
import { useSettingsStore } from '../store/useSettingsStore';

const ThemeContext = createContext<Theme>(darkTheme);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const mode = useSettingsStore(s => s.settings.themeMode);
  const system = useColorScheme();

  const theme = useMemo(() => {
    const resolved = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
    return resolved === 'light' ? lightTheme : darkTheme;
  }, [mode, system]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): Theme => useContext(ThemeContext);

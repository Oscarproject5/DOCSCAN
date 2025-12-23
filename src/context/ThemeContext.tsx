import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useDocumentStore } from './store';

export interface Theme {
  dark: boolean;
  colors: {
    primary: string;
    primaryLight: string;
    background: string;
    surface: string;
    surfaceVariant: string;
    card: string;
    text: string;
    textSecondary: string;
    textTertiary: string;
    border: string;
    borderLight: string;
    error: string;
    success: string;
    warning: string;
    info: string;
    overlay: string;
    shadow: string;
  };
}

const lightTheme: Theme = {
  dark: false,
  colors: {
    primary: '#1a73e8',
    primaryLight: '#e8f0fe',
    background: '#f8f9fa',
    surface: '#ffffff',
    surfaceVariant: '#f1f3f4',
    card: '#ffffff',
    text: '#202124',
    textSecondary: '#5f6368',
    textTertiary: '#9aa0a6',
    border: '#dadce0',
    borderLight: '#e8eaed',
    error: '#d93025',
    success: '#1e8e3e',
    warning: '#f9ab00',
    info: '#1a73e8',
    overlay: 'rgba(0, 0, 0, 0.5)',
    shadow: 'rgba(0, 0, 0, 0.1)',
  },
};

const darkTheme: Theme = {
  dark: true,
  colors: {
    primary: '#8ab4f8',
    primaryLight: '#1a3a5c',
    background: '#1f1f1f',
    surface: '#2d2d2d',
    surfaceVariant: '#3c3c3c',
    card: '#2d2d2d',
    text: '#e8eaed',
    textSecondary: '#9aa0a6',
    textTertiary: '#5f6368',
    border: '#5f6368',
    borderLight: '#3c3c3c',
    error: '#f28b82',
    success: '#81c995',
    warning: '#fdd663',
    info: '#8ab4f8',
    overlay: 'rgba(0, 0, 0, 0.7)',
    shadow: 'rgba(0, 0, 0, 0.3)',
  },
};

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const { settings, updateSettings } = useDocumentStore();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (settings.theme === 'system') {
      setIsDark(systemColorScheme === 'dark');
    } else {
      setIsDark(settings.theme === 'dark');
    }
  }, [settings.theme, systemColorScheme]);

  const toggleTheme = () => {
    const newTheme = isDark ? 'light' : 'dark';
    updateSettings({ theme: newTheme });
  };

  const theme = isDark ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export { lightTheme, darkTheme };

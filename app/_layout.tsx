import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { useDocumentStore } from '../src/context/store';

// Keep splash screen visible while loading
SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { theme, isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: theme.colors.surface,
          },
          headerTintColor: theme.colors.text,
          headerTitleStyle: {
            fontWeight: '600',
          },
          contentStyle: {
            backgroundColor: theme.colors.background,
          },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="camera"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="preview"
          options={{
            title: 'Preview',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="edit"
          options={{
            title: 'Edit Document',
          }}
        />
        <Stack.Screen
          name="document/[id]"
          options={{
            title: 'Document',
          }}
        />
        <Stack.Screen
          name="share"
          options={{
            title: 'Share',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="ocr"
          options={{
            title: 'Text Recognition',
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const loadData = useDocumentStore((state) => state.loadData);
  const isLoading = useDocumentStore((state) => state.isLoading);

  useEffect(() => {
    const prepare = async () => {
      try {
        await loadData();
      } catch (e) {
        console.error('Error loading data:', e);
      } finally {
        await SplashScreen.hideAsync();
      }
    };

    prepare();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RootLayoutNav />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

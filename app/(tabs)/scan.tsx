import { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTheme } from '../../src/context/ThemeContext';

export default function ScanTab() {
  const router = useRouter();
  const { theme } = useTheme();

  useFocusEffect(
    useCallback(() => {
      // Navigate to document scanner screen when this tab is focused
      router.push('/scanner');
    }, [])
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Modal } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface LoadingProps {
  visible?: boolean;
  message?: string;
  overlay?: boolean;
}

export const Loading: React.FC<LoadingProps> = ({
  visible = true,
  message = 'Loading...',
  overlay = false,
}) => {
  const { theme } = useTheme();

  const content = (
    <View style={[styles.container, overlay && styles.overlayContainer]}>
      <View style={[styles.content, { backgroundColor: theme.colors.surface }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        {message && (
          <Text style={[styles.message, { color: theme.colors.text }]}>
            {message}
          </Text>
        )}
      </View>
    </View>
  );

  if (overlay) {
    return (
      <Modal visible={visible} transparent animationType="fade">
        {content}
      </Modal>
    );
  }

  if (!visible) return null;

  return content;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  overlayContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  content: {
    padding: 32,
    borderRadius: 20,
    alignItems: 'center',
    gap: 16,
    minWidth: 150,
  },
  message: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default Loading;

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore, createDocument, createPage } from '../src/context/store';
import { saveImageToDocuments, rotateImage, applyEnhancement } from '../src/utils/imageProcessing';
import { EnhancementMode } from '../src/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function PreviewScreen() {
  const { imageUri } = useLocalSearchParams<{ imageUri: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { addDocument, settings } = useDocumentStore();

  const [currentUri, setCurrentUri] = useState(imageUri || '');
  const [originalUri] = useState(imageUri || '');
  const [rotation, setRotation] = useState(0);
  const [enhancementMode, setEnhancementMode] = useState<EnhancementMode>(
    settings.scanSettings.defaultEnhancement
  );
  const [isProcessing, setIsProcessing] = useState(false);

  const handleRotate = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const newRotation = (rotation + 90) % 360;
      const rotatedUri = await rotateImage(currentUri, 90);
      setCurrentUri(rotatedUri);
      setRotation(newRotation);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      console.error('Rotation error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEnhance = async (mode: EnhancementMode) => {
    if (isProcessing || mode === enhancementMode) return;
    setIsProcessing(true);
    try {
      const enhancedUri = await applyEnhancement(originalUri, mode);
      setCurrentUri(enhancedUri);
      setEnhancementMode(mode);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      console.error('Enhancement error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const savedUri = await saveImageToDocuments(currentUri);
      const page = createPage(savedUri, originalUri, enhancementMode);
      page.rotation = rotation;

      const timestamp = new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const doc = createDocument(`Scan ${timestamp}`, [page]);
      addDocument(doc);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace(`/document/${doc.id}`);
    } catch (error) {
      console.error('Save error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetake = () => {
    router.back();
  };

  const enhancementOptions: { mode: EnhancementMode; label: string; icon: string }[] = [
    { mode: 'original', label: 'Original', icon: 'image-outline' },
    { mode: 'auto', label: 'Auto', icon: 'sparkles-outline' },
    { mode: 'blackAndWhite', label: 'B&W', icon: 'contrast-outline' },
    { mode: 'grayscale', label: 'Gray', icon: 'color-filter-outline' },
    { mode: 'colorBoost', label: 'Vivid', icon: 'color-palette-outline' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerButton} onPress={handleRetake}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Preview</Text>
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.colors.primary }]}
          onPress={handleSave}
          disabled={isProcessing}
        >
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      {/* Image Preview */}
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: currentUri }}
          style={styles.previewImage}
          resizeMode="contain"
        />
        {isProcessing && (
          <View style={styles.processingOverlay}>
            <Text style={styles.processingText}>Processing...</Text>
          </View>
        )}
      </View>

      {/* Enhancement Options */}
      <View style={[styles.enhancementBar, { paddingBottom: insets.bottom + 16 }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.enhancementScroll}
        >
          <TouchableOpacity style={styles.rotateButton} onPress={handleRotate}>
            <View style={styles.enhanceIconContainer}>
              <Ionicons name="refresh-outline" size={22} color="#fff" />
            </View>
            <Text style={styles.enhanceLabel}>Rotate</Text>
          </TouchableOpacity>

          {enhancementOptions.map((option) => (
            <TouchableOpacity
              key={option.mode}
              style={styles.enhanceButton}
              onPress={() => handleEnhance(option.mode)}
            >
              <View
                style={[
                  styles.enhanceIconContainer,
                  enhancementMode === option.mode && {
                    backgroundColor: theme.colors.primary,
                  },
                ]}
              >
                <Ionicons name={option.icon as any} size={22} color="#fff" />
              </View>
              <Text
                style={[
                  styles.enhanceLabel,
                  enhancementMode === option.mode && { color: theme.colors.primary },
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  saveButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  imageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: SCREEN_WIDTH,
    height: '100%',
  },
  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  enhancementBar: {
    paddingTop: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  enhancementScroll: {
    paddingHorizontal: 16,
    gap: 16,
  },
  rotateButton: {
    alignItems: 'center',
    marginRight: 8,
  },
  enhanceButton: {
    alignItems: 'center',
  },
  enhanceIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  enhanceLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
});

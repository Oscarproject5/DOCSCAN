import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
  Alert,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore } from '../src/context/store';
import { ImageAdjustments, EnhancementMode } from '../src/types';
import {
  rotateImage,
  cropImage,
  applyEnhancement,
  saveImageToDocuments,
} from '../src/utils/imageProcessing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type EditTool = 'crop' | 'rotate' | 'adjust' | 'filter';

export default function EditScreen() {
  const { documentId, pageId, imageUri } = useLocalSearchParams<{
    documentId: string;
    pageId: string;
    imageUri: string;
  }>();
  const router = useRouter();
  const { theme } = useTheme();
  const { updatePage } = useDocumentStore();

  const [currentUri, setCurrentUri] = useState(imageUri || '');
  const [originalUri] = useState(imageUri || '');
  const [activeTool, setActiveTool] = useState<EditTool | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [adjustments, setAdjustments] = useState<ImageAdjustments>({
    brightness: 0,
    contrast: 0,
    saturation: 0,
    sharpness: 0,
  });
  const [selectedFilter, setSelectedFilter] = useState<EnhancementMode>('original');

  const handleRotate = async (degrees: number) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const rotatedUri = await rotateImage(currentUri, degrees);
      setCurrentUri(rotatedUri);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      Alert.alert('Error', 'Failed to rotate image');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyFilter = async (mode: EnhancementMode) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const filteredUri = await applyEnhancement(originalUri, mode);
      setCurrentUri(filteredUri);
      setSelectedFilter(mode);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      Alert.alert('Error', 'Failed to apply filter');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = async () => {
    if (isProcessing) return;
    if (!documentId || !pageId) {
      router.back();
      return;
    }

    setIsProcessing(true);
    try {
      const savedUri = await saveImageToDocuments(currentUri);
      updatePage(documentId, pageId, {
        uri: savedUri,
        enhancementMode: selectedFilter,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to save changes');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    Alert.alert('Reset Changes', 'Are you sure you want to reset all changes?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        onPress: () => {
          setCurrentUri(originalUri);
          setAdjustments({ brightness: 0, contrast: 0, saturation: 0, sharpness: 0 });
          setSelectedFilter('original');
        },
      },
    ]);
  };

  const filters: { mode: EnhancementMode; label: string }[] = [
    { mode: 'original', label: 'Original' },
    { mode: 'auto', label: 'Auto' },
    { mode: 'blackAndWhite', label: 'B&W' },
    { mode: 'grayscale', label: 'Gray' },
    { mode: 'colorBoost', label: 'Vivid' },
  ];

  const renderToolContent = () => {
    switch (activeTool) {
      case 'rotate':
        return (
          <View style={styles.toolContent}>
            <View style={styles.rotateButtons}>
              <TouchableOpacity
                style={styles.rotateButton}
                onPress={() => handleRotate(-90)}
              >
                <Ionicons name="arrow-undo" size={28} color={theme.colors.text} />
                <Text style={[styles.rotateLabel, { color: theme.colors.textSecondary }]}>
                  Left 90
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.rotateButton}
                onPress={() => handleRotate(90)}
              >
                <Ionicons name="arrow-redo" size={28} color={theme.colors.text} />
                <Text style={[styles.rotateLabel, { color: theme.colors.textSecondary }]}>
                  Right 90
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.rotateButton}
                onPress={() => handleRotate(180)}
              >
                <Ionicons name="refresh" size={28} color={theme.colors.text} />
                <Text style={[styles.rotateLabel, { color: theme.colors.textSecondary }]}>
                  180
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );

      case 'adjust':
        return (
          <View style={styles.toolContent}>
            <View style={styles.sliderContainer}>
              <Text style={[styles.sliderLabel, { color: theme.colors.text }]}>
                Brightness
              </Text>
              <View style={styles.sliderRow}>
                <Ionicons name="sunny-outline" size={20} color={theme.colors.textSecondary} />
                <View style={styles.sliderWrapper}>
                  <Text style={[styles.sliderValue, { color: theme.colors.textSecondary }]}>
                    {adjustments.brightness}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.sliderContainer}>
              <Text style={[styles.sliderLabel, { color: theme.colors.text }]}>
                Contrast
              </Text>
              <View style={styles.sliderRow}>
                <Ionicons name="contrast-outline" size={20} color={theme.colors.textSecondary} />
                <View style={styles.sliderWrapper}>
                  <Text style={[styles.sliderValue, { color: theme.colors.textSecondary }]}>
                    {adjustments.contrast}
                  </Text>
                </View>
              </View>
            </View>
            <Text style={[styles.adjustNote, { color: theme.colors.textTertiary }]}>
              Advanced adjustments coming soon
            </Text>
          </View>
        );

      case 'filter':
        return (
          <View style={styles.toolContent}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersScroll}
            >
              {filters.map((filter) => (
                <TouchableOpacity
                  key={filter.mode}
                  style={[
                    styles.filterButton,
                    selectedFilter === filter.mode && {
                      borderColor: theme.colors.primary,
                    },
                  ]}
                  onPress={() => handleApplyFilter(filter.mode)}
                >
                  <View
                    style={[
                      styles.filterPreview,
                      { backgroundColor: theme.colors.surfaceVariant },
                    ]}
                  >
                    <Image
                      source={{ uri: originalUri }}
                      style={styles.filterPreviewImage}
                    />
                  </View>
                  <Text
                    style={[
                      styles.filterLabel,
                      {
                        color:
                          selectedFilter === filter.mode
                            ? theme.colors.primary
                            : theme.colors.text,
                      },
                    ]}
                  >
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit',
          headerRight: () => (
            <View style={styles.headerRight}>
              <TouchableOpacity onPress={handleReset} style={styles.headerButton}>
                <Text style={{ color: theme.colors.textSecondary }}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSave} style={styles.headerButton}>
                <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Image Preview */}
        <View style={[styles.imageContainer, { backgroundColor: '#1a1a1a' }]}>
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

        {/* Tool Content */}
        {activeTool && (
          <View style={[styles.toolPanel, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.toolHeader}>
              <Text style={[styles.toolTitle, { color: theme.colors.text }]}>
                {activeTool.charAt(0).toUpperCase() + activeTool.slice(1)}
              </Text>
              <TouchableOpacity onPress={() => setActiveTool(null)}>
                <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {renderToolContent()}
          </View>
        )}

        {/* Tool Bar */}
        <View style={[styles.toolBar, { backgroundColor: theme.colors.surface }]}>
          <TouchableOpacity
            style={[
              styles.toolButton,
              activeTool === 'crop' && { backgroundColor: theme.colors.primaryLight },
            ]}
            onPress={() => setActiveTool(activeTool === 'crop' ? null : 'crop')}
          >
            <Ionicons
              name="crop-outline"
              size={24}
              color={activeTool === 'crop' ? theme.colors.primary : theme.colors.text}
            />
            <Text
              style={[
                styles.toolLabel,
                {
                  color:
                    activeTool === 'crop' ? theme.colors.primary : theme.colors.textSecondary,
                },
              ]}
            >
              Crop
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolButton,
              activeTool === 'rotate' && { backgroundColor: theme.colors.primaryLight },
            ]}
            onPress={() => setActiveTool(activeTool === 'rotate' ? null : 'rotate')}
          >
            <Ionicons
              name="refresh-outline"
              size={24}
              color={activeTool === 'rotate' ? theme.colors.primary : theme.colors.text}
            />
            <Text
              style={[
                styles.toolLabel,
                {
                  color:
                    activeTool === 'rotate' ? theme.colors.primary : theme.colors.textSecondary,
                },
              ]}
            >
              Rotate
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolButton,
              activeTool === 'adjust' && { backgroundColor: theme.colors.primaryLight },
            ]}
            onPress={() => setActiveTool(activeTool === 'adjust' ? null : 'adjust')}
          >
            <Ionicons
              name="options-outline"
              size={24}
              color={activeTool === 'adjust' ? theme.colors.primary : theme.colors.text}
            />
            <Text
              style={[
                styles.toolLabel,
                {
                  color:
                    activeTool === 'adjust' ? theme.colors.primary : theme.colors.textSecondary,
                },
              ]}
            >
              Adjust
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolButton,
              activeTool === 'filter' && { backgroundColor: theme.colors.primaryLight },
            ]}
            onPress={() => setActiveTool(activeTool === 'filter' ? null : 'filter')}
          >
            <Ionicons
              name="color-wand-outline"
              size={24}
              color={activeTool === 'filter' ? theme.colors.primary : theme.colors.text}
            />
            <Text
              style={[
                styles.toolLabel,
                {
                  color:
                    activeTool === 'filter' ? theme.colors.primary : theme.colors.textSecondary,
                },
              ]}
            >
              Filters
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 16,
  },
  headerButton: {
    padding: 4,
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
  toolPanel: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingBottom: 16,
    marginTop: -24,
  },
  toolHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  toolTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  toolContent: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  toolBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  toolButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    minWidth: 70,
  },
  toolLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  rotateButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
  },
  rotateButton: {
    alignItems: 'center',
    padding: 16,
  },
  rotateLabel: {
    fontSize: 12,
    marginTop: 8,
  },
  sliderContainer: {
    marginBottom: 20,
  },
  sliderLabel: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 8,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sliderWrapper: {
    flex: 1,
    alignItems: 'center',
  },
  sliderValue: {
    fontSize: 14,
  },
  adjustNote: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
  },
  filtersScroll: {
    paddingVertical: 12,
    gap: 16,
  },
  filterButton: {
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12,
    padding: 4,
  },
  filterPreview: {
    width: 70,
    height: 90,
    borderRadius: 8,
    overflow: 'hidden',
  },
  filterPreviewImage: {
    width: '100%',
    height: '100%',
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
  },
});

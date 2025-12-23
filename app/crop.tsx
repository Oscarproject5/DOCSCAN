import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
  PanResponder,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore } from '../src/context/store';
import {
  cropImage,
  applyPerspectiveCorrection,
  saveImageToDocuments,
  createThumbnail,
} from '../src/utils/imageProcessing';
import { EdgePoints, Point } from '../src/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const IMAGE_PADDING = 20;
const CORNER_SIZE = 30;
const CORNER_HIT_SLOP = 20;

export default function CropScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ uri: string; documentId?: string; pageId?: string }>();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { updatePage } = useDocumentStore();

  const [imageUri, setImageUri] = useState(params.uri || '');
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [displayDimensions, setDisplayDimensions] = useState({ width: 0, height: 0 });
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });
  const [isProcessing, setIsProcessing] = useState(false);

  // Corner positions (in display coordinates)
  const [corners, setCorners] = useState<EdgePoints>({
    topLeft: { x: 50, y: 50 },
    topRight: { x: 300, y: 50 },
    bottomLeft: { x: 50, y: 400 },
    bottomRight: { x: 300, y: 400 },
  });

  const activeCorner = useRef<keyof EdgePoints | null>(null);

  // Load image and calculate dimensions
  useEffect(() => {
    if (imageUri) {
      Image.getSize(
        imageUri,
        (width, height) => {
          setImageDimensions({ width, height });

          // Calculate display size to fit screen
          const maxWidth = SCREEN_WIDTH - IMAGE_PADDING * 2;
          const maxHeight = SCREEN_HEIGHT - 300; // Leave room for UI
          const aspectRatio = width / height;

          let displayWidth, displayHeight;
          if (aspectRatio > maxWidth / maxHeight) {
            displayWidth = maxWidth;
            displayHeight = maxWidth / aspectRatio;
          } else {
            displayHeight = maxHeight;
            displayWidth = maxHeight * aspectRatio;
          }

          setDisplayDimensions({ width: displayWidth, height: displayHeight });

          // Calculate offset to center image
          const offsetX = (SCREEN_WIDTH - displayWidth) / 2;
          const offsetY = (SCREEN_HEIGHT - 300 - displayHeight) / 2 + 80;
          setImageOffset({ x: offsetX, y: offsetY });

          // Initialize corners with 10% margin
          const margin = 0.1;
          setCorners({
            topLeft: {
              x: offsetX + displayWidth * margin,
              y: offsetY + displayHeight * margin,
            },
            topRight: {
              x: offsetX + displayWidth * (1 - margin),
              y: offsetY + displayHeight * margin,
            },
            bottomLeft: {
              x: offsetX + displayWidth * margin,
              y: offsetY + displayHeight * (1 - margin),
            },
            bottomRight: {
              x: offsetX + displayWidth * (1 - margin),
              y: offsetY + displayHeight * (1 - margin),
            },
          });
        },
        (error) => {
          console.error('Error loading image:', error);
          Alert.alert('Error', 'Failed to load image');
          router.back();
        }
      );
    }
  }, [imageUri]);

  // Convert display coordinates to image coordinates
  const displayToImage = useCallback(
    (point: Point): Point => {
      const scaleX = imageDimensions.width / displayDimensions.width;
      const scaleY = imageDimensions.height / displayDimensions.height;
      return {
        x: (point.x - imageOffset.x) * scaleX,
        y: (point.y - imageOffset.y) * scaleY,
      };
    },
    [imageDimensions, displayDimensions, imageOffset]
  );

  // Handle corner drag
  const createPanResponder = useCallback(
    (cornerKey: keyof EdgePoints) => {
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          activeCorner.current = cornerKey;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        },
        onPanResponderMove: (_, gestureState) => {
          const { moveX, moveY } = gestureState;

          // Clamp to image bounds
          const clampedX = Math.max(
            imageOffset.x,
            Math.min(moveX, imageOffset.x + displayDimensions.width)
          );
          const clampedY = Math.max(
            imageOffset.y,
            Math.min(moveY, imageOffset.y + displayDimensions.height)
          );

          setCorners((prev) => ({
            ...prev,
            [cornerKey]: { x: clampedX, y: clampedY },
          }));
        },
        onPanResponderRelease: () => {
          activeCorner.current = null;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        },
      });
    },
    [imageOffset, displayDimensions]
  );

  const topLeftPanResponder = useRef(createPanResponder('topLeft')).current;
  const topRightPanResponder = useRef(createPanResponder('topRight')).current;
  const bottomLeftPanResponder = useRef(createPanResponder('bottomLeft')).current;
  const bottomRightPanResponder = useRef(createPanResponder('bottomRight')).current;

  // Reset corners to full image
  const handleReset = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const margin = 0.05;
    setCorners({
      topLeft: {
        x: imageOffset.x + displayDimensions.width * margin,
        y: imageOffset.y + displayDimensions.height * margin,
      },
      topRight: {
        x: imageOffset.x + displayDimensions.width * (1 - margin),
        y: imageOffset.y + displayDimensions.height * margin,
      },
      bottomLeft: {
        x: imageOffset.x + displayDimensions.width * margin,
        y: imageOffset.y + displayDimensions.height * (1 - margin),
      },
      bottomRight: {
        x: imageOffset.x + displayDimensions.width * (1 - margin),
        y: imageOffset.y + displayDimensions.height * (1 - margin),
      },
    });
  }, [imageOffset, displayDimensions]);

  // Apply crop/perspective correction
  const handleApply = useCallback(async () => {
    try {
      setIsProcessing(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Convert display corners to image coordinates
      const imageCorners: EdgePoints = {
        topLeft: displayToImage(corners.topLeft),
        topRight: displayToImage(corners.topRight),
        bottomLeft: displayToImage(corners.bottomLeft),
        bottomRight: displayToImage(corners.bottomRight),
      };

      // Apply perspective correction
      const correctedUri = await applyPerspectiveCorrection(
        imageUri,
        imageCorners,
        imageDimensions.width,
        imageDimensions.height
      );

      // Save the corrected image
      const savedUri = await saveImageToDocuments(correctedUri);
      const thumbnailUri = await createThumbnail(savedUri);

      // Update the page if we have document/page IDs
      if (params.documentId && params.pageId) {
        updatePage(params.documentId, params.pageId, {
          uri: savedUri,
          thumbnailUri,
          updatedAt: Date.now(),
        });
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Navigate back
      router.back();
    } catch (error) {
      console.error('Error applying crop:', error);
      Alert.alert('Error', 'Failed to apply crop. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  }, [corners, displayToImage, imageUri, imageDimensions, params, router, updatePage]);

  // Generate SVG path for crop overlay
  const generateOverlayPath = useCallback(() => {
    const { topLeft, topRight, bottomLeft, bottomRight } = corners;
    return `M ${topLeft.x} ${topLeft.y}
            L ${topRight.x} ${topRight.y}
            L ${bottomRight.x} ${bottomRight.y}
            L ${bottomLeft.x} ${bottomLeft.y} Z`;
  }, [corners]);

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerButton} onPress={() => router.back()}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Adjust Crop</Text>
        <TouchableOpacity style={styles.headerButton} onPress={handleReset}>
          <Ionicons name="refresh" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Image with Crop Overlay */}
      <View style={styles.imageContainer}>
        {imageUri && displayDimensions.width > 0 && (
          <>
            <Image
              source={{ uri: imageUri }}
              style={[
                styles.image,
                {
                  width: displayDimensions.width,
                  height: displayDimensions.height,
                  left: imageOffset.x,
                  top: imageOffset.y,
                },
              ]}
              resizeMode="contain"
            />

            {/* Darkened overlay outside crop area */}
            <View
              style={[
                styles.overlay,
                {
                  width: displayDimensions.width,
                  height: displayDimensions.height,
                  left: imageOffset.x,
                  top: imageOffset.y,
                },
              ]}
            >
              {/* This would ideally use SVG for proper masking */}
            </View>

            {/* Crop border lines */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              {/* Top line */}
              <View
                style={[
                  styles.cropLine,
                  {
                    left: corners.topLeft.x,
                    top: corners.topLeft.y,
                    width: Math.sqrt(
                      Math.pow(corners.topRight.x - corners.topLeft.x, 2) +
                        Math.pow(corners.topRight.y - corners.topLeft.y, 2)
                    ),
                    transform: [
                      {
                        rotate: `${Math.atan2(
                          corners.topRight.y - corners.topLeft.y,
                          corners.topRight.x - corners.topLeft.x
                        )}rad`,
                      },
                    ],
                    transformOrigin: 'left',
                  },
                ]}
              />
              {/* Right line */}
              <View
                style={[
                  styles.cropLine,
                  {
                    left: corners.topRight.x,
                    top: corners.topRight.y,
                    width: Math.sqrt(
                      Math.pow(corners.bottomRight.x - corners.topRight.x, 2) +
                        Math.pow(corners.bottomRight.y - corners.topRight.y, 2)
                    ),
                    transform: [
                      {
                        rotate: `${Math.atan2(
                          corners.bottomRight.y - corners.topRight.y,
                          corners.bottomRight.x - corners.topRight.x
                        )}rad`,
                      },
                    ],
                    transformOrigin: 'left',
                  },
                ]}
              />
              {/* Bottom line */}
              <View
                style={[
                  styles.cropLine,
                  {
                    left: corners.bottomRight.x,
                    top: corners.bottomRight.y,
                    width: Math.sqrt(
                      Math.pow(corners.bottomLeft.x - corners.bottomRight.x, 2) +
                        Math.pow(corners.bottomLeft.y - corners.bottomRight.y, 2)
                    ),
                    transform: [
                      {
                        rotate: `${Math.atan2(
                          corners.bottomLeft.y - corners.bottomRight.y,
                          corners.bottomLeft.x - corners.bottomRight.x
                        )}rad`,
                      },
                    ],
                    transformOrigin: 'left',
                  },
                ]}
              />
              {/* Left line */}
              <View
                style={[
                  styles.cropLine,
                  {
                    left: corners.bottomLeft.x,
                    top: corners.bottomLeft.y,
                    width: Math.sqrt(
                      Math.pow(corners.topLeft.x - corners.bottomLeft.x, 2) +
                        Math.pow(corners.topLeft.y - corners.bottomLeft.y, 2)
                    ),
                    transform: [
                      {
                        rotate: `${Math.atan2(
                          corners.topLeft.y - corners.bottomLeft.y,
                          corners.topLeft.x - corners.bottomLeft.x
                        )}rad`,
                      },
                    ],
                    transformOrigin: 'left',
                  },
                ]}
              />
            </View>

            {/* Draggable Corner Handles */}
            <View
              {...topLeftPanResponder.panHandlers}
              style={[
                styles.cornerHandle,
                {
                  left: corners.topLeft.x - CORNER_SIZE / 2,
                  top: corners.topLeft.y - CORNER_SIZE / 2,
                },
              ]}
            >
              <View style={styles.cornerInner} />
            </View>
            <View
              {...topRightPanResponder.panHandlers}
              style={[
                styles.cornerHandle,
                {
                  left: corners.topRight.x - CORNER_SIZE / 2,
                  top: corners.topRight.y - CORNER_SIZE / 2,
                },
              ]}
            >
              <View style={styles.cornerInner} />
            </View>
            <View
              {...bottomLeftPanResponder.panHandlers}
              style={[
                styles.cornerHandle,
                {
                  left: corners.bottomLeft.x - CORNER_SIZE / 2,
                  top: corners.bottomLeft.y - CORNER_SIZE / 2,
                },
              ]}
            >
              <View style={styles.cornerInner} />
            </View>
            <View
              {...bottomRightPanResponder.panHandlers}
              style={[
                styles.cornerHandle,
                {
                  left: corners.bottomRight.x - CORNER_SIZE / 2,
                  top: corners.bottomRight.y - CORNER_SIZE / 2,
                },
              ]}
            >
              <View style={styles.cornerInner} />
            </View>
          </>
        )}
      </View>

      {/* Bottom Actions */}
      <View style={[styles.bottomActions, { paddingBottom: insets.bottom + 20 }]}>
        <Text style={styles.hintText}>Drag corners to adjust crop area</Text>
        <TouchableOpacity
          style={[styles.applyButton, { backgroundColor: theme.colors.primary }]}
          onPress={handleApply}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark" size={24} color="#fff" />
              <Text style={styles.applyButtonText}>Apply</Text>
            </>
          )}
        </TouchableOpacity>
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
    paddingBottom: 16,
    zIndex: 10,
  },
  headerButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  imageContainer: {
    flex: 1,
    position: 'relative',
  },
  image: {
    position: 'absolute',
  },
  overlay: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  cropLine: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#1a73e8',
  },
  cornerHandle: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  cornerInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1a73e8',
    borderWidth: 3,
    borderColor: '#fff',
  },
  bottomActions: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});

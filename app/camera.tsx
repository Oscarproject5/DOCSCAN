import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions, FlashMode } from 'expo-camera';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore, createDocument, createPage } from '../src/context/store';
import { saveImageToDocuments, createThumbnail } from '../src/utils/imageProcessing';
import { DocumentPage } from '../src/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { addDocument, settings } = useDocumentStore();
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>(settings.scanSettings.flashMode as FlashMode);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showGrid, setShowGrid] = useState(settings.scanSettings.showGrid);
  const [capturedPages, setCapturedPages] = useState<DocumentPage[]>([]);
  const [isBatchMode, setIsBatchMode] = useState(false);

  useEffect(() => {
    if (permission && !permission.granted) {
      requestPermission();
    }
  }, [permission]);

  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing) return;

    try {
      setIsCapturing(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
        skipProcessing: false,
      });

      if (photo) {
        // Save the image to documents
        const savedUri = await saveImageToDocuments(photo.uri);
        const thumbnailUri = await createThumbnail(savedUri);

        const newPage = createPage(savedUri, savedUri, settings.scanSettings.defaultEnhancement);
        newPage.thumbnailUri = thumbnailUri;

        if (isBatchMode) {
          setCapturedPages((prev) => [...prev, newPage]);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          // Single scan mode - go to preview
          const timestamp = new Date().toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          const doc = createDocument(`Scan ${timestamp}`, [newPage]);
          addDocument(doc);
          router.replace(`/document/${doc.id}`);
        }
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleFinishBatch = () => {
    if (capturedPages.length === 0) {
      router.back();
      return;
    }

    const timestamp = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const doc = createDocument(`Scan ${timestamp}`, capturedPages);
    addDocument(doc);
    router.replace(`/document/${doc.id}`);
  };

  const toggleFlash = () => {
    const modes: FlashMode[] = ['off', 'on', 'auto'];
    const currentIndex = modes.indexOf(flash);
    setFlash(modes[(currentIndex + 1) % modes.length]);
  };

  const getFlashIcon = () => {
    switch (flash) {
      case 'on':
        return 'flash';
      case 'auto':
        return 'flash-outline';
      default:
        return 'flash-off';
    }
  };

  if (!permission) {
    return (
      <View style={[styles.container, { backgroundColor: '#000' }]}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, styles.permissionContainer]}>
        <Ionicons name="camera-outline" size={80} color={theme.colors.textTertiary} />
        <Text style={[styles.permissionTitle, { color: theme.colors.text }]}>
          Camera Access Required
        </Text>
        <Text style={[styles.permissionText, { color: theme.colors.textSecondary }]}>
          DocScanner Pro needs camera access to scan your documents.
        </Text>
        <TouchableOpacity
          style={[styles.permissionButton, { backgroundColor: theme.colors.primary }]}
          onPress={requestPermission}
        >
          <Text style={styles.permissionButtonText}>Grant Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/')}>
          <Text style={[styles.backButtonText, { color: theme.colors.primary }]}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        flash={flash}
      >
        {/* Top Controls */}
        <View style={[styles.topControls, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity style={styles.controlButton} onPress={() => router.back()}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>

          <View style={styles.topCenterControls}>
            <TouchableOpacity style={styles.controlButton} onPress={toggleFlash}>
              <Ionicons name={getFlashIcon()} size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() => setShowGrid(!showGrid)}
            >
              <Ionicons
                name={showGrid ? 'grid' : 'grid-outline'}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.batchModeButton,
              isBatchMode && { backgroundColor: theme.colors.primary },
            ]}
            onPress={() => setIsBatchMode(!isBatchMode)}
          >
            <Ionicons
              name="layers-outline"
              size={20}
              color="#fff"
            />
            <Text style={styles.batchModeText}>
              {isBatchMode ? 'Batch' : 'Single'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Grid Overlay */}
        {showGrid && (
          <View style={styles.gridOverlay}>
            <View style={styles.gridRow}>
              <View style={styles.gridCell} />
              <View style={[styles.gridCell, styles.gridCellBorder]} />
              <View style={styles.gridCell} />
            </View>
            <View style={[styles.gridRow, styles.gridRowBorder]}>
              <View style={styles.gridCell} />
              <View style={[styles.gridCell, styles.gridCellBorder]} />
              <View style={styles.gridCell} />
            </View>
            <View style={styles.gridRow}>
              <View style={styles.gridCell} />
              <View style={[styles.gridCell, styles.gridCellBorder]} />
              <View style={styles.gridCell} />
            </View>
          </View>
        )}

        {/* Document Detection Frame */}
        <View style={styles.detectionFrame}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>

        {/* Bottom Controls */}
        <View style={[styles.bottomControls, { paddingBottom: insets.bottom + 20 }]}>
          {/* Batch Mode Indicator */}
          {isBatchMode && capturedPages.length > 0 && (
            <View style={styles.batchIndicator}>
              <Text style={styles.batchIndicatorText}>
                {capturedPages.length} page{capturedPages.length !== 1 ? 's' : ''} scanned
              </Text>
            </View>
          )}

          <View style={styles.captureRow}>
            {/* Gallery/Pages Button */}
            <TouchableOpacity
              style={styles.sideButton}
              onPress={() => {
                if (isBatchMode && capturedPages.length > 0) {
                  handleFinishBatch();
                }
              }}
            >
              {isBatchMode && capturedPages.length > 0 ? (
                <View style={styles.pagePreview}>
                  <Text style={styles.pagePreviewText}>{capturedPages.length}</Text>
                </View>
              ) : (
                <Ionicons name="images-outline" size={28} color="#fff" />
              )}
            </TouchableOpacity>

            {/* Capture Button */}
            <TouchableOpacity
              style={[styles.captureButton, isCapturing && styles.captureButtonActive]}
              onPress={handleCapture}
              disabled={isCapturing}
            >
              <View style={styles.captureButtonInner}>
                {isCapturing && (
                  <ActivityIndicator size="small" color="#fff" />
                )}
              </View>
            </TouchableOpacity>

            {/* Done/Flip Camera Button */}
            <TouchableOpacity
              style={styles.sideButton}
              onPress={() => {
                if (isBatchMode && capturedPages.length > 0) {
                  handleFinishBatch();
                } else {
                  setFacing(facing === 'back' ? 'front' : 'back');
                }
              }}
            >
              {isBatchMode && capturedPages.length > 0 ? (
                <Ionicons name="checkmark" size={28} color="#fff" />
              ) : (
                <Ionicons name="camera-reverse-outline" size={28} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          {/* Hint Text */}
          <Text style={styles.hintText}>
            {isBatchMode
              ? 'Tap to scan multiple pages, then tap the checkmark when done'
              : 'Position document within the frame'}
          </Text>
        </View>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#fff',
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  permissionButton: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  backButton: {
    padding: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  camera: {
    flex: 1,
  },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  topCenterControls: {
    flexDirection: 'row',
    gap: 16,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  batchModeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    gap: 6,
  },
  batchModeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  gridOverlay: {
    position: 'absolute',
    top: '15%',
    left: '5%',
    right: '5%',
    bottom: '25%',
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
  },
  gridRowBorder: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  gridCell: {
    flex: 1,
  },
  gridCellBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  detectionFrame: {
    position: 'absolute',
    top: '12%',
    left: '5%',
    right: '5%',
    bottom: '22%',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#fff',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  batchIndicator: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginBottom: 16,
  },
  batchIndicatorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  captureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
    marginBottom: 16,
  },
  sideButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagePreview: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagePreviewText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  captureButtonActive: {
    opacity: 0.7,
  },
  captureButtonInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    textAlign: 'center',
  },
});

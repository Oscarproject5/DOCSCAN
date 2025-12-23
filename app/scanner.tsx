import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore, createDocument, createPage } from '../src/context/store';
import { saveImageToDocuments, createThumbnail } from '../src/utils/imageProcessing';
import { DocumentPage } from '../src/types';

// Only import DocumentScanner on native platforms
let DocumentScanner: any = null;
if (Platform.OS !== 'web') {
  DocumentScanner = require('react-native-document-scanner-plugin').default;
}

export default function ScannerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { addDocument, settings } = useDocumentStore();

  const [isScanning, setIsScanning] = useState(false);
  const [scannedPages, setScannedPages] = useState<DocumentPage[]>([]);

  const handleScanDocument = useCallback(async () => {
    // Check if running on web
    if (Platform.OS === 'web' || !DocumentScanner) {
      Alert.alert(
        'Not Available',
        'Document scanning with edge detection requires a native app build. Use "Quick Photo" for web, or build with EAS for full scanner features.',
        [
          { text: 'Use Camera', onPress: () => router.push('/camera') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    try {
      setIsScanning(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Launch the native document scanner
      const result = await DocumentScanner.scanDocument({
        letUserAdjustCrop: true,
        maxNumDocuments: 10,
        responseType: 'imageFilePath',
      });

      if (result.scannedImages && result.scannedImages.length > 0) {
        const newPages: DocumentPage[] = [];

        for (const imageUri of result.scannedImages) {
          // Save the scanned image to documents
          const savedUri = await saveImageToDocuments(imageUri);
          const thumbnailUri = await createThumbnail(savedUri);

          const newPage = createPage(
            savedUri,
            savedUri,
            settings.scanSettings.defaultEnhancement
          );
          newPage.thumbnailUri = thumbnailUri;
          newPages.push(newPage);
        }

        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Create document with all scanned pages
        const timestamp = new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const doc = createDocument(`Scan ${timestamp}`, newPages);
        addDocument(doc);

        // Navigate to document view
        router.replace(`/document/${doc.id}`);
      }
    } catch (error: any) {
      console.error('Error scanning document:', error);

      // Handle user cancellation gracefully
      if (error?.message?.includes('cancel')) {
        return;
      }

      Alert.alert(
        'Scan Error',
        'Failed to scan document. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsScanning(false);
    }
  }, [addDocument, router, settings.scanSettings.defaultEnhancement]);

  const handleBatchScan = useCallback(async () => {
    // Check if running on web
    if (Platform.OS === 'web' || !DocumentScanner) {
      Alert.alert(
        'Not Available',
        'Batch scanning requires a native app build.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      setIsScanning(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Launch scanner for multiple documents
      const result = await DocumentScanner.scanDocument({
        letUserAdjustCrop: true,
        maxNumDocuments: 50,
        responseType: 'imageFilePath',
      });

      if (result.scannedImages && result.scannedImages.length > 0) {
        const newPages: DocumentPage[] = [...scannedPages];

        for (const imageUri of result.scannedImages) {
          const savedUri = await saveImageToDocuments(imageUri);
          const thumbnailUri = await createThumbnail(savedUri);

          const newPage = createPage(
            savedUri,
            savedUri,
            settings.scanSettings.defaultEnhancement
          );
          newPage.thumbnailUri = thumbnailUri;
          newPages.push(newPage);
        }

        setScannedPages(newPages);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error: any) {
      if (!error?.message?.includes('cancel')) {
        Alert.alert('Scan Error', 'Failed to scan document. Please try again.');
      }
    } finally {
      setIsScanning(false);
    }
  }, [scannedPages, settings.scanSettings.defaultEnhancement]);

  const handleFinishBatch = useCallback(() => {
    if (scannedPages.length === 0) {
      router.back();
      return;
    }

    const timestamp = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const doc = createDocument(`Scan ${timestamp}`, scannedPages);
    addDocument(doc);
    router.replace(`/document/${doc.id}`);
  }, [scannedPages, addDocument, router]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={28} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Document Scanner
        </Text>
        <View style={styles.headerButton} />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Scanner Icon */}
        <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryLight }]}>
          <Ionicons name="scan" size={80} color={theme.colors.primary} />
        </View>

        <Text style={[styles.title, { color: theme.colors.text }]}>
          Smart Document Scanner
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Automatically detects document edges, corrects perspective, and enhances quality
        </Text>

        {/* Features List */}
        <View style={styles.featuresList}>
          <FeatureItem
            icon="crop"
            text="Auto edge detection"
            theme={theme}
          />
          <FeatureItem
            icon="resize"
            text="Perspective correction"
            theme={theme}
          />
          <FeatureItem
            icon="color-wand"
            text="Image enhancement"
            theme={theme}
          />
          <FeatureItem
            icon="layers"
            text="Multi-page scanning"
            theme={theme}
          />
        </View>

        {/* Batch Mode Indicator */}
        {scannedPages.length > 0 && (
          <View style={[styles.batchIndicator, { backgroundColor: theme.colors.surface }]}>
            <Ionicons name="documents" size={20} color={theme.colors.primary} />
            <Text style={[styles.batchText, { color: theme.colors.text }]}>
              {scannedPages.length} page{scannedPages.length !== 1 ? 's' : ''} scanned
            </Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={[styles.actions, { paddingBottom: insets.bottom + 20 }]}>
        {scannedPages.length > 0 ? (
          <>
            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: theme.colors.primary }]}
              onPress={handleBatchScan}
              disabled={isScanning}
            >
              {isScanning ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <>
                  <Ionicons name="add" size={24} color={theme.colors.primary} />
                  <Text style={[styles.secondaryButtonText, { color: theme.colors.primary }]}>
                    Add More Pages
                  </Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.colors.primary }]}
              onPress={handleFinishBatch}
            >
              <Ionicons name="checkmark" size={24} color="#fff" />
              <Text style={styles.primaryButtonText}>Done</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.colors.primary }]}
              onPress={handleScanDocument}
              disabled={isScanning}
            >
              {isScanning ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="scan" size={24} color="#fff" />
                  <Text style={styles.primaryButtonText}>Scan Document</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryButton, { borderColor: theme.colors.border }]}
              onPress={() => router.push('/camera')}
            >
              <Ionicons name="camera" size={24} color={theme.colors.textSecondary} />
              <Text style={[styles.secondaryButtonText, { color: theme.colors.textSecondary }]}>
                Quick Photo
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

interface FeatureItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  theme: any;
}

function FeatureItem({ icon, text, theme }: FeatureItemProps) {
  return (
    <View style={styles.featureItem}>
      <View style={[styles.featureIcon, { backgroundColor: theme.colors.surface }]}>
        <Ionicons name={icon} size={20} color={theme.colors.primary} />
      </View>
      <Text style={[styles.featureText, { color: theme.colors.textSecondary }]}>
        {text}
      </Text>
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
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 160,
    height: 160,
    borderRadius: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  featuresList: {
    width: '100%',
    maxWidth: 300,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  featureText: {
    fontSize: 15,
  },
  batchIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 24,
    gap: 8,
  },
  batchText: {
    fontSize: 15,
    fontWeight: '500',
  },
  actions: {
    paddingHorizontal: 24,
    gap: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 17,
    fontWeight: '600',
  },
});

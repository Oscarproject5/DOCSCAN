import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore } from '../src/context/store';
import {
  exportAsPDF,
  exportAsImages,
  exportAsText,
  shareFile,
  saveToMediaLibrary,
  getEstimatedFileSize,
} from '../src/utils/export';
import { ExportFormat, ExportQuality, Document } from '../src/types';

interface SharePlatform {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const SHARE_PLATFORMS: SharePlatform[] = [
  { id: 'email', name: 'Email', icon: 'mail-outline', color: '#ea4335' },
  { id: 'messages', name: 'Messages', icon: 'chatbubble-outline', color: '#34c759' },
  { id: 'whatsapp', name: 'WhatsApp', icon: 'logo-whatsapp', color: '#25d366' },
  { id: 'drive', name: 'Drive', icon: 'cloud-upload-outline', color: '#4285f4' },
  { id: 'dropbox', name: 'Dropbox', icon: 'cloud-outline', color: '#0061ff' },
  { id: 'more', name: 'More', icon: 'ellipsis-horizontal', color: '#8e8e93' },
];

export default function ShareScreen() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const { documents, settings } = useDocumentStore();

  const [document, setDocument] = useState<Document | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>(
    settings.scanSettings.defaultExportFormat
  );
  const [selectedQuality, setSelectedQuality] = useState<ExportQuality>(
    settings.scanSettings.defaultExportQuality
  );
  const [isExporting, setIsExporting] = useState(false);
  const [includeOcr, setIncludeOcr] = useState(true);

  useEffect(() => {
    const doc = documents.find((d) => d.id === documentId);
    if (doc) {
      setDocument(doc);
    }
  }, [documentId, documents]);

  if (!document) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <Text style={{ color: theme.colors.text }}>Document not found</Text>
      </View>
    );
  }

  const handleExport = async (platform: string) => {
    setIsExporting(true);
    try {
      let filePath: string;

      switch (selectedFormat) {
        case 'pdf':
          filePath = await exportAsPDF(document, {
            format: 'pdf',
            quality: selectedQuality,
            includeOcr,
          });
          break;
        case 'jpeg':
        case 'png':
          const imagePaths = await exportAsImages(document, selectedFormat, selectedQuality);
          filePath = imagePaths[0]; // Share first image (in production, consider zip)
          break;
        case 'txt':
          filePath = await exportAsText(document);
          break;
        default:
          filePath = await exportAsPDF(document, {
            format: 'pdf',
            quality: selectedQuality,
            includeOcr,
          });
      }

      if (platform === 'save') {
        await saveToMediaLibrary(filePath);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Saved', 'Document saved to your device');
        router.back();
      } else {
        await shareFile(filePath);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export document. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const formats: { format: ExportFormat; label: string; icon: string }[] = [
    { format: 'pdf', label: 'PDF', icon: 'document-text-outline' },
    { format: 'jpeg', label: 'JPEG', icon: 'image-outline' },
    { format: 'png', label: 'PNG', icon: 'image-outline' },
    { format: 'txt', label: 'Text', icon: 'document-outline' },
  ];

  const qualities: { quality: ExportQuality; label: string }[] = [
    { quality: 'low', label: 'Low' },
    { quality: 'medium', label: 'Medium' },
    { quality: 'high', label: 'High' },
    { quality: 'maximum', label: 'Max' },
  ];

  const estimatedSize = getEstimatedFileSize(document.pages.length, selectedFormat, selectedQuality);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Share',
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: theme.colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Document Preview */}
        <View style={[styles.previewCard, { backgroundColor: theme.colors.surface }]}>
          <View style={styles.previewThumbnail}>
            {document.pages.length > 0 ? (
              <Image
                source={{ uri: document.pages[0].uri }}
                style={styles.thumbnailImage}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.placeholderThumb, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Ionicons name="document-outline" size={32} color={theme.colors.textTertiary} />
              </View>
            )}
          </View>
          <View style={styles.previewInfo}>
            <Text style={[styles.previewName, { color: theme.colors.text }]} numberOfLines={2}>
              {document.name}
            </Text>
            <Text style={[styles.previewMeta, { color: theme.colors.textSecondary }]}>
              {document.pages.length} page{document.pages.length !== 1 ? 's' : ''} • {estimatedSize}
            </Text>
          </View>
        </View>

        {/* Format Selection */}
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Format</Text>
        <View style={styles.optionsGrid}>
          {formats.map((item) => (
            <TouchableOpacity
              key={item.format}
              style={[
                styles.optionButton,
                { backgroundColor: theme.colors.surface },
                selectedFormat === item.format && {
                  borderColor: theme.colors.primary,
                  borderWidth: 2,
                },
              ]}
              onPress={() => setSelectedFormat(item.format)}
            >
              <Ionicons
                name={item.icon as any}
                size={24}
                color={selectedFormat === item.format ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text
                style={[
                  styles.optionLabel,
                  {
                    color: selectedFormat === item.format ? theme.colors.primary : theme.colors.text,
                  },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Quality Selection */}
        {selectedFormat !== 'txt' && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quality</Text>
            <View style={styles.qualityRow}>
              {qualities.map((item) => (
                <TouchableOpacity
                  key={item.quality}
                  style={[
                    styles.qualityButton,
                    { backgroundColor: theme.colors.surface },
                    selectedQuality === item.quality && {
                      backgroundColor: theme.colors.primary,
                    },
                  ]}
                  onPress={() => setSelectedQuality(item.quality)}
                >
                  <Text
                    style={[
                      styles.qualityLabel,
                      {
                        color: selectedQuality === item.quality ? '#fff' : theme.colors.text,
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* OCR Option */}
        {selectedFormat === 'pdf' && (
          <TouchableOpacity
            style={[styles.ocrOption, { backgroundColor: theme.colors.surface }]}
            onPress={() => setIncludeOcr(!includeOcr)}
          >
            <View style={styles.ocrOptionContent}>
              <Ionicons name="text-outline" size={22} color={theme.colors.textSecondary} />
              <View style={styles.ocrOptionText}>
                <Text style={[styles.ocrOptionTitle, { color: theme.colors.text }]}>
                  Include Searchable Text
                </Text>
                <Text style={[styles.ocrOptionSubtitle, { color: theme.colors.textSecondary }]}>
                  Makes PDF text searchable with OCR
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: includeOcr ? theme.colors.primary : 'transparent',
                  borderColor: includeOcr ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              {includeOcr && <Ionicons name="checkmark" size={16} color="#fff" />}
            </View>
          </TouchableOpacity>
        )}

        {/* Share Platforms */}
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Share to</Text>
        <View style={styles.platformsGrid}>
          {SHARE_PLATFORMS.map((platform) => (
            <TouchableOpacity
              key={platform.id}
              style={styles.platformButton}
              onPress={() => handleExport(platform.id)}
              disabled={isExporting}
            >
              <View style={[styles.platformIcon, { backgroundColor: platform.color + '15' }]}>
                <Ionicons name={platform.icon as any} size={26} color={platform.color} />
              </View>
              <Text style={[styles.platformLabel, { color: theme.colors.text }]} numberOfLines={1}>
                {platform.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Save to Device Button */}
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.colors.primary }]}
          onPress={() => handleExport('save')}
          disabled={isExporting}
        >
          {isExporting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="download-outline" size={22} color="#fff" />
              <Text style={styles.saveButtonText}>Save to Device</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Loading Overlay */}
      {isExporting && (
        <View style={styles.loadingOverlay}>
          <View style={[styles.loadingCard, { backgroundColor: theme.colors.surface }]}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>
              Preparing document...
            </Text>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  previewCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
  },
  previewThumbnail: {
    width: 60,
    height: 80,
    borderRadius: 8,
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  placeholderThumb: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewInfo: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'center',
  },
  previewName: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  previewMeta: {
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 8,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  optionButton: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  qualityRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  qualityButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  qualityLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  ocrOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  ocrOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  ocrOptionText: {
    flex: 1,
  },
  ocrOptionTitle: {
    fontSize: 15,
    fontWeight: '500',
  },
  ocrOptionSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  platformsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
  },
  platformButton: {
    width: '28%',
    alignItems: 'center',
    gap: 8,
  },
  platformIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  platformLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    gap: 10,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingCard: {
    padding: 32,
    borderRadius: 20,
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

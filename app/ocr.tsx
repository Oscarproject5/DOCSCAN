import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
  Share,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/context/ThemeContext';
import { useDocumentStore } from '../src/context/store';
import { SUPPORTED_LANGUAGES } from '../src/utils/ocr';
import { performSmartOCR, getOCRStatus } from '../src/services/ocrService';
import { OCRResult, OCRProgress } from '../src/types';

export default function OCRScreen() {
  const { pageUri, pageId, documentId } = useLocalSearchParams<{
    pageUri: string;
    pageId: string;
    documentId: string;
  }>();
  const router = useRouter();
  const { theme } = useTheme();
  const { updatePage } = useDocumentStore();

  const [isProcessing, setIsProcessing] = useState(true);
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [showLanguages, setShowLanguages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<OCRProgress | null>(null);
  const [ocrStatus, setOcrStatus] = useState<{
    tesseractAvailable: boolean;
    cloudVisionAvailable: boolean;
  } | null>(null);

  useEffect(() => {
    // Check OCR status on mount
    getOCRStatus().then(setOcrStatus);
  }, []);

  useEffect(() => {
    runOCR();
  }, [pageUri, selectedLanguage]);

  const runOCR = async () => {
    if (!pageUri) return;

    setIsProcessing(true);
    setError(null);
    setProgress(null);

    try {
      const result = await performSmartOCR(pageUri, {
        language: selectedLanguage,
        onProgress: (p) => setProgress(p),
      });
      setOcrResult(result);
      setExtractedText(result.text);

      // Save OCR text to the page
      if (documentId && pageId) {
        updatePage(documentId, pageId, {
          ocrText: result.text,
          ocrLanguage: selectedLanguage,
        });
      }
    } catch (err) {
      setError('Failed to extract text. Please try again.');
      console.error('OCR error:', err);
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const handleCopy = async () => {
    if (!extractedText) return;
    await Clipboard.setStringAsync(extractedText);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Copied', 'Text copied to clipboard');
  };

  const handleShare = async () => {
    if (!extractedText) return;
    try {
      await Share.share({
        message: extractedText,
      });
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  const handleSelectAll = () => {
    // Text is already fully visible in the text area
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return theme.colors.success;
    if (confidence >= 0.7) return theme.colors.warning;
    return theme.colors.error;
  };

  const getLanguageName = (code: string) => {
    return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.name || code;
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Text Recognition',
          headerRight: () => (
            <View style={styles.headerRight}>
              <TouchableOpacity onPress={handleCopy} style={styles.headerButton}>
                <Ionicons name="copy-outline" size={24} color={theme.colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleShare} style={styles.headerButton}>
                <Ionicons name="share-outline" size={24} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Language Selector */}
        <TouchableOpacity
          style={[styles.languageSelector, { backgroundColor: theme.colors.surface }]}
          onPress={() => setShowLanguages(!showLanguages)}
        >
          <View style={styles.languageRow}>
            <Ionicons name="language-outline" size={20} color={theme.colors.textSecondary} />
            <Text style={[styles.languageText, { color: theme.colors.text }]}>
              {getLanguageName(selectedLanguage)}
            </Text>
          </View>
          <Ionicons
            name={showLanguages ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>

        {/* Language Dropdown */}
        {showLanguages && (
          <View style={[styles.languageDropdown, { backgroundColor: theme.colors.surface }]}>
            <ScrollView style={styles.languageList} nestedScrollEnabled>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageOption,
                    selectedLanguage === lang.code && {
                      backgroundColor: theme.colors.primaryLight,
                    },
                  ]}
                  onPress={() => {
                    setSelectedLanguage(lang.code);
                    setShowLanguages(false);
                  }}
                >
                  <Text
                    style={[
                      styles.languageOptionText,
                      {
                        color:
                          selectedLanguage === lang.code
                            ? theme.colors.primary
                            : theme.colors.text,
                      },
                    ]}
                  >
                    {lang.name}
                  </Text>
                  {selectedLanguage === lang.code && (
                    <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Content Area */}
        {isProcessing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>
              {progress?.message || 'Extracting text...'}
            </Text>
            {progress && (
              <View style={styles.progressContainer}>
                <View style={[styles.progressBar, { backgroundColor: theme.colors.surfaceVariant }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: theme.colors.primary,
                        width: `${Math.round(progress.progress * 100)}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.progressText, { color: theme.colors.textTertiary }]}>
                  {Math.round(progress.progress * 100)}%
                </Text>
              </View>
            )}
            {ocrStatus && (
              <View style={styles.ocrStatusContainer}>
                <View style={styles.ocrStatusItem}>
                  <Ionicons
                    name={ocrStatus.tesseractAvailable ? 'checkmark-circle' : 'close-circle'}
                    size={14}
                    color={ocrStatus.tesseractAvailable ? theme.colors.success : theme.colors.error}
                  />
                  <Text style={[styles.ocrStatusText, { color: theme.colors.textTertiary }]}>
                    Offline OCR
                  </Text>
                </View>
                <View style={styles.ocrStatusItem}>
                  <Ionicons
                    name={ocrStatus.cloudVisionAvailable ? 'checkmark-circle' : 'close-circle'}
                    size={14}
                    color={ocrStatus.cloudVisionAvailable ? theme.colors.success : theme.colors.textTertiary}
                  />
                  <Text style={[styles.ocrStatusText, { color: theme.colors.textTertiary }]}>
                    Cloud OCR
                  </Text>
                </View>
              </View>
            )}
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={theme.colors.error} />
            <Text style={[styles.errorText, { color: theme.colors.text }]}>{error}</Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: theme.colors.primary }]}
              onPress={runOCR}
            >
              <Ionicons name="refresh-outline" size={20} color="#fff" />
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.resultContainer}>
            {/* Confidence Badge */}
            {ocrResult && (
              <View style={styles.confidenceContainer}>
                <View
                  style={[
                    styles.confidenceBadge,
                    { backgroundColor: getConfidenceColor(ocrResult.confidence) + '20' },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={getConfidenceColor(ocrResult.confidence)}
                  />
                  <Text
                    style={[
                      styles.confidenceText,
                      { color: getConfidenceColor(ocrResult.confidence) },
                    ]}
                  >
                    {Math.round(ocrResult.confidence * 100)}% confidence
                  </Text>
                </View>
              </View>
            )}

            {/* Extracted Text */}
            <ScrollView
              style={[styles.textContainer, { backgroundColor: theme.colors.surface }]}
              contentContainerStyle={styles.textContent}
            >
              {extractedText ? (
                <TextInput
                  style={[styles.extractedText, { color: theme.colors.text }]}
                  value={extractedText}
                  onChangeText={setExtractedText}
                  multiline
                  textAlignVertical="top"
                />
              ) : (
                <View style={styles.noTextContainer}>
                  <Ionicons
                    name="document-text-outline"
                    size={48}
                    color={theme.colors.textTertiary}
                  />
                  <Text style={[styles.noTextTitle, { color: theme.colors.text }]}>
                    No text detected
                  </Text>
                  <Text style={[styles.noTextSubtitle, { color: theme.colors.textSecondary }]}>
                    Try adjusting the document orientation or try a different language
                  </Text>
                </View>
              )}
            </ScrollView>

            {/* Word Count */}
            {extractedText && (
              <View style={[styles.statsBar, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Text style={[styles.statsText, { color: theme.colors.textSecondary }]}>
                  {extractedText.split(/\s+/).filter(Boolean).length} words •{' '}
                  {extractedText.length} characters
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Bottom Actions */}
        {!isProcessing && !error && extractedText && (
          <View style={[styles.actionsContainer, { backgroundColor: theme.colors.surface }]}>
            <TouchableOpacity style={styles.actionButton} onPress={handleCopy}>
              <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
                <Ionicons name="copy-outline" size={22} color={theme.colors.primary} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Copy</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
              <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
                <Ionicons name="share-outline" size={22} color={theme.colors.primary} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={runOCR}>
              <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
                <Ionicons name="refresh-outline" size={22} color={theme.colors.primary} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Rescan</Text>
            </TouchableOpacity>
          </View>
        )}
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
    gap: 8,
  },
  headerButton: {
    padding: 8,
  },
  languageSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  languageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageText: {
    fontSize: 16,
    fontWeight: '500',
  },
  languageDropdown: {
    marginHorizontal: 16,
    marginTop: 4,
    borderRadius: 12,
    maxHeight: 200,
    overflow: 'hidden',
  },
  languageList: {
    padding: 8,
  },
  languageOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  languageOptionText: {
    fontSize: 15,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 20,
  },
  loadingSubtext: {
    fontSize: 14,
    marginTop: 8,
  },
  progressContainer: {
    width: '80%',
    marginTop: 20,
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    marginTop: 8,
    fontSize: 13,
  },
  ocrStatusContainer: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 20,
  },
  ocrStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ocrStatusText: {
    fontSize: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultContainer: {
    flex: 1,
    marginTop: 16,
  },
  confidenceContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  confidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  confidenceText: {
    fontSize: 13,
    fontWeight: '600',
  },
  textContainer: {
    flex: 1,
    marginHorizontal: 16,
    borderRadius: 12,
  },
  textContent: {
    padding: 16,
    minHeight: '100%',
  },
  extractedText: {
    fontSize: 16,
    lineHeight: 24,
  },
  noTextContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  noTextTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  noTextSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
  },
  statsBar: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  statsText: {
    fontSize: 13,
    textAlign: 'center',
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 8,
    marginTop: 16,
  },
  actionButton: {
    alignItems: 'center',
    gap: 6,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
});

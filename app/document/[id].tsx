import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Alert,
  TextInput,
  Modal,
  FlatList,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../src/context/ThemeContext';
import { useDocumentStore } from '../../src/context/store';
import { Document, DocumentPage, EnhancementMode } from '../../src/types';
import { rotateImage, applyEnhancement, deleteImageFromDocuments } from '../../src/utils/imageProcessing';
import { exportAsPDF, shareFile, saveToMediaLibrary } from '../../src/utils/export';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const { documents, updateDocument, updatePage, deletePage, deleteDocument } = useDocumentStore();

  const [document, setDocument] = useState<Document | null>(null);
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [showPageOptions, setShowPageOptions] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const doc = documents.find((d) => d.id === id);
    if (doc) {
      setDocument(doc);
      setEditName(doc.name);
    }
  }, [id, documents]);

  if (!document) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <Text style={{ color: theme.colors.text }}>Document not found</Text>
      </View>
    );
  }

  const selectedPage = document.pages[selectedPageIndex];

  const handleSaveName = () => {
    if (editName.trim()) {
      updateDocument(document.id, { name: editName.trim() });
      setIsEditing(false);
    }
  };

  const handleToggleFavorite = () => {
    updateDocument(document.id, { isFavorite: !document.isFavorite });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDeleteDocument = () => {
    Alert.alert(
      'Delete Document',
      'Are you sure you want to delete this document? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            // Delete all page images
            for (const page of document.pages) {
              await deleteImageFromDocuments(page.uri);
              if (page.originalUri !== page.uri) {
                await deleteImageFromDocuments(page.originalUri);
              }
            }
            deleteDocument(document.id);
            router.back();
          },
        },
      ]
    );
  };

  const handleRotatePage = async () => {
    if (!selectedPage || isProcessing) return;
    setIsProcessing(true);
    try {
      const newRotation = (selectedPage.rotation + 90) % 360;
      const rotatedUri = await rotateImage(selectedPage.uri, 90);
      updatePage(document.id, selectedPage.id, { uri: rotatedUri, rotation: newRotation });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      Alert.alert('Error', 'Failed to rotate image');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEnhancePage = async (mode: EnhancementMode) => {
    if (!selectedPage || isProcessing) return;
    setIsProcessing(true);
    try {
      const enhancedUri = await applyEnhancement(selectedPage.originalUri, mode);
      updatePage(document.id, selectedPage.id, { uri: enhancedUri, enhancementMode: mode });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      Alert.alert('Error', 'Failed to enhance image');
    } finally {
      setIsProcessing(false);
      setShowPageOptions(false);
    }
  };

  const handleDeletePage = () => {
    if (document.pages.length === 1) {
      handleDeleteDocument();
      return;
    }

    Alert.alert(
      'Delete Page',
      'Are you sure you want to delete this page?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteImageFromDocuments(selectedPage.uri);
            deletePage(document.id, selectedPage.id);
            if (selectedPageIndex >= document.pages.length - 1) {
              setSelectedPageIndex(Math.max(0, selectedPageIndex - 1));
            }
          },
        },
      ]
    );
  };

  const handleShare = async () => {
    try {
      setIsProcessing(true);
      const pdfPath = await exportAsPDF(document, {
        format: 'pdf',
        quality: 'high',
        includeOcr: true,
      });
      await shareFile(pdfPath);
    } catch (error) {
      Alert.alert('Error', 'Failed to share document');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveToGallery = async () => {
    try {
      await saveToMediaLibrary(selectedPage.uri);
      Alert.alert('Saved', 'Image saved to gallery');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Alert.alert('Error', 'Failed to save image');
    }
  };

  const handleOCR = () => {
    router.push({
      pathname: '/ocr',
      params: { pageUri: selectedPage.uri, pageId: selectedPage.id, documentId: document.id },
    });
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const enhancementOptions: { mode: EnhancementMode; label: string; icon: string }[] = [
    { mode: 'original', label: 'Original', icon: 'image-outline' },
    { mode: 'auto', label: 'Auto', icon: 'sparkles-outline' },
    { mode: 'blackAndWhite', label: 'B&W', icon: 'contrast-outline' },
    { mode: 'grayscale', label: 'Gray', icon: 'color-filter-outline' },
    { mode: 'colorBoost', label: 'Vivid', icon: 'color-palette-outline' },
  ];

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={styles.headerRight}>
              <TouchableOpacity onPress={handleToggleFavorite} style={styles.headerButton}>
                <Ionicons
                  name={document.isFavorite ? 'star' : 'star-outline'}
                  size={24}
                  color={document.isFavorite ? '#ffc107' : theme.colors.text}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleShare} style={styles.headerButton}>
                <Ionicons name="share-outline" size={24} color={theme.colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDeleteDocument} style={styles.headerButton}>
                <Ionicons name="trash-outline" size={24} color={theme.colors.error} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Document Name */}
        <View style={[styles.nameContainer, { backgroundColor: theme.colors.surface }]}>
          {isEditing ? (
            <View style={styles.nameEditContainer}>
              <TextInput
                style={[styles.nameInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                value={editName}
                onChangeText={setEditName}
                autoFocus
                onBlur={handleSaveName}
                onSubmitEditing={handleSaveName}
              />
              <TouchableOpacity onPress={handleSaveName}>
                <Ionicons name="checkmark" size={24} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.nameRow} onPress={() => setIsEditing(true)}>
              <Text style={[styles.documentName, { color: theme.colors.text }]} numberOfLines={1}>
                {document.name}
              </Text>
              <Ionicons name="pencil" size={18} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
          <Text style={[styles.documentMeta, { color: theme.colors.textSecondary }]}>
            {document.pages.length} page{document.pages.length !== 1 ? 's' : ''} • {formatDate(document.updatedAt)}
          </Text>
        </View>

        {/* Main Image View */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: selectedPage?.uri }}
            style={styles.mainImage}
            resizeMode="contain"
          />

          {/* Page Navigation Arrows */}
          {document.pages.length > 1 && (
            <>
              {selectedPageIndex > 0 && (
                <TouchableOpacity
                  style={[styles.navArrow, styles.navArrowLeft]}
                  onPress={() => setSelectedPageIndex(selectedPageIndex - 1)}
                >
                  <Ionicons name="chevron-back" size={32} color="#fff" />
                </TouchableOpacity>
              )}
              {selectedPageIndex < document.pages.length - 1 && (
                <TouchableOpacity
                  style={[styles.navArrow, styles.navArrowRight]}
                  onPress={() => setSelectedPageIndex(selectedPageIndex + 1)}
                >
                  <Ionicons name="chevron-forward" size={32} color="#fff" />
                </TouchableOpacity>
              )}
            </>
          )}

          {/* Page Indicator */}
          {document.pages.length > 1 && (
            <View style={styles.pageIndicator}>
              <Text style={styles.pageIndicatorText}>
                {selectedPageIndex + 1} / {document.pages.length}
              </Text>
            </View>
          )}
        </View>

        {/* Page Thumbnails */}
        {document.pages.length > 1 && (
          <View style={[styles.thumbnailContainer, { backgroundColor: theme.colors.surface }]}>
            <FlatList
              data={document.pages}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailList}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={[
                    styles.thumbnail,
                    index === selectedPageIndex && {
                      borderColor: theme.colors.primary,
                      borderWidth: 2,
                    },
                  ]}
                  onPress={() => setSelectedPageIndex(index)}
                >
                  <Image source={{ uri: item.uri }} style={styles.thumbnailImage} />
                  <Text style={[styles.thumbnailNumber, { color: theme.colors.textSecondary }]}>
                    {index + 1}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Action Buttons */}
        <View style={[styles.actionsContainer, { backgroundColor: theme.colors.surface }]}>
          <TouchableOpacity style={styles.actionButton} onPress={handleRotatePage}>
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
              <Ionicons name="refresh-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Rotate</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={() => setShowPageOptions(true)}>
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
              <Ionicons name="color-wand-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Enhance</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleOCR}>
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
              <Ionicons name="text-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.actionLabel, { color: theme.colors.text }]}>OCR</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleSaveToGallery}>
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.primaryLight }]}>
              <Ionicons name="download-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Save</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handleDeletePage}>
            <View style={[styles.actionIcon, { backgroundColor: '#fde7e7' }]}>
              <Ionicons name="trash-outline" size={22} color={theme.colors.error} />
            </View>
            <Text style={[styles.actionLabel, { color: theme.colors.text }]}>Delete</Text>
          </TouchableOpacity>
        </View>

        {/* Enhancement Options Modal */}
        <Modal
          visible={showPageOptions}
          transparent
          animationType="slide"
          onRequestClose={() => setShowPageOptions(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowPageOptions(false)}
          >
            <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>Enhancement</Text>
                <TouchableOpacity onPress={() => setShowPageOptions(false)}>
                  <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.enhancementGrid}>
                {enhancementOptions.map((option) => (
                  <TouchableOpacity
                    key={option.mode}
                    style={[
                      styles.enhancementOption,
                      selectedPage?.enhancementMode === option.mode && {
                        backgroundColor: theme.colors.primaryLight,
                        borderColor: theme.colors.primary,
                      },
                    ]}
                    onPress={() => handleEnhancePage(option.mode)}
                  >
                    <Ionicons
                      name={option.icon as any}
                      size={28}
                      color={
                        selectedPage?.enhancementMode === option.mode
                          ? theme.colors.primary
                          : theme.colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.enhancementLabel,
                        {
                          color:
                            selectedPage?.enhancementMode === option.mode
                              ? theme.colors.primary
                              : theme.colors.text,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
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
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    padding: 8,
  },
  nameContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nameEditContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nameInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  documentName: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
  },
  documentMeta: {
    fontSize: 14,
    marginTop: 4,
  },
  imageContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    position: 'relative',
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navArrowLeft: {
    left: 16,
  },
  navArrowRight: {
    right: 16,
  },
  pageIndicator: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
  pageIndicatorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  thumbnailContainer: {
    paddingVertical: 12,
  },
  thumbnailList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  thumbnail: {
    width: 60,
    height: 80,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
    marginRight: 12,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailNumber: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    fontSize: 10,
    fontWeight: '600',
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 8,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  enhancementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    paddingBottom: 20,
  },
  enhancementOption: {
    width: 80,
    height: 80,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 8,
  },
  enhancementLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
});

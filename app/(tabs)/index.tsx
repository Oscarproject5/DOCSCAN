import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useDocumentStore } from '../../src/context/store';
import { Document } from '../../src/types';

type SortOption = 'recent' | 'name' | 'oldest';
type ViewMode = 'grid' | 'list';

export default function DocumentsScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const { documents, deleteDocument, updateDocument } = useDocumentStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [refreshing, setRefreshing] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const filteredAndSortedDocuments = useMemo(() => {
    let filtered = documents.filter((doc) => {
      const matchesSearch = doc.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesFavorite = showFavoritesOnly ? doc.isFavorite : true;
      return matchesSearch && matchesFavorite;
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'oldest':
          return a.createdAt - b.createdAt;
        case 'recent':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });
  }, [documents, searchQuery, sortBy, showFavoritesOnly]);

  const onRefresh = async () => {
    setRefreshing(true);
    // Reload data if needed
    setRefreshing(false);
  };

  const handleDocumentPress = (doc: Document) => {
    router.push(`/document/${doc.id}`);
  };

  const handleToggleFavorite = (doc: Document) => {
    updateDocument(doc.id, { isFavorite: !doc.isFavorite });
  };

  const handleDeleteDocument = (doc: Document) => {
    Alert.alert(
      'Delete Document',
      `Are you sure you want to delete "${doc.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteDocument(doc.id),
        },
      ]
    );
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderGridItem = ({ item }: { item: Document }) => (
    <TouchableOpacity
      style={[styles.gridItem, { backgroundColor: theme.colors.surface }]}
      onPress={() => handleDocumentPress(item)}
      onLongPress={() => handleDeleteDocument(item)}
    >
      <View style={styles.gridThumbnail}>
        {item.pages.length > 0 ? (
          <Image
            source={{ uri: item.pages[0].uri }}
            style={styles.thumbnailImage}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.placeholderThumbnail,
              { backgroundColor: theme.colors.surfaceVariant },
            ]}
          >
            <Ionicons
              name="document-outline"
              size={40}
              color={theme.colors.textTertiary}
            />
          </View>
        )}
        {item.pages.length > 1 && (
          <View
            style={[
              styles.pageCount,
              { backgroundColor: theme.colors.primary },
            ]}
          >
            <Text style={styles.pageCountText}>{item.pages.length}</Text>
          </View>
        )}
      </View>
      <View style={styles.gridItemInfo}>
        <Text
          style={[styles.documentName, { color: theme.colors.text }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <Text
          style={[styles.documentDate, { color: theme.colors.textSecondary }]}
        >
          {formatDate(item.updatedAt)}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.favoriteButton}
        onPress={() => handleToggleFavorite(item)}
      >
        <Ionicons
          name={item.isFavorite ? 'star' : 'star-outline'}
          size={20}
          color={item.isFavorite ? '#ffc107' : theme.colors.textTertiary}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderListItem = ({ item }: { item: Document }) => (
    <TouchableOpacity
      style={[styles.listItem, { backgroundColor: theme.colors.surface }]}
      onPress={() => handleDocumentPress(item)}
      onLongPress={() => handleDeleteDocument(item)}
    >
      <View style={styles.listThumbnail}>
        {item.pages.length > 0 ? (
          <Image
            source={{ uri: item.pages[0].uri }}
            style={styles.listThumbnailImage}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.listPlaceholder,
              { backgroundColor: theme.colors.surfaceVariant },
            ]}
          >
            <Ionicons
              name="document-outline"
              size={24}
              color={theme.colors.textTertiary}
            />
          </View>
        )}
      </View>
      <View style={styles.listItemInfo}>
        <Text
          style={[styles.documentName, { color: theme.colors.text }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <Text
          style={[styles.documentMeta, { color: theme.colors.textSecondary }]}
        >
          {item.pages.length} page{item.pages.length !== 1 ? 's' : ''} •{' '}
          {formatDate(item.updatedAt)}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.listFavoriteButton}
        onPress={() => handleToggleFavorite(item)}
      >
        <Ionicons
          name={item.isFavorite ? 'star' : 'star-outline'}
          size={22}
          color={item.isFavorite ? '#ffc107' : theme.colors.textTertiary}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const EmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons
        name="document-text-outline"
        size={80}
        color={theme.colors.textTertiary}
      />
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
        No Documents Yet
      </Text>
      <Text
        style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}
      >
        Tap the scan button to capture your first document
      </Text>
      <TouchableOpacity
        style={[styles.emptyButton, { backgroundColor: theme.colors.primary }]}
        onPress={() => router.push('/camera')}
      >
        <Ionicons name="scan" size={20} color="#ffffff" />
        <Text style={styles.emptyButtonText}>Start Scanning</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surfaceVariant },
          ]}
        >
          <Ionicons
            name="search"
            size={20}
            color={theme.colors.textSecondary}
          />
          <TextInput
            style={[styles.searchInput, { color: theme.colors.text }]}
            placeholder="Search documents..."
            placeholderTextColor={theme.colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons
                name="close-circle"
                size={20}
                color={theme.colors.textTertiary}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filters Bar */}
      <View style={styles.filtersBar}>
        <View style={styles.filterButtons}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              showFavoritesOnly && {
                backgroundColor: theme.colors.primaryLight,
              },
            ]}
            onPress={() => setShowFavoritesOnly(!showFavoritesOnly)}
          >
            <Ionicons
              name={showFavoritesOnly ? 'star' : 'star-outline'}
              size={16}
              color={
                showFavoritesOnly
                  ? theme.colors.primary
                  : theme.colors.textSecondary
              }
            />
            <Text
              style={[
                styles.filterChipText,
                {
                  color: showFavoritesOnly
                    ? theme.colors.primary
                    : theme.colors.textSecondary,
                },
              ]}
            >
              Favorites
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.viewOptions}>
          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => {
              const options: SortOption[] = ['recent', 'name', 'oldest'];
              const currentIndex = options.indexOf(sortBy);
              setSortBy(options[(currentIndex + 1) % options.length]);
            }}
          >
            <Ionicons
              name="swap-vertical"
              size={18}
              color={theme.colors.textSecondary}
            />
            <Text
              style={[styles.sortText, { color: theme.colors.textSecondary }]}
            >
              {sortBy === 'recent'
                ? 'Recent'
                : sortBy === 'name'
                ? 'Name'
                : 'Oldest'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.viewModeButton}
            onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
          >
            <Ionicons
              name={viewMode === 'grid' ? 'grid' : 'list'}
              size={20}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Document List */}
      {filteredAndSortedDocuments.length === 0 && !searchQuery ? (
        <EmptyState />
      ) : (
        <FlatList
          data={filteredAndSortedDocuments}
          keyExtractor={(item) => item.id}
          renderItem={viewMode === 'grid' ? renderGridItem : renderListItem}
          numColumns={viewMode === 'grid' ? 2 : 1}
          key={viewMode} // Force re-render when switching view modes
          contentContainerStyle={[
            styles.listContent,
            filteredAndSortedDocuments.length === 0 && styles.emptyList,
          ]}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
          ListEmptyComponent={
            searchQuery ? (
              <View style={styles.noResults}>
                <Ionicons
                  name="search-outline"
                  size={48}
                  color={theme.colors.textTertiary}
                />
                <Text
                  style={[styles.noResultsText, { color: theme.colors.text }]}
                >
                  No documents found
                </Text>
                <Text
                  style={[
                    styles.noResultsSubtext,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Try a different search term
                </Text>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  filtersBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  filterButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  viewOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortText: {
    fontSize: 13,
    fontWeight: '500',
  },
  viewModeButton: {
    padding: 4,
  },
  listContent: {
    padding: 16,
    paddingTop: 4,
  },
  emptyList: {
    flex: 1,
  },
  gridRow: {
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48%',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gridThumbnail: {
    width: '100%',
    aspectRatio: 0.75,
    position: 'relative',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  placeholderThumbnail: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageCount: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pageCountText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  gridItemInfo: {
    padding: 12,
  },
  documentName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  documentDate: {
    fontSize: 12,
  },
  favoriteButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  listThumbnail: {
    width: 56,
    height: 72,
    borderRadius: 8,
    overflow: 'hidden',
  },
  listThumbnailImage: {
    width: '100%',
    height: '100%',
  },
  listPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  listItemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  documentMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  listFavoriteButton: {
    padding: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  noResults: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  noResultsText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  noResultsSubtext: {
    fontSize: 14,
    marginTop: 4,
  },
});

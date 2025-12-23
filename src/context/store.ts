import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import {
  Document,
  DocumentPage,
  Folder,
  Tag,
  AppSettings,
  ScanSettings,
  EnhancementMode,
  ShareContact,
} from '../types';

const DEFAULT_SCAN_SETTINGS: ScanSettings = {
  autoCapture: true,
  flashMode: 'auto',
  showGrid: false,
  defaultEnhancement: 'auto',
  defaultExportFormat: 'pdf',
  defaultExportQuality: 'high',
};

const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'system',
  language: 'en',
  appLockEnabled: false,
  biometricEnabled: false,
  autoBackup: false,
  scanSettings: DEFAULT_SCAN_SETTINGS,
};

interface DocumentStore {
  documents: Document[];
  folders: Folder[];
  tags: Tag[];
  settings: AppSettings;
  recentContacts: ShareContact[];
  isLoading: boolean;
  currentDocument: Document | null;
  currentPage: DocumentPage | null;

  // Document actions
  addDocument: (document: Document) => void;
  updateDocument: (id: string, updates: Partial<Document>) => void;
  deleteDocument: (id: string) => void;
  setCurrentDocument: (document: Document | null) => void;
  setCurrentPage: (page: DocumentPage | null) => void;

  // Page actions
  addPageToDocument: (documentId: string, page: DocumentPage) => void;
  updatePage: (documentId: string, pageId: string, updates: Partial<DocumentPage>) => void;
  deletePage: (documentId: string, pageId: string) => void;
  reorderPages: (documentId: string, pageIds: string[]) => void;

  // Folder actions
  addFolder: (folder: Folder) => void;
  updateFolder: (id: string, updates: Partial<Folder>) => void;
  deleteFolder: (id: string) => void;

  // Tag actions
  addTag: (tag: Tag) => void;
  deleteTag: (id: string) => void;

  // Settings actions
  updateSettings: (updates: Partial<AppSettings>) => void;
  updateScanSettings: (updates: Partial<ScanSettings>) => void;

  // Contact actions
  addRecentContact: (contact: ShareContact) => void;
  updateContactShareCount: (contactId: string) => void;

  // Persistence
  loadData: () => Promise<void>;
  saveData: () => Promise<void>;
}

export const useDocumentStore = create<DocumentStore>((set, get) => ({
  documents: [],
  folders: [],
  tags: [],
  settings: DEFAULT_APP_SETTINGS,
  recentContacts: [],
  isLoading: true,
  currentDocument: null,
  currentPage: null,

  // Document actions
  addDocument: (document) => {
    set((state) => ({
      documents: [...state.documents, document],
    }));
    get().saveData();
  },

  updateDocument: (id, updates) => {
    set((state) => ({
      documents: state.documents.map((doc) =>
        doc.id === id ? { ...doc, ...updates, updatedAt: Date.now() } : doc
      ),
    }));
    get().saveData();
  },

  deleteDocument: (id) => {
    set((state) => ({
      documents: state.documents.filter((doc) => doc.id !== id),
    }));
    get().saveData();
  },

  setCurrentDocument: (document) => {
    set({ currentDocument: document });
  },

  setCurrentPage: (page) => {
    set({ currentPage: page });
  },

  // Page actions
  addPageToDocument: (documentId, page) => {
    set((state) => ({
      documents: state.documents.map((doc) =>
        doc.id === documentId
          ? { ...doc, pages: [...doc.pages, page], updatedAt: Date.now() }
          : doc
      ),
    }));
    get().saveData();
  },

  updatePage: (documentId, pageId, updates) => {
    set((state) => ({
      documents: state.documents.map((doc) =>
        doc.id === documentId
          ? {
              ...doc,
              pages: doc.pages.map((page) =>
                page.id === pageId ? { ...page, ...updates, updatedAt: Date.now() } : page
              ),
              updatedAt: Date.now(),
            }
          : doc
      ),
    }));
    get().saveData();
  },

  deletePage: (documentId, pageId) => {
    set((state) => ({
      documents: state.documents.map((doc) =>
        doc.id === documentId
          ? {
              ...doc,
              pages: doc.pages.filter((page) => page.id !== pageId),
              updatedAt: Date.now(),
            }
          : doc
      ),
    }));
    get().saveData();
  },

  reorderPages: (documentId, pageIds) => {
    set((state) => ({
      documents: state.documents.map((doc) => {
        if (doc.id !== documentId) return doc;
        const reorderedPages = pageIds
          .map((id) => doc.pages.find((p) => p.id === id))
          .filter((p): p is DocumentPage => p !== undefined);
        return { ...doc, pages: reorderedPages, updatedAt: Date.now() };
      }),
    }));
    get().saveData();
  },

  // Folder actions
  addFolder: (folder) => {
    set((state) => ({
      folders: [...state.folders, folder],
    }));
    get().saveData();
  },

  updateFolder: (id, updates) => {
    set((state) => ({
      folders: state.folders.map((folder) =>
        folder.id === id ? { ...folder, ...updates, updatedAt: Date.now() } : folder
      ),
    }));
    get().saveData();
  },

  deleteFolder: (id) => {
    set((state) => ({
      folders: state.folders.filter((folder) => folder.id !== id),
      documents: state.documents.map((doc) =>
        doc.folderId === id ? { ...doc, folderId: undefined } : doc
      ),
    }));
    get().saveData();
  },

  // Tag actions
  addTag: (tag) => {
    set((state) => ({
      tags: [...state.tags, tag],
    }));
    get().saveData();
  },

  deleteTag: (id) => {
    set((state) => ({
      tags: state.tags.filter((tag) => tag.id !== id),
      documents: state.documents.map((doc) => ({
        ...doc,
        tags: doc.tags.filter((tagId) => tagId !== id),
      })),
    }));
    get().saveData();
  },

  // Settings actions
  updateSettings: (updates) => {
    set((state) => ({
      settings: { ...state.settings, ...updates },
    }));
    get().saveData();
  },

  updateScanSettings: (updates) => {
    set((state) => ({
      settings: {
        ...state.settings,
        scanSettings: { ...state.settings.scanSettings, ...updates },
      },
    }));
    get().saveData();
  },

  // Contact actions
  addRecentContact: (contact) => {
    set((state) => {
      const existingIndex = state.recentContacts.findIndex((c) => c.id === contact.id);
      if (existingIndex >= 0) {
        const updated = [...state.recentContacts];
        updated[existingIndex] = { ...contact, shareCount: updated[existingIndex].shareCount + 1 };
        return { recentContacts: updated };
      }
      return { recentContacts: [contact, ...state.recentContacts].slice(0, 20) };
    });
    get().saveData();
  },

  updateContactShareCount: (contactId) => {
    set((state) => ({
      recentContacts: state.recentContacts.map((contact) =>
        contact.id === contactId
          ? { ...contact, shareCount: contact.shareCount + 1, lastSharedAt: Date.now() }
          : contact
      ),
    }));
    get().saveData();
  },

  // Persistence
  loadData: async () => {
    try {
      set({ isLoading: true });
      const [documentsJson, foldersJson, tagsJson, settingsJson, contactsJson] =
        await Promise.all([
          AsyncStorage.getItem('documents'),
          AsyncStorage.getItem('folders'),
          AsyncStorage.getItem('tags'),
          AsyncStorage.getItem('settings'),
          AsyncStorage.getItem('recentContacts'),
        ]);

      set({
        documents: documentsJson ? JSON.parse(documentsJson) : [],
        folders: foldersJson ? JSON.parse(foldersJson) : [],
        tags: tagsJson ? JSON.parse(tagsJson) : [],
        settings: settingsJson
          ? { ...DEFAULT_APP_SETTINGS, ...JSON.parse(settingsJson) }
          : DEFAULT_APP_SETTINGS,
        recentContacts: contactsJson ? JSON.parse(contactsJson) : [],
        isLoading: false,
      });
    } catch (error) {
      console.error('Error loading data:', error);
      set({ isLoading: false });
    }
  },

  saveData: async () => {
    try {
      const { documents, folders, tags, settings, recentContacts } = get();
      await Promise.all([
        AsyncStorage.setItem('documents', JSON.stringify(documents)),
        AsyncStorage.setItem('folders', JSON.stringify(folders)),
        AsyncStorage.setItem('tags', JSON.stringify(tags)),
        AsyncStorage.setItem('settings', JSON.stringify(settings)),
        AsyncStorage.setItem('recentContacts', JSON.stringify(recentContacts)),
      ]);
    } catch (error) {
      console.error('Error saving data:', error);
    }
  },
}));

// Helper function to create a new document
export const createDocument = (name: string, pages: DocumentPage[] = []): Document => ({
  id: uuidv4(),
  name,
  pages,
  tags: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
  isFavorite: false,
  isLocked: false,
});

// Helper function to create a new page
export const createPage = (
  uri: string,
  originalUri: string,
  enhancementMode: EnhancementMode = 'auto'
): DocumentPage => ({
  id: uuidv4(),
  uri,
  originalUri,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  rotation: 0,
  enhancementMode,
});

// Helper function to create a new folder
export const createFolder = (name: string, color: string = '#1a73e8'): Folder => ({
  id: uuidv4(),
  name,
  color,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

export interface DocumentPage {
  id: string;
  uri: string;
  originalUri: string;
  thumbnailUri?: string;
  createdAt: number;
  updatedAt: number;
  rotation: number;
  enhancementMode: EnhancementMode;
  ocrText?: string;
  ocrLanguage?: string;
}

export interface Document {
  id: string;
  name: string;
  pages: DocumentPage[];
  folderId?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  isFavorite: boolean;
  isLocked: boolean;
}

export interface Folder {
  id: string;
  name: string;
  parentId?: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export type EnhancementMode =
  | 'original'
  | 'auto'
  | 'blackAndWhite'
  | 'grayscale'
  | 'colorBoost';

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
}

export interface EdgePoints {
  topLeft: Point;
  topRight: Point;
  bottomLeft: Point;
  bottomRight: Point;
}

export interface Point {
  x: number;
  y: number;
}

export interface ScanSettings {
  autoCapture: boolean;
  flashMode: 'auto' | 'on' | 'off';
  showGrid: boolean;
  defaultEnhancement: EnhancementMode;
  defaultExportFormat: ExportFormat;
  defaultExportQuality: ExportQuality;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  language: string;
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  autoBackup: boolean;
  backupDestination?: string;
  scanSettings: ScanSettings;
}

export type ExportFormat =
  | 'pdf'
  | 'jpeg'
  | 'png'
  | 'docx'
  | 'txt';

export type ExportQuality =
  | 'low'
  | 'medium'
  | 'high'
  | 'maximum';

export interface ExportOptions {
  format: ExportFormat;
  quality: ExportQuality;
  includeOcr: boolean;
  password?: string;
}

export interface ShareContact {
  id: string;
  name: string;
  platform: SharePlatform;
  avatarUri?: string;
  isFavorite: boolean;
  lastSharedAt?: number;
  shareCount: number;
}

export type SharePlatform =
  | 'email'
  | 'whatsapp'
  | 'telegram'
  | 'messenger'
  | 'slack'
  | 'teams'
  | 'drive'
  | 'dropbox'
  | 'onedrive'
  | 'other';

export interface CloudService {
  id: string;
  name: string;
  icon: string;
  isConnected: boolean;
  lastSyncAt?: number;
}

export interface OCRResult {
  text: string;
  confidence: number;
  language: string;
  blocks: OCRBlock[];
}

export interface OCRBlock {
  text: string;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  confidence: number;
}

// Scanner types
export interface ScannerResult {
  scannedImages: string[];
  croppedImages?: string[];
}

export interface DocumentScannerConfig {
  letUserAdjustCrop?: boolean;
  maxNumDocuments?: number;
  responseType?: 'base64' | 'imageFilePath';
}

// OCR Service types
export type OCRProvider = 'tesseract' | 'cloudVision';

export interface OCRServiceConfig {
  provider: OCRProvider;
  language: string;
  confidenceThreshold: number;
  fallbackEnabled: boolean;
}

export interface OCRProgress {
  status: 'loading' | 'recognizing' | 'complete' | 'error';
  progress: number;
  message?: string;
}

// Image quality types
export interface ImageQualityResult {
  isBlurry: boolean;
  brightness: 'dark' | 'normal' | 'bright';
  hasDocument: boolean;
  confidence: number;
}

// Enhancement presets
export type DocumentPreset = 'document' | 'receipt' | 'idCard' | 'whiteboard' | 'photo';

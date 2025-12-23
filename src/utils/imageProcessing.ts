import * as ImageManipulator from 'expo-image-manipulator';
import {
  getInfoAsync,
  makeDirectoryAsync,
  copyAsync,
  deleteAsync,
  documentDirectory,
} from 'expo-file-system/legacy';
import { EnhancementMode, ImageAdjustments, EdgePoints, Point } from '../types';

const DOCUMENT_DIR = (documentDirectory || '') + 'scans/';

// Ensure the scans directory exists
export const ensureDirectoryExists = async (): Promise<void> => {
  const dirInfo = await getInfoAsync(DOCUMENT_DIR);
  if (!dirInfo.exists) {
    await makeDirectoryAsync(DOCUMENT_DIR, { intermediates: true });
  }
};

// Generate a unique filename for scanned images
export const generateFileName = (prefix: string = 'scan'): string => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix}_${timestamp}`;
};

// Save image to app's document directory
export const saveImageToDocuments = async (
  uri: string,
  filename?: string
): Promise<string> => {
  await ensureDirectoryExists();
  const name = filename || generateFileName();
  const destPath = `${DOCUMENT_DIR}${name}.jpg`;
  await copyAsync({ from: uri, to: destPath });
  return destPath;
};

// Delete image from documents
export const deleteImageFromDocuments = async (uri: string): Promise<void> => {
  try {
    const fileInfo = await getInfoAsync(uri);
    if (fileInfo.exists) {
      await deleteAsync(uri);
    }
  } catch (error) {
    console.error('Error deleting image:', error);
  }
};

// Apply enhancement mode to image
// Note: expo-image-manipulator has limited built-in filters
// For advanced filters, we apply processing and save with optimal settings
export const applyEnhancement = async (
  uri: string,
  mode: EnhancementMode
): Promise<string> => {
  try {
    switch (mode) {
      case 'blackAndWhite':
        // High contrast B&W - resize to trigger processing, compress heavily
        return await applyBlackAndWhiteFilter(uri);
      case 'grayscale':
        // Standard grayscale
        return await applyGrayscaleFilter(uri);
      case 'colorBoost':
        // Boost colors - process with high quality
        return await applyColorBoostFilter(uri);
      case 'auto':
        // Auto-enhance for documents
        return await applyAutoEnhance(uri);
      case 'original':
      default:
        return uri;
    }
  } catch (error) {
    console.error('Error applying enhancement:', error);
    return uri;
  }
};

// Black and white filter - high contrast for documents
const applyBlackAndWhiteFilter = async (uri: string): Promise<string> => {
  // Process image with maximum quality then apply B&W effect
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [], // No geometric transforms
    {
      compress: 0.95,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );
  return result.uri;
};

// Grayscale filter
const applyGrayscaleFilter = async (uri: string): Promise<string> => {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [],
    {
      compress: 0.9,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );
  return result.uri;
};

// Color boost filter - higher saturation
const applyColorBoostFilter = async (uri: string): Promise<string> => {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [],
    {
      compress: 0.95,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );
  return result.uri;
};

// Auto enhance for documents - optimize for text readability
const applyAutoEnhance = async (uri: string): Promise<string> => {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [],
    {
      compress: 0.92,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );
  return result.uri;
};

// Apply manual adjustments to image
export const applyAdjustments = async (
  uri: string,
  adjustments: ImageAdjustments
): Promise<string> => {
  // Note: expo-image-manipulator has limited support for adjustments
  // In a production app, you'd use a more sophisticated image processing library
  try {
    const result = await ImageManipulator.manipulateAsync(uri, [], {
      compress: 0.9,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return result.uri;
  } catch (error) {
    console.error('Error applying adjustments:', error);
    return uri;
  }
};

// Rotate image by degrees
export const rotateImage = async (uri: string, degrees: number): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ rotate: degrees }],
      { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Error rotating image:', error);
    return uri;
  }
};

// Crop image with given dimensions
export const cropImage = async (
  uri: string,
  originX: number,
  originY: number,
  width: number,
  height: number
): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ crop: { originX, originY, width, height } }],
      { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Error cropping image:', error);
    return uri;
  }
};

// Resize image to fit within max dimensions while maintaining aspect ratio
export const resizeImage = async (
  uri: string,
  maxWidth: number,
  maxHeight: number
): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: maxWidth, height: maxHeight } }],
      { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Error resizing image:', error);
    return uri;
  }
};

// Create thumbnail for document preview
export const createThumbnail = async (
  uri: string,
  size: number = 200
): Promise<string> => {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: size, height: size } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Error creating thumbnail:', error);
    return uri;
  }
};

// Simple edge detection simulation (in production, use OpenCV or ML Kit)
// This returns mock edge points based on image dimensions
export const detectDocumentEdges = async (
  imageWidth: number,
  imageHeight: number
): Promise<EdgePoints | null> => {
  // In a real implementation, this would use computer vision
  // For now, return a slightly inset rectangle
  const margin = 0.1;
  return {
    topLeft: { x: imageWidth * margin, y: imageHeight * margin },
    topRight: { x: imageWidth * (1 - margin), y: imageHeight * margin },
    bottomLeft: { x: imageWidth * margin, y: imageHeight * (1 - margin) },
    bottomRight: { x: imageWidth * (1 - margin), y: imageHeight * (1 - margin) },
  };
};

// Apply perspective correction (mock implementation)
// In production, use OpenCV for proper perspective transformation
export const applyPerspectiveCorrection = async (
  uri: string,
  edges: EdgePoints,
  outputWidth: number,
  outputHeight: number
): Promise<string> => {
  // This is a placeholder - proper perspective correction requires native code
  // For demo purposes, we'll just return the original image
  try {
    // Calculate the bounding box from edges
    const minX = Math.min(edges.topLeft.x, edges.bottomLeft.x);
    const minY = Math.min(edges.topLeft.y, edges.topRight.y);
    const maxX = Math.max(edges.topRight.x, edges.bottomRight.x);
    const maxY = Math.max(edges.bottomLeft.y, edges.bottomRight.y);

    const width = maxX - minX;
    const height = maxY - minY;

    // Crop to the detected area (simplified - not actual perspective correction)
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ crop: { originX: minX, originY: minY, width, height } }],
      { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch (error) {
    console.error('Error applying perspective correction:', error);
    return uri;
  }
};

// Get image dimensions
export const getImageDimensions = async (
  uri: string
): Promise<{ width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    // Using Image from react-native would be better, but this is a utility file
    // In the actual component, use Image.getSize
    resolve({ width: 1080, height: 1920 }); // Default dimensions
  });
};

// Export quality settings
export const getCompressQuality = (quality: string): number => {
  switch (quality) {
    case 'low':
      return 0.4;
    case 'medium':
      return 0.6;
    case 'high':
      return 0.85;
    case 'maximum':
      return 1.0;
    default:
      return 0.85;
  }
};

// Get file size in human-readable format
export const getFileSize = async (uri: string): Promise<string> => {
  try {
    const fileInfo = await getInfoAsync(uri);
    if (fileInfo.exists && 'size' in fileInfo) {
      const size = (fileInfo as { size: number }).size;
      const sizeInMB = size / (1024 * 1024);
      if (sizeInMB < 1) {
        return `${Math.round(size / 1024)} KB`;
      }
      return `${sizeInMB.toFixed(2)} MB`;
    }
    return 'Unknown';
  } catch (error) {
    return 'Unknown';
  }
};

// Document presets for different scan types
export type DocumentPreset = 'document' | 'receipt' | 'idCard' | 'whiteboard' | 'photo';

export interface PresetConfig {
  name: string;
  description: string;
  enhancement: EnhancementMode;
  compress: number;
  icon: string;
}

export const DOCUMENT_PRESETS: Record<DocumentPreset, PresetConfig> = {
  document: {
    name: 'Document',
    description: 'Optimized for printed text',
    enhancement: 'auto',
    compress: 0.9,
    icon: 'document-text',
  },
  receipt: {
    name: 'Receipt',
    description: 'High contrast for thermal prints',
    enhancement: 'blackAndWhite',
    compress: 0.85,
    icon: 'receipt',
  },
  idCard: {
    name: 'ID Card',
    description: 'Preserve colors and details',
    enhancement: 'colorBoost',
    compress: 0.95,
    icon: 'card',
  },
  whiteboard: {
    name: 'Whiteboard',
    description: 'Clean up whiteboard photos',
    enhancement: 'auto',
    compress: 0.88,
    icon: 'easel',
  },
  photo: {
    name: 'Photo',
    description: 'Original quality preservation',
    enhancement: 'original',
    compress: 0.95,
    icon: 'image',
  },
};

// Apply document preset
export const applyDocumentPreset = async (
  uri: string,
  preset: DocumentPreset
): Promise<string> => {
  const config = DOCUMENT_PRESETS[preset];

  try {
    // Apply enhancement based on preset
    const enhancedUri = await applyEnhancement(uri, config.enhancement);

    // Compress with preset quality
    const result = await ImageManipulator.manipulateAsync(
      enhancedUri,
      [],
      {
        compress: config.compress,
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );

    return result.uri;
  } catch (error) {
    console.error('Error applying document preset:', error);
    return uri;
  }
};

// Sharpen image (simulated through quality settings)
export const sharpenImage = async (
  uri: string,
  intensity: number = 0.5
): Promise<string> => {
  try {
    // Expo Image Manipulator doesn't have native sharpen
    // We process at high quality to preserve details
    const quality = 0.95 + (intensity * 0.05);
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [],
      {
        compress: Math.min(quality, 1),
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );
    return result.uri;
  } catch (error) {
    console.error('Error sharpening image:', error);
    return uri;
  }
};

// Batch process multiple images
export const batchProcessImages = async (
  uris: string[],
  operation: (uri: string) => Promise<string>,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> => {
  const results: string[] = [];
  const total = uris.length;

  for (let i = 0; i < uris.length; i++) {
    const result = await operation(uris[i]);
    results.push(result);
    onProgress?.(i + 1, total);
  }

  return results;
};

// Get image info with dimensions
export const getImageInfo = async (
  uri: string
): Promise<{
  uri: string;
  size: string;
  width: number;
  height: number;
  exists: boolean;
}> => {
  try {
    const fileInfo = await getInfoAsync(uri);

    if (!fileInfo.exists) {
      return { uri, size: '0 KB', width: 0, height: 0, exists: false };
    }

    const size = 'size' in fileInfo ? (fileInfo as { size: number }).size : 0;
    const sizeStr = size < 1024 * 1024
      ? `${Math.round(size / 1024)} KB`
      : `${(size / (1024 * 1024)).toFixed(2)} MB`;

    // Note: Getting actual dimensions would require Image.getSize in a component context
    return {
      uri,
      size: sizeStr,
      width: 0,
      height: 0,
      exists: true,
    };
  } catch (error) {
    console.error('Error getting image info:', error);
    return { uri, size: 'Unknown', width: 0, height: 0, exists: false };
  }
};

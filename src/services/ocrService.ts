import { OCRResult, OCRProgress, OCRProvider, OCRServiceConfig } from '../types';
import { performOCR as performTesseractOCR, needsCloudFallback } from '../utils/ocr';
import {
  performCloudOCR,
  isCloudVisionConfigured,
} from '../utils/cloudOcr';

// Default OCR service configuration
const DEFAULT_CONFIG: OCRServiceConfig = {
  provider: 'tesseract',
  language: 'en',
  confidenceThreshold: 0.7,
  fallbackEnabled: true,
};

// Current configuration
let currentConfig: OCRServiceConfig = { ...DEFAULT_CONFIG };

// Update OCR service configuration
export const configureOCRService = (config: Partial<OCRServiceConfig>): void => {
  currentConfig = { ...currentConfig, ...config };
};

// Get current configuration
export const getOCRConfig = (): OCRServiceConfig => {
  return { ...currentConfig };
};

// Main OCR function with smart fallback
export const performSmartOCR = async (
  imageUri: string,
  options?: {
    language?: string;
    forceProvider?: OCRProvider;
    onProgress?: (progress: OCRProgress) => void;
  }
): Promise<OCRResult> => {
  const language = options?.language || currentConfig.language;
  const onProgress = options?.onProgress;

  // If a specific provider is forced, use it
  if (options?.forceProvider) {
    return performOCRWithProvider(imageUri, options.forceProvider, language, onProgress);
  }

  // Start with the configured provider
  try {
    onProgress?.({
      status: 'loading',
      progress: 0,
      message: 'Starting OCR...',
    });

    // Try primary provider (Tesseract by default)
    const primaryResult = await performOCRWithProvider(
      imageUri,
      currentConfig.provider,
      language,
      (progress) => {
        // Scale progress to 0-80% for primary OCR
        onProgress?.({
          ...progress,
          progress: progress.progress * 0.8,
        });
      }
    );

    // Check if we need fallback
    if (
      currentConfig.fallbackEnabled &&
      needsCloudFallback(primaryResult, currentConfig.confidenceThreshold)
    ) {
      // Check if cloud is available
      const cloudAvailable = await isCloudVisionConfigured();

      if (cloudAvailable && currentConfig.provider === 'tesseract') {
        onProgress?.({
          status: 'recognizing',
          progress: 0.85,
          message: 'Low confidence, trying cloud OCR...',
        });

        try {
          const cloudResult = await performCloudOCR(imageUri, language, (progress) => {
            // Scale progress to 85-100%
            onProgress?.({
              ...progress,
              progress: 0.85 + progress.progress * 0.15,
            });
          });

          // Return cloud result if it's better
          if (cloudResult.confidence > primaryResult.confidence) {
            return cloudResult;
          }
        } catch (cloudError) {
          console.warn('Cloud fallback failed, using primary result:', cloudError);
        }
      }
    }

    onProgress?.({
      status: 'complete',
      progress: 1,
      message: 'OCR complete!',
    });

    return primaryResult;
  } catch (error) {
    // If primary fails and fallback is enabled, try the other provider
    if (currentConfig.fallbackEnabled) {
      const fallbackProvider: OCRProvider =
        currentConfig.provider === 'tesseract' ? 'cloudVision' : 'tesseract';

      // Check if fallback is available
      if (fallbackProvider === 'cloudVision') {
        const cloudAvailable = await isCloudVisionConfigured();
        if (!cloudAvailable) {
          throw error;
        }
      }

      onProgress?.({
        status: 'loading',
        progress: 0.5,
        message: `Primary OCR failed, trying ${fallbackProvider}...`,
      });

      return performOCRWithProvider(imageUri, fallbackProvider, language, (progress) => {
        onProgress?.({
          ...progress,
          progress: 0.5 + progress.progress * 0.5,
        });
      });
    }

    throw error;
  }
};

// Perform OCR with a specific provider
const performOCRWithProvider = async (
  imageUri: string,
  provider: OCRProvider,
  language: string,
  onProgress?: (progress: OCRProgress) => void
): Promise<OCRResult> => {
  switch (provider) {
    case 'cloudVision':
      return performCloudOCR(imageUri, language, onProgress);
    case 'tesseract':
    default:
      return performTesseractOCR(imageUri, language, onProgress);
  }
};

// Quick OCR - uses fastest available method
export const performQuickOCR = async (
  imageUri: string,
  language: string = 'en'
): Promise<OCRResult> => {
  // Cloud Vision is usually faster for single images
  const cloudAvailable = await isCloudVisionConfigured();
  if (cloudAvailable) {
    try {
      return await performCloudOCR(imageUri, language);
    } catch {
      // Fall back to Tesseract
    }
  }

  return performTesseractOCR(imageUri, language);
};

// Batch OCR - process multiple images
export const performBatchOCR = async (
  imageUris: string[],
  options?: {
    language?: string;
    onProgress?: (current: number, total: number, progress: OCRProgress) => void;
  }
): Promise<OCRResult[]> => {
  const results: OCRResult[] = [];
  const language = options?.language || currentConfig.language;
  const total = imageUris.length;

  for (let i = 0; i < imageUris.length; i++) {
    const result = await performSmartOCR(imageUris[i], {
      language,
      onProgress: (progress) => {
        options?.onProgress?.(i + 1, total, progress);
      },
    });
    results.push(result);
  }

  return results;
};

// Combine multiple OCR results
export const combineOCRResults = (results: OCRResult[]): string => {
  return results.map((r) => r.text).join('\n\n--- Page Break ---\n\n');
};

// Get OCR status/availability
export const getOCRStatus = async (): Promise<{
  tesseractAvailable: boolean;
  cloudVisionAvailable: boolean;
  currentProvider: OCRProvider;
}> => {
  const cloudAvailable = await isCloudVisionConfigured();

  return {
    tesseractAvailable: true, // Always available (JavaScript-based)
    cloudVisionAvailable: cloudAvailable,
    currentProvider: currentConfig.provider,
  };
};

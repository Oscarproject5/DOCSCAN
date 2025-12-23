import { createWorker, Worker, RecognizeResult } from 'tesseract.js';
import { OCRResult, OCRBlock, OCRProgress } from '../types';

// Tesseract worker instance
let tesseractWorker: Worker | null = null;

// Initialize Tesseract worker
export const initTesseract = async (language: string = 'eng'): Promise<Worker> => {
  if (tesseractWorker) {
    return tesseractWorker;
  }

  tesseractWorker = await createWorker(language, 1, {
    logger: (m) => {
      // Progress logging can be used for UI updates
      if (m.status === 'recognizing text') {
        console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
      }
    },
  });

  return tesseractWorker;
};

// Terminate Tesseract worker
export const terminateTesseract = async (): Promise<void> => {
  if (tesseractWorker) {
    await tesseractWorker.terminate();
    tesseractWorker = null;
  }
};

// Perform OCR with Tesseract.js
export const performOCR = async (
  imageUri: string,
  language: string = 'eng',
  onProgress?: (progress: OCRProgress) => void
): Promise<OCRResult> => {
  try {
    onProgress?.({
      status: 'loading',
      progress: 0,
      message: 'Initializing OCR engine...',
    });

    // Map common language codes to Tesseract codes
    const tesseractLang = mapLanguageCode(language);

    // Create or get worker
    const worker = await createWorker(tesseractLang, 1, {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          onProgress?.({
            status: 'recognizing',
            progress: m.progress,
            message: `Recognizing text... ${Math.round(m.progress * 100)}%`,
          });
        } else if (m.status === 'loading language traineddata') {
          onProgress?.({
            status: 'loading',
            progress: m.progress * 0.5,
            message: 'Loading language data...',
          });
        }
      },
    });

    onProgress?.({
      status: 'recognizing',
      progress: 0.1,
      message: 'Starting text recognition...',
    });

    // Perform recognition
    const result: RecognizeResult = await worker.recognize(imageUri);

    // Convert Tesseract result to our format
    const ocrResult = convertTesseractResult(result, language);

    // Terminate worker to free resources
    await worker.terminate();

    onProgress?.({
      status: 'complete',
      progress: 1,
      message: 'OCR complete!',
    });

    return ocrResult;
  } catch (error) {
    console.error('Tesseract OCR error:', error);
    onProgress?.({
      status: 'error',
      progress: 0,
      message: 'OCR failed. Please try again.',
    });

    throw error;
  }
};

// Convert Tesseract result to our OCR result format
const convertTesseractResult = (
  result: RecognizeResult,
  language: string
): OCRResult => {
  const blocks: OCRBlock[] = [];

  // Extract blocks from Tesseract result
  if (result.data.blocks) {
    for (const block of result.data.blocks) {
      if (block.text && block.text.trim()) {
        blocks.push({
          text: block.text.trim(),
          boundingBox: {
            x: block.bbox.x0,
            y: block.bbox.y0,
            width: block.bbox.x1 - block.bbox.x0,
            height: block.bbox.y1 - block.bbox.y0,
          },
          confidence: block.confidence / 100,
        });
      }
    }
  }

  return {
    text: result.data.text || '',
    confidence: result.data.confidence / 100,
    language,
    blocks,
  };
};

// Map common language codes to Tesseract language codes
const mapLanguageCode = (code: string): string => {
  const languageMap: Record<string, string> = {
    en: 'eng',
    es: 'spa',
    fr: 'fra',
    de: 'deu',
    it: 'ita',
    pt: 'por',
    ja: 'jpn',
    ko: 'kor',
    zh: 'chi_sim',
    'zh-TW': 'chi_tra',
    ar: 'ara',
    hi: 'hin',
    ru: 'rus',
    nl: 'nld',
    pl: 'pol',
    tr: 'tur',
    // Add more mappings as needed
  };

  return languageMap[code] || code;
};

// Supported languages for OCR
export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', tesseract: 'eng' },
  { code: 'es', name: 'Spanish', tesseract: 'spa' },
  { code: 'fr', name: 'French', tesseract: 'fra' },
  { code: 'de', name: 'German', tesseract: 'deu' },
  { code: 'it', name: 'Italian', tesseract: 'ita' },
  { code: 'pt', name: 'Portuguese', tesseract: 'por' },
  { code: 'ja', name: 'Japanese', tesseract: 'jpn' },
  { code: 'ko', name: 'Korean', tesseract: 'kor' },
  { code: 'zh', name: 'Chinese (Simplified)', tesseract: 'chi_sim' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', tesseract: 'chi_tra' },
  { code: 'ar', name: 'Arabic', tesseract: 'ara' },
  { code: 'hi', name: 'Hindi', tesseract: 'hin' },
  { code: 'ru', name: 'Russian', tesseract: 'rus' },
  { code: 'nl', name: 'Dutch', tesseract: 'nld' },
  { code: 'pl', name: 'Polish', tesseract: 'pol' },
  { code: 'tr', name: 'Turkish', tesseract: 'tur' },
];

// Extract text from OCR result
export const extractTextFromResult = (result: OCRResult): string => {
  return result.text;
};

// Get text blocks with positions
export const getTextBlocks = (result: OCRResult): OCRBlock[] => {
  return result.blocks;
};

// Search within OCR text
export const searchInOCRText = (
  text: string,
  query: string
): { found: boolean; matches: number; positions: number[] } => {
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const positions: number[] = [];
  let pos = 0;

  while ((pos = lowerText.indexOf(lowerQuery, pos)) !== -1) {
    positions.push(pos);
    pos += lowerQuery.length;
  }

  return {
    found: positions.length > 0,
    matches: positions.length,
    positions,
  };
};

// Check if OCR result has low confidence (might need cloud fallback)
export const needsCloudFallback = (
  result: OCRResult,
  threshold: number = 0.7
): boolean => {
  return result.confidence < threshold || result.text.trim().length < 10;
};

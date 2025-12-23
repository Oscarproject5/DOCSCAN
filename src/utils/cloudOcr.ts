import * as SecureStore from 'expo-secure-store';
import { readAsStringAsync, EncodingType } from 'expo-file-system';
import { OCRResult, OCRBlock, OCRProgress } from '../types';

const CLOUD_VISION_API_KEY_STORAGE = 'cloud_vision_api_key';
const CLOUD_VISION_API_URL = 'https://vision.googleapis.com/v1/images:annotate';

// Store API key securely
export const setCloudVisionApiKey = async (apiKey: string): Promise<void> => {
  await SecureStore.setItemAsync(CLOUD_VISION_API_KEY_STORAGE, apiKey);
};

// Get stored API key
export const getCloudVisionApiKey = async (): Promise<string | null> => {
  return await SecureStore.getItemAsync(CLOUD_VISION_API_KEY_STORAGE);
};

// Remove stored API key
export const removeCloudVisionApiKey = async (): Promise<void> => {
  await SecureStore.deleteItemAsync(CLOUD_VISION_API_KEY_STORAGE);
};

// Check if Cloud Vision is configured
export const isCloudVisionConfigured = async (): Promise<boolean> => {
  const apiKey = await getCloudVisionApiKey();
  return !!apiKey && apiKey.length > 0;
};

// Perform OCR using Google Cloud Vision API
export const performCloudOCR = async (
  imageUri: string,
  language: string = 'en',
  onProgress?: (progress: OCRProgress) => void
): Promise<OCRResult> => {
  try {
    onProgress?.({
      status: 'loading',
      progress: 0,
      message: 'Preparing image for cloud OCR...',
    });

    // Get API key
    const apiKey = await getCloudVisionApiKey();
    if (!apiKey) {
      throw new Error('Cloud Vision API key not configured');
    }

    // Read image and convert to base64
    onProgress?.({
      status: 'loading',
      progress: 0.2,
      message: 'Encoding image...',
    });

    const base64Image = await readAsStringAsync(imageUri, {
      encoding: EncodingType.Base64,
    });

    onProgress?.({
      status: 'recognizing',
      progress: 0.4,
      message: 'Sending to Cloud Vision...',
    });

    // Prepare request body
    const requestBody = {
      requests: [
        {
          image: {
            content: base64Image,
          },
          features: [
            {
              type: 'DOCUMENT_TEXT_DETECTION',
              maxResults: 50,
            },
          ],
          imageContext: {
            languageHints: [language],
          },
        },
      ],
    };

    // Make API request
    const response = await fetch(`${CLOUD_VISION_API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    onProgress?.({
      status: 'recognizing',
      progress: 0.8,
      message: 'Processing response...',
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        errorData.error?.message || `Cloud Vision API error: ${response.status}`
      );
    }

    const data = await response.json();

    // Convert Cloud Vision response to our format
    const ocrResult = convertCloudVisionResult(data, language);

    onProgress?.({
      status: 'complete',
      progress: 1,
      message: 'Cloud OCR complete!',
    });

    return ocrResult;
  } catch (error: any) {
    console.error('Cloud Vision OCR error:', error);
    onProgress?.({
      status: 'error',
      progress: 0,
      message: error.message || 'Cloud OCR failed',
    });

    throw error;
  }
};

// Convert Cloud Vision response to our OCR result format
const convertCloudVisionResult = (
  data: any,
  language: string
): OCRResult => {
  const blocks: OCRBlock[] = [];
  let fullText = '';
  let totalConfidence = 0;
  let blockCount = 0;

  if (data.responses && data.responses[0]) {
    const response = data.responses[0];

    // Get full text annotation
    if (response.fullTextAnnotation) {
      fullText = response.fullTextAnnotation.text || '';

      // Extract blocks with bounding boxes
      if (response.fullTextAnnotation.pages) {
        for (const page of response.fullTextAnnotation.pages) {
          if (page.blocks) {
            for (const block of page.blocks) {
              // Get block text by combining paragraphs
              let blockText = '';
              let blockConfidence = 0;
              let wordCount = 0;

              if (block.paragraphs) {
                for (const paragraph of block.paragraphs) {
                  if (paragraph.words) {
                    for (const word of paragraph.words) {
                      if (word.symbols) {
                        for (const symbol of word.symbols) {
                          blockText += symbol.text || '';
                          if (symbol.confidence !== undefined) {
                            blockConfidence += symbol.confidence;
                            wordCount++;
                          }
                        }
                        blockText += ' ';
                      }
                    }
                    blockText += '\n';
                  }
                }
              }

              if (blockText.trim() && block.boundingBox?.vertices) {
                const vertices = block.boundingBox.vertices;
                const x = Math.min(
                  vertices[0]?.x || 0,
                  vertices[3]?.x || 0
                );
                const y = Math.min(
                  vertices[0]?.y || 0,
                  vertices[1]?.y || 0
                );
                const width = Math.max(
                  (vertices[1]?.x || 0) - x,
                  (vertices[2]?.x || 0) - x
                );
                const height = Math.max(
                  (vertices[2]?.y || 0) - y,
                  (vertices[3]?.y || 0) - y
                );

                const avgConfidence = wordCount > 0 ? blockConfidence / wordCount : 0.9;
                totalConfidence += avgConfidence;
                blockCount++;

                blocks.push({
                  text: blockText.trim(),
                  boundingBox: { x, y, width, height },
                  confidence: avgConfidence,
                });
              }
            }
          }
        }
      }
    } else if (response.textAnnotations && response.textAnnotations.length > 0) {
      // Fallback to simple text annotations
      fullText = response.textAnnotations[0].description || '';

      // Use individual text annotations as blocks
      for (let i = 1; i < response.textAnnotations.length; i++) {
        const annotation = response.textAnnotations[i];
        if (annotation.description && annotation.boundingPoly?.vertices) {
          const vertices = annotation.boundingPoly.vertices;
          const x = Math.min(vertices[0]?.x || 0, vertices[3]?.x || 0);
          const y = Math.min(vertices[0]?.y || 0, vertices[1]?.y || 0);
          const width = Math.max(
            (vertices[1]?.x || 0) - x,
            (vertices[2]?.x || 0) - x
          );
          const height = Math.max(
            (vertices[2]?.y || 0) - y,
            (vertices[3]?.y || 0) - y
          );

          blocks.push({
            text: annotation.description,
            boundingBox: { x, y, width, height },
            confidence: 0.95, // Cloud Vision doesn't provide per-word confidence in simple mode
          });

          totalConfidence += 0.95;
          blockCount++;
        }
      }
    }
  }

  const avgConfidence = blockCount > 0 ? totalConfidence / blockCount : 0;

  return {
    text: fullText,
    confidence: avgConfidence,
    language,
    blocks,
  };
};

// Validate API key by making a test request
export const validateCloudVisionApiKey = async (apiKey: string): Promise<boolean> => {
  try {
    // Create a minimal test request with a small image
    const testImage = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const requestBody = {
      requests: [
        {
          image: {
            content: testImage,
          },
          features: [
            {
              type: 'TEXT_DETECTION',
              maxResults: 1,
            },
          ],
        },
      ],
    };

    const response = await fetch(`${CLOUD_VISION_API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    // 200 means valid, even if no text was detected
    return response.ok;
  } catch (error) {
    console.error('API key validation error:', error);
    return false;
  }
};

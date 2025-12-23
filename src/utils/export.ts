import {
  cacheDirectory,
  getInfoAsync,
  makeDirectoryAsync,
  moveAsync,
  copyAsync,
  writeAsStringAsync,
  deleteAsync,
  EncodingType,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as MediaLibrary from 'expo-media-library';
import { Document, ExportFormat, ExportQuality, ExportOptions } from '../types';
import { getCompressQuality } from './imageProcessing';

const EXPORT_DIR = (cacheDirectory || '') + 'exports/';

// Ensure export directory exists
const ensureExportDirExists = async (): Promise<void> => {
  const dirInfo = await getInfoAsync(EXPORT_DIR);
  if (!dirInfo.exists) {
    await makeDirectoryAsync(EXPORT_DIR, { intermediates: true });
  }
};

// Generate HTML for PDF creation with searchable text overlay
const generatePDFHtml = (
  document: Document,
  includeOcr: boolean = false,
  highQuality: boolean = true
): string => {
  const pages = document.pages
    .map(
      (page, index) => `
    <div class="page" style="page-break-after: ${index < document.pages.length - 1 ? 'always' : 'auto'};">
      <div class="page-content">
        <img src="${page.uri}" style="max-width: 100%; max-height: 100%; object-fit: contain;" />
        ${
          includeOcr && page.ocrText
            ? `<div class="ocr-layer">
                <span class="ocr-text">${escapeHtml(page.ocrText)}</span>
              </div>`
            : ''
        }
      </div>
    </div>
  `
    )
    .join('');

  // Include document metadata
  const metadata = `
    <meta name="title" content="${escapeHtml(document.name)}">
    <meta name="creator" content="DocScanner Pro">
    <meta name="created" content="${new Date(document.createdAt).toISOString()}">
  `;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        ${metadata}
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            background: #fff;
          }
          .page {
            width: 100%;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            position: relative;
            padding: ${highQuality ? '0' : '10px'};
          }
          .page-content {
            position: relative;
            width: 100%;
            height: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
          }
          img {
            max-width: 100%;
            max-height: 100%;
            ${highQuality ? 'image-rendering: high-quality;' : ''}
          }
          .ocr-layer {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            overflow: hidden;
          }
          .ocr-text {
            /* Hidden but searchable text */
            position: absolute;
            color: transparent;
            font-size: 1px;
            line-height: 1;
            white-space: pre-wrap;
            user-select: text;
            -webkit-user-select: text;
          }
        </style>
      </head>
      <body>
        ${pages}
      </body>
    </html>
  `;
};

// Escape HTML special characters
const escapeHtml = (text: string): string => {
  const htmlEntities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, (char) => htmlEntities[char] || char);
};

// Export document as PDF
export const exportAsPDF = async (
  document: Document,
  options: ExportOptions
): Promise<string> => {
  await ensureExportDirExists();

  const highQuality = options.quality === 'high' || options.quality === 'maximum';
  const html = generatePDFHtml(document, options.includeOcr, highQuality);

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  const filename = `${document.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  const destPath = `${EXPORT_DIR}${filename}`;

  await moveAsync({ from: uri, to: destPath });
  return destPath;
};

// Export document as searchable PDF (with OCR text embedded)
export const exportAsSearchablePDF = async (
  document: Document,
  quality: ExportQuality = 'high'
): Promise<string> => {
  return exportAsPDF(document, {
    format: 'pdf',
    quality,
    includeOcr: true,
  });
};

// Export document as images (JPEG/PNG)
export const exportAsImages = async (
  document: Document,
  format: 'jpeg' | 'png',
  quality: ExportQuality
): Promise<string[]> => {
  await ensureExportDirExists();

  const paths: string[] = [];
  const compress = getCompressQuality(quality);

  for (let i = 0; i < document.pages.length; i++) {
    const page = document.pages[i];
    const filename = `${document.name.replace(/[^a-zA-Z0-9]/g, '_')}_page${i + 1}.${format}`;
    const destPath = `${EXPORT_DIR}${filename}`;

    await copyAsync({ from: page.uri, to: destPath });
    paths.push(destPath);
  }

  return paths;
};

// Export OCR text as TXT file
export const exportAsText = async (document: Document): Promise<string> => {
  await ensureExportDirExists();

  const text = document.pages
    .map((page, index) => {
      const pageHeader = `--- Page ${index + 1} ---\n\n`;
      return pageHeader + (page.ocrText || '[No text extracted]');
    })
    .join('\n\n');

  const filename = `${document.name.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
  const destPath = `${EXPORT_DIR}${filename}`;

  await writeAsStringAsync(destPath, text, {
    encoding: EncodingType.UTF8,
  });

  return destPath;
};

// Share file using system share dialog
export const shareFile = async (filePath: string): Promise<void> => {
  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(filePath, {
      mimeType: getMimeType(filePath),
      dialogTitle: 'Share Document',
    });
  } else {
    throw new Error('Sharing is not available on this device');
  }
};

// Share multiple files
export const shareMultipleFiles = async (filePaths: string[]): Promise<void> => {
  // Note: expo-sharing doesn't support multiple files directly
  // For multiple files, you'd typically create a zip or share one at a time
  if (filePaths.length === 1) {
    await shareFile(filePaths[0]);
  } else {
    // Share the first file (in production, consider creating a zip)
    await shareFile(filePaths[0]);
  }
};

// Save to device's media library
export const saveToMediaLibrary = async (filePath: string): Promise<string> => {
  const { status } = await MediaLibrary.requestPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Media library permission not granted');
  }

  const asset = await MediaLibrary.createAssetAsync(filePath);
  return asset.uri;
};

// Get MIME type from file path
const getMimeType = (filePath: string): string => {
  const extension = filePath.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    txt: 'text/plain',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
};

// Clean up export cache
export const cleanExportCache = async (): Promise<void> => {
  try {
    const dirInfo = await getInfoAsync(EXPORT_DIR);
    if (dirInfo.exists) {
      await deleteAsync(EXPORT_DIR, { idempotent: true });
    }
  } catch (error) {
    console.error('Error cleaning export cache:', error);
  }
};

// Get estimated file size for export
export const getEstimatedFileSize = (
  pageCount: number,
  format: ExportFormat,
  quality: ExportQuality
): string => {
  // Rough estimates based on typical document sizes
  const baseSize: Record<ExportFormat, number> = {
    pdf: 500, // KB per page
    jpeg: 300,
    png: 800,
    docx: 100,
    txt: 5,
  };

  const qualityMultiplier: Record<ExportQuality, number> = {
    low: 0.3,
    medium: 0.6,
    high: 1,
    maximum: 1.5,
  };

  const estimatedKB =
    baseSize[format] * pageCount * qualityMultiplier[quality];

  if (estimatedKB < 1024) {
    return `~${Math.round(estimatedKB)} KB`;
  }
  return `~${(estimatedKB / 1024).toFixed(1)} MB`;
};

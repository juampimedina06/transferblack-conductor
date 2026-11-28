import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_UPLOAD_IMAGE_WIDTH = 1600;
const UPLOAD_JPEG_QUALITY = 0.72;

export interface CompressedUploadFile {
  uri: string;
  mimeType: string;
  filename: string;
}

/**
 * Resizes and compresses image files before uploading to prevent 413 errors and slow 4G uploads.
 * Non-image files (e.g., PDFs) or failed manipulations fall back safely to the original file.
 */
export async function compressImageForUpload(
  fileUri: string,
  mimeType: string
): Promise<CompressedUploadFile> {
  const originalFilename = fileUri.split('/').pop() || 'upload.jpg';

  if (!mimeType.toLowerCase().startsWith('image/')) {
    return { uri: fileUri, mimeType, filename: originalFilename };
  }

  try {
    const context = ImageManipulator.manipulate(fileUri);
    context.resize({ width: MAX_UPLOAD_IMAGE_WIDTH });
    const imageRef = await context.renderAsync();
    const result = await imageRef.saveAsync({
      compress: UPLOAD_JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });

    const baseName = originalFilename.replace(/\.[^/.]+$/, '') || 'document';
    return {
      uri: result.uri,
      mimeType: 'image/jpeg',
      filename: `${baseName}.jpg`,
    };
  } catch {
    return { uri: fileUri, mimeType, filename: originalFilename };
  }
}

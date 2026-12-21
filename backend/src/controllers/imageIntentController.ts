import { Request, Response } from 'express';
import path from 'path';
import { logger } from '../config/logger';
import { UnsupportedImageError } from '../errors';
import { detectImageMagic } from '../services/fileMagic';
import { checkImageAcceptance } from '../services/imageAcceptance';
import { imageIntentService } from '../services/imageIntentService';
import { tempImageStore } from '../services/tempImageStore';

/**
 * POST /api/image-intent — image (multipart field `image`) -> shopping intent.
 * Validates binary magic bytes before writing to a temp file under a verified
 * extension, extracts intent/categories via Gemini Vision, and always deletes
 * the temp file in `finally`.
 */
export async function processImageIntent(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file || !file.buffer) {
    throw new UnsupportedImageError('No image file was provided.');
  }

  const detected = detectImageMagic(file.buffer);
  if (!detected) {
    throw new UnsupportedImageError('Invalid or corrupted image file. Use JPEG, PNG, WebP, HEIC, or AVIF.');
  }

  const acceptance = checkImageAcceptance(detected.mimeType, file.size);
  if (!acceptance.accepted) {
    throw new UnsupportedImageError(acceptance.message);
  }

  const tempPath = await tempImageStore.writeBuffer(file.buffer, detected.ext);
  logger.info('image_intent_upload_verified', {
    event: 'image_intent',
    file: path.basename(tempPath),
    mimeType: detected.mimeType,
    sizeBytes: file.size,
  });

  try {
    const result = await imageIntentService.extract(tempPath, detected.mimeType);
    res.json(result);
  } finally {
    await tempImageStore.remove(tempPath);
  }
}

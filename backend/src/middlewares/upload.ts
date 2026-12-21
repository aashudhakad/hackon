import multer from 'multer';
import { env } from '../config/env';
import { InvalidAudioError, UnsupportedImageError } from '../errors';
import { SUPPORTED_IMAGE_TYPES, SupportedImageType } from '../services/imageAcceptance';

const SUPPORTED_AUDIO_MIME_PREFIXES = [
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
];

function isAllowedAudioMime(mime: string): boolean {
  const lower = mime.toLowerCase().split(';')[0].trim();
  return SUPPORTED_AUDIO_MIME_PREFIXES.includes(lower);
}

/**
 * In-memory upload config for images (vision and image-intent).
 * Keeps uploads off disk until magic bytes are verified in the controller.
 * Size cap matches frontend (5 MB via env.limits.maxImageBytes).
 */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.limits.maxImageBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (SUPPORTED_IMAGE_TYPES.includes(file.mimetype as SupportedImageType)) {
      cb(null, true);
    } else {
      cb(new UnsupportedImageError('Supported image formats are JPEG, PNG, WebP, HEIC, and AVIF (max 5 MB).'));
    }
  },
});

export const imageIntentUpload = imageUpload;

export const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.limits.maxAudioBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isAllowedAudioMime(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new InvalidAudioError('Unsupported audio format.', 'INVALID_AUDIO'));
    }
  },
});

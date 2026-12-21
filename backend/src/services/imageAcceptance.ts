import { env } from '../config/env';

/**
 * Image acceptance validation.
 * Supports JPEG, PNG, WebP, HEIC/HEIF, and AVIF up to 5 MB.
 */
export const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
] as const;

export type SupportedImageType = (typeof SUPPORTED_IMAGE_TYPES)[number];

export interface ImageAcceptance {
  accepted: boolean;
  reason?: 'format' | 'size';
  message?: string;
}

export function checkImageAcceptance(mimeType: string, sizeBytes: number): ImageAcceptance {
  if (!SUPPORTED_IMAGE_TYPES.includes(mimeType as SupportedImageType)) {
    return {
      accepted: false,
      reason: 'format',
      message: 'Supported image formats are JPEG, PNG, WebP, HEIC, and AVIF (max 5 MB).',
    };
  }
  if (sizeBytes <= 0 || sizeBytes > env.limits.maxImageBytes) {
    return {
      accepted: false,
      reason: 'size',
      message: 'Image must be non-empty and up to 5 MB.',
    };
  }
  return { accepted: true };
}

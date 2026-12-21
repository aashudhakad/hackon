/**
 * Binary magic-byte inspection for uploaded images and audio clips.
 * Prevents attackers from bypassing format checks by spoofing `Content-Type`
 * headers or filename extensions.
 */

export interface DetectedFileType {
  mimeType: string;
  ext: string;
}

const FTYP_IMAGE_BRANDS: Record<string, DetectedFileType> = {
  heic: { mimeType: 'image/heic', ext: '.heic' },
  heix: { mimeType: 'image/heic', ext: '.heic' },
  hevc: { mimeType: 'image/heic', ext: '.heic' },
  hevx: { mimeType: 'image/heic', ext: '.heic' },
  heim: { mimeType: 'image/heif', ext: '.heif' },
  heis: { mimeType: 'image/heif', ext: '.heif' },
  mif1: { mimeType: 'image/heif', ext: '.heif' },
  msf1: { mimeType: 'image/heif', ext: '.heif' },
  avif: { mimeType: 'image/avif', ext: '.avif' },
  avis: { mimeType: 'image/avif', ext: '.avif' },
};

const FTYP_AUDIO_BRANDS = new Set(['M4A ', 'M4B ', 'mp41', 'mp42', 'isom', 'iso2', 'qt  ']);

/** Detects JPEG, PNG, WebP, HEIC/HEIF, or AVIF from leading file bytes. */
export function detectImageMagic(buf: Buffer): DetectedFileType | null {
  if (!buf || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: '.png' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: '.webp' };
  }

  // ISO BMFF (HEIC/HEIF/AVIF): ....ftyp<brand>
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    return FTYP_IMAGE_BRANDS[brand] ?? null;
  }

  return null;
}

/** Detects WebM, OGG, MP3, WAV, or M4A/MP4 audio from leading file bytes. */
export function detectAudioMagic(buf: Buffer): DetectedFileType | null {
  if (!buf || buf.length < 12) return null;

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mimeType: 'audio/webm', ext: '.webm' };
  }

  // OGG: "OggS"
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'audio/ogg', ext: '.ogg' };
  }

  // WAV: RIFF....WAVE
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { mimeType: 'audio/wav', ext: '.wav' };
  }

  // MP3: "ID3" tag or MPEG frame sync (0xFF followed by 0xE0 mask)
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return { mimeType: 'audio/mpeg', ext: '.mp3' };
  }

  // M4A / MP4 audio: ....ftyp<brand>
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (FTYP_AUDIO_BRANDS.has(brand)) {
      return { mimeType: 'audio/mp4', ext: '.m4a' };
    }
  }

  return null;
}

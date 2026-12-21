import { env } from '../config/env';

/**
 * Audio clip acceptance bounds (Task 11.1).
 *
 * Property 28 (Requirements 13.7, 13.18, 13.20): a clip is accepted for
 * recognition if and only if its duration is > 1s AND its size is <= 10 MB.
 * Otherwise it is discarded with the corresponding message:
 *  - too-short / empty  -> "no audio" message (record again)
 *  - oversize (>10 MB)  -> "oversize" message (record again)
 */
const MIN_DURATION_MS = 1000;
const MAX_DURATION_MS = 60_000;

export interface AudioAcceptance {
  accepted: boolean;
  reason?: 'no-audio' | 'oversize' | 'duration';
  message?: string;
}

export function checkAudioAcceptance(durationMs: number, sizeBytes: number): AudioAcceptance {
  if (sizeBytes > env.limits.maxAudioBytes) {
    return {
      accepted: false,
      reason: 'oversize',
      message: 'The recording exceeded the maximum allowed size of 10 MB. Please record again.',
    };
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > MAX_DURATION_MS) {
    return {
      accepted: false,
      reason: 'duration',
      message: 'Recording duration must be between 1 and 60 seconds.',
    };
  }
  if (durationMs <= MIN_DURATION_MS) {
    return {
      accepted: false,
      reason: 'no-audio',
      message: 'No audio was captured. Please record again.',
    };
  }
  return { accepted: true };
}

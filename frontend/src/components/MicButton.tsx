'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

const MAX_DURATION_MS = 60_000;
const MAX_BYTES = 10 * 1024 * 1024;
const CHAR_CAP = 200;

interface MicButtonProps {
  onRecognized: (text: string) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

/** Normalizes recognized text the way the backend does (trim + cap to 200). */
function prepare(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, CHAR_CAP);
}

// Minimal typing for the Web Speech API (not in TS DOM lib by default).
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getRecognizer(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
      .webkitSpeechRecognition;
  return ctor ? new ctor() : null;
}

type Status = 'idle' | 'recording' | 'processing';

/**
 * MicButton + Voice capture.
 * Uses the browser SpeechRecognition API when available; otherwise records via
 * MediaRecorder and posts the clip to `/api/audio-intent`.
 */
export function MicButton({ onRecognized, onError, disabled }: MicButtonProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [elapsed, setElapsed] = useState(0);

  const statusRef = useRef<Status>('idle');
  const mountedRef = useRef(true);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateStatus = (next: Status) => {
    statusRef.current = next;
    if (mountedRef.current) setStatus(next);
  };

  const clearTimers = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (autoStopRef.current) clearTimeout(autoStopRef.current);
    timerRef.current = null;
    autoStopRef.current = null;
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();

      if (recognizerRef.current) {
        recognizerRef.current.onresult = null;
        recognizerRef.current.onerror = null;
        recognizerRef.current.onend = null;
        try {
          if (recognizerRef.current.abort) recognizerRef.current.abort();
          else recognizerRef.current.stop();
        } catch {
          // Ignore stop/abort errors on unmount.
        }
        recognizerRef.current = null;
      }

      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onstop = null;
        try {
          if (mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }
        } catch {
          // Ignore recorder stop errors on unmount.
        }
        mediaRecorderRef.current = null;
      }

      stopStream();
    };
  }, []);

  const handleResult = (text: string) => {
    const prepared = prepare(text);
    updateStatus('idle');
    if (prepared === null) {
      if (mountedRef.current) {
        onError('No speech was recognized. Please record again or type your request.');
      }
      return;
    }
    if (mountedRef.current) onRecognized(prepared);
  };

  const startTimers = (onAutoStop: () => void) => {
    startedAtRef.current = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => {
      if (mountedRef.current) {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 250);
    autoStopRef.current = setTimeout(onAutoStop, MAX_DURATION_MS);
  };

  // --- Client recognizer path ---
  const startClientRecognition = (recognizer: SpeechRecognitionLike) => {
    recognizerRef.current = recognizer;
    recognizer.lang = 'en-US';
    recognizer.interimResults = false;
    recognizer.maxAlternatives = 1;

    recognizer.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript ?? '';
      clearTimers();
      recognizerRef.current = null;
      handleResult(transcript);
    };
    recognizer.onerror = (e) => {
      clearTimers();
      recognizerRef.current = null;
      updateStatus('idle');
      if (!mountedRef.current || e.error === 'aborted') return;
      onError(
        e.error === 'no-speech'
          ? 'No speech was recognized. Please record again or type your request.'
          : 'Audio could not be transcribed. Please record again or type your request.',
      );
    };
    recognizer.onend = () => {
      clearTimers();
      recognizerRef.current = null;
      if (statusRef.current === 'recording') {
        updateStatus('idle');
      }
    };

    updateStatus('recording');
    startTimers(() => recognizer.stop());
    recognizer.start();
  };

  // --- Server fallback path ---
  const startMediaRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!mountedRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    streamRef.current = stream;
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      const durationMs = Date.now() - startedAtRef.current;
      stopStream();
      mediaRecorderRef.current = null;
      if (!mountedRef.current) return;

      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });

      if (durationMs <= 1000) {
        updateStatus('idle');
        onError('No audio was captured. Please record again.');
        return;
      }
      if (blob.size > MAX_BYTES) {
        updateStatus('idle');
        onError('The recording exceeded the maximum allowed size. Please record again.');
        return;
      }

      updateStatus('processing');
      try {
        const { recognizedText } = await api.audioIntent(blob, durationMs);
        handleResult(recognizedText);
      } catch (err) {
        updateStatus('idle');
        if (mountedRef.current) {
          onError(err instanceof Error ? err.message : 'Audio could not be processed.');
        }
      }
    };

    updateStatus('recording');
    startTimers(() => stopRecording());
    recorder.start();
  };

  const startRecording = async () => {
    try {
      const recognizer = getRecognizer();
      if (recognizer) {
        startClientRecognition(recognizer);
      } else {
        await startMediaRecording();
      }
    } catch {
      updateStatus('idle');
      if (mountedRef.current) {
        onError('Microphone access is required for voice input.');
      }
    }
  };

  const stopRecording = () => {
    clearTimers();
    if (recognizerRef.current) {
      try {
        recognizerRef.current.stop();
      } catch {
        updateStatus('idle');
      }
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleClick = () => {
    if (statusRef.current === 'recording') stopRecording();
    else if (statusRef.current === 'idle') void startRecording();
  };

  const isBusy = status !== 'idle';

  return (
    <button
      type="button"
      disabled={disabled || status === 'processing'}
      onClick={handleClick}
      title="Speak your request"
      aria-label={status === 'recording' ? 'Stop recording' : 'Start voice input'}
      className={`flex items-center gap-1 rounded-xl p-2.5 transition disabled:opacity-40 sm:p-3 ${
        status === 'recording'
          ? 'bg-red-50 text-red-600'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      {status === 'processing' ? (
        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[var(--accent)]" />
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4" />
        </svg>
      )}
      {status === 'recording' && <span className="text-xs font-medium tabular-nums">{elapsed}s</span>}
      {isBusy && <span className="sr-only">recording or processing</span>}
    </button>
  );
}

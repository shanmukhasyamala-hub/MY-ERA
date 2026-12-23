import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceRecorderStatus = 'idle' | 'recording' | 'paused';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface UseVoiceNoteRecorderOptions {
  lang?: string;
  /** Returns current text value so start/resume seamlessly appends without overwriting. */
  getCurrentText: () => string;
  /** Called continuously with the combined draft text for the active note. */
  onTextChange: (nextText: string) => void;
  /** Called when the user explicitly clicks Stop & Save with the complete transcript. */
  onSave?: (finalText: string) => void | Promise<void>;
  /** Called when the user clicks Discard to revert/clear the current voice draft. */
  onDiscard?: (restoredText: string) => void;
  /** Optional notification callback for unsupported browser / mic errors. */
  onUnavailable?: (title: string, message: string) => void;
}

export function formatVoiceDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function joinSegments(...parts: string[]): string {
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' ');
}

export function useVoiceNoteRecorder(options: UseVoiceNoteRecorderOptions) {
  const {
    lang = 'en-US',
    getCurrentText,
    onTextChange,
    onSave,
    onDiscard,
    onUnavailable,
  } = options;

  const [status, setStatus] = useState<VoiceRecorderStatus>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimText, setInterimText] = useState('');

  const statusRef = useRef<VoiceRecorderStatus>('idle');
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const restartTimerRef = useRef<number | null>(null);

  // Text buffering refs so pauses NEVER split or duplicate the note
  const preSessionTextRef = useRef('');
  const segmentBaseRef = useRef('');
  const segmentFinalRef = useRef('');
  const latestInterimRef = useRef('');

  // Keep latest callbacks in refs so long sessions never capture stale closures
  const callbacksRef = useRef({
    getCurrentText,
    onTextChange,
    onSave,
    onDiscard,
    onUnavailable,
    lang,
  });
  callbacksRef.current = {
    getCurrentText,
    onTextChange,
    onSave,
    onDiscard,
    onUnavailable,
    lang,
  };

  // Accurate elapsed timer: ticks ONLY while actively recording, freezes on pause
  useEffect(() => {
    if (status !== 'recording') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const clearRestartTimer = () => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  };

  const stopRecognitionOnly = useCallback(() => {
    clearRestartTimer();
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort?.();
        } catch {
          // ignore
        }
      }
    }
  }, []);

  const teardownMediaRecorder = useCallback(() => {
    const mr = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        // ignore
      }
    }
    const stream = mediaStreamRef.current;
    mediaStreamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
    }
    audioChunksRef.current = [];
  }, []);

  const launchRecognition = useCallback((): boolean => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return false;

    stopRecognitionOnly();

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = callbacksRef.current.lang || 'en-US';

      rec.onresult = (ev) => {
        if (statusRef.current !== 'recording') return;
        let newlyFinalized = '';
        let liveInterim = '';

        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            newlyFinalized += text;
          } else {
            liveInterim += text;
          }
        }

        if (newlyFinalized.trim()) {
          segmentFinalRef.current = joinSegments(segmentFinalRef.current, newlyFinalized);
        }
        latestInterimRef.current = liveInterim.trim();
        setInterimText(latestInterimRef.current);

        const combined = joinSegments(
          segmentBaseRef.current,
          segmentFinalRef.current,
          latestInterimRef.current
        );
        callbacksRef.current.onTextChange(combined);
      };

      rec.onerror = (ev) => {
        // Ignore harmless silence/no-speech errors while recording — onend will seamlessly restart
        if (
          ev?.error === 'no-speech' ||
          ev?.error === 'aborted' ||
          statusRef.current !== 'recording'
        ) {
          return;
        }
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          statusRef.current = 'idle';
          setStatus('idle');
          stopRecognitionOnly();
          teardownMediaRecorder();
          callbacksRef.current.onUnavailable?.(
            'Microphone access blocked',
            'Please allow microphone permission in your browser to record voice notes.'
          );
        }
      };

      rec.onend = () => {
        // If user is STILL recording (e.g. brief silence triggered browser auto-end),
        // fold any trailing interim text into the same note and seamlessly restart!
        if (statusRef.current === 'recording') {
          if (latestInterimRef.current) {
            segmentFinalRef.current = joinSegments(
              segmentFinalRef.current,
              latestInterimRef.current
            );
            latestInterimRef.current = '';
            setInterimText('');
          }
          segmentBaseRef.current = joinSegments(
            segmentBaseRef.current,
            segmentFinalRef.current
          );
          segmentFinalRef.current = '';
          callbacksRef.current.onTextChange(segmentBaseRef.current);

          clearRestartTimer();
          restartTimerRef.current = window.setTimeout(() => {
            if (statusRef.current === 'recording') {
              launchRecognition();
            }
          }, 140);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      return true;
    } catch {
      return false;
    }
  }, [stopRecognitionOnly, teardownMediaRecorder]);

  const startMediaRecorderIfAvailable = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (statusRef.current === 'idle') {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      mr.start(1000);
      mediaRecorderRef.current = mr;
      if (statusRef.current === 'paused' && mr.state === 'recording') {
        mr.pause();
      }
    } catch {
      // SpeechRecognition can still operate independently if MediaRecorder is unavailable
    }
  }, []);

  const start = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      callbacksRef.current.onUnavailable?.(
        'Voice dictation unavailable',
        'Your browser does not support Web Speech Recognition. Try Chrome, Edge, or Safari, or type directly.'
      );
      return;
    }

    const current = callbacksRef.current.getCurrentText();
    preSessionTextRef.current = current;
    segmentBaseRef.current = current;
    segmentFinalRef.current = '';
    latestInterimRef.current = '';
    setInterimText('');
    setElapsedSeconds(0);

    statusRef.current = 'recording';
    setStatus('recording');

    const started = launchRecognition();
    if (!started) {
      statusRef.current = 'idle';
      setStatus('idle');
      return;
    }
    void startMediaRecorderIfAvailable();
  }, [launchRecognition, startMediaRecorderIfAvailable]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'recording') return;
    statusRef.current = 'paused';
    setStatus('paused');

    // Fold any interim speech cleanly into the single continuous draft without saving/splitting
    const combined = joinSegments(
      segmentBaseRef.current,
      segmentFinalRef.current,
      latestInterimRef.current
    );
    segmentBaseRef.current = combined;
    segmentFinalRef.current = '';
    latestInterimRef.current = '';
    setInterimText('');
    callbacksRef.current.onTextChange(combined);

    stopRecognitionOnly();
    const mr = mediaRecorderRef.current;
    if (mr && mr.state === 'recording' && typeof mr.pause === 'function') {
      try {
        mr.pause();
      } catch {
        // ignore
      }
    }
  }, [stopRecognitionOnly]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;

    // Sync base with current textarea so any manual edits made while paused are preserved!
    segmentBaseRef.current = callbacksRef.current.getCurrentText();
    segmentFinalRef.current = '';
    latestInterimRef.current = '';
    setInterimText('');

    statusRef.current = 'recording';
    setStatus('recording');

    const mr = mediaRecorderRef.current;
    if (mr && mr.state === 'paused' && typeof mr.resume === 'function') {
      try {
        mr.resume();
      } catch {
        // ignore
      }
    }

    launchRecognition();
  }, [launchRecognition]);

  const stopAndSave = useCallback(async () => {
    if (statusRef.current === 'idle') return;
    const finalCombined =
      statusRef.current === 'recording'
        ? joinSegments(
            segmentBaseRef.current,
            segmentFinalRef.current,
            latestInterimRef.current
          )
        : callbacksRef.current.getCurrentText().trim();

    statusRef.current = 'idle';
    setStatus('idle');
    setElapsedSeconds(0);
    setInterimText('');
    latestInterimRef.current = '';
    segmentFinalRef.current = '';

    stopRecognitionOnly();
    teardownMediaRecorder();

    callbacksRef.current.onTextChange(finalCombined);
    if (finalCombined.trim() && callbacksRef.current.onSave) {
      await callbacksRef.current.onSave(finalCombined.trim());
    }
  }, [stopRecognitionOnly, teardownMediaRecorder]);

  const discard = useCallback(() => {
    statusRef.current = 'idle';
    setStatus('idle');
    setElapsedSeconds(0);
    setInterimText('');
    latestInterimRef.current = '';
    segmentFinalRef.current = '';

    stopRecognitionOnly();
    teardownMediaRecorder();

    const restored = preSessionTextRef.current;
    callbacksRef.current.onTextChange(restored);
    callbacksRef.current.onDiscard?.(restored);
  }, [stopRecognitionOnly, teardownMediaRecorder]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      statusRef.current = 'idle';
      stopRecognitionOnly();
      teardownMediaRecorder();
    };
  }, [stopRecognitionOnly, teardownMediaRecorder]);

  return {
    status,
    isRecording: status === 'recording',
    isPaused: status === 'paused',
    isActive: status !== 'idle',
    elapsedSeconds,
    formattedTime: formatVoiceDuration(elapsedSeconds),
    interimText,
    start,
    pause,
    resume,
    stopAndSave,
    discard,
  };
}

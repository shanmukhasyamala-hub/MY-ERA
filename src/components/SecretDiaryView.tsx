import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bold,
  BookLock,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Database,
  Edit3,
  Eye,
  Film,
  HardDrive,
  Heading,
  Image as ImageIcon,
  Italic,
  KeyRound,
  List,
  Lock,
  Mail,
  Mic,
  Minus,
  Plus,
  Quote,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { DiaryLockScreen } from './DiaryLockScreen';
import {
  changePassphraseWithCurrent,
  evaluatePassphraseStrength,
} from '../services/diaryCrypto';
import {
  DEFAULT_DIARY_STORAGE_SETTINGS,
  extractExactError,
  getDiaryStorageSettings,
  saveDiaryStorageSettings,
} from '../services/diaryLocalStore';
import {
  createEncryptedDiaryEntry,
  deleteEncryptedDiaryEntry,
  deleteSingleDiaryMediaBlob,
  downloadAndDecryptDiaryMedia,
  getCachedDiaryVaultConfig,
  getDiaryVaultConfig,
  hasCachedDiaryVaultConfig,
  listAndDecryptDiaryEntries,
  permanentlyWipeEntireDiaryVault,
  updateDiaryVaultConfig,
  updateEncryptedDiaryEntry,
  uploadEncryptedDiaryMedia,
} from '../services/diaryVaultService';
import { daysUntilDate, getDateKeyInTimezone } from '../utils/lifeMath';
import type {
  ByokStorageProvider,
  DecryptedDiaryEntry,
  DecryptedDiaryPayload,
  DiaryAttachmentKind,
  DiaryAttachmentMeta,
  DiaryEntryKind,
  DiaryStorageMode,
  DiaryStorageSettings,
  DiaryVaultConfig,
} from '../types';

type VaultTab = 'journal' | 'calendar' | 'letters';

const MOOD_OPTIONS = [
  'Peaceful',
  'Grateful',
  'Reflective',
  'Joyful',
  'Hopeful',
  'Vulnerable',
  'Anxious',
  'Heavy',
  'Inspired',
] as const;

const MOOD_COLORS: Record<string, string> = {
  Peaceful: '#6ee7b7',
  Grateful: '#fcd34d',
  Reflective: '#c4b5fd',
  Joyful: '#fbbf24',
  Hopeful: '#38bdf8',
  Vulnerable: '#f9a8d4',
  Anxious: '#fb923c',
  Heavy: '#94a3b8',
  Inspired: '#d6b272',
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Pure React safe inline formatter (Bold **text** and Italic *text*, ZERO dangerouslySetInnerHTML)
function renderInlineTokens(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  let keyCounter = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-bold text-[#fff8ea]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`i-${keyCounter++}`} className="italic text-[#ebe1cd]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
    match = pattern.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

const SafeFormattedBody: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  return (
    <div className="space-y-2.5 text-sm leading-7 text-[#e8e1d3]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-2" />;
        }
        if (/^---+$/.test(line.trim())) {
          return (
            <hr
              key={idx}
              className="my-4 border-0 h-px"
              style={{ backgroundColor: 'rgba(214, 178, 114, 0.28)' }}
            />
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h3
              key={idx}
              className="text-lg font-bold pt-1 text-[#faf6ee]"
              style={{ fontFamily: 'var(--era-font-display)' }}
            >
              {renderInlineTokens(line.slice(2))}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="pl-3.5 py-1 italic text-[#d8ceb8]"
              style={{ borderLeft: '2px solid #d6b272' }}
            >
              {renderInlineTokens(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2.5 w-1.5 h-1.5 rounded-full shrink-0 bg-[#d6b272]" />
              <span>{renderInlineTokens(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineTokens(line)}</p>;
      })}
    </div>
  );
};

export const SecretDiaryView: React.FC = () => {
  const { user, profile } = useAuth();
  const { theme, notify, playThemeTapSound } = useTheme();
  const timezone = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const todayKey = useMemo(() => getDateKeyInTimezone(timezone), [timezone]);

  // Vault Header & In-Memory CryptoKey (NEVER persisted to storage)
  const uid = user?.uid ?? null;
  const [config, setConfig] = useState<DiaryVaultConfig | null>(() =>
    uid && hasCachedDiaryVaultConfig(uid) ? getCachedDiaryVaultConfig(uid) : null
  );
  const [loadingConfig, setLoadingConfig] = useState<boolean>(() =>
    uid ? !hasCachedDiaryVaultConfig(uid) : false
  );
  const [unlocked, setUnlocked] = useState(false);
  const vaultKeyRef = useRef<CryptoKey | null>(null);

  // Decrypted Entries & In-Memory Media ObjectURLs
  const [entries, setEntries] = useState<DecryptedDiaryEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const mediaUrlCacheRef = useRef<Map<string, string>>(new Map());
  const [decryptedMediaUrls, setDecryptedMediaUrls] = useState<Record<string, string>>({});
  const [decryptingMediaId, setDecryptingMediaId] = useState<string | null>(null);

  // Auto-Lock Timer
  const lastActivityRef = useRef<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(300);

  // Navigation & Filtering (Strictly In-Memory Search)
  const [activeTab, setActiveTab] = useState<VaultTab>('journal');
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<string>('ALL');
  const [kindFilter, setKindFilter] = useState<'ALL' | DiaryEntryKind>('ALL');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Calendar State
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayKey.split('-').map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(todayKey);

  // Composer / Editor State
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftMood, setDraftMood] = useState<string>('Reflective');
  const [draftMemoryDate, setDraftMemoryDate] = useState<string>(todayKey);
  const [draftKind, setDraftKind] = useState<DiaryEntryKind>('entry');
  const [draftUnlockDate, setDraftUnlockDate] = useState<string>('');
  const [draftTagsText, setDraftTagsText] = useState('');
  const [draftAttachments, setDraftAttachments] = useState<DiaryAttachmentMeta[]>([]);
  const [draftAllowAi, setDraftAllowAi] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [mediaErrorById, setMediaErrorById] = useState<Record<string, string>>({});
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Voice Recorder State
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingSecRef = useRef<number>(0);

  // Optional Per-Entry AI Reflection (OFF by default)
  const [aiReflectionMap, setAiReflectionMap] = useState<Record<string, string>>({});
  const [aiReflectingId, setAiReflectingId] = useState<string | null>(null);

  // Vault Settings Modal State + BYOK Storage Settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [wipePhrase, setWipePhrase] = useState('');
  const [storageSettings, setStorageSettings] = useState<DiaryStorageSettings>(() =>
    user?.uid ? getDiaryStorageSettings(user.uid) : { ...DEFAULT_DIARY_STORAGE_SETTINGS }
  );
  const [storageSavedBanner, setStorageSavedBanner] = useState('');

  useEffect(() => {
    if (user?.uid) {
      setStorageSettings(getDiaryStorageSettings(user.uid));
    }
  }, [user?.uid]);

  // Confirm Delete Entry Inline State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const revokeAllMediaUrls = useCallback(() => {
    mediaUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    mediaUrlCacheRef.current.clear();
    setDecryptedMediaUrls({});
  }, []);

  const stopVoiceRecordingCleanup = useCallback(() => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    setIsRecordingVoice(false);
    setRecordingSec(0);
  }, []);

  const lockVault = useCallback(
    (reason?: string) => {
      stopVoiceRecordingCleanup();
      vaultKeyRef.current = null; // Wipe derived CryptoKey reference from memory
      revokeAllMediaUrls();
      setUnlocked(false);
      setEntries([]);
      setSelectedEntryId(null);
      setSearchQuery('');
      setComposerOpen(false);
      setEditingEntryId(null);
      setDraftTitle('');
      setDraftBody('');
      setDraftAttachments([]);
      setAiReflectionMap({});
      setSettingsOpen(false);
      if (reason) {
        notify('Secret Diary Locked', reason, 'info');
      }
    },
    [notify, revokeAllMediaUrls, stopVoiceRecordingCleanup]
  );

  // Load vault config header on mount / uid change (instant from cache, silent background verify)
  useEffect(() => {
    let active = true;
    if (!uid) return;
    const isCached = hasCachedDiaryVaultConfig(uid);
    if (isCached) {
      setConfig(getCachedDiaryVaultConfig(uid));
      setLoadingConfig(false);
    } else {
      setLoadingConfig(true);
    }
    getDiaryVaultConfig(uid)
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
      })
      .catch(() => {
        if (!active || isCached) return;
        setConfig(null);
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });

    return () => {
      active = false;
    };
  }, [uid]);

  // Wipe key & revoke decrypted ObjectURLs whenever user navigates away or unmounts
  useEffect(() => {
    return () => {
      stopVoiceRecordingCleanup();
      vaultKeyRef.current = null;
      mediaUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      mediaUrlCacheRef.current.clear();
    };
  }, [stopVoiceRecordingCleanup]);

  // Idle auto-lock countdown while unlocked
  useEffect(() => {
    if (!unlocked) return;
    const timeoutMs = (config?.autoLockMinutes ?? 5) * 60 * 1000;
    lastActivityRef.current = Date.now();
    setSecondsLeft(Math.ceil(timeoutMs / 1000));

    const touchActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', touchActivity, { passive: true });
    window.addEventListener('keydown', touchActivity, { passive: true });

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = Math.max(0, Math.ceil((timeoutMs - elapsed) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        lockVault('Vault auto-locked after inactivity and encryption key wiped from memory.');
      }
    }, 1000);

    return () => {
      window.removeEventListener('pointerdown', touchActivity);
      window.removeEventListener('keydown', touchActivity);
      window.clearInterval(interval);
    };
  }, [unlocked, config?.autoLockMinutes, lockVault]);

  // Decrypt all entries after unlock
  const handleVaultUnlocked = async (vaultKey: CryptoKey, activeConfig: DiaryVaultConfig) => {
    if (!user) return;
    vaultKeyRef.current = vaultKey;
    setConfig(activeConfig);
    setUnlocked(true);
    setLoadingEntries(true);
    try {
      const decrypted = await listAndDecryptDiaryEntries(user.uid, vaultKey);
      setEntries(decrypted);
      if (decrypted.length > 0) {
        setSelectedEntryId(decrypted[0].id);
      }
    } catch (err) {
      notify(
        'Decryption Error',
        err instanceof Error ? err.message : 'Unable to load encrypted entries.',
        'danger'
      );
    } finally {
      setLoadingEntries(false);
    }
  };

  // Helpers for time-capsule sealing
  const isEntrySealed = useCallback(
    (entry: DecryptedDiaryEntry): boolean => {
      return (
        entry.entryKind === 'future-letter' &&
        Boolean(entry.unlockDate) &&
        entry.unlockDate > todayKey
      );
    },
    [todayKey]
  );

  // Filtered entries (strictly in memory!)
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (moodFilter !== 'ALL' && e.mood !== moodFilter) return false;
      if (kindFilter !== 'ALL' && e.entryKind !== kindFilter) return false;
      if (!q) return true;
      const sealed = isEntrySealed(e);
      // Do not leak body text of sealed future-self letters through search!
      const haystack = sealed
        ? `${e.title} ${e.mood} ${e.memoryDate} ${e.tags.join(' ')}`.toLowerCase()
        : `${e.title} ${e.body} ${e.mood} ${e.memoryDate} ${e.tags.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, searchQuery, moodFilter, kindFilter, isEntrySealed]);

  const lettersOnly = useMemo(
    () => entries.filter((e) => e.entryKind === 'letter' || e.entryKind === 'future-letter'),
    [entries]
  );

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DecryptedDiaryEntry[]>();
    for (const e of entries) {
      const list = map.get(e.memoryDate) || [];
      list.push(e);
      map.set(e.memoryDate, list);
    }
    return map;
  }, [entries]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? null,
    [entries, selectedEntryId]
  );

  // Open Composer helpers
  const openNewComposer = (opts?: { memoryDate?: string; kind?: DiaryEntryKind }) => {
    setEditingEntryId(null);
    setDraftTitle('');
    setDraftBody('');
    setDraftMood('Reflective');
    setDraftMemoryDate(opts?.memoryDate || todayKey);
    setDraftKind(opts?.kind || 'entry');
    setDraftUnlockDate('');
    setDraftTagsText('');
    setDraftAttachments([]);
    setDraftAllowAi(false);
    setPreviewMode(false);
    setComposerError('');
    setComposerOpen(true);
    playThemeTapSound();
  };

  const openEditComposer = (entry: DecryptedDiaryEntry) => {
    if (isEntrySealed(entry)) {
      notify('Time Capsule Sealed', `This letter stays sealed until ${entry.unlockDate}.`, 'info');
      return;
    }
    setEditingEntryId(entry.id);
    setDraftTitle(entry.title);
    setDraftBody(entry.body);
    setDraftMood(entry.mood);
    setDraftMemoryDate(entry.memoryDate);
    setDraftKind(entry.entryKind);
    setDraftUnlockDate(entry.unlockDate || '');
    setDraftTagsText(entry.tags.join(', '));
    setDraftAttachments(entry.attachments);
    setDraftAllowAi(entry.allowAiReflection);
    setPreviewMode(false);
    setComposerError('');
    setComposerOpen(true);
  };

  // Safe Rich Formatting Insertion
  const applyFormat = (prefix: string, suffix = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) {
      setDraftBody((prev) => `${prev}${prev ? '\n' : ''}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? draftBody.length;
    const end = el.selectionEnd ?? draftBody.length;
    const selected = draftBody.slice(start, end) || placeholder;
    const updated =
      draftBody.slice(0, start) + prefix + selected + suffix + draftBody.slice(end);
    setDraftBody(updated);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  // Encrypted Media Uploads (Photo / Video)
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: DiaryAttachmentKind
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user || !vaultKeyRef.current) return;
    if (draftAttachments.length >= 8) {
      notify('Attachment Limit', 'Maximum 8 encrypted attachments per diary entry.', 'warning');
      return;
    }
    setComposerError('');
    setUploadingMedia(true);
    try {
      const meta = await uploadEncryptedDiaryMedia(
        user.uid,
        vaultKeyRef.current,
        file,
        kind,
        file.name
      );
      // Cache playable local ObjectURL in memory immediately
      const previewUrl = URL.createObjectURL(file);
      mediaUrlCacheRef.current.set(meta.id, previewUrl);
      setDecryptedMediaUrls((prev) => ({ ...prev, [meta.id]: previewUrl }));
      setDraftAttachments((prev) => [...prev, meta]);
      notify(
        'Encrypted & Attached',
        `${file.name} was encrypted locally with AES-GCM.`,
        'success'
      );
    } catch (err) {
      const info = extractExactError(err);
      setComposerError(`Attachment error ${info.formatted}`);
      notify('Upload Failed', info.formatted, 'danger');
    } finally {
      setUploadingMedia(false);
    }
  };

  // In-Browser Voice Recording -> Dynamic MIME Detection -> AES-GCM Encryption -> Selected Vault Storage
  const handleToggleVoiceRecording = async () => {
    if (!user || !vaultKeyRef.current) return;

    if (isRecordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      return;
    }

    if (draftAttachments.length >= 8) {
      notify('Attachment Limit', 'Maximum 8 encrypted attachments per diary entry.', 'warning');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      const msg = 'Your browser does not support in-browser microphone recording.';
      setComposerError(`[media/unsupported] ${msg}`);
      notify('Voice Recording Unavailable', msg, 'warning');
      return;
    }

    setComposerError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const detectedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';
      const recorder = detectedMime
        ? new MediaRecorder(stream, { mimeType: detectedMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recordingSecRef.current = 0;
      setRecordingSec(0);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) audioChunksRef.current.push(evt.data);
      };

      recorder.onstop = async () => {
        if (recordingTimerRef.current) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        setIsRecordingVoice(false);

        const resolvedMime = recorder.mimeType || detectedMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: resolvedMime });
        audioChunksRef.current = [];
        const duration = Math.max(1, recordingSecRef.current);
        setRecordingSec(0);

        if (blob.size <= 0 || !vaultKeyRef.current) {
          setComposerError('[media/empty-recording] Recorded audio was empty. Try speaking for at least 1 second.');
          return;
        }
        const ext = resolvedMime.includes('mp4') ? 'm4a' : 'webm';
        setUploadingMedia(true);
        try {
          const meta = await uploadEncryptedDiaryMedia(
            user.uid,
            vaultKeyRef.current,
            blob,
            'voice',
            `voice-note-${todayKey}.${ext}`,
            duration
          );
          // Immediately cache playable ObjectURL in memory for zero-latency playback
          const playableUrl = URL.createObjectURL(blob);
          mediaUrlCacheRef.current.set(meta.id, playableUrl);
          setDecryptedMediaUrls((prev) => ({ ...prev, [meta.id]: playableUrl }));

          setDraftAttachments((prev) => [...prev, meta]);
          notify(
            'Voice Note Encrypted',
            `Encrypted ${formatDuration(duration)} audio note with AES-GCM (${resolvedMime.split(';')[0]}).`,
            'success'
          );
        } catch (err) {
          const info = extractExactError(err);
          setComposerError(`Voice encryption failed: ${info.formatted}`);
          notify('Voice Encryption Failed', info.formatted, 'danger');
        } finally {
          setUploadingMedia(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingVoice(true);
      recordingTimerRef.current = window.setInterval(() => {
        recordingSecRef.current += 1;
        setRecordingSec(recordingSecRef.current);
      }, 1000);
    } catch (err) {
      const info = extractExactError(err);
      setComposerError(`Microphone error: ${info.formatted}`);
      notify(
        'Microphone Permission Denied',
        'Allow microphone access to record encrypted voice diary entries.',
        'warning'
      );
    }
  };

  const handleRemoveDraftAttachment = async (att: DiaryAttachmentMeta) => {
    if (!user) return;
    setDraftAttachments((prev) => prev.filter((a) => a.id !== att.id));
    await deleteSingleDiaryMediaBlob(user.uid, att.storagePath);
  };

  // Save Encrypted Entry (Unique Random IV generated inside service)
  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !vaultKeyRef.current) return;

    const cleanTitle = draftTitle.trim() || 'Untitled Entry';
    const cleanBody = draftBody.trim();
    if (!cleanBody && draftAttachments.length === 0) {
      notify('Empty Entry', 'Write a few words or attach encrypted media before saving.', 'warning');
      return;
    }
    if (draftKind === 'future-letter' && (!draftUnlockDate || draftUnlockDate <= todayKey)) {
      notify(
        'Choose a Future Unlock Date',
        'Future-Self letters must have an unlock date after today.',
        'warning'
      );
      return;
    }

    const tags = draftTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    const payload: DecryptedDiaryPayload = {
      title: cleanTitle,
      body: cleanBody,
      mood: draftMood,
      memoryDate: draftMemoryDate || todayKey,
      entryKind: draftKind,
      unlockDate: draftKind === 'future-letter' ? draftUnlockDate : '',
      tags,
      attachments: draftAttachments,
      allowAiReflection: draftAllowAi,
    };

    setComposerError('');
    setSavingEntry(true);
    try {
      if (editingEntryId) {
        await updateEncryptedDiaryEntry(user.uid, vaultKeyRef.current, editingEntryId, payload);
        setEntries((prev) =>
          prev
            .map((item) => (item.id === editingEntryId ? { ...item, ...payload } : item))
            .sort((a, b) => b.memoryDate.localeCompare(a.memoryDate))
        );
        setSelectedEntryId(editingEntryId);
        notify('Entry Re-Encrypted', 'Saved with a fresh AES-GCM initialization vector.', 'success');
      } else {
        const created = await createEncryptedDiaryEntry(user.uid, vaultKeyRef.current, payload);
        setEntries((prev) =>
          [created, ...prev].sort((a, b) => b.memoryDate.localeCompare(a.memoryDate))
        );
        setSelectedEntryId(created.id);
        const destLabel =
          storageSettings.mode === 'indexeddb'
            ? 'Device Local Storage (IndexedDB)'
            : storageSettings.mode === 'byok'
              ? 'Encrypted Cloud + BYOK Storage'
              : 'Cloud Firestore';
        notify(
          draftKind === 'future-letter' ? 'Time Capsule Sealed' : 'Entry Encrypted & Saved',
          draftKind === 'future-letter'
            ? `Sealed in your vault until ${draftUnlockDate}.`
            : `Encrypted locally with AES-GCM and stored in ${destLabel}.`,
          'success'
        );
      }
      setComposerOpen(false);
      setEditingEntryId(null);
      setComposerError('');
      playThemeTapSound();
    } catch (err) {
      const info = extractExactError(err);
      setComposerError(`Save failed: ${info.formatted}`);
      notify('Save Failed', info.formatted, 'danger');
    } finally {
      setSavingEntry(false);
    }
  };

  // Delete Entry + Encrypted Media Blobs
  const handleDeleteEntry = async (entry: DecryptedDiaryEntry) => {
    if (!user) return;
    try {
      const paths = entry.attachments.map((a) => a.storagePath);
      await deleteEncryptedDiaryEntry(user.uid, entry.id, paths);
      // Revoke any cached URLs for deleted attachments
      entry.attachments.forEach((a) => {
        const existingUrl = mediaUrlCacheRef.current.get(a.id);
        if (existingUrl) {
          URL.revokeObjectURL(existingUrl);
          mediaUrlCacheRef.current.delete(a.id);
        }
      });
      setEntries((prev) => {
        const next = prev.filter((item) => item.id !== entry.id);
        if (selectedEntryId === entry.id) {
          setSelectedEntryId(next[0]?.id ?? null);
        }
        return next;
      });
      setConfirmDeleteId(null);
      notify('Permanently Deleted', 'Encrypted entry and any attached media blobs were erased.', 'info');
    } catch (err) {
      const info = extractExactError(err);
      notify('Delete Failed', info.formatted, 'danger');
    }
  };

  // Decrypt Attachment on Demand into Memory-Only ObjectURL (with graceful error fallback)
  const handleDecryptAttachment = async (att: DiaryAttachmentMeta) => {
    if (!vaultKeyRef.current) return;
    if (mediaUrlCacheRef.current.has(att.id)) return;

    setDecryptingMediaId(att.id);
    setMediaErrorById((prev) => {
      const next = { ...prev };
      delete next[att.id];
      return next;
    });
    try {
      const blob = await downloadAndDecryptDiaryMedia(vaultKeyRef.current, att, user?.uid);
      const url = URL.createObjectURL(blob);
      mediaUrlCacheRef.current.set(att.id, url);
      setDecryptedMediaUrls((prev) => ({ ...prev, [att.id]: url }));
    } catch (err) {
      const info = extractExactError(err);
      setMediaErrorById((prev) => ({
        ...prev,
        [att.id]: info.formatted,
      }));
      notify('Media Decryption Failed', info.formatted, 'danger');
    } finally {
      setDecryptingMediaId(null);
    }
  };

  const handleSaveStorageSettings = () => {
    if (!user) return;
    saveDiaryStorageSettings(user.uid, storageSettings);
    setStorageSavedBanner(
      storageSettings.mode === 'indexeddb'
        ? 'Saved: Device Local Storage (IndexedDB) active.'
        : storageSettings.mode === 'firestore'
          ? 'Saved: Cloud Firestore (text-only < 900 KB) active.'
          : `Saved: BYOK Cloud Storage (${storageSettings.byokProvider}) active.`
    );
    notify('Storage Settings Updated', 'Your Secret Diary storage preference was saved.', 'success');
    window.setTimeout(() => setStorageSavedBanner(''), 3500);
  };

  // Explicit Per-Entry AI Reflection Opt-In (Strictly OFF by default!)
  const handleTogglePerEntryAiOptIn = async (entry: DecryptedDiaryEntry) => {
    if (!user || !vaultKeyRef.current || isEntrySealed(entry)) return;
    const nextValue = !entry.allowAiReflection;
    const updatedPayload: DecryptedDiaryPayload = {
      title: entry.title,
      body: entry.body,
      mood: entry.mood,
      memoryDate: entry.memoryDate,
      entryKind: entry.entryKind,
      unlockDate: entry.unlockDate,
      tags: entry.tags,
      attachments: entry.attachments,
      allowAiReflection: nextValue,
    };
    try {
      await updateEncryptedDiaryEntry(user.uid, vaultKeyRef.current, entry.id, updatedPayload);
      setEntries((prev) =>
        prev.map((item) =>
          item.id === entry.id ? { ...item, allowAiReflection: nextValue } : item
        )
      );
      if (!nextValue) {
        setAiReflectionMap((prev) => {
          const copy = { ...prev };
          delete copy[entry.id];
          return copy;
        });
      }
    } catch {
      notify('Update Failed', 'Could not update AI reflection preference.', 'danger');
    }
  };

  const handleRequestSingleEntryAiReflection = async (entry: DecryptedDiaryEntry) => {
    if (!user || !entry.allowAiReflection || isEntrySealed(entry)) return;
    setAiReflectingId(entry.id);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/companion-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          coachMode: 'growth',
          companionName: theme.companions[0]?.name || 'Companion',
          universeName: theme.name,
          message: `The user explicitly opted in to a gentle personal reflection on THIS SINGLE diary entry only. Respond with warm, concise empathy (3–5 sentences) and 2 thoughtful journaling questions. Do not give medical diagnoses.\n\nEntry Date: ${entry.memoryDate}\nMood: ${entry.mood}\nTitle: ${entry.title}\n\nEntry:\n${entry.body.slice(0, 3500)}`,
          contextSummary: 'Single-entry opt-in reflection mode (no other diary entries provided).',
          history: [],
        }),
      });
      if (!response.ok) {
        throw new Error('Private reflection request failed.');
      }
      const data = (await response.json()) as { reply?: string };
      setAiReflectionMap((prev) => ({
        ...prev,
        [entry.id]: data.reply || 'Thank you for sharing this moment.',
      }));
    } catch (err) {
      notify(
        'Reflection Unavailable',
        err instanceof Error ? err.message : 'Unable to generate AI reflection right now.',
        'danger'
      );
    } finally {
      setAiReflectingId(null);
    }
  };

  // Vault Settings Actions
  const handleChangeAutoLock = async (mins: number) => {
    if (!user || !config) return;
    try {
      await updateDiaryVaultConfig(user.uid, { autoLockMinutes: mins });
      setConfig({ ...config, autoLockMinutes: mins });
      notify('Auto-Lock Updated', `Vault will automatically lock after ${mins} minutes idle.`, 'success');
    } catch {
      notify('Update Failed', 'Could not save auto-lock preference.', 'danger');
    }
  };

  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !config) return;
    setSettingsError('');
    if (newPassInput.length < 6) {
      setSettingsError('New passphrase must be at least 6 characters.');
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      setSettingsError('New passphrases do not match.');
      return;
    }
    setSettingsBusy(true);
    try {
      const res = await changePassphraseWithCurrent(config, currentPassInput, newPassInput);
      await updateDiaryVaultConfig(user.uid, res.headerUpdates);
      vaultKeyRef.current = res.vaultKey;
      setConfig({ ...config, ...res.headerUpdates });
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      notify('Vault Passphrase Changed', 'Your master encryption key was securely re-wrapped.', 'success');
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Could not change passphrase.');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleWipeFromSettings = async () => {
    if (!user || wipePhrase.trim() !== 'WIPE DIARY') return;
    setSettingsBusy(true);
    try {
      await permanentlyWipeEntireDiaryVault(user.uid);
      setWipePhrase('');
      setConfig(null);
      lockVault('All encrypted diary entries, media blobs, and vault configuration permanently wiped.');
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Failed to wipe diary vault.');
    } finally {
      setSettingsBusy(false);
    }
  };

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const first = new Date(calendarMonth.year, calendarMonth.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, dayNum: d });
    }
    return cells;
  }, [calendarMonth]);

  const monthLabel = useMemo(() => {
    return new Date(calendarMonth.year, calendarMonth.month, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [calendarMonth]);

  if (!user) return null;

  if (loadingConfig) {
    return (
      <div
        className="p-10 text-center"
        style={{
          backgroundColor: '#0e111a',
          border: '1.5px solid color-mix(in srgb, var(--era-accent) 45%, rgba(214, 178, 114, 0.35))',
          borderRadius: 'var(--era-radius-card)',
          color: '#e6decb',
          fontFamily: 'var(--era-font-body)',
        }}
      >
        <Lock className="w-6 h-6 mx-auto mb-2 animate-pulse" style={{ color: '#e6c88a' }} />
        <p className="text-sm">Inspecting encrypted diary vault status...</p>
      </div>
    );
  }

  if (!unlocked || !vaultKeyRef.current) {
    return (
      <DiaryLockScreen
        uid={user.uid}
        config={config}
        onUnlocked={handleVaultUnlocked}
        onConfigChanged={setConfig}
      />
    );
  }

  const newPassStrength = evaluatePassphraseStrength(newPassInput);

  return (
    <div
      className="overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at top right, color-mix(in srgb, var(--era-accent) 16%, transparent), transparent 46%), linear-gradient(180deg, #0c0f17 0%, #111521 100%)',
        border: '1.5px solid color-mix(in srgb, var(--era-accent) 45%, rgba(214, 178, 114, 0.35))',
        borderRadius: 'var(--era-radius-card)',
        boxShadow: 'var(--era-card-shadow)',
        color: '#f3efe6',
        fontFamily: 'var(--era-font-body)',
      }}
    >
      {/* Top Vault Bar — Always Visible Lock Vault Button + Auto-Lock Timer */}
      <div
        className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b"
        style={{
          backgroundColor: 'rgba(11, 13, 20, 0.85)',
          borderColor: 'color-mix(in srgb, var(--era-accent) 30%, rgba(214, 178, 114, 0.2))',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--era-accent) 22%, rgba(214, 178, 114, 0.14))',
              border: '1px solid color-mix(in srgb, var(--era-accent) 55%, rgba(214, 178, 114, 0.45))',
            }}
          >
            <BookLock className="w-5 h-5" style={{ color: '#e6c88a' }} />
          </div>
          <div className="min-w-0">
            <h1
              className="text-lg sm:text-xl font-bold truncate text-[#faf6ee]"
              style={{ fontFamily: 'var(--era-font-display)' }}
            >
              My Secret Diary
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#b7b0a2]">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheck className="w-3 h-3" /> AES-GCM Unlocked
              </span>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  setSettingsError('');
                  setSettingsOpen(true);
                }}
                className="inline-flex items-center gap-1 underline decoration-dotted hover:text-[#faf6ee]"
                title="Change Secret Diary storage backend"
              >
                {storageSettings.mode === 'indexeddb' ? (
                  <>
                    <HardDrive className="w-3 h-3" /> Local IndexedDB
                  </>
                ) : storageSettings.mode === 'byok' ? (
                  <>
                    <Cloud className="w-3 h-3" /> BYOK ({storageSettings.byokProvider})
                  </>
                ) : (
                  <>
                    <Database className="w-3 h-3" /> Cloud Firestore
                  </>
                )}
              </button>
              <span>·</span>
              <span className="inline-flex items-center gap-1 era-mono tabular-nums text-[#e6c88a]">
                <Clock className="w-3 h-3" /> Auto-lock {formatDuration(secondsLeft)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewComposer()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold"
            style={{
              background: 'linear-gradient(135deg, #d6b272, #b88c46)',
              color: '#12100c',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            New Entry
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsError('');
              setSettingsOpen(true);
            }}
            aria-label="Vault security settings"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              color: '#e6decb',
            }}
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Vault Security</span>
          </button>

          <button
            type="button"
            onClick={() => lockVault('Vault locked manually. Encryption key wiped from memory.')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-rose-100"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Vault
          </button>
        </div>
      </div>

      {/* Vault Sub-Navigation Tabs */}
      <div
        className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.02)',
          borderColor: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <div className="flex items-center gap-1.5">
          {[
            { id: 'journal' as VaultTab, label: `Journal (${entries.length})`, icon: BookLock },
            { id: 'calendar' as VaultTab, label: 'Diary Calendar', icon: CalendarIcon },
            {
              id: 'letters' as VaultTab,
              label: `Letters & Capsules (${lettersOnly.length})`,
              icon: Mail,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  playThemeTapSound();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'rgba(214, 178, 114, 0.2)' : 'transparent',
                  border: active
                    ? '1px solid rgba(214, 178, 114, 0.55)'
                    : '1px solid transparent',
                  color: active ? '#f8e2b5' : '#b7b0a2',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* In-Memory Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#a79f91]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search decrypted entries in memory..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs outline-none"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#f3efe6',
            }}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6">
        {loadingEntries ? (
          <div className="py-16 text-center text-sm text-[#b7b0a2]">
            Decrypting your private diary entries in memory...
          </div>
        ) : (
          <>
            {/* ============== TAB 1: JOURNAL TIMELINE + READER ============== */}
            {activeTab === 'journal' && (
              <div className="space-y-4">
                {/* Filters Row */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Filter by entry type"
                    value={kindFilter}
                    onChange={(e) => setKindFilter(e.target.value as 'ALL' | DiaryEntryKind)}
                    className="px-2.5 py-1.5 rounded-lg outline-none"
                    style={{
                      backgroundColor: '#171c2b',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#f3efe6',
                    }}
                  >
                    <option value="ALL">All Types</option>
                    <option value="entry">Diary Entries</option>
                    <option value="letter">Personal Letters</option>
                    <option value="future-letter">Future-Self Letters</option>
                  </select>

                  <select
                    aria-label="Filter by mood"
                    value={moodFilter}
                    onChange={(e) => setMoodFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg outline-none"
                    style={{
                      backgroundColor: '#171c2b',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#f3efe6',
                    }}
                  >
                    <option value="ALL">All Moods</option>
                    {MOOD_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  {(searchQuery || moodFilter !== 'ALL' || kindFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setMoodFilter('ALL');
                        setKindFilter('ALL');
                      }}
                      className="text-[11px] underline text-[#e6c88a]"
                    >
                      Clear filters
                    </button>
                  )}
                </div>

                {entries.length === 0 ? (
                  <div
                    className="rounded-2xl p-10 text-center space-y-3"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.025)',
                      border: '1px dashed rgba(214, 178, 114, 0.35)',
                    }}
                  >
                    <BookLock className="w-8 h-8 mx-auto text-[#d6b272]" />
                    <h3
                      className="text-lg font-bold"
                      style={{ fontFamily: 'var(--era-font-display)' }}
                    >
                      Your Encrypted Sanctuary is Ready
                    </h3>
                    <p className="text-xs text-[#b7b0a2] max-w-md mx-auto leading-relaxed">
                      Write your first private journal page, record an encrypted voice confession,
                      attach a memory photo, or seal a Future-Self letter for a later date.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => openNewComposer({ kind: 'entry' })}
                        className="px-4 py-2 rounded-xl text-xs font-bold"
                        style={{
                          background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                          color: '#12100c',
                        }}
                      >
                        + Write First Diary Entry
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewComposer({ kind: 'future-letter' })}
                        className="px-4 py-2 rounded-xl text-xs font-semibold"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.06)',
                          border: '1px solid rgba(214, 178, 114, 0.35)',
                          color: '#f5dca4',
                        }}
                      >
                        + Seal a Future-Self Letter
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Left Column: Decrypted Entry Stream */}
                    <div className="lg:col-span-5 space-y-2 max-h-[640px] overflow-y-auto pr-1">
                      {filteredEntries.length === 0 ? (
                        <p className="text-xs text-[#b7b0a2] py-6 text-center">
                          No entries match your current filter.
                        </p>
                      ) : (
                        filteredEntries.map((entry) => {
                          const sealed = isEntrySealed(entry);
                          const selected = entry.id === selectedEntryId;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => setSelectedEntryId(entry.id)}
                              className="w-full text-left rounded-xl p-3.5 transition-colors space-y-1.5"
                              style={{
                                backgroundColor: selected
                                  ? 'rgba(214, 178, 114, 0.14)'
                                  : 'rgba(255, 255, 255, 0.03)',
                                border: selected
                                  ? '1px solid rgba(214, 178, 114, 0.6)'
                                  : '1px solid rgba(255, 255, 255, 0.08)',
                              }}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="era-mono text-[#d6b272]">{entry.memoryDate}</span>
                                <span
                                  className="font-semibold"
                                  style={{ color: MOOD_COLORS[entry.mood] || '#e6c88a' }}
                                >
                                  {entry.mood}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {entry.entryKind === 'future-letter' && (
                                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#e6c88a]" />
                                )}
                                {entry.entryKind === 'letter' && (
                                  <Mail className="w-3.5 h-3.5 shrink-0 text-sky-300" />
                                )}
                                <p className="text-sm font-bold text-[#faf6ee] truncate">
                                  {entry.title}
                                </p>
                              </div>
                              <p className="text-xs text-[#b7b0a2] line-clamp-2">
                                {sealed
                                  ? `Wax-sealed time capsule · Unlocks ${entry.unlockDate}`
                                  : entry.body || `${entry.attachments.length} encrypted attachment(s)`}
                              </p>
                              <div className="flex items-center gap-2 text-[10px] text-[#9b9487] pt-0.5">
                                {entry.attachments.length > 0 && (
                                  <span>{entry.attachments.length} encrypted media</span>
                                )}
                                {entry.tags.slice(0, 3).map((t) => (
                                  <span key={t}>#{t}</span>
                                ))}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    {/* Right Column: Private Entry Reader */}
                    <div
                      className="lg:col-span-7 rounded-2xl p-5 sm:p-6 min-h-[420px]"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.025)',
                        border: '1px solid rgba(255, 255, 255, 0.09)',
                      }}
                    >
                      {!selectedEntry ? (
                        <div className="h-full flex items-center justify-center text-xs text-[#a79f91]">
                          Select an entry from your journal to read it.
                        </div>
                      ) : isEntrySealed(selectedEntry) ? (
                        /* Wax-Sealed Future-Self Letter View */
                        <div className="py-10 text-center space-y-4">
                          <div
                            className="mx-auto w-16 h-16 rounded-full flex items-center justify-center"
                            style={{
                              background:
                                'radial-gradient(circle, rgba(190, 48, 68, 0.92), rgba(124, 24, 38, 0.95))',
                              boxShadow: '0 0 28px rgba(190, 48, 68, 0.35)',
                              border: '2px solid rgba(246, 206, 146, 0.5)',
                            }}
                          >
                            <Lock className="w-6 h-6 text-amber-100" />
                          </div>
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.22em] text-[#d6b272]">
                              Future-Self Time Capsule
                            </p>
                            <h2
                              className="text-2xl font-bold mt-1 text-[#faf6ee]"
                              style={{ fontFamily: 'var(--era-font-display)' }}
                            >
                              {selectedEntry.title}
                            </h2>
                            <p className="text-xs text-[#b7b0a2] mt-1">
                              Written on {selectedEntry.memoryDate} · Sealed until{' '}
                              <span className="era-mono font-bold text-[#f5dca4]">
                                {selectedEntry.unlockDate}
                              </span>
                            </p>
                          </div>
                          <div
                            className="inline-block px-4 py-2 rounded-xl text-xs font-semibold era-mono"
                            style={{
                              backgroundColor: 'rgba(214, 178, 114, 0.14)',
                              border: '1px solid rgba(214, 178, 114, 0.4)',
                              color: '#f8e2b5',
                            }}
                          >
                            {Math.max(1, daysUntilDate(selectedEntry.unlockDate, timezone) ?? 1)} days
                            remaining until unseal
                          </div>
                          <p className="text-xs text-[#9b9487] max-w-sm mx-auto">
                            This letter stays hidden inside your encrypted vault until your chosen
                            date arrives in your timezone ({timezone}).
                          </p>
                          <div className="pt-2">
                            {confirmDeleteId === selectedEntry.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(selectedEntry)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white"
                                >
                                  Confirm Permanent Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-3 py-1.5 rounded-lg text-xs bg-white/10 text-white"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(selectedEntry.id)}
                                className="text-xs text-rose-300/80 hover:text-rose-200 underline"
                              >
                                Permanently delete sealed letter
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        /* Unlocked Decrypted Entry Reader */
                        <div className="space-y-5">
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="era-mono text-[#d6b272]">
                                  {selectedEntry.memoryDate}
                                </span>
                                <span>·</span>
                                <span
                                  className="font-semibold"
                                  style={{
                                    color: MOOD_COLORS[selectedEntry.mood] || '#e6c88a',
                                  }}
                                >
                                  {selectedEntry.mood}
                                </span>
                                {selectedEntry.entryKind === 'letter' && (
                                  <span className="text-sky-300 font-semibold">
                                    · Personal Letter
                                  </span>
                                )}
                                {selectedEntry.entryKind === 'future-letter' && (
                                  <span className="text-emerald-300 font-semibold">
                                    · Time Capsule Opened ({selectedEntry.unlockDate})
                                  </span>
                                )}
                              </div>
                              <h2
                                className="text-xl sm:text-2xl font-bold text-[#faf6ee]"
                                style={{ fontFamily: 'var(--era-font-display)' }}
                              >
                                {selectedEntry.title}
                              </h2>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditComposer(selectedEntry)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/15"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              {confirmDeleteId === selectedEntry.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEntry(selectedEntry)}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1.5 rounded-lg text-xs bg-white/10"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(selectedEntry.id)}
                                  aria-label="Delete diary entry"
                                  className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15 border border-rose-400/30"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Safe Rich Formatted Body */}
                          {selectedEntry.body && <SafeFormattedBody text={selectedEntry.body} />}

                          {/* Tags */}
                          {selectedEntry.tags.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {selectedEntry.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[11px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#c9c2b2]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Encrypted Media Attachments */}
                          {selectedEntry.attachments.length > 0 && (
                            <div className="space-y-3 pt-2 border-t border-white/10">
                              <p className="text-xs font-semibold text-[#d6b272]">
                                Encrypted Media Attachments ({selectedEntry.attachments.length})
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {selectedEntry.attachments.map((att) => {
                                  const objectUrl = decryptedMediaUrls[att.id];
                                  return (
                                    <div
                                      key={att.id}
                                      className="rounded-xl p-3 space-y-2"
                                      style={{
                                        backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                        border: '1px solid rgba(255, 255, 255, 0.1)',
                                      }}
                                    >
                                      <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                                          {att.kind === 'photo' ? (
                                            <ImageIcon className="w-3.5 h-3.5 text-[#d6b272]" />
                                          ) : att.kind === 'voice' ? (
                                            <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                                          ) : (
                                            <Film className="w-3.5 h-3.5 text-sky-300" />
                                          )}
                                          <span className="truncate">{att.fileName}</span>
                                        </span>
                                        <span className="text-[10px] text-[#9b9487] shrink-0">
                                          {formatBytes(att.sizeBytes)}
                                        </span>
                                      </div>

                                      {objectUrl ? (
                                        att.kind === 'photo' ? (
                                          <img
                                            src={objectUrl}
                                            alt={att.fileName}
                                            className="w-full max-h-60 object-cover rounded-lg border border-white/10"
                                          />
                                        ) : att.kind === 'voice' ? (
                                          <audio controls src={objectUrl} className="w-full h-9" />
                                        ) : (
                                          <video
                                            controls
                                            src={objectUrl}
                                            className="w-full max-h-56 rounded-lg bg-black"
                                          />
                                        )
                                      ) : (
                                        <div className="space-y-2">
                                          <button
                                            type="button"
                                            disabled={decryptingMediaId === att.id}
                                            onClick={() => handleDecryptAttachment(att)}
                                            className="w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 bg-white/8 hover:bg-white/12 border border-white/15 text-[#f5dca4]"
                                          >
                                            <Unlock className="w-3.5 h-3.5" />
                                            {decryptingMediaId === att.id
                                              ? 'Decrypting AES-GCM Blob...'
                                              : `Decrypt & ${att.kind === 'photo' ? 'View Photo' : att.kind === 'voice' ? 'Play Voice Note' : 'Play Video'}`}
                                          </button>
                                          {mediaErrorById[att.id] && (
                                            <p className="text-[11px] leading-snug text-rose-200 bg-rose-500/15 border border-rose-400/35 rounded-lg px-2.5 py-1.5">
                                              Playback unavailable: {mediaErrorById[att.id]}
                                            </p>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Explicit Default-OFF Per-Entry AI Reflection Opt-In */}
                          <div
                            className="rounded-xl p-3.5 space-y-2.5 mt-4"
                            style={{
                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="text-xs">
                                <p className="font-semibold text-[#e6decb]">
                                  AI Isolation Guard (Diary Never Sent to AI by Default)
                                </p>
                                <p className="text-[11px] text-[#9b9487]">
                                  Opt in ONLY if you explicitly want a reflection on this single entry.
                                </p>
                              </div>
                              <label className="inline-flex items-center gap-2 text-[11px] font-semibold cursor-pointer shrink-0">
                                <input
                                  type="checkbox"
                                  checked={selectedEntry.allowAiReflection}
                                  onChange={() => handleTogglePerEntryAiOptIn(selectedEntry)}
                                  className="accent-amber-400"
                                />
                                <span>{selectedEntry.allowAiReflection ? 'Opted In' : 'Off'}</span>
                              </label>
                            </div>

                            {selectedEntry.allowAiReflection && (
                              <div className="space-y-2.5 pt-2 border-t border-white/10">
                                <button
                                  type="button"
                                  disabled={aiReflectingId === selectedEntry.id}
                                  onClick={() => handleRequestSingleEntryAiReflection(selectedEntry)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                                  style={{
                                    backgroundColor: 'rgba(214, 178, 114, 0.2)',
                                    border: '1px solid rgba(214, 178, 114, 0.5)',
                                    color: '#f8e2b5',
                                  }}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  {aiReflectingId === selectedEntry.id
                                    ? 'Generating Gentle Reflection...'
                                    : 'Reflect on This Single Entry Only'}
                                </button>
                                {aiReflectionMap[selectedEntry.id] && (
                                  <div className="rounded-lg p-3 text-xs leading-relaxed bg-black/30 border border-amber-300/20 text-[#ebe1cd] whitespace-pre-wrap">
                                    {aiReflectionMap[selectedEntry.id]}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============== TAB 2: DIARY CALENDAR VIEW ============== */}
            {activeTab === 'calendar' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div
                  className="lg:col-span-7 rounded-2xl p-4 sm:p-5 space-y-4"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.09)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }
                      aria-label="Previous month"
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/10"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h3
                      className="text-base font-bold text-[#faf6ee]"
                      style={{ fontFamily: 'var(--era-font-display)' }}
                    >
                      {monthLabel}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarMonth((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }
                      aria-label="Next month"
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/10"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#9b9487]">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d} className="py-1">
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {calendarDays.map((cell, idx) => {
                      if (!cell.dateKey) return <div key={`empty-${idx}`} className="h-12" />;
                      const dayEntries = entriesByDate.get(cell.dateKey) || [];
                      const isSelected = cell.dateKey === selectedCalendarDate;
                      const isToday = cell.dateKey === todayKey;
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => setSelectedCalendarDate(cell.dateKey!)}
                          className="h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgba(214, 178, 114, 0.25)'
                              : dayEntries.length > 0
                                ? 'rgba(214, 178, 114, 0.08)'
                                : 'rgba(255, 255, 255, 0.025)',
                            border: isSelected
                              ? '1px solid #d6b272'
                              : isToday
                                ? '1px dashed rgba(214, 178, 114, 0.6)'
                                : '1px solid rgba(255, 255, 255, 0.07)',
                          }}
                        >
                          <span className="text-xs font-semibold era-mono">{cell.dayNum}</span>
                          {dayEntries.length > 0 && (
                            <div className="flex items-center gap-0.5">
                              {dayEntries.slice(0, 3).map((de) => (
                                <span
                                  key={de.id}
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor: MOOD_COLORS[de.mood] || '#d6b272',
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="lg:col-span-5 rounded-2xl p-5 space-y-4"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.09)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#d6b272]">
                        Selected Memory Date
                      </p>
                      <h3 className="text-lg font-bold era-mono text-[#faf6ee]">
                        {selectedCalendarDate}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewComposer({ memoryDate: selectedCalendarDate })}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold"
                      style={{
                        background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                        color: '#12100c',
                      }}
                    >
                      + Write for Date
                    </button>
                  </div>

                  {(entriesByDate.get(selectedCalendarDate) || []).length === 0 ? (
                    <p className="text-xs text-[#9b9487] py-6">
                      No encrypted diary entries recorded for {selectedCalendarDate}. Click “Write
                      for Date” to capture a backdated memory.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {(entriesByDate.get(selectedCalendarDate) || []).map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setSelectedEntryId(entry.id);
                            setActiveTab('journal');
                          }}
                          className="w-full text-left rounded-xl p-3 bg-white/5 hover:bg-white/10 border border-white/10 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#faf6ee]">{entry.title}</span>
                            <span style={{ color: MOOD_COLORS[entry.mood] || '#e6c88a' }}>
                              {entry.mood}
                            </span>
                          </div>
                          <p className="text-xs text-[#b7b0a2] line-clamp-2">
                            {isEntrySealed(entry)
                              ? `Sealed Future-Self Letter · Unlocks ${entry.unlockDate}`
                              : entry.body}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============== TAB 3: PERSONAL & FUTURE-SELF LETTERS ============== */}
            {activeTab === 'letters' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2
                      className="text-lg font-bold text-[#faf6ee]"
                      style={{ fontFamily: 'var(--era-font-display)' }}
                    >
                      Personal Letters & Future-Self Time Capsules
                    </h2>
                    <p className="text-xs text-[#b7b0a2]">
                      Write unsent letters or seal time-locked letters for your future self to open
                      on a meaningful date.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openNewComposer({ kind: 'letter' })}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/8 hover:bg-white/12 border border-white/15"
                    >
                      + Personal Letter
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewComposer({ kind: 'future-letter' })}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold"
                      style={{
                        background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                        color: '#12100c',
                      }}
                    >
                      + Seal Future-Self Letter
                    </button>
                  </div>
                </div>

                {lettersOnly.length === 0 ? (
                  <div
                    className="rounded-2xl p-10 text-center space-y-2"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.025)',
                      border: '1px dashed rgba(214, 178, 114, 0.35)',
                    }}
                  >
                    <Mail className="w-7 h-7 mx-auto text-[#d6b272]" />
                    <p className="text-sm font-semibold">No letters sealed yet</p>
                    <p className="text-xs text-[#9b9487]">
                      Create a heartfelt personal letter or seal a Future-Self capsule for next
                      year.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {lettersOnly.map((letter) => {
                      const sealed = isEntrySealed(letter);
                      const daysLeft = letter.unlockDate
                        ? (daysUntilDate(letter.unlockDate, timezone) ?? 1)
                        : 0;
                      return (
                        <button
                          key={letter.id}
                          type="button"
                          onClick={() => {
                            setSelectedEntryId(letter.id);
                            setActiveTab('journal');
                          }}
                          className="text-left rounded-2xl p-4 space-y-3 transition-transform hover:-translate-y-0.5"
                          style={{
                            backgroundColor: sealed
                              ? 'rgba(139, 32, 48, 0.14)'
                              : 'rgba(214, 178, 114, 0.08)',
                            border: sealed
                              ? '1px solid rgba(225, 112, 128, 0.4)'
                              : '1px solid rgba(214, 178, 114, 0.32)',
                          }}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="era-mono text-[#d6b272]">
                              Written {letter.memoryDate}
                            </span>
                            {sealed ? (
                              <span className="inline-flex items-center gap-1 font-bold text-rose-200">
                                <Lock className="w-3 h-3" /> {Math.max(1, daysLeft)}d left
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                                <Unlock className="w-3 h-3" />{' '}
                                {letter.entryKind === 'future-letter' ? 'Unsealed' : 'Letter'}
                              </span>
                            )}
                          </div>
                          <h3
                            className="text-base font-bold text-[#faf6ee]"
                            style={{ fontFamily: 'var(--era-font-display)' }}
                          >
                            {letter.title}
                          </h3>
                          <p className="text-xs text-[#b7b0a2] line-clamp-2">
                            {sealed
                              ? `Sealed with AES-GCM until ${letter.unlockDate}.`
                              : letter.body}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ============== COMPOSER / EDITOR MODAL ============== */}
      <AnimatePresence>
        {composerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: '#111522',
                border: '1px solid rgba(214, 178, 114, 0.45)',
                color: '#f3efe6',
              }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#d6b272]">
                    Client-Side AES-GCM Encrypted Draft
                  </p>
                  <h3
                    className="text-lg font-bold"
                    style={{ fontFamily: 'var(--era-font-display)' }}
                  >
                    {editingEntryId ? 'Edit Secret Entry' : 'New Secret Diary Entry'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopVoiceRecordingCleanup();
                    setComposerOpen(false);
                  }}
                  aria-label="Close composer"
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEntry} className="space-y-4">
                {/* Kind + Memory Date + Unlock Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-[#d6cfc0]">
                      Entry Type
                    </label>
                    <select
                      value={draftKind}
                      onChange={(e) => setDraftKind(e.target.value as DiaryEntryKind)}
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: '#191f30',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#faf6ee',
                      }}
                    >
                      <option value="entry">Private Diary Entry</option>
                      <option value="letter">Personal Letter</option>
                      <option value="future-letter">Future-Self Letter (Time Capsule)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-[#d6cfc0]">
                      Memory Date (backdate anytime)
                    </label>
                    <input
                      type="date"
                      value={draftMemoryDate}
                      onChange={(e) => setDraftMemoryDate(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: '#191f30',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#faf6ee',
                      }}
                    />
                  </div>

                  {draftKind === 'future-letter' ? (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-[#f5dca4]">
                        Unseal Date (Future)
                      </label>
                      <input
                        type="date"
                        value={draftUnlockDate}
                        min={todayKey}
                        onChange={(e) => setDraftUnlockDate(e.target.value)}
                        className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                        style={{
                          backgroundColor: '#191f30',
                          border: '1px solid rgba(214, 178, 114, 0.5)',
                          color: '#faf6ee',
                        }}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-[#d6cfc0]">
                        Mood Tag
                      </label>
                      <select
                        value={draftMood}
                        onChange={(e) => setDraftMood(e.target.value)}
                        className="w-full rounded-xl px-3 py-2 text-xs outline-none"
                        style={{
                          backgroundColor: '#191f30',
                          border: '1px solid rgba(255,255,255,0.14)',
                          color: '#faf6ee',
                        }}
                      >
                        {MOOD_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {draftKind === 'future-letter' && (
                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-[#d6cfc0]">
                      Mood Tag
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {MOOD_OPTIONS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDraftMood(m)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor:
                              draftMood === m ? 'rgba(214, 178, 114, 0.25)' : 'rgba(255,255,255,0.05)',
                            border:
                              draftMood === m
                                ? '1px solid #d6b272'
                                : '1px solid rgba(255,255,255,0.1)',
                            color: draftMood === m ? '#f8e2b5' : '#c9c2b2',
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder={
                      draftKind === 'future-letter'
                        ? 'Dear Future Me...'
                        : draftKind === 'letter'
                          ? 'Letter Title...'
                          : 'Entry Title...'
                    }
                    className="w-full rounded-xl px-3.5 py-2.5 text-base font-bold outline-none"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#faf6ee',
                    }}
                  />
                </div>

                {/* Safe Rich Formatting Toolbar */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { icon: Bold, label: 'Bold', fn: () => applyFormat('**', '**', 'bold') },
                        { icon: Italic, label: 'Italic', fn: () => applyFormat('*', '*', 'italic') },
                        { icon: Heading, label: 'Heading', fn: () => applyFormat('# ', '', 'Heading') },
                        { icon: Quote, label: 'Quote', fn: () => applyFormat('> ', '', 'Quote') },
                        { icon: List, label: 'Bullet', fn: () => applyFormat('- ', '', 'List item') },
                        { icon: Minus, label: 'Divider', fn: () => applyFormat('\n---\n', '', '') },
                      ].map((tool) => {
                        const Icon = tool.icon;
                        return (
                          <button
                            key={tool.label}
                            type="button"
                            onClick={tool.fn}
                            title={tool.label}
                            aria-label={tool.label}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-[#e6decb]"
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewMode((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/5 border border-white/15 text-[#e6c88a]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {previewMode ? 'Edit Text' : 'Preview'}
                    </button>
                  </div>

                  {previewMode ? (
                    <div
                      className="min-h-[200px] rounded-xl p-4"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      {draftBody.trim() ? (
                        <SafeFormattedBody text={draftBody} />
                      ) : (
                        <p className="text-xs text-[#9b9487]">Nothing written yet.</p>
                      )}
                    </div>
                  ) : (
                    <textarea
                      ref={textareaRef}
                      rows={8}
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      placeholder="Write freely. Everything here is encrypted with AES-GCM in your browser before saving..."
                      className="w-full rounded-xl p-3.5 text-sm leading-relaxed outline-none resize-y"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.14)',
                        color: '#f3efe6',
                      }}
                    />
                  )}
                </div>

                {/* Encrypted Media Controls: Photo, Voice Recorder, Video */}
                <div
                  className="rounded-xl p-3.5 space-y-3"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#d6b272]">
                      Encrypted Media Attachments (AES-GCM before Storage upload · max 12 MB)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/8 hover:bg-white/14 border border-white/15 cursor-pointer">
                        <ImageIcon className="w-3.5 h-3.5 text-[#d6b272]" />
                        Photo
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingMedia}
                          onChange={(e) => handleFileUpload(e, 'photo')}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={handleToggleVoiceRecording}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                          isRecordingVoice
                            ? 'bg-rose-600/30 border-rose-400 text-rose-100 animate-pulse'
                            : 'bg-white/8 hover:bg-white/14 border-white/15'
                        }`}
                      >
                        {isRecordingVoice ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            Stop & Encrypt ({formatDuration(recordingSec)})
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5 text-emerald-300" />
                            Record Voice
                          </>
                        )}
                      </button>

                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/8 hover:bg-white/14 border border-white/15 cursor-pointer">
                        <Film className="w-3.5 h-3.5 text-sky-300" />
                        Video
                        <input
                          type="file"
                          accept="video/*"
                          disabled={uploadingMedia}
                          onChange={(e) => handleFileUpload(e, 'video')}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {uploadingMedia && (
                    <p className="text-xs text-[#e6c88a]">
                      Encrypting media bytes locally and uploading ciphertext...
                    </p>
                  )}

                  {draftAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {draftAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs bg-white/6 border border-white/12"
                        >
                          <span className="truncate max-w-[180px]">{att.fileName}</span>
                          <span className="text-[10px] text-[#9b9487]">
                            {formatBytes(att.sizeBytes)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftAttachment(att)}
                            aria-label={`Remove ${att.fileName}`}
                            className="text-rose-300 hover:text-rose-100"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-[11px] font-semibold mb-1 text-[#d6cfc0]">
                    Tags (comma-separated, encrypted inside entry)
                  </label>
                  <input
                    type="text"
                    value={draftTagsText}
                    onChange={(e) => setDraftTagsText(e.target.value)}
                    placeholder="gratitude, midnight thoughts, milestone"
                    className="w-full rounded-xl px-3.5 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#f3efe6',
                    }}
                  />
                </div>

                {composerError && (
                  <div
                    role="alert"
                    className="rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 bg-rose-500/15 border border-rose-400/45 text-rose-100"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                    <span className="break-words">{composerError}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopVoiceRecordingCleanup();
                      setComposerOpen(false);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/15"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEntry || uploadingMedia || isRecordingVoice}
                    className="px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                    style={{
                      background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                      color: '#12100c',
                    }}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {savingEntry
                      ? 'Encrypting...'
                      : draftKind === 'future-letter'
                        ? 'Encrypt & Seal Time Capsule'
                        : 'Encrypt & Save to Vault'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ============== VAULT SECURITY SETTINGS MODAL ============== */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: '#111522',
                border: '1px solid rgba(214, 178, 114, 0.45)',
                color: '#f3efe6',
              }}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3
                  className="text-lg font-bold flex items-center gap-2"
                  style={{ fontFamily: 'var(--era-font-display)' }}
                >
                  <KeyRound className="w-4 h-4 text-[#d6b272]" />
                  Secret Diary Vault Security
                </h3>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close vault settings"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Storage Settings (BYOK) — Styled with Active Theme Tokens */}
              <div
                className="p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                    Storage Settings (BYOK)
                  </h4>
                  <span className="text-[10px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                    AES-GCM encrypted in all modes
                  </span>
                </div>

                <div className="space-y-2">
                  {(
                    [
                      {
                        id: 'indexeddb' as DiaryStorageMode,
                        title: 'Device Local Storage (IndexedDB)',
                        badge: 'Default',
                        desc: 'Fast, private browser storage with zero cloud or 1 MB document limits.',
                        icon: HardDrive,
                      },
                      {
                        id: 'firestore' as DiaryStorageMode,
                        title: 'Cloud (Firestore)',
                        badge: 'Text < 900 KB',
                        desc: 'Syncs encrypted text entries to Firestore; media stays encrypted locally.',
                        icon: Database,
                      },
                      {
                        id: 'byok' as DiaryStorageMode,
                        title: 'BYOK Custom Cloud Storage',
                        badge: 'Your Bucket',
                        desc: 'Store encrypted photos & voice notes on Cloudinary, Supabase, or custom URL.',
                        icon: Cloud,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = storageSettings.mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setStorageSettings((prev) => ({ ...prev, mode: opt.id }))
                        }
                        className="w-full text-left p-2.5 flex items-start gap-2.5 transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'var(--era-accent-soft)'
                            : 'var(--era-surface-alt)',
                          border: active
                            ? '1.5px solid var(--era-accent)'
                            : '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                          color: 'var(--era-text-primary)',
                        }}
                      >
                        <Icon
                          className="w-4 h-4 mt-0.5 shrink-0"
                          style={{ color: active ? 'var(--era-accent)' : 'var(--era-text-muted)' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{opt.title}</span>
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 era-mono"
                              style={{
                                backgroundColor: 'var(--era-surface)',
                                border: '1px solid var(--era-border)',
                                borderRadius: '4px',
                                color: active ? 'var(--era-accent)' : 'var(--era-text-muted)',
                              }}
                            >
                              {opt.badge}
                            </span>
                          </div>
                          <p
                            className="text-[11px] mt-0.5 leading-snug"
                            style={{ color: 'var(--era-text-secondary)' }}
                          >
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {storageSettings.mode === 'byok' && (
                  <div
                    className="p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'cloudinary' as ByokStorageProvider, label: 'Cloudinary' },
                          { id: 'supabase' as ByokStorageProvider, label: 'Supabase' },
                          { id: 'custom' as ByokStorageProvider, label: 'Custom URL' },
                        ] as const
                      ).map((prov) => (
                        <button
                          key={prov.id}
                          type="button"
                          onClick={() =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              byokProvider: prov.id,
                            }))
                          }
                          className="py-1.5 text-[11px] font-bold"
                          style={{
                            backgroundColor:
                              storageSettings.byokProvider === prov.id
                                ? 'var(--era-accent)'
                                : 'var(--era-surface)',
                            color:
                              storageSettings.byokProvider === prov.id
                                ? 'var(--era-accent-text)'
                                : 'var(--era-text-secondary)',
                            border: '1px solid var(--era-border)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          {prov.label}
                        </button>
                      ))}
                    </div>

                    {storageSettings.byokProvider === 'cloudinary' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={storageSettings.cloudinaryCloudName}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              cloudinaryCloudName: e.target.value,
                            }))
                          }
                          placeholder="Cloudinary Cloud Name (e.g. demo-cloud)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                        <input
                          type="text"
                          value={storageSettings.cloudinaryUploadPreset}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              cloudinaryUploadPreset: e.target.value,
                            }))
                          }
                          placeholder="Unsigned Upload Preset (raw uploads enabled)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                      </div>
                    )}

                    {storageSettings.byokProvider === 'supabase' && (
                      <div className="space-y-2">
                        <input
                          type="url"
                          value={storageSettings.supabaseUrl}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              supabaseUrl: e.target.value,
                            }))
                          }
                          placeholder="Supabase Project URL (https://xyz.supabase.co)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                        <input
                          type="text"
                          value={storageSettings.supabaseBucket}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              supabaseBucket: e.target.value,
                            }))
                          }
                          placeholder="Storage Bucket Name (e.g. diary-vault)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                        <input
                          type="password"
                          value={storageSettings.supabaseAnonKey}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              supabaseAnonKey: e.target.value,
                            }))
                          }
                          placeholder="Supabase Anon Key (saved locally in browser)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                      </div>
                    )}

                    {storageSettings.byokProvider === 'custom' && (
                      <div className="space-y-2">
                        <input
                          type="url"
                          value={storageSettings.customUploadUrl}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              customUploadUrl: e.target.value,
                            }))
                          }
                          placeholder="Custom Upload Endpoint URL (POST multipart/form-data)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                        <input
                          type="text"
                          value={storageSettings.customUploadPreset}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              customUploadPreset: e.target.value,
                            }))
                          }
                          placeholder="Optional Upload Preset"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                        <input
                          type="password"
                          value={storageSettings.customAuthHeader}
                          onChange={(e) =>
                            setStorageSettings((prev) => ({
                              ...prev,
                              customAuthHeader: e.target.value,
                            }))
                          }
                          placeholder="Optional Authorization Header (e.g. Bearer ...)"
                          className="w-full px-3 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border-strong)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px]" style={{ color: 'var(--era-success)' }}>
                    {storageSavedBanner}
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveStorageSettings}
                    className="px-3.5 py-1.5 text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Save Storage Settings
                  </button>
                </div>
              </div>

              {/* Auto-Lock Timeout */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <p className="text-xs font-semibold text-[#e6decb]">
                  Idle Auto-Lock Timeout (wipes key from browser memory)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[2, 5, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleChangeAutoLock(mins)}
                      className="py-2 rounded-xl text-xs font-semibold"
                      style={{
                        backgroundColor:
                          config?.autoLockMinutes === mins
                            ? 'rgba(214, 178, 114, 0.24)'
                            : 'rgba(255,255,255,0.05)',
                        border:
                          config?.autoLockMinutes === mins
                            ? '1px solid #d6b272'
                            : '1px solid rgba(255,255,255,0.1)',
                        color: config?.autoLockMinutes === mins ? '#f8e2b5' : '#b7b0a2',
                      }}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              {/* Change Passphrase */}
              <form onSubmit={handleChangePassphrase} className="space-y-3 border-t border-white/10 pt-4">
                <p className="text-xs font-semibold text-[#e6decb]">Change Vault Passphrase</p>
                <input
                  type="password"
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  placeholder="Current passphrase"
                  autoComplete="current-password"
                  className="w-full rounded-xl px-3 py-2 text-xs outline-none bg-white/5 border border-white/15"
                />
                <input
                  type="password"
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  placeholder="New passphrase (10+ mixed characters recommended)"
                  autoComplete="new-password"
                  className="w-full rounded-xl px-3 py-2 text-xs outline-none bg-white/5 border border-white/15"
                />
                {newPassInput.length > 0 && newPassStrength.warning && (
                  <p className="text-[11px] text-amber-200">{newPassStrength.warning}</p>
                )}
                <input
                  type="password"
                  value={confirmNewPassInput}
                  onChange={(e) => setConfirmNewPassInput(e.target.value)}
                  placeholder="Confirm new passphrase"
                  autoComplete="new-password"
                  className="w-full rounded-xl px-3 py-2 text-xs outline-none bg-white/5 border border-white/15"
                />
                {settingsError && (
                  <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/35 rounded-lg px-3 py-2">
                    {settingsError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={settingsBusy}
                  className="w-full py-2.5 rounded-xl text-xs font-bold disabled:opacity-50"
                  style={{
                    background: 'linear-gradient(135deg, #d6b272, #b88c46)',
                    color: '#12100c',
                  }}
                >
                  {settingsBusy ? 'Re-wrapping Master Key...' : 'Update Passphrase'}
                </button>
              </form>

              {/* Permanent Vault Wipe */}
              <div className="space-y-2.5 border-t border-rose-500/30 pt-4">
                <p className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Danger Zone: Permanently Wipe Secret Diary
                </p>
                <p className="text-[11px] text-[#b7b0a2] leading-relaxed">
                  Deletes all encrypted diary entries, all encrypted Storage photos/voice/video
                  blobs, and your vault header. Type <span className="era-mono font-bold">WIPE DIARY</span>{' '}
                  below to unlock permanent erasure.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wipePhrase}
                    onChange={(e) => setWipePhrase(e.target.value)}
                    placeholder="WIPE DIARY"
                    className="flex-1 rounded-xl px-3 py-2 text-xs era-mono outline-none bg-white/5 border border-rose-500/40"
                  />
                  <button
                    type="button"
                    disabled={settingsBusy || wipePhrase.trim() !== 'WIPE DIARY'}
                    onClick={handleWipeFromSettings}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-40 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Wipe All
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

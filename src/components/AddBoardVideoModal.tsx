import React, { useRef, useState } from 'react';
import { Film, Link2, Loader2, Upload, X } from 'lucide-react';
import {
  processVideoLinkUrl,
  uploadBoardVideoFile,
  type ProcessedBoardVideo,
} from '../services/boardMediaService';

interface AddBoardVideoModalProps {
  open: boolean;
  uid?: string;
  folder: 'memories' | 'vision';
  cardClass?: string;
  onClose: () => void;
  onVideoReady: (video: ProcessedBoardVideo) => void;
}

export const AddBoardVideoModal: React.FC<AddBoardVideoModalProps> = ({
  open,
  uid,
  folder,
  cardClass = '',
  onClose,
  onVideoReady,
}) => {
  const [tab, setTab] = useState<'upload' | 'link'>('upload');
  const [linkUrl, setLinkUrl] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setError(null);
    setBusy(true);
    try {
      const processed = await uploadBoardVideoFile(uid, folder, file, title.trim() || undefined);
      setTitle('');
      setLinkUrl('');
      onVideoReady(processed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach video.');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim() || busy) return;
    setError(null);
    setBusy(true);
    try {
      const processed = await processVideoLinkUrl(linkUrl, title.trim() || undefined);
      setTitle('');
      setLinkUrl('');
      onVideoReady(processed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load that video link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.62)', backdropFilter: 'blur(4px)' }}
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md p-5 space-y-4 shadow-2xl ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          color: 'var(--era-text-primary)',
          border: '1.5px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold era-display flex items-center gap-2">
            <Film className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
            Add Video to Board
          </h3>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close video dialog"
            className="p-1 rounded hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTab('upload');
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition-colors"
            style={{
              backgroundColor: tab === 'upload' ? 'var(--era-accent)' : 'var(--era-surface-alt)',
              color: tab === 'upload' ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Video
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('link');
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition-colors"
            style={{
              backgroundColor: tab === 'link' ? 'var(--era-accent)' : 'var(--era-surface-alt)',
              color: tab === 'link' ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Link2 className="w-3.5 h-3.5" />
            Paste Video Link
          </button>
        </div>

        {/* Optional Title */}
        <div className="space-y-1">
          <label className="block text-[11px] font-semibold" style={{ color: 'var(--era-text-secondary)' }}>
            Video Caption / Title (optional)
          </label>
          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sunset clip, Concert highlight, Vision reel..."
            className="w-full px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
        </div>

        {error && (
          <p
            className="text-xs px-3 py-2 rounded-lg"
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              color: 'var(--era-danger)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
            }}
          >
            {error}
          </p>
        )}

        {tab === 'upload' ? (
          <div className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              onChange={(e) => void handleFilePick(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="w-full p-6 rounded-xl border-2 border-dashed text-center space-y-2 transition-opacity hover:opacity-90 disabled:opacity-55"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              {busy ? (
                <Loader2 className="w-6 h-6 mx-auto animate-spin" style={{ color: 'var(--era-accent)' }} />
              ) : (
                <Upload className="w-6 h-6 mx-auto" style={{ color: 'var(--era-accent)' }} />
              )}
              <p className="text-xs font-bold">
                {busy ? 'Processing & generating thumbnail...' : 'Choose a short video (.mp4, .webm, .mov)'}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Up to 50 MB · Saves cleanly with native playback controls &amp; PNG/PDF export thumbnail
              </p>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleLinkSubmit(e)} className="space-y-3">
            <div className="space-y-1">
              <label
                className="block text-[11px] font-semibold"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                YouTube URL or Direct MP4 / WebM Link
              </label>
              <input
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=... or https://example.com/clip.mp4"
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-semibold border rounded"
                style={{ borderColor: 'var(--era-border-strong)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !linkUrl.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {busy ? 'Adding...' : 'Pin Video Card'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  GripVertical,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { uploadUserImage } from '../services/phase4Service';
import type { CheckItem, DreamCategory, UserGoal } from '../types';

interface MyDreamsViewProps {
  cardClass: string;
  buttonClass: string;
}

const DREAM_CATEGORIES: Array<{ id: DreamCategory | 'all'; label: string; gradient: string }> = [
  { id: 'all', label: 'All Dreams', gradient: 'linear-gradient(135deg, #6366F1, #EC4899)' },
  { id: 'short-term', label: 'Short-Term', gradient: 'linear-gradient(135deg, #06B6D4, #3B82F6)' },
  { id: 'long-term', label: 'Long-Term', gradient: 'linear-gradient(135deg, #8B5CF6, #6366F1)' },
  { id: 'career', label: 'Career', gradient: 'linear-gradient(135deg, #0F172A, #334155)' },
  { id: 'financial', label: 'Financial', gradient: 'linear-gradient(135deg, #059669, #10B981)' },
  {
    id: 'personal-development',
    label: 'Personal Growth',
    gradient: 'linear-gradient(135deg, #F59E0B, #EF4444)',
  },
  { id: 'education', label: 'Education', gradient: 'linear-gradient(135deg, #2563EB, #7C3AED)' },
  { id: 'fitness', label: 'Fitness', gradient: 'linear-gradient(135deg, #EC4899, #F97316)' },
  { id: 'travel', label: 'Travel Bucket List', gradient: 'linear-gradient(135deg, #14B8A6, #0EA5E9)' },
];

function categoryMeta(cat?: DreamCategory) {
  return (
    DREAM_CATEGORIES.find((c) => c.id === cat) ||
    DREAM_CATEGORIES.find((c) => c.id === 'short-term')!
  );
}

export const MyDreamsView: React.FC<MyDreamsViewProps> = ({ cardClass, buttonClass }) => {
  const { user, goals, addGoal, editGoal, setGoalProgress, removeGoal } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();

  const [categoryFilter, setCategoryFilter] = useState<DreamCategory | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Create form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DreamCategory>('short-term');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Milestone draft inside expanded card
  const [milestoneDraft, setMilestoneDraft] = useState('');

  const boardGoals = useMemo(() => {
    return goals
      .filter((g) => (showArchived ? g.status === 'archived' : g.status !== 'archived'))
      .filter((g) => categoryFilter === 'all' || (g.category || 'short-term') === categoryFilter)
      .sort((a, b) => {
        const orderA = a.boardOrder ?? 9999;
        const orderB = b.boardOrder ?? 9999;
        if (orderA !== orderB) return orderA - orderB;
        return 0;
      });
  }, [goals, showArchived, categoryFilter]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingImage(true);
    try {
      const url = await uploadUserImage(user.uid, 'dreams', file);
      setImageUrl(url);
      notify('Vision image attached', undefined, 'success');
    } catch (err) {
      notify(
        'Image upload failed',
        err instanceof Error ? err.message : 'Please try a smaller image.',
        'danger'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCardImageReplace = async (goal: UserGoal, file: File) => {
    if (!user || goal.status === 'archived') return;
    try {
      const url = await uploadUserImage(user.uid, 'dreams', file);
      await editGoal(goal.id, { imageUrl: url });
      setBrokenImages((prev) => ({ ...prev, [goal.id]: false }));
      notify('Vision board image updated', goal.title, 'success');
    } catch {
      notify('Could not attach image', undefined, 'danger');
    }
  };

  const handleCreateDream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      const catInfo = categoryMeta(category);
      await addGoal({
        title: title.trim(),
        lifeArea: catInfo.label,
        targetDate,
        category,
        notes: notes.trim(),
        imageUrl,
        boardOrder: goals.length,
        milestones: [],
      });
      setTitle('');
      setTargetDate('');
      setNotes('');
      setImageUrl('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const reorderGoals = async (sourceId: string, targetId: string) => {
    if (sourceId === targetId || showArchived) return;
    const list = [...boardGoals];
    const fromIdx = list.findIndex((g) => g.id === sourceId);
    const toIdx = list.findIndex((g) => g.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    playThemeTapSound();
    await Promise.all(
      list.map((g, idx) =>
        g.boardOrder !== idx ? editGoal(g.id, { boardOrder: idx }) : Promise.resolve()
      )
    );
  };

  const moveRelative = async (goalId: string, dir: -1 | 1) => {
    const idx = boardGoals.findIndex((g) => g.id === goalId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= boardGoals.length) return;
    await reorderGoals(goalId, boardGoals[targetIdx].id);
  };

  const handleAddMilestone = async (goal: UserGoal, e: React.FormEvent) => {
    e.preventDefault();
    if (!milestoneDraft.trim() || goal.status === 'archived') return;
    playThemeTapSound();
    const existing = goal.milestones || [];
    const nextMilestones: CheckItem[] = [
      ...existing,
      { id: `gm-${Date.now()}`, title: milestoneDraft.trim().slice(0, 120), done: false },
    ].slice(0, 20);
    const pct = Math.round(
      (nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100
    );
    setMilestoneDraft('');
    await editGoal(goal.id, { milestones: nextMilestones, progress: pct });
  };

  const handleToggleMilestone = async (goal: UserGoal, mId: string) => {
    if (goal.status === 'archived') return;
    playThemeTapSound();
    const nextMilestones = (goal.milestones || []).map((m) =>
      m.id === mId ? { ...m, done: !m.done } : m
    );
    const pct =
      nextMilestones.length > 0
        ? Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100)
        : goal.progress;
    await editGoal(goal.id, {
      milestones: nextMilestones,
      progress: pct,
      status: pct >= 100 ? 'completed' : 'active',
    });
  };

  const handleRemoveMilestone = async (goal: UserGoal, mId: string) => {
    if (goal.status === 'archived') return;
    const nextMilestones = (goal.milestones || []).filter((m) => m.id !== mId);
    await editGoal(goal.id, { milestones: nextMilestones });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            MY DREAMS · Vision Board
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Drag and arrange your {theme.vocabulary.goals.toLowerCase()}, attach vision imagery,
            and break big ambitions into milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: showArchived ? 'var(--era-accent-soft)' : 'var(--era-surface)',
              color: showArchived ? 'var(--era-accent)' : 'var(--era-text-secondary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Archive className="w-3.5 h-3.5" />
            {showArchived ? 'Viewing Archived' : 'Archived'}
          </button>
          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setComposerOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-4 h-4" />
            Add Dream
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-1.5">
        {DREAM_CATEGORIES.map((c) => {
          const active = categoryFilter === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setCategoryFilter(c.id);
              }}
              className="px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Create Dream Form */}
      {composerOpen && (
        <form
          onSubmit={handleCreateDream}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Pin New Dream to Vision Board</h2>
            <button type="button" onClick={() => setComposerOpen(false)} aria-label="Close form">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Dream title (e.g. Solo trip to Kyoto, Launch SaaS)"
              className="sm:col-span-2 px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DreamCategory)}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              {DREAM_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="px-3 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            <textarea
              rows={2}
              maxLength={1500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why does this dream matter? What does success feel like?"
              className="flex-1 w-full p-3 text-xs outline-none resize-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleImagePick(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {uploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                {imageUrl ? 'Image Ready' : 'Attach Photo'}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-4 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {saving ? 'Pinning...' : 'Pin Dream'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Drag-and-Drop Vision Board Grid */}
      {boardGoals.length === 0 ? (
        <div
          className={`p-10 text-center space-y-2 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <Sparkles className="w-6 h-6 mx-auto opacity-60" />
          <p className="text-base font-bold era-display">
            {showArchived ? 'No archived dreams' : theme.vocabulary.emptyGoalsTitle}
          </p>
          <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--era-text-muted)' }}>
            {showArchived
              ? 'Dreams you archive will rest quietly here.'
              : 'Pin your short-term wins, long-term ambitions, career goals, or travel bucket list items onto your vision board.'}
          </p>
        </div>
      ) : (
        <div
          className="p-4 sm:p-6"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            backgroundImage:
              'radial-gradient(color-mix(in srgb, var(--era-border-strong) 45%, transparent) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            border: '1.5px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="columns-1 md:columns-2 xl:columns-3 gap-6">
            {boardGoals.map((goal, idx) => {
              const cat = categoryMeta(goal.category);
              const isExpanded = expandedId === goal.id;
              const hasValidImage = Boolean(goal.imageUrl) && !brokenImages[goal.id];
              const milestones = goal.milestones || [];
              const tiltAngles = ['-1.3deg', '1.1deg', '-0.7deg', '1.4deg', '-1deg', '0.8deg'];
              const tilt = tiltAngles[idx % tiltAngles.length];
              // Alternate between full-bleed photo poster, Polaroid cutout, and sticky-note affirmation
              const isStickyNote = !hasValidImage;
              const isPolaroidStyle = hasValidImage && idx % 2 === 1;
              const aspectChoices = ['aspect-[4/5]', 'aspect-[4/3]', 'aspect-square', 'aspect-[5/4]'];
              const photoAspect = aspectChoices[idx % aspectChoices.length];
              const usesWashiTape = idx % 2 === 1;

              return (
                <article
                  key={goal.id}
                  draggable={!showArchived}
                  onDragStart={(e) => {
                    setDraggedId(goal.id);
                    e.dataTransfer.setData('text/plain', goal.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedId && draggedId !== goal.id) setDragOverId(goal.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverId(null);
                    const src = e.dataTransfer.getData('text/plain') || draggedId;
                    if (src) void reorderGoals(src, goal.id);
                    setDraggedId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`group relative break-inside-avoid mb-7 transition-all duration-300 ease-out hover:z-20 [transform:rotate(var(--pin-tilt))] hover:[transform:rotate(0deg)_translateY(-5px)] motion-reduce:[transform:none] motion-reduce:hover:[transform:none] ${cardClass}`}
                  style={
                    {
                      '--pin-tilt': tilt,
                      backgroundColor: isStickyNote
                        ? idx % 2 === 0
                          ? 'color-mix(in srgb, var(--era-accent) 13%, var(--era-surface))'
                          : 'color-mix(in srgb, var(--era-secondary) 14%, var(--era-surface))'
                        : 'var(--era-surface)',
                      border:
                        dragOverId === goal.id
                          ? '2px dashed var(--era-accent)'
                          : isStickyNote
                            ? '1px solid color-mix(in srgb, var(--era-accent) 32%, var(--era-border))'
                            : '1px solid var(--era-border-strong)',
                      borderRadius: isStickyNote
                        ? '4px'
                        : isPolaroidStyle
                          ? 'calc(var(--era-radius-card) * 0.55)'
                          : 'var(--era-radius-card)',
                      boxShadow: 'var(--era-card-shadow)',
                    } as React.CSSProperties
                  }
                >
                  {/* Tactile Push-Pin or Translucent Washi Tape Accent */}
                  {usesWashiTape ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 rotate-[-2deg] rounded-[2px] z-20"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--era-accent) 44%, transparent)',
                        border: '1px solid color-mix(in srgb, var(--era-accent) 50%, var(--era-border))',
                        backdropFilter: 'blur(2px)',
                      }}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full z-20 flex items-center justify-center shadow-md"
                      style={{
                        backgroundColor: idx % 3 === 0 ? 'var(--era-accent)' : 'var(--era-secondary)',
                        border: '2px solid var(--era-surface)',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full opacity-75"
                        style={{ backgroundColor: 'var(--era-surface)' }}
                      />
                    </span>
                  )}

                  {/* VISUAL BODY: Full-Bleed Cutout vs Polaroid Cutout vs Sticky-Note Affirmation */}
                  {isStickyNote ? (
                    <div className="p-5 pt-6 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                        <span style={{ color: 'var(--era-accent)' }}>
                          {cat.label}
                          {goal.status === 'completed' ? ' · Realized' : ''}
                        </span>
                        {!showArchived && (
                          <GripVertical
                            className="w-3.5 h-3.5 opacity-45 group-hover:opacity-90 cursor-grab shrink-0 transition-opacity"
                            style={{ color: 'var(--era-text-muted)' }}
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <h3
                        className="text-2xl font-bold leading-snug"
                        style={{
                          fontFamily: "'Caveat', var(--era-font-display), cursive",
                          color: 'var(--era-text-primary)',
                        }}
                      >
                        “{goal.title}”
                      </h3>

                      {goal.notes && (
                        <p
                          className="text-xs leading-relaxed"
                          style={{ color: 'var(--era-text-secondary)' }}
                        >
                          {goal.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span
                          className="inline-flex items-center gap-1 era-mono"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          <Calendar className="w-3 h-3" />
                          {goal.targetDate || 'Open era'}
                        </span>
                        <span
                          className="font-bold era-mono"
                          style={{
                            color:
                              goal.status === 'completed'
                                ? 'var(--era-success)'
                                : 'var(--era-accent)',
                          }}
                        >
                          {goal.progress}%
                        </span>
                      </div>
                    </div>
                  ) : isPolaroidStyle ? (
                    <div className="p-2.5 pb-3.5 space-y-3">
                      <div
                        className={`relative ${photoAspect} w-full overflow-hidden`}
                        style={{
                          borderRadius: 'calc(var(--era-radius-input) * 0.5)',
                          border: '1px solid var(--era-border)',
                          backgroundColor: 'var(--era-surface-alt)',
                        }}
                      >
                        <img
                          src={goal.imageUrl}
                          alt={goal.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [goal.id]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </div>

                      <div className="px-1.5 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="text-xl font-bold leading-tight"
                            style={{
                              fontFamily: "'Caveat', var(--era-font-display), cursive",
                              color: 'var(--era-text-primary)',
                            }}
                          >
                            {goal.title}
                          </h3>
                          <span
                            className="text-[11px] font-bold era-mono shrink-0 pt-1"
                            style={{ color: 'var(--era-accent)' }}
                          >
                            {goal.progress}%
                          </span>
                        </div>
                        {goal.notes && (
                          <p
                            className="text-xs leading-snug line-clamp-2"
                            style={{ color: 'var(--era-text-secondary)' }}
                          >
                            {goal.notes}
                          </p>
                        )}
                        <div
                          className="flex items-center justify-between text-[10px] era-mono pt-0.5"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          <span className="uppercase tracking-wider">{cat.label}</span>
                          <span>{goal.targetDate || 'Open era'}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Full-Bleed Edge-to-Edge Collage Poster */
                    <div className="overflow-hidden" style={{ borderRadius: 'inherit' }}>
                      <div className={`relative ${photoAspect} w-full overflow-hidden`}>
                        <img
                          src={goal.imageUrl}
                          alt={goal.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [goal.id]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        {!showArchived && (
                          <span
                            className="absolute top-3 right-3 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-grab"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--era-surface) 88%, transparent)',
                              color: 'var(--era-text-primary)',
                              border: '1px solid var(--era-border)',
                            }}
                            aria-hidden="true"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>

                      <div
                        className="px-3.5 py-3 space-y-1 border-t"
                        style={{
                          backgroundColor: 'var(--era-surface)',
                          borderColor: 'var(--era-border)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="text-sm font-bold era-display leading-snug"
                            style={{ color: 'var(--era-text-primary)' }}
                          >
                            {goal.title}
                          </h3>
                          <span
                            className="text-[11px] font-bold era-mono shrink-0"
                            style={{
                              color:
                                goal.status === 'completed'
                                  ? 'var(--era-success)'
                                  : 'var(--era-accent)',
                            }}
                          >
                            {goal.progress}%
                          </span>
                        </div>
                        {goal.notes && (
                          <p
                            className="text-xs leading-snug line-clamp-2"
                            style={{ color: 'var(--era-text-secondary)' }}
                          >
                            {goal.notes}
                          </p>
                        )}
                        <div
                          className="flex items-center justify-between text-[10px] era-mono pt-0.5"
                          style={{ color: 'var(--era-text-muted)' }}
                        >
                          <span className="uppercase tracking-wider">{cat.label}</span>
                          <span>{goal.targetDate || 'Open era'}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Hairline Theme Progress Strip */}
                  <div
                    className="h-1.5 w-full overflow-hidden"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--era-border) 55%, transparent)' }}
                  >
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${goal.progress}%`,
                        backgroundColor:
                          goal.status === 'completed' ? 'var(--era-success)' : 'var(--era-accent)',
                      }}
                    />
                  </div>

                  {/* Expandable Milestones & Photo Swap Drawer */}
                  {isExpanded && !showArchived && (
                    <div
                      className="p-3.5 space-y-2.5 border-t"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderColor: 'var(--era-border)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">
                          Steps ({milestones.filter((m) => m.done).length}/{milestones.length})
                        </span>
                        <label
                          className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                          style={{ color: 'var(--era-accent)' }}
                        >
                          <ImagePlus className="w-3 h-3" />
                          {hasValidImage ? 'Change Photo' : 'Add Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) void handleCardImageReplace(goal, f);
                            }}
                          />
                        </label>
                      </div>

                      <form onSubmit={(e) => void handleAddMilestone(goal, e)} className="flex gap-1.5">
                        <input
                          type="text"
                          maxLength={120}
                          value={milestoneDraft}
                          onChange={(e) => setMilestoneDraft(e.target.value)}
                          placeholder="Add milestone step..."
                          className="flex-1 px-2.5 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-text-primary)',
                            border: '1px solid var(--era-border)',
                            borderRadius: '6px',
                          }}
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--era-accent)',
                            color: 'var(--era-accent-text)',
                            borderRadius: '6px',
                          }}
                        >
                          +
                        </button>
                      </form>

                      {milestones.map((m) => (
                        <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleToggleMilestone(goal, m.id)}
                            className="flex items-center gap-2 text-left flex-1 min-w-0"
                          >
                            <span
                              className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: m.done ? 'var(--era-success)' : 'var(--era-surface)',
                                color: 'var(--era-accent-text)',
                                border: '1px solid var(--era-border)',
                              }}
                            >
                              {m.done && <Check className="w-3 h-3" />}
                            </span>
                            <span className={m.done ? 'line-through opacity-60 truncate' : 'truncate'}>
                              {m.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveMilestone(goal, m.id)}
                            aria-label="Remove milestone"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Minimal Hover / Focus-Within / Expanded Controls */}
                  <div
                    className={`px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-t transition-opacity duration-200 ${
                      isExpanded
                        ? 'opacity-100'
                        : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                    }`}
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--era-surface) 94%, var(--era-surface-alt))',
                      borderColor: 'var(--era-border)',
                    }}
                  >
                    {!showArchived ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playThemeTapSound();
                              const next = Math.min(100, goal.progress + 25);
                              void setGoalProgress(
                                goal.id,
                                next,
                                next >= 100 ? 'completed' : 'active'
                              );
                            }}
                            className="px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--era-surface-alt)',
                              border: '1px solid var(--era-border)',
                              borderRadius: 'var(--era-radius-button)',
                            }}
                          >
                            +25%
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : goal.id)}
                            className="px-2 py-0.5 text-[11px] font-semibold"
                            style={{ color: 'var(--era-accent)' }}
                          >
                            {isExpanded ? 'Hide Steps' : `Steps (${milestones.length})`}
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => void moveRelative(goal.id, -1)}
                              aria-label="Move dream earlier"
                              className="p-1"
                              style={{ color: 'var(--era-text-muted)' }}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {idx < boardGoals.length - 1 && (
                            <button
                              type="button"
                              onClick={() => void moveRelative(goal.id, 1)}
                              aria-label="Move dream later"
                              className="p-1"
                              style={{ color: 'var(--era-text-muted)' }}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void setGoalProgress(goal.id, goal.progress, 'archived')}
                            aria-label="Archive dream"
                            className="p-1"
                            style={{ color: 'var(--era-text-muted)' }}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeGoal(goal.id)}
                            aria-label="Delete dream"
                            className="p-1"
                            style={{ color: 'var(--era-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-end w-full">
                        <button
                          type="button"
                          onClick={() => void removeGoal(goal.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Permanently
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {boardGoals.map((goal, idx) => {
            const cat = categoryMeta(goal.category);
            const isExpanded = expandedId === goal.id;
            const hasValidImage = Boolean(goal.imageUrl) && !brokenImages[goal.id];
            const milestones = goal.milestones || [];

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
                className={`overflow-hidden flex flex-col transition-all ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border:
                    dragOverId === goal.id
                      ? '2px dashed var(--era-accent)'
                      : '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                {/* Vision Cover Banner (Uploaded photo or clean theme gradient fallback) */}
                <div
                  className="relative h-36 w-full overflow-hidden flex items-end p-3.5"
                  style={{ background: cat.gradient }}
                >
                  {hasValidImage && (
                    <img
                      src={goal.imageUrl}
                      alt={goal.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [goal.id]: true }))
                      }
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(15,23,42,0.78) 0%, rgba(15,23,42,0.12) 70%)',
                    }}
                  />
                  <div className="relative z-10 w-full flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                        {cat.label}
                        {goal.status === 'completed' ? ' · Realized' : ''}
                      </span>
                      <h3 className="text-base font-bold leading-snug truncate">{goal.title}</h3>
                    </div>
                    {!showArchived && (
                      <GripVertical
                        className="w-4 h-4 shrink-0 opacity-75 cursor-grab"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3.5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 era-mono" style={{ color: 'var(--era-text-muted)' }}>
                        <Calendar className="w-3.5 h-3.5" />
                        {goal.targetDate || 'Open timeline'}
                      </span>
                      <span className="font-extrabold era-mono" style={{ color: 'var(--era-accent)' }}>
                        {goal.progress}%
                      </span>
                    </div>

                    <div
                      className="h-2 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--era-surface-alt)' }}
                    >
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${goal.progress}%`,
                          backgroundColor:
                            goal.status === 'completed'
                              ? 'var(--era-success)'
                              : 'var(--era-accent)',
                        }}
                      />
                    </div>

                    {goal.notes && (
                      <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--era-text-secondary)' }}>
                        {goal.notes}
                      </p>
                    )}

                    {/* Expandable Milestones & Image Upload */}
                    {isExpanded && !showArchived && (
                      <div
                        className="p-3 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">
                            Milestones ({milestones.filter((m) => m.done).length}/{milestones.length})
                          </span>
                          <label className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer" style={{ color: 'var(--era-accent)' }}>
                            <ImagePlus className="w-3 h-3" />
                            Change Photo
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
                                  color: '#FFFFFF',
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
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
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
                            className="px-2.5 py-1 text-[11px] font-semibold"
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
                            className="px-2.5 py-1 text-[11px] font-semibold"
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

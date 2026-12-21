import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckSquare,
  Flag,
  FolderKanban,
  GripVertical,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { usePhase4Data } from '../hooks/usePhase4Data';
import type { CheckItem, Project, ProjectCategory, ProjectStatus } from '../types';

interface MyProjectsViewProps {
  cardClass: string;
  buttonClass: string;
}

const CATEGORIES: Array<{ id: ProjectCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Projects' },
  { id: 'personal', label: 'Personal' },
  { id: 'academic', label: 'Academic' },
  { id: 'application', label: 'Applications' },
  { id: 'hackathon', label: 'Hackathon' },
  { id: 'professional', label: 'Professional' },
];

const COLUMNS: Array<{ id: ProjectStatus; title: string; subtitle: string }> = [
  { id: 'todo', title: 'To-Do', subtitle: 'Queued & planned' },
  { id: 'doing', title: 'Doing', subtitle: 'In active motion' },
  { id: 'done', title: 'Done', subtitle: 'Shipped & finished' },
];

function computeProgress(tasks: CheckItem[], milestones: CheckItem[], fallback: number): number {
  const combined = [...tasks, ...milestones];
  if (combined.length === 0) return fallback;
  const doneCount = combined.filter((i) => i.done).length;
  return Math.round((doneCount / combined.length) * 100);
}

export const MyProjectsView: React.FC<MyProjectsViewProps> = ({ cardClass, buttonClass }) => {
  const { playThemeTapSound } = useTheme();
  const { projects, addProject, editProject, removeProject } = usePhase4Data();

  const [categoryFilter, setCategoryFilter] = useState<ProjectCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ProjectStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // New project form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('personal');
  const [status, setStatus] = useState<ProjectStatus>('todo');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Detail modal inputs
  const [newTaskText, setNewTaskText] = useState('');
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState('');

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.notes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [projects, categoryFilter, search]);

  const selectedProject = useMemo<Project | null>(
    () => projects.find((p) => p.id === selectedId) || null,
    [projects, selectedId]
  );

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      await addProject({
        title: title.trim(),
        category,
        status,
        priority,
        deadline,
        notes: notes.trim(),
      });
      setTitle('');
      setDeadline('');
      setNotes('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const moveProject = async (proj: Project, nextStatus: ProjectStatus) => {
    if (proj.status === nextStatus) return;
    playThemeTapSound();
    const nextProgress = nextStatus === 'done' ? 100 : proj.progress;
    await editProject(proj.id, { status: nextStatus, progress: nextProgress });
  };

  const handleAddProjectTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newTaskText.trim()) return;
    playThemeTapSound();
    const nextTasks: CheckItem[] = [
      ...selectedProject.tasks,
      { id: `pt-${Date.now()}`, title: newTaskText.trim().slice(0, 120), done: false },
    ].slice(0, 30);
    setNewTaskText('');
    await editProject(selectedProject.id, {
      tasks: nextTasks,
      progress: computeProgress(nextTasks, selectedProject.milestones, selectedProject.progress),
    });
  };

  const handleToggleProjectTask = async (taskId: string) => {
    if (!selectedProject) return;
    playThemeTapSound();
    const nextTasks = selectedProject.tasks.map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t
    );
    await editProject(selectedProject.id, {
      tasks: nextTasks,
      progress: computeProgress(nextTasks, selectedProject.milestones, selectedProject.progress),
    });
  };

  const handleDeleteProjectTask = async (taskId: string) => {
    if (!selectedProject) return;
    const nextTasks = selectedProject.tasks.filter((t) => t.id !== taskId);
    await editProject(selectedProject.id, {
      tasks: nextTasks,
      progress: computeProgress(nextTasks, selectedProject.milestones, selectedProject.progress),
    });
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newMilestoneText.trim()) return;
    playThemeTapSound();
    const nextMilestones: CheckItem[] = [
      ...selectedProject.milestones,
      {
        id: `pm-${Date.now()}`,
        title: newMilestoneText.trim().slice(0, 120),
        done: false,
        ...(newMilestoneDate ? { targetDate: newMilestoneDate } : {}),
      },
    ].slice(0, 20);
    setNewMilestoneText('');
    setNewMilestoneDate('');
    await editProject(selectedProject.id, {
      milestones: nextMilestones,
      progress: computeProgress(selectedProject.tasks, nextMilestones, selectedProject.progress),
    });
  };

  const handleToggleMilestone = async (mId: string) => {
    if (!selectedProject) return;
    playThemeTapSound();
    const nextMilestones = selectedProject.milestones.map((m) =>
      m.id === mId ? { ...m, done: !m.done } : m
    );
    await editProject(selectedProject.id, {
      milestones: nextMilestones,
      progress: computeProgress(selectedProject.tasks, nextMilestones, selectedProject.progress),
    });
  };

  const handleDeleteMilestone = async (mId: string) => {
    if (!selectedProject) return;
    const nextMilestones = selectedProject.milestones.filter((m) => m.id !== mId);
    await editProject(selectedProject.id, {
      milestones: nextMilestones,
      progress: computeProgress(selectedProject.tasks, nextMilestones, selectedProject.progress),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">MY PROJECTS</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Kanban board for personal, academic, application, hackathon, and professional builds.
          </p>
        </div>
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
          New Project
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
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

        <div className="relative min-w-[200px]">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--era-text-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects..."
            className="w-full pl-8 pr-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
        </div>
      </div>

      {/* Create Project Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreateProject}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Create New Project</h2>
            <button type="button" onClick={() => setComposerOpen(false)} aria-label="Close form">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project title (e.g. AI Hackathon Prototype)"
              className="lg:col-span-2 px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProjectCategory)}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="personal">Personal</option>
              <option value="academic">Academic</option>
              <option value="application">Application</option>
              <option value="hackathon">Hackathon</option>
              <option value="professional">Professional</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'high' | 'medium' | 'low')}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="px-3 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <textarea
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Scope, goals, tech stack, or key deliverables..."
              className="flex-1 w-full p-3 text-xs outline-none resize-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="todo">To-Do</option>
                <option value="doing">Doing</option>
                <option value="done">Done</option>
              </select>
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
                {saving ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 3-Column Kanban Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col, colIdx) => {
          const colProjects = filteredProjects.filter((p) => p.status === col.id);
          const isDropTarget = dragOverCol === col.id;
          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const id = e.dataTransfer.getData('text/plain') || draggedId;
                const found = projects.find((p) => p.id === id);
                if (found) void moveProject(found, col.id);
                setDraggedId(null);
              }}
              className={`p-4 space-y-3 min-h-[340px] transition-colors ${cardClass}`}
              style={{
                backgroundColor: isDropTarget ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                border: isDropTarget
                  ? '2px dashed var(--era-accent)'
                  : '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--era-border)' }}>
                <div>
                  <h2 className="text-sm font-bold era-display">{col.title}</h2>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    {col.subtitle}
                  </p>
                </div>
                <span className="text-xs font-bold era-mono" style={{ color: 'var(--era-accent)' }}>
                  {colProjects.length}
                </span>
              </div>

              {colProjects.length === 0 ? (
                <div
                  className="p-6 text-center text-xs"
                  style={{
                    color: 'var(--era-text-muted)',
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                >
                  Drag a project here or create a new one.
                </div>
              ) : (
                <div className="space-y-3">
                  {colProjects.map((proj) => {
                    const pColor =
                      proj.priority === 'high'
                        ? 'var(--era-danger)'
                        : proj.priority === 'medium'
                          ? 'var(--era-warning)'
                          : 'var(--era-text-muted)';
                    return (
                      <article
                        key={proj.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(proj.id);
                          e.dataTransfer.setData('text/plain', proj.id);
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverCol(null);
                        }}
                        className="p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          border:
                            selectedId === proj.id
                              ? '1.5px solid var(--era-accent)'
                              : '1px solid var(--era-border)',
                          borderRadius: 'var(--era-radius-input)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedId(proj.id)}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="text-sm font-bold leading-snug hover:underline">
                              {proj.title}
                            </p>
                            <p className="text-[11px] mt-0.5 capitalize" style={{ color: 'var(--era-text-muted)' }}>
                              {proj.category} ·{' '}
                              <span style={{ color: pColor }}>{proj.priority}</span>
                              {proj.deadline ? ` · Due ${proj.deadline}` : ''}
                            </p>
                          </button>
                          <GripVertical
                            className="w-4 h-4 shrink-0 opacity-40"
                            aria-hidden="true"
                          />
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                            <span>
                              {proj.tasks.filter((t) => t.done).length}/{proj.tasks.length} tasks ·{' '}
                              {proj.milestones.filter((m) => m.done).length}/{proj.milestones.length}{' '}
                              milestones
                            </span>
                            <span className="font-bold">{proj.progress}%</span>
                          </div>
                          <div
                            className="h-1.5 w-full rounded-full overflow-hidden"
                            style={{ backgroundColor: 'var(--era-surface)' }}
                          >
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: `${proj.progress}%`,
                                backgroundColor:
                                  proj.status === 'done'
                                    ? 'var(--era-success)'
                                    : 'var(--era-accent)',
                              }}
                            />
                          </div>
                        </div>

                        {/* Actions: Open Details + Touch-friendly column move */}
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedId(proj.id)}
                            className="text-[11px] font-semibold"
                            style={{ color: 'var(--era-accent)' }}
                          >
                            Open Workspace
                          </button>
                          <div className="flex items-center gap-1">
                            {colIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => void moveProject(proj, COLUMNS[colIdx - 1].id)}
                                aria-label={`Move ${proj.title} to ${COLUMNS[colIdx - 1].title}`}
                                className="p-1 rounded"
                                style={{ backgroundColor: 'var(--era-surface)' }}
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                            )}
                            {colIdx < COLUMNS.length - 1 && (
                              <button
                                type="button"
                                onClick={() => void moveProject(proj, COLUMNS[colIdx + 1].id)}
                                aria-label={`Move ${proj.title} to ${COLUMNS[colIdx + 1].title}`}
                                className="p-1 rounded"
                                style={{ backgroundColor: 'var(--era-surface)' }}
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Selected Project Detail Workspace */}
      {selectedProject && (
        <section
          className={`p-5 space-y-5 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--era-border)' }}>
            <div>
              <div className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                <h2 className="text-lg font-bold era-display">{selectedProject.title}</h2>
              </div>
              <p className="text-xs mt-0.5 capitalize" style={{ color: 'var(--era-text-muted)' }}>
                {selectedProject.category} · {selectedProject.priority} priority
                {selectedProject.deadline ? ` · Deadline ${selectedProject.deadline}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedProject.status}
                onChange={(e) =>
                  void moveProject(selectedProject, e.target.value as ProjectStatus)
                }
                className="px-2.5 py-1.5 text-xs font-semibold outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="todo">To-Do</option>
                <option value="doing">Doing</option>
                <option value="done">Done</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  void removeProject(selectedProject.id);
                  setSelectedId(null);
                }}
                aria-label="Delete project"
                className="p-1.5 rounded"
                style={{ color: 'var(--era-danger)' }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close project details"
                className="p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notes & Manual Progress */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span style={{ color: 'var(--era-text-muted)' }}>Project Progress</span>
                  <span className="font-bold era-mono">{selectedProject.progress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={selectedProject.progress}
                  onChange={(e) =>
                    void editProject(selectedProject.id, { progress: Number(e.target.value) })
                  }
                  className="w-full"
                  style={{ accentColor: 'var(--era-accent)' }}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  Project Notes
                </label>
                <textarea
                  rows={5}
                  maxLength={2000}
                  defaultValue={selectedProject.notes}
                  key={selectedProject.id}
                  onBlur={(e) => {
                    if (e.target.value !== selectedProject.notes) {
                      void editProject(selectedProject.id, { notes: e.target.value });
                    }
                  }}
                  placeholder="Architecture notes, links, blockers, submission checklists..."
                  className="w-full p-3 text-xs outline-none resize-y"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              </div>
            </div>

            {/* Project Tasks Checklist */}
            <div className="lg:col-span-4 space-y-3">
              <h3 className="text-sm font-bold era-display inline-flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Tasks ({selectedProject.tasks.filter((t) => t.done).length}/
                {selectedProject.tasks.length})
              </h3>
              <form onSubmit={handleAddProjectTask} className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={120}
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Add project task..."
                  className="flex-1 px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!newTaskText.trim()}
                  className="px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  +
                </button>
              </form>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {selectedProject.tasks.map((t) => (
                  <div
                    key={t.id}
                    className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleProjectTask(t.id)}
                      className="flex items-center gap-2 text-left flex-1 min-w-0"
                    >
                      <span
                        className="w-4 h-4 rounded flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: t.done ? 'var(--era-success)' : 'var(--era-surface)',
                          color: '#FFFFFF',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        {t.done && <Check className="w-3 h-3" />}
                      </span>
                      <span className={t.done ? 'line-through opacity-60 truncate' : 'truncate'}>
                        {t.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProjectTask(t.id)}
                      aria-label="Remove task"
                      style={{ color: 'var(--era-text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Project Milestones */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-sm font-bold era-display inline-flex items-center gap-1.5">
                <Flag className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Milestones ({selectedProject.milestones.filter((m) => m.done).length}/
                {selectedProject.milestones.length})
              </h3>
              <form onSubmit={handleAddMilestone} className="space-y-1.5">
                <input
                  type="text"
                  maxLength={120}
                  value={newMilestoneText}
                  onChange={(e) => setNewMilestoneText(e.target.value)}
                  placeholder="Milestone name..."
                  className="w-full px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={newMilestoneDate}
                    onChange={(e) => setNewMilestoneDate(e.target.value)}
                    className="flex-1 px-2 py-1 text-[11px] era-mono outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!newMilestoneText.trim()}
                    className="px-2.5 py-1 text-xs font-semibold disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Add
                  </button>
                </div>
              </form>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {selectedProject.milestones.map((m) => (
                  <div
                    key={m.id}
                    className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleMilestone(m.id)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className={m.done ? 'line-through opacity-60 truncate' : 'font-medium truncate'}>
                        {m.title}
                      </p>
                      {m.targetDate && (
                        <p className="text-[10px] era-mono inline-flex items-center gap-1" style={{ color: 'var(--era-text-muted)' }}>
                          <Calendar className="w-2.5 h-2.5" />
                          {m.targetDate}
                        </p>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMilestone(m.id)}
                      aria-label="Remove milestone"
                      style={{ color: 'var(--era-text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

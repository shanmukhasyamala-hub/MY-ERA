import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { daysUntilDate, getPastDateKeys } from '../utils/lifeMath';
import { AmbientSoundscapeMixer } from './AmbientSoundscapeMixer';
import type { StudySessionKind } from '../types';

interface EducationExtrasPanelProps {
  mode: 'assignments' | 'pomodoro' | 'stats';
  cardClass: string;
  buttonClass: string;
}

const CHART_COLORS = ['#6366F1', '#EC4899', '#10B981', '#F59E0B', '#06B6D4', '#8B5CF6'];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const EducationExtrasPanel: React.FC<EducationExtrasPanelProps> = ({
  mode,
  cardClass,
  buttonClass,
}) => {
  const { profile } = useAuth();
  const { theme, playThemeTapSound } = useTheme();
  const activeChartColors = theme.chartColors?.length ? theme.chartColors : CHART_COLORS;
  const { todayKey, subjects } = useDailyData();
  const { studySessions, addStudySession, editStudySession, removeStudySession } = usePhase4Data();

  const tz = profile?.timezone || 'UTC';
  const examDays = useMemo(
    () => daysUntilDate(profile?.nextExamDate, tz),
    [profile?.nextExamDate, tz]
  );

  // Assignment & Revision form
  const [itemKind, setItemKind] = useState<'assignment' | 'revision'>('assignment');
  const [itemTitle, setItemTitle] = useState('');
  const [itemSubject, setItemSubject] = useState(subjects[0]?.name || 'General');
  const [itemDue, setItemDue] = useState(todayKey);
  const [itemPriority, setItemPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [itemNotes, setItemNotes] = useState('');

  // Subject Notes form
  const [noteSubject, setNoteSubject] = useState(subjects[0]?.name || 'General');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteFilter, setNoteFilter] = useState('ALL');

  // Pomodoro timer state
  const [pomoFocusMin, setPomoFocusMin] = useState(25);
  const [pomoBreakMin, setPomoBreakMin] = useState(5);
  const [pomoPhase, setPomoPhase] = useState<'focus' | 'break'>('focus');
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoSubject, setPomoSubject] = useState(subjects[0]?.name || 'General');
  const [pomoTopic, setPomoTopic] = useState('');

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning]);

  const applyPreset = (focusM: number, breakM: number) => {
    playThemeTapSound();
    setPomoRunning(false);
    setPomoPhase('focus');
    setPomoFocusMin(focusM);
    setPomoBreakMin(breakM);
    setPomoSecondsLeft(focusM * 60);
  };

  const handleLogPomodoro = async () => {
    playThemeTapSound();
    const elapsedMin = Math.max(
      1,
      pomoPhase === 'focus'
        ? Math.round((pomoFocusMin * 60 - pomoSecondsLeft) / 60) || pomoFocusMin
        : pomoFocusMin
    );
    const matchedSubj = subjects.find((s) => s.name === pomoSubject);
    await addStudySession({
      subjectId: matchedSubj?.id || '',
      subjectName: pomoSubject || 'General',
      kind: 'pomodoro',
      title: pomoTopic.trim() || `${pomoSubject || 'Focus'} Pomodoro (${elapsedMin}m)`,
      durationMinutes: elapsedMin,
      dateKey: todayKey,
      completed: true,
      priority: 'medium',
    });
    setPomoTopic('');
    setPomoRunning(false);
    setPomoSecondsLeft(pomoFocusMin * 60);
  };

  const handleCreateAssignmentOrRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    playThemeTapSound();
    const matchedSubj = subjects.find((s) => s.name === itemSubject);
    await addStudySession({
      subjectId: matchedSubj?.id || '',
      subjectName: itemSubject || 'General',
      kind: itemKind as StudySessionKind,
      title: itemTitle.trim(),
      notes: itemNotes.trim(),
      dueDate: itemDue,
      dateKey: todayKey,
      priority: itemPriority,
      completed: false,
      durationMinutes: 0,
    });
    setItemTitle('');
    setItemNotes('');
  };

  const handleCreateSubjectNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    playThemeTapSound();
    const matchedSubj = subjects.find((s) => s.name === noteSubject);
    await addStudySession({
      subjectId: matchedSubj?.id || '',
      subjectName: noteSubject || 'General',
      kind: 'note',
      title: noteTitle.trim(),
      notes: noteBody.trim(),
      dateKey: todayKey,
      completed: false,
      durationMinutes: 0,
    });
    setNoteTitle('');
    setNoteBody('');
  };

  const assignments = useMemo(
    () =>
      studySessions
        .filter((s) => s.kind === 'assignment')
        .sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate)),
    [studySessions]
  );

  const revisions = useMemo(
    () =>
      studySessions
        .filter((s) => s.kind === 'revision')
        .sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate)),
    [studySessions]
  );

  const subjectNotes = useMemo(
    () =>
      studySessions.filter(
        (s) => s.kind === 'note' && (noteFilter === 'ALL' || s.subjectName === noteFilter)
      ),
    [studySessions, noteFilter]
  );

  const pomodoroHistory = useMemo(
    () => studySessions.filter((s) => s.kind === 'pomodoro'),
    [studySessions]
  );

  // Recharts stats datasets
  const last14Keys = useMemo(() => getPastDateKeys(tz, 14), [tz]);
  const dailyStudyChart = useMemo(() => {
    return last14Keys.map((dk) => {
      const mins = pomodoroHistory
        .filter((s) => s.dateKey === dk)
        .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
      return { day: dk.slice(5), minutes: mins };
    });
  }, [last14Keys, pomodoroHistory]);

  const subjectDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of pomodoroHistory) {
      const key = s.subjectName || 'General';
      map.set(key, (map.get(key) || 0) + (s.durationMinutes || 0));
    }
    return Array.from(map.entries())
      .map(([name, minutes]) => ({ name, minutes }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [pomodoroHistory]);

  const totalStudyMinutes = useMemo(
    () => pomodoroHistory.reduce((acc, s) => acc + (s.durationMinutes || 0), 0),
    [pomodoroHistory]
  );

  const subjectOptions = useMemo(() => {
    const names = new Set<string>(['General']);
    for (const s of subjects) names.add(s.name);
    for (const s of studySessions) if (s.subjectName) names.add(s.subjectName);
    return Array.from(names);
  }, [subjects, studySessions]);

  // ================= MODE 1: ASSIGNMENTS, EXAM COUNTDOWN & REVISION PLANNER =================
  if (mode === 'assignments') {
    return (
      <div className="space-y-5">
        {/* Exam Countdown Banner */}
        <section
          className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold" style={{ color: 'var(--era-accent)' }}>
              Exam Countdown
            </p>
            <h2 className="text-lg font-bold era-display">
              {profile?.nextExamName
                ? profile.nextExamName
                : 'Configure your next exam in Semester & Exam Settings'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              {profile?.nextExamDate
                ? `Target date: ${profile.nextExamDate}`
                : 'Track upcoming midterms, finals, or entrance exams with live countdown.'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-3xl font-extrabold era-mono tabular-nums" style={{ color: 'var(--era-accent)' }}>
              {examDays !== null ? (examDays >= 0 ? `${examDays}d` : 'Done') : '—'}
            </p>
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              {assignments.filter((a) => !a.completed).length} pending assignments
            </p>
          </div>
        </section>

        {/* Add Assignment or Revision Plan Item */}
        <form
          onSubmit={handleCreateAssignmentOrRevision}
          className={`p-5 space-y-3 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold era-display">Add Assignment or Revision Topic</h3>
            <div className="flex gap-1.5">
              {(['assignment', 'revision'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setItemKind(k)}
                  className="px-3 py-1 text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: itemKind === k ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                    color: itemKind === k ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              type="text"
              required
              maxLength={140}
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder={
                itemKind === 'assignment'
                  ? 'Assignment title (e.g. Lab 4 Report)'
                  : 'Revision chapter / topic'
              }
              className="lg:col-span-2 px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <select
              value={itemSubject}
              onChange={(e) => setItemSubject(e.target.value)}
              className="px-2.5 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={itemDue}
              onChange={(e) => setItemDue(e.target.value)}
              className="px-2.5 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex gap-2">
              <select
                value={itemPriority}
                onChange={(e) => setItemPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="flex-1 px-2 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="high">High</option>
                <option value="medium">Med</option>
                <option value="low">Low</option>
              </select>
              <button
                type="submit"
                disabled={!itemTitle.trim()}
                className={`inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          <input
            type="text"
            maxLength={300}
            value={itemNotes}
            onChange={(e) => setItemNotes(e.target.value)}
            placeholder="Optional submission link, chapters, or rubric notes..."
            className="w-full px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
        </form>

        {/* Two Columns: Assignments & Revision Planner */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[
            { title: 'Assignment Tracker', list: assignments, empty: 'No assignments queued.' },
            { title: 'Revision Planner', list: revisions, empty: 'No revision topics planned yet.' },
          ].map((col) => (
            <section
              key={col.title}
              className={`p-5 space-y-3 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold era-display">{col.title}</h3>
                <span className="text-xs era-mono" style={{ color: 'var(--era-text-muted)' }}>
                  {col.list.filter((x) => x.completed).length}/{col.list.length} done
                </span>
              </div>

              {col.list.length === 0 ? (
                <p className="text-xs py-6 text-center" style={{ color: 'var(--era-text-muted)' }}>
                  {col.empty}
                </p>
              ) : (
                <div className="space-y-2">
                  {col.list.map((item) => {
                    const overdue = !item.completed && item.dueDate && item.dueDate < todayKey;
                    return (
                      <div
                        key={item.id}
                        className="p-3 flex items-start justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                          border: overdue
                            ? '1px solid var(--era-danger)'
                            : '1px solid var(--era-border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            void editStudySession(item.id, { completed: !item.completed })
                          }
                          className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                        >
                          {item.completed ? (
                            <CheckCircle2
                              className="w-4 h-4 shrink-0 mt-0.5"
                              style={{ color: 'var(--era-success)' }}
                            />
                          ) : (
                            <Circle
                              className="w-4 h-4 shrink-0 mt-0.5"
                              style={{ color: 'var(--era-text-muted)' }}
                            />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-bold ${item.completed ? 'line-through opacity-60' : ''}`}
                            >
                              {item.title}
                            </p>
                            <p className="text-[11px] mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                              {item.subjectName} · Due {item.dueDate || 'TBD'} · {item.priority}
                              {overdue ? ' · Overdue' : ''}
                            </p>
                            {item.notes && (
                              <p className="text-[11px] mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                                {item.notes}
                              </p>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeStudySession(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="p-1 shrink-0"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    );
  }

  // ================= MODE 2: POMODORO FOCUS TIMER, HISTORY & SUBJECT NOTES =================
  if (mode === 'pomodoro') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Pomodoro Focus Timer + Session History */}
        <div className="lg:col-span-6 space-y-5">
          <section
            className={`p-6 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold era-display inline-flex items-center gap-2">
                <Timer className="w-5 h-5" style={{ color: 'var(--era-accent)' }} />
                Pomodoro Focus Timer
              </h2>
              <div className="flex gap-1.5">
                {[
                  { label: '25 / 5', f: 25, b: 5 },
                  { label: '50 / 10', f: 50, b: 10 },
                  { label: '15 / 3', f: 15, b: 3 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p.f, p.b)}
                    className="px-2.5 py-1 text-[11px] font-semibold era-mono"
                    style={{
                      backgroundColor:
                        pomoFocusMin === p.f ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                      color:
                        pomoFocusMin === p.f
                          ? 'var(--era-accent-text)'
                          : 'var(--era-text-secondary)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-center py-4 space-y-2">
              <div className="flex justify-center gap-2">
                {(['focus', 'break'] as const).map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => {
                      setPomoRunning(false);
                      setPomoPhase(ph);
                      setPomoSecondsLeft((ph === 'focus' ? pomoFocusMin : pomoBreakMin) * 60);
                    }}
                    className="px-3 py-1 text-xs font-semibold capitalize"
                    style={{
                      backgroundColor:
                        pomoPhase === ph ? 'var(--era-accent-soft)' : 'transparent',
                      color:
                        pomoPhase === ph ? 'var(--era-accent)' : 'var(--era-text-muted)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {ph}
                  </button>
                ))}
              </div>
              <p className="text-5xl font-extrabold era-mono tabular-nums tracking-tight">
                {formatCountdown(pomoSecondsLeft)}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={pomoSubject}
                onChange={(e) => setPomoSubject(e.target.value)}
                className="px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={100}
                value={pomoTopic}
                onChange={(e) => setPomoTopic(e.target.value)}
                placeholder="Focus topic (e.g. Ch. 5 Practice)"
                className="px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setPomoRunning((r) => !r);
                }}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {pomoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {pomoRunning ? 'Pause' : 'Start Focus'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPomoRunning(false);
                  setPomoSecondsLeft((pomoPhase === 'focus' ? pomoFocusMin : pomoBreakMin) * 60);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => void handleLogPomodoro()}
                className="inline-flex items-center gap-1 px-4 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-success)',
                  color: '#FFFFFF',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Clock className="w-3.5 h-3.5" />
                Log Session
              </button>
            </div>

            {/* Theme-Matched Procedural Ambient Focus Soundscape Mixer */}
            <AmbientSoundscapeMixer />
          </section>

          {/* Study Session History */}
          <section
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold era-display">Study Session History</h3>
              <span className="text-xs era-mono" style={{ color: 'var(--era-text-muted)' }}>
                {pomodoroHistory.length} sessions · {(totalStudyMinutes / 60).toFixed(1)}h total
              </span>
            </div>

            {pomodoroHistory.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--era-text-muted)' }}>
                Complete or log a Pomodoro focus session above to build your study history.
              </p>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {pomodoroHistory.slice(0, 20).map((s) => (
                  <div
                    key={s.id}
                    className="p-3 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{s.title}</p>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {s.subjectName} · {s.dateKey}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold era-mono" style={{ color: 'var(--era-accent)' }}>
                        {s.durationMinutes}m
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeStudySession(s.id)}
                        aria-label="Delete session"
                        style={{ color: 'var(--era-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Subject Notes */}
        <section
          className={`lg:col-span-6 p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold era-display inline-flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Subject Notes
            </h2>
            <select
              value={noteFilter}
              onChange={(e) => setNoteFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="ALL">All Subjects</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleCreateSubjectNote} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                className="px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                maxLength={120}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note heading (e.g. Dynamic Programming formulas)"
                className="sm:col-span-2 px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
            <textarea
              rows={3}
              maxLength={2000}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write lecture summaries, formulas, or key questions..."
              className="w-full p-3 text-xs outline-none resize-y"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!noteTitle.trim()}
                className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Save Subject Note
              </button>
            </div>
          </form>

          {subjectNotes.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--era-text-muted)' }}>
              No subject notes saved yet. Capture class takeaways above.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {subjectNotes.map((n) => (
                <article
                  key={n.id}
                  className="p-3.5 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold">{n.title}</h4>
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        {n.subjectName} · {n.dateKey}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeStudySession(n.id)}
                      aria-label="Delete subject note"
                      style={{ color: 'var(--era-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {n.notes && (
                    <p
                      className="text-xs whitespace-pre-wrap leading-relaxed"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      {n.notes}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ================= MODE 3: RECHARTS STUDY STATISTICS =================
  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Study Hours', value: `${(totalStudyMinutes / 60).toFixed(1)}h` },
          { label: 'Pomodoro Sessions', value: `${pomodoroHistory.length}` },
          {
            label: 'Assignments Done',
            value: `${assignments.filter((a) => a.completed).length}/${assignments.length}`,
          },
          {
            label: 'Revisions Mastered',
            value: `${revisions.filter((r) => r.completed).length}/${revisions.length}`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className={`p-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              {kpi.label}
            </p>
            <p className="text-2xl font-extrabold era-mono tabular-nums mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          className={`lg:col-span-7 p-5 space-y-3 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <h3 className="text-base font-bold era-display">14-Day Study Minutes</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyStudyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--era-border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--era-text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--era-surface)',
                    borderColor: 'var(--era-border-strong)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="minutes" name="Minutes" fill="var(--era-accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section
          className={`lg:col-span-5 p-5 space-y-3 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <h3 className="text-base font-bold era-display">Study Distribution by Subject</h3>
          {subjectDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-center" style={{ color: 'var(--era-text-muted)' }}>
              Log a Pomodoro session to visualize study time across your subjects.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subjectDistribution}
                    dataKey="minutes"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {subjectDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={activeChartColors[idx % activeChartColors.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--era-surface)',
                      borderColor: 'var(--era-border-strong)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

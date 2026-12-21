import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import { usePhase4Data } from '../hooks/usePhase4Data';
import { DAY_NAMES_FULL, DAY_NAMES_SHORT, safeTimezone } from '../utils/lifeMath';
import type { EventRecurrence, EventType, PlannedEvent } from '../types';

interface MyJourneyViewProps {
  cardClass: string;
  buttonClass: string;
}

type CalendarScale = 'day' | 'week' | 'month' | 'year';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const REMINDER_OPTIONS = [
  { value: 0, label: 'No reminder' },
  { value: 15, label: '15 min before' },
  { value: 30, label: '30 min before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
];

interface CalendarItem {
  id: string;
  sourceId: string;
  dateKey: string;
  title: string;
  startTime: string;
  endTime: string;
  kind: 'event' | 'deadline' | 'reminder' | 'task' | 'class' | 'goal' | 'project';
  meta: string;
  completed?: boolean;
  recurrence?: EventRecurrence;
  reminderMinutes?: number;
  rawEvent?: PlannedEvent;
}

function parseDateKey(dateKey: string): { y: number; m: number; d: number } {
  const [yStr, mStr, dStr] = dateKey.split('-');
  return {
    y: Number(yStr) || 2026,
    m: Number(mStr) || 1,
    d: Number(dStr) || 1,
  };
}

function toDateKey(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function shiftDateKey(dateKey: string, days: number): string {
  const { y, m, d } = parseDateKey(dateKey);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function dowOfDateKey(dateKey: string): number {
  const { y, m, d } = parseDateKey(dateKey);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function eventOccursOnDate(ev: PlannedEvent, targetKey: string): boolean {
  if (!ev.dateKey) return false;
  if (targetKey < ev.dateKey) return false;
  if (targetKey === ev.dateKey) return true;
  const rec = ev.recurrence || 'none';
  if (rec === 'none') return false;
  if (rec === 'daily') return true;
  const src = parseDateKey(ev.dateKey);
  const tgt = parseDateKey(targetKey);
  if (rec === 'weekly') {
    return dowOfDateKey(ev.dateKey) === dowOfDateKey(targetKey);
  }
  if (rec === 'monthly') {
    const clampedDay = Math.min(src.d, daysInMonth(tgt.y, tgt.m));
    return tgt.d === clampedDay;
  }
  if (rec === 'yearly') {
    const clampedDay = Math.min(src.d, daysInMonth(tgt.y, src.m));
    return tgt.m === src.m && tgt.d === clampedDay;
  }
  return false;
}

export const MyJourneyView: React.FC<MyJourneyViewProps> = ({ cardClass, buttonClass }) => {
  const { profile, goals } = useAuth();
  const { playThemeTapSound } = useTheme();
  const {
    todayKey,
    events,
    tasks,
    timetable,
    addEvent,
    editEvent,
    removeEvent,
    toggleTaskComplete,
  } = useDailyData();
  const { projects } = usePhase4Data();

  const tz = safeTimezone(profile?.timezone);
  const [scale, setScale] = useState<CalendarScale>('month');
  const [cursorDate, setCursorDate] = useState(todayKey);
  const [composerOpen, setComposerOpen] = useState(false);

  // Event Composer State
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(todayKey);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [eventType, setEventType] = useState<EventType>('event');
  const [recurrence, setRecurrence] = useState<EventRecurrence>('none');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [lifeArea, setLifeArea] = useState('Personal');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const cursorParts = useMemo(() => parseDateKey(cursorDate), [cursorDate]);

  // Build items for any single dateKey (includes recurring events dynamically past 2027+)
  const getItemsForDate = useMemo(() => {
    return (dateKey: string): CalendarItem[] => {
      const dow = dowOfDateKey(dateKey);
      const list: CalendarItem[] = [];

      // 1. Planned Events (including recurrence expansion)
      for (const ev of events) {
        if (eventOccursOnDate(ev, dateKey)) {
          list.push({
            id: `ev-${ev.id}-${dateKey}`,
            sourceId: ev.id,
            dateKey,
            title: ev.title,
            startTime: ev.startTime || '09:00',
            endTime: ev.endTime || '',
            kind: ev.eventType || 'event',
            meta: [
              ev.lifeArea,
              ev.recurrence && ev.recurrence !== 'none' ? `Repeats ${ev.recurrence}` : '',
              ev.reminderMinutes ? `Reminder ${ev.reminderMinutes}m` : '',
            ]
              .filter(Boolean)
              .join(' · '),
            completed: ev.completed,
            recurrence: ev.recurrence,
            reminderMinutes: ev.reminderMinutes,
            rawEvent: ev,
          });
        }
      }

      // 2. Tasks with matching dueDate
      for (const t of tasks) {
        if (t.dueDate === dateKey) {
          list.push({
            id: `task-${t.id}`,
            sourceId: t.id,
            dateKey,
            title: t.title,
            startTime: '23:59',
            endTime: '',
            kind: 'task',
            meta: `Task · ${t.priority} priority`,
            completed: t.completed,
          });
        }
      }

      // 3. Weekly Timetable classes
      for (const slot of timetable) {
        if (slot.dayOfWeek === dow) {
          list.push({
            id: `cls-${slot.id}-${dateKey}`,
            sourceId: slot.id,
            dateKey,
            title: slot.subjectName,
            startTime: slot.startTime,
            endTime: slot.endTime,
            kind: 'class',
            meta: [slot.room, 'Class'].filter(Boolean).join(' · '),
          });
        }
      }

      // 4. Goals / Dreams target dates
      for (const g of goals) {
        if (g.targetDate === dateKey && g.status !== 'archived') {
          list.push({
            id: `goal-${g.id}`,
            sourceId: g.id,
            dateKey,
            title: `Dream Target: ${g.title}`,
            startTime: '18:00',
            endTime: '',
            kind: 'goal',
            meta: `${g.progress}% complete`,
            completed: g.status === 'completed',
          });
        }
      }

      // 5. Project Deadlines
      for (const p of projects) {
        if (p.deadline === dateKey) {
          list.push({
            id: `proj-${p.id}`,
            sourceId: p.id,
            dateKey,
            title: `Project Deadline: ${p.title}`,
            startTime: '17:00',
            endTime: '',
            kind: 'project',
            meta: `${p.category} · ${p.progress}%`,
            completed: p.status === 'done',
          });
        }
      }

      return list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    };
  }, [events, tasks, timetable, goals, projects]);

  // Navigation helpers (scales cleanly for any year — 2026, 2027, 2028, 2035, 2050+)
  const navigateCursor = (dir: -1 | 1) => {
    playThemeTapSound();
    if (scale === 'day') {
      setCursorDate(shiftDateKey(cursorDate, dir));
    } else if (scale === 'week') {
      setCursorDate(shiftDateKey(cursorDate, dir * 7));
    } else if (scale === 'month') {
      let nextM = cursorParts.m + dir;
      let nextY = cursorParts.y;
      if (nextM < 1) {
        nextM = 12;
        nextY -= 1;
      } else if (nextM > 12) {
        nextM = 1;
        nextY += 1;
      }
      setCursorDate(toDateKey(nextY, nextM, Math.min(cursorParts.d, daysInMonth(nextY, nextM))));
    } else {
      const nextY = Math.max(1970, Math.min(2200, cursorParts.y + dir));
      setCursorDate(toDateKey(nextY, cursorParts.m, Math.min(cursorParts.d, daysInMonth(nextY, cursorParts.m))));
    }
  };

  // Week date keys (Sun..Sat)
  const weekKeys = useMemo(() => {
    const dow = dowOfDateKey(cursorDate);
    const startOfWeek = shiftDateKey(cursorDate, -dow);
    return Array.from({ length: 7 }, (_, i) => shiftDateKey(startOfWeek, i));
  }, [cursorDate]);

  // Month grid cells (padded to full weeks)
  const monthCells = useMemo(() => {
    const firstKey = toDateKey(cursorParts.y, cursorParts.m, 1);
    const firstDow = dowOfDateKey(firstKey);
    const totalDays = daysInMonth(cursorParts.y, cursorParts.m);
    const cells: Array<{ dateKey: string | null; dayNum: number }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ dateKey: null, dayNum: 0 });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ dateKey: toDateKey(cursorParts.y, cursorParts.m, d), dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ dateKey: null, dayNum: 0 });
    return cells;
  }, [cursorParts.y, cursorParts.m]);

  const selectedDayItems = useMemo(() => getItemsForDate(cursorDate), [getItemsForDate, cursorDate]);

  const openComposerForDate = (dateKey: string) => {
    setEventDate(dateKey);
    setComposerOpen(true);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    playThemeTapSound();
    setSaving(true);
    try {
      await addEvent({
        title: title.trim(),
        dateKey: eventDate,
        startTime,
        endTime,
        eventType,
        recurrence,
        reminderMinutes,
        lifeArea: lifeArea.trim() || 'Personal',
        notes: notes.trim(),
      });
      setTitle('');
      setNotes('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const kindColor = (kind: CalendarItem['kind']) => {
    switch (kind) {
      case 'deadline':
      case 'project':
        return 'var(--era-danger)';
      case 'reminder':
        return 'var(--era-warning)';
      case 'goal':
        return 'var(--era-success)';
      case 'class':
        return 'var(--era-secondary)';
      default:
        return 'var(--era-accent)';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">MY JOURNEY</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Daily, weekly, monthly, and yearly calendar scaling seamlessly across decades ·
            Timezone: <span className="era-mono">{tz}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => openComposerForDate(cursorDate)}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap ${buttonClass}`}
          style={{
            backgroundColor: 'var(--era-accent)',
            color: 'var(--era-accent-text)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          <Plus className="w-4 h-4" />
          Schedule Event / Reminder
        </button>
      </div>

      {/* Controls Bar: Scale Tabs + Prev/Today/Next + Dynamic Year Jump */}
      <div
        className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        {/* 4 Scale Tabs */}
        <div className="flex items-center gap-1.5">
          {(['day', 'week', 'month', 'year'] as const).map((s) => {
            const active = scale === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setScale(s);
                }}
                className="px-3 py-1.5 text-xs font-semibold capitalize"
                style={{
                  backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                  color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                  borderRadius: 'var(--era-radius-button)',
                  border: '1px solid var(--era-border)',
                }}
              >
                {s}ly
              </button>
            );
          })}
        </div>

        {/* Date Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateCursor(-1)}
            aria-label="Previous period"
            className="p-1.5 rounded"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-sm font-bold era-display min-w-[155px] text-center">
            {scale === 'year'
              ? `${cursorParts.y}`
              : scale === 'month'
                ? `${MONTH_NAMES[cursorParts.m - 1]} ${cursorParts.y}`
                : scale === 'week'
                  ? `${weekKeys[0]} → ${weekKeys[6]}`
                  : `${DAY_NAMES_FULL[dowOfDateKey(cursorDate)]}, ${cursorDate}`}
          </span>

          <button
            type="button"
            onClick={() => navigateCursor(1)}
            aria-label="Next period"
            className="p-1.5 rounded"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCursorDate(todayKey)}
            className="px-2.5 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            Today
          </button>

          {/* Direct Year Input for multi-year planning beyond 2027 */}
          <input
            type="number"
            min={2020}
            max={2150}
            value={cursorParts.y}
            onChange={(e) => {
              const yr = Number(e.target.value);
              if (yr >= 2020 && yr <= 2150) {
                setCursorDate(
                  toDateKey(yr, cursorParts.m, Math.min(cursorParts.d, daysInMonth(yr, cursorParts.m)))
                );
              }
            }}
            aria-label="Jump to year"
            title="Jump to any year (2020–2150)"
            className="w-20 px-2 py-1.5 text-xs era-mono tabular-nums text-center outline-none"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-input)',
            }}
          />
        </div>
      </div>

      {/* Event / Reminder / Deadline / Recurring Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreateEvent}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Schedule Event, Reminder or Deadline</h2>
            <button type="button" onClick={() => setComposerOpen(false)} aria-label="Close form">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Midterm Exam, Weekly Sync, Rent Due)"
              className="sm:col-span-2 px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventType)}
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            >
              <option value="event">Event</option>
              <option value="deadline">Deadline</option>
              <option value="reminder">Reminder</option>
              <option value="task">Scheduled Task Block</option>
            </select>
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="px-3 py-2 text-xs era-mono outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--era-text-muted)' }}>Start Time</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--era-text-muted)' }}>End Time</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--era-text-muted)' }}>Recurrence</span>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as EventRecurrence)}
                className="w-full px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="none">One-time</option>
                <option value="daily">Repeats Daily</option>
                <option value="weekly">Repeats Weekly</option>
                <option value="monthly">Repeats Monthly</option>
                <option value="yearly">Repeats Yearly</option>
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--era-text-muted)' }}>Reminder</span>
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <input
              type="text"
              maxLength={40}
              value={lifeArea}
              onChange={(e) => setLifeArea(e.target.value)}
              placeholder="Life area (Academic, Health, Career...)"
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <input
              type="text"
              maxLength={240}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes or location..."
              className="px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-input)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-3 py-2 text-xs font-semibold"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-4 py-2 text-xs font-semibold disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {saving ? 'Saving...' : 'Save to Calendar'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ================= DAILY VIEW ================= */}
      {scale === 'day' && (
        <section
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold era-display">
              {DAY_NAMES_FULL[dowOfDateKey(cursorDate)]} · {cursorDate}
            </h2>
            <button
              type="button"
              onClick={() => openComposerForDate(cursorDate)}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--era-accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add on this day
            </button>
          </div>

          {selectedDayItems.length === 0 ? (
            <p className="text-xs py-8 text-center" style={{ color: 'var(--era-text-muted)' }}>
              Nothing scheduled on {cursorDate}. Click &ldquo;Schedule Event / Reminder&rdquo; to
              plan your day.
            </p>
          ) : (
            <div className="space-y-2.5">
              {selectedDayItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: kindColor(item.kind) }}
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-bold truncate ${item.completed ? 'line-through opacity-60' : ''}`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs flex flex-wrap items-center gap-2 mt-0.5" style={{ color: 'var(--era-text-muted)' }}>
                        <span className="inline-flex items-center gap-1 era-mono">
                          <Clock className="w-3 h-3" />
                          {item.startTime}
                          {item.endTime ? `–${item.endTime}` : ''}
                        </span>
                        <span>· {item.meta}</span>
                        {item.recurrence && item.recurrence !== 'none' && (
                          <Repeat className="w-3 h-3 inline" />
                        )}
                        {item.reminderMinutes ? <Bell className="w-3 h-3 inline" /> : null}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.rawEvent && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void editEvent(item.rawEvent!.id, {
                              completed: !item.rawEvent!.completed,
                            })
                          }
                          aria-label="Toggle event completed"
                          className="p-1.5 rounded"
                          style={{
                            backgroundColor: item.completed
                              ? 'var(--era-success)'
                              : 'var(--era-surface)',
                            color: item.completed ? '#FFFFFF' : 'var(--era-text-secondary)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeEvent(item.rawEvent!.id)}
                          aria-label="Delete event"
                          className="p-1.5"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {item.kind === 'task' && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = tasks.find((t) => t.id === item.sourceId);
                          if (found) void toggleTaskComplete(found);
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded"
                        style={{
                          backgroundColor: item.completed
                            ? 'var(--era-success)'
                            : 'var(--era-surface)',
                          color: item.completed ? '#FFFFFF' : 'var(--era-text-primary)',
                        }}
                      >
                        {item.completed ? 'Done' : 'Complete'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================= WEEKLY VIEW ================= */}
      {scale === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5">
          {weekKeys.map((dk, idx) => {
            const items = getItemsForDate(dk);
            const isTodayCell = dk === todayKey;
            const isSelected = dk === cursorDate;
            return (
              <div
                key={dk}
                onClick={() => setCursorDate(dk)}
                className={`p-3 space-y-2 min-h-[220px] cursor-pointer ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  border: isTodayCell
                    ? '2px solid var(--era-accent)'
                    : isSelected
                      ? '1.5px solid var(--era-border-strong)'
                      : '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="flex items-center justify-between pb-1.5 border-b" style={{ borderColor: 'var(--era-border)' }}>
                  <div>
                    <span className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-muted)' }}>
                      {DAY_NAMES_SHORT[idx]}
                    </span>
                    <span className="text-sm font-bold era-mono">{dk.slice(8, 10)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openComposerForDate(dk);
                    }}
                    aria-label={`Add event on ${dk}`}
                    className="p-1 rounded"
                    style={{ backgroundColor: 'var(--era-surface-alt)' }}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    Clear
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="p-1.5 text-[11px] rounded"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderLeft: `3px solid ${kindColor(item.kind)}`,
                        }}
                      >
                        <p className="font-semibold truncate">{item.title}</p>
                        <p className="era-mono text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                          {item.startTime}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MONTHLY VIEW ================= */}
      {scale === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section
            className={`lg:col-span-8 p-4 space-y-2 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold pb-1" style={{ color: 'var(--era-text-muted)' }}>
              {DAY_NAMES_SHORT.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell, idx) => {
                if (!cell.dateKey) {
                  return <div key={`empty-${idx}`} className="min-h-[76px]" />;
                }
                const items = getItemsForDate(cell.dateKey);
                const isTodayCell = cell.dateKey === todayKey;
                const isSelected = cell.dateKey === cursorDate;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setCursorDate(cell.dateKey!)}
                    className="p-1.5 min-h-[76px] text-left flex flex-col justify-between transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--era-accent-soft)'
                        : 'var(--era-surface-alt)',
                      border: isTodayCell
                        ? '2px solid var(--era-accent)'
                        : '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <span
                      className="text-xs font-bold era-mono"
                      style={{ color: isTodayCell ? 'var(--era-accent)' : 'var(--era-text-primary)' }}
                    >
                      {cell.dayNum}
                    </span>
                    <div className="space-y-0.5 w-full">
                      {items.slice(0, 2).map((item) => (
                        <div
                          key={item.id}
                          className="text-[10px] truncate px-1 rounded"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: kindColor(item.kind),
                          }}
                        >
                          {item.title}
                        </div>
                      ))}
                      {items.length > 2 && (
                        <div className="text-[9px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                          +{items.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Agenda Sidebar */}
          <section
            className={`lg:col-span-4 p-5 space-y-3.5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold era-display">{cursorDate}</h2>
                <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                  {DAY_NAMES_FULL[dowOfDateKey(cursorDate)]} · {selectedDayItems.length} items
                </p>
              </div>
              <button
                type="button"
                onClick={() => openComposerForDate(cursorDate)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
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

            {selectedDayItems.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--era-text-muted)' }}>
                No scheduled events, classes, or deadlines on this date.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {selectedDayItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderRadius: 'var(--era-radius-input)',
                      border: '1px solid var(--era-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Flag className="w-3 h-3 shrink-0" style={{ color: kindColor(item.kind) }} />
                        <p className={`text-xs font-bold truncate ${item.completed ? 'line-through opacity-60' : ''}`}>
                          {item.title}
                        </p>
                      </div>
                      <p className="text-[11px] mt-0.5 era-mono" style={{ color: 'var(--era-text-muted)' }}>
                        {item.startTime} · {item.meta}
                      </p>
                    </div>
                    {item.rawEvent && (
                      <button
                        type="button"
                        onClick={() => void removeEvent(item.rawEvent!.id)}
                        aria-label="Delete event"
                        className="p-1 shrink-0"
                        style={{ color: 'var(--era-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= YEARLY VIEW (Dynamically scales beyond 2027+) ================= */}
      {scale === 'year' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {MONTH_NAMES.map((mName, mIdx) => {
            const month1 = mIdx + 1;
            const totalDays = daysInMonth(cursorParts.y, month1);
            const firstDow = dowOfDateKey(toDateKey(cursorParts.y, month1, 1));
            const blanks = Array.from({ length: firstDow });
            const dayNums = Array.from({ length: totalDays }, (_, i) => i + 1);

            return (
              <div
                key={mName}
                className={`p-4 space-y-2 ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                }}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setCursorDate(toDateKey(cursorParts.y, month1, 1));
                      setScale('month');
                    }}
                    className="text-sm font-bold era-display hover:underline"
                  >
                    {mName} {cursorParts.y}
                  </button>
                  <CalendarIcon className="w-3.5 h-3.5 opacity-50" />
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] font-bold" style={{ color: 'var(--era-text-muted)' }}>
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={i}>{d}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center">
                  {blanks.map((_, bIdx) => (
                    <span key={`b-${bIdx}`} />
                  ))}
                  {dayNums.map((dayNum) => {
                    const dk = toDateKey(cursorParts.y, month1, dayNum);
                    const hasEvent =
                      events.some((ev) => eventOccursOnDate(ev, dk)) ||
                      goals.some((g) => g.targetDate === dk && g.status !== 'archived') ||
                      projects.some((p) => p.deadline === dk) ||
                      tasks.some((t) => t.dueDate === dk);
                    const isTodayCell = dk === todayKey;
                    return (
                      <button
                        key={dk}
                        type="button"
                        onClick={() => {
                          setCursorDate(dk);
                          setScale('day');
                        }}
                        title={dk}
                        className="text-[10px] era-mono py-0.5 rounded relative"
                        style={{
                          backgroundColor: isTodayCell
                            ? 'var(--era-accent)'
                            : hasEvent
                              ? 'var(--era-accent-soft)'
                              : 'transparent',
                          color: isTodayCell
                            ? 'var(--era-accent-text)'
                            : hasEvent
                              ? 'var(--era-accent)'
                              : 'var(--era-text-secondary)',
                          fontWeight: hasEvent || isTodayCell ? 700 : 400,
                        }}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};

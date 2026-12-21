import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  FileUp,
  FlaskConical,
  GraduationCap,
  Loader2,
  Plus,
  Settings2,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { EducationExtrasPanel } from './EducationExtrasPanel';
import { auth } from '../services/firebase';
import { parseTimetableDirect, resolveClientGeminiKey } from '../services/geminiService';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';
import {
  computeAttendanceStats,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  daysUntilDate,
  getThemeAttendanceCue,
} from '../utils/lifeMath';
import type { ParsedTimetableDraftSlot } from '../types';

interface EducationViewProps {
  cardClass: string;
  buttonClass: string;
}

type EducationTab =
  | 'today'
  | 'subjects'
  | 'weekly'
  | 'simulator'
  | 'assignments'
  | 'pomodoro'
  | 'stats';

const ALLOWED_EXTENSIONS = '.pdf,.png,.jpg,.jpeg,.webp,.csv,.txt';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const EducationView: React.FC<EducationViewProps> = ({ cardClass, buttonClass }) => {
  const { profile } = useAuth();
  const { theme, playThemeTapSound, notify } = useTheme();
  const {
    todayKey,
    todayDow,
    subjects,
    timetable,
    attendanceLogs,
    addSubject,
    editSubject,
    removeSubject,
    addTimetableSlot,
    removeTimetableSlot,
    saveParsedTimetable,
    markAttendance,
    saveSemesterConfig,
  } = useDailyData();

  const [activeTab, setActiveTab] = useState<EducationTab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Semester & Exam Settings
  const [semStart, setSemStart] = useState(profile?.semesterStartDate || '');
  const [semEnd, setSemEnd] = useState(profile?.semesterEndDate || '');
  const [defaultTarget, setDefaultTarget] = useState(profile?.attendanceTarget ?? 75);
  const [examName, setExamName] = useState(profile?.nextExamName || '');
  const [examDate, setExamDate] = useState(profile?.nextExamDate || '');
  const [savingSem, setSavingSem] = useState(false);

  // Upload & Gemini Vision Parser state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [draftSlots, setDraftSlots] = useState<ParsedTimetableDraftSlot[] | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  // Manual Add Subject state
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subRoom, setSubRoom] = useState('');
  const [subFaculty, setSubFaculty] = useState('');
  const [subTarget, setSubTarget] = useState(profile?.attendanceTarget ?? 75);
  const [subAttended, setSubAttended] = useState(0);
  const [subBunked, setSubBunked] = useState(0);

  // Manual Add Timetable Slot state
  const [slotSubjectId, setSlotSubjectId] = useState('');
  const [slotDay, setSlotDay] = useState(todayDow === 0 ? 1 : todayDow);
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotRoom, setSlotRoom] = useState('');
  const [slotFaculty, setSlotFaculty] = useState('');

  // Simulator state: map of subjectId -> simulated extra bunks
  const tomorrowDow = (todayDow + 1) % 7;
  const tomorrowSlots = useMemo(
    () =>
      timetable
        .filter((s) => s.dayOfWeek === tomorrowDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetable, tomorrowDow]
  );

  // Track which tomorrow slot IDs user chooses to bunk (default: all tomorrow's slots!)
  const [simBunkSlotIds, setSimBunkSlotIds] = useState<Record<string, boolean>>({});
  const [simManualBunks, setSimManualBunks] = useState<Record<string, number>>({});

  const targetPct = profile?.attendanceTarget ?? 75;
  const overallStats = useMemo(() => {
    const attended = subjects.reduce((acc, s) => acc + s.attendedCount, 0);
    const bunked = subjects.reduce((acc, s) => acc + s.bunkedCount, 0);
    return computeAttendanceStats(attended, bunked, targetPct);
  }, [subjects, targetPct]);

  const todayClasses = useMemo(
    () =>
      timetable
        .filter((s) => s.dayOfWeek === todayDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [timetable, todayDow]
  );

  const examDays = useMemo(
    () => daysUntilDate(profile?.nextExamDate, profile?.timezone),
    [profile?.nextExamDate, profile?.timezone]
  );

  const hasSundaySlots = useMemo(() => timetable.some((s) => s.dayOfWeek === 0), [timetable]);
  const gridDays = hasSundaySlots ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5, 6];

  // ================= HANDLERS =================

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setParsing(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Please sign in again before uploading a timetable.');
      }

      let mimeType = file.type;
      const lower = file.name.toLowerCase();
      if (!mimeType) {
        if (lower.endsWith('.csv')) mimeType = 'text/csv';
        else if (lower.endsWith('.txt')) mimeType = 'text/plain';
        else if (lower.endsWith('.pdf')) mimeType = 'application/pdf';
        else if (lower.endsWith('.png')) mimeType = 'image/png';
        else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg';
        else if (lower.endsWith('.webp')) mimeType = 'image/webp';
      }

      const isText = mimeType === 'text/csv' || mimeType === 'text/plain';
      const bodyPayload = isText
        ? { fileName: file.name, mimeType, csvText: await file.text() }
        : { fileName: file.name, mimeType, base64Data: await readFileAsBase64(file) };

      let extracted: ParsedTimetableDraftSlot[] = [];
      const { apiKey } = resolveClientGeminiKey();
      if (apiKey) {
        extracted = await parseTimetableDirect(apiKey, bodyPayload);
      } else {
        const res = await fetch('/api/parse-timetable', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(bodyPayload),
        });

        const rawText = await res.text();
        if (rawText.trim().startsWith('<')) {
          throw new Error(
            'Add your free Gemini API key in Settings → AI Companion & API Key to parse timetable files automatically.'
          );
        }
        const data = (rawText ? JSON.parse(rawText) : {}) as {
          slots?: ParsedTimetableDraftSlot[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Could not parse timetable file.');
        }
        extracted = Array.isArray(data.slots) ? data.slots : [];
      }

      setDraftSlots(
        extracted.length > 0
          ? extracted
          : [
              {
                dayOfWeek: 1,
                startTime: '09:00',
                endTime: '10:00',
                subjectName: '',
                room: '',
                faculty: '',
              },
            ]
      );
      if (extracted.length === 0) {
        notify(
          'No slots auto-detected',
          'You can add or edit rows manually in the review table before saving.',
          'warning'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Timetable upload failed.';
      setParseError(msg);
      notify('Upload error', msg, 'danger');
    } finally {
      setParsing(false);
    }
  };

  const updateDraftSlot = (
    idx: number,
    patch: Partial<ParsedTimetableDraftSlot>
  ) => {
    setDraftSlots((prev) =>
      prev ? prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)) : prev
    );
  };

  const handleConfirmDraftSave = async () => {
    if (!draftSlots) return;
    const valid = draftSlots.filter((s) => s.subjectName.trim().length > 0);
    if (valid.length === 0) {
      notify('Add at least one subject name', undefined, 'warning');
      return;
    }
    setSavingDraft(true);
    try {
      await saveParsedTimetable(valid);
      setDraftSlots(null);
      setActiveTab('weekly');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSem(true);
    try {
      await saveSemesterConfig({
        semesterStartDate: semStart,
        semesterEndDate: semEnd,
        attendanceTarget: defaultTarget,
        nextExamName: examName.trim(),
        nextExamDate: examDate,
      });
      setSettingsOpen(false);
    } finally {
      setSavingSem(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    playThemeTapSound();
    await addSubject({
      name: subName.trim(),
      code: subCode.trim(),
      room: subRoom.trim(),
      faculty: subFaculty.trim(),
      targetPercentage: subTarget,
      attendedCount: subAttended,
      bunkedCount: subBunked,
    });
    setSubName('');
    setSubCode('');
    setSubRoom('');
    setSubFaculty('');
    setSubAttended(0);
    setSubBunked(0);
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSubj = subjects.find((s) => s.id === (slotSubjectId || subjects[0]?.id));
    if (!targetSubj) return;
    playThemeTapSound();
    await addTimetableSlot({
      subjectId: targetSubj.id,
      subjectName: targetSubj.name,
      dayOfWeek: slotDay,
      startTime: slotStart,
      endTime: slotEnd,
      room: slotRoom.trim() || targetSubj.room,
      faculty: slotFaculty.trim() || targetSubj.faculty,
    });
    setSlotRoom('');
    setSlotFaculty('');
  };

  // Compute simulated tomorrow bunks per subject
  const simulatedSubjectImpacts = useMemo(() => {
    const extraBunksBySubject = new Map<string, number>();

    if (tomorrowSlots.length > 0) {
      for (const slot of tomorrowSlots) {
        // Default checked = true unless user explicitly toggled it off
        const willBunk = simBunkSlotIds[slot.id] ?? true;
        if (willBunk) {
          extraBunksBySubject.set(
            slot.subjectId,
            (extraBunksBySubject.get(slot.subjectId) || 0) + 1
          );
        }
      }
    }

    // Merge any manual bunk increments
    for (const [subjId, count] of Object.entries(simManualBunks)) {
      if (count > 0) {
        extraBunksBySubject.set(subjId, (extraBunksBySubject.get(subjId) || 0) + count);
      }
    }

    return subjects.map((subj) => {
      const extraBunks = extraBunksBySubject.get(subj.id) || 0;
      const before = computeAttendanceStats(
        subj.attendedCount,
        subj.bunkedCount,
        subj.targetPercentage
      );
      const after = computeAttendanceStats(
        subj.attendedCount,
        subj.bunkedCount + extraBunks,
        subj.targetPercentage
      );
      return { subj, extraBunks, before, after };
    });
  }, [subjects, tomorrowSlots, simBunkSlotIds, simManualBunks]);

  const overallCue = getThemeAttendanceCue(theme.id, overallStats, targetPct);

  return (
    <div className="space-y-6">
      {/* Header + Upload CTA + Settings */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display">
            Timetable &amp; Attendance Tracker
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Upload your semester timetable (PDF, image, or CSV), log 1-tap attendance, and check
            safe-to-bunk buffers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_EXTENSIONS}
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={parsing}
            onClick={() => {
              playThemeTapSound();
              fileInputRef.current?.click();
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            {parsing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileUp className="w-4 h-4" />
            )}
            {parsing ? 'Parsing Timetable...' : 'Upload Timetable (PDF / Img / CSV)'}
          </button>

          <button
            type="button"
            onClick={() => {
              playThemeTapSound();
              setSettingsOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'var(--era-surface)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Semester &amp; Exam
          </button>
        </div>
      </div>

      {parseError && (
        <div
          className="p-3.5 text-xs flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'rgba(239,68,68,0.12)',
            border: '1px solid var(--era-danger)',
            color: 'var(--era-danger)',
            borderRadius: 'var(--era-radius-input)',
          }}
        >
          <span>{parseError}</span>
          <button type="button" onClick={() => setParseError(null)} aria-label="Dismiss error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Semester & Exam Configuration Panel */}
      {settingsOpen && (
        <form
          onSubmit={handleSaveSemester}
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold era-display">Semester &amp; Exam Settings</h2>
            <button type="button" onClick={() => setSettingsOpen(false)} aria-label="Close settings">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Semester Start</label>
              <input
                type="date"
                value={semStart}
                onChange={(e) => setSemStart(e.target.value)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Semester End</label>
              <input
                type="date"
                value={semEnd}
                onChange={(e) => setSemEnd(e.target.value)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Min Target ({defaultTarget}%)</label>
              <input
                type="range"
                min={50}
                max={95}
                value={defaultTarget}
                onChange={(e) => setDefaultTarget(Number(e.target.value))}
                className="w-full mt-2"
                style={{ accentColor: 'var(--era-accent)' }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Next Exam Name</label>
              <input
                type="text"
                maxLength={80}
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="Midterms / Calculus"
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Next Exam Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSem}
              className="px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {savingSem ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Editable Review Screen after Gemini Vision Parsing */}
      {draftSlots && (
        <section
          className={`p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '2px solid var(--era-accent)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold era-display">
                Review Parsed Timetable ({draftSlots.length} slots)
              </h2>
              <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                Verify or edit every slot before saving to your private timetable. New subjects are
                created automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDraftSlots((prev) => [
                    ...(prev || []),
                    {
                      dayOfWeek: 1,
                      startTime: '09:00',
                      endTime: '10:00',
                      subjectName: '',
                      room: '',
                      faculty: '',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderRadius: 'var(--era-radius-button)',
                  border: '1px solid var(--era-border-strong)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Row
              </button>
              <button
                type="button"
                onClick={() => setDraftSlots(null)}
                className="px-3 py-1.5 text-xs font-semibold"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Discard
              </button>
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleConfirmDraftSave()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Check className="w-3.5 h-3.5" />
                {savingDraft ? 'Saving...' : 'Save Timetable'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-left border-b" style={{ borderColor: 'var(--era-border)' }}>
                  <th className="py-2 pr-2">Day</th>
                  <th className="py-2 pr-2">Start</th>
                  <th className="py-2 pr-2">End</th>
                  <th className="py-2 pr-2">Subject</th>
                  <th className="py-2 pr-2">Room</th>
                  <th className="py-2 pr-2">Faculty</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--era-border)' }}>
                {draftSlots.map((slot, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-2">
                      <select
                        value={slot.dayOfWeek}
                        onChange={(e) =>
                          updateDraftSlot(idx, { dayOfWeek: Number(e.target.value) })
                        }
                        className="px-2 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      >
                        {DAY_NAMES_SHORT.map((d, i) => (
                          <option key={d} value={i}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => updateDraftSlot(idx, { startTime: e.target.value })}
                        className="px-2 py-1.5 text-xs era-mono outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="time"
                        value={slot.endTime}
                        onChange={(e) => updateDraftSlot(idx, { endTime: e.target.value })}
                        className="px-2 py-1.5 text-xs era-mono outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={slot.subjectName}
                        onChange={(e) => updateDraftSlot(idx, { subjectName: e.target.value })}
                        placeholder="Subject name"
                        className="w-40 px-2 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={slot.room}
                        onChange={(e) => updateDraftSlot(idx, { room: e.target.value })}
                        placeholder="Room"
                        className="w-24 px-2 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={slot.faculty}
                        onChange={(e) => updateDraftSlot(idx, { faculty: e.target.value })}
                        placeholder="Faculty"
                        className="w-28 px-2 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          color: 'var(--era-text-primary)',
                          borderRadius: '6px',
                        }}
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSlots((prev) => (prev ? prev.filter((_, i) => i !== idx) : prev))
                        }
                        aria-label="Remove parsed row"
                        className="p-1.5"
                        style={{ color: 'var(--era-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Overall Attendance Summary Strip */}
      <section
        className={`p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-center ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Overall Attendance
          </p>
          <p
            className="text-3xl font-extrabold era-mono tabular-nums"
            style={{
              color:
                overallStats.status === 'danger'
                  ? 'var(--era-danger)'
                  : overallStats.status === 'caution'
                    ? 'var(--era-warning)'
                    : 'var(--era-success)',
            }}
          >
            {overallStats.totalHeld > 0 ? `${overallStats.currentPct.toFixed(1)}%` : '—'}
          </p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Target: {targetPct}% · Held: {overallStats.totalHeld}
          </p>
        </div>

        <div>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            {overallStats.status === 'danger' ? 'Needed to Recover' : 'Safe-to-Bunk Buffer'}
          </p>
          <p className="text-2xl font-bold era-mono tabular-nums">
            {overallStats.status === 'danger'
              ? `${overallStats.neededToRecover} classes`
              : `${overallStats.safeToBunk} classes`}
          </p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            {profile?.nextExamName && examDays !== null
              ? `Next Exam: ${profile.nextExamName} (${examDays >= 0 ? `${examDays}d` : 'Done'})`
              : `${subjects.length} subjects · ${timetable.length} weekly slots`}
          </p>
        </div>

        <div
          className="md:col-span-2 p-3.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            borderRadius: 'var(--era-radius-input)',
            border:
              overallStats.status === 'danger'
                ? '1px solid var(--era-danger)'
                : '1px solid var(--era-border)',
          }}
        >
          <p className="font-semibold mb-0.5" style={{ color: 'var(--era-accent)' }}>
            {theme.name} Status Cue
          </p>
          <p style={{ color: 'var(--era-text-secondary)' }}>{overallCue}</p>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'today', label: `Today (${DAY_NAMES_SHORT[todayDow]})`, icon: GraduationCap },
            { id: 'subjects', label: `Subjects & Math (${subjects.length})`, icon: AlertTriangle },
            { id: 'weekly', label: 'Weekly Grid', icon: Calendar },
            { id: 'simulator', label: 'Bunk Simulator', icon: FlaskConical },
            { id: 'assignments', label: 'Assignments & Revision', icon: BookOpen },
            { id: 'pomodoro', label: 'Pomodoro & Notes', icon: Timer },
            { id: 'stats', label: 'Study Stats', icon: BarChart3 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playThemeTapSound();
                setActiveTab(t.id);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
                color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: TODAY'S CLASSES ================= */}
      {activeTab === 'today' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold era-display">
              {DAY_NAMES_FULL[todayDow]}&apos;s Classes · {todayKey}
            </h2>
            <span className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Cancelled classes never reduce your attendance %
            </span>
          </div>

          {todayClasses.length === 0 ? (
            <div
              className={`p-8 text-center space-y-3 ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <p className="text-sm font-bold">
                No classes scheduled for {DAY_NAMES_FULL[todayDow]}
              </p>
              <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--era-text-secondary)' }}>
                Upload your semester timetable above or add subjects and slots manually in the
                Weekly Grid tab.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Upload Timetable
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('subjects')}
                  className="px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-button)',
                    border: '1px solid var(--era-border-strong)',
                  }}
                >
                  Add Subjects Manually
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {todayClasses.map((slot) => {
                const subj = subjects.find((s) => s.id === slot.subjectId);
                const stats = subj
                  ? computeAttendanceStats(
                      subj.attendedCount,
                      subj.bunkedCount,
                      subj.targetPercentage
                    )
                  : null;
                const log = attendanceLogs.find(
                  (l) =>
                    l.subjectId === slot.subjectId &&
                    l.slotId === slot.id &&
                    l.dateKey === todayKey
                );
                return (
                  <div
                    key={slot.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardClass}`}
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="text-xs font-bold era-mono tabular-nums px-2 py-0.5 rounded"
                          style={{ backgroundColor: 'var(--era-surface-alt)' }}
                        >
                          {slot.startTime}–{slot.endTime}
                        </span>
                        <h3 className="text-sm font-bold truncate">{slot.subjectName}</h3>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                        {[slot.room, slot.faculty].filter(Boolean).join(' · ') || 'Scheduled slot'}
                        {stats && stats.totalHeld > 0
                          ? ` · Current: ${stats.currentPct.toFixed(1)}% (${
                              stats.status === 'danger'
                                ? `need ${stats.neededToRecover}`
                                : `${stats.safeToBunk} safe bunks`
                            })`
                          : ''}
                      </p>
                    </div>

                    {subj && (
                      <div className="flex items-center gap-2 shrink-0">
                        {(['attended', 'bunked', 'cancelled'] as const).map((status) => {
                          const active = log?.status === status;
                          const bg =
                            status === 'attended'
                              ? 'var(--era-success)'
                              : status === 'bunked'
                                ? 'var(--era-danger)'
                                : 'var(--era-text-muted)';
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() => {
                                playThemeTapSound();
                                void markAttendance(subj, status, slot.id);
                              }}
                              className="px-3 py-2 text-xs font-semibold capitalize transition-colors"
                              style={{
                                backgroundColor: active ? bg : 'var(--era-surface-alt)',
                                color: active ? '#FFFFFF' : 'var(--era-text-primary)',
                                border: '1px solid var(--era-border)',
                                borderRadius: 'var(--era-radius-button)',
                              }}
                            >
                              {status}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================= TAB 2: SUBJECTS & LIVE MATH ================= */}
      {activeTab === 'subjects' && (
        <section className="space-y-5">
          {/* Add Subject Form */}
          <form
            onSubmit={handleCreateSubject}
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-sm font-bold era-display">Add Subject</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <input
                type="text"
                required
                maxLength={100}
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Subject name (e.g. Algorithms)"
                className="lg:col-span-2 px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <input
                type="text"
                maxLength={24}
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="Code (CS301)"
                className="px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <input
                type="text"
                maxLength={40}
                value={subRoom}
                onChange={(e) => setSubRoom(e.target.value)}
                placeholder="Room"
                className="px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={subAttended}
                  onChange={(e) => setSubAttended(Math.max(0, Number(e.target.value)))}
                  aria-label="Initial attended"
                  title="Initial attended"
                  placeholder="Att"
                  className="w-1/2 px-2 py-2 text-xs era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={subBunked}
                  onChange={(e) => setSubBunked(Math.max(0, Number(e.target.value)))}
                  aria-label="Initial bunked"
                  title="Initial bunked"
                  placeholder="Bunk"
                  className="w-1/2 px-2 py-2 text-xs era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={!subName.trim()}
                className={`inline-flex items-center justify-center gap-1 px-4 py-2 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subject
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2">
                <span style={{ color: 'var(--era-text-muted)' }}>Target %:</span>
                <input
                  type="number"
                  min={50}
                  max={99}
                  value={subTarget}
                  onChange={(e) => setSubTarget(Math.min(99, Math.max(50, Number(e.target.value))))}
                  className="w-16 px-2 py-1 text-xs era-mono outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border)',
                    borderRadius: '6px',
                  }}
                />
              </label>
              <input
                type="text"
                maxLength={80}
                value={subFaculty}
                onChange={(e) => setSubFaculty(e.target.value)}
                placeholder="Faculty / Instructor (optional)"
                className="px-2.5 py-1 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: '6px',
                }}
              />
              <span style={{ color: 'var(--era-text-muted)' }}>
                Tip: Enter existing Attended / Bunked counts if joining mid-semester.
              </span>
            </div>
          </form>

          {subjects.length === 0 ? (
            <div
              className={`p-8 text-center ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <p className="text-sm font-semibold">No subjects tracked yet</p>
              <p className="text-xs mt-1" style={{ color: 'var(--era-text-muted)' }}>
                Add a subject above or upload your timetable to auto-populate all courses.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subjects.map((subj) => {
                const stats = computeAttendanceStats(
                  subj.attendedCount,
                  subj.bunkedCount,
                  subj.targetPercentage
                );
                const cue = getThemeAttendanceCue(theme.id, stats, subj.targetPercentage);
                const statusColor =
                  stats.status === 'danger'
                    ? 'var(--era-danger)'
                    : stats.status === 'caution'
                      ? 'var(--era-warning)'
                      : 'var(--era-success)';

                return (
                  <div
                    key={subj.id}
                    className={`p-5 space-y-3.5 ${cardClass}`}
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderRadius: 'var(--era-radius-card)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold truncate">{subj.name}</h3>
                        <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                          {[subj.code, subj.room, subj.faculty].filter(Boolean).join(' · ') ||
                            'Active course'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className="text-xl font-extrabold era-mono tabular-nums"
                          style={{ color: statusColor }}
                        >
                          {stats.totalHeld > 0 ? `${stats.currentPct.toFixed(1)}%` : '—'}
                        </p>
                        <p className="text-[11px] era-mono tabular-nums" style={{ color: 'var(--era-text-muted)' }}>
                          {subj.attendedCount}A · {subj.bunkedCount}B · {subj.cancelledCount}C
                        </p>
                      </div>
                    </div>

                    <div
                      className="h-2 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--era-surface-alt)' }}
                    >
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${stats.totalHeld > 0 ? Math.min(100, stats.currentPct) : 0}%`,
                          backgroundColor: statusColor,
                        }}
                      />
                    </div>

                    <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                      {cue}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            void markAttendance(subj, 'attended', 'adhoc');
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white"
                          style={{
                            backgroundColor: 'var(--era-success)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          +Attended
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            void markAttendance(subj, 'bunked', 'adhoc');
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white"
                          style={{
                            backgroundColor: 'var(--era-danger)',
                            borderRadius: 'var(--era-radius-button)',
                          }}
                        >
                          +Bunked
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            void markAttendance(subj, 'cancelled', 'adhoc');
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            borderRadius: 'var(--era-radius-button)',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          Cancelled
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-[11px] flex items-center gap-1" style={{ color: 'var(--era-text-muted)' }}>
                          Min%
                          <input
                            type="number"
                            min={50}
                            max={99}
                            value={subj.targetPercentage}
                            onChange={(e) => {
                              const next = Math.min(99, Math.max(50, Number(e.target.value)));
                              void editSubject(subj.id, { targetPercentage: next });
                            }}
                            className="w-12 px-1.5 py-1 text-xs era-mono outline-none"
                            style={{
                              backgroundColor: 'var(--era-surface-alt)',
                              color: 'var(--era-text-primary)',
                              borderRadius: '4px',
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void removeSubject(subj.id)}
                          aria-label={`Delete ${subj.name}`}
                          className="p-1.5"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================= TAB 3: WEEKLY TIMETABLE GRID ================= */}
      {activeTab === 'weekly' && (
        <section className="space-y-5">
          {/* Manual Add Slot Form */}
          {subjects.length > 0 && (
            <form
              onSubmit={handleCreateSlot}
              className={`p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-center ${cardClass}`}
              style={{
                backgroundColor: 'var(--era-surface)',
                borderRadius: 'var(--era-radius-card)',
              }}
            >
              <select
                value={slotSubjectId || subjects[0].id}
                onChange={(e) => setSlotSubjectId(e.target.value)}
                className="lg:col-span-2 px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(Number(e.target.value))}
                className="px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {DAY_NAMES_FULL.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="px-2.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <input
                type="time"
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
                className="px-2.5 py-2 text-xs era-mono outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <input
                type="text"
                value={slotRoom}
                onChange={(e) => setSlotRoom(e.target.value)}
                placeholder="Room"
                className="px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Slot
              </button>
            </form>
          )}

          {/* Weekly Column Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gridDays.map((dayIdx) => {
              const slots = timetable
                .filter((s) => s.dayOfWeek === dayIdx)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              const isToday = dayIdx === todayDow;
              return (
                <div
                  key={dayIdx}
                  className={`p-4 space-y-3 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    border: isToday ? '2px solid var(--era-accent)' : '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold era-display">
                      {DAY_NAMES_FULL[dayIdx]} {isToday ? '· Today' : ''}
                    </h3>
                    <span className="text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                      {slots.length} class{slots.length === 1 ? '' : 'es'}
                    </span>
                  </div>

                  {slots.length === 0 ? (
                    <p className="text-xs py-3" style={{ color: 'var(--era-text-muted)' }}>
                      No classes scheduled.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="p-2.5 flex items-start justify-between gap-2"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            borderRadius: 'var(--era-radius-input)',
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{slot.subjectName}</p>
                            <p className="text-[11px] era-mono" style={{ color: 'var(--era-text-muted)' }}>
                              {slot.startTime}–{slot.endTime}
                              {slot.room ? ` · ${slot.room}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void removeTimetableSlot(slot.id)}
                            aria-label="Remove slot"
                            className="p-1 opacity-70 hover:opacity-100"
                            style={{ color: 'var(--era-danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================= TAB 4: "WHAT IF I BUNK TOMORROW?" SIMULATOR ================= */}
      {activeTab === 'simulator' && (
        <section className="space-y-5">
          <div
            className={`p-5 space-y-4 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div>
              <h2 className="text-lg font-bold era-display">
                &ldquo;What if I bunk tomorrow ({DAY_NAMES_FULL[tomorrowDow]})?&rdquo;
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                Toggle tomorrow&apos;s scheduled classes or add hypothetical bunks to preview the
                exact attendance impact without changing your saved records.
              </p>
            </div>

            {tomorrowSlots.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tomorrowSlots.map((slot) => {
                  const checked = simBunkSlotIds[slot.id] ?? true;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() =>
                        setSimBunkSlotIds((prev) => ({ ...prev, [slot.id]: !checked }))
                      }
                      className="px-3 py-2 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: checked ? 'var(--era-danger)' : 'var(--era-surface-alt)',
                        color: checked ? '#FFFFFF' : 'var(--era-text-primary)',
                        borderRadius: 'var(--era-radius-button)',
                        border: '1px solid var(--era-border)',
                      }}
                    >
                      {checked ? 'Bunking: ' : 'Attending: '}
                      {slot.subjectName} ({slot.startTime})
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                No classes on {DAY_NAMES_FULL[tomorrowDow]}&apos;s timetable. Use the + / - bunk
                controls below to test any subject.
              </p>
            )}

            {subjects.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Add subjects first to run bunk simulations.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {simulatedSubjectImpacts.map(({ subj, extraBunks, before, after }) => {
                  const dropsBelow =
                    before.currentPct >= subj.targetPercentage &&
                    after.currentPct < subj.targetPercentage;
                  return (
                    <div
                      key={subj.id}
                      className="p-4 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderRadius: 'var(--era-radius-input)',
                        border: dropsBelow
                          ? '1.5px solid var(--era-danger)'
                          : '1px solid var(--era-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold truncate">{subj.name}</h3>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                            Extra bunks:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSimManualBunks((prev) => ({
                                ...prev,
                                [subj.id]: Math.max(0, (prev[subj.id] || 0) - 1),
                              }))
                            }
                            className="w-6 h-6 text-xs font-bold rounded"
                            style={{ backgroundColor: 'var(--era-surface)' }}
                          >
                            -
                          </button>
                          <span className="text-xs font-bold era-mono w-5 text-center">
                            {extraBunks}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSimManualBunks((prev) => ({
                                ...prev,
                                [subj.id]: (prev[subj.id] || 0) + 1,
                              }))
                            }
                            className="w-6 h-6 text-xs font-bold rounded"
                            style={{
                              backgroundColor: 'var(--era-accent)',
                              color: 'var(--era-accent-text)',
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between text-xs era-mono tabular-nums">
                        <span>
                          Now:{' '}
                          <strong>
                            {before.totalHeld > 0 ? `${before.currentPct.toFixed(1)}%` : '—'}
                          </strong>
                        </span>
                        <span>→</span>
                        <span
                          style={{
                            color:
                              after.status === 'danger'
                                ? 'var(--era-danger)'
                                : after.status === 'caution'
                                  ? 'var(--era-warning)'
                                  : 'var(--era-success)',
                          }}
                        >
                          After: <strong>{after.currentPct.toFixed(1)}%</strong>
                        </span>
                      </div>

                      <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                        {after.status === 'danger'
                          ? `Falls below ${subj.targetPercentage}% — you will need ${after.neededToRecover} consecutive classes to recover.`
                          : `Still safe above ${subj.targetPercentage}% (${after.safeToBunk} safe bunk${after.safeToBunk === 1 ? '' : 's'} remaining).`}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================= PHASE 4 EDUCATION EXTRAS ================= */}
      {(activeTab === 'assignments' || activeTab === 'pomodoro' || activeTab === 'stats') && (
        <EducationExtrasPanel
          mode={activeTab}
          cardClass={cardClass}
          buttonClass={buttonClass}
        />
      )}
    </div>
  );
};

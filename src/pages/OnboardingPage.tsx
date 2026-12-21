import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { detectTimezone } from '../services/userService';
import { getThemeConfig, UNIVERSE_LIST } from '../themes/themeConfig';
import { CompanionAvatar } from '../components/CompanionAvatar';
import type { OnboardingDraft, UniverseId } from '../types';

const INTEREST_OPTIONS = [
  'Productivity',
  'Reading',
  'Fitness & Movement',
  'Coding & Tech',
  'Music & Audio',
  'Design & Art',
  'Cooking & Baking',
  'Travel & Outdoors',
  'Journaling',
  'Personal Finance',
  'Languages',
  'Mindfulness',
];

const LIFE_AREA_OPTIONS = [
  'Academics & Learning',
  'Career & Projects',
  'Health & Fitness',
  'Finances & Budget',
  'Daily Habits',
  'Creativity',
  'Relationships',
  'Mindfulness & Rest',
];

const HABIT_SUGGESTIONS = [
  'Drink 2L of water',
  '25-minute deep focus session',
  'Read 15 pages before bed',
  '30-minute walk or workout',
  'Review tomorrow’s plan',
  'Log daily expenses',
];

const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'French',
  'German',
  'Hindi',
  'Japanese',
  'Portuguese',
  'Korean',
];

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'];

const TIMEZONE_PRESETS = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export const OnboardingPage: React.FC = () => {
  const { user, completeOnboarding } = useAuth();
  const { theme, companion, setUniverse, setCompanionArchetype, playThemeTapSound } = useTheme();

  const detectedTz = detectTimezone();
  const timezoneChoices = TIMEZONE_PRESETS.includes(detectedTz)
    ? TIMEZONE_PRESETS
    : [detectedTz, ...TIMEZONE_PRESETS];

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draft, setDraft] = useState<OnboardingDraft>({
    displayName: user?.displayName || '',
    birthday: '',
    timezone: detectedTz,
    language: 'English',
    interests: ['Productivity', 'Mindfulness'],
    selectedUniverse: theme.id,
    companionArchetype: companion.id,
    lifeAreas: ['Academics & Learning', 'Health & Fitness', 'Finances & Budget'],
    initialGoals: [],
    habitPreferences: ['25-minute deep focus session', 'Drink 2L of water'],
    attendanceTarget: 75,
    monthlyBudget: 1200,
    currency: 'USD',
  });

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalArea, setNewGoalArea] = useState('Academics & Learning');
  const [newGoalDate, setNewGoalDate] = useState('');
  const [newHabitText, setNewHabitText] = useState('');

  const steps = [
    'Identity',
    'Universe & Companion',
    'Interests & Life Areas',
    'Goals & Habits',
    'Attendance & Budget',
  ];

  const toggleItem = (
    field: 'interests' | 'lifeAreas' | 'habitPreferences',
    item: string
  ) => {
    playThemeTapSound();
    setDraft((prev) => {
      const exists = prev[field].includes(item);
      if (exists) {
        return { ...prev, [field]: prev[field].filter((x) => x !== item) };
      }
      if (prev[field].length >= 12) return prev;
      return { ...prev, [field]: [...prev[field], item] };
    });
  };

  const handleUniversePick = (id: UniverseId) => {
    playThemeTapSound();
    const nextTheme = getThemeConfig(id);
    setUniverse(id, { silent: true });
    setCompanionArchetype(nextTheme.defaultCompanionId);
    setDraft((prev) => ({
      ...prev,
      selectedUniverse: id,
      companionArchetype: nextTheme.defaultCompanionId,
    }));
  };

  const handleAddGoal = () => {
    const clean = newGoalTitle.trim();
    if (!clean || draft.initialGoals.length >= 5) return;
    playThemeTapSound();
    setDraft((prev) => ({
      ...prev,
      initialGoals: [
        ...prev.initialGoals,
        { title: clean.slice(0, 140), lifeArea: newGoalArea, targetDate: newGoalDate },
      ],
    }));
    setNewGoalTitle('');
    setNewGoalDate('');
  };

  const handleAddCustomHabit = () => {
    const clean = newHabitText.trim();
    if (!clean || draft.habitPreferences.length >= 12) return;
    playThemeTapSound();
    if (!draft.habitPreferences.includes(clean)) {
      setDraft((prev) => ({
        ...prev,
        habitPreferences: [...prev.habitPreferences, clean.slice(0, 64)],
      }));
    }
    setNewHabitText('');
  };

  const handleFinish = async (skipped = false) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await completeOnboarding(
        {
          ...draft,
          displayName: draft.displayName.trim() || user?.displayName || 'Explorer',
        },
        skipped
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save onboarding right now.');
      setSaving(false);
    }
  };

  const activeTheme = getThemeConfig(draft.selectedUniverse);

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Top Bar */}
      <header
        className="w-full border-b"
        style={{
          backgroundColor: 'var(--era-surface)',
          borderColor: 'var(--era-border)',
        }}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-6">
          <span className="text-base font-bold era-display whitespace-nowrap shrink-0">
            MY ERA
          </span>

          <div className="hidden md:flex items-center gap-3 text-xs">
            {steps.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className="transition-colors whitespace-nowrap shrink-0"
                style={{
                  color:
                    idx === step
                      ? 'var(--era-accent)'
                      : idx < step
                        ? 'var(--era-text-primary)'
                        : 'var(--era-text-muted)',
                  fontWeight: idx === step ? 700 : 500,
                }}
              >
                {idx + 1}. {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleFinish(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-primary)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <SkipForward className="w-3.5 h-3.5" />
            Skip Onboarding
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-10 flex flex-col justify-center">
        {/* Progress Indicator */}
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--era-text-muted)' }}>
            <span>
              Step {step + 1} of {steps.length} · {steps[step]}
            </span>
            <span className="era-mono tabular-nums">
              {Math.round(((step + 1) / steps.length) * 100)}%
            </span>
          </div>
          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--era-surface-alt)' }}
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${((step + 1) / steps.length) * 100}%`,
                backgroundColor: 'var(--era-accent)',
              }}
            />
          </div>
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor: 'var(--era-surface)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          {/* STEP 1: Identity */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  Let’s personalize your era
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  Tell us the basics so your workspace speaks your language and timezone.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-name" className="block text-xs font-semibold">
                    Display Name
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    maxLength={80}
                    value={draft.displayName}
                    onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-bday" className="block text-xs font-semibold">
                    Birthday (optional)
                  </label>
                  <input
                    id="ob-bday"
                    type="date"
                    value={draft.birthday}
                    onChange={(e) => setDraft({ ...draft, birthday: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-tz" className="block text-xs font-semibold">
                    Timezone
                  </label>
                  <select
                    id="ob-tz"
                    value={draft.timezone}
                    onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    {timezoneChoices.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-lang" className="block text-xs font-semibold">
                    Preferred Language
                  </label>
                  <select
                    id="ob-lang"
                    value={draft.language}
                    onChange={(e) => setDraft({ ...draft, language: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Universe & AI Companion */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  Confirm your universe & companion
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  You can switch worlds anytime without losing a single goal or habit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {UNIVERSE_LIST.map((u) => {
                  const selected = draft.selectedUniverse === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleUniversePick(u.id)}
                      className="p-3.5 text-left flex items-center gap-3 transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'var(--era-accent-soft)'
                          : 'var(--era-surface-alt)',
                        border: selected
                          ? '2px solid var(--era-accent)'
                          : '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      <CompanionAvatar companionId={u.companions[0].id} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold truncate">{u.name}</p>
                        <p className="text-xs truncate" style={{ color: 'var(--era-text-muted)' }}>
                          {u.companions[0].name} · {u.cursor.label}
                        </p>
                      </div>
                      {selected && <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />}
                    </button>
                  );
                })}
              </div>

              {activeTheme.companions.length > 1 && (
                <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--era-border)' }}>
                  <p className="text-xs font-semibold">
                    Select your {activeTheme.name} companion archetype:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeTheme.companions.map((c) => {
                      const active = draft.companionArchetype === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCompanionArchetype(c.id);
                            setDraft((prev) => ({ ...prev, companionArchetype: c.id }));
                          }}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                          style={{
                            backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                            color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                            borderRadius: 'var(--era-radius-button)',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          <CompanionAvatar companionId={c.id} size={22} />
                          <span>
                            {c.name} ({c.role})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Interests & Life Areas */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  What matters most in your era?
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  Select the life areas you want to manage and the personal interests that inspire you.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold">Life Areas to Manage</p>
                <div className="flex flex-wrap gap-2">
                  {LIFE_AREA_OPTIONS.map((area) => {
                    const active = draft.lifeAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => toggleItem('lifeAreas', area)}
                        className="px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          borderRadius: 'var(--era-radius-button)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold">Personal Interests</p>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((item) => {
                    const active = draft.interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleItem('interests', item)}
                        className="px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          borderRadius: 'var(--era-radius-button)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Initial Goals & Habit Preferences */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  Seed your first {activeTheme.vocabulary.goals.toLowerCase()} &{' '}
                  {activeTheme.vocabulary.habits.toLowerCase()}
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  Add up to 5 starter goals and select daily habits you want to track right away.
                </p>
              </div>

              {/* Add Initial Goal */}
              <div className="space-y-3">
                <p className="text-xs font-semibold">
                  Initial {activeTheme.vocabulary.goals} ({draft.initialGoals.length}/5)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    maxLength={140}
                    value={newGoalTitle}
                    onChange={(e) => setNewGoalTitle(e.target.value)}
                    placeholder={`e.g. Finish semester project with honors`}
                    className="sm:col-span-6 px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <select
                    value={newGoalArea}
                    onChange={(e) => setNewGoalArea(e.target.value)}
                    className="sm:col-span-3 px-3 py-2.5 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    {LIFE_AREA_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddGoal}
                    disabled={!newGoalTitle.trim() || draft.initialGoals.length >= 5}
                    className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    Add Goal
                  </button>
                </div>

                {draft.initialGoals.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {draft.initialGoals.map((g, idx) => (
                      <div
                        key={`${g.title}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        style={{
                          backgroundColor: 'var(--era-surface-alt)',
                          borderRadius: 'var(--era-radius-input)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{g.title}</p>
                          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                            {g.lifeArea}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              initialGoals: prev.initialGoals.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove goal"
                          className="p-1.5 hover:opacity-80"
                          style={{ color: 'var(--era-danger)' }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Habit Preferences */}
              <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--era-border)' }}>
                <p className="text-xs font-semibold">
                  {activeTheme.vocabulary.habits} Preferences
                </p>
                <div className="flex flex-wrap gap-2">
                  {HABIT_SUGGESTIONS.map((h) => {
                    const active = draft.habitPreferences.includes(h);
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => toggleItem('habitPreferences', h)}
                        className="px-3 py-2 text-xs font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          borderRadius: 'var(--era-radius-button)',
                          border: '1px solid var(--era-border)',
                        }}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    maxLength={64}
                    value={newHabitText}
                    onChange={(e) => setNewHabitText(e.target.value)}
                    placeholder="Add your own habit..."
                    className="flex-1 px-3.5 py-2 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomHabit}
                    disabled={!newHabitText.trim()}
                    className="px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Semester Attendance Target & Monthly Budget */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold era-display">
                  Set your attendance & monthly budget baselines
                </h1>
                <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
                  These targets anchor your upcoming academic attendance tracker and monthly finance view.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div
                  className="p-5 space-y-4"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <label htmlFor="ob-attendance" className="text-sm font-semibold">
                      Semester Attendance Target
                    </label>
                    <span
                      className="text-lg font-bold era-mono tabular-nums"
                      style={{ color: 'var(--era-accent)' }}
                    >
                      {draft.attendanceTarget}%
                    </span>
                  </div>
                  <input
                    id="ob-attendance"
                    type="range"
                    min={50}
                    max={100}
                    step={1}
                    value={draft.attendanceTarget}
                    onChange={(e) =>
                      setDraft({ ...draft, attendanceTarget: Number(e.target.value) })
                    }
                    className="w-full accent-current"
                    style={{ color: 'var(--era-accent)' }}
                  />
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Standard university default is 75%. Adjust anytime in Account settings.
                  </p>
                </div>

                <div
                  className="p-5 space-y-4"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <p className="text-sm font-semibold">
                    Monthly {activeTheme.vocabulary.budgetLabel}
                  </p>
                  <div className="flex gap-2.5">
                    <select
                      aria-label="Currency"
                      value={draft.currency}
                      onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                      className="px-3 py-2.5 text-sm font-semibold outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Monthly budget amount"
                      type="number"
                      min={0}
                      max={100000000}
                      value={draft.monthlyBudget}
                      onChange={(e) =>
                        setDraft({ ...draft, monthlyBudget: Math.max(0, Number(e.target.value)) })
                      }
                      className="flex-1 px-3.5 py-2.5 text-sm era-mono tabular-nums outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                  </div>
                  <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                    Set a comfortable monthly spending cap to track against your goals.
                  </p>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs font-medium" style={{ color: 'var(--era-danger)' }}>
              {errorMsg}
            </p>
          )}

          {/* Footer Navigation */}
          <div
            className="pt-5 border-t flex items-center justify-between gap-4"
            style={{ borderColor: 'var(--era-border)' }}
          >
            <button
              type="button"
              disabled={step === 0 || saving}
              onClick={() => {
                playThemeTapSound();
                setStep((s) => Math.max(0, s - 1));
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-40 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                color: 'var(--era-text-primary)',
                border: '1px solid var(--era-border)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setStep((s) => Math.min(steps.length - 1, s + 1));
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish(false)}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold disabled:opacity-60 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {saving ? 'Saving Your Era...' : 'Enter My Era'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
};

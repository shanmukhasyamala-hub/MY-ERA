import React, { useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDailyData } from '../hooks/useDailyData';

interface ViewStyleProps {
  cardClass: string;
  buttonClass: string;
}

const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Study', 'Health', 'Fun', 'Bills', 'Other'];
const MOOD_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Energized',
};

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

// ================= MONEY FULL VIEW =================

export const MoneyView: React.FC<ViewStyleProps> = ({ cardClass, buttonClass }) => {
  const { profile } = useAuth();
  const { theme, playThemeTapSound } = useTheme();
  const { todayKey, currentMonthKey, expenses, addExpense, removeExpense } = useDailyData();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [dateKey, setDateKey] = useState(todayKey);
  const [busy, setBusy] = useState(false);

  const currency = profile?.currency || 'USD';
  const monthlyBudget = profile?.monthlyBudget ?? 1000;

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.dateKey.startsWith(currentMonthKey)),
    [expenses, currentMonthKey]
  );

  const spentMonth = useMemo(
    () => monthExpenses.reduce((s, e) => s + e.amount, 0),
    [monthExpenses]
  );
  const spentToday = useMemo(
    () => expenses.filter((e) => e.dateKey === todayKey).reduce((s, e) => s + e.amount, 0),
    [expenses, todayKey]
  );
  const remaining = monthlyBudget - spentMonth;
  const pctUsed =
    monthlyBudget > 0 ? Math.min(100, Math.round((spentMonth / monthlyBudget) * 100)) : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of monthExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || Number.isNaN(num) || num <= 0 || busy) return;
    playThemeTapSound();
    setBusy(true);
    try {
      await addExpense({
        title: title.trim(),
        amount: num,
        category,
        dateKey,
      });
      setTitle('');
      setAmount('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold era-display">My Money</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
          {theme.vocabulary.budgetLabel} tracking for {currentMonthKey}. Synced privately to your
          account.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className={`p-5 space-y-1 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Remaining Budget
          </p>
          <p
            className="text-2xl font-extrabold era-mono tabular-nums"
            style={{ color: remaining < 0 ? 'var(--era-danger)' : 'var(--era-success)' }}
          >
            {formatCurrency(remaining, currency)}
          </p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Cap: {formatCurrency(monthlyBudget, currency)}
          </p>
        </div>

        <div
          className={`p-5 space-y-1 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Spent This Month
          </p>
          <p className="text-2xl font-extrabold era-mono tabular-nums">
            {formatCurrency(spentMonth, currency)}
          </p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            {pctUsed}% of monthly budget
          </p>
        </div>

        <div
          className={`p-5 space-y-1 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            Spent Today
          </p>
          <p className="text-2xl font-extrabold era-mono tabular-nums">
            {formatCurrency(spentToday, currency)}
          </p>
          <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
            {todayKey}
          </p>
        </div>
      </div>

      {/* Log Expense Form */}
      <form
        onSubmit={handleAdd}
        className={`p-5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 ${cardClass}`}
        style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
      >
        <input
          type="text"
          required
          maxLength={100}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Expense description (e.g. Textbooks, Groceries)"
          className="sm:col-span-4 px-3.5 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            color: 'var(--era-text-primary)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        />
        <input
          type="number"
          required
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          className="sm:col-span-2 px-3 py-2.5 text-sm era-mono outline-none"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            color: 'var(--era-text-primary)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="sm:col-span-2 px-3 py-2.5 text-xs outline-none"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            color: 'var(--era-text-primary)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        >
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateKey}
          onChange={(e) => setDateKey(e.target.value)}
          className="sm:col-span-2 px-2.5 py-2.5 text-xs outline-none"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            color: 'var(--era-text-primary)',
            border: '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        />
        <button
          type="submit"
          disabled={busy || !title.trim() || !amount}
          className={`sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
          style={{
            backgroundColor: 'var(--era-accent)',
            color: 'var(--era-accent-text)',
            borderRadius: 'var(--era-radius-button)',
          }}
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </form>

      {/* Category Breakdown & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          className={`lg:col-span-5 p-5 space-y-3.5 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <h2 className="text-base font-bold era-display">Monthly Category Breakdown</h2>
          {categoryTotals.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              No expenses recorded this month yet.
            </p>
          ) : (
            <div className="space-y-3">
              {categoryTotals.map(([cat, total]) => {
                const share = spentMonth > 0 ? Math.round((total / spentMonth) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">{cat}</span>
                      <span className="era-mono tabular-nums">
                        {formatCurrency(total, currency)} ({share}%)
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--era-surface-alt)' }}
                    >
                      <div
                        className="h-full"
                        style={{ width: `${share}%`, backgroundColor: 'var(--era-accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className={`lg:col-span-7 p-5 space-y-3.5 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <h2 className="text-base font-bold era-display inline-flex items-center gap-2">
            <Wallet className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
            Recent Expenses ({expenses.length})
          </h2>
          {expenses.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Add your first expense above to start tracking daily spending.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--era-border)' }}>
              {expenses.map((ex) => (
                <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{ex.title}</p>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {ex.category} · {ex.dateKey}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold era-mono tabular-nums">
                      -{formatCurrency(ex.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void removeExpense(ex)}
                      aria-label={`Delete ${ex.title}`}
                      className="p-1.5"
                      style={{ color: 'var(--era-danger)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

// ================= DIARY & VOICE BRAIN DUMP FULL VIEW =================

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const DiaryView: React.FC<ViewStyleProps> = ({ cardClass, buttonClass }) => {
  const { playThemeTapSound, notify } = useTheme();
  const { notes, wellnessLogs, addNote, removeNote } = useDailyData();

  const [draft, setDraft] = useState('');
  const [source, setSource] = useState<'text' | 'voice'>('text');
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState('');
  const recRef = useRef<SpeechRecLike | null>(null);

  const toggleVoice = () => {
    playThemeTapSound();
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify(
        'Voice dictation not supported',
        'Try Chrome, Edge, or Safari for voice-to-text, or type your entry directly.',
        'warning'
      );
      return;
    }
    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0]?.transcript || '';
      }
      setDraft(text.trim());
      setSource('voice');
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    playThemeTapSound();
    await addNote(draft.trim(), source);
    setDraft('');
    setSource('text');
  };

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.content.toLowerCase().includes(q) || n.dateKey.includes(q));
  }, [notes, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold era-display">Diary &amp; Voice Brain Dump</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
          Capture quick thoughts by text or voice and review your recent daily wellness check-ins.
        </p>
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSave}
        className={`p-5 space-y-3 ${cardClass}`}
        style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
      >
        <textarea
          rows={3}
          maxLength={800}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (!listening && source === 'voice') setSource('text');
          }}
          placeholder={
            listening
              ? 'Listening... speak freely'
              : 'Write a quick reflection, lecture note, or voice brain dump...'
          }
          className="w-full px-3.5 py-2.5 text-sm outline-none resize-y"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            color: 'var(--era-text-primary)',
            border: listening ? '1.5px solid var(--era-danger)' : '1px solid var(--era-border-strong)',
            borderRadius: 'var(--era-radius-input)',
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
            style={{
              backgroundColor: listening ? 'var(--era-danger)' : 'var(--era-surface-alt)',
              color: listening ? '#FFFFFF' : 'var(--era-text-primary)',
              borderRadius: 'var(--era-radius-button)',
              border: '1px solid var(--era-border-strong)',
            }}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? 'Stop Recording' : 'Start Voice Input'}
          </button>

          <button
            type="submit"
            disabled={!draft.trim()}
            className={`px-4 py-2 text-xs font-semibold disabled:opacity-45 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            Save Entry
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Notes Archive */}
        <section className="lg:col-span-8 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search saved notes..."
                className="w-full pl-9 pr-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              />
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <div
              className={`p-8 text-center ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <p className="text-sm font-semibold">No notes found</p>
              <p className="text-xs mt-1" style={{ color: 'var(--era-text-muted)' }}>
                Type or speak a quick brain dump above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotes.map((n) => (
                <article
                  key={n.id}
                  className={`p-4 flex items-start justify-between gap-3 ${cardClass}`}
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderRadius: 'var(--era-radius-card)',
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {n.content}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                      {n.source === 'voice' ? 'Voice capture' : 'Text note'} · {n.dateKey}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeNote(n.id)}
                    aria-label="Delete note"
                    className="p-1.5 shrink-0"
                    style={{ color: 'var(--era-danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Recent Wellness Check-Ins */}
        <section
          className={`lg:col-span-4 p-5 space-y-3 self-start ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <h2 className="text-base font-bold era-display">Recent Wellness Logs</h2>
          {wellnessLogs.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
              Adjust your water, sleep, or mood on MY HOME to build a wellness timeline.
            </p>
          ) : (
            <div className="divide-y text-xs" style={{ borderColor: 'var(--era-border)' }}>
              {wellnessLogs.slice(0, 10).map((w) => (
                <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-semibold era-mono">{w.dateKey}</span>
                  <span style={{ color: 'var(--era-text-secondary)' }}>
                    {w.waterGlasses}w · {w.sleepHours}h · {MOOD_LABELS[w.mood] || 'Steady'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

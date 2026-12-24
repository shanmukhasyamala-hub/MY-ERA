import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  PiggyBank,
  PlusCircle,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, useFinanceData } from '../hooks/useFinanceData';
import {
  deleteMoneyReviewSnapshot,
  fetchMoneyReviews,
  generateAiComparisonInsight,
  isLikelyDuplicateTransaction,
  parseBankStatementFile,
  saveMoneyReviewSnapshot,
  UNCATEGORIZED_EXPENSE_LABEL,
  type MonthlyMoneyReview,
  type ParsedStatementTx,
} from '../services/bankStatementService';
import type { FinancialTransaction } from '../types';

interface BankStatementReviewCardProps {
  selectedMonth: string;
  currency: string;
  existingTransactions: FinancialTransaction[];
  cardClass?: string;
  buttonClass?: string;
}

function formatMoney(currency: string, value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: Math.abs(safe) >= 1000 && Number.isInteger(safe) ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency || 'INR'} ${safe.toFixed(2)}`;
  }
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function formatMonthShort(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function mapCategoryForManualImport(category: string, type: 'income' | 'expense'): string {
  const options = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (category === UNCATEGORIZED_EXPENSE_LABEL) return 'Other';
  return options.includes(category) ? category : 'Other';
}

export const BankStatementReviewCard: React.FC<BankStatementReviewCardProps> = ({
  selectedMonth,
  currency,
  existingTransactions,
  cardClass = '',
  buttonClass = '',
}) => {
  const { user } = useAuth();
  const { theme, notify, playThemeTapSound } = useTheme();
  const { addTransaction } = useFinanceData();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Saved historical monthly review snapshots (users/{uid}/moneyReviews/{YYYY-MM})
  const [savedReviews, setSavedReviews] = useState<MonthlyMoneyReview[]>([]);
  const [activeReview, setActiveReview] = useState<MonthlyMoneyReview | null>(null);
  const [parsedTxs, setParsedTxs] = useState<ParsedStatementTx[]>([]);
  const [isUnsavedDraft, setIsUnsavedDraft] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [polishingInsight, setPolishingInsight] = useState(false);

  // Inline delete confirmation state (never use window.confirm)
  const [confirmDeleteMonth, setConfirmDeleteMonth] = useState<string | null>(null);
  const [deletingReview, setDeletingReview] = useState(false);

  // Unlogged transaction import drawer state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  const selectSavedReview = (rev: MonthlyMoneyReview) => {
    const txs = rev.transactions || [];
    setActiveReview(rev);
    setParsedTxs(txs);
    setIsUnsavedDraft(false);
    setShowImportPanel(false);
    setCategoryOverrides({});
    setConfirmDeleteMonth(null);
    setParseError(null);

    const initialSelected: Record<string, boolean> = {};
    for (const tx of txs) {
      initialSelected[tx.id] = !isLikelyDuplicateTransaction(tx, existingTransactions);
    }
    setSelectedIds(initialSelected);
  };

  // Hydrate saved monthly reviews on mount & when selectedMonth changes
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    let cancelled = false;
    void fetchMoneyReviews(uid).then((list) => {
      if (cancelled) return;
      setSavedReviews(list);
      const matchingMonth = list.find((r) => r.monthKey === selectedMonth);
      if (matchingMonth) {
        setActiveReview((prev) => {
          if (prev && prev.monthKey === matchingMonth.monthKey) return prev;
          const txs = matchingMonth.transactions || [];
          setParsedTxs(txs);
          const initialSelected: Record<string, boolean> = {};
          for (const tx of txs) {
            initialSelected[tx.id] = !isLikelyDuplicateTransaction(tx, existingTransactions);
          }
          setSelectedIds(initialSelected);
          setIsUnsavedDraft(false);
          return matchingMonth;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, selectedMonth]);

  // Compute previous month baseline (prefer saved monthly review, fallback to existing My Money ledger)
  const getPreviousMonthBaseline = (targetMonthKey: string, reviewPool: MonthlyMoneyReview[]) => {
    const prevKey = shiftMonthKey(targetMonthKey, -1);
    const savedPrev = reviewPool.find((r) => r.monthKey === prevKey);
    if (savedPrev) {
      return {
        monthKey: savedPrev.monthKey,
        totalIncome: savedPrev.totalCredits,
        totalExpenses: savedPrev.totalDebits,
        netSaved: savedPrev.netSavings,
        savingsRatePct: savedPrev.savingsRate,
      };
    }

    const prevManual = existingTransactions.filter((t) => t.monthKey === prevKey);
    if (prevManual.length === 0) return null;
    const totalIncome = prevManual
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpenses = prevManual
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const netSaved = totalIncome - totalExpenses;
    const savingsRatePct = totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : 0;
    return {
      monthKey: prevKey,
      totalIncome,
      totalExpenses,
      netSaved,
      savingsRatePct,
    };
  };

  // Duplicate status for each parsed statement row
  const duplicateMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const tx of parsedTxs) {
      map[tx.id] = isLikelyDuplicateTransaction(tx, existingTransactions);
    }
    return map;
  }, [parsedTxs, existingTransactions]);

  const unloggedCount = useMemo(
    () => parsedTxs.filter((tx) => !duplicateMap[tx.id]).length,
    [parsedTxs, duplicateMap]
  );

  const selectedCount = useMemo(
    () => parsedTxs.filter((tx) => selectedIds[tx.id]).length,
    [parsedTxs, selectedIds]
  );

  const isCurrentReviewSaved = useMemo(
    () =>
      Boolean(
        activeReview &&
          !isUnsavedDraft &&
          savedReviews.some((r) => r.monthKey === activeReview.monthKey)
      ),
    [activeReview, isUnsavedDraft, savedReviews]
  );

  // Full category list (never truncated)
  const displayCategories = useMemo(() => {
    if (!activeReview) return [];
    return activeReview.categories?.length
      ? activeReview.categories
      : activeReview.topCategories || [];
  }, [activeReview]);

  const categoryTotalsCheck = useMemo(() => {
    const count = displayCategories.reduce((s, c) => s + c.count, 0);
    const amount = Math.round(displayCategories.reduce((s, c) => s + c.amount, 0) * 100) / 100;
    return { count, amount };
  }, [displayCategories]);

  const processFile = async (file: File) => {
    playThemeTapSound();
    setParseError(null);
    setParsing(true);
    setShowImportPanel(false);
    setConfirmDeleteMonth(null);

    try {
      const prevBaseline = getPreviousMonthBaseline(selectedMonth, savedReviews);
      const result = await parseBankStatementFile({
        file,
        fallbackMonthKey: selectedMonth,
        previousMonthSnapshot: prevBaseline,
        currency,
      });

      const detectedPrev = getPreviousMonthBaseline(result.review.monthKey, savedReviews);
      let finalReview = result.review;
      if (detectedPrev && detectedPrev.monthKey !== prevBaseline?.monthKey) {
        const refreshed = await generateAiComparisonInsight({
          current: finalReview,
          previous: detectedPrev,
          currency,
        });
        finalReview = { ...finalReview, comparisonInsight: refreshed };
      }

      setActiveReview(finalReview);
      setParsedTxs(result.transactions);
      setCategoryOverrides({});

      // Pre-select all non-duplicate rows
      const initialSelected: Record<string, boolean> = {};
      for (const tx of result.transactions) {
        initialSelected[tx.id] = !isLikelyDuplicateTransaction(tx, existingTransactions);
      }
      setSelectedIds(initialSelected);

      // Auto-save parsed monthly statement + full transactions into Firestore & local history
      if (user?.uid) {
        const updatedList = await saveMoneyReviewSnapshot(user.uid, finalReview);
        setSavedReviews(updatedList);
        setIsUnsavedDraft(false);
      } else {
        setIsUnsavedDraft(true);
      }

      notify(
        'Bank statement parsed & saved!',
        `${result.transactions.length} transactions analyzed for ${formatMonthLabel(finalReview.monthKey)}.`,
        'success'
      );

      // Silently enhance insight via Gemini if user configured a key, then persist updated insight
      setPolishingInsight(true);
      void generateAiComparisonInsight({
        current: finalReview,
        previous: detectedPrev,
        currency,
      })
        .then(async (insight) => {
          if (!insight || insight === finalReview.comparisonInsight) return;
          const polished: MonthlyMoneyReview = { ...finalReview, comparisonInsight: insight };
          setActiveReview((curr) =>
            curr && curr.monthKey === finalReview.monthKey
              ? { ...curr, comparisonInsight: insight }
              : curr
          );
          if (user?.uid) {
            const refreshedList = await saveMoneyReviewSnapshot(user.uid, polished);
            setSavedReviews(refreshedList);
          }
        })
        .finally(() => setPolishingInsight(false));
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : 'Could not read that bank statement. Please try a CSV, Excel (.xlsx), or PDF file.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleSaveSnapshot = async () => {
    if (!user?.uid || !activeReview || savingReview) return;
    playThemeTapSound();
    setSavingReview(true);
    try {
      const updated = await saveMoneyReviewSnapshot(user.uid, {
        ...activeReview,
        transactions: parsedTxs.length > 0 ? parsedTxs : activeReview.transactions,
        updatedAt: Date.now(),
      });
      setSavedReviews(updated);
      setIsUnsavedDraft(false);
      notify(
        `Saved ${formatMonthLabel(activeReview.monthKey)} review`,
        'Your monthly statement summary and transactions are saved to your history.',
        'success'
      );
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteSavedReview = async (monthKey: string) => {
    if (!user?.uid || deletingReview) return;
    playThemeTapSound();
    setDeletingReview(true);
    try {
      const remaining = await deleteMoneyReviewSnapshot(user.uid, monthKey);
      setSavedReviews(remaining);
      setConfirmDeleteMonth(null);
      if (remaining.length > 0) {
        selectSavedReview(remaining[0]);
      } else {
        setActiveReview(null);
        setParsedTxs([]);
        setShowImportPanel(false);
        setIsUnsavedDraft(false);
      }
      notify(
        `Deleted ${formatMonthLabel(monthKey)} statement`,
        'Your manual My Money transactions were not affected.',
        'info'
      );
    } finally {
      setDeletingReview(false);
    }
  };

  const handleImportSelected = async () => {
    const chosen = parsedTxs.filter((tx) => selectedIds[tx.id]);
    if (chosen.length === 0 || importing) return;
    playThemeTapSound();
    setImporting(true);
    try {
      let imported = 0;
      for (const tx of chosen) {
        const rawCat = categoryOverrides[tx.id] || tx.category;
        const category = mapCategoryForManualImport(rawCat, tx.type);
        await addTransaction({
          type: tx.type,
          title: tx.title,
          amount: tx.amount,
          category,
          dateKey: tx.dateKey,
          paymentMethod: tx.paymentMethod,
          notes: `Imported from ${activeReview?.fileName || 'bank statement'}`,
        });
        imported += 1;
      }
      setSelectedIds((prev) => {
        const next = { ...prev };
        chosen.forEach((tx) => {
          next[tx.id] = false;
        });
        return next;
      });
      setShowImportPanel(false);
      notify(
        `Added ${imported} transaction${imported === 1 ? '' : 's'} to My Money`,
        'Your charts, budgets, and ledger have been updated.',
        'success'
      );
    } catch (err) {
      notify(
        'Import partially interrupted',
        err instanceof Error ? err.message : 'Please try importing remaining rows again.',
        'warning'
      );
    } finally {
      setImporting(false);
    }
  };

  const chartPalette = theme.chartColors?.length
    ? theme.chartColors
    : ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#06b6d4', '#10b981', '#f97316'];

  return (
    <div
      className={`era-card p-5 space-y-4 ${cardClass}`}
      style={{
        backgroundColor: 'var(--era-surface)',
        borderRadius: 'var(--era-radius-card)',
      }}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold era-display flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 shrink-0" style={{ color: 'var(--era-accent)' }} />
              Bank Statement Upload &amp; Monthly Savings Review
            </h2>
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                color: 'var(--era-accent)',
              }}
            >
              <ShieldCheck className="w-3 h-3" />
              100% Local Parsing
            </span>
          </div>
          <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
            Optional add-on: upload your monthly CSV, Excel (.xlsx/.xls), or PDF bank statement to
            save monthly summaries, reconcile balances, and optionally import unlogged transactions.
            Raw files never leave your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={parsing}
            onClick={() => fileInputRef.current?.click()}
            className={`era-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold disabled:opacity-55 ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            {parsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {parsing
              ? 'Parsing Statement...'
              : activeReview
                ? 'Upload Another Statement'
                : 'Upload Statement'}
          </button>

          {activeReview && (
            <button
              type="button"
              onClick={() => {
                setActiveReview(null);
                setParsedTxs([]);
                setShowImportPanel(false);
                setIsUnsavedDraft(false);
                setConfirmDeleteMonth(null);
                setParseError(null);
              }}
              aria-label="Close statement review"
              className="p-2 border rounded transition-opacity hover:opacity-80"
              style={{
                borderColor: 'var(--era-border-strong)',
                color: 'var(--era-text-muted)',
              }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Saved Monthly Statements Selector (Dropdown + Quick Month Pills) */}
      {savedReviews.length > 0 && (
        <div
          className="px-3 py-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            border: '1px solid var(--era-border)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold"
              style={{ color: 'var(--era-text-secondary)' }}
            >
              <History className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              Saved Monthly Statements ({savedReviews.length}):
            </span>

            <div className="relative inline-flex items-center">
              <Calendar
                className="w-3.5 h-3.5 absolute left-2.5 pointer-events-none"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <select
                aria-label="Select saved monthly statement"
                value={
                  activeReview && savedReviews.some((r) => r.monthKey === activeReview.monthKey)
                    ? activeReview.monthKey
                    : ''
                }
                onChange={(e) => {
                  const chosen = savedReviews.find((r) => r.monthKey === e.target.value);
                  if (chosen) {
                    playThemeTapSound();
                    selectSavedReview(chosen);
                  }
                }}
                className="pl-7 pr-7 py-1 text-xs font-semibold rounded border outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderColor: 'var(--era-border-strong)',
                  color: 'var(--era-text-primary)',
                }}
              >
                {!activeReview && <option value="">Choose a saved month…</option>}
                {savedReviews.map((rev) => (
                  <option key={rev.monthKey} value={rev.monthKey}>
                    {formatMonthLabel(rev.monthKey)} ·{' '}
                    {rev.totalCredits > 0 ? `${rev.savingsRate}% saved` : `${rev.debitCount} debits`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {savedReviews.slice(0, 6).map((rev) => {
              const isActive = activeReview?.monthKey === rev.monthKey && !isUnsavedDraft;
              return (
                <button
                  key={rev.monthKey}
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    selectSavedReview(rev);
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--era-accent)' : 'var(--era-surface)',
                    color: isActive ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {formatMonthShort(rev.monthKey)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Error Message */}
      {parseError && (
        <div
          className="p-3 rounded-lg border text-xs flex items-start justify-between gap-2"
          style={{
            backgroundColor: 'var(--era-surface-alt)',
            borderColor: 'var(--era-danger)',
            color: 'var(--era-danger)',
          }}
        >
          <span>{parseError}</span>
          <button
            type="button"
            onClick={() => setParseError(null)}
            aria-label="Dismiss error"
            className="shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Drag & Drop Upload Zone (shown when no active review is open) */}
      {!activeReview && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => !parsing && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className="p-6 sm:p-7 rounded-xl border-2 border-dashed text-center cursor-pointer transition-all space-y-2"
          style={{
            backgroundColor: dragActive ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
            borderColor: dragActive ? 'var(--era-accent)' : 'var(--era-border-strong)',
          }}
        >
          <div className="flex items-center justify-center gap-2">
            {parsing ? (
              <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--era-accent)' }} />
            ) : (
              <FileText className="w-7 h-7" style={{ color: 'var(--era-accent)' }} />
            )}
          </div>
          <p className="text-xs sm:text-sm font-bold">
            {parsing
              ? 'Analyzing your bank statement on-device...'
              : 'Drop your monthly bank statement here or click to browse'}
          </p>
          <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
            Supports <strong>CSV</strong>, <strong>Excel (.xlsx / .xls)</strong>, and{' '}
            <strong>PDF</strong> statements · Automatically verifies running balances, saves your
            monthly history, and calculates income, expenses, savings &amp; all spending categories.
          </p>
        </div>
      )}

      {/* ================= PARSED / SAVED MONTHLY SAVINGS REVIEW ================= */}
      {activeReview && (
        <div className="space-y-4 pt-1">
          {/* Review Context Strip */}
          <div
            className="px-3.5 py-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold era-display">
                {formatMonthLabel(activeReview.monthKey)}
              </span>
              <span style={{ color: 'var(--era-text-muted)' }}>·</span>
              <span
                className="text-[11px] truncate max-w-[220px]"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                {activeReview.fileName}
              </span>
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-text-muted)',
                }}
              >
                {activeReview.transactionCount} transactions
              </span>

              {activeReview.openingBalance !== null && activeReview.closingBalance !== null && (
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    color:
                      activeReview.reconciled === false
                        ? '#b45309'
                        : 'var(--era-text-secondary)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  {formatMoney(currency, activeReview.openingBalance)} →{' '}
                  {formatMoney(currency, activeReview.closingBalance)}
                  {activeReview.reconciled === true && (
                    <CheckCircle2
                      className="w-3 h-3 shrink-0"
                      style={{ color: 'var(--era-success)' }}
                    />
                  )}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingReview || !user?.uid}
                onClick={() => void handleSaveSnapshot()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold transition-opacity hover:opacity-90 disabled:opacity-55"
                style={{
                  backgroundColor: isUnsavedDraft ? 'var(--era-accent)' : 'var(--era-surface)',
                  color: isUnsavedDraft ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {savingReview ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isUnsavedDraft ? (
                  <Save className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--era-success)' }} />
                )}
                {isUnsavedDraft ? 'Save Monthly Review' : 'Saved to History'}
              </button>

              {parsedTxs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playThemeTapSound();
                    setShowImportPanel((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--era-accent-soft)',
                    color: 'var(--era-accent)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  {unloggedCount > 0
                    ? `Add Unlogged Transactions (${unloggedCount})`
                    : `View Saved Transactions (${parsedTxs.length})`}
                  {showImportPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {/* Subtle Delete Saved Statement Action with Inline Confirmation */}
              {isCurrentReviewSaved && (
                confirmDeleteMonth === activeReview.monthKey ? (
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px]"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      border: '1px solid var(--era-danger)',
                    }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--era-danger)' }}>
                      Delete {formatMonthShort(activeReview.monthKey)}?
                    </span>
                    <button
                      type="button"
                      disabled={deletingReview}
                      onClick={() => void handleDeleteSavedReview(activeReview.monthKey)}
                      className="px-2 py-0.5 rounded font-bold text-[10px] disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--era-danger)',
                        color: '#ffffff',
                      }}
                    >
                      {deletingReview ? 'Deleting…' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteMonth(null)}
                      className="px-1.5 py-0.5 rounded font-semibold text-[10px]"
                      style={{ color: 'var(--era-text-muted)' }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playThemeTapSound();
                      setConfirmDeleteMonth(activeReview.monthKey);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90"
                    style={{
                      color: 'var(--era-text-muted)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-button)',
                      backgroundColor: 'var(--era-surface)',
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete saved statement
                  </button>
                )
              )}
            </div>
          </div>

          {/* Subtle Amber Reconciliation Discrepancy Warning Banner */}
          {activeReview.reconciled === false &&
            activeReview.openingBalance !== null &&
            activeReview.closingBalance !== null && (
              <div
                className="px-3.5 py-2.5 rounded-lg flex items-start gap-2.5 text-xs"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(217, 119, 6, 0.45)',
                  color: 'var(--era-text-primary)',
                }}
              >
                <AlertTriangle
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: '#d97706' }}
                />
                <div className="space-y-0.5">
                  <p className="font-bold" style={{ color: '#b45309' }}>
                    Balance reconciliation discrepancy detected
                  </p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
                    Opening ({formatMoney(currency, activeReview.openingBalance)}) + Credits (
                    {formatMoney(currency, activeReview.totalCredits)}) − Debits (
                    {formatMoney(currency, activeReview.totalDebits)}) ={' '}
                    <strong>
                      {formatMoney(
                        currency,
                        activeReview.expectedClosingBalance ??
                          activeReview.openingBalance +
                            activeReview.totalCredits -
                            activeReview.totalDebits
                      )}
                    </strong>
                    , which differs from statement Closing Balance (
                    <strong>{formatMoney(currency, activeReview.closingBalance)}</strong>) by{' '}
                    <strong>{formatMoney(currency, Math.abs(activeReview.reconciliationDiff))}</strong>.
                    Some PDF lines or non-standard rows may have been skipped — CSV/Excel exports
                    usually give a 100% exact balance match.
                  </p>
                </div>
              </div>
            )}

          {/* 4 Summary KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div
                className="flex items-center justify-between text-[11px]"
                style={{ color: 'var(--era-text-muted)' }}
              >
                <span className="font-semibold uppercase tracking-wide">Income / Credits</span>
                <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--era-success)' }} />
              </div>
              <p className="text-lg font-extrabold era-display" style={{ color: 'var(--era-success)' }}>
                {formatMoney(currency, activeReview.totalCredits)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.creditCount} credit{activeReview.creditCount === 1 ? '' : 's'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div
                className="flex items-center justify-between text-[11px]"
                style={{ color: 'var(--era-text-muted)' }}
              >
                <span className="font-semibold uppercase tracking-wide">Expenses / Debits</span>
                <ArrowDownRight className="w-3.5 h-3.5" style={{ color: 'var(--era-danger)' }} />
              </div>
              <p className="text-lg font-extrabold era-display" style={{ color: 'var(--era-danger)' }}>
                {formatMoney(currency, activeReview.totalDebits)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.debitCount} debit{activeReview.debitCount === 1 ? '' : 's'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div
                className="flex items-center justify-between text-[11px]"
                style={{ color: 'var(--era-text-muted)' }}
              >
                <span className="font-semibold uppercase tracking-wide">Net Amount Saved</span>
                <PiggyBank className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              </div>
              <p
                className="text-lg font-extrabold era-display"
                style={{
                  color: activeReview.netSavings >= 0 ? 'var(--era-accent)' : 'var(--era-danger)',
                }}
              >
                {activeReview.netSavings >= 0 ? '+' : ''}
                {formatMoney(currency, activeReview.netSavings)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.netSavings >= 0 ? 'Monthly surplus' : 'Monthly deficit'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div
                className="flex items-center justify-between text-[11px]"
                style={{ color: 'var(--era-text-muted)' }}
              >
                <span className="font-semibold uppercase tracking-wide">Savings Rate</span>
                {activeReview.savingsRate >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--era-success)' }} />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" style={{ color: 'var(--era-danger)' }} />
                )}
              </div>
              <p className="text-lg font-extrabold era-display">
                {activeReview.totalCredits > 0 ? `${activeReview.savingsRate}%` : '—'}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.totalCredits > 0
                  ? activeReview.savingsRate >= 20
                    ? 'Healthy savings pace'
                    : 'Share of monthly income'
                  : 'No credits in statement'}
              </p>
            </div>
          </div>

          {/* All Spending Categories + Biggest Single Expense & AI Comparison Insight */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Full Spending Categories Breakdown (ZERO truncation) */}
            <div
              className="p-4 rounded-xl space-y-2.5"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-muted)' }}
                >
                  Spending Categories ({displayCategories.length})
                </p>
                <span className="text-[10px] font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                  100% of debits included
                </span>
              </div>

              {displayCategories.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--era-text-muted)' }}>
                  No expense categories detected in this statement.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {displayCategories.map((cat, idx) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">
                            {cat.category}{' '}
                            <span
                              className="text-[10px] font-normal"
                              style={{ color: 'var(--era-text-muted)' }}
                            >
                              ({cat.count} {cat.count === 1 ? 'debit' : 'debits'})
                            </span>
                          </span>
                          <span className="font-bold">
                            {formatMoney(currency, cat.amount)}{' '}
                            <span
                              className="text-[10px] font-semibold"
                              style={{ color: 'var(--era-text-muted)' }}
                            >
                              · {cat.pct}%
                            </span>
                          </span>
                        </div>
                        <div
                          className="w-full h-1.5 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--era-surface)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(3, Math.min(100, cat.pct))}%`,
                              backgroundColor: chartPalette[idx % chartPalette.length],
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Verified Category Sum Footer */}
                  <div
                    className="pt-2 mt-2 border-t flex items-center justify-between text-[11px]"
                    style={{
                      borderColor: 'var(--era-border)',
                      color: 'var(--era-text-secondary)',
                    }}
                  >
                    <span className="font-semibold">
                      Total ({categoryTotalsCheck.count} debit
                      {categoryTotalsCheck.count === 1 ? '' : 's'})
                    </span>
                    <span className="font-bold">
                      {formatMoney(currency, categoryTotalsCheck.amount)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Biggest Single Expense + Comparison Insight */}
            <div className="space-y-3">
              {activeReview.biggestExpense && (
                <div
                  className="p-4 rounded-xl space-y-1"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-muted)' }}
                  >
                    Biggest Single Expense
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-bold truncate">
                      {activeReview.biggestExpense.title}
                    </p>
                    <p
                      className="text-base font-extrabold shrink-0"
                      style={{ color: 'var(--era-danger)' }}
                    >
                      {formatMoney(currency, activeReview.biggestExpense.amount)}
                    </p>
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    {activeReview.biggestExpense.category} · {activeReview.biggestExpense.dateKey}
                  </p>
                </div>
              )}

              <div
                className="p-4 rounded-xl space-y-1.5"
                style={{
                  backgroundColor: 'var(--era-accent-soft)',
                  border: '1px solid var(--era-border-strong)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className="text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                    style={{ color: 'var(--era-accent)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Monthly Savings Insight
                  </p>
                  {polishingInsight && (
                    <Loader2
                      className="w-3 h-3 animate-spin"
                      style={{ color: 'var(--era-accent)' }}
                    />
                  )}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-primary)' }}>
                  {activeReview.comparisonInsight}
                </p>
              </div>
            </div>
          </div>

          {/* ================= REVIEW & CONFIRM UNLOGGED TRANSACTIONS IMPORT ================= */}
          {showImportPanel && parsedTxs.length > 0 && (
            <div
              className="p-4 rounded-xl space-y-3"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1.5px solid var(--era-border-strong)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Statement Transactions &amp; Optional Import to My Money
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    Transactions already logged in your manual My Money ledger are unchecked
                    automatically so nothing is duplicated.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      parsedTxs.forEach((tx) => {
                        next[tx.id] = !duplicateMap[tx.id];
                      });
                      setSelectedIds(next);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderColor: 'var(--era-border)',
                    }}
                  >
                    Unlogged Only ({unloggedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      parsedTxs.forEach((tx) => {
                        next[tx.id] = true;
                      });
                      setSelectedIds(next);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderColor: 'var(--era-border)',
                    }}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds({})}
                    className="px-2.5 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      borderColor: 'var(--era-border)',
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {parsedTxs.map((tx) => {
                  const isDup = duplicateMap[tx.id];
                  const checked = Boolean(selectedIds[tx.id]);
                  const catOptions = tx.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                  const currentCat = mapCategoryForManualImport(
                    categoryOverrides[tx.id] || tx.category,
                    tx.type
                  );
                  return (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        border: checked
                          ? '1px solid var(--era-accent)'
                          : '1px solid var(--era-border)',
                        opacity: isDup && !checked ? 0.68 : 1,
                      }}
                    >
                      <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({ ...prev, [tx.id]: e.target.checked }))
                          }
                          style={{ accentColor: 'var(--era-accent)' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold truncate max-w-[240px]">{tx.title}</span>
                            <span
                              className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor:
                                  tx.type === 'income'
                                    ? 'rgba(16, 185, 129, 0.14)'
                                    : 'rgba(239, 68, 68, 0.12)',
                                color:
                                  tx.type === 'income'
                                    ? 'var(--era-success)'
                                    : 'var(--era-danger)',
                              }}
                            >
                              {tx.type === 'income' ? 'Credit' : 'Debit'}
                            </span>
                            {isDup && (
                              <span
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                                style={{
                                  backgroundColor: 'var(--era-surface-alt)',
                                  color: 'var(--era-text-muted)',
                                }}
                              >
                                Already logged
                              </span>
                            )}
                          </div>
                          <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                            {tx.dateKey} · {tx.paymentMethod.toUpperCase()}
                            {typeof tx.balance === 'number'
                              ? ` · Bal ${formatMoney(currency, tx.balance)}`
                              : ''}
                          </p>
                        </div>
                      </label>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={currentCat}
                          onChange={(e) =>
                            setCategoryOverrides((prev) => ({
                              ...prev,
                              [tx.id]: e.target.value,
                            }))
                          }
                          aria-label={`Category for ${tx.title}`}
                          className="px-2 py-1 text-[11px] rounded border outline-none"
                          style={{
                            backgroundColor: 'var(--era-surface-alt)',
                            borderColor: 'var(--era-border)',
                            color: 'var(--era-text-primary)',
                          }}
                        >
                          {catOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <span
                          className="font-bold min-w-[76px] text-right"
                          style={{
                            color:
                              tx.type === 'income' ? 'var(--era-success)' : 'var(--era-danger)',
                          }}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatMoney(currency, tx.amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowImportPanel(false)}
                  className="px-3 py-1.5 text-xs font-semibold border rounded"
                  style={{ borderColor: 'var(--era-border-strong)' }}
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={selectedCount === 0 || importing}
                  onClick={() => void handleImportSelected()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {importing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  {importing
                    ? 'Importing...'
                    : `Import Selected (${selectedCount}) to My Money`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

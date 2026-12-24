import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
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
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, useFinanceData } from '../hooks/useFinanceData';
import {
  fetchMoneyReviews,
  generateAiComparisonInsight,
  isLikelyDuplicateTransaction,
  parseBankStatementFile,
  saveMoneyReviewSnapshot,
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
      maximumFractionDigits: Math.abs(safe) >= 1000 ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency || 'INR'} ${safe.toFixed(0)}`;
  }
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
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

  // Unlogged transaction import drawer state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  // Hydrate saved monthly reviews on mount
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    let cancelled = false;
    void fetchMoneyReviews(uid).then((list) => {
      if (cancelled) return;
      setSavedReviews(list);
      const matchingMonth = list.find((r) => r.monthKey === selectedMonth);
      if (matchingMonth) {
        setActiveReview((prev) => prev || matchingMonth);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, selectedMonth]);

  // Compute previous month baseline (prefer saved monthly review, fallback to existing My Money ledger)
  const getPreviousMonthBaseline = (targetMonthKey: string) => {
    const prevKey = shiftMonthKey(targetMonthKey, -1);
    const savedPrev = savedReviews.find((r) => r.monthKey === prevKey);
    if (savedPrev) {
      return {
        monthKey: savedPrev.monthKey,
        totalIncome: savedPrev.totalIncome,
        totalExpenses: savedPrev.totalExpenses,
        netSaved: savedPrev.netSaved,
        savingsRatePct: savedPrev.savingsRatePct,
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

  const processFile = async (file: File) => {
    playThemeTapSound();
    setParseError(null);
    setParsing(true);
    setShowImportPanel(false);

    try {
      const prevBaseline = getPreviousMonthBaseline(selectedMonth);
      const result = await parseBankStatementFile({
        file,
        fallbackMonthKey: selectedMonth,
        previousMonthSnapshot: prevBaseline,
        currency,
      });

      // Recompute baseline against actual detected statement month if different
      const detectedPrev = getPreviousMonthBaseline(result.review.monthKey);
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
      setIsUnsavedDraft(true);
      setCategoryOverrides({});

      // Pre-select all non-duplicate rows
      const initialSelected: Record<string, boolean> = {};
      for (const tx of result.transactions) {
        initialSelected[tx.id] = !isLikelyDuplicateTransaction(tx, existingTransactions);
      }
      setSelectedIds(initialSelected);

      notify(
        'Bank statement parsed locally!',
        `${result.transactions.length} transactions analyzed for ${formatMonthLabel(finalReview.monthKey)}.`,
        'success'
      );

      // Silently enhance insight via Gemini if user configured a key
      setPolishingInsight(true);
      void generateAiComparisonInsight({
        current: finalReview,
        previous: detectedPrev,
        currency,
      })
        .then((insight) => {
          setActiveReview((curr) =>
            curr && curr.monthKey === finalReview.monthKey
              ? { ...curr, comparisonInsight: insight }
              : curr
          );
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
        updatedAt: Date.now(),
      });
      setSavedReviews(updated);
      setIsUnsavedDraft(false);
      notify(
        `Saved ${formatMonthLabel(activeReview.monthKey)} review`,
        'Your monthly savings snapshot is saved for future month-over-month comparisons.',
        'success'
      );
    } finally {
      setSavingReview(false);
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
        const category = categoryOverrides[tx.id] || tx.category;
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
      // Clear selection on imported rows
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
    : ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6', '#06b6d4'];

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
            Upload your monthly CSV, Excel (.xlsx/.xls), or PDF bank statement for an instant savings
            breakdown and optional unlogged transaction import. Raw files never leave your browser.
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
                setParseError(null);
              }}
              aria-label="Clear active statement review"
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

      {/* Saved Monthly Reviews Strip (Quick History Switcher) */}
      {savedReviews.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold mr-1"
            style={{ color: 'var(--era-text-muted)' }}
          >
            <History className="w-3.5 h-3.5" />
            Saved Reviews:
          </span>
          {savedReviews.slice(0, 6).map((rev) => {
            const isActive = activeReview?.monthKey === rev.monthKey && !isUnsavedDraft;
            return (
              <button
                key={rev.monthKey}
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  setActiveReview(rev);
                  setParsedTxs([]);
                  setShowImportPanel(false);
                  setIsUnsavedDraft(false);
                  setParseError(null);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                  color: isActive ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                {rev.monthKey} · {rev.savingsRatePct}% saved
              </button>
            );
          })}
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
            <strong>PDF</strong> statements · Automatically calculates income, expenses, net savings,
            top categories &amp; biggest spend.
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
              <span className="text-[11px] truncate max-w-[220px]" style={{ color: 'var(--era-text-secondary)' }}>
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
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingReview}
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
                {isUnsavedDraft ? 'Save Monthly Review' : 'Snapshot Saved'}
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
                  Add Unlogged Transactions ({unloggedCount})
                  {showImportPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* 4 Summary KPI Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span className="font-semibold uppercase tracking-wide">Income / Credits</span>
                <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--era-success)' }} />
              </div>
              <p className="text-lg font-extrabold era-display" style={{ color: 'var(--era-success)' }}>
                {formatMoney(currency, activeReview.totalIncome)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.incomeCount} credit{activeReview.incomeCount === 1 ? '' : 's'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span className="font-semibold uppercase tracking-wide">Expenses / Debits</span>
                <ArrowDownRight className="w-3.5 h-3.5" style={{ color: 'var(--era-danger)' }} />
              </div>
              <p className="text-lg font-extrabold era-display" style={{ color: 'var(--era-danger)' }}>
                {formatMoney(currency, activeReview.totalExpenses)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.expenseCount} debit{activeReview.expenseCount === 1 ? '' : 's'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span className="font-semibold uppercase tracking-wide">Net Amount Saved</span>
                <PiggyBank className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              </div>
              <p
                className="text-lg font-extrabold era-display"
                style={{
                  color: activeReview.netSaved >= 0 ? 'var(--era-accent)' : 'var(--era-danger)',
                }}
              >
                {activeReview.netSaved >= 0 ? '+' : ''}
                {formatMoney(currency, activeReview.netSaved)}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.netSaved >= 0 ? 'Monthly surplus' : 'Monthly deficit'}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl space-y-1"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span className="font-semibold uppercase tracking-wide">Savings Rate</span>
                {activeReview.savingsRatePct >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--era-success)' }} />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" style={{ color: 'var(--era-danger)' }} />
                )}
              </div>
              <p className="text-lg font-extrabold era-display">
                {activeReview.totalIncome > 0 ? `${activeReview.savingsRatePct}%` : '—'}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                {activeReview.totalIncome > 0
                  ? activeReview.savingsRatePct >= 20
                    ? 'Healthy savings pace'
                    : 'Share of monthly income'
                  : 'No credits in statement'}
              </p>
            </div>
          </div>

          {/* Top Categories + Biggest Single Expense & AI Comparison Insight */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top Spending Categories */}
            <div
              className="p-4 rounded-xl space-y-2.5"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--era-text-muted)' }}
              >
                Top Spending Categories
              </p>
              {activeReview.topCategories.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--era-text-muted)' }}>
                  No expense categories detected in this statement.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeReview.topCategories.slice(0, 6).map((cat, idx) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">
                          {cat.category}{' '}
                          <span className="text-[10px] font-normal" style={{ color: 'var(--era-text-muted)' }}>
                            ({cat.count})
                          </span>
                        </span>
                        <span className="font-bold">
                          {formatMoney(currency, cat.amount)}{' '}
                          <span className="text-[10px] font-semibold" style={{ color: 'var(--era-text-muted)' }}>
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
                            width: `${Math.max(4, Math.min(100, cat.pct))}%`,
                            backgroundColor: chartPalette[idx % chartPalette.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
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
                    <p className="text-sm font-bold truncate">{activeReview.biggestExpense.title}</p>
                    <p className="text-base font-extrabold shrink-0" style={{ color: 'var(--era-danger)' }}>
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
                    <Loader2 className="w-3 h-3 animate-spin" style={{ color: 'var(--era-accent)' }} />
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
                    Review &amp; Import Transactions to My Money
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    Potential duplicates already in your ledger are unchecked automatically.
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
                  const currentCat = categoryOverrides[tx.id] || tx.category;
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
                          </p>
                        </div>
                      </label>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={catOptions.includes(currentCat) ? currentCat : 'Other'}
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
                  Cancel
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

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Edit3,
  FileSpreadsheet,
  PiggyBank,
  PieChart as PieChartIcon,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import {
  computeBudgetAlerts,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  useFinanceData,
} from '../hooks/useFinanceData';
import { BankConnectionsPanel } from './BankConnectionsPanel';
import { BankStatementReviewCard } from './BankStatementReviewCard';
import { getDateKeyInTimezone, getTimeKeyInTimezone } from '../utils/lifeMath';
import type {
  FinancialTransaction,
  PaymentMethod,
  TransactionRecurrence,
  TransactionType,
} from '../types';

type MoneyTab = 'overview' | 'transactions' | 'budgets' | 'recurring' | 'reports' | 'auto-sync';

const CHART_PALETTE = [
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#10b981',
  '#ef4444',
  '#64748b',
];

const QUICK_PAYMENT_METHODS: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
];

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  card: 'Card',
  cash: 'Cash',
  'bank-transfer': 'Bank Transfer',
  'auto-debit': 'Auto-Debit',
  other: 'Other',
};

function formatCurrencyAmount(currency: string, value: number): string {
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

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function monthlyEquivalent(amount: number, recurrence: TransactionRecurrence): number {
  if (recurrence === 'weekly') return amount * 4.33;
  if (recurrence === 'quarterly') return amount / 3;
  if (recurrence === 'yearly') return amount / 12;
  return amount;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

interface MyMoneyViewProps {
  cardClass?: string;
  buttonClass?: string;
}

export const MyMoneyView: React.FC<MyMoneyViewProps> = ({
  cardClass = '',
  buttonClass = '',
}) => {
  const { profile, goals, saveProfileChanges, addGoal } = useAuth();
  const { theme, notify, playThemeTapSound } = useTheme();
  const activeChartPalette = theme.chartColors?.length ? theme.chartColors : CHART_PALETTE;
  const incomeChartColor = activeChartPalette[2] || theme.palette.success;
  const expenseChartColor = activeChartPalette[0] || theme.palette.accent;
  const cumulativeChartColor = activeChartPalette[1] || theme.palette.warning;
  const {
    loading,
    budgets,
    unifiedTransactions,
    addTransaction,
    editTransaction,
    removeTransaction,
    logRecurringChargeNow,
    addBudgetOrGoal,
    contributeToSavingsGoal,
    removeBudgetOrGoal,
  } = useFinanceData();

  const timezone = profile?.timezone || 'UTC';
  const currency = profile?.currency || 'INR';
  const currencySymbol = currency === 'INR' ? '₹' : currency;
  const monthlyBudgetCap = profile?.monthlyBudget ?? 0;
  const todayKey = getDateKeyInTimezone(timezone);
  const currentMonthKey = todayKey.slice(0, 7);

  const [activeTab, setActiveTab] = useState<MoneyTab>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  // Chart toggles: default Category Donut + Monthly Spending Trend Line Chart
  const [categoryChartMode, setCategoryChartMode] = useState<'donut' | 'bar'>('donut');
  const [trendChartMode, setTrendChartMode] = useState<'line' | 'area'>('line');
  const [trendScope, setTrendScope] = useState<'daily' | '6month'>('daily');

  // Monthly budget limit setter
  const [editingMonthlyCap, setEditingMonthlyCap] = useState(false);
  const [monthlyCapInput, setMonthlyCapInput] = useState(String(monthlyBudgetCap));

  // Quick Manual Entry Modal ("+ Add Transaction") & Edit state
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [txDate, setTxDate] = useState(todayKey);
  const [txTime, setTxTime] = useState(() => getTimeKeyInTimezone(timezone));
  const [txMethod, setTxMethod] = useState<PaymentMethod>('upi');
  const [txNotes, setTxNotes] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  // Transaction Ledger Filters
  const [txSearch, setTxSearch] = useState('');
  const [txFilterType, setTxFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [txFilterCategory, setTxFilterCategory] = useState('all');
  const [txFilterMethod, setTxFilterMethod] = useState<'all' | PaymentMethod>('all');
  const [txMonthOnly, setTxMonthOnly] = useState(true);

  // Category budget form
  const [catBudgetCategory, setCatBudgetCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [catBudgetLimit, setCatBudgetLimit] = useState('');

  // Savings goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitial, setGoalInitial] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [alsoLinkToGoals, setAlsoLinkToGoals] = useState(false);
  const [contributionInputs, setContributionInputs] = useState<Record<string, string>>({});

  // Recurring bills / subscriptions quick form
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Subscriptions');
  const [recCadence, setRecCadence] = useState<TransactionRecurrence>('monthly');
  const [recNextDue, setRecNextDue] = useState(todayKey);
  const [recIsSub, setRecIsSub] = useState(true);
  const [markingPaidId, setMarkingPaidId] = useState<string | null>(null);

  // Strictly manual transactions only (zero fake/unconfigured synced data)
  const manualTransactions = useMemo(
    () => unifiedTransactions.filter((t) => t.source === 'manual'),
    [unifiedTransactions]
  );

  const categoryLimits = useMemo(
    () => budgets.filter((b) => b.kind === 'category-limit'),
    [budgets]
  );
  const savingsGoals = useMemo(
    () => budgets.filter((b) => b.kind === 'savings-goal'),
    [budgets]
  );
  const linkedFinancialGoals = useMemo(
    () =>
      goals.filter(
        (g) =>
          g.category === 'financial' ||
          g.lifeArea.toLowerCase().includes('financ') ||
          g.lifeArea.toLowerCase().includes('money')
      ),
    [goals]
  );

  const monthTransactions = useMemo(
    () => manualTransactions.filter((t) => t.monthKey === selectedMonth),
    [manualTransactions, selectedMonth]
  );

  const totalIncome = useMemo(
    () => monthTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const totalExpenses = useMemo(
    () => monthTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const remainingBudget = monthlyBudgetCap - totalExpenses;
  const netSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;
  const totalSavedInGoals = useMemo(
    () => savingsGoals.reduce((sum, g) => sum + g.savedAmount, 0),
    [savingsGoals]
  );
  const budgetUsedPct =
    monthlyBudgetCap > 0 ? Math.round((totalExpenses / monthlyBudgetCap) * 100) : 0;

  // Automatic 50% / 80% / 100% alerts
  const monthAlerts = useMemo(
    () =>
      computeBudgetAlerts({
        monthKey: selectedMonth,
        monthlyBudgetCap,
        categoryBudgets: categoryLimits,
        transactions: manualTransactions,
      }),
    [selectedMonth, monthlyBudgetCap, categoryLimits, manualTransactions]
  );

  // Category-wise spending data for Donut / Bar chart
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of monthTransactions) {
      if (tx.type !== 'expense') continue;
      map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([name, value], idx) => ({
        name,
        value: Math.round(value * 100) / 100,
        color: activeChartPalette[idx % activeChartPalette.length],
        share: totalExpenses > 0 ? Math.round((value / totalExpenses) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [monthTransactions, totalExpenses, activeChartPalette]);

  // Daily spending & income trend for selected month
  const dailyTrendData = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr) || 2026;
    const monthIdx = (Number(mStr) || 1) - 1;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const byDay = new Map<string, { income: number; expense: number }>();

    for (const tx of monthTransactions) {
      const cur = byDay.get(tx.dateKey) || { income: 0, expense: 0 };
      if (tx.type === 'income') cur.income += tx.amount;
      else cur.expense += tx.amount;
      byDay.set(tx.dateKey, cur);
    }

    const rows: Array<{
      label: string;
      expense: number;
      income: number;
      cumulativeSpend?: number;
      savings?: number;
    }> = [];
    let runningSpend = 0;
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dk = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      const bucket = byDay.get(dk) || { income: 0, expense: 0 };
      runningSpend += bucket.expense;
      rows.push({
        label: String(day),
        expense: Math.round(bucket.expense * 100) / 100,
        income: Math.round(bucket.income * 100) / 100,
        cumulativeSpend: Math.round(runningSpend * 100) / 100,
      });
    }
    return rows;
  }, [selectedMonth, monthTransactions]);

  // 6-Month Cashflow trend
  const sixMonthTrendData = useMemo<
    Array<{
      label: string;
      income: number;
      expense: number;
      cumulativeSpend?: number;
      savings?: number;
    }>
  >(() => {
    const months: string[] = [];
    for (let i = -5; i <= 0; i += 1) {
      months.push(shiftMonthKey(selectedMonth, i));
    }
    return months.map((mk) => {
      const txs = manualTransactions.filter((t) => t.monthKey === mk);
      const inc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const [yStr, mStr] = mk.split('-');
      const shortLabel = new Date(Number(yStr), Number(mStr) - 1, 1).toLocaleDateString(undefined, {
        month: 'short',
      });
      return {
        label: shortLabel,
        income: Math.round(inc * 100) / 100,
        expense: Math.round(exp * 100) / 100,
        savings: Math.round((inc - exp) * 100) / 100,
      };
    });
  }, [selectedMonth, manualTransactions]);

  // Filtered transaction list
  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return manualTransactions.filter((t) => {
      if (txMonthOnly && t.monthKey !== selectedMonth) return false;
      if (txFilterType !== 'all' && t.type !== txFilterType) return false;
      if (txFilterCategory !== 'all' && t.category !== txFilterCategory) return false;
      if (txFilterMethod !== 'all' && t.paymentMethod !== txFilterMethod) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.notes} ${t.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    manualTransactions,
    txMonthOnly,
    selectedMonth,
    txFilterType,
    txFilterCategory,
    txFilterMethod,
    txSearch,
  ]);

  // Manual Recurring Bills & Subscriptions list
  const recurringItems = useMemo(
    () => manualTransactions.filter((t) => t.isRecurring || t.isSubscription),
    [manualTransactions]
  );

  const monthlyRecurringBurn = useMemo(
    () =>
      recurringItems
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + monthlyEquivalent(t.amount, t.recurrence), 0),
    [recurringItems]
  );

  const annualizedSubscriptions = useMemo(
    () =>
      recurringItems
        .filter((t) => t.type === 'expense' && t.isSubscription)
        .reduce((sum, t) => sum + monthlyEquivalent(t.amount, t.recurrence) * 12, 0),
    [recurringItems]
  );

  const allKnownCategories = useMemo(() => {
    const set = new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);
    manualTransactions.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [manualTransactions]);

  // --- Handlers ---

  const openQuickAddModal = (initialType: TransactionType = 'expense') => {
    playThemeTapSound();
    setEditingTxId(null);
    setTxType(initialType);
    setTxTitle('');
    setTxAmount('');
    setTxCategory(initialType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setTxDate(getDateKeyInTimezone(timezone));
    setTxTime(getTimeKeyInTimezone(timezone));
    setTxMethod('upi');
    setTxNotes('');
    setQuickModalOpen(true);
  };

  const startEditingTx = (tx: FinancialTransaction) => {
    if (tx.legacyExpense) {
      notify(
        'Quick expense entry',
        'Quick expenses from the Home widget can be deleted (with Undo) or re-added with full details here.',
        'info'
      );
      return;
    }
    playThemeTapSound();
    setEditingTxId(tx.id);
    setTxType(tx.type);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxDate(tx.dateKey);
    setTxTime(tx.timeKey || getTimeKeyInTimezone(timezone));
    setTxMethod(tx.paymentMethod);
    setTxNotes(tx.notes || '');
    setQuickModalOpen(true);
  };

  const closeQuickModal = () => {
    setQuickModalOpen(false);
    setEditingTxId(null);
  };

  const handleSaveMonthlyCap = async () => {
    const val = Number(monthlyCapInput);
    if (!Number.isFinite(val) || val < 0) return;
    await saveProfileChanges({ monthlyBudget: Math.round(val) });
    setEditingMonthlyCap(false);
    notify(
      'Monthly budget limit saved',
      `Automatic alerts active at 50%, 80%, and 100% of ${formatCurrencyAmount(currency, val)}.`,
      'success'
    );
  };

  const handleTransactionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(txAmount);
    if (!Number.isFinite(num) || num <= 0) return;

    const resolvedTitle =
      txTitle.trim() ||
      (txNotes.trim() ? txNotes.trim().slice(0, 60) : `${txCategory} (${txType === 'income' ? 'Income' : 'Expense'})`);

    setSavingTx(true);
    try {
      if (editingTxId) {
        await editTransaction(editingTxId, {
          type: txType,
          title: resolvedTitle,
          amount: num,
          category: txCategory,
          dateKey: txDate,
          timeKey: txTime,
          paymentMethod: txMethod,
          notes: txNotes,
        });
      } else {
        await addTransaction({
          type: txType,
          title: resolvedTitle,
          amount: num,
          category: txCategory,
          dateKey: txDate,
          timeKey: txTime,
          paymentMethod: txMethod,
          notes: txNotes,
        });
      }
      closeQuickModal();
    } finally {
      setSavingTx(false);
    }
  };

  const handleAddCategoryLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(catBudgetLimit);
    if (!Number.isFinite(amt) || amt <= 0) return;
    await addBudgetOrGoal({
      kind: 'category-limit',
      name: `${catBudgetCategory} Limit`,
      category: catBudgetCategory,
      monthKey: '',
      limitAmount: amt,
      savedAmount: 0,
      alertThresholds: [50, 80, 100],
    });
    setCatBudgetLimit('');
  };

  const handleAddSavingsGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    const saved = Number(goalInitial) || 0;
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) return;
    await addBudgetOrGoal({
      kind: 'savings-goal',
      name: goalName.trim(),
      category: 'Savings',
      monthKey: '',
      limitAmount: target,
      savedAmount: Math.max(0, saved),
      targetDate: goalTargetDate,
      alertThresholds: [50, 80, 100],
    });
    if (alsoLinkToGoals) {
      await addGoal({
        title: `Save ${formatCurrencyAmount(currency, target)} for ${goalName.trim()}`,
        lifeArea: 'Finances & Budget',
        category: 'financial',
        targetDate: goalTargetDate,
        notes: `Linked from MY MONEY Savings Goals.`,
      });
    }
    setGoalName('');
    setGoalTarget('');
    setGoalInitial('');
    setGoalTargetDate('');
    setAlsoLinkToGoals(false);
  };

  const handleAddRecurringItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!recTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    await addTransaction({
      type: 'expense',
      title: recTitle.trim(),
      amount: amt,
      category: recCategory,
      dateKey: todayKey,
      timeKey: getTimeKeyInTimezone(timezone),
      paymentMethod: 'upi',
      isRecurring: true,
      isSubscription: recIsSub,
      recurrence: recCadence,
      nextDueDate: recNextDue,
      notes: recIsSub ? 'Tracked subscription' : 'Recurring bill',
    });
    setRecTitle('');
    setRecAmount('');
  };

  const handleMarkBillPaid = async (item: FinancialTransaction) => {
    playThemeTapSound();
    setMarkingPaidId(item.id);
    try {
      await logRecurringChargeNow(item);
    } finally {
      setMarkingPaidId(null);
    }
  };

  const handleExportMonthlyCsv = () => {
    const header = [
      'Date',
      'Time',
      'Type',
      'Title',
      'Category',
      'Amount',
      'Currency',
      'Payment Method',
      'Notes',
    ];
    const rows = monthTransactions.map((t) => [
      t.dateKey,
      t.timeKey || '',
      t.type,
      t.title,
      t.category,
      t.amount.toFixed(2),
      currency,
      PAYMENT_LABELS[t.paymentMethod] || t.paymentMethod,
      t.notes || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-era-money-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify(
      `Exported ${selectedMonth} CSV report`,
      `${monthTransactions.length} manual transactions saved.`,
      'success'
    );
  };

  const TABS: Array<{ id: MoneyTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'transactions', label: 'Transactions', icon: <CreditCard className="w-3.5 h-3.5" /> },
    { id: 'budgets', label: 'Budgets & Savings', icon: <PiggyBank className="w-3.5 h-3.5" /> },
    { id: 'recurring', label: 'Recurring & Bills', icon: <Repeat className="w-3.5 h-3.5" /> },
    { id: 'reports', label: 'Monthly Report', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
    { id: 'auto-sync', label: 'Auto-Sync (Coming Soon)', icon: <Building2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Header: Title, Manual Mode Indicator, Month Selector, and Primary "+ Add Transaction" Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold era-display flex items-center gap-2">
              <Wallet className="w-6 h-6" style={{ color: 'var(--era-accent)' }} />
              MY MONEY — {theme.vocabulary.budgetLabel}
            </h1>
            <span
              className="text-[11px] font-bold px-2.5 py-0.5 rounded uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                color: 'var(--era-accent)',
              }}
            >
              Manual Finance Mode
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
            100% real manual tracking in {currency} ({currencySymbol}) with live 50% / 80% / 100%
            budget alerts, savings goals, and instant Undo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center border rounded-lg overflow-hidden"
            style={{
              backgroundColor: 'var(--era-surface)',
              borderColor: 'var(--era-border-strong)',
            }}
          >
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              className="p-2 hover:opacity-80"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              className="p-2 hover:opacity-80"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {selectedMonth !== currentMonthKey && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="px-2.5 py-2 text-xs font-semibold border rounded"
              style={{ borderColor: 'var(--era-border-strong)' }}
            >
              Today
            </button>
          )}

          <button
            type="button"
            onClick={() => openQuickAddModal('expense')}
            className={`era-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 shadow-sm ${buttonClass}`}
            style={{
              backgroundColor: 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <Plus className="w-4 h-4" /> Add Transaction
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const isComingSoonTab = tab.id === 'auto-sync';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="px-3 py-2 text-xs font-semibold border flex items-center gap-1.5 transition-colors"
              style={{
                backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface)',
                color: active
                  ? 'var(--era-accent-text)'
                  : isComingSoonTab
                  ? 'var(--era-text-muted)'
                  : 'var(--era-text-primary)',
                borderColor: active ? 'var(--era-accent)' : 'var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Automatic 50% / 80% / 100% Budget Alerts Strip */}
      {(activeTab === 'overview' || activeTab === 'budgets') && monthAlerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {monthAlerts.map((alert) => {
            const color =
              alert.tone === 'danger'
                ? 'var(--era-danger)'
                : alert.tone === 'warning'
                ? 'var(--era-warning)'
                : 'var(--era-accent)';
            return (
              <div
                key={alert.id}
                className="p-3 rounded-lg border flex items-start gap-2.5"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderColor: color,
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold truncate">{alert.label}</p>
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0"
                      style={{ backgroundColor: color, color: '#ffffff' }}
                    >
                      {alert.thresholdHit}% Alert
                    </span>
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
                    {formatCurrencyAmount(currency, alert.spent)} /{' '}
                    {formatCurrencyAmount(currency, alert.limit)} ({alert.percent}%)
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= TAB 1: OVERVIEW & ANALYTICS ================= */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 4 Top Overview KPI Cards strictly from real manual entries */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {/* Total Income */}
            <div
              className={`era-card p-4 space-y-1.5 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                  Total Income
                </span>
                <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--era-success)' }} />
              </div>
              <p className="text-2xl font-bold era-display" style={{ color: 'var(--era-success)' }}>
                {formatCurrencyAmount(currency, totalIncome)}
              </p>
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span>{monthTransactions.filter((t) => t.type === 'income').length} entries</span>
                <button
                  type="button"
                  onClick={() => openQuickAddModal('income')}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--era-success)' }}
                >
                  + Income
                </button>
              </div>
            </div>

            {/* Total Expenses */}
            <div
              className={`era-card p-4 space-y-1.5 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                  Total Expenses
                </span>
                <ArrowDownRight className="w-4 h-4" style={{ color: 'var(--era-danger)' }} />
              </div>
              <p className="text-2xl font-bold era-display" style={{ color: 'var(--era-danger)' }}>
                {formatCurrencyAmount(currency, totalExpenses)}
              </p>
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                <span>
                  {monthTransactions.filter((t) => t.type === 'expense').length} entries ·{' '}
                  {budgetUsedPct}% used
                </span>
                <button
                  type="button"
                  onClick={() => openQuickAddModal('expense')}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--era-danger)' }}
                >
                  + Expense
                </button>
              </div>
            </div>

            {/* Remaining Budget + Inline Monthly Limit Setter */}
            <div
              className={`era-card p-4 space-y-1.5 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                  Remaining Budget
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMonthlyCapInput(String(monthlyBudgetCap));
                    setEditingMonthlyCap((v) => !v);
                  }}
                  className="text-[11px] font-semibold flex items-center gap-0.5 hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  <Edit3 className="w-3 h-3" /> Set Limit
                </button>
              </div>
              {editingMonthlyCap ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={monthlyCapInput}
                    onChange={(e) => setMonthlyCapInput(e.target.value)}
                    className="w-full px-2 py-1 text-xs border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveMonthlyCap()}
                    className="p-1.5 rounded"
                    style={{ backgroundColor: 'var(--era-accent)', color: 'var(--era-accent-text)' }}
                    aria-label="Save monthly budget limit"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <p
                  className="text-2xl font-bold era-display"
                  style={{
                    color:
                      remainingBudget < 0
                        ? 'var(--era-danger)'
                        : budgetUsedPct >= 80
                        ? 'var(--era-warning)'
                        : 'var(--era-text-primary)',
                  }}
                >
                  {formatCurrencyAmount(currency, remainingBudget)}
                </p>
              )}
              <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--era-surface-alt)' }}>
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, budgetUsedPct))}%`,
                    backgroundColor:
                      budgetUsedPct >= 100
                        ? 'var(--era-danger)'
                        : budgetUsedPct >= 80
                        ? 'var(--era-warning)'
                        : budgetUsedPct >= 50
                        ? 'var(--era-accent)'
                        : 'var(--era-success)',
                  }}
                />
              </div>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Monthly limit: {formatCurrencyAmount(currency, monthlyBudgetCap)} (50/80/100%)
              </p>
            </div>

            {/* Net Savings */}
            <div
              className={`era-card p-4 space-y-1.5 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                  Net Savings
                </span>
                <PiggyBank className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              </div>
              <p
                className="text-2xl font-bold era-display"
                style={{
                  color: netSavings >= 0 ? 'var(--era-accent)' : 'var(--era-danger)',
                }}
              >
                {formatCurrencyAmount(currency, netSavings)}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                {totalIncome > 0 ? `${savingsRate}% savings rate` : 'Add income to see rate'} ·
                Goals: {formatCurrencyAmount(currency, totalSavedInGoals)}
              </p>
            </div>
          </div>

          {/* Interactive Recharts Graphs: Category Donut Chart + Monthly Spending Trend Line Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Category-Wise Spending Donut Chart */}
            <div
              className={`era-card p-5 space-y-4 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold era-display flex items-center gap-1.5">
                    <PieChartIcon className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Category-Wise Spending
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    Real manual expenses in {formatMonthLabel(selectedMonth)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setCategoryChartMode('donut')}
                    className="px-2.5 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor:
                        categoryChartMode === 'donut' ? 'var(--era-accent)' : 'transparent',
                      color:
                        categoryChartMode === 'donut'
                          ? 'var(--era-accent-text)'
                          : 'var(--era-text-secondary)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  >
                    Donut
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryChartMode('bar')}
                    className="px-2.5 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor:
                        categoryChartMode === 'bar' ? 'var(--era-accent)' : 'transparent',
                      color:
                        categoryChartMode === 'bar'
                          ? 'var(--era-accent-text)'
                          : 'var(--era-text-secondary)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  >
                    Bar
                  </button>
                </div>
              </div>

              {categoryBreakdown.length === 0 ? (
                <div className="h-60 flex flex-col items-center justify-center text-center gap-2">
                  <p className="text-xs font-semibold">
                    No expenses logged in {formatMonthLabel(selectedMonth)} yet
                  </p>
                  <button
                    type="button"
                    onClick={() => openQuickAddModal('expense')}
                    className="era-btn px-3.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    + Add Transaction
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      {categoryChartMode === 'donut' ? (
                        <PieChart>
                          <Pie
                            data={categoryBreakdown}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={56}
                            outerRadius={90}
                            paddingAngle={2}
                          >
                            {categoryBreakdown.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: unknown) =>
                              formatCurrencyAmount(currency, Number(val) || 0)
                            }
                            contentStyle={{
                              backgroundColor: 'var(--era-surface)',
                              borderColor: 'var(--era-border-strong)',
                              borderRadius: '8px',
                              fontSize: '12px',
                            }}
                          />
                        </PieChart>
                      ) : (
                        <BarChart
                          data={categoryBreakdown.slice(0, 8)}
                          margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }}
                            interval={0}
                            angle={-15}
                            textAnchor="end"
                          />
                          <YAxis tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }} />
                          <Tooltip
                            formatter={(val: unknown) =>
                              formatCurrencyAmount(currency, Number(val) || 0)
                            }
                            contentStyle={{
                              backgroundColor: 'var(--era-surface)',
                              borderColor: 'var(--era-border-strong)',
                              borderRadius: '8px',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                            {categoryBreakdown.slice(0, 8).map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {categoryBreakdown.slice(0, 6).map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs"
                        style={{ backgroundColor: 'var(--era-surface-alt)' }}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="truncate">{cat.name}</span>
                        </span>
                        <span className="font-bold shrink-0">{cat.share}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Monthly Spending Trend Line Chart (default) */}
            <div
              className={`era-card p-5 space-y-4 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold era-display flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                    Monthly Spending Trend
                  </h2>
                  <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                    {trendScope === 'daily'
                      ? `Daily trend in ${formatMonthLabel(selectedMonth)}`
                      : '6-month income vs expense line'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setTrendScope('daily')}
                    className="px-2 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor:
                        trendScope === 'daily' ? 'var(--era-surface-alt)' : 'transparent',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  >
                    This Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendScope('6month')}
                    className="px-2 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor:
                        trendScope === '6month' ? 'var(--era-surface-alt)' : 'transparent',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  >
                    6-Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendChartMode((m) => (m === 'line' ? 'area' : 'line'))}
                    className="px-2 py-1 text-[11px] font-semibold border rounded"
                    style={{
                      backgroundColor: 'var(--era-accent)',
                      color: 'var(--era-accent-text)',
                      borderColor: 'var(--era-accent)',
                    }}
                  >
                    {trendChartMode === 'line' ? 'Line' : 'Area'}
                  </button>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {trendChartMode === 'line' ? (
                    <LineChart
                      data={trendScope === 'daily' ? dailyTrendData : sixMonthTrendData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }} />
                      <YAxis tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }} />
                      <Tooltip
                        formatter={(val: unknown) =>
                          formatCurrencyAmount(currency, Number(val) || 0)
                        }
                        contentStyle={{
                          backgroundColor: 'var(--era-surface)',
                          borderColor: 'var(--era-border-strong)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke={incomeChartColor}
                        strokeWidth={2}
                        dot={trendScope === '6month'}
                      />
                      <Line
                        type="monotone"
                        dataKey="expense"
                        name="Expenses"
                        stroke={expenseChartColor}
                        strokeWidth={2.2}
                        dot={trendScope === '6month'}
                      />
                      {trendScope === 'daily' && (
                        <Line
                          type="monotone"
                          dataKey="cumulativeSpend"
                          name="Cumulative Spend"
                          stroke={cumulativeChartColor}
                          strokeDasharray="4 4"
                          strokeWidth={1.8}
                          dot={false}
                        />
                      )}
                    </LineChart>
                  ) : (
                    <AreaChart
                      data={trendScope === 'daily' ? dailyTrendData : sixMonthTrendData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="eraSpendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={expenseChartColor} stopOpacity={0.35} />
                          <stop offset="95%" stopColor={expenseChartColor} stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="eraIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={incomeChartColor} stopOpacity={0.35} />
                          <stop offset="95%" stopColor={incomeChartColor} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }} />
                      <YAxis tick={{ fontSize: 10, fill: 'var(--era-text-muted)' }} />
                      <Tooltip
                        formatter={(val: unknown) =>
                          formatCurrencyAmount(currency, Number(val) || 0)
                        }
                        contentStyle={{
                          backgroundColor: 'var(--era-surface)',
                          borderColor: 'var(--era-border-strong)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke={incomeChartColor}
                        fill="url(#eraIncomeGrad)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="expense"
                        name="Expenses"
                        stroke={expenseChartColor}
                        fill="url(#eraSpendGrad)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Quick Snapshots Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div
              className={`era-card p-5 space-y-3 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold era-display">Recent Manual Transactions</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('transactions')}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Open Full Ledger →
                </button>
              </div>
              {monthTransactions.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--era-text-muted)' }}>
                  No manual entries for {formatMonthLabel(selectedMonth)} yet. Tap &quot;+ Add
                  Transaction&quot; to log your first entry.
                </p>
              ) : (
                <div className="space-y-2">
                  {monthTransactions.slice(0, 5).map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded border text-xs"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderColor: 'var(--era-border)',
                      }}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{tx.title}</p>
                        <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                          {tx.category} · {tx.dateKey}
                          {tx.timeKey ? ` ${tx.timeKey}` : ''} · {PAYMENT_LABELS[tx.paymentMethod]}
                        </p>
                      </div>
                      <span
                        className="font-bold shrink-0"
                        style={{
                          color: tx.type === 'income' ? 'var(--era-success)' : 'var(--era-danger)',
                        }}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrencyAmount(currency, tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className={`era-card p-5 space-y-3 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold era-display">Savings Goals &amp; Recurring Bills</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('budgets')}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  Manage →
                </button>
              </div>
              {savingsGoals.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--era-text-muted)' }}>
                  No savings goals yet—create one in Budgets &amp; Savings and top it up with
                  &quot;+ Add Money&quot;.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {savingsGoals.slice(0, 3).map((g) => {
                    const pct =
                      g.limitAmount > 0
                        ? Math.min(100, Math.round((g.savedAmount / g.limitAmount) * 100))
                        : 0;
                    return (
                      <div key={g.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{g.name}</span>
                          <span style={{ color: 'var(--era-text-secondary)' }}>
                            {formatCurrencyAmount(currency, g.savedAmount)} /{' '}
                            {formatCurrencyAmount(currency, g.limitAmount)} ({pct}%)
                          </span>
                        </div>
                        <div
                          className="w-full h-2 rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--era-surface-alt)' }}
                        >
                          <div
                            className="h-full"
                            style={{ width: `${pct}%`, backgroundColor: 'var(--era-success)' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div
                className="pt-2.5 border-t flex items-center justify-between text-xs"
                style={{ borderColor: 'var(--era-border)' }}
              >
                <span style={{ color: 'var(--era-text-secondary)' }}>
                  Recurring bills &amp; subs ({recurringItems.length} tracked)
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('recurring')}
                  className="font-bold hover:underline"
                  style={{ color: 'var(--era-accent)' }}
                >
                  {formatCurrencyAmount(currency, monthlyRecurringBurn)}/mo
                </button>
              </div>
            </div>
          </div>

          {/* Bank Statement Upload & Monthly Savings Review Card */}
          <BankStatementReviewCard
            selectedMonth={selectedMonth}
            currency={currency}
            existingTransactions={manualTransactions}
            cardClass={cardClass}
            buttonClass={buttonClass}
          />
        </div>
      )}

      {/* ================= TAB 2: MANUAL TRANSACTIONS LEDGER ================= */}
      {activeTab === 'transactions' && (
        <div
          className={`era-card p-5 space-y-4 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold era-display">Manual Transaction History</h2>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Edit or delete any entry anytime with instant Undo toast recovery.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openQuickAddModal('expense')}
              className="era-btn px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Plus className="w-3.5 h-3.5" /> Add Transaction
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--era-text-muted)' }}
              />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Search title, category, note..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              />
            </div>

            <select
              value={txFilterType}
              onChange={(e) => setTxFilterType(e.target.value as 'all' | 'income' | 'expense')}
              className="px-2.5 py-1.5 text-xs border rounded"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              <option value="all">All Types</option>
              <option value="income">Income Only</option>
              <option value="expense">Expenses Only</option>
            </select>

            <select
              value={txFilterCategory}
              onChange={(e) => setTxFilterCategory(e.target.value)}
              className="px-2.5 py-1.5 text-xs border rounded"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              <option value="all">All Categories</option>
              {allKnownCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={txFilterMethod}
              onChange={(e) => setTxFilterMethod(e.target.value as 'all' | PaymentMethod)}
              className="px-2.5 py-1.5 text-xs border rounded"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              <option value="all">All Methods</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>

            <label className="text-xs flex items-center gap-1.5 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={txMonthOnly}
                onChange={(e) => setTxMonthOnly(e.target.checked)}
              />
              {selectedMonth} only
            </label>
          </div>

          {loading && filteredTransactions.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--era-text-muted)' }}>
              Loading transactions...
            </p>
          ) : filteredTransactions.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                No matching transactions found.
              </p>
              <button
                type="button"
                onClick={() => openQuickAddModal('expense')}
                className="px-3 py-1.5 text-xs font-semibold rounded border"
                style={{ borderColor: 'var(--era-border-strong)' }}
              >
                + Record First Transaction
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded border text-xs"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">{tx.title}</span>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                        style={{ backgroundColor: 'var(--era-surface)' }}
                      >
                        {tx.category}
                      </span>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                        style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
                      >
                        {PAYMENT_LABELS[tx.paymentMethod]}
                      </span>
                      {tx.isSubscription && (
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: 'var(--era-warning)', color: '#ffffff' }}
                        >
                          Recurring · {tx.recurrence}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] mt-0.5 flex flex-wrap items-center gap-1" style={{ color: 'var(--era-text-muted)' }}>
                      <Clock className="w-3 h-3" />
                      {tx.dateKey}
                      {tx.timeKey ? ` · ${tx.timeKey}` : ''}
                      {tx.notes ? ` · ${tx.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="text-sm font-bold"
                      style={{
                        color: tx.type === 'income' ? 'var(--era-success)' : 'var(--era-danger)',
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrencyAmount(currency, tx.amount)}
                    </span>
                    {!tx.legacyExpense && (
                      <button
                        type="button"
                        onClick={() => startEditingTx(tx)}
                        className="p-1.5 rounded border hover:opacity-80"
                        style={{ borderColor: 'var(--era-border-strong)' }}
                        aria-label="Edit transaction"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void removeTransaction(tx)}
                      className="p-1.5 rounded border hover:opacity-80"
                      style={{ borderColor: 'var(--era-border-strong)', color: 'var(--era-danger)' }}
                      aria-label="Delete transaction"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: BUDGETS & SAVINGS GOALS ================= */}
      {activeTab === 'budgets' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Monthly & Category Spending Limits */}
          <div
            className={`era-card p-5 space-y-4 ${cardClass}`}
            style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
          >
            <div>
              <h2 className="text-sm font-bold era-display flex items-center gap-1.5">
                <Target className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
                Monthly &amp; Category Spending Limits
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Automatic alerts and visual warnings trigger at 50%, 80%, and 100% spent.
              </p>
            </div>

            {/* Overall Monthly Budget Setter */}
            <div
              className="p-3.5 rounded-lg border space-y-2.5"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">Monthly Budget Limit</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold">
                    {formatCurrencyAmount(currency, totalExpenses)} /{' '}
                    {formatCurrencyAmount(currency, monthlyBudgetCap)} ({budgetUsedPct}%)
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={monthlyCapInput}
                  onChange={(e) => setMonthlyCapInput(e.target.value)}
                  placeholder={`Monthly cap (${currencySymbol})`}
                  className="flex-1 px-2.5 py-1.5 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => void handleSaveMonthlyCap()}
                  className="px-3 py-1.5 text-xs font-semibold rounded"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                  }}
                >
                  Save Limit
                </button>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--era-surface)' }}>
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${Math.min(100, budgetUsedPct)}%`,
                    backgroundColor:
                      budgetUsedPct >= 100
                        ? 'var(--era-danger)'
                        : budgetUsedPct >= 80
                        ? 'var(--era-warning)'
                        : budgetUsedPct >= 50
                        ? 'var(--era-accent)'
                        : 'var(--era-success)',
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
                <span>0%</span>
                <span>50% Info</span>
                <span>80% Warning</span>
                <span>100% Limit</span>
              </div>
            </div>

            {/* Add Category Limit Form */}
            <form onSubmit={(e) => void handleAddCategoryLimit(e)} className="flex flex-wrap gap-2">
              <select
                value={catBudgetCategory}
                onChange={(e) => setCatBudgetCategory(e.target.value)}
                className="flex-1 min-w-[140px] px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="1"
                value={catBudgetLimit}
                onChange={(e) => setCatBudgetLimit(e.target.value)}
                placeholder={`Category Limit (${currencySymbol})`}
                required
                className="w-40 px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              />
              <button
                type="submit"
                className="era-btn px-3 py-2 text-xs font-semibold flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>

            {categoryLimits.length === 0 ? (
              <p className="text-xs text-center py-4" style={{ color: 'var(--era-text-muted)' }}>
                Add category limits (Food, Travel, Shopping, Bills...) for 50/80/100% tracking.
              </p>
            ) : (
              <div className="space-y-2.5">
                {categoryLimits.map((b) => {
                  const spent = monthTransactions
                    .filter(
                      (t) =>
                        t.type === 'expense' &&
                        t.category.toLowerCase() === (b.category || b.name).toLowerCase()
                    )
                    .reduce((s, t) => s + t.amount, 0);
                  const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
                  const barColor =
                    pct >= 100
                      ? 'var(--era-danger)'
                      : pct >= 80
                      ? 'var(--era-warning)'
                      : pct >= 50
                      ? 'var(--era-accent)'
                      : 'var(--era-success)';
                  return (
                    <div
                      key={b.id}
                      className="p-3 rounded-lg border space-y-1.5"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderColor: 'var(--era-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold">{b.category || b.name}</span>
                        <div className="flex items-center gap-2">
                          <span style={{ color: barColor }} className="font-bold">
                            {formatCurrencyAmount(currency, spent)} /{' '}
                            {formatCurrencyAmount(currency, b.limitAmount)} ({pct}%)
                          </span>
                          <button
                            type="button"
                            onClick={() => void removeBudgetOrGoal(b.id)}
                            className="p-1 hover:opacity-75"
                            style={{ color: 'var(--era-danger)' }}
                            aria-label="Delete limit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div
                        className="w-full h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--era-surface)' }}
                      >
                        <div
                          className="h-full transition-all"
                          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Manual Savings Goals */}
          <div
            className={`era-card p-5 space-y-4 ${cardClass}`}
            style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
          >
            <div>
              <h2 className="text-sm font-bold era-display flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--era-success)' }} />
                Savings Goals
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Track Target Amount, Saved So Far, and Target Date—top up anytime with + Add Money.
              </p>
            </div>

            <form onSubmit={(e) => void handleAddSavingsGoal(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Goal name (e.g. New Laptop, Trip)"
                  maxLength={100}
                  required
                  className="px-3 py-2 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
                <input
                  type="number"
                  min="1"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder={`Target Amount (${currencySymbol})`}
                  required
                  className="px-3 py-2 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
                <input
                  type="number"
                  min="0"
                  value={goalInitial}
                  onChange={(e) => setGoalInitial(e.target.value)}
                  placeholder={`Saved So Far (${currencySymbol})`}
                  className="px-3 py-2 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
                <input
                  type="date"
                  value={goalTargetDate}
                  onChange={(e) => setGoalTargetDate(e.target.value)}
                  className="px-2.5 py-2 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--era-text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={alsoLinkToGoals}
                    onChange={(e) => setAlsoLinkToGoals(e.target.checked)}
                  />
                  Also add to MY DREAMS (Goals board)
                </label>
                <button
                  type="submit"
                  className="era-btn px-3.5 py-2 text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: 'var(--era-success)',
                    color: '#ffffff',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  + Create Savings Goal
                </button>
              </div>
            </form>

            {savingsGoals.length === 0 ? (
              <p className="text-xs text-center py-6" style={{ color: 'var(--era-text-muted)' }}>
                No savings goals yet. Create one above to track your progress!
              </p>
            ) : (
              <div className="space-y-3">
                {savingsGoals.map((g) => {
                  const pct =
                    g.limitAmount > 0
                      ? Math.min(100, Math.round((g.savedAmount / g.limitAmount) * 100))
                      : 0;
                  const addVal = contributionInputs[g.id] || '';
                  return (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-lg border space-y-2"
                      style={{
                        backgroundColor: 'var(--era-surface-alt)',
                        borderColor: 'var(--era-border)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold">{g.name}</p>
                          <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                            Saved {formatCurrencyAmount(currency, g.savedAmount)} of{' '}
                            {formatCurrencyAmount(currency, g.limitAmount)} ({pct}%)
                            {g.targetDate ? ` · Target ${g.targetDate}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeBudgetOrGoal(g.id)}
                          className="p-1 hover:opacity-75"
                          style={{ color: 'var(--era-danger)' }}
                          aria-label="Delete savings goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div
                        className="w-full h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--era-surface)' }}
                      >
                        <div
                          className="h-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: 'var(--era-success)' }}
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min="1"
                          value={addVal}
                          onChange={(e) =>
                            setContributionInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                          }
                          placeholder={`Amount to add (${currencySymbol})`}
                          className="flex-1 px-2.5 py-1.5 text-xs border rounded"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            borderColor: 'var(--era-border-strong)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const delta = Number(addVal);
                            if (Number.isFinite(delta) && delta > 0) {
                              void contributeToSavingsGoal(g.id, delta);
                              setContributionInputs((prev) => ({ ...prev, [g.id]: '' }));
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap"
                          style={{
                            backgroundColor: 'var(--era-accent)',
                            color: 'var(--era-accent-text)',
                          }}
                        >
                          + Add Money
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {linkedFinancialGoals.length > 0 && (
              <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--era-border)' }}>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
                  Linked Financial Dreams (users/goals)
                </p>
                {linkedFinancialGoals.slice(0, 3).map((fg) => (
                  <div
                    key={fg.id}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded"
                    style={{ backgroundColor: 'var(--era-surface-alt)' }}
                  >
                    <span className="font-medium truncate">{fg.title}</span>
                    <span className="font-bold shrink-0" style={{ color: 'var(--era-accent)' }}>
                      {fg.progress}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: RECURRING BILLS & SUBSCRIPTIONS ================= */}
      {activeTab === 'recurring' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div
              className={`era-card p-4 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <p className="text-[11px] font-bold uppercase" style={{ color: 'var(--era-text-muted)' }}>
                Tracked Bills &amp; Subs
              </p>
              <p className="text-2xl font-bold era-display mt-1">{recurringItems.length}</p>
            </div>
            <div
              className={`era-card p-4 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <p className="text-[11px] font-bold uppercase" style={{ color: 'var(--era-text-muted)' }}>
                Est. Monthly Fixed Cost
              </p>
              <p className="text-2xl font-bold era-display mt-1" style={{ color: 'var(--era-warning)' }}>
                {formatCurrencyAmount(currency, monthlyRecurringBurn)}
              </p>
            </div>
            <div
              className={`era-card p-4 ${cardClass}`}
              style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
            >
              <p className="text-[11px] font-bold uppercase" style={{ color: 'var(--era-text-muted)' }}>
                Annualized Subscriptions
              </p>
              <p className="text-2xl font-bold era-display mt-1" style={{ color: 'var(--era-accent)' }}>
                {formatCurrencyAmount(currency, annualizedSubscriptions)}/yr
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleAddRecurringItem(e)}
            className={`era-card p-5 space-y-3 ${cardClass}`}
            style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
          >
            <h2 className="text-sm font-bold era-display">Add Manual Recurring Bill or Subscription</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="e.g. Netflix, Wi-Fi, Hostel Fee"
                maxLength={120}
                required
                className="px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              />
              <input
                type="number"
                min="1"
                step="0.01"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder={`Amount (${currencySymbol})`}
                required
                className="px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              />
              <select
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                className="px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={recCadence}
                onChange={(e) => setRecCadence(e.target.value as TransactionRecurrence)}
                className="px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
              <input
                type="date"
                value={recNextDue}
                onChange={(e) => setRecNextDue(e.target.value)}
                className="px-3 py-2 text-xs border rounded"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  borderColor: 'var(--era-border-strong)',
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recIsSub}
                  onChange={(e) => setRecIsSub(e.target.checked)}
                />
                Mark as Subscription (Netflix, Spotify, Cloud, etc.)
              </label>
              <button
                type="submit"
                className="era-btn px-4 py-2 text-xs font-semibold flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Recurring Item
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recurringItems.length === 0 ? (
              <div
                className={`md:col-span-2 era-card p-8 text-center text-xs ${cardClass}`}
                style={{
                  backgroundColor: 'var(--era-surface)',
                  borderRadius: 'var(--era-radius-card)',
                  color: 'var(--era-text-muted)',
                }}
              >
                No recurring bills or subscriptions yet. Add items like Netflix, Wi-Fi, or Hostel
                Fee above, then tap &quot;Mark as Paid&quot; each cycle!
              </div>
            ) : (
              recurringItems.map((item) => (
                <div
                  key={item.id}
                  className={`era-card p-4 flex items-center justify-between gap-3 ${cardClass}`}
                  style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <span
                        className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--era-surface-alt)' }}
                      >
                        {item.recurrence}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--era-text-secondary)' }}>
                      {item.category} · {formatCurrencyAmount(currency, item.amount)} (
                      {formatCurrencyAmount(
                        currency,
                        monthlyEquivalent(item.amount, item.recurrence)
                      )}
                      /mo)
                    </p>
                    {item.nextDueDate && (
                      <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                        Due: {item.nextDueDate}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={markingPaidId === item.id}
                      onClick={() => void handleMarkBillPaid(item)}
                      className="px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1 disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--era-success)',
                        color: '#ffffff',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {markingPaidId === item.id ? 'Logging...' : 'Mark as Paid'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeTransaction(item)}
                      className="p-1.5 rounded border"
                      style={{ borderColor: 'var(--era-border-strong)', color: 'var(--era-danger)' }}
                      aria-label="Delete recurring item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 5: MONTHLY REPORT & CSV EXPORT ================= */}
      {activeTab === 'reports' && (
        <div
          className={`era-card p-5 space-y-5 ${cardClass}`}
          style={{ backgroundColor: 'var(--era-surface)', borderRadius: 'var(--era-radius-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold era-display">
                Monthly Financial Report — {formatMonthLabel(selectedMonth)}
              </h2>
              <p className="text-xs" style={{ color: 'var(--era-text-secondary)' }}>
                Generated strictly from your manual income and expense entries.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportMonthlyCsv}
              className="era-btn px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <Download className="w-3.5 h-3.5" /> Export Monthly CSV
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg" style={{ backgroundColor: 'var(--era-surface-alt)' }}>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>Total Income</p>
              <p className="text-lg font-bold" style={{ color: 'var(--era-success)' }}>
                {formatCurrencyAmount(currency, totalIncome)}
              </p>
            </div>
            <div className="p-3.5 rounded-lg" style={{ backgroundColor: 'var(--era-surface-alt)' }}>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>Total Expenses</p>
              <p className="text-lg font-bold" style={{ color: 'var(--era-danger)' }}>
                {formatCurrencyAmount(currency, totalExpenses)}
              </p>
            </div>
            <div className="p-3.5 rounded-lg" style={{ backgroundColor: 'var(--era-surface-alt)' }}>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>Net Savings</p>
              <p className="text-lg font-bold">
                {formatCurrencyAmount(currency, netSavings)} ({savingsRate}%)
              </p>
            </div>
            <div className="p-3.5 rounded-lg" style={{ backgroundColor: 'var(--era-surface-alt)' }}>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>Budget Used</p>
              <p className="text-lg font-bold">{budgetUsedPct}%</p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--era-text-muted)' }}>
              Category Breakdown
            </h3>
            {categoryBreakdown.length === 0 ? (
              <p className="text-xs py-4" style={{ color: 'var(--era-text-muted)' }}>
                No expenses recorded in {formatMonthLabel(selectedMonth)}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--era-border-strong)' }}>
                      <th className="text-left py-2">Category</th>
                      <th className="text-right py-2">Spent</th>
                      <th className="text-right py-2">Share</th>
                      <th className="text-right py-2">Category Limit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryBreakdown.map((row) => {
                      const matchedBudget = categoryLimits.find(
                        (b) => (b.category || b.name).toLowerCase() === row.name.toLowerCase()
                      );
                      return (
                        <tr
                          key={row.name}
                          className="border-b"
                          style={{ borderColor: 'var(--era-border)' }}
                        >
                          <td className="py-2 font-semibold flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: row.color }}
                            />
                            {row.name}
                          </td>
                          <td className="py-2 text-right font-bold">
                            {formatCurrencyAmount(currency, row.value)}
                          </td>
                          <td className="py-2 text-right">{row.share}%</td>
                          <td className="py-2 text-right" style={{ color: 'var(--era-text-secondary)' }}>
                            {matchedBudget
                              ? `${formatCurrencyAmount(currency, matchedBudget.limitAmount)} (${Math.round(
                                  (row.value / matchedBudget.limitAmount) * 100
                                )}%)`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bank Statement Review also accessible inside Monthly Report tab */}
      {activeTab === 'reports' && (
        <BankStatementReviewCard
          selectedMonth={selectedMonth}
          currency={currency}
          existingTransactions={manualTransactions}
          cardClass={cardClass}
          buttonClass={buttonClass}
        />
      )}

      {/* ================= TAB 6: AUTO-SYNC (COMING SOON) ================= */}
      {activeTab === 'auto-sync' && (
        <BankConnectionsPanel
          onGoToManual={() => setActiveTab('overview')}
          cardClass={cardClass}
          buttonClass={buttonClass}
        />
      )}

      {/* ================= QUICK MANUAL ENTRY MODAL ("+ Add Transaction") ================= */}
      <AnimatePresence>
        {quickModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeQuickModal}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              onSubmit={(e) => void handleTransactionSubmit(e)}
              className="relative z-10 w-full max-w-md p-5 rounded-xl border space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--era-surface)',
                borderColor: 'var(--era-border-strong)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold era-display">
                  {editingTxId ? 'Edit Transaction' : 'Quick Manual Entry'}
                </h2>
                <button
                  type="button"
                  onClick={closeQuickModal}
                  className="p-1.5 rounded hover:opacity-80"
                  aria-label="Close quick transaction modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Income / Expense Toggle */}
              <div
                className="grid grid-cols-2 gap-1.5 p-1 rounded-lg"
                style={{ backgroundColor: 'var(--era-surface-alt)' }}
              >
                {(['expense', 'income'] as const).map((t) => {
                  const active = txType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTxType(t);
                        setTxCategory(
                          t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
                        );
                      }}
                      className="py-2 text-xs font-bold uppercase rounded-md transition-colors"
                      style={{
                        backgroundColor: active
                          ? t === 'income'
                            ? 'var(--era-success)'
                            : 'var(--era-danger)'
                          : 'transparent',
                        color: active ? '#ffffff' : 'var(--era-text-secondary)',
                      }}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>

              {/* Amount & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                    Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-bold border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                    Title / Label
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={txTitle}
                    onChange={(e) => setTxTitle(e.target.value)}
                    placeholder={txType === 'income' ? 'e.g. Stipend, Freelance' : 'e.g. Lunch, Auto, Books'}
                    className="w-full px-3 py-2 text-xs border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  />
                </div>
              </div>

              {/* Category Chips */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => {
                    const active = txCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTxCategory(cat)}
                        className="px-2.5 py-1.5 text-xs font-semibold border rounded"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          borderColor: active ? 'var(--era-accent)' : 'var(--era-border)',
                        }}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method: Cash / UPI / Card */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {QUICK_PAYMENT_METHODS.map((pm) => {
                    const active = txMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setTxMethod(pm.id)}
                        className="py-2 text-xs font-semibold border rounded"
                        style={{
                          backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                          color: active ? 'var(--era-accent-text)' : 'var(--era-text-primary)',
                          borderColor: active ? 'var(--era-accent)' : 'var(--era-border-strong)',
                        }}
                      >
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date & Time (user timezone default) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                    Time ({timezone})
                  </label>
                  <input
                    type="time"
                    value={txTime}
                    onChange={(e) => setTxTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs border rounded"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      borderColor: 'var(--era-border-strong)',
                    }}
                  />
                </div>
              </div>

              {/* Optional Note */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold block" style={{ color: 'var(--era-text-secondary)' }}>
                  Optional Note
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="Add an optional note..."
                  className="w-full px-3 py-2 text-xs border rounded"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderColor: 'var(--era-border-strong)',
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeQuickModal}
                  className="px-3.5 py-2 text-xs font-semibold border rounded"
                  style={{ borderColor: 'var(--era-border-strong)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTx}
                  className="era-btn px-4 py-2 text-xs font-bold disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--era-accent)',
                    color: 'var(--era-accent-text)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  {savingTx
                    ? 'Saving...'
                    : editingTxId
                    ? 'Save Changes'
                    : `Save ${txType === 'income' ? 'Income' : 'Expense'}`}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

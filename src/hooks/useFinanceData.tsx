import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { useTheme } from './useTheme';
import { useDailyData } from './useDailyData';
import * as financeService from '../services/financeService';
import * as aaClient from '../services/aaClient';
import { getDateKeyInTimezone, getTimeKeyInTimezone } from '../utils/lifeMath';
import type {
  AaProviderConfig,
  BankConnection,
  BudgetAlertItem,
  FinancialBudget,
  FinancialBudgetKind,
  FinancialTransaction,
  PaymentMethod,
  SyncHistoryEntry,
  TransactionRecurrence,
  TransactionType,
} from '../types';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Study',
  'Subscriptions',
  'Shopping',
  'Bills',
  'Other',
];

export const INCOME_CATEGORIES = [
  'Salary',
  'Allowance',
  'Freelance',
  'Investments',
  'Refund',
  'Gift',
  'Other',
];

export function computeBudgetAlerts(params: {
  monthKey: string;
  monthlyBudgetCap: number;
  categoryBudgets: FinancialBudget[];
  transactions: FinancialTransaction[];
}): BudgetAlertItem[] {
  const alerts: BudgetAlertItem[] = [];
  const monthExpenses = params.transactions.filter(
    (t) => t.type === 'expense' && t.monthKey === params.monthKey
  );
  const totalSpent = monthExpenses.reduce((sum, t) => sum + t.amount, 0);

  if (params.monthlyBudgetCap > 0) {
    const pct = Math.round((totalSpent / params.monthlyBudgetCap) * 100);
    if (pct >= 100) {
      alerts.push({
        id: `overall_${params.monthKey}`,
        label: 'Monthly Budget Limit Reached',
        category: 'Overall Budget',
        spent: totalSpent,
        limit: params.monthlyBudgetCap,
        percent: pct,
        thresholdHit: 100,
        tone: 'danger',
        scope: 'overall',
      });
    } else if (pct >= 80) {
      alerts.push({
        id: `overall_${params.monthKey}`,
        label: 'Monthly Budget at 80%+',
        category: 'Overall Budget',
        spent: totalSpent,
        limit: params.monthlyBudgetCap,
        percent: pct,
        thresholdHit: 80,
        tone: 'warning',
        scope: 'overall',
      });
    } else if (pct >= 50) {
      alerts.push({
        id: `overall_${params.monthKey}`,
        label: 'Monthly Budget Halfway Used',
        category: 'Overall Budget',
        spent: totalSpent,
        limit: params.monthlyBudgetCap,
        percent: pct,
        thresholdHit: 50,
        tone: 'info',
        scope: 'overall',
      });
    }
  }

  for (const b of params.categoryBudgets) {
    if (b.kind !== 'category-limit' || b.limitAmount <= 0) continue;
    if (b.monthKey && b.monthKey !== params.monthKey) continue;
    const catKey = (b.category || b.name).toLowerCase();
    const spent = monthExpenses
      .filter((t) => t.category.toLowerCase() === catKey)
      .reduce((sum, t) => sum + t.amount, 0);
    const pct = Math.round((spent / b.limitAmount) * 100);
    const thresholds = b.alertThresholds.length > 0 ? b.alertThresholds : [50, 80, 100];
    const hit100 = thresholds.includes(100) && pct >= 100;
    const hit80 = thresholds.includes(80) && pct >= 80;
    const hit50 = thresholds.includes(50) && pct >= 50;
    if (hit100) {
      alerts.push({
        id: `cat_${b.id}`,
        label: `${b.category || b.name} limit reached`,
        category: b.category || b.name,
        spent,
        limit: b.limitAmount,
        percent: pct,
        thresholdHit: 100,
        tone: 'danger',
        scope: 'category',
      });
    } else if (hit80) {
      alerts.push({
        id: `cat_${b.id}`,
        label: `${b.category || b.name} at ${pct}%`,
        category: b.category || b.name,
        spent,
        limit: b.limitAmount,
        percent: pct,
        thresholdHit: 80,
        tone: 'warning',
        scope: 'category',
      });
    } else if (hit50) {
      alerts.push({
        id: `cat_${b.id}`,
        label: `${b.category || b.name} crossed 50%`,
        category: b.category || b.name,
        spent,
        limit: b.limitAmount,
        percent: pct,
        thresholdHit: 50,
        tone: 'info',
        scope: 'category',
      });
    }
  }

  return alerts.sort((a, b) => b.percent - a.percent);
}

interface FinanceDataContextValue {
  loading: boolean;
  budgets: FinancialBudget[];
  transactions: FinancialTransaction[];
  /** Unified ledger combining Phase 5 transactions + legacy Phase 2 expenses without duplicates */
  unifiedTransactions: FinancialTransaction[];
  bankConnections: BankConnection[];
  aaConfig: AaProviderConfig | null;
  aaConfigLoading: boolean;
  currentMonthKey: string;
  currentMonthAlerts: BudgetAlertItem[];
  monthlySpentTotal: number;
  todaySpentTotal: number;
  refreshFinance: () => Promise<void>;
  refreshAaConfig: () => Promise<void>;
  addTransaction: (input: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    dateKey?: string;
    timeKey?: string;
    paymentMethod?: PaymentMethod;
    isRecurring?: boolean;
    isSubscription?: boolean;
    recurrence?: TransactionRecurrence;
    nextDueDate?: string;
    notes?: string;
  }) => Promise<FinancialTransaction | null>;
  editTransaction: (
    txId: string,
    updates: Partial<{
      type: TransactionType;
      title: string;
      amount: number;
      category: string;
      dateKey: string;
      timeKey: string;
      paymentMethod: PaymentMethod;
      isRecurring: boolean;
      isSubscription: boolean;
      recurrence: TransactionRecurrence;
      nextDueDate: string;
      notes: string;
    }>
  ) => Promise<void>;
  removeTransaction: (tx: FinancialTransaction) => Promise<void>;
  logRecurringChargeNow: (template: FinancialTransaction) => Promise<void>;
  addBudgetOrGoal: (input: {
    kind: FinancialBudgetKind;
    name: string;
    category?: string;
    monthKey?: string;
    limitAmount: number;
    savedAmount?: number;
    targetDate?: string;
    alertThresholds?: number[];
  }) => Promise<void>;
  editBudgetOrGoal: (
    budgetId: string,
    updates: Partial<{
      name: string;
      category: string;
      monthKey: string;
      limitAmount: number;
      savedAmount: number;
      targetDate: string;
      alertThresholds: number[];
    }>
  ) => Promise<void>;
  contributeToSavingsGoal: (goalId: string, delta: number) => Promise<void>;
  removeBudgetOrGoal: (budgetId: string) => Promise<void>;
  initiateBankConsent: (input: {
    aaHandle: string;
    dataFrom: string;
    dataTo: string;
  }) => Promise<{ redirectUrl: string; connection: BankConnection } | null>;
  refreshBankConsentStatus: (connection: BankConnection) => Promise<void>;
  syncBankConnection: (connection: BankConnection) => Promise<void>;
  revokeAndPauseConnection: (connection: BankConnection) => Promise<void>;
  disconnectBankConnection: (connection: BankConnection) => Promise<void>;
}

const FinanceDataContext = createContext<FinanceDataContextValue | null>(null);

export const FinanceDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, emailVerificationPending } = useAuth();
  const { notify, triggerWow } = useTheme();
  const { expenses: legacyExpenses, removeExpense } = useDailyData();

  const [loading, setLoading] = useState(false);
  const [budgets, setBudgets] = useState<FinancialBudget[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [bankConnections, setBankConnections] = useState<BankConnection[]>([]);
  const [aaConfig, setAaConfig] = useState<AaProviderConfig | null>(null);
  const [aaConfigLoading, setAaConfigLoading] = useState(false);

  const hydratedUidRef = useRef<string | null>(null);
  const aaLoadedUidRef = useRef<string | null>(null);
  const uid = user?.uid ?? null;
  const hasProfile = Boolean(profile?.uid);

  const timezone = profile?.timezone || 'UTC';
  const todayKey = useMemo(() => getDateKeyInTimezone(timezone), [timezone]);
  const currentMonthKey = todayKey.slice(0, 7);

  const refreshAaConfig = useCallback(async () => {
    if (!uid || emailVerificationPending) {
      aaLoadedUidRef.current = null;
      setAaConfig(null);
      return;
    }
    const isInitial = aaLoadedUidRef.current !== uid;
    if (isInitial) setAaConfigLoading(true);
    try {
      const cfg = await aaClient.fetchAaProviderConfig();
      aaLoadedUidRef.current = uid;
      setAaConfig(cfg);
    } catch {
      aaLoadedUidRef.current = uid;
      setAaConfig({
        configured: false,
        mode: 'manual-only',
        providerId: 'sahamati-aa',
        providerName: 'India Account Aggregator (RBI FIU)',
        redirectUriConfigured: false,
        requiredEnvVars: [
          'AA_PROVIDER_ID',
          'AA_PROVIDER_NAME',
          'AA_PROVIDER_BASE_URL',
          'AA_CLIENT_ID',
          'AA_CLIENT_SECRET',
          'AA_REDIRECT_URI',
        ],
        missingEnvVars: ['AA_PROVIDER_BASE_URL', 'AA_CLIENT_ID', 'AA_CLIENT_SECRET'],
        supportedProviders: [],
        securityGuarantees: [
          'MY ERA never asks for, transmits, or stores bank passwords, UPI PINs, MPINs, CVVs, or OTPs.',
          'No fabricated or mock bank transactions are ever shown as connected bank data.',
        ],
      });
    } finally {
      setAaConfigLoading(false);
    }
  }, [uid, emailVerificationPending]);

  const refreshFinance = useCallback(async () => {
    if (!uid || !hasProfile || emailVerificationPending) {
      if (!uid) {
        hydratedUidRef.current = null;
        setBudgets([]);
        setTransactions([]);
        setBankConnections([]);
      }
      return;
    }
    const isInitial = hydratedUidRef.current !== uid;
    if (isInitial) setLoading(true);
    try {
      const data = await financeService.loadAllFinanceCollections(uid);
      hydratedUidRef.current = uid;
      setBudgets(data.budgets);
      setTransactions(data.transactions);
      setBankConnections(data.bankConnections);
    } catch (err) {
      notify(
        'Could not load finance workspace',
        err instanceof Error ? err.message : 'Please try refreshing.',
        'danger'
      );
    } finally {
      setLoading(false);
    }
  }, [uid, hasProfile, emailVerificationPending, notify]);

  // Hydrate finance collections ONCE per logged-in uid (never re-fetch on XP/theme/profile updates)
  useEffect(() => {
    if (!uid || !hasProfile || emailVerificationPending) {
      if (!uid) {
        hydratedUidRef.current = null;
        aaLoadedUidRef.current = null;
        setBudgets([]);
        setTransactions([]);
        setBankConnections([]);
        setAaConfig(null);
      }
      return;
    }
    if (hydratedUidRef.current !== uid) {
      void refreshFinance();
    }
    if (aaLoadedUidRef.current !== uid) {
      void refreshAaConfig();
    }
  }, [uid, hasProfile, emailVerificationPending, refreshFinance, refreshAaConfig]);

  // Handle RBI Account Aggregator redirect callback parameters cleanly
  useEffect(() => {
    if (!user || !profile || bankConnections.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const cb = params.get('aa_callback');
    if (!cb) return;

    const consentId = params.get('aa_consent') || '';
    const statusParam = params.get('aa_status') || 'active';

    // Clean URL params immediately without reloading
    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    window.history.replaceState({}, document.title, cleanUrl);

    if (cb === 'invalid_state') {
      notify(
        'Bank consent verification expired',
        'Security state check did not match. Please initiate consent again.',
        'warning'
      );
      return;
    }

    if (cb === 'ok' && consentId) {
      const target = bankConnections.find((c) => c.consentId === consentId);
      if (target) {
        const mappedStatus =
          statusParam.toLowerCase() === 'revoked' || statusParam.toLowerCase() === 'rejected'
            ? 'revoked'
            : 'active';
        void financeService
          .updateBankConnection(user.uid, target.id, { consentStatus: mappedStatus })
          .then(() => {
            setBankConnections((prev) =>
              prev.map((c) => (c.id === target.id ? { ...c, consentStatus: mappedStatus } : c))
            );
            notify(
              'Account Aggregator callback received',
              `Consent status updated to ${mappedStatus}.`,
              mappedStatus === 'active' ? 'success' : 'warning'
            );
          });
      }
    }
  }, [user, profile, bankConnections, notify]);

  // Combine Phase 5 transactions with Phase 2 quick expenses seamlessly
  const unifiedTransactions = useMemo<FinancialTransaction[]>(() => {
    const convertedLegacy: FinancialTransaction[] = legacyExpenses.map((e) => ({
      id: e.id,
      uid: e.uid,
      type: 'expense',
      title: e.title,
      amount: e.amount,
      category: e.category || 'General',
      dateKey: e.dateKey,
      monthKey: (e.dateKey || todayKey).slice(0, 7),
      paymentMethod: 'other',
      source: 'manual',
      isRecurring: false,
      isSubscription: false,
      recurrence: 'none',
      nextDueDate: '',
      notes: 'Quick expense',
      externalRef: '',
      connectionId: '',
      legacyExpense: true,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    }));

    return [...transactions, ...convertedLegacy].sort((a, b) => {
      if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
      const tA = a.timeKey || '';
      const tB = b.timeKey || '';
      if (tA !== tB) return tB.localeCompare(tA);
      return (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);
    });
  }, [transactions, legacyExpenses, todayKey]);

  const currentMonthAlerts = useMemo(
    () =>
      computeBudgetAlerts({
        monthKey: currentMonthKey,
        monthlyBudgetCap: profile?.monthlyBudget ?? 0,
        categoryBudgets: budgets.filter((b) => b.kind === 'category-limit'),
        transactions: unifiedTransactions,
      }),
    [currentMonthKey, profile?.monthlyBudget, budgets, unifiedTransactions]
  );

  const monthlySpentTotal = useMemo(
    () =>
      unifiedTransactions
        .filter((t) => t.type === 'expense' && t.monthKey === currentMonthKey)
        .reduce((sum, t) => sum + t.amount, 0),
    [unifiedTransactions, currentMonthKey]
  );

  const todaySpentTotal = useMemo(
    () =>
      unifiedTransactions
        .filter((t) => t.type === 'expense' && t.dateKey === todayKey)
        .reduce((sum, t) => sum + t.amount, 0),
    [unifiedTransactions, todayKey]
  );

  const addTransaction = useCallback<FinanceDataContextValue['addTransaction']>(
    async (input) => {
      if (!user) return null;
      const dateKey = input.dateKey || todayKey;
      const monthKey = dateKey.slice(0, 7);

      // Compute pre-add alerts for threshold crossing detection
      const prevAlerts =
        input.type === 'expense'
          ? computeBudgetAlerts({
              monthKey,
              monthlyBudgetCap: profile?.monthlyBudget ?? 0,
              categoryBudgets: budgets.filter((b) => b.kind === 'category-limit'),
              transactions: unifiedTransactions,
            })
          : [];
      const prevMap = new Map(prevAlerts.map((a) => [a.id, a.thresholdHit]));

      const created = await financeService.createFinancialTransaction(user.uid, {
        ...input,
        dateKey,
        timeKey: input.timeKey ?? getTimeKeyInTimezone(timezone),
        source: 'manual',
      });
      setTransactions((prev) => [created, ...prev]);

      if (input.type === 'expense') {
        const nextAlerts = computeBudgetAlerts({
          monthKey,
          monthlyBudgetCap: profile?.monthlyBudget ?? 0,
          categoryBudgets: budgets.filter((b) => b.kind === 'category-limit'),
          transactions: [created, ...unifiedTransactions],
        });
        for (const alert of nextAlerts) {
          const prevHit = prevMap.get(alert.id) ?? 0;
          if (alert.thresholdHit > prevHit) {
            notify(
              `${alert.thresholdHit}% Spending Alert: ${alert.category}`,
              `${alert.percent}% of your budget limit used (${alert.spent.toFixed(0)} / ${alert.limit.toFixed(0)}).`,
              alert.tone
            );
          }
        }
        notify(`Expense added: ${created.title}`, undefined, 'success', {
          label: 'Undo',
          onUndo: async () => {
            await financeService.deleteFinancialTransaction(user.uid, created.id);
            setTransactions((prev) => prev.filter((t) => t.id !== created.id));
          },
        });
      } else {
        notify(`Income recorded: ${created.title}`, undefined, 'success', {
          label: 'Undo',
          onUndo: async () => {
            await financeService.deleteFinancialTransaction(user.uid, created.id);
            setTransactions((prev) => prev.filter((t) => t.id !== created.id));
          },
        });
      }

      return created;
    },
    [user, todayKey, timezone, profile?.monthlyBudget, budgets, unifiedTransactions, notify]
  );

  const editTransaction = useCallback<FinanceDataContextValue['editTransaction']>(
    async (txId, updates) => {
      if (!user) return;
      const previous = transactions.find((t) => t.id === txId);
      await financeService.updateFinancialTransaction(user.uid, txId, updates);
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                ...updates,
                monthKey: updates.dateKey ? updates.dateKey.slice(0, 7) : t.monthKey,
              }
            : t
        )
      );
      if (previous) {
        notify('Transaction updated', previous.title, 'success', {
          label: 'Undo',
          onUndo: async () => {
            await financeService.updateFinancialTransaction(user.uid, txId, {
              type: previous.type,
              title: previous.title,
              amount: previous.amount,
              category: previous.category,
              dateKey: previous.dateKey,
              timeKey: previous.timeKey || '',
              paymentMethod: previous.paymentMethod,
              isRecurring: previous.isRecurring,
              isSubscription: previous.isSubscription,
              recurrence: previous.recurrence,
              nextDueDate: previous.nextDueDate,
              notes: previous.notes,
            });
            setTransactions((prev) => prev.map((t) => (t.id === txId ? previous : t)));
          },
        });
      } else {
        notify('Transaction updated', undefined, 'success');
      }
    },
    [user, transactions, notify]
  );

  const removeTransaction = useCallback<FinanceDataContextValue['removeTransaction']>(
    async (tx) => {
      if (!user) return;
      if (tx.legacyExpense) {
        const legacy = legacyExpenses.find((e) => e.id === tx.id);
        if (legacy) {
          await removeExpense(legacy);
        }
        return;
      }
      await financeService.deleteFinancialTransaction(user.uid, tx.id);
      setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
      notify('Transaction deleted', tx.title, 'info', {
        label: 'Undo',
        onUndo: async () => {
          const restored = await financeService.createFinancialTransaction(user.uid, {
            type: tx.type,
            title: tx.title,
            amount: tx.amount,
            category: tx.category,
            dateKey: tx.dateKey,
            timeKey: tx.timeKey || '',
            paymentMethod: tx.paymentMethod,
            source: tx.source,
            isRecurring: tx.isRecurring,
            isSubscription: tx.isSubscription,
            recurrence: tx.recurrence,
            nextDueDate: tx.nextDueDate,
            notes: tx.notes,
            externalRef: tx.externalRef,
            connectionId: tx.connectionId,
          });
          setTransactions((prev) => [restored, ...prev]);
        },
      });
    },
    [user, legacyExpenses, removeExpense, notify]
  );

  const logRecurringChargeNow = useCallback<FinanceDataContextValue['logRecurringChargeNow']>(
    async (template) => {
      await addTransaction({
        type: 'expense',
        title: template.title,
        amount: template.amount,
        category: template.category,
        dateKey: todayKey,
        timeKey: getTimeKeyInTimezone(timezone),
        paymentMethod: template.paymentMethod === 'auto-debit' ? 'upi' : template.paymentMethod,
        isRecurring: false,
        isSubscription: false,
        recurrence: 'none',
        notes: template.isSubscription
          ? `Marked paid from subscription: ${template.title}`
          : `Marked paid from recurring bill: ${template.title}`,
      });
    },
    [addTransaction, todayKey, timezone]
  );

  const addBudgetOrGoal = useCallback<FinanceDataContextValue['addBudgetOrGoal']>(
    async (input) => {
      if (!user) return;
      const created = await financeService.createFinancialBudget(user.uid, input);
      setBudgets((prev) => [created, ...prev]);
      notify(
        input.kind === 'savings-goal' ? 'Savings goal created' : 'Spending limit saved',
        `${created.name} is now tracked with 50% / 80% / 100% alerts.`,
        'success'
      );
    },
    [user, notify]
  );

  const editBudgetOrGoal = useCallback<FinanceDataContextValue['editBudgetOrGoal']>(
    async (budgetId, updates) => {
      if (!user) return;
      await financeService.updateFinancialBudget(user.uid, budgetId, updates);
      setBudgets((prev) => prev.map((b) => (b.id === budgetId ? { ...b, ...updates } : b)));
      notify('Budget updated', undefined, 'success');
    },
    [user, notify]
  );

  const contributeToSavingsGoal = useCallback<FinanceDataContextValue['contributeToSavingsGoal']>(
    async (goalId, delta) => {
      if (!user || !Number.isFinite(delta) || delta === 0) return;
      const target = budgets.find((b) => b.id === goalId);
      if (!target) return;
      const nextSaved = Math.max(0, Math.round((target.savedAmount + delta) * 100) / 100);
      await financeService.updateFinancialBudget(user.uid, goalId, { savedAmount: nextSaved });
      setBudgets((prev) =>
        prev.map((b) => (b.id === goalId ? { ...b, savedAmount: nextSaved } : b))
      );
      if (target.limitAmount > 0 && target.savedAmount < target.limitAmount && nextSaved >= target.limitAmount) {
        triggerWow(`Savings Goal Reached: ${target.name}!`);
      } else {
        notify(`Updated ${target.name}`, undefined, 'success');
      }
    },
    [user, budgets, notify, triggerWow]
  );

  const removeBudgetOrGoal = useCallback<FinanceDataContextValue['removeBudgetOrGoal']>(
    async (budgetId) => {
      if (!user) return;
      await financeService.deleteFinancialBudget(user.uid, budgetId);
      setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
      notify('Budget item deleted', undefined, 'info');
    },
    [user, notify]
  );

  // --- India Account Aggregator Operations ---

  const initiateBankConsent = useCallback<FinanceDataContextValue['initiateBankConsent']>(
    async (input) => {
      if (!user) return null;
      const res = await aaClient.initiateAaConsent(input);
      const initialLog: SyncHistoryEntry = {
        id: `init_${Date.now()}`,
        syncedAtIso: new Date().toISOString(),
        status: 'no-change',
        importedCount: 0,
        message: 'Consent initiated with RBI Account Aggregator. Awaiting user approval.',
      };
      const conn = await financeService.createBankConnection(user.uid, {
        providerId: res.providerId,
        providerName: res.providerName,
        aaHandle: input.aaHandle,
        consentId: res.consentId,
        consentStatus: res.consentStatus,
        dataFrom: input.dataFrom,
        dataTo: input.dataTo,
        syncHistory: [initialLog],
      });
      setBankConnections((prev) => [conn, ...prev]);
      return { redirectUrl: res.redirectUrl, connection: conn };
    },
    [user]
  );

  const refreshBankConsentStatus = useCallback<FinanceDataContextValue['refreshBankConsentStatus']>(
    async (connection) => {
      if (!user || !connection.consentId) return;
      const res = await aaClient.fetchAaConsentStatus(connection.consentId);
      await financeService.updateBankConnection(user.uid, connection.id, {
        consentStatus: res.consentStatus,
        institutionName: res.institutionName ?? connection.institutionName,
        maskedAccountNumber: res.maskedAccountNumber ?? connection.maskedAccountNumber,
      });
      setBankConnections((prev) =>
        prev.map((c) =>
          c.id === connection.id
            ? {
                ...c,
                consentStatus: res.consentStatus,
                institutionName: res.institutionName ?? c.institutionName,
                maskedAccountNumber: res.maskedAccountNumber ?? c.maskedAccountNumber,
              }
            : c
        )
      );
      notify(
        `Consent status: ${res.consentStatus}`,
        undefined,
        res.consentStatus === 'active' ? 'success' : 'info'
      );
    },
    [user, notify]
  );

  const syncBankConnection = useCallback<FinanceDataContextValue['syncBankConnection']>(
    async (connection) => {
      if (!user || !connection.consentId) return;
      try {
        const res = await aaClient.syncAaTransactions({
          consentId: connection.consentId,
          connectionId: connection.id,
          dataFrom: connection.dataFrom || `${currentMonthKey}-01`,
          dataTo: connection.dataTo || todayKey,
        });

        const existingRefs = new Set(
          transactions.filter((t) => t.externalRef).map((t) => t.externalRef)
        );
        const createdList: FinancialTransaction[] = [];
        for (const item of res.transactions) {
          if (existingRefs.has(item.externalRef)) continue;
          const created = await financeService.createFinancialTransaction(user.uid, {
            type: item.type,
            title: item.title,
            amount: item.amount,
            category: item.category,
            dateKey: item.dateKey,
            paymentMethod: item.paymentMethod,
            source: 'aa-sync',
            notes: item.notes,
            externalRef: item.externalRef,
            connectionId: connection.id,
          });
          createdList.push(created);
          existingRefs.add(item.externalRef);
        }

        if (createdList.length > 0) {
          setTransactions((prev) => [...createdList, ...prev]);
        }

        const logEntry: SyncHistoryEntry = {
          id: `sync_${Date.now()}`,
          syncedAtIso: res.syncedAtIso,
          status: createdList.length > 0 ? 'success' : 'no-change',
          importedCount: createdList.length,
          message:
            createdList.length > 0
              ? `Imported ${createdList.length} normalized transactions.`
              : 'Up to date — no new transactions found.',
        };
        const nextHistory = [logEntry, ...(connection.syncHistory || [])].slice(0, 20);
        await financeService.updateBankConnection(user.uid, connection.id, {
          lastSyncedAtIso: res.syncedAtIso,
          institutionName: res.institutionName ?? connection.institutionName,
          maskedAccountNumber: res.maskedAccountNumber ?? connection.maskedAccountNumber,
          syncHistory: nextHistory,
        });
        setBankConnections((prev) =>
          prev.map((c) =>
            c.id === connection.id
              ? {
                  ...c,
                  lastSyncedAtIso: res.syncedAtIso,
                  institutionName: res.institutionName ?? c.institutionName,
                  maskedAccountNumber: res.maskedAccountNumber ?? c.maskedAccountNumber,
                  syncHistory: nextHistory,
                }
              : c
          )
        );
        notify('Account sync complete', logEntry.message, 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync failed.';
        const failEntry: SyncHistoryEntry = {
          id: `err_${Date.now()}`,
          syncedAtIso: new Date().toISOString(),
          status: 'error',
          importedCount: 0,
          message: message.slice(0, 240),
        };
        const nextHistory = [failEntry, ...(connection.syncHistory || [])].slice(0, 20);
        await financeService.updateBankConnection(user.uid, connection.id, {
          syncHistory: nextHistory,
        });
        setBankConnections((prev) =>
          prev.map((c) => (c.id === connection.id ? { ...c, syncHistory: nextHistory } : c))
        );
        notify('Sync unavailable', message, 'warning');
      }
    },
    [user, transactions, currentMonthKey, todayKey, notify]
  );

  const revokeAndPauseConnection = useCallback<FinanceDataContextValue['revokeAndPauseConnection']>(
    async (connection) => {
      if (!user) return;
      const res = await aaClient.revokeAaConsent(connection.consentId);
      const entry: SyncHistoryEntry = {
        id: `rev_${Date.now()}`,
        syncedAtIso: res.revokedAtIso,
        status: 'revoked',
        importedCount: 0,
        message: res.message,
      };
      const nextHistory = [entry, ...(connection.syncHistory || [])].slice(0, 20);
      await financeService.updateBankConnection(user.uid, connection.id, {
        consentStatus: 'revoked',
        syncHistory: nextHistory,
      });
      setBankConnections((prev) =>
        prev.map((c) =>
          c.id === connection.id
            ? { ...c, consentStatus: 'revoked', syncHistory: nextHistory }
            : c
        )
      );
      notify('Consent revoked', res.message, 'info');
    },
    [user, notify]
  );

  const disconnectBankConnection = useCallback<FinanceDataContextValue['disconnectBankConnection']>(
    async (connection) => {
      if (!user) return;
      if (connection.consentId && connection.consentStatus !== 'revoked') {
        try {
          await aaClient.revokeAaConsent(connection.consentId);
        } catch {
          // Proceed with local disconnection even if remote AA is unreachable
        }
      }
      await financeService.deleteBankConnection(user.uid, connection.id);
      setBankConnections((prev) => prev.filter((c) => c.id !== connection.id));
      notify(
        'Bank connection disconnected',
        'Consent metadata removed. Previously synced transactions remain in your ledger unless deleted.',
        'info'
      );
    },
    [user, notify]
  );

  const value = useMemo<FinanceDataContextValue>(
    () => ({
      loading,
      budgets,
      transactions,
      unifiedTransactions,
      bankConnections,
      aaConfig,
      aaConfigLoading,
      currentMonthKey,
      currentMonthAlerts,
      monthlySpentTotal,
      todaySpentTotal,
      refreshFinance,
      refreshAaConfig,
      addTransaction,
      editTransaction,
      removeTransaction,
      logRecurringChargeNow,
      addBudgetOrGoal,
      editBudgetOrGoal,
      contributeToSavingsGoal,
      removeBudgetOrGoal,
      initiateBankConsent,
      refreshBankConsentStatus,
      syncBankConnection,
      revokeAndPauseConnection,
      disconnectBankConnection,
    }),
    [
      loading,
      budgets,
      transactions,
      unifiedTransactions,
      bankConnections,
      aaConfig,
      aaConfigLoading,
      currentMonthKey,
      currentMonthAlerts,
      monthlySpentTotal,
      todaySpentTotal,
      refreshFinance,
      refreshAaConfig,
      addTransaction,
      editTransaction,
      removeTransaction,
      logRecurringChargeNow,
      addBudgetOrGoal,
      editBudgetOrGoal,
      contributeToSavingsGoal,
      removeBudgetOrGoal,
      initiateBankConsent,
      refreshBankConsentStatus,
      syncBankConnection,
      revokeAndPauseConnection,
      disconnectBankConnection,
    ]
  );

  return <FinanceDataContext.Provider value={value}>{children}</FinanceDataContext.Provider>;
};

export function useFinanceData(): FinanceDataContextValue {
  const ctx = useContext(FinanceDataContext);
  if (!ctx) {
    throw new Error('useFinanceData must be used inside FinanceDataProvider');
  }
  return ctx;
}

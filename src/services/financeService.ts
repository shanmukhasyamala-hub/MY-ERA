import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId } from './userService';
import type {
  BankConnection,
  BankConsentStatus,
  FinancialBudget,
  FinancialBudgetKind,
  FinancialTransaction,
  PaymentMethod,
  SyncHistoryEntry,
  TransactionRecurrence,
  TransactionSource,
  TransactionType,
} from '../types';

function clampStr(v: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = (v ?? '').trim();
  return s ? s.slice(0, maxLen) : fallback;
}

function clampMoney(v: number, min = 0, max = 1000000000): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, Math.round(v * 100) / 100));
}

function sanitizeDateKey(dateKey: string): string {
  const clean = clampStr(dateKey, 12);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return new Date().toISOString().slice(0, 10);
}

function sanitizeThresholds(list?: number[]): number[] {
  const src = Array.isArray(list) && list.length > 0 ? list : [50, 80, 100];
  const valid = Array.from(
    new Set(
      src
        .map((n) => Math.round(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 200)
    )
  ).sort((a, b) => a - b);
  return (valid.length > 0 ? valid : [50, 80, 100]).slice(0, 5);
}

function sanitizeSyncHistory(entries: SyncHistoryEntry[] | undefined): SyncHistoryEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.slice(0, 20).map((e, i) => ({
    id: clampStr(e.id, 64, `sync_${Date.now()}_${i}`),
    syncedAtIso: clampStr(e.syncedAtIso, 40, new Date().toISOString()),
    status:
      e.status === 'success' || e.status === 'no-change' || e.status === 'error' || e.status === 'revoked'
        ? e.status
        : 'success',
    importedCount: Math.max(0, Math.min(5000, Math.round(Number(e.importedCount) || 0))),
    message: clampStr(e.message, 240, 'Sync completed'),
  }));
}

async function listSub<T>(uid: string, sub: string, maxRows = 250): Promise<T[]> {
  const path = `users/${uid}/${sub}`;
  try {
    const q = query(collection(db, 'users', uid, sub), where('uid', '==', uid), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllFinanceCollections(uid: string): Promise<{
  budgets: FinancialBudget[];
  transactions: FinancialTransaction[];
  bankConnections: BankConnection[];
}> {
  const [budgets, transactions, bankConnections] = await Promise.all([
    listSub<FinancialBudget>(uid, 'budgets', 120),
    listSub<FinancialTransaction>(uid, 'transactions', 300),
    listSub<BankConnection>(uid, 'bankConnections', 30),
  ]);
  return { budgets, transactions, bankConnections };
}

// --- Financial Budgets & Savings Goals (users/{uid}/budgets) ---

export async function createFinancialBudget(
  uid: string,
  input: {
    kind: FinancialBudgetKind;
    name: string;
    category?: string;
    monthKey?: string;
    limitAmount: number;
    savedAmount?: number;
    targetDate?: string;
    alertThresholds?: number[];
  }
): Promise<FinancialBudget> {
  const id = generateSafeId('bgt');
  const path = `users/${uid}/budgets/${id}`;
  const payload = {
    id,
    uid,
    kind: input.kind,
    name: clampStr(input.name, 100, 'Budget'),
    category: clampStr(input.category, 48, ''),
    monthKey: clampStr(input.monthKey, 8, ''),
    limitAmount: clampMoney(input.limitAmount),
    savedAmount: clampMoney(input.savedAmount ?? 0),
    targetDate: clampStr(input.targetDate, 20, ''),
    alertThresholds: sanitizeThresholds(input.alertThresholds),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'budgets', id), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'budgets', id));
    return fresh.data() as FinancialBudget;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFinancialBudget(
  uid: string,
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
): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, 100, 'Budget');
  if (updates.category !== undefined) payload.category = clampStr(updates.category, 48, '');
  if (updates.monthKey !== undefined) payload.monthKey = clampStr(updates.monthKey, 8, '');
  if (updates.limitAmount !== undefined) payload.limitAmount = clampMoney(updates.limitAmount);
  if (updates.savedAmount !== undefined) payload.savedAmount = clampMoney(updates.savedAmount);
  if (updates.targetDate !== undefined) payload.targetDate = clampStr(updates.targetDate, 20, '');
  if (updates.alertThresholds !== undefined) {
    payload.alertThresholds = sanitizeThresholds(updates.alertThresholds);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'budgets', budgetId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFinancialBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Financial Transactions (users/{uid}/transactions) ---

export async function createFinancialTransaction(
  uid: string,
  input: {
    type: TransactionType;
    title: string;
    amount: number;
    category: string;
    dateKey: string;
    timeKey?: string;
    paymentMethod?: PaymentMethod;
    source?: TransactionSource;
    isRecurring?: boolean;
    isSubscription?: boolean;
    recurrence?: TransactionRecurrence;
    nextDueDate?: string;
    notes?: string;
    externalRef?: string;
    connectionId?: string;
  }
): Promise<FinancialTransaction> {
  const id = generateSafeId('txn');
  const path = `users/${uid}/transactions/${id}`;
  const cleanDate = sanitizeDateKey(input.dateKey);
  const payload = {
    id,
    uid,
    type: input.type,
    title: clampStr(input.title, 120, input.type === 'income' ? 'Income' : 'Expense'),
    amount: clampMoney(input.amount),
    category: clampStr(input.category, 48, input.type === 'income' ? 'Salary' : 'Other'),
    dateKey: cleanDate,
    timeKey: clampStr(input.timeKey, 8, ''),
    monthKey: cleanDate.slice(0, 7),
    paymentMethod: input.paymentMethod || 'upi',
    source: input.source || 'manual',
    isRecurring: Boolean(input.isRecurring || input.isSubscription),
    isSubscription: Boolean(input.isSubscription),
    recurrence:
      input.isRecurring || input.isSubscription
        ? input.recurrence && input.recurrence !== 'none'
          ? input.recurrence
          : 'monthly'
        : 'none',
    nextDueDate: clampStr(input.nextDueDate, 20, ''),
    notes: clampStr(input.notes, 500, ''),
    externalRef: clampStr(input.externalRef, 128, ''),
    connectionId: clampStr(input.connectionId, 128, ''),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', id), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'transactions', id));
    return fresh.data() as FinancialTransaction;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFinancialTransaction(
  uid: string,
  transactionId: string,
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
): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.type !== undefined) payload.type = updates.type;
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 120, 'Transaction');
  if (updates.amount !== undefined) payload.amount = clampMoney(updates.amount);
  if (updates.category !== undefined) payload.category = clampStr(updates.category, 48, 'General');
  if (updates.dateKey !== undefined) {
    const cleanDate = sanitizeDateKey(updates.dateKey);
    payload.dateKey = cleanDate;
    payload.monthKey = cleanDate.slice(0, 7);
  }
  if (updates.timeKey !== undefined) payload.timeKey = clampStr(updates.timeKey, 8, '');
  if (updates.paymentMethod !== undefined) payload.paymentMethod = updates.paymentMethod;
  if (updates.isRecurring !== undefined) payload.isRecurring = Boolean(updates.isRecurring);
  if (updates.isSubscription !== undefined) payload.isSubscription = Boolean(updates.isSubscription);
  if (updates.recurrence !== undefined) payload.recurrence = updates.recurrence;
  if (updates.nextDueDate !== undefined) payload.nextDueDate = clampStr(updates.nextDueDate, 20, '');
  if (updates.notes !== undefined) payload.notes = clampStr(updates.notes, 500, '');
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFinancialTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- India Account Aggregator Bank Connections (users/{uid}/bankConnections) ---
// Strictly consent metadata & sync history only — NEVER passwords, UPI PINs, or OTPs.

export async function createBankConnection(
  uid: string,
  input: {
    providerId: string;
    providerName: string;
    aaHandle: string;
    institutionName?: string;
    maskedAccountNumber?: string;
    consentId: string;
    consentStatus: BankConsentStatus;
    dataFrom: string;
    dataTo: string;
    syncHistory?: SyncHistoryEntry[];
  }
): Promise<BankConnection> {
  const id = generateSafeId('bank');
  const path = `users/${uid}/bankConnections/${id}`;
  const payload = {
    id,
    uid,
    providerId: clampStr(input.providerId, 48, 'sahamati-aa'),
    providerName: clampStr(input.providerName, 80, 'India Account Aggregator'),
    aaHandle: clampStr(input.aaHandle, 100, ''),
    institutionName: clampStr(input.institutionName, 100, ''),
    maskedAccountNumber: clampStr(input.maskedAccountNumber, 32, ''),
    consentId: clampStr(input.consentId, 128, ''),
    consentStatus: input.consentStatus,
    dataFrom: clampStr(input.dataFrom, 20, ''),
    dataTo: clampStr(input.dataTo, 20, ''),
    lastSyncedAtIso: '',
    syncHistory: sanitizeSyncHistory(input.syncHistory),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'bankConnections', id), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'bankConnections', id));
    return fresh.data() as BankConnection;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBankConnection(
  uid: string,
  connectionId: string,
  updates: Partial<{
    providerName: string;
    aaHandle: string;
    institutionName: string;
    maskedAccountNumber: string;
    consentId: string;
    consentStatus: BankConsentStatus;
    dataFrom: string;
    dataTo: string;
    lastSyncedAtIso: string;
    syncHistory: SyncHistoryEntry[];
  }>
): Promise<void> {
  const path = `users/${uid}/bankConnections/${connectionId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.providerName !== undefined) payload.providerName = clampStr(updates.providerName, 80, 'India AA');
  if (updates.aaHandle !== undefined) payload.aaHandle = clampStr(updates.aaHandle, 100, '');
  if (updates.institutionName !== undefined) payload.institutionName = clampStr(updates.institutionName, 100, '');
  if (updates.maskedAccountNumber !== undefined) {
    payload.maskedAccountNumber = clampStr(updates.maskedAccountNumber, 32, '');
  }
  if (updates.consentId !== undefined) payload.consentId = clampStr(updates.consentId, 128, '');
  if (updates.consentStatus !== undefined) payload.consentStatus = updates.consentStatus;
  if (updates.dataFrom !== undefined) payload.dataFrom = clampStr(updates.dataFrom, 20, '');
  if (updates.dataTo !== undefined) payload.dataTo = clampStr(updates.dataTo, 20, '');
  if (updates.lastSyncedAtIso !== undefined) payload.lastSyncedAtIso = clampStr(updates.lastSyncedAtIso, 40, '');
  if (updates.syncHistory !== undefined) payload.syncHistory = sanitizeSyncHistory(updates.syncHistory);
  try {
    await updateDoc(doc(db, 'users', uid, 'bankConnections', connectionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBankConnection(uid: string, connectionId: string): Promise<void> {
  const path = `users/${uid}/bankConnections/${connectionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bankConnections', connectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

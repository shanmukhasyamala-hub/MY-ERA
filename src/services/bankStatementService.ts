import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { resolveClientGeminiKey } from './geminiService';
import type { FinancialTransaction, PaymentMethod, TransactionType } from '../types';

export interface ParsedStatementTx {
  id: string;
  dateKey: string; // YYYY-MM-DD
  title: string;
  amount: number;
  type: TransactionType; // 'income' (credit) | 'expense' (debit)
  category: string;
  paymentMethod: PaymentMethod;
  balance?: number;
  rawLine?: string;
}

export interface CategorySpendItem {
  category: string;
  amount: number;
  pct: number;
  count: number;
}

export interface BiggestExpenseItem {
  title: string;
  amount: number;
  dateKey: string;
  category: string;
}

export interface MonthlyMoneyReview {
  monthKey: string; // YYYY-MM
  fileName: string;
  uploadedAt: number;
  openingBalance: number | null;
  closingBalance: number | null;
  expectedClosingBalance: number | null;
  reconciled: boolean | null;
  reconciliationDiff: number;
  totalIncome: number;
  totalCredits: number;
  totalExpenses: number;
  totalDebits: number;
  netSaved: number;
  netSavings: number;
  savingsRatePct: number;
  savingsRate: number;
  categories: CategorySpendItem[];
  topCategories: CategorySpendItem[];
  biggestExpense: BiggestExpenseItem | null;
  transactionCount: number;
  incomeCount: number;
  creditCount: number;
  expenseCount: number;
  debitCount: number;
  transactions: ParsedStatementTx[];
  comparisonInsight: string;
  updatedAt: number;
}

export interface ParsedStatementResult {
  review: MonthlyMoneyReview;
  transactions: ParsedStatementTx[];
  parserNote?: string;
}

export const UNCATEGORIZED_EXPENSE_LABEL = 'Other / Uncategorized';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// ============================================================================
// LOCAL + FIRESTORE PERSISTENCE (`users/{uid}/moneyReviews/{YYYY-MM}`)
// ============================================================================

function reviewsLocalKey(uid: string): string {
  return `my_era_money_reviews_v1_${uid}`;
}

function sanitizeTransactionsForStorage(txs: ParsedStatementTx[]): ParsedStatementTx[] {
  return txs.map((tx) => {
    const clean: ParsedStatementTx = {
      id: String(tx.id || ''),
      dateKey: String(tx.dateKey || ''),
      title: String(tx.title || 'Bank Transaction').slice(0, 120),
      amount: round2(Math.abs(Number(tx.amount) || 0)),
      type: tx.type === 'income' ? 'income' : 'expense',
      category:
        String(tx.category || '').trim() ||
        (tx.type === 'income' ? 'Other' : UNCATEGORIZED_EXPENSE_LABEL),
      paymentMethod: tx.paymentMethod || 'other',
    };
    if (typeof tx.balance === 'number' && Number.isFinite(tx.balance)) {
      clean.balance = round2(tx.balance);
    }
    return clean;
  });
}

function normalizeStoredReview(data: Partial<MonthlyMoneyReview> | undefined): MonthlyMoneyReview | null {
  if (!data || typeof data.monthKey !== 'string' || !data.monthKey.trim()) return null;

  const totalCredits = round2(Number(data.totalCredits ?? data.totalIncome) || 0);
  const totalDebits = round2(Number(data.totalDebits ?? data.totalExpenses) || 0);
  const netSavings = round2(
    data.netSavings !== undefined
      ? Number(data.netSavings) || 0
      : data.netSaved !== undefined
        ? Number(data.netSaved) || 0
        : totalCredits - totalDebits
  );
  const savingsRate = Number.isFinite(Number(data.savingsRate ?? data.savingsRatePct))
    ? Number(data.savingsRate ?? data.savingsRatePct)
    : totalCredits > 0
      ? Math.round((netSavings / totalCredits) * 100)
      : 0;

  const rawCategories = Array.isArray(data.categories)
    ? data.categories
    : Array.isArray(data.topCategories)
      ? data.topCategories
      : [];

  const categories: CategorySpendItem[] = rawCategories.map((c) => ({
    category: String(c.category || UNCATEGORIZED_EXPENSE_LABEL),
    amount: round2(Number(c.amount) || 0),
    pct: Number(c.pct) || 0,
    count: Number(c.count) || 0,
  }));

  const transactions = Array.isArray(data.transactions)
    ? sanitizeTransactionsForStorage(data.transactions)
    : [];

  const creditCount = Number(data.creditCount ?? data.incomeCount) || 0;
  const debitCount = Number(data.debitCount ?? data.expenseCount) || 0;
  const transactionCount =
    Number(data.transactionCount) || (transactions.length > 0 ? transactions.length : creditCount + debitCount);

  const openingBalance =
    typeof data.openingBalance === 'number' && Number.isFinite(data.openingBalance)
      ? round2(data.openingBalance)
      : null;
  const closingBalance =
    typeof data.closingBalance === 'number' && Number.isFinite(data.closingBalance)
      ? round2(data.closingBalance)
      : null;
  const expectedClosingBalance =
    typeof data.expectedClosingBalance === 'number' && Number.isFinite(data.expectedClosingBalance)
      ? round2(data.expectedClosingBalance)
      : openingBalance !== null
        ? round2(openingBalance + totalCredits - totalDebits)
        : null;
  const reconciled =
    typeof data.reconciled === 'boolean'
      ? data.reconciled
      : openingBalance !== null && closingBalance !== null && expectedClosingBalance !== null
        ? Math.abs(closingBalance - expectedClosingBalance) <= 0.05
        : null;
  const reconciliationDiff =
    typeof data.reconciliationDiff === 'number' && Number.isFinite(data.reconciliationDiff)
      ? round2(data.reconciliationDiff)
      : closingBalance !== null && expectedClosingBalance !== null
        ? round2(closingBalance - expectedClosingBalance)
        : 0;

  const updatedAt = Number(data.updatedAt) || Date.now();
  const uploadedAt = Number(data.uploadedAt) || updatedAt;

  return {
    monthKey: data.monthKey,
    fileName: String(data.fileName || 'Bank Statement'),
    uploadedAt,
    openingBalance,
    closingBalance,
    expectedClosingBalance,
    reconciled,
    reconciliationDiff,
    totalIncome: totalCredits,
    totalCredits,
    totalExpenses: totalDebits,
    totalDebits,
    netSaved: netSavings,
    netSavings,
    savingsRatePct: savingsRate,
    savingsRate,
    categories,
    topCategories: categories,
    biggestExpense: data.biggestExpense || null,
    transactionCount,
    incomeCount: creditCount,
    creditCount,
    expenseCount: debitCount,
    debitCount,
    transactions,
    comparisonInsight: String(data.comparisonInsight || ''),
    updatedAt,
  };
}

export function loadMoneyReviewsLocal(uid: string): MonthlyMoneyReview[] {
  try {
    const raw = window.localStorage.getItem(reviewsLocalKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeStoredReview(item as Partial<MonthlyMoneyReview>))
      .filter((r): r is MonthlyMoneyReview => r !== null)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch {
    return [];
  }
}

export function saveMoneyReviewsLocal(uid: string, list: MonthlyMoneyReview[]): void {
  try {
    const sorted = [...list].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    window.localStorage.setItem(reviewsLocalKey(uid), JSON.stringify(sorted));
  } catch {
    // ignore quota errors
  }
}

export async function fetchMoneyReviews(uid: string): Promise<MonthlyMoneyReview[]> {
  const local = loadMoneyReviewsLocal(uid);
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'moneyReviews'));
    if (snap.empty) return local;
    const remoteMap = new Map<string, MonthlyMoneyReview>();
    local.forEach((r) => remoteMap.set(r.monthKey, r));
    snap.forEach((docSnap) => {
      const normalized = normalizeStoredReview(
        docSnap.data() as Partial<MonthlyMoneyReview> | undefined
      );
      if (!normalized) return;
      const existing = remoteMap.get(normalized.monthKey);
      if (!existing || normalized.updatedAt >= existing.updatedAt) {
        remoteMap.set(normalized.monthKey, normalized);
      }
    });
    const merged = Array.from(remoteMap.values()).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    );
    saveMoneyReviewsLocal(uid, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveMoneyReviewSnapshot(
  uid: string,
  review: MonthlyMoneyReview
): Promise<MonthlyMoneyReview[]> {
  const cleanReview: MonthlyMoneyReview = {
    ...review,
    transactions: sanitizeTransactionsForStorage(review.transactions || []),
    updatedAt: Date.now(),
  };

  const current = loadMoneyReviewsLocal(uid);
  const next = [
    cleanReview,
    ...current.filter((r) => r.monthKey !== cleanReview.monthKey),
  ].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  saveMoneyReviewsLocal(uid, next);

  try {
    await setDoc(
      doc(db, 'users', uid, 'moneyReviews', cleanReview.monthKey),
      {
        ...cleanReview,
        uid,
      },
      { merge: true }
    );
  } catch {
    // Local snapshot is already saved safely
  }

  return next;
}

export async function deleteMoneyReviewSnapshot(
  uid: string,
  monthKey: string
): Promise<MonthlyMoneyReview[]> {
  const current = loadMoneyReviewsLocal(uid);
  const next = current
    .filter((r) => r.monthKey !== monthKey)
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  saveMoneyReviewsLocal(uid, next);

  try {
    await deleteDoc(doc(db, 'users', uid, 'moneyReviews', monthKey));
  } catch {
    // Local state already updated safely
  }

  return next;
}

// ============================================================================
// SMART NORMALIZATION, DATE PARSING & AUTO-CATEGORIZATION
// ============================================================================

const MONTH_NAMES: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeYear(y: number): number {
  if (y < 100) return y >= 70 ? 1900 + y : 2000 + y;
  return y;
}

export function parseStatementDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;

  // Excel serial date numbers (e.g. 45321)
  if (typeof raw === 'number' && raw > 25000 && raw < 65000) {
    const epoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(epoch.getTime() + Math.round(raw) * 86400000);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }
  }

  const s = String(raw).trim();
  if (!s) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const da = Number(m[3]);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${y}-${pad2(mo)}-${pad2(da)}`;
    }
  }

  // DD-Mon-YYYY or DD Mon YY (e.g. 14 Mar 2026 or 14-Mar-26)
  m = s.match(/^(\d{1,2})[\s\-/]+([A-Za-z]{3,9})[\s\-/,]+(\d{2,4})/);
  if (m) {
    const da = Number(m[1]);
    const mo = MONTH_NAMES[m[2].toLowerCase()];
    const y = normalizeYear(Number(m[3]));
    if (mo && da >= 1 && da <= 31) {
      return `${y}-${pad2(mo)}-${pad2(da)}`;
    }
  }

  // Mon DD, YYYY (e.g. Mar 14, 2026)
  m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{2,4})/);
  if (m) {
    const mo = MONTH_NAMES[m[1].toLowerCase()];
    const da = Number(m[2]);
    const y = normalizeYear(Number(m[3]));
    if (mo && da >= 1 && da <= 31) {
      return `${y}-${pad2(mo)}-${pad2(da)}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY (prefer DD/MM/YYYY if ambiguous)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = normalizeYear(Number(m[3]));
    let mo = b;
    let da = a;
    if (b > 12 && a <= 12) {
      mo = a;
      da = b;
    }
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return `${y}-${pad2(mo)}-${pad2(da)}`;
    }
  }

  return null;
}

export function parseCurrencyNumber(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const str = String(raw ?? '').trim();
  if (!str || str === '-' || str === '--' || str === '—' || str.toLowerCase() === 'nil') {
    return null;
  }

  const isParenNeg = /^\(.*\)$/.test(str);
  const cleaned = str
    .replace(/[₹$€£¥,]/g, '')
    .replace(/\b(inr|usd|eur|gbp|rs\.?|dr\.?|cr\.?)\b/gi, '')
    .replace(/[()]/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned || !/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const val = Number(cleaned);
  if (!Number.isFinite(val)) return null;
  return isParenNeg ? -Math.abs(val) : val;
}

function hasExplicitSign(raw: unknown): '+' | '-' | null {
  if (typeof raw === 'number') {
    if (raw < 0) return '-';
    return null;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;
  if (/^\(.*\)$/.test(str) || /^-/.test(str.replace(/[₹$€£¥\s]/g, ''))) return '-';
  if (/^\+/.test(str.replace(/[₹$€£¥\s]/g, ''))) return '+';
  return null;
}

export function detectPaymentMethod(text: string): PaymentMethod {
  const lower = text.toLowerCase();
  if (/\b(upi|gpay|phonepe|paytm|bhim|vpa|@ok|@ybl|@ibl)\b/.test(lower)) return 'upi';
  if (/\b(nach|ecs|autopay|auto-debit|si-|standing inst)\b/.test(lower)) return 'auto-debit';
  if (/\b(pos|card|visa|mastercard|rupay|debit card|credit card|ecom)\b/.test(lower)) return 'card';
  if (/\b(neft|imps|rtgs|ach|wire|bank transfer|ift|trf)\b/.test(lower)) return 'bank-transfer';
  if (/\b(atm|cash|wdl)\b/.test(lower)) return 'cash';
  return 'other';
}

export function autoCategorizeTransaction(title: string, type: TransactionType): string {
  const lower = (title || '').toLowerCase();

  if (type === 'income') {
    if (/\b(salary|payroll|stipend|wages|employer)\b/.test(lower)) return 'Salary';
    if (/\b(freelance|client|consulting|upwork|fiverr|invoice|payout)\b/.test(lower)) return 'Freelance';
    if (/\b(dividend|interest|mutual fund|sip|stock|zerodha|groww|return)\b/.test(lower)) return 'Investments';
    if (/\b(refund|cashback|reversal|rev-|cbk)\b/.test(lower)) return 'Refund';
    if (/\b(allowance|pocket|parent|mom|dad|home)\b/.test(lower)) return 'Allowance';
    if (/\b(gift|bonus|prize|reward)\b/.test(lower)) return 'Gift';
    return 'Other';
  }

  if (
    /\b(swiggy|zomato|ubereats|doordash|starbucks|cafe|coffee|restaurant|pizza|burger|bakery|blinkit|zepto|instamart|bigbasket|dmart|grocery|supermarket|mcdonald|kfc|domino|food|dining|canteen|mess|chai|tea|snack|lunch|dinner|breakfast)\b/.test(
      lower
    )
  ) {
    return 'Food';
  }
  if (
    /\b(uber|ola|rapido|lyft|metro|irctc|rail|train|flight|indigo|air india|airline|petrol|diesel|fuel|hpcl|bpcl|iocl|shell|fastag|toll|bus|redbus|makemytrip|goibibo|hotel|airbnb|cab|auto|parking)\b/.test(
      lower
    )
  ) {
    return 'Travel';
  }
  if (
    /\b(netflix|spotify|youtube|apple\.com|icloud|prime|hotstar|disney|chatgpt|openai|claude|notion|adobe|canva|figma|github|subscription|membership|gym)\b/.test(
      lower
    )
  ) {
    return 'Subscriptions';
  }
  if (
    /\b(amazon|flipkart|myntra|ajio|nykaa|meesho|zara|h&m|uniqlo|nike|adidas|ikea|target|walmart|apple store|croma|reliance digital|mall|store|shop|fashion)\b/.test(
      lower
    )
  ) {
    return 'Shopping';
  }
  if (
    /\b(electricity|water bill|gas bill|broadband|airtel|jio|vi |vodafone|bsnl|act fibernet|rent|hostel|maintenance|insurance|emi|loan|utility|postpaid|prepaid|recharge|bescom|tneb|billdesk|bbps)\b/.test(
      lower
    )
  ) {
    return 'Bills';
  }
  if (
    /\b(udemy|coursera|edx|college|university|tuition|exam|book|stationery|library|kindle|course|coaching|school|fee|xerox|print)\b/.test(
      lower
    )
  ) {
    return 'Study';
  }
  return UNCATEGORIZED_EXPENSE_LABEL;
}

function cleanMerchantTitle(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^(UPI\/DR\/|UPI\/CR\/|UPI-|POS |NEFT-|IMPS-|ACH-)/i, '')
    .trim();
  return (cleaned || 'Bank Transaction').slice(0, 100);
}

// ============================================================================
// STRICT PRIORITY DIRECTION RESOLVER & RECONCILIATION ENGINE
// Priority 1: Running balance delta (`row.balance - prevRow.balance`)
// Priority 2: Explicit Debit/Credit column or DR/CR marker
// Priority 3: Signed amount (+ = credit, - / () = debit)
// NEVER infers credit vs debit from narration keywords like UPI/P2P/Allowance!
// ============================================================================

interface RawCandidateRow {
  idSeed: string;
  originalIndex: number;
  dateKey: string;
  rawDesc: string;
  amount: number;
  explicitType: TransactionType | null; // From separate Debit/Credit column or DR/CR marker
  signedSign: '+' | '-' | null; // From explicit sign on amount cell
  balance: number | null;
  rawLine?: string;
}

interface ExtractedStatementData {
  candidates: RawCandidateRow[];
  explicitOpeningBalance: number | null;
  explicitClosingBalance: number | null;
}

interface ResolvedStatementData {
  transactions: ParsedStatementTx[];
  openingBalance: number | null;
  closingBalance: number | null;
  expectedClosingBalance: number | null;
  reconciled: boolean | null;
  reconciliationDiff: number;
}

const OPENING_BALANCE_RE =
  /\b(opening\s*bal(ance)?|bal(ance)?\s*b\/?f|brought\s*forward|beginning\s*bal(ance)?|start(ing)?\s*bal(ance)?)\b/i;
const CLOSING_BALANCE_RE =
  /\b(closing\s*bal(ance)?|bal(ance)?\s*c\/?f|carried\s*forward|ending\s*bal(ance)?|final\s*bal(ance)?)\b/i;

function isReverseChronological(
  candidates: RawCandidateRow[],
  explicitOpeningBalance: number | null,
  explicitClosingBalance: number | null
): boolean {
  if (candidates.length < 2) return false;
  const first = candidates[0];
  const last = candidates[candidates.length - 1];

  if (first.dateKey > last.dateKey) return true;
  if (first.dateKey < last.dateKey) return false;

  // All dates equal: disambiguate using opening/closing balance match if available
  if (explicitOpeningBalance !== null) {
    const firstMatchesOpen =
      first.balance !== null &&
      Math.abs(Math.abs(first.balance - explicitOpeningBalance) - first.amount) <= 0.05;
    const lastMatchesOpen =
      last.balance !== null &&
      Math.abs(Math.abs(last.balance - explicitOpeningBalance) - last.amount) <= 0.05;
    if (lastMatchesOpen && !firstMatchesOpen) return true;
    if (firstMatchesOpen && !lastMatchesOpen) return false;
  }

  if (explicitClosingBalance !== null) {
    const firstMatchesClose =
      first.balance !== null && Math.abs(first.balance - explicitClosingBalance) <= 0.05;
    const lastMatchesClose =
      last.balance !== null && Math.abs(last.balance - explicitClosingBalance) <= 0.05;
    if (firstMatchesClose && !lastMatchesClose) return true;
    if (lastMatchesClose && !firstMatchesClose) return false;
  }

  return false;
}

function resolveDirectionsAndReconcile(extracted: ExtractedStatementData): ResolvedStatementData {
  const { candidates, explicitOpeningBalance, explicitClosingBalance } = extracted;
  if (candidates.length === 0) {
    return {
      transactions: [],
      openingBalance: explicitOpeningBalance,
      closingBalance: explicitClosingBalance,
      expectedClosingBalance: null,
      reconciled: null,
      reconciliationDiff: 0,
    };
  }

  const reverseOrder = isReverseChronological(
    candidates,
    explicitOpeningBalance,
    explicitClosingBalance
  );
  const chronological = reverseOrder ? [...candidates].reverse() : [...candidates];

  let prevBalance: number | null = explicitOpeningBalance;
  const resolvedChrono: ParsedStatementTx[] = [];
  let rowContinuityBroken = false;

  for (let i = 0; i < chronological.length; i += 1) {
    const row = chronological[i];
    let amount = round2(Math.abs(row.amount));
    let resolvedType: TransactionType | null = null;

    // ------------------------------------------------------------------------
    // PRIORITY 1: Balance-delta check (Primary source of truth)
    // ------------------------------------------------------------------------
    if (row.balance !== null && prevBalance !== null) {
      const delta = round2(row.balance - prevBalance);
      const absDelta = Math.abs(delta);

      if (absDelta > 0.005) {
        if (Math.abs(absDelta - amount) <= 0.05) {
          // Exact balance-delta confirmation
          resolvedType = delta > 0 ? 'income' : 'expense';
        } else if (amount <= 0) {
          amount = round2(absDelta);
          resolvedType = delta > 0 ? 'income' : 'expense';
        } else {
          // Discrepancy between row amount and balance delta: flag continuity warning
          rowContinuityBroken = true;
          resolvedType = row.explicitType ?? (delta > 0 ? 'income' : 'expense');
        }
      }
    }

    // ------------------------------------------------------------------------
    // PRIORITY 2: Explicit column mapping (Debit/Credit column or DR/CR marker)
    // ------------------------------------------------------------------------
    if (!resolvedType && row.explicitType) {
      resolvedType = row.explicitType;
    }

    // ------------------------------------------------------------------------
    // PRIORITY 3: Signed amount (+ = credit, - / () = debit)
    // ------------------------------------------------------------------------
    if (!resolvedType && row.signedSign) {
      resolvedType = row.signedSign === '+' ? 'income' : 'expense';
    }

    // Final deterministic fallback when NO balance, NO Debit/Credit column, NO DR/CR, NO sign
    if (!resolvedType) {
      resolvedType = 'expense';
    }

    if (row.balance !== null) {
      prevBalance = row.balance;
    }

    const title = cleanMerchantTitle(row.rawDesc);
    const tx: ParsedStatementTx = {
      id: `${row.idSeed}_${row.dateKey}_${Math.round(amount * 100)}`,
      dateKey: row.dateKey,
      title,
      amount,
      type: resolvedType,
      category: autoCategorizeTransaction(title, resolvedType),
      paymentMethod: detectPaymentMethod(row.rawDesc),
      ...(row.balance !== null ? { balance: round2(row.balance) } : {}),
      ...(row.rawLine ? { rawLine: row.rawLine } : {}),
    };
    resolvedChrono.push(tx);
  }

  // Derive opening/closing balances when running balances exist on transactions
  const firstWithBal = resolvedChrono.find((t) => typeof t.balance === 'number');
  const lastWithBal = [...resolvedChrono].reverse().find((t) => typeof t.balance === 'number');

  const openingBalance: number | null =
    explicitOpeningBalance !== null
      ? round2(explicitOpeningBalance)
      : firstWithBal && typeof firstWithBal.balance === 'number' && firstWithBal === resolvedChrono[0]
        ? round2(
            firstWithBal.type === 'income'
              ? firstWithBal.balance - firstWithBal.amount
              : firstWithBal.balance + firstWithBal.amount
          )
        : null;

  const closingBalance: number | null =
    explicitClosingBalance !== null
      ? round2(explicitClosingBalance)
      : lastWithBal && typeof lastWithBal.balance === 'number'
        ? round2(lastWithBal.balance)
        : null;

  const totalCredits = round2(
    resolvedChrono.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  );
  const totalDebits = round2(
    resolvedChrono.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  );

  let expectedClosingBalance: number | null = null;
  let reconciled: boolean | null = null;
  let reconciliationDiff = 0;

  if (openingBalance !== null && closingBalance !== null) {
    expectedClosingBalance = round2(openingBalance + totalCredits - totalDebits);
    reconciliationDiff = round2(closingBalance - expectedClosingBalance);
    reconciled = Math.abs(reconciliationDiff) <= 0.05 && !rowContinuityBroken;
  }

  // Return newest first for UI display
  const transactionsNewestFirst = [...resolvedChrono].reverse();

  return {
    transactions: transactionsNewestFirst,
    openingBalance,
    closingBalance,
    expectedClosingBalance,
    reconciled,
    reconciliationDiff,
  };
}

// ============================================================================
// TABLE / ROW NORMALIZER FOR CSV & EXCEL
// ============================================================================

function findHeaderRowIndex(rows: unknown[][]): number {
  const maxScan = Math.min(rows.length, 30);
  for (let i = 0; i < maxScan; i += 1) {
    const cells = (rows[i] || []).map((c) => String(c ?? '').trim().toLowerCase());
    const joined = cells.join(' ');
    const hasDate = cells.some((c) => /\b(date|txn|value\s*dt|posted)\b/.test(c));
    const hasAmount =
      /\b(debit|withdrawal|credit|deposit|amount|dr|cr|value|balance)\b/.test(joined);
    if (hasDate && hasAmount) return i;
  }
  return 0;
}

function extractLastCurrencyFromRow(row: unknown[], preferredCol: number): number | null {
  if (preferredCol >= 0 && preferredCol < row.length) {
    const preferred = parseCurrencyNumber(row[preferredCol]);
    if (preferred !== null) return preferred;
  }
  for (let c = row.length - 1; c >= 0; c -= 1) {
    const val = parseCurrencyNumber(row[c]);
    if (val !== null) return val;
  }
  return null;
}

function extractTableStatementData(rows: unknown[][]): ExtractedStatementData {
  if (rows.length < 2) {
    return { candidates: [], explicitOpeningBalance: null, explicitClosingBalance: null };
  }

  const headerIdx = findHeaderRowIndex(rows);
  const headers = (rows[headerIdx] || []).map((h) => String(h ?? '').trim().toLowerCase());

  const findCol = (patterns: RegExp[], excludeIndices: number[] = []): number =>
    headers.findIndex(
      (h, idx) => !excludeIndices.includes(idx) && patterns.some((p) => p.test(h))
    );

  let dateCol = findCol([/txn\s*date/, /transaction\s*date/, /value\s*date/, /\bdate\b/, /\bdt\b/]);
  let descCol = findCol([
    /narration/,
    /description/,
    /particulars/,
    /merchant/,
    /remark/,
    /details/,
    /memo/,
    /payee/,
    /title/,
  ]);
  const balanceCol = findCol([
    /closing\s*bal/,
    /running\s*bal/,
    /available\s*bal/,
    /\bbalance\b/,
    /\bbal\b/,
  ]);
  const debitCol = findCol(
    [/debit/, /withdrawal/, /withdraw/, /\bdr\b/, /paid\s*out/, /outflow/],
    balanceCol >= 0 ? [balanceCol] : []
  );
  const creditCol = findCol(
    [/credit/, /deposit/, /\bcr\b/, /paid\s*in/, /inflow/],
    [balanceCol, debitCol].filter((i) => i >= 0)
  );
  const amountCol = findCol(
    [/\bamount\b/, /\bamt\b/, /\bvalue\b/, /\btotal\b/],
    [balanceCol, debitCol, creditCol].filter((i) => i >= 0)
  );
  const typeCol = findCol(
    [/dr\s*\/\s*cr/, /cr\s*\/\s*dr/, /\btype\b/, /indicator/, /d\/c/],
    [balanceCol, debitCol, creditCol, amountCol].filter((i) => i >= 0)
  );

  if (dateCol < 0) dateCol = 0;
  if (descCol < 0) descCol = dateCol === 0 ? 1 : 0;

  let explicitOpeningBalance: number | null = null;
  let explicitClosingBalance: number | null = null;

  // Scan rows above header too for Opening / Closing Balance metadata lines
  for (let r = 0; r < headerIdx; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const joined = row.map((c) => String(c ?? '')).join(' ');
    if (OPENING_BALANCE_RE.test(joined) && explicitOpeningBalance === null) {
      explicitOpeningBalance = extractLastCurrencyFromRow(row, balanceCol);
    }
    if (CLOSING_BALANCE_RE.test(joined)) {
      const val = extractLastCurrencyFromRow(row, balanceCol);
      if (val !== null) explicitClosingBalance = val;
    }
  }

  const candidates: RawCandidateRow[] = [];

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    const joinedRow = row.map((c) => String(c ?? '')).join(' ');
    const rawDesc = String(row[descCol] ?? '').trim();

    if (OPENING_BALANCE_RE.test(rawDesc) || OPENING_BALANCE_RE.test(joinedRow)) {
      const val = extractLastCurrencyFromRow(row, balanceCol);
      if (val !== null) explicitOpeningBalance = val;
      continue;
    }
    if (CLOSING_BALANCE_RE.test(rawDesc) || CLOSING_BALANCE_RE.test(joinedRow)) {
      const val = extractLastCurrencyFromRow(row, balanceCol);
      if (val !== null) explicitClosingBalance = val;
      continue;
    }

    const dateKey = parseStatementDate(row[dateCol]);
    if (!dateKey) continue;

    const balanceVal = balanceCol >= 0 ? parseCurrencyNumber(row[balanceCol]) : null;
    const debitVal = debitCol >= 0 ? parseCurrencyNumber(row[debitCol]) : null;
    const creditVal = creditCol >= 0 ? parseCurrencyNumber(row[creditCol]) : null;

    let amount = 0;
    let explicitType: TransactionType | null = null;
    let signedSign: '+' | '-' | null = null;

    const hasDebit = debitVal !== null && Math.abs(debitVal) > 0;
    const hasCredit = creditVal !== null && Math.abs(creditVal) > 0;

    if (hasDebit && !hasCredit) {
      amount = Math.abs(debitVal!);
      explicitType = 'expense';
    } else if (hasCredit && !hasDebit) {
      amount = Math.abs(creditVal!);
      explicitType = 'income';
    } else if (amountCol >= 0) {
      const amtRaw = row[amountCol];
      const amtStr = String(amtRaw ?? '');
      const amtVal = parseCurrencyNumber(amtRaw);
      if (amtVal === null || amtVal === 0) continue;

      amount = Math.abs(amtVal);
      signedSign = hasExplicitSign(amtRaw);

      const typeCell = typeCol >= 0 ? String(row[typeCol] ?? '').trim().toLowerCase() : '';
      if (
        typeCell === 'cr' ||
        typeCell === 'c' ||
        typeCell.includes('credit') ||
        typeCell.includes('deposit') ||
        /\bcr\.?\b/i.test(amtStr)
      ) {
        explicitType = 'income';
      } else if (
        typeCell === 'dr' ||
        typeCell === 'd' ||
        typeCell.includes('debit') ||
        typeCell.includes('withdraw') ||
        /\bdr\.?\b/i.test(amtStr)
      ) {
        explicitType = 'expense';
      }
    } else {
      continue;
    }

    if (!Number.isFinite(amount) || amount <= 0) continue;

    candidates.push({
      idSeed: `stmt_${r}`,
      originalIndex: r,
      dateKey,
      rawDesc: rawDesc || 'Bank Transaction',
      amount: round2(amount),
      explicitType,
      signedSign,
      balance: balanceVal !== null ? round2(balanceVal) : null,
    });
  }

  return { candidates, explicitOpeningBalance, explicitClosingBalance };
}

// ============================================================================
// PDF VISUAL LINE EXTRACTOR (100% LOCAL VIA LAZY pdfjs-dist)
// Preserves horizontal X coordinates so Debit / Credit / Balance columns align!
// ============================================================================

interface PdfTextChunk {
  x: number;
  width: number;
  text: string;
}

interface PdfVisualLine {
  text: string;
  items: PdfTextChunk[];
}

async function extractPdfVisualLinesLocally(arrayBuffer: ArrayBuffer): Promise<PdfVisualLine[]> {
  const pdfjsLib = await import('pdfjs-dist');
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    // Fallback if worker URL cannot be resolved in environment
  }

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const lines: PdfVisualLine[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const lineBuckets = new Map<number, PdfTextChunk[]>();
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = Math.round((transform?.[5] ?? 0) / 3) * 3;
      const width = typeof item.width === 'number' ? item.width : 0;
      const arr = lineBuckets.get(y) || [];
      arr.push({ x, width, text: item.str.trim() });
      lineBuckets.set(y, arr);
    }

    const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const parts = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      const text = parts.map((p) => p.text).join('  ').trim();
      if (text) lines.push({ text, items: parts });
    }
  }

  return lines;
}

interface PdfMoneyToken {
  raw: string;
  val: number;
  sign: '+' | '-' | null;
  explicitDrCr: TransactionType | null;
  xCenter: number;
  itemIndex: number;
  hasDecimalOrComma: boolean;
}

function parsePdfMoneyToken(chunk: PdfTextChunk, itemIndex: number): PdfMoneyToken | null {
  const trimmed = chunk.text.trim();
  if (!trimmed) return null;

  // Reject pure dates or reference strings containing slashes/letters other than currency/CR/DR
  if (/[\/@]/.test(trimmed)) return null;

  const strippedForCheck = trimmed
    .replace(/[₹$€£¥,()+\-.\s]/g, '')
    .replace(/\b(inr|usd|eur|gbp|rs|cr|dr)\b/gi, '');
  if (!/^\d+$/.test(strippedForCheck)) return null;

  // Reject long integer reference/UPI IDs (8+ digits with no decimals or commas)
  const hasDecimal = /\.\d{1,2}\b/.test(trimmed);
  const hasComma = /,/.test(trimmed);
  if (!hasDecimal && !hasComma && strippedForCheck.length >= 8) return null;

  const val = parseCurrencyNumber(trimmed);
  if (val === null) return null;

  let explicitDrCr: TransactionType | null = null;
  if (/\bCR\.?\b/i.test(trimmed)) explicitDrCr = 'income';
  else if (/\bDR\.?\b/i.test(trimmed)) explicitDrCr = 'expense';

  return {
    raw: trimmed,
    val,
    sign: hasExplicitSign(trimmed),
    explicitDrCr,
    xCenter: chunk.x + chunk.width / 2,
    itemIndex,
    hasDecimalOrComma: hasDecimal || hasComma || /[₹$€£¥]/.test(trimmed),
  };
}

function extractPdfStatementData(lines: PdfVisualLine[]): ExtractedStatementData {
  const datePrefixRegex =
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[\s\-/]+[A-Za-z]{3,9}[\s\-/,]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4})\b/;
  const inlineAmountRegex =
    /(?:[₹$€£¥]\s*)?[+-]?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?(?:\s*(?:CR|DR))?/gi;

  let debitColX: number | null = null;
  let creditColX: number | null = null;
  let balanceColX: number | null = null;

  let explicitOpeningBalance: number | null = null;
  let explicitClosingBalance: number | null = null;
  const candidates: RawCandidateRow[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const lineObj = lines[i];
    const line = lineObj.text;

    // 1. Detect table column header X positions (Debit / Credit / Balance)
    const lowerLine = line.toLowerCase();
    if (
      /\bdate\b/.test(lowerLine) &&
      /\b(debit|withdrawal|credit|deposit|balance|amount)\b/.test(lowerLine)
    ) {
      for (const item of lineObj.items) {
        const t = item.text.toLowerCase();
        const cx = item.x + item.width / 2;
        if (/\b(debit|withdrawal|withdraw|dr)\b/.test(t) && !/\b(credit|deposit|cr)\b/.test(t)) {
          debitColX = cx;
        } else if (
          /\b(credit|deposit|cr)\b/.test(t) &&
          !/\b(debit|withdrawal|dr)\b/.test(t)
        ) {
          creditColX = cx;
        } else if (/\b(balance|bal)\b/.test(t)) {
          balanceColX = cx;
        }
      }
      continue;
    }

    // 2. Capture Opening / Closing Balance lines EVEN WITHOUT a date prefix!
    if (OPENING_BALANCE_RE.test(line)) {
      const moneyTokens = lineObj.items
        .map((it, idx) => parsePdfMoneyToken(it, idx))
        .filter((t): t is PdfMoneyToken => t !== null);
      if (moneyTokens.length > 0) {
        explicitOpeningBalance = moneyTokens[moneyTokens.length - 1].val;
      } else {
        const nums = (line.match(inlineAmountRegex) || [])
          .map((s) => parseCurrencyNumber(s))
          .filter((n): n is number => n !== null);
        if (nums.length > 0) explicitOpeningBalance = nums[nums.length - 1];
      }
      continue;
    }

    if (CLOSING_BALANCE_RE.test(line)) {
      const moneyTokens = lineObj.items
        .map((it, idx) => parsePdfMoneyToken(it, idx))
        .filter((t): t is PdfMoneyToken => t !== null);
      if (moneyTokens.length > 0) {
        explicitClosingBalance = moneyTokens[moneyTokens.length - 1].val;
      } else {
        const nums = (line.match(inlineAmountRegex) || [])
          .map((s) => parseCurrencyNumber(s))
          .filter((n): n is number => n !== null);
        if (nums.length > 0) explicitClosingBalance = nums[nums.length - 1];
      }
      continue;
    }

    // 3. Parse dated transaction rows
    const dateMatch = line.match(datePrefixRegex);
    if (!dateMatch) continue;

    const dateKey = parseStatementDate(dateMatch[1]);
    if (!dateKey) continue;

    if (lowerLine.includes('statement summary')) continue;

    // Collect monetary tokens from individual PDF chunks (skipping the date chunk(s))
    const dateEndStr = dateMatch[0].trim();
    const moneyTokens: PdfMoneyToken[] = [];
    const descChunks: string[] = [];

    for (let idx = 0; idx < lineObj.items.length; idx += 1) {
      const item = lineObj.items[idx];
      if (idx === 0 && dateEndStr.startsWith(item.text)) continue;
      // Also skip secondary value date chunks immediately after txn date
      if (idx === 1 && parseStatementDate(item.text)) continue;

      const parsedTok = parsePdfMoneyToken(item, idx);
      // Accept monetary token if it has decimals/commas/currency OR aligns with detected numeric columns
      const nearKnownCol =
        parsedTok !== null &&
        ((debitColX !== null && Math.abs(parsedTok.xCenter - debitColX) <= 65) ||
          (creditColX !== null && Math.abs(parsedTok.xCenter - creditColX) <= 65) ||
          (balanceColX !== null && Math.abs(parsedTok.xCenter - balanceColX) <= 65));

      if (parsedTok && (parsedTok.hasDecimalOrComma || nearKnownCol)) {
        moneyTokens.push(parsedTok);
      } else {
        descChunks.push(item.text);
      }
    }

    // Fallback to regex extraction if PDF merged entire row into a single text item
    let amount = 0;
    let balance: number | null = null;
    let explicitType: TransactionType | null = null;
    let signedSign: '+' | '-' | null = null;
    let rawDesc = descChunks.join(' ').trim();

    // Check for standalone DR / CR token in description chunks (e.g. a dedicated Type column)
    const standaloneCr = descChunks.some((c) => /^CR\.?$/i.test(c.trim()));
    const standaloneDr = descChunks.some((c) => /^DR\.?$/i.test(c.trim()));
    if (standaloneCr && !standaloneDr) explicitType = 'income';
    else if (standaloneDr && !standaloneCr) explicitType = 'expense';

    const nonZeroTokens = moneyTokens.filter((t) => Math.abs(t.val) > 0);

    if (moneyTokens.length >= 2) {
      const lastTok = moneyTokens[moneyTokens.length - 1];
      const precedingTokens = moneyTokens.slice(0, -1);
      const nonZeroPreceding = precedingTokens.filter((t) => Math.abs(t.val) > 0);

      // Determine if the rightmost token is the running balance
      const isRightmostBalance =
        balanceColX !== null
          ? Math.abs(lastTok.xCenter - balanceColX) <= 70
          : nonZeroPreceding.length >= 1;

      if (isRightmostBalance && nonZeroPreceding.length >= 1) {
        balance = round2(lastTok.val);
        const txnTok = nonZeroPreceding[nonZeroPreceding.length - 1];
        amount = Math.abs(txnTok.val);
        signedSign = txnTok.sign;
        if (txnTok.explicitDrCr) explicitType = txnTok.explicitDrCr;

        // Column X-position alignment for Debit vs Credit headers
        if (!explicitType && debitColX !== null && creditColX !== null) {
          const distDebit = Math.abs(txnTok.xCenter - debitColX);
          const distCredit = Math.abs(txnTok.xCenter - creditColX);
          if (Math.min(distDebit, distCredit) <= 75 && Math.abs(distDebit - distCredit) >= 12) {
            explicitType = distCredit < distDebit ? 'income' : 'expense';
          }
        }
      } else if (nonZeroTokens.length >= 1) {
        const txnTok = nonZeroTokens[nonZeroTokens.length - 1];
        amount = Math.abs(txnTok.val);
        signedSign = txnTok.sign;
        if (txnTok.explicitDrCr) explicitType = txnTok.explicitDrCr;
      }
    } else if (nonZeroTokens.length === 1) {
      const only = nonZeroTokens[0];
      amount = Math.abs(only.val);
      signedSign = only.sign;
      if (only.explicitDrCr) explicitType = only.explicitDrCr;
      if (!explicitType && debitColX !== null && creditColX !== null) {
        const distDebit = Math.abs(only.xCenter - debitColX);
        const distCredit = Math.abs(only.xCenter - creditColX);
        if (Math.min(distDebit, distCredit) <= 75 && Math.abs(distDebit - distCredit) >= 12) {
          explicitType = distCredit < distDebit ? 'income' : 'expense';
        }
      }
    } else {
      // Fallback regex on the rest of the joined line (for PDFs that output whole lines as 1 chunk)
      const rest = line.slice(dateMatch[0].length).trim();
      const rawMatches = Array.from(rest.matchAll(inlineAmountRegex))
        .map((m) => ({
          raw: m[0].trim(),
          index: m.index ?? 0,
          val: parseCurrencyNumber(m[0]),
          sign: hasExplicitSign(m[0]),
        }))
        .filter(
          (m) =>
            m.val !== null &&
            (m.raw.includes('.') || m.raw.includes(',') || /[₹$€£¥]/.test(m.raw))
        );

      if (rawMatches.length >= 2) {
        const lastMatch = rawMatches[rawMatches.length - 1];
        const txnMatch = [...rawMatches.slice(0, -1)].reverse().find((m) => Math.abs(m.val!) > 0);
        if (txnMatch) {
          balance = round2(lastMatch.val!);
          amount = Math.abs(txnMatch.val!);
          signedSign = txnMatch.sign;
          if (/\bCR\.?\b/i.test(txnMatch.raw)) explicitType = 'income';
          else if (/\bDR\.?\b/i.test(txnMatch.raw)) explicitType = 'expense';
          rawDesc = rest.slice(0, txnMatch.index).trim() || rawDesc;
        }
      } else if (rawMatches.length === 1 && Math.abs(rawMatches[0].val!) > 0) {
        const only = rawMatches[0];
        amount = Math.abs(only.val!);
        signedSign = only.sign;
        if (/\bCR\.?\b/i.test(only.raw)) explicitType = 'income';
        else if (/\bDR\.?\b/i.test(only.raw)) explicitType = 'expense';
        rawDesc = rest.slice(0, only.index).trim() || rawDesc;
      }
    }

    if (!Number.isFinite(amount) || amount <= 0) continue;

    // Clean out standalone CR/DR tokens from narration
    const cleanedRawDesc = rawDesc.replace(/\b(CR|DR)\b/gi, '').replace(/\s+/g, ' ').trim();

    candidates.push({
      idSeed: `pdf_${i}`,
      originalIndex: i,
      dateKey,
      rawDesc: cleanedRawDesc || 'Bank Transaction',
      amount: round2(amount),
      explicitType,
      signedSign,
      balance,
      rawLine: line,
    });
  }

  return { candidates, explicitOpeningBalance, explicitClosingBalance };
}

// ============================================================================
// COMPARISON INSIGHT BUILDER (DETERMINISTIC + OPTIONAL GEMINI POLISH)
// ============================================================================

function formatMoneySimple(currency: string, val: number): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  } catch {
    return `${currency || 'INR'} ${Math.round(val)}`;
  }
}

export function buildDeterministicComparisonInsight(params: {
  current: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
    topCategories: CategorySpendItem[];
  };
  previous?: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
  } | null;
  currency: string;
}): string {
  const { current, previous, currency } = params;
  const topCat = current.topCategories[0];
  const topCatSentence = topCat
    ? ` Your top category was ${topCat.category} (${formatMoneySimple(currency, topCat.amount)}, ${topCat.pct}% of spending).`
    : '';

  if (previous && (previous.totalIncome > 0 || previous.totalExpenses > 0)) {
    const savedDiff = current.netSaved - previous.netSaved;
    const rateDiff = current.savingsRatePct - previous.savingsRatePct;
    const direction = savedDiff >= 0 ? 'more' : 'less';
    const rateNote =
      rateDiff === 0
        ? `holding steady at ${current.savingsRatePct}%`
        : rateDiff > 0
          ? `up +${rateDiff} pts to ${current.savingsRatePct}%`
          : `down ${Math.abs(rateDiff)} pts to ${current.savingsRatePct}%`;

    return `You saved ${formatMoneySimple(currency, Math.abs(savedDiff))} ${direction} than ${previous.monthKey}, with your savings rate ${rateNote}.${topCatSentence}`;
  }

  if (current.totalIncome <= 0) {
    return `Logged ${formatMoneySimple(currency, current.totalExpenses)} in expenses across this statement.${topCatSentence} Your monthly snapshot is saved to unlock automatic month-over-month comparisons next month.`;
  }

  if (current.netSaved >= 0) {
    return `You saved ${formatMoneySimple(currency, current.netSaved)} (${current.savingsRatePct}% of income) this month.${topCatSentence} Upload next month's statement to track your month-over-month momentum.`;
  }

  return `Expenses exceeded income by ${formatMoneySimple(currency, Math.abs(current.netSaved))} this month.${topCatSentence} Reviewing recurring bills or setting a category limit in Budgets & Savings can help bring next month back into surplus.`;
}

export async function generateAiComparisonInsight(params: {
  current: MonthlyMoneyReview;
  previous?: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
  } | null;
  currency: string;
}): Promise<string> {
  const fallback = buildDeterministicComparisonInsight(params);
  const { apiKey } = resolveClientGeminiKey();
  if (!apiKey) return fallback;

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      'Write ONE concise, supportive 2-sentence monthly personal finance savings insight (max 240 characters).',
      'Use ONLY these exact numbers (do not invent any figures):',
      JSON.stringify({
        currency: params.currency,
        thisMonth: {
          month: params.current.monthKey,
          income: params.current.totalCredits,
          expenses: params.current.totalDebits,
          netSaved: params.current.netSavings,
          savingsRatePct: params.current.savingsRate,
          topCategories: params.current.categories.slice(0, 3),
          biggestExpense: params.current.biggestExpense,
        },
        previousMonth: params.previous || null,
      }),
      'Return plain text only (no markdown, no bullets).',
    ].join('\n');

    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    const text = (res.text || '').trim().replace(/^["']|["']$/g, '');
    return text ? text.slice(0, 340) : fallback;
  } catch {
    return fallback;
  }
}

// ============================================================================
// MAIN CLIENT-SIDE STATEMENT PARSER ENTRYPOINT
// ============================================================================

export function summarizeStatementTransactions(params: {
  transactions: ParsedStatementTx[];
  fileName: string;
  fallbackMonthKey: string;
  openingBalance?: number | null;
  closingBalance?: number | null;
  expectedClosingBalance?: number | null;
  reconciled?: boolean | null;
  reconciliationDiff?: number;
  previousMonthSnapshot?: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
  } | null;
  currency: string;
}): MonthlyMoneyReview {
  const {
    transactions,
    fileName,
    fallbackMonthKey,
    openingBalance = null,
    closingBalance = null,
    expectedClosingBalance = null,
    reconciled = null,
    reconciliationDiff = 0,
    previousMonthSnapshot,
    currency,
  } = params;

  // Detect dominant YYYY-MM month from parsed transactions
  const monthCounts = new Map<string, number>();
  for (const tx of transactions) {
    const mk = tx.dateKey.slice(0, 7);
    monthCounts.set(mk, (monthCounts.get(mk) || 0) + 1);
  }
  const detectedMonth =
    Array.from(monthCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || fallbackMonthKey;

  let totalCredits = 0;
  let totalDebits = 0;
  let creditCount = 0;
  let debitCount = 0;

  const catMap = new Map<string, { amount: number; count: number }>();
  let biggestExpense: BiggestExpenseItem | null = null;

  // Ensure every single transaction has a valid normalized category (never dropped)
  const normalizedTxs: ParsedStatementTx[] = transactions.map((tx) => {
    const safeAmount = round2(Math.abs(tx.amount));
    if (tx.type === 'income') {
      const cat = String(tx.category || '').trim() || 'Other';
      totalCredits += safeAmount;
      creditCount += 1;
      return { ...tx, amount: safeAmount, category: cat };
    }

    const cat = String(tx.category || '').trim() || UNCATEGORIZED_EXPENSE_LABEL;
    totalDebits += safeAmount;
    debitCount += 1;

    const cur = catMap.get(cat) || { amount: 0, count: 0 };
    cur.amount += safeAmount;
    cur.count += 1;
    catMap.set(cat, cur);

    if (!biggestExpense || safeAmount > biggestExpense.amount) {
      biggestExpense = {
        title: tx.title,
        amount: safeAmount,
        dateKey: tx.dateKey,
        category: cat,
      };
    }
    return { ...tx, amount: safeAmount, category: cat };
  });

  totalCredits = round2(totalCredits);
  totalDebits = round2(totalDebits);
  const netSavings = round2(totalCredits - totalDebits);
  const savingsRate = totalCredits > 0 ? Math.round((netSavings / totalCredits) * 100) : 0;

  // Build FULL category breakdown covering 100% of debits (never truncated)
  const categories: CategorySpendItem[] = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      amount: round2(info.amount),
      count: info.count,
      pct: totalDebits > 0 ? Math.round((info.amount / totalDebits) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Invariant check: sum(category.count) === debitCount and sum(category.amount) === totalDebits
  const catCountSum = categories.reduce((s, c) => s + c.count, 0);
  const catAmountSum = round2(categories.reduce((s, c) => s + c.amount, 0));
  if (catCountSum !== debitCount || Math.abs(catAmountSum - totalDebits) > 0.05) {
    const missingCount = Math.max(0, debitCount - catCountSum);
    const missingAmount = round2(totalDebits - catAmountSum);
    if (missingCount > 0 || Math.abs(missingAmount) > 0.01) {
      const existingOther = categories.find((c) => c.category === UNCATEGORIZED_EXPENSE_LABEL);
      if (existingOther) {
        existingOther.count += missingCount;
        existingOther.amount = round2(existingOther.amount + missingAmount);
        existingOther.pct =
          totalDebits > 0 ? Math.round((existingOther.amount / totalDebits) * 100) : 0;
      } else {
        categories.push({
          category: UNCATEGORIZED_EXPENSE_LABEL,
          count: missingCount,
          amount: missingAmount,
          pct: totalDebits > 0 ? Math.round((missingAmount / totalDebits) * 100) : 0,
        });
      }
    }
  }

  const comparisonInsight = buildDeterministicComparisonInsight({
    current: {
      monthKey: detectedMonth,
      totalIncome: totalCredits,
      totalExpenses: totalDebits,
      netSaved: netSavings,
      savingsRatePct: savingsRate,
      topCategories: categories,
    },
    previous: previousMonthSnapshot,
    currency,
  });

  const now = Date.now();
  return {
    monthKey: detectedMonth,
    fileName,
    uploadedAt: now,
    openingBalance,
    closingBalance,
    expectedClosingBalance,
    reconciled,
    reconciliationDiff,
    totalIncome: totalCredits,
    totalCredits,
    totalExpenses: totalDebits,
    totalDebits,
    netSaved: netSavings,
    netSavings,
    savingsRatePct: savingsRate,
    savingsRate,
    categories,
    topCategories: categories,
    biggestExpense,
    transactionCount: normalizedTxs.length,
    incomeCount: creditCount,
    creditCount,
    expenseCount: debitCount,
    debitCount,
    transactions: sanitizeTransactionsForStorage(normalizedTxs),
    comparisonInsight,
    updatedAt: now,
  };
}

export async function parseBankStatementFile(params: {
  file: File;
  fallbackMonthKey: string;
  previousMonthSnapshot?: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
  } | null;
  currency: string;
}): Promise<ParsedStatementResult> {
  const { file, fallbackMonthKey, previousMonthSnapshot, currency } = params;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  let extracted: ExtractedStatementData = {
    candidates: [],
    explicitOpeningBalance: null,
    explicitClosingBalance: null,
  };
  let parserNote: string | undefined;

  if (ext === 'csv' || file.type === 'text/csv') {
    const text = await file.text();
    const Papa = (await import('papaparse')).default;
    const res = Papa.parse<string[]>(text, { skipEmptyLines: true });
    extracted = extractTableStatementData(res.data || []);
  } else if (
    ext === 'xlsx' ||
    ext === 'xls' ||
    file.type.includes('spreadsheet') ||
    file.type.includes('excel')
  ) {
    const buf = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const wb = XLSX.read(buf, { type: 'array' });
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: true,
        defval: '',
      });
      const candidate = extractTableStatementData(rows);
      if (candidate.candidates.length > extracted.candidates.length) {
        extracted = candidate;
      }
    }
  } else if (ext === 'pdf' || file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    const visualLines = await extractPdfVisualLinesLocally(buf);
    extracted = extractPdfStatementData(visualLines);
    if (extracted.candidates.length === 0) {
      parserNote =
        'No tabular rows were detected in this PDF. Try exporting your bank statement as CSV or Excel (.xlsx) for 100% accuracy.';
    }
  } else {
    throw new Error(
      'Unsupported file format. Please upload a CSV, Excel (.xlsx/.xls), or PDF statement.'
    );
  }

  const resolved = resolveDirectionsAndReconcile(extracted);

  if (resolved.transactions.length === 0) {
    throw new Error(
      parserNote ||
        'Could not detect dated transaction rows in this file. Ensure it includes Date, Description, and Debit/Credit or Amount columns.'
    );
  }

  const review = summarizeStatementTransactions({
    transactions: resolved.transactions,
    fileName: file.name,
    fallbackMonthKey,
    openingBalance: resolved.openingBalance,
    closingBalance: resolved.closingBalance,
    expectedClosingBalance: resolved.expectedClosingBalance,
    reconciled: resolved.reconciled,
    reconciliationDiff: resolved.reconciliationDiff,
    previousMonthSnapshot,
    currency,
  });

  return { review, transactions: review.transactions, parserNote };
}

/**
 * Checks whether a parsed statement transaction already appears in the user's My Money ledger
 * (matching same date + amount within 0.05 + overlapping title tokens).
 */
export function isLikelyDuplicateTransaction(
  parsed: ParsedStatementTx,
  existingTransactions: FinancialTransaction[]
): boolean {
  const normParsedTitle = parsed.title.toLowerCase().replace(/[^a-z0-9]/g, '');
  return existingTransactions.some((ex) => {
    if (ex.type !== parsed.type) return false;
    if (ex.dateKey !== parsed.dateKey) return false;
    if (Math.abs(ex.amount - parsed.amount) > 0.05) return false;
    const normExTitle = ex.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normExTitle || !normParsedTitle) return true;
    return (
      normExTitle === normParsedTitle ||
      normExTitle.includes(normParsedTitle.slice(0, 6)) ||
      normParsedTitle.includes(normExTitle.slice(0, 6))
    );
  });
}

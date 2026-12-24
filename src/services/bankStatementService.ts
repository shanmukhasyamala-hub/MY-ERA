import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { resolveClientGeminiKey } from './geminiService';
import type { FinancialTransaction, PaymentMethod, TransactionType } from '../types';

export interface ParsedStatementTx {
  id: string;
  dateKey: string; // YYYY-MM-DD
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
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
  totalIncome: number;
  totalExpenses: number;
  netSaved: number;
  savingsRatePct: number;
  topCategories: CategorySpendItem[];
  biggestExpense: BiggestExpenseItem | null;
  transactionCount: number;
  incomeCount: number;
  expenseCount: number;
  comparisonInsight: string;
  updatedAt: number;
}

export interface ParsedStatementResult {
  review: MonthlyMoneyReview;
  transactions: ParsedStatementTx[];
  parserNote?: string;
}

// ============================================================================
// LOCAL + FIRESTORE PERSISTENCE (`users/{uid}/moneyReviews/{YYYY-MM}`)
// ============================================================================

function reviewsLocalKey(uid: string): string {
  return `my_era_money_reviews_v1_${uid}`;
}

export function loadMoneyReviewsLocal(uid: string): MonthlyMoneyReview[] {
  try {
    const raw = window.localStorage.getItem(reviewsLocalKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as MonthlyMoneyReview[]).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    );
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
      const data = docSnap.data() as Partial<MonthlyMoneyReview> | undefined;
      if (!data || typeof data.monthKey !== 'string') return;
      const existing = remoteMap.get(data.monthKey);
      const remoteUpdated = Number(data.updatedAt) || 0;
      if (!existing || remoteUpdated >= existing.updatedAt) {
        remoteMap.set(data.monthKey, {
          monthKey: data.monthKey,
          fileName: String(data.fileName || 'Bank Statement'),
          totalIncome: Number(data.totalIncome) || 0,
          totalExpenses: Number(data.totalExpenses) || 0,
          netSaved: Number(data.netSaved) || 0,
          savingsRatePct: Number(data.savingsRatePct) || 0,
          topCategories: Array.isArray(data.topCategories) ? data.topCategories : [],
          biggestExpense: data.biggestExpense || null,
          transactionCount: Number(data.transactionCount) || 0,
          incomeCount: Number(data.incomeCount) || 0,
          expenseCount: Number(data.expenseCount) || 0,
          comparisonInsight: String(data.comparisonInsight || ''),
          updatedAt: remoteUpdated || Date.now(),
        });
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
  const current = loadMoneyReviewsLocal(uid);
  const next = [
    review,
    ...current.filter((r) => r.monthKey !== review.monthKey),
  ].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  saveMoneyReviewsLocal(uid, next);

  try {
    await setDoc(
      doc(db, 'users', uid, 'moneyReviews', review.monthKey),
      {
        ...review,
        uid,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch {
    // Local snapshot is already saved safely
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

  // DD/MM/YYYY or MM/DD/YYYY (prefer DD/MM/YYYY if first > 12, else default DD/MM/YYYY for global/Indian statements)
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
  if (!str || str === '-' || str === '--' || str.toLowerCase() === 'nil') return null;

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
  const lower = title.toLowerCase();

  if (type === 'income') {
    if (/\b(salary|payroll|stipend|wages|employer)\b/.test(lower)) return 'Salary';
    if (/\b(freelance|client|consulting|upwork|fiverr|invoice|payout)\b/.test(lower)) return 'Freelance';
    if (/\b(dividend|interest|mutual fund|sip|stock|zerodha|groww|return)\b/.test(lower)) return 'Investments';
    if (/\b(refund|cashback|reversal|rev-|cbk)\b/.test(lower)) return 'Refund';
    if (/\b(allowance|pocket|parent|mom|dad)\b/.test(lower)) return 'Allowance';
    if (/\b(gift|bonus|prize|reward)\b/.test(lower)) return 'Gift';
    return 'Other';
  }

  if (
    /\b(swiggy|zomato|ubereats|doordash|starbucks|cafe|coffee|restaurant|pizza|burger|bakery|blinkit|zepto|instamart|bigbasket|dmart|grocery|supermarket|mcdonald|kfc|domino|food|dining|canteen|mess|chai)\b/.test(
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
    /\b(udemy|coursera|edx|college|university|tuition|exam|book|stationery|library|kindle|course|coaching|school|fee)\b/.test(
      lower
    )
  ) {
    return 'Study';
  }
  return 'Other';
}

function cleanMerchantTitle(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/^(UPI\/DR\/|UPI\/CR\/|UPI-|POS |NEFT-|IMPS-|ACH-)/i, '')
    .trim();
  return (cleaned || 'Bank Transaction').slice(0, 100);
}

// ============================================================================
// TABLE / ROW NORMALIZER FOR CSV & EXCEL
// ============================================================================

function findHeaderRowIndex(rows: unknown[][]): number {
  const maxScan = Math.min(rows.length, 25);
  for (let i = 0; i < maxScan; i += 1) {
    const cells = (rows[i] || []).map((c) => String(c ?? '').trim().toLowerCase());
    const joined = cells.join(' ');
    const hasDate = cells.some((c) => /\b(date|txn|value\s*dt|posted)\b/.test(c));
    const hasAmount =
      /\b(debit|withdrawal|credit|deposit|amount|dr|cr|value)\b/.test(joined);
    if (hasDate && hasAmount) return i;
  }
  return 0;
}

function normalizeRowsToTransactions(rows: unknown[][]): ParsedStatementTx[] {
  if (rows.length < 2) return [];
  const headerIdx = findHeaderRowIndex(rows);
  const headers = (rows[headerIdx] || []).map((h) => String(h ?? '').trim().toLowerCase());

  const findCol = (patterns: RegExp[]): number =>
    headers.findIndex((h) => patterns.some((p) => p.test(h)));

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
  const debitCol = findCol([
    /debit/,
    /withdrawal/,
    /withdraw/,
    /\bdr\b/,
    /paid\s*out/,
    /outflow/,
  ]);
  const creditCol = findCol([
    /credit/,
    /deposit/,
    /\bcr\b/,
    /paid\s*in/,
    /inflow/,
  ]);
  const amountCol = findCol([/amount/, /amt/, /value/, /total/]);
  const typeCol = findCol([/dr\s*\/\s*cr/, /cr\s*\/\s*dr/, /\btype\b/, /indicator/]);

  // Fallback heuristics if headers were missing/unusual
  if (dateCol < 0) dateCol = 0;
  if (descCol < 0) descCol = dateCol === 0 ? 1 : 0;

  const parsed: ParsedStatementTx[] = [];

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    const dateKey = parseStatementDate(row[dateCol]);
    if (!dateKey) continue;

    const rawDesc = String(row[descCol] ?? '').trim();
    const descLower = rawDesc.toLowerCase();
    if (
      descLower.includes('opening balance') ||
      descLower.includes('closing balance') ||
      descLower.includes('balance b/f') ||
      descLower.includes('balance c/f')
    ) {
      continue;
    }

    let amount = 0;
    let type: TransactionType = 'expense';

    const debitVal = debitCol >= 0 ? parseCurrencyNumber(row[debitCol]) : null;
    const creditVal = creditCol >= 0 ? parseCurrencyNumber(row[creditCol]) : null;

    if (debitVal !== null && Math.abs(debitVal) > 0 && (!creditVal || Math.abs(creditVal) === 0)) {
      amount = Math.abs(debitVal);
      type = 'expense';
    } else if (creditVal !== null && Math.abs(creditVal) > 0 && (!debitVal || Math.abs(debitVal) === 0)) {
      amount = Math.abs(creditVal);
      type = 'income';
    } else if (amountCol >= 0) {
      const amtRaw = String(row[amountCol] ?? '');
      const amtVal = parseCurrencyNumber(row[amountCol]);
      if (amtVal === null || amtVal === 0) continue;
      amount = Math.abs(amtVal);

      const typeCell = typeCol >= 0 ? String(row[typeCol] ?? '').trim().toLowerCase() : '';
      if (
        typeCell === 'cr' ||
        typeCell.includes('credit') ||
        typeCell.includes('deposit') ||
        /\bcr\b/i.test(amtRaw)
      ) {
        type = 'income';
      } else if (
        typeCell === 'dr' ||
        typeCell.includes('debit') ||
        typeCell.includes('withdraw') ||
        /\bdr\b/i.test(amtRaw) ||
        amtVal < 0
      ) {
        type = 'expense';
      } else {
        // Positive unsigned amount without Dr/Cr column: treat salary/credit/deposit keywords as income
        type =
          /\b(salary|credit|deposit|refund|interest|dividend|received|cr\/)\b/i.test(rawDesc)
            ? 'income'
            : 'expense';
      }
    } else {
      continue;
    }

    if (!Number.isFinite(amount) || amount <= 0) continue;

    const title = cleanMerchantTitle(rawDesc);
    parsed.push({
      id: `stmt_${r}_${dateKey}_${Math.round(amount * 100)}`,
      dateKey,
      title,
      amount: Math.round(amount * 100) / 100,
      type,
      category: autoCategorizeTransaction(title, type),
      paymentMethod: detectPaymentMethod(rawDesc),
    });
  }

  return parsed;
}

// ============================================================================
// PDF LINE EXTRACTOR (100% LOCAL VIA LAZY pdfjs-dist + OPTIONAL GEMINI FALLBACK)
// ============================================================================

async function extractPdfLinesLocally(arrayBuffer: ArrayBuffer): Promise<string[]> {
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
  const lines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Group text fragments by rounded Y coordinate into visual lines
    const lineBuckets = new Map<number, Array<{ x: number; text: string }>>();
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = Math.round((transform?.[5] ?? 0) / 3) * 3;
      const arr = lineBuckets.get(y) || [];
      arr.push({ x, text: item.str.trim() });
      lineBuckets.set(y, arr);
    }

    const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const parts = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      const joined = parts.map((p) => p.text).join('  ').trim();
      if (joined) lines.push(joined);
    }
  }

  return lines;
}

function parseTransactionsFromPdfLines(lines: string[]): ParsedStatementTx[] {
  const datePrefixRegex =
    /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[\s\-/]+[A-Za-z]{3,9}[\s\-/,]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4})\b/;
  const amountRegex = /(?:[₹$€£]\s*)?[+-]?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?(?:\s*(?:CR|DR))?/gi;

  const txs: ParsedStatementTx[] = [];
  let prevBalance: number | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const dateMatch = line.match(datePrefixRegex);
    if (!dateMatch) continue;

    const dateKey = parseStatementDate(dateMatch[1]);
    if (!dateKey) continue;

    const rest = line.slice(dateMatch[0].length).trim();
    const restLower = rest.toLowerCase();
    if (
      restLower.includes('opening balance') ||
      restLower.includes('closing balance') ||
      restLower.includes('statement summary')
    ) {
      const nums = (rest.match(amountRegex) || [])
        .map((s) => parseCurrencyNumber(s))
        .filter((n): n is number => n !== null);
      if (nums.length > 0) prevBalance = nums[nums.length - 1];
      continue;
    }

    // Find monetary amounts (prefer numbers with decimals or >= 2 digits at end of line)
    const rawMatches = Array.from(rest.matchAll(amountRegex))
      .map((m) => ({
        raw: m[0].trim(),
        index: m.index ?? 0,
        val: parseCurrencyNumber(m[0]),
      }))
      .filter((m) => m.val !== null && Math.abs(m.val) > 0 && (m.raw.includes('.') || m.raw.includes(',') || Math.abs(m.val) >= 10));

    if (rawMatches.length === 0) continue;

    let amount = 0;
    let type: TransactionType = 'expense';
    let firstAmountIdx = rawMatches[0].index;

    if (rawMatches.length >= 2) {
      // Often: [txnAmount, closingBalance] or [debit, credit, balance]
      const lastVal = rawMatches[rawMatches.length - 1].val!;
      const txnMatch = rawMatches[rawMatches.length - 2];
      amount = Math.abs(txnMatch.val!);
      firstAmountIdx = Math.min(firstAmountIdx, txnMatch.index);

      if (/\bCR\b/i.test(txnMatch.raw) || /\b(credit|cr\/|deposit|salary|refund|interest|received)\b/i.test(rest)) {
        type = 'income';
      } else if (/\bDR\b/i.test(txnMatch.raw) || txnMatch.val! < 0) {
        type = 'expense';
      } else if (prevBalance !== null && Math.abs(lastVal - prevBalance) > 0.01) {
        type = lastVal > prevBalance ? 'income' : 'expense';
      } else {
        type = 'expense';
      }
      prevBalance = lastVal;
    } else {
      const only = rawMatches[0];
      amount = Math.abs(only.val!);
      if (/\bCR\b/i.test(only.raw) || /\b(credit|cr\/|deposit|salary|refund|interest|received)\b/i.test(rest)) {
        type = 'income';
      } else {
        type = 'expense';
      }
    }

    if (!Number.isFinite(amount) || amount <= 0) continue;

    const rawDesc = rest.slice(0, firstAmountIdx).trim() || rest.slice(0, 60).trim();
    const title = cleanMerchantTitle(rawDesc);

    txs.push({
      id: `pdf_${i}_${dateKey}_${Math.round(amount * 100)}`,
      dateKey,
      title,
      amount: Math.round(amount * 100) / 100,
      type,
      category: autoCategorizeTransaction(title, type),
      paymentMethod: detectPaymentMethod(rawDesc),
      rawLine: line,
    });
  }

  return txs;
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
    return `Logged ${formatMoneySimple(currency, current.totalExpenses)} in expenses across this statement.${topCatSentence} Save this monthly snapshot to unlock automatic month-over-month savings comparisons next month!`;
  }

  if (current.netSaved >= 0) {
    return `You saved ${formatMoneySimple(currency, current.netSaved)} (${current.savingsRatePct}% of income) this month.${topCatSentence} Save this snapshot to compare your momentum against next month.`;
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
          income: params.current.totalIncome,
          expenses: params.current.totalExpenses,
          netSaved: params.current.netSaved,
          savingsRatePct: params.current.savingsRatePct,
          topCategories: params.current.topCategories.slice(0, 3),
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
  previousMonthSnapshot?: {
    monthKey: string;
    totalIncome: number;
    totalExpenses: number;
    netSaved: number;
    savingsRatePct: number;
  } | null;
  currency: string;
}): MonthlyMoneyReview {
  const { transactions, fileName, fallbackMonthKey, previousMonthSnapshot, currency } = params;

  // Detect dominant YYYY-MM month from parsed transactions
  const monthCounts = new Map<string, number>();
  for (const tx of transactions) {
    const mk = tx.dateKey.slice(0, 7);
    monthCounts.set(mk, (monthCounts.get(mk) || 0) + 1);
  }
  const detectedMonth =
    Array.from(monthCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || fallbackMonthKey;

  let totalIncome = 0;
  let totalExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  const catMap = new Map<string, { amount: number; count: number }>();
  let biggestExpense: BiggestExpenseItem | null = null;

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      incomeCount += 1;
    } else {
      totalExpenses += tx.amount;
      expenseCount += 1;
      const cur = catMap.get(tx.category) || { amount: 0, count: 0 };
      cur.amount += tx.amount;
      cur.count += 1;
      catMap.set(tx.category, cur);

      if (!biggestExpense || tx.amount > biggestExpense.amount) {
        biggestExpense = {
          title: tx.title,
          amount: tx.amount,
          dateKey: tx.dateKey,
          category: tx.category,
        };
      }
    }
  }

  totalIncome = Math.round(totalIncome * 100) / 100;
  totalExpenses = Math.round(totalExpenses * 100) / 100;
  const netSaved = Math.round((totalIncome - totalExpenses) * 100) / 100;
  const savingsRatePct =
    totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : 0;

  const topCategories: CategorySpendItem[] = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      amount: Math.round(info.amount * 100) / 100,
      count: info.count,
      pct: totalExpenses > 0 ? Math.round((info.amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const comparisonInsight = buildDeterministicComparisonInsight({
    current: {
      monthKey: detectedMonth,
      totalIncome,
      totalExpenses,
      netSaved,
      savingsRatePct,
      topCategories,
    },
    previous: previousMonthSnapshot,
    currency,
  });

  return {
    monthKey: detectedMonth,
    fileName,
    totalIncome,
    totalExpenses,
    netSaved,
    savingsRatePct,
    topCategories,
    biggestExpense,
    transactionCount: transactions.length,
    incomeCount,
    expenseCount,
    comparisonInsight,
    updatedAt: Date.now(),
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
  let transactions: ParsedStatementTx[] = [];
  let parserNote: string | undefined;

  if (ext === 'csv' || file.type === 'text/csv') {
    const text = await file.text();
    const Papa = (await import('papaparse')).default;
    const res = Papa.parse<string[]>(text, { skipEmptyLines: true });
    transactions = normalizeRowsToTransactions(res.data || []);
  } else if (ext === 'xlsx' || ext === 'xls' || file.type.includes('spreadsheet') || file.type.includes('excel')) {
    const buf = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const wb = XLSX.read(buf, { type: 'array' });
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      const candidate = normalizeRowsToTransactions(rows);
      if (candidate.length > transactions.length) {
        transactions = candidate;
      }
    }
  } else if (ext === 'pdf' || file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    const lines = await extractPdfLinesLocally(buf);
    transactions = parseTransactionsFromPdfLines(lines);
    if (transactions.length === 0) {
      parserNote =
        'No tabular rows were detected in this PDF. Try exporting your bank statement as CSV or Excel (.xlsx) for 100% accuracy.';
    }
  } else {
    throw new Error('Unsupported file format. Please upload a CSV, Excel (.xlsx/.xls), or PDF statement.');
  }

  if (transactions.length === 0) {
    throw new Error(
      parserNote ||
        'Could not detect dated transaction rows in this file. Ensure it includes Date, Description, and Debit/Credit or Amount columns.'
    );
  }

  // Sort newest first
  transactions.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const review = summarizeStatementTransactions({
    transactions,
    fileName: file.name,
    fallbackMonthKey,
    previousMonthSnapshot,
    currency,
  });

  return { review, transactions, parserNote };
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

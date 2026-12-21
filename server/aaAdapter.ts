import crypto from 'node:crypto';
import net from 'node:net';

export type AaConsentStatus =
  | 'pending'
  | 'active'
  | 'paused'
  | 'revoked'
  | 'expired'
  | 'not-configured';

export interface AaSupportedProvider {
  id: string;
  name: string;
  handleSuffix: string;
  role: string;
}

export interface AaProviderPublicConfig {
  configured: boolean;
  mode: 'aa-live' | 'manual-only';
  providerId: string;
  providerName: string;
  redirectUriConfigured: boolean;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  supportedProviders: AaSupportedProvider[];
  securityGuarantees: string[];
}

export interface AaConsentInitInput {
  uid: string;
  aaHandle: string;
  dataFrom: string;
  dataTo: string;
  purpose?: string;
}

export interface AaConsentInitResult {
  consentId: string;
  consentStatus: AaConsentStatus;
  redirectUrl: string;
  state: string;
  providerId: string;
  providerName: string;
  expiresAtIso: string;
}

export interface AaCallbackResult {
  uid: string;
  consentId: string;
  consentStatus: AaConsentStatus;
  aaHandle: string;
  institutionName: string;
  maskedAccountNumber: string;
}

export interface AaConsentStatusResult {
  consentId: string;
  consentStatus: AaConsentStatus;
  institutionName?: string;
  maskedAccountNumber?: string;
  checkedAtIso: string;
}

export interface NormalizedAaTransaction {
  externalRef: string;
  connectionId: string;
  type: 'income' | 'expense';
  title: string;
  amount: number;
  category: string;
  dateKey: string;
  monthKey: string;
  paymentMethod: 'upi' | 'card' | 'bank-transfer' | 'cash' | 'auto-debit' | 'other';
  source: 'aa-sync';
  notes: string;
}

export interface AaSyncResult {
  consentId: string;
  syncedAtIso: string;
  institutionName?: string;
  maskedAccountNumber?: string;
  transactions: NormalizedAaTransaction[];
}

export interface AaRevokeResult {
  consentId: string;
  revoked: boolean;
  remoteRevoked: boolean;
  revokedAtIso: string;
  message: string;
}

export interface AccountAggregatorAdapter {
  getProviderConfig(): AaProviderPublicConfig;
  isConfigured(): boolean;
  initiateConsent(input: AaConsentInitInput): Promise<AaConsentInitResult>;
  verifyAndConsumeCallbackState(state: string, expectedUid?: string): {
    uid: string;
    aaHandle: string;
    consentId: string;
  } | null;
  getConsentStatus(consentId: string): Promise<AaConsentStatusResult>;
  fetchAndNormalizeTransactions(params: {
    consentId: string;
    connectionId: string;
    dataFrom: string;
    dataTo: string;
  }): Promise<AaSyncResult>;
  revokeConsent(consentId: string): Promise<AaRevokeResult>;
}

export class AaNotConfiguredError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'AA_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'AaNotConfiguredError';
  }
}

export class AaValidationError extends Error {
  public readonly statusCode = 400;
  public readonly code = 'AA_VALIDATION_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'AaValidationError';
  }
}

const SUPPORTED_INDIA_AA_PROVIDERS: AaSupportedProvider[] = [
  { id: 'setu-aa', name: 'Setu Account Aggregator (FIU)', handleSuffix: '@onemoney / @anumati / @finvu', role: 'RBI-licensed AA FIU gateway' },
  { id: 'finvu', name: 'Finvu AA', handleSuffix: '@finvu', role: 'RBI-licensed Account Aggregator' },
  { id: 'onemoney', name: 'OneMoney AA', handleSuffix: '@onemoney', role: 'RBI-licensed Account Aggregator' },
  { id: 'anumati', name: 'Perfios Anumati AA', handleSuffix: '@anumati', role: 'RBI-licensed Account Aggregator' },
  { id: 'camsfinserv', name: 'CAMSfinserv AA', handleSuffix: '@camsfinserv', role: 'RBI-licensed Account Aggregator' },
];

const SECURITY_GUARANTEES: string[] = [
  'MY ERA never asks for, transmits, or stores bank passwords, UPI PINs, MPINs, CVVs, or OTPs.',
  'Read-only financial data sharing runs strictly through RBI-regulated Account Aggregator consent artifacts.',
  'No fabricated or mock bank transactions are ever inserted as connected bank records.',
  'You can pause, revoke consent, or disconnect any linked account at any time.',
];

const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  'password',
  'bankpassword',
  'upipin',
  'pin',
  'mpin',
  'otp',
  'cvv',
  'cardnumber',
  'secret',
  'netbankingpassword',
]);

export function assertNoForbiddenCredentialFields(payload: unknown): void {
  if (!payload || typeof payload !== 'object') return;
  const stack: unknown[] = [payload];
  let visited = 0;
  while (stack.length > 0 && visited < 200) {
    const current = stack.pop();
    visited += 1;
    if (!current || typeof current !== 'object') continue;
    for (const [key, val] of Object.entries(current as Record<string, unknown>)) {
      const normalized = key.toLowerCase().replace(/[^a-z]/g, '');
      if (FORBIDDEN_CREDENTIAL_KEYS.has(normalized)) {
        throw new AaValidationError(
          'Banking passwords, UPI PINs, MPINs, CVVs, and OTPs are strictly prohibited and never accepted by MY ERA.'
        );
      }
      if (val && typeof val === 'object') {
        stack.push(val);
      }
    }
  }
}

const AA_HANDLE_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,48}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_CONSENT_ID_REGEX = /^[a-zA-Z0-9._:-]{3,128}$/;

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  }
  if (ipVersion === 6) {
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

function validateProviderBaseUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function mapConsentStatus(raw: unknown): AaConsentStatus {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'active' || s === 'approved') return 'active';
  if (s === 'paused') return 'paused';
  if (s === 'revoked' || s === 'rejected') return 'revoked';
  if (s === 'expired') return 'expired';
  return 'pending';
}

function inferCategoryFromNarration(narration: string, txType: 'income' | 'expense'): string {
  const text = narration.toLowerCase();
  if (txType === 'income') {
    if (text.includes('salary') || text.includes('payroll')) return 'Salary';
    if (text.includes('interest') || text.includes('dividend')) return 'Investments';
    if (text.includes('refund') || text.includes('cashback')) return 'Refunds';
    return 'Income';
  }
  if (/(swiggy|zomato|cafe|coffee|restaurant|dining|bakery|pizza|food|blinkit|zepto|instamart)/.test(text)) {
    return 'Food & Dining';
  }
  if (/(uber|ola|rapido|metro|irctc|fuel|petrol|diesel|fastag|airline|indigo|flight)/.test(text)) {
    return 'Transport';
  }
  if (/(netflix|spotify|youtube|prime|hotstar|apple|icloud|google one|notion|chatgpt|subscription)/.test(text)) {
    return 'Subscriptions';
  }
  if (/(rent|electricity|water|broadband|jio|airtel|vi |bill|bescom|tata power|gas)/.test(text)) {
    return 'Bills & Utilities';
  }
  if (/(pharmacy|hospital|clinic|medplus|apollo|1mg|doctor|lab|health)/.test(text)) {
    return 'Health';
  }
  if (/(amazon|flipkart|myntra|nykaa|ajio|mall|store|mart|decathlon)/.test(text)) {
    return 'Shopping';
  }
  if (/(tuition|college|university|udemy|coursera|books|exam|fee)/.test(text)) {
    return 'Education';
  }
  if (/(sip|mutual fund|zerodha|groww|nps|ppf|rd |fd )/.test(text)) {
    return 'Investments';
  }
  return 'Other';
}

function inferPaymentMethod(modeRaw: string, narration: string): NormalizedAaTransaction['paymentMethod'] {
  const combined = `${modeRaw} ${narration}`.toLowerCase();
  if (combined.includes('upi') || combined.includes('vpa')) return 'upi';
  if (combined.includes('nach') || combined.includes('autopay') || combined.includes('mandate') || combined.includes('si ')) {
    return 'auto-debit';
  }
  if (combined.includes('card') || combined.includes('pos') || combined.includes('visa') || combined.includes('master') || combined.includes('rupay')) {
    return 'card';
  }
  if (combined.includes('neft') || combined.includes('imps') || combined.includes('rtgs') || combined.includes('ft')) {
    return 'bank-transfer';
  }
  if (combined.includes('atm') || combined.includes('cash')) return 'cash';
  return 'other';
}

function normalizeDateKey(raw: unknown): string {
  if (typeof raw === 'string') {
    const match = raw.match(/\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

interface PendingStateRecord {
  uid: string;
  aaHandle: string;
  consentId: string;
  expiresAtMs: number;
}

const STATE_TTL_MS = 15 * 60 * 1000;

/**
 * Sahamati / RBI Account Aggregator FIU REST adapter.
 * Connects ONLY when valid HTTPS server-side environment credentials are provisioned.
 * Never fabricates transactions or stores banking passwords/PINs/OTPs.
 */
export class SahamatiRestAccountAggregatorAdapter implements AccountAggregatorAdapter {
  private readonly pendingStates = new Map<string, PendingStateRecord>();

  private getEnvSnapshot() {
    const providerId = clampStr(process.env.AA_PROVIDER_ID, 48, 'sahamati-aa');
    const providerName = clampStr(process.env.AA_PROVIDER_NAME, 80, 'India Account Aggregator (RBI FIU)');
    const baseUrlRaw = process.env.AA_PROVIDER_BASE_URL || '';
    const baseUrl = validateProviderBaseUrl(baseUrlRaw);
    const clientId = (process.env.AA_CLIENT_ID || '').trim();
    const clientSecret = (process.env.AA_CLIENT_SECRET || '').trim();
    const apiKey = (process.env.AA_API_KEY || '').trim();
    const redirectUri = (process.env.AA_REDIRECT_URI || '').trim();
    const appUrl = (process.env.APP_URL || '').trim();

    const missingEnvVars: string[] = [];
    if (!baseUrl) missingEnvVars.push('AA_PROVIDER_BASE_URL (valid https:// FIU endpoint)');
    if (!clientId) missingEnvVars.push('AA_CLIENT_ID');
    if (!clientSecret && !apiKey) missingEnvVars.push('AA_CLIENT_SECRET (or AA_API_KEY)');

    const resolvedRedirectUri =
      redirectUri || (appUrl ? `${appUrl.replace(/\/+$/, '')}/api/aa/callback` : '');

    return {
      providerId,
      providerName,
      baseUrl,
      clientId,
      clientSecret,
      apiKey,
      redirectUri: resolvedRedirectUri,
      missingEnvVars,
      configured: missingEnvVars.length === 0,
    };
  }

  public isConfigured(): boolean {
    return this.getEnvSnapshot().configured;
  }

  public getProviderConfig(): AaProviderPublicConfig {
    const env = this.getEnvSnapshot();
    return {
      configured: env.configured,
      mode: env.configured ? 'aa-live' : 'manual-only',
      providerId: env.providerId,
      providerName: env.providerName,
      redirectUriConfigured: Boolean(env.redirectUri),
      requiredEnvVars: [
        'AA_PROVIDER_ID',
        'AA_PROVIDER_NAME',
        'AA_PROVIDER_BASE_URL',
        'AA_CLIENT_ID',
        'AA_CLIENT_SECRET',
        'AA_REDIRECT_URI',
      ],
      missingEnvVars: env.missingEnvVars,
      supportedProviders: SUPPORTED_INDIA_AA_PROVIDERS,
      securityGuarantees: SECURITY_GUARANTEES,
    };
  }

  private pruneExpiredStates(): void {
    const now = Date.now();
    for (const [key, rec] of this.pendingStates.entries()) {
      if (rec.expiresAtMs <= now) {
        this.pendingStates.delete(key);
      }
    }
  }

  private buildAuthHeaders(env: ReturnType<SahamatiRestAccountAggregatorAdapter['getEnvSnapshot']>): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-client-id': env.clientId,
    };
    if (env.clientSecret) {
      headers['x-client-secret'] = env.clientSecret;
    }
    if (env.apiKey) {
      headers['x-api-key'] = env.apiKey;
    }
    return headers;
  }

  private async callProviderJson<T>(
    endpointPath: string,
    options: { method: 'GET' | 'POST'; body?: Record<string, unknown> }
  ): Promise<T> {
    const env = this.getEnvSnapshot();
    if (!env.configured || !env.baseUrl) {
      throw new AaNotConfiguredError(
        'No approved India Account Aggregator provider credentials are configured on this server. Manual Finance Mode remains fully available.'
      );
    }

    const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
    const targetUrl = new URL(cleanPath, env.baseUrl);
    if (targetUrl.origin !== env.baseUrl.origin) {
      throw new AaValidationError('Invalid AA provider endpoint path.');
    }

    const response = await fetch(targetUrl.toString(), {
      method: options.method,
      headers: this.buildAuthHeaders(env),
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(15000),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const upstreamMsg = clampStr(
        data.message || data.error || data.detail,
        240,
        `Account Aggregator provider returned HTTP ${response.status}.`
      );
      throw new Error(upstreamMsg);
    }
    return data as T;
  }

  public async initiateConsent(input: AaConsentInitInput): Promise<AaConsentInitResult> {
    const aaHandle = clampStr(input.aaHandle, 100);
    if (!AA_HANDLE_REGEX.test(aaHandle)) {
      throw new AaValidationError(
        'Enter a valid Account Aggregator handle (for example: name@finvu, name@onemoney, or name@anumati).'
      );
    }
    if (!ISO_DATE_REGEX.test(input.dataFrom) || !ISO_DATE_REGEX.test(input.dataTo)) {
      throw new AaValidationError('Consent date range must use YYYY-MM-DD format.');
    }
    if (input.dataFrom > input.dataTo) {
      throw new AaValidationError('Consent start date cannot be after the end date.');
    }

    const env = this.getEnvSnapshot();
    if (!env.configured) {
      throw new AaNotConfiguredError(
        'India Account Aggregator provider credentials are not configured yet. Continue using Manual Finance Mode or configure approved FIU server credentials.'
      );
    }

    this.pruneExpiredStates();
    const state = crypto.randomBytes(24).toString('hex');
    const callbackUrl = env.redirectUri
      ? `${env.redirectUri}${env.redirectUri.includes('?') ? '&' : '?'}state=${encodeURIComponent(state)}`
      : '';

    const upstream = await this.callProviderJson<Record<string, unknown>>('/consents', {
      method: 'POST',
      body: {
        vua: aaHandle,
        dataRange: {
          from: `${input.dataFrom}T00:00:00.000Z`,
          to: `${input.dataTo}T23:59:59.000Z`,
        },
        fiTypes: ['DEPOSIT'],
        fetchType: 'PERIODIC',
        purpose: clampStr(input.purpose, 120, 'Personal Finance Management'),
        redirectUrl: callbackUrl,
      },
    });

    const consentId = clampStr(upstream.id || upstream.consentId, 128);
    const redirectUrl = clampStr(upstream.url || upstream.redirectUrl, 1000);
    if (!consentId || !redirectUrl) {
      throw new Error('AA provider response was missing consentId or redirectUrl.');
    }

    // Validate provider redirect URL is strictly https
    let parsedRedirect: URL;
    try {
      parsedRedirect = new URL(redirectUrl);
    } catch {
      throw new Error('AA provider returned an invalid redirect URL.');
    }
    if (parsedRedirect.protocol !== 'https:') {
      throw new Error('AA provider redirect URL must use HTTPS.');
    }

    const expiresAtMs = Date.now() + STATE_TTL_MS;
    this.pendingStates.set(state, {
      uid: input.uid,
      aaHandle,
      consentId,
      expiresAtMs,
    });

    return {
      consentId,
      consentStatus: mapConsentStatus(upstream.status),
      redirectUrl: parsedRedirect.toString(),
      state,
      providerId: env.providerId,
      providerName: env.providerName,
      expiresAtIso: new Date(expiresAtMs).toISOString(),
    };
  }

  public verifyAndConsumeCallbackState(
    state: string,
    expectedUid?: string
  ): { uid: string; aaHandle: string; consentId: string } | null {
    this.pruneExpiredStates();
    const clean = clampStr(state, 128);
    if (!clean) return null;
    const record = this.pendingStates.get(clean);
    if (!record) return null;
    if (expectedUid && record.uid !== expectedUid) {
      return null;
    }
    this.pendingStates.delete(clean);
    return {
      uid: record.uid,
      aaHandle: record.aaHandle,
      consentId: record.consentId,
    };
  }

  public async getConsentStatus(consentId: string): Promise<AaConsentStatusResult> {
    const cleanId = clampStr(consentId, 128);
    if (!SAFE_CONSENT_ID_REGEX.test(cleanId)) {
      throw new AaValidationError('Invalid consent identifier.');
    }

    const upstream = await this.callProviderJson<Record<string, unknown>>(
      `/consents/${encodeURIComponent(cleanId)}`,
      { method: 'GET' }
    );

    return {
      consentId: cleanId,
      consentStatus: mapConsentStatus(upstream.status),
      institutionName: clampStr(upstream.fipName || upstream.institutionName, 100) || undefined,
      maskedAccountNumber: clampStr(upstream.maskedAccNumber || upstream.maskedAccountNumber, 32) || undefined,
      checkedAtIso: new Date().toISOString(),
    };
  }

  public normalizeTransactions(
    rawRecords: unknown[],
    connectionId: string
  ): NormalizedAaTransaction[] {
    const normalized: NormalizedAaTransaction[] = [];
    const seenRefs = new Set<string>();

    for (let idx = 0; idx < rawRecords.length && normalized.length < 250; idx += 1) {
      const rec = rawRecords[idx];
      if (!rec || typeof rec !== 'object') continue;
      const obj = rec as Record<string, unknown>;

      const rawAmount = Number(obj.amount ?? obj.txnAmount ?? 0);
      if (!Number.isFinite(rawAmount) || rawAmount <= 0) continue;

      const rawType = String(obj.type ?? obj.txnType ?? 'DEBIT').toUpperCase();
      const txType: 'income' | 'expense' =
        rawType === 'CREDIT' || rawType === 'CR' || rawType === 'INCOME' ? 'income' : 'expense';

      const narration = clampStr(
        obj.narration || obj.description || obj.merchant || obj.title,
        120,
        txType === 'income' ? 'Bank Credit' : 'Bank Debit'
      );
      const dateKey = normalizeDateKey(obj.transactionTimestamp || obj.valueDate || obj.date);
      const monthKey = dateKey.slice(0, 7);
      const modeRaw = clampStr(obj.mode || obj.paymentMode, 40);

      const rawRef = clampStr(obj.txnId || obj.reference || obj.id, 128);
      const externalRef =
        rawRef ||
        `aa_${crypto
          .createHash('sha256')
          .update(`${connectionId}|${dateKey}|${rawAmount.toFixed(2)}|${txType}|${narration}`)
          .digest('hex')
          .slice(0, 24)}`;

      if (seenRefs.has(externalRef)) continue;
      seenRefs.add(externalRef);

      normalized.push({
        externalRef,
        connectionId: clampStr(connectionId, 128),
        type: txType,
        title: narration,
        amount: Math.round(rawAmount * 100) / 100,
        category: inferCategoryFromNarration(narration, txType),
        dateKey,
        monthKey,
        paymentMethod: inferPaymentMethod(modeRaw, narration),
        source: 'aa-sync',
        notes: clampStr(obj.reference ? `AA Ref: ${String(obj.reference)}` : 'Synced via India AA', 240),
      });
    }

    return normalized;
  }

  public async fetchAndNormalizeTransactions(params: {
    consentId: string;
    connectionId: string;
    dataFrom: string;
    dataTo: string;
  }): Promise<AaSyncResult> {
    const cleanConsentId = clampStr(params.consentId, 128);
    if (!SAFE_CONSENT_ID_REGEX.test(cleanConsentId)) {
      throw new AaValidationError('Invalid consent identifier.');
    }
    if (!ISO_DATE_REGEX.test(params.dataFrom) || !ISO_DATE_REGEX.test(params.dataTo)) {
      throw new AaValidationError('Sync date range must use YYYY-MM-DD format.');
    }

    const upstream = await this.callProviderJson<Record<string, unknown>>('/sessions/fetch', {
      method: 'POST',
      body: {
        consentId: cleanConsentId,
        dataRange: {
          from: `${params.dataFrom}T00:00:00.000Z`,
          to: `${params.dataTo}T23:59:59.000Z`,
        },
      },
    });

    const rawTransactions = Array.isArray(upstream.transactions)
      ? upstream.transactions
      : Array.isArray(upstream.data)
      ? upstream.data
      : [];

    return {
      consentId: cleanConsentId,
      syncedAtIso: new Date().toISOString(),
      institutionName: clampStr(upstream.fipName || upstream.institutionName, 100) || undefined,
      maskedAccountNumber: clampStr(upstream.maskedAccNumber || upstream.maskedAccountNumber, 32) || undefined,
      transactions: this.normalizeTransactions(rawTransactions, params.connectionId),
    };
  }

  public async revokeConsent(consentId: string): Promise<AaRevokeResult> {
    const cleanId = clampStr(consentId, 128);
    if (!SAFE_CONSENT_ID_REGEX.test(cleanId)) {
      throw new AaValidationError('Invalid consent identifier.');
    }

    const nowIso = new Date().toISOString();
    if (!this.isConfigured()) {
      return {
        consentId: cleanId,
        revoked: true,
        remoteRevoked: false,
        revokedAtIso: nowIso,
        message: 'Marked revoked locally. No live AA provider is currently configured on this server.',
      };
    }

    await this.callProviderJson<Record<string, unknown>>(
      `/consents/${encodeURIComponent(cleanId)}/revoke`,
      { method: 'POST', body: { status: 'REVOKED' } }
    );

    return {
      consentId: cleanId,
      revoked: true,
      remoteRevoked: true,
      revokedAtIso: nowIso,
      message: 'Consent revoked with the India Account Aggregator provider.',
    };
  }
}

export const aaAdapter: AccountAggregatorAdapter = new SahamatiRestAccountAggregatorAdapter();

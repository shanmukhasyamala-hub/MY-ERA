import { auth } from './firebase';
import type { AaProviderConfig, BankConsentStatus, PaymentMethod } from '../types';

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to access Account Aggregator services.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : `Account Aggregator request failed (${res.status}).`
    ) as Error & { code?: string; status?: number };
    err.code = typeof data.code === 'string' ? data.code : undefined;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function fetchAaProviderConfig(): Promise<AaProviderConfig> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/aa/config', { method: 'GET', headers });
  return parseResponse<AaProviderConfig>(res);
}

export interface AaConsentInitResponse {
  consentId: string;
  consentStatus: BankConsentStatus;
  redirectUrl: string;
  state: string;
  providerId: string;
  providerName: string;
  expiresAtIso: string;
}

export async function initiateAaConsent(input: {
  aaHandle: string;
  dataFrom: string;
  dataTo: string;
  purpose?: string;
}): Promise<AaConsentInitResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/aa/consent/initiate', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  return parseResponse<AaConsentInitResponse>(res);
}

export interface AaConsentStatusResponse {
  consentId: string;
  consentStatus: BankConsentStatus;
  institutionName?: string;
  maskedAccountNumber?: string;
  checkedAtIso: string;
}

export async function fetchAaConsentStatus(consentId: string): Promise<AaConsentStatusResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/aa/consent/${encodeURIComponent(consentId)}/status`, {
    method: 'GET',
    headers,
  });
  return parseResponse<AaConsentStatusResponse>(res);
}

export interface AaNormalizedTx {
  externalRef: string;
  connectionId: string;
  type: 'income' | 'expense';
  title: string;
  amount: number;
  category: string;
  dateKey: string;
  monthKey: string;
  paymentMethod: PaymentMethod;
  source: 'aa-sync';
  notes: string;
}

export interface AaSyncResponse {
  consentId: string;
  syncedAtIso: string;
  institutionName?: string;
  maskedAccountNumber?: string;
  transactions: AaNormalizedTx[];
}

export async function syncAaTransactions(input: {
  consentId: string;
  connectionId: string;
  dataFrom: string;
  dataTo: string;
}): Promise<AaSyncResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/aa/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  return parseResponse<AaSyncResponse>(res);
}

export interface AaRevokeResponse {
  consentId: string;
  revoked: boolean;
  remoteRevoked: boolean;
  revokedAtIso: string;
  message: string;
}

export async function revokeAaConsent(consentId: string): Promise<AaRevokeResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/aa/consent/${encodeURIComponent(consentId)}/revoke`, {
    method: 'POST',
    headers,
  });
  return parseResponse<AaRevokeResponse>(res);
}

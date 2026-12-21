import type { DecryptedDiaryPayload, DiaryVaultConfig } from '../types';

export const VAULT_PBKDF2_ITERATIONS = 310_000;
const VAULT_CANARY = 'MY_ERA_SECRET_VAULT_V1_AUTHENTICATED';
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function getSubtle(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context (HTTPS required).');
  }
  return window.crypto.subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  window.crypto.getRandomValues(buf);
  return buf;
}

export function generateRecoveryKey(): string {
  // 24 characters from 32-char Crockford-safe alphabet = 120 bits of cryptographic entropy
  const rand = randomBytes(24);
  const chars: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    chars.push(RECOVERY_ALPHABET[rand[i] % RECOVERY_ALPHABET.length]);
  }
  return chars.join('').match(/.{1,4}/g)?.join('-') || chars.join('');
}

export function normalizeRecoveryKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export interface PassphraseStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too Short' | 'Weak (PIN-only)' | 'Moderate' | 'Strong' | 'Vault-Grade';
  isNumericOnly: boolean;
  warning: string;
}

export function evaluatePassphraseStrength(secret: string): PassphraseStrength {
  const trimmed = secret.trim();
  const isNumericOnly = /^\d+$/.test(trimmed);
  if (trimmed.length < 6) {
    return {
      score: 0,
      label: 'Too Short',
      isNumericOnly,
      warning: 'Use at least 6 characters (10+ mixed characters strongly recommended).',
    };
  }
  if (isNumericOnly) {
    return {
      score: 1,
      label: 'Weak (PIN-only)',
      isNumericOnly: true,
      warning:
        'A numeric PIN alone has low entropy and does not provide strong encryption protection—combine letters, numbers, and symbols for a true passphrase.',
    };
  }
  let classes = 0;
  if (/[a-z]/.test(trimmed)) classes += 1;
  if (/[A-Z]/.test(trimmed)) classes += 1;
  if (/\d/.test(trimmed)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(trimmed)) classes += 1;

  if (trimmed.length >= 14 && classes >= 3) {
    return { score: 4, label: 'Vault-Grade', isNumericOnly: false, warning: '' };
  }
  if (trimmed.length >= 10 && classes >= 2) {
    return { score: 3, label: 'Strong', isNumericOnly: false, warning: '' };
  }
  return {
    score: 2,
    label: 'Moderate',
    isNumericOnly: false,
    warning: 'Consider adding more length or symbols for stronger offline resistance.',
  };
}

async function deriveKekFromSecret(
  secret: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptRawWithKey(
  key: CryptoKey,
  plaintext: Uint8Array
): Promise<{ ivBase64: string; ciphertextBase64: string }> {
  const subtle = getSubtle();
  const iv = randomBytes(12);
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(plaintext)
  );
  return {
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(encrypted)),
  };
}

async function decryptRawWithKey(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<Uint8Array> {
  const subtle = getSubtle();
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return new Uint8Array(decrypted);
}

async function importNonExtractableVaultKey(rawKeyBytes: Uint8Array): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.importKey(
    'raw',
    toArrayBuffer(rawKeyBytes),
    { name: 'AES-GCM', length: 256 },
    false, // Non-extractable once unlocked in memory
    ['encrypt', 'decrypt']
  );
}

export interface NewVaultBundle {
  vaultKey: CryptoKey;
  recoveryKeyDisplay: string;
  header: Omit<DiaryVaultConfig, 'id' | 'uid' | 'createdAt' | 'updatedAt'>;
}

/**
 * Initializes a brand-new encrypted Secret Diary vault using envelope encryption:
 * - Random 256-bit AES-GCM Vault Master Key
 * - Wrapped separately by PBKDF2-SHA256(passphrase) and PBKDF2-SHA256(recoveryKey)
 * - Authenticated canary verifier
 */
export async function createVaultCryptoBundle(
  passphrase: string,
  autoLockMinutes = 5
): Promise<NewVaultBundle> {
  if (passphrase.length < 6) {
    throw new Error('Passphrase must be at least 6 characters long.');
  }

  const rawVaultKey = randomBytes(32); // 256-bit random AES-GCM key
  const recoveryKeyDisplay = generateRecoveryKey();
  const normalizedRecovery = normalizeRecoveryKey(recoveryKeyDisplay);

  const passphraseSalt = randomBytes(16);
  const recoverySalt = randomBytes(16);

  const [passphraseKek, recoveryKek, vaultKey] = await Promise.all([
    deriveKekFromSecret(passphrase, passphraseSalt, VAULT_PBKDF2_ITERATIONS),
    deriveKekFromSecret(normalizedRecovery, recoverySalt, VAULT_PBKDF2_ITERATIONS),
    importNonExtractableVaultKey(rawVaultKey),
  ]);

  const [wrappedPass, wrappedRec, verifier] = await Promise.all([
    encryptRawWithKey(passphraseKek, rawVaultKey),
    encryptRawWithKey(recoveryKek, rawVaultKey),
    encryptRawWithKey(vaultKey, new TextEncoder().encode(VAULT_CANARY)),
  ]);

  // Zero out raw key buffer immediately after wrapping
  rawVaultKey.fill(0);

  return {
    vaultKey,
    recoveryKeyDisplay,
    header: {
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations: VAULT_PBKDF2_ITERATIONS,
      passphraseSalt: bytesToBase64(passphraseSalt),
      passphraseIv: wrappedPass.ivBase64,
      wrappedKeyByPassphrase: wrappedPass.ciphertextBase64,
      recoverySalt: bytesToBase64(recoverySalt),
      recoveryIv: wrappedRec.ivBase64,
      wrappedKeyByRecovery: wrappedRec.ciphertextBase64,
      verifierIv: verifier.ivBase64,
      verifierCiphertext: verifier.ciphertextBase64,
      autoLockMinutes: Math.min(60, Math.max(1, Math.round(autoLockMinutes))),
    },
  };
}

async function verifyVaultKey(vaultKey: CryptoKey, config: DiaryVaultConfig): Promise<void> {
  const plainBytes = await decryptRawWithKey(
    vaultKey,
    config.verifierIv,
    config.verifierCiphertext
  );
  const decoded = new TextDecoder().decode(plainBytes);
  if (decoded !== VAULT_CANARY) {
    throw new Error('Vault key verification failed.');
  }
}

export async function unlockVaultWithPassphrase(
  config: DiaryVaultConfig,
  passphrase: string
): Promise<CryptoKey> {
  try {
    const salt = base64ToBytes(config.passphraseSalt);
    const kek = await deriveKekFromSecret(passphrase, salt, config.iterations);
    const rawVaultKey = await decryptRawWithKey(
      kek,
      config.passphraseIv,
      config.wrappedKeyByPassphrase
    );
    const vaultKey = await importNonExtractableVaultKey(rawVaultKey);
    rawVaultKey.fill(0);
    await verifyVaultKey(vaultKey, config);
    return vaultKey;
  } catch {
    throw new Error('Incorrect passphrase. Unable to decrypt your Secret Diary vault.');
  }
}

export async function resetPassphraseWithRecoveryKey(
  config: DiaryVaultConfig,
  recoveryKeyInput: string,
  newPassphrase: string
): Promise<{
  vaultKey: CryptoKey;
  newRecoveryKeyDisplay: string;
  headerUpdates: Pick<
    DiaryVaultConfig,
    | 'iterations'
    | 'passphraseSalt'
    | 'passphraseIv'
    | 'wrappedKeyByPassphrase'
    | 'recoverySalt'
    | 'recoveryIv'
    | 'wrappedKeyByRecovery'
  >;
}> {
  if (newPassphrase.length < 6) {
    throw new Error('New passphrase must be at least 6 characters long.');
  }

  let rawVaultKey: Uint8Array;
  try {
    const recSalt = base64ToBytes(config.recoverySalt);
    const recKek = await deriveKekFromSecret(
      normalizeRecoveryKey(recoveryKeyInput),
      recSalt,
      config.iterations
    );
    rawVaultKey = await decryptRawWithKey(recKek, config.recoveryIv, config.wrappedKeyByRecovery);
  } catch {
    throw new Error('Invalid Recovery Key. Please check all 24 characters and try again.');
  }

  const vaultKey = await importNonExtractableVaultKey(rawVaultKey);
  try {
    await verifyVaultKey(vaultKey, config);
  } catch {
    rawVaultKey.fill(0);
    throw new Error('Recovery Key verification failed.');
  }

  // Rotate passphrase wrapping and issue a fresh recovery key
  const newPassSalt = randomBytes(16);
  const newRecSalt = randomBytes(16);
  const newRecoveryKeyDisplay = generateRecoveryKey();

  const [newPassKek, newRecKek] = await Promise.all([
    deriveKekFromSecret(newPassphrase, newPassSalt, VAULT_PBKDF2_ITERATIONS),
    deriveKekFromSecret(
      normalizeRecoveryKey(newRecoveryKeyDisplay),
      newRecSalt,
      VAULT_PBKDF2_ITERATIONS
    ),
  ]);

  const [wrappedPass, wrappedRec] = await Promise.all([
    encryptRawWithKey(newPassKek, rawVaultKey),
    encryptRawWithKey(newRecKek, rawVaultKey),
  ]);
  rawVaultKey.fill(0);

  return {
    vaultKey,
    newRecoveryKeyDisplay,
    headerUpdates: {
      iterations: VAULT_PBKDF2_ITERATIONS,
      passphraseSalt: bytesToBase64(newPassSalt),
      passphraseIv: wrappedPass.ivBase64,
      wrappedKeyByPassphrase: wrappedPass.ciphertextBase64,
      recoverySalt: bytesToBase64(newRecSalt),
      recoveryIv: wrappedRec.ivBase64,
      wrappedKeyByRecovery: wrappedRec.ciphertextBase64,
    },
  };
}

export async function changePassphraseWithCurrent(
  config: DiaryVaultConfig,
  currentPassphrase: string,
  newPassphrase: string
): Promise<{
  vaultKey: CryptoKey;
  headerUpdates: Pick<
    DiaryVaultConfig,
    'iterations' | 'passphraseSalt' | 'passphraseIv' | 'wrappedKeyByPassphrase'
  >;
}> {
  if (newPassphrase.length < 6) {
    throw new Error('New passphrase must be at least 6 characters long.');
  }

  let rawVaultKey: Uint8Array;
  try {
    const salt = base64ToBytes(config.passphraseSalt);
    const oldKek = await deriveKekFromSecret(currentPassphrase, salt, config.iterations);
    rawVaultKey = await decryptRawWithKey(
      oldKek,
      config.passphraseIv,
      config.wrappedKeyByPassphrase
    );
  } catch {
    throw new Error('Current passphrase is incorrect.');
  }

  const vaultKey = await importNonExtractableVaultKey(rawVaultKey);
  await verifyVaultKey(vaultKey, config);

  const newPassSalt = randomBytes(16);
  const newPassKek = await deriveKekFromSecret(
    newPassphrase,
    newPassSalt,
    VAULT_PBKDF2_ITERATIONS
  );
  const wrappedPass = await encryptRawWithKey(newPassKek, rawVaultKey);
  rawVaultKey.fill(0);

  return {
    vaultKey,
    headerUpdates: {
      iterations: VAULT_PBKDF2_ITERATIONS,
      passphraseSalt: bytesToBase64(newPassSalt),
      passphraseIv: wrappedPass.ivBase64,
      wrappedKeyByPassphrase: wrappedPass.ciphertextBase64,
    },
  };
}

export async function regenerateRecoveryKeyWithPassphrase(
  config: DiaryVaultConfig,
  currentPassphrase: string
): Promise<{
  newRecoveryKeyDisplay: string;
  headerUpdates: Pick<
    DiaryVaultConfig,
    'recoverySalt' | 'recoveryIv' | 'wrappedKeyByRecovery'
  >;
}> {
  let rawVaultKey: Uint8Array;
  try {
    const salt = base64ToBytes(config.passphraseSalt);
    const currentKek = await deriveKekFromSecret(currentPassphrase, salt, config.iterations);
    rawVaultKey = await decryptRawWithKey(
      currentKek,
      config.passphraseIv,
      config.wrappedKeyByPassphrase
    );
  } catch {
    throw new Error('Current vault passphrase is incorrect.');
  }

  const vaultKey = await importNonExtractableVaultKey(rawVaultKey);
  try {
    await verifyVaultKey(vaultKey, config);
  } catch {
    rawVaultKey.fill(0);
    throw new Error('Vault key verification failed.');
  }

  const newRecSalt = randomBytes(16);
  const newRecoveryKeyDisplay = generateRecoveryKey();
  const newRecKek = await deriveKekFromSecret(
    normalizeRecoveryKey(newRecoveryKeyDisplay),
    newRecSalt,
    config.iterations
  );
  const wrappedRec = await encryptRawWithKey(newRecKek, rawVaultKey);
  rawVaultKey.fill(0);

  return {
    newRecoveryKeyDisplay,
    headerUpdates: {
      recoverySalt: bytesToBase64(newRecSalt),
      recoveryIv: wrappedRec.ivBase64,
      wrappedKeyByRecovery: wrappedRec.ciphertextBase64,
    },
  };
}

// --- Per-Entry AES-GCM Encryption (Unique Random 12-Byte IV Every Write) ---

export async function encryptDiaryPayload(
  vaultKey: CryptoKey,
  payload: DecryptedDiaryPayload
): Promise<{ iv: string; ciphertext: string }> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const { ivBase64, ciphertextBase64 } = await encryptRawWithKey(vaultKey, bytes);
  return { iv: ivBase64, ciphertext: ciphertextBase64 };
}

export async function decryptDiaryPayload(
  vaultKey: CryptoKey,
  iv: string,
  ciphertext: string
): Promise<DecryptedDiaryPayload> {
  const plainBytes = await decryptRawWithKey(vaultKey, iv, ciphertext);
  const parsed = JSON.parse(new TextDecoder().decode(plainBytes)) as Partial<DecryptedDiaryPayload>;
  return {
    title: typeof parsed.title === 'string' ? parsed.title : 'Untitled Entry',
    body: typeof parsed.body === 'string' ? parsed.body : '',
    mood: typeof parsed.mood === 'string' ? parsed.mood : 'Reflective',
    memoryDate:
      typeof parsed.memoryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.memoryDate)
        ? parsed.memoryDate
        : new Date().toISOString().slice(0, 10),
    entryKind:
      parsed.entryKind === 'letter' || parsed.entryKind === 'future-letter'
        ? parsed.entryKind
        : 'entry',
    unlockDate: typeof parsed.unlockDate === 'string' ? parsed.unlockDate : '',
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.filter((t): t is string => typeof t === 'string').slice(0, 10)
      : [],
    attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
    allowAiReflection: Boolean(parsed.allowAiReflection),
  };
}

// --- Binary Media Encryption (Photos, Voice Recordings, Videos) ---

export async function encryptBinaryMedia(
  vaultKey: CryptoKey,
  plainBuffer: ArrayBuffer
): Promise<{ ivBase64: string; encryptedBytes: Uint8Array }> {
  const subtle = getSubtle();
  const iv = randomBytes(12);
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    vaultKey,
    plainBuffer
  );
  return {
    ivBase64: bytesToBase64(iv),
    encryptedBytes: new Uint8Array(encrypted),
  };
}

export async function decryptBinaryMedia(
  vaultKey: CryptoKey,
  ivBase64: string,
  encryptedBuffer: ArrayBuffer,
  mimeType: string
): Promise<Blob> {
  const subtle = getSubtle();
  const iv = base64ToBytes(ivBase64);
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    vaultKey,
    encryptedBuffer
  );
  return new Blob([decrypted], { type: mimeType || 'application/octet-stream' });
}

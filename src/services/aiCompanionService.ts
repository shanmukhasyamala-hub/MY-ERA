import {
  Timestamp,
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId } from './userService';
import {
  MissingGeminiKeyError,
  generateCompanionReplyDirect,
  resolveClientGeminiKey,
} from './geminiService';
import type { AiConversationMessage, CoachMode, ProposedAiAction } from '../types';

export interface CoachModeMeta {
  id: CoachMode;
  label: string;
  shortLabel: string;
  tagline: string;
  safetyNote?: string;
  starterPrompts: string[];
}

export const COACH_MODES: CoachModeMeta[] = [
  {
    id: 'planner',
    label: 'Planner Coach',
    shortLabel: 'Planner',
    tagline: 'Plan your week, turn brain dumps into tasks, prioritize deadlines & realistic schedules.',
    starterPrompts: [
      'Plan my week based on my current tasks and deadlines',
      'Turn this brain dump into prioritized tasks: finish project slides, email advisor, buy groceries, review lab notes',
      'Build a realistic afternoon schedule around my classes',
    ],
  },
  {
    id: 'study',
    label: 'Study Coach',
    shortLabel: 'Study',
    tagline: 'Attendance buffer strategy, exam prep schedules, and focused study blocks.',
    starterPrompts: [
      'Suggest a realistic study schedule around my timetable',
      'Which subjects need attention for my attendance target?',
      'Help me prepare a countdown plan for my next exam',
    ],
  },
  {
    id: 'finance',
    label: 'Finance Insights Coach',
    shortLabel: 'Finance',
    tagline: 'Explain spending patterns and monthly budget pacing without touching bank accounts.',
    safetyNote: 'Insights only — never performs banking or payment actions.',
    starterPrompts: [
      'Explain my spending patterns this month',
      'How is my remaining monthly budget pacing?',
      'Suggest 3 practical budget goals based on my expenses',
    ],
  },
  {
    id: 'wellness',
    label: 'Wellness Coach',
    shortLabel: 'Wellness',
    tagline: 'Hydration, sleep rhythm, mood balance, and daily medication routine support.',
    safetyNote: 'General wellness organization only — never medical advice or diagnosis.',
    starterPrompts: [
      'Review my hydration, sleep, and mood habits today',
      'Help me build a gentler evening wind-down routine',
      'Suggest daily check-in reminders to stay consistent with my routine',
    ],
  },
  {
    id: 'habit',
    label: 'Habit Coach',
    shortLabel: 'Habits',
    tagline: 'Analyze habit consistency, protect streaks, and reduce daily friction.',
    starterPrompts: [
      'Analyze my habit consistency over the past 14 days',
      'Which habit needs a simpler routine to keep my streak alive?',
      'Suggest a realistic morning habit stack for me',
    ],
  },
  {
    id: 'growth',
    label: 'Personal Growth Coach',
    shortLabel: 'Growth',
    tagline: 'Summarize monthly progress, spot goal momentum, and spark personal reflections.',
    starterPrompts: [
      'Summarize my progress across goals, tasks, and habits',
      'Identify where my goal momentum is strongest right now',
      'Give me 3 personal reflection questions for this week',
    ],
  },
];

function clampStr(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = (val ?? '').trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function sanitizeActionForFirestore(action: ProposedAiAction, idx: number): ProposedAiAction {
  return {
    id: clampStr(action.id, 48, `act_${idx + 1}`),
    kind: action.kind === 'event' || action.kind === 'goal' ? action.kind : 'task',
    title: clampStr(action.title, 140, 'Untitled Action'),
    details: clampStr(action.details, 240, ''),
    priority:
      action.priority === 'high' || action.priority === 'low' ? action.priority : 'medium',
    date: clampStr(action.date, 12, ''),
    startTime: clampStr(action.startTime, 10, ''),
    endTime: clampStr(action.endTime, 10, ''),
    lifeArea: clampStr(action.lifeArea, 60, 'Personal'),
  };
}

export async function listAiConversations(uid: string): Promise<AiConversationMessage[]> {
  const path = `users/${uid}/aiConversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'aiConversations'),
      where('uid', '==', uid),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AiConversationMessage)
      .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAiConversationMessage(
  uid: string,
  input: {
    id?: string;
    coachMode: CoachMode;
    companionId: string;
    universeId: string;
    role: 'user' | 'assistant';
    content: string;
    disclaimer?: string;
    proposedActions?: ProposedAiAction[];
    proposalStatus?: 'none' | 'pending' | 'applied' | 'dismissed';
    followUpPrompts?: string[];
  }
): Promise<AiConversationMessage> {
  const id = input.id && /^[a-zA-Z0-9_-]{1,128}$/.test(input.id) ? input.id : generateSafeId('aimsg');
  const path = `users/${uid}/aiConversations/${id}`;
  const cleanActions = (input.proposedActions || [])
    .slice(0, 8)
    .map((a, i) => sanitizeActionForFirestore(a, i));
  const cleanPrompts = (input.followUpPrompts || [])
    .map((p) => clampStr(p, 120))
    .filter(Boolean)
    .slice(0, 3);
  const status =
    input.proposalStatus || (cleanActions.length > 0 ? ('pending' as const) : ('none' as const));

  const baseFields = {
    id,
    uid,
    coachMode: input.coachMode,
    companionId: clampStr(input.companionId, 64, 'nova'),
    universeId: clampStr(input.universeId, 48, 'space-odyssey'),
    role: input.role,
    content: clampStr(input.content, 4000, ' '),
    disclaimer: clampStr(input.disclaimer, 400, ''),
    proposedActions: cleanActions,
    proposalStatus: status,
    followUpPrompts: cleanPrompts,
  };

  try {
    await setDoc(doc(db, 'users', uid, 'aiConversations', id), {
      ...baseFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowTs = Timestamp.now();
    return {
      ...baseFields,
      createdAt: nowTs,
      updatedAt: nowTs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAiProposalStatus(
  uid: string,
  messageId: string,
  proposalStatus: 'applied' | 'dismissed'
): Promise<void> {
  const path = `users/${uid}/aiConversations/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'aiConversations', messageId), {
      proposalStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearAiConversations(uid: string, coachMode?: CoachMode): Promise<void> {
  const path = `users/${uid}/aiConversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'aiConversations'),
      where('uid', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    const targets = coachMode
      ? snap.docs.filter((d) => (d.data() as AiConversationMessage).coachMode === coachMode)
      : snap.docs;
    for (let i = 0; i < targets.length; i += 400) {
      const batch = writeBatch(db);
      targets.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CompanionReplyResult {
  reply: string;
  disclaimer: string;
  proposedActions: ProposedAiAction[];
  followUpPrompts: string[];
}

async function postCompanionRequest(
  token: string,
  payload: Record<string, unknown>
): Promise<{
  res: Response;
  parsed: Partial<CompanionReplyResult> & { error?: string };
  rawText: string;
  isHtml: boolean;
}> {
  const res = await fetch('/api/companion-chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  const trimmed = rawText.trim();
  const isHtml = trimmed.startsWith('<!') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML');
  let parsed: Partial<CompanionReplyResult> & { error?: string } = {};
  if (rawText && !isHtml) {
    try {
      parsed = JSON.parse(rawText) as Partial<CompanionReplyResult> & { error?: string };
    } catch {
      // Non-JSON response
    }
  }
  return { res, parsed, rawText, isHtml };
}

export async function requestCompanionReply(params: {
  message: string;
  coachMode: CoachMode;
  companion: {
    name: string;
    role: string;
    universeName: string;
    vocabularyHint: string;
  };
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  context: Record<string, unknown>;
}): Promise<CompanionReplyResult> {
  // 1. Check client-side BYOK key (Settings localStorage) first, then VITE_GEMINI_API_KEY
  const { apiKey } = resolveClientGeminiKey();
  if (apiKey) {
    return generateCompanionReplyDirect(apiKey, params);
  }

  // 2. Fall back to Express server proxy (/api/companion-chat) when running in full-stack mode
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to chat with your AI Companion.');
  }

  let token = await currentUser.getIdToken();
  if (!token) {
    throw new Error('Could not obtain a valid sign-in session. Please sign in again.');
  }

  let responseBundle: Awaited<ReturnType<typeof postCompanionRequest>>;
  try {
    responseBundle = await postCompanionRequest(token, params);
  } catch {
    throw new MissingGeminiKeyError();
  }

  // If the cached ID token expired or failed verification, force-refresh once and retry
  if (responseBundle.res.status === 401 && !responseBundle.isHtml) {
    token = await currentUser.getIdToken(true);
    responseBundle = await postCompanionRequest(token, params);
  }

  const { res, parsed, rawText, isHtml } = responseBundle;

  // On static Vercel deployments, /api/* rewrites to index.html (HTML) or returns 404/405/503
  if (isHtml || res.status === 404 || res.status === 405) {
    throw new MissingGeminiKeyError();
  }

  if (!res.ok) {
    const errText = (parsed.error || rawText || '').toLowerCase();
    if (
      res.status === 503 ||
      errText.includes('not configured') ||
      errText.includes('api key')
    ) {
      throw new MissingGeminiKeyError();
    }
    const fallbackError =
      rawText && !rawText.trim().startsWith('<')
        ? rawText.trim().slice(0, 220)
        : `Companion service error (HTTP ${res.status}). Please tap Retry.`;
    throw new Error(parsed.error || fallbackError);
  }

  if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
    throw new Error('The AI companion returned an empty response. Please tap Retry.');
  }

  return {
    reply: parsed.reply.trim(),
    disclaimer: typeof parsed.disclaimer === 'string' ? parsed.disclaimer : '',
    proposedActions: Array.isArray(parsed.proposedActions) ? parsed.proposedActions : [],
    followUpPrompts: Array.isArray(parsed.followUpPrompts) ? parsed.followUpPrompts : [],
  };
}

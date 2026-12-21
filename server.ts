import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  aaAdapter,
  AaNotConfiguredError,
  AaValidationError,
  assertNoForbiddenCredentialFields,
} from './server/aaAdapter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase web API key solely to verify Firebase ID tokens via Identity Toolkit
const firebaseWebApiKey = (process.env.VITE_FIREBASE_API_KEY || '').trim();

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/csv',
  'text/plain',
]);

const ALLOWED_COACH_MODES = new Set([
  'planner',
  'study',
  'finance',
  'wellness',
  'habit',
  'growth',
]);

type CoachMode = 'planner' | 'study' | 'finance' | 'wellness' | 'habit' | 'growth';

interface ParsedTimetableSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  room: string;
  faculty: string;
}

interface ProposedAiAction {
  id: string;
  kind: 'task' | 'event' | 'goal';
  title: string;
  details: string;
  priority: 'high' | 'medium' | 'low';
  date: string;
  startTime: string;
  endTime: string;
  lifeArea: string;
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;
  if (!firebaseWebApiKey) {
    console.warn('verifyFirebaseIdToken: firebaseWebApiKey is missing on server.');
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      console.warn(`verifyFirebaseIdToken: Identity Toolkit returned ${resp.status}`);
      return null;
    }
    const data = (await resp.json()) as { users?: Array<{ localId?: string }> };
    return data.users?.[0]?.localId || null;
  } catch (err) {
    console.warn('verifyFirebaseIdToken lookup failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const obj = interaction as {
    output_text?: unknown;
    outputs?: Array<{ type?: string; text?: string }>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj.outputs)) {
    const parts = obj.outputs
      .filter((o) => o && typeof o.text === 'string')
      .map((o) => o.text as string);
    if (parts.length > 0) return parts.join('\n').trim();
  }
  return '';
}

function formatReadableGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error || '');
  let status = 502;
  let cleanMessage = raw || 'Unable to reach your AI companion right now.';

  // Unwrap JSON error payloads returned by the Gemini API SDK
  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error?.message) {
        cleanMessage = parsed.error.message;
      }
      if (typeof parsed?.error?.code === 'number') {
        status = parsed.error.code;
      }
    } catch {
      // Keep raw message
    }
  }

  const lower = cleanMessage.toLowerCase();
  if (status === 429 || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: 'The AI companion hit a temporary rate or quota limit. Wait a moment and tap Retry.',
    };
  }
  if (status === 401 || status === 403 || lower.includes('api key') || lower.includes('permission')) {
    return {
      status: 503,
      message: 'Gemini API authentication failed on the server. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    message: cleanMessage.slice(0, 320),
  };
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function normalizeTime(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizeDateKey(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizeSlots(raw: unknown): ParsedTimetableSlot[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ParsedTimetableSlot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const subjectName = clampStr(obj.subjectName, 80);
    if (!subjectName) continue;
    const rawDay = Number(obj.dayOfWeek);
    const dayOfWeek = Number.isInteger(rawDay) && rawDay >= 0 && rawDay <= 6 ? rawDay : 1;
    const startTime = normalizeTime(obj.startTime, '09:00');
    const endTime = normalizeTime(obj.endTime, '10:00');
    const room = clampStr(obj.room, 48);
    const faculty = clampStr(obj.faculty, 64);
    cleaned.push({ dayOfWeek, startTime, endTime, subjectName, room, faculty });
    if (cleaned.length >= 60) break;
  }
  return cleaned;
}

function sanitizeProposedActions(raw: unknown, defaultDate: string): ProposedAiAction[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ProposedAiAction[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const kind =
      obj.kind === 'task' || obj.kind === 'event' || obj.kind === 'goal' ? obj.kind : null;
    const title = clampStr(obj.title, 140);
    if (!kind || !title) continue;
    const priority =
      obj.priority === 'high' || obj.priority === 'medium' || obj.priority === 'low'
        ? obj.priority
        : 'medium';
    const date = normalizeDateKey(obj.date, defaultDate);
    const startTime = kind === 'event' ? normalizeTime(obj.startTime, '16:00') : '';
    const endTime = kind === 'event' ? normalizeTime(obj.endTime, '17:00') : '';
    const details = clampStr(obj.details, 240);
    const lifeArea = clampStr(obj.lifeArea, 60, 'Personal');

    cleaned.push({
      id: `act_${i + 1}`,
      kind,
      title,
      details,
      priority,
      date,
      startTime,
      endTime,
      lifeArea,
    });
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

function sanitizeSafeContext(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;

  // Explicit allowlist — Secret Diary, passwords, or banking secrets are NEVER accepted
  const safe: Record<string, unknown> = {
    todayKey: clampStr(obj.todayKey, 12, new Date().toISOString().slice(0, 10)),
    timezone: clampStr(obj.timezone, 64, 'UTC'),
    displayName: clampStr(obj.displayName, 80, 'Explorer'),
    currency: clampStr(obj.currency, 8, 'USD'),
    monthlyBudget: typeof obj.monthlyBudget === 'number' && Number.isFinite(obj.monthlyBudget) ? obj.monthlyBudget : 0,
    spentMonth: typeof obj.spentMonth === 'number' && Number.isFinite(obj.spentMonth) ? obj.spentMonth : 0,
    spentToday: typeof obj.spentToday === 'number' && Number.isFinite(obj.spentToday) ? obj.spentToday : 0,
    attendanceTarget: typeof obj.attendanceTarget === 'number' && Number.isFinite(obj.attendanceTarget) ? obj.attendanceTarget : 75,
    overallAttendancePct:
      typeof obj.overallAttendancePct === 'number' && Number.isFinite(obj.overallAttendancePct)
        ? obj.overallAttendancePct
        : null,
    nextExamName: clampStr(obj.nextExamName, 80),
    nextExamDate: clampStr(obj.nextExamDate, 20),
    lifeXp: typeof obj.lifeXp === 'number' && Number.isFinite(obj.lifeXp) ? obj.lifeXp : 0,
  };

  if (Array.isArray(obj.tasks)) {
    safe.tasks = obj.tasks.slice(0, 20).map((t) => {
      const r = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
      return {
        title: clampStr(r.title, 100),
        priority: clampStr(r.priority, 10),
        completed: Boolean(r.completed),
        dueDate: clampStr(r.dueDate, 12),
      };
    });
  }
  if (Array.isArray(obj.goals)) {
    safe.goals = obj.goals.slice(0, 15).map((g) => {
      const r = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
      return {
        title: clampStr(r.title, 100),
        lifeArea: clampStr(r.lifeArea, 40),
        progress: typeof r.progress === 'number' ? r.progress : 0,
        status: clampStr(r.status, 16),
        targetDate: clampStr(r.targetDate, 12),
      };
    });
  }
  if (Array.isArray(obj.habits)) {
    safe.habits = obj.habits.slice(0, 15).map((h) => {
      const r = (h && typeof h === 'object' ? h : {}) as Record<string, unknown>;
      return {
        title: clampStr(r.title, 80),
        cadence: clampStr(r.cadence, 16),
        streak: typeof r.streak === 'number' ? r.streak : 0,
        doneToday: Boolean(r.doneToday),
        rate14dPct: typeof r.rate14dPct === 'number' ? r.rate14dPct : 0,
      };
    });
  }
  if (Array.isArray(obj.subjects)) {
    safe.subjects = obj.subjects.slice(0, 15).map((s) => {
      const r = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        name: clampStr(r.name, 80),
        attended: typeof r.attended === 'number' ? r.attended : 0,
        bunked: typeof r.bunked === 'number' ? r.bunked : 0,
        targetPct: typeof r.targetPct === 'number' ? r.targetPct : 75,
        currentPct: typeof r.currentPct === 'number' ? r.currentPct : 0,
        safeToBunk: typeof r.safeToBunk === 'number' ? r.safeToBunk : 0,
        neededToRecover: typeof r.neededToRecover === 'number' ? r.neededToRecover : 0,
      };
    });
  }
  if (Array.isArray(obj.todayClasses)) {
    safe.todayClasses = obj.todayClasses.slice(0, 12).map((c) => {
      const r = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
      return {
        subjectName: clampStr(r.subjectName, 80),
        startTime: clampStr(r.startTime, 10),
        endTime: clampStr(r.endTime, 10),
      };
    });
  }
  if (Array.isArray(obj.expenseCategories)) {
    safe.expenseCategories = obj.expenseCategories.slice(0, 10).map((c) => {
      const r = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
      return {
        category: clampStr(r.category, 40),
        total: typeof r.total === 'number' ? r.total : 0,
      };
    });
  }
  if (obj.wellnessSummary && typeof obj.wellnessSummary === 'object') {
    const w = obj.wellnessSummary as Record<string, unknown>;
    safe.wellnessSummary = {
      waterGlasses: typeof w.waterGlasses === 'number' ? w.waterGlasses : 0,
      waterTarget: typeof w.waterTarget === 'number' ? w.waterTarget : 8,
      sleepHours: typeof w.sleepHours === 'number' ? w.sleepHours : 0,
      mood: typeof w.mood === 'number' ? w.mood : 3,
      medsScheduledToday: typeof w.medsScheduledToday === 'number' ? w.medsScheduledToday : 0,
      medsTakenToday: typeof w.medsTakenToday === 'number' ? w.medsTakenToday : 0,
      medsPendingToday: typeof w.medsPendingToday === 'number' ? w.medsPendingToday : 0,
      lowStockMeds: Array.isArray(w.lowStockMeds)
        ? w.lowStockMeds.slice(0, 6).map((x) => clampStr(x, 60))
        : [],
    };
  }
  if (Array.isArray(obj.upcomingEvents)) {
    safe.upcomingEvents = obj.upcomingEvents.slice(0, 10).map((e) => {
      const r = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
      return {
        title: clampStr(r.title, 100),
        dateKey: clampStr(r.dateKey, 12),
        startTime: clampStr(r.startTime, 10),
        endTime: clampStr(r.endTime, 10),
      };
    });
  }

  return safe;
}

const COACH_INSTRUCTIONS: Record<CoachMode, string> = {
  planner:
    'ROLE: Planner Coach. Help plan the user\'s week, turn messy brain dumps into actionable tasks, prioritize deadlines, and generate realistic time-blocked schedules/events. When proposing tasks or schedule blocks, include them in proposedActions so the user can review and confirm before saving.',
  study:
    'ROLE: Study Coach. Help manage classes, attendance buffers, safe-to-bunk risk, exam countdown prep, and realistic study schedules around existing classes. Propose concrete study blocks as "event" items or assignments as "task" items in proposedActions.',
  finance:
    'ROLE: Finance Insights Coach. Explain spending patterns across logged categories, monthly budget pacing, and practical habits to stay on budget. NEVER perform or claim to perform bank transfers, payments, or external financial actions. Only analyze logged expenses; if none are logged, say so plainly.',
  wellness:
    'ROLE: Wellness Coach. Support hydration, sleep rhythm, mood check-ins, and staying consistent with logged medication routines. CRITICAL MEDICAL BOUNDARY: NEVER present advice as a medical diagnosis, never prescribe or change medication dosages, and include a clear non-medical disclaimer reminding the user to consult a qualified healthcare professional for medical advice.',
  habit:
    'ROLE: Habit Coach. Analyze habit consistency, 14-day completion rates, and streak patterns. Suggest friction-free routines, recovery tactics after missed days, and realistic cadence tweaks. Propose concrete supporting tasks or milestone goals if helpful.',
  growth:
    'ROLE: Personal Growth Coach. Summarize monthly progress across goals, tasks, and habits, highlight genuine momentum, and craft thoughtful personal reflection prompts and next-milestone goals.',
};

const TIMETABLE_SCHEMA = {
  type: 'object',
  properties: {
    slots: {
      type: 'array',
      description: 'All extracted recurring weekly class timetable slots.',
      items: {
        type: 'object',
        properties: {
          dayOfWeek: {
            type: 'integer',
            description: 'Day of week integer: 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday.',
          },
          startTime: {
            type: 'string',
            description: '24-hour start time in HH:MM format, e.g. 09:00 or 14:30.',
          },
          endTime: {
            type: 'string',
            description: '24-hour end time in HH:MM format, e.g. 10:00 or 15:30.',
          },
          subjectName: {
            type: 'string',
            description: 'Clean name of the course or subject.',
          },
          room: {
            type: 'string',
            description: 'Classroom, lab, or building if shown, else empty string.',
          },
          faculty: {
            type: 'string',
            description: 'Professor or instructor name if shown, else empty string.',
          },
        },
        required: ['dayOfWeek', 'startTime', 'endTime', 'subjectName', 'room', 'faculty'],
      },
    },
  },
  required: ['slots'],
};

const COMPANION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Concise, helpful, character-voiced response grounded strictly in provided user data (never inventing missing stats).',
    },
    disclaimer: {
      type: 'string',
      description:
        'Optional short safety/privacy or non-medical disclaimer (required in wellness mode; empty string otherwise if unneeded).',
    },
    proposedActions: {
      type: 'array',
      description:
        'Optional list of up to 6 proposed tasks, scheduled events, or goals for the user to confirm in a preview card before saving to Firestore. Empty array when only answering a question.',
      items: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['task', 'event', 'goal'],
            description: 'Whether to create a task, scheduled event/study block, or goal.',
          },
          title: {
            type: 'string',
            description: 'Clear, concise action title.',
          },
          details: {
            type: 'string',
            description: 'Short rationale or helpful note.',
          },
          priority: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
          },
          date: {
            type: 'string',
            description: 'Target date in YYYY-MM-DD format.',
          },
          startTime: {
            type: 'string',
            description: '24-hour HH:MM start time for events, or empty string for tasks/goals.',
          },
          endTime: {
            type: 'string',
            description: '24-hour HH:MM end time for events, or empty string for tasks/goals.',
          },
          lifeArea: {
            type: 'string',
            description: 'Life area category such as Academics & Learning, Health & Fitness, Finances & Budget, Daily Habits, or Personal.',
          },
        },
        required: ['kind', 'title', 'details', 'priority', 'date', 'startTime', 'endTime', 'lifeArea'],
      },
    },
    followUpPrompts: {
      type: 'array',
      description: 'Up to 3 short, relevant follow-up prompts the user can tap next.',
      items: { type: 'string' },
    },
  },
  required: ['reply', 'disclaimer', 'proposedActions', 'followUpPrompts'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // ================= PHASE 2: GEMINI VISION TIMETABLE PARSER =================
  app.post('/api/parse-timetable', async (req: Request, res: Response) => {
    try {
      const verifiedUid = await verifyFirebaseIdToken(req.headers.authorization);
      if (!verifiedUid) {
        res.status(401).json({ error: 'Authentication required to parse a timetable.' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        mimeType?: unknown;
        data?: unknown;
        base64Data?: unknown;
        csvText?: unknown;
        fileName?: unknown;
      };

      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const rawCandidate = body.data ?? body.base64Data ?? body.csvText;
      const rawData = typeof rawCandidate === 'string' ? rawCandidate.trim() : '';

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported file format. Upload a PNG, JPEG, WebP, PDF, or CSV timetable.',
        });
        return;
      }

      if (!rawData) {
        res.status(400).json({ error: 'Uploaded file payload is empty.' });
        return;
      }

      const isText = mimeType === 'text/csv' || mimeType === 'text/plain';
      if (isText && rawData.length > 200_000) {
        res.status(400).json({ error: 'CSV file is too large (max 200 KB).' });
        return;
      }
      if (!isText && rawData.length > 11_000_000) {
        res.status(400).json({ error: 'Uploaded file is too large (max 8 MB).' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptText =
        'Extract every recurring weekly class slot from this semester timetable. ' +
        'Map days accurately: Sunday=0, Monday=1, Tuesday=2, Wednesday=3, Thursday=4, Friday=5, Saturday=6. ' +
        'Convert times to 24-hour HH:MM format. Omit lunch breaks, holidays, or blank cells. ' +
        'Return JSON strictly matching the schema.';

      const inputBlocks = isText
        ? [
            {
              type: 'text' as const,
              text: `${promptText}\n\nTimetable CSV/Text content:\n${rawData}`,
            },
          ]
        : mimeType === 'application/pdf'
          ? [
              {
                type: 'document' as const,
                mime_type: 'application/pdf',
                data: rawData,
              },
              {
                type: 'text' as const,
                text: promptText,
              },
            ]
          : [
              {
                type: 'image' as const,
                mime_type: mimeType,
                data: rawData,
              },
              {
                type: 'text' as const,
                text: promptText,
              },
            ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks,
        system_instruction:
          'You are a precise academic timetable extraction engine. Return only structured JSON slots.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TIMETABLE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const outputText = interaction.output_text?.trim() || '{"slots":[]}';
      let parsedJson: { slots?: unknown } = { slots: [] };
      try {
        parsedJson = JSON.parse(outputText) as { slots?: unknown };
      } catch {
        const jsonMatch = outputText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedJson = JSON.parse(jsonMatch[0]) as { slots?: unknown };
        }
      }

      const slots = sanitizeSlots(parsedJson.slots);
      res.json({ slots });
    } catch (error) {
      console.error('Timetable parser error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to parse timetable right now.';
      res.status(502).json({ error: message });
    }
  });

  // ================= PHASE 3: SERVER-SIDE GEMINI AI COMPANION COACH =================
  app.post('/api/companion-chat', async (req: Request, res: Response) => {
    try {
      const verifiedUid = await verifyFirebaseIdToken(req.headers.authorization);
      if (!verifiedUid) {
        res.status(401).json({ error: 'Please sign in to chat with your AI Companion.' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        message?: unknown;
        coachMode?: unknown;
        companion?: unknown;
        history?: unknown;
        context?: unknown;
      };

      const userMessage = clampStr(body.message, 2000);
      if (!userMessage) {
        res.status(400).json({ error: 'Please enter a message for your companion.' });
        return;
      }

      const rawMode = clampStr(body.coachMode, 24, 'planner');
      const coachMode: CoachMode = ALLOWED_COACH_MODES.has(rawMode)
        ? (rawMode as CoachMode)
        : 'planner';

      const compRaw =
        body.companion && typeof body.companion === 'object'
          ? (body.companion as Record<string, unknown>)
          : {};
      const companionName = clampStr(compRaw.name, 48, 'NOVA');
      const companionRole = clampStr(compRaw.role, 64, 'Ship AI');
      const universeName = clampStr(compRaw.universeName, 48, 'Space Odyssey');
      const vocabularyHint = clampStr(compRaw.vocabularyHint, 120);

      const safeContext = sanitizeSafeContext(body.context);
      const todayKey = String(safeContext.todayKey || new Date().toISOString().slice(0, 10));

      const recentHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
      if (Array.isArray(body.history)) {
        for (const entry of body.history.slice(-10)) {
          if (!entry || typeof entry !== 'object') continue;
          const r = entry as Record<string, unknown>;
          const role = r.role === 'user' || r.role === 'assistant' ? r.role : null;
          const content = clampStr(r.content, 1000);
          if (role && content) {
            recentHistory.push({ role, content });
          }
        }
      }

      const systemInstruction = [
        `You are ${companionName} (${companionRole}), the on-screen personal life companion inside MY ERA's "${universeName}" universe.`,
        vocabularyHint ? `Stay playfully aligned with the world's voice (${vocabularyHint}), while keeping advice clear, grounded, and practical.` : '',
        COACH_INSTRUCTIONS[coachMode],
        'STRICT SAFETY & TRUTHFULNESS RULES:',
        '1. NEVER invent, guess, or fabricate metrics, expenses, habits, grades, or trends when user data is missing or empty. Clearly note what has not been logged yet.',
        '2. NEVER access, request, or claim to read Secret Diary entries (they are excluded from AI context by default).',
        '3. NEVER directly perform or claim to execute sensitive banking, diary, or account actions.',
        '4. Whenever the user asks to plan their week, break down a brain dump into tasks, create a study schedule, or add goals/events, return structured items inside `proposedActions` so the user can review and explicitly confirm them before saving.',
        '5. Keep `reply` warm, structured, and concise (under 220 words). Use plain text with clean line breaks or short bullets—no raw HTML.',
        '6. Return JSON strictly matching the response schema.',
      ]
        .filter(Boolean)
        .join('\n');

      const historyTranscript =
        recentHistory.length > 0
          ? `Recent conversation:\n${recentHistory
              .map((h) => `${h.role === 'user' ? 'User' : companionName}: ${h.content}`)
              .join('\n')}\n\n`
          : '';

      const promptInput =
        `Current user workspace snapshot (non-secret data only; Secret Diary excluded):\n` +
        `${JSON.stringify(safeContext)}\n\n` +
        `${historyTranscript}` +
        `Latest user message:\n${userMessage}`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      let rawText = '';
      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: promptInput,
          system_instruction: systemInstruction,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: COMPANION_RESPONSE_SCHEMA,
          },
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });
        rawText = extractInteractionText(interaction);
      } catch (schemaErr) {
        console.warn('Structured companion schema call failed, retrying plain mode:', schemaErr);
        const fallbackInteraction = await ai.interactions.create({
          model: 'gemini-helium',
          input: promptInput,
          system_instruction: `${systemInstruction}\nReply clearly in plain text.`,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });
        rawText = extractInteractionText(fallbackInteraction);
      }

      if (!rawText) {
        res.status(502).json({
          error: `${companionName} returned an empty response. Please tap Retry.`,
        });
        return;
      }

      const cleanedRaw = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(cleanedRaw) as Record<string, unknown>;
      } catch {
        const match = cleanedRaw.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            parsed = JSON.parse(match[0]) as Record<string, unknown>;
          } catch {
            parsed = { reply: cleanedRaw };
          }
        } else {
          parsed = { reply: cleanedRaw };
        }
      }

      const reply = clampStr(
        parsed.reply,
        3800,
        cleanedRaw.slice(0, 3800)
      );
      let disclaimer = clampStr(parsed.disclaimer, 380);
      if (coachMode === 'wellness' && !disclaimer) {
        disclaimer =
          'Wellness tips are for general daily habits and organization only—not a medical diagnosis or clinical advice. Consult a qualified healthcare professional for medical questions.';
      }
      const proposedActions = sanitizeProposedActions(parsed.proposedActions, todayKey);
      const followUpPrompts = Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts
            .map((p) => clampStr(p, 110))
            .filter(Boolean)
            .slice(0, 3)
        : [];

      res.json({
        reply,
        disclaimer,
        proposedActions,
        followUpPrompts,
      });
    } catch (error) {
      console.error('Companion chat error:', error);
      const formatted = formatReadableGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Phase 5: India Account Aggregator (RBI FIU) Adapter Endpoints ---
  // Strict rules: never accept/store passwords, UPI PINs, or OTPs; never fabricate transactions.

  app.get('/api/aa/config', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json(aaAdapter.getProviderConfig());
  });

  app.post('/api/aa/consent/initiate', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      assertNoForbiddenCredentialFields(req.body);
      const { aaHandle, dataFrom, dataTo, purpose } = req.body as {
        aaHandle?: string;
        dataFrom?: string;
        dataTo?: string;
        purpose?: string;
      };
      const result = await aaAdapter.initiateConsent({
        uid: authUser,
        aaHandle: String(aaHandle || ''),
        dataFrom: String(dataFrom || ''),
        dataTo: String(dataTo || ''),
        purpose: purpose ? String(purpose) : undefined,
      });
      res.json(result);
    } catch (error) {
      if (error instanceof AaNotConfiguredError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      if (error instanceof AaValidationError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      console.error('AA consent initiate error:', error);
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Unable to initiate AA consent.',
      });
    }
  });

  // Browser redirect landing endpoint from RBI Account Aggregator app
  app.get('/api/aa/callback', (req: Request, res: Response) => {
    const rawState = typeof req.query.state === 'string' ? req.query.state : '';
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : 'pending';
    const verified = aaAdapter.verifyAndConsumeCallbackState(rawState);
    if (!verified) {
      res.redirect('/?aa_callback=invalid_state');
      return;
    }
    const safeStatus = encodeURIComponent(rawStatus.slice(0, 32));
    const safeConsent = encodeURIComponent(verified.consentId.slice(0, 128));
    res.redirect(`/?aa_callback=ok&aa_consent=${safeConsent}&aa_status=${safeStatus}`);
  });

  app.get('/api/aa/consent/:consentId/status', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      const result = await aaAdapter.getConsentStatus(String(req.params.consentId || ''));
      res.json(result);
    } catch (error) {
      if (error instanceof AaNotConfiguredError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      if (error instanceof AaValidationError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      console.error('AA consent status error:', error);
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Unable to check AA consent status.',
      });
    }
  });

  app.post('/api/aa/sync', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      assertNoForbiddenCredentialFields(req.body);
      const { consentId, connectionId, dataFrom, dataTo } = req.body as {
        consentId?: string;
        connectionId?: string;
        dataFrom?: string;
        dataTo?: string;
      };
      const result = await aaAdapter.fetchAndNormalizeTransactions({
        consentId: String(consentId || ''),
        connectionId: String(connectionId || ''),
        dataFrom: String(dataFrom || ''),
        dataTo: String(dataTo || ''),
      });
      res.json(result);
    } catch (error) {
      if (error instanceof AaNotConfiguredError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      if (error instanceof AaValidationError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      console.error('AA sync error:', error);
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Unable to sync AA transactions.',
      });
    }
  });

  app.post('/api/aa/consent/:consentId/revoke', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      const result = await aaAdapter.revokeConsent(String(req.params.consentId || ''));
      res.json(result);
    } catch (error) {
      if (error instanceof AaValidationError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      console.error('AA consent revoke error:', error);
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Unable to revoke AA consent.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MY ERA server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

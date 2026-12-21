import { GoogleGenAI } from '@google/genai';
import type { CoachMode, ParsedTimetableDraftSlot, ProposedAiAction } from '../types';

export const BYOK_STORAGE_KEY = 'my_era_byok_gemini_api_key';

const MODEL_CANDIDATES = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-helium'] as const;

export class MissingGeminiKeyError extends Error {
  readonly code = 'MISSING_GEMINI_KEY';

  constructor(
    message = 'Add your free Gemini API key in Settings to unlock live AI chat!'
  ) {
    super(message);
    this.name = 'MissingGeminiKeyError';
  }
}

export function getStoredByokGeminiKey(): string {
  try {
    return (window.localStorage.getItem(BYOK_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveByokGeminiKey(apiKey: string): void {
  const cleaned = apiKey.trim();
  try {
    if (!cleaned) {
      window.localStorage.removeItem(BYOK_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BYOK_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export function clearByokGeminiKey(): void {
  try {
    window.localStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getEnvGeminiKey(): string {
  const raw = import.meta.env.VITE_GEMINI_API_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function resolveClientGeminiKey(): {
  apiKey: string;
  source: 'byok' | 'env' | 'none';
} {
  const byok = getStoredByokGeminiKey();
  if (byok) return { apiKey: byok, source: 'byok' };
  const envKey = getEnvGeminiKey();
  if (envKey) return { apiKey: envKey, source: 'env' };
  return { apiKey: '', source: 'none' };
}

export function hasClientGeminiKey(): boolean {
  return resolveClientGeminiKey().source !== 'none';
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('not_found') ||
    lower.includes('404') ||
    lower.includes('no longer available') ||
    lower.includes('is not found')
  );
}

function extractTextFromInteraction(interaction: unknown): string {
  const obj = interaction as {
    outputs?: Array<{ type?: string; text?: string }>;
    text?: string;
  };
  if (Array.isArray(obj?.outputs)) {
    const joined = obj.outputs
      .filter((o) => o && typeof o.text === 'string')
      .map((o) => o.text || '')
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  if (typeof obj?.text === 'string' && obj.text.trim()) {
    return obj.text.trim();
  }
  return '';
}

function extractTextFromGenerateContent(response: unknown): string {
  const obj = response as {
    text?: string;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (typeof obj?.text === 'string' && obj.text.trim()) {
    return obj.text.trim();
  }
  const parts = obj?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n')
      .trim();
  }
  return '';
}

async function generateTextWithGemini(
  apiKey: string,
  options: {
    systemInstruction?: string;
    prompt: string;
    inlineFile?: { mimeType: string; base64Data: string };
    expectJson?: boolean;
  }
): Promise<{ text: string; model: string }> {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: unknown = null;

  for (const model of MODEL_CANDIDATES) {
    // Attempt 1: Interactions API (preferred modern SDK pattern)
    try {
      const inputPayload: unknown = options.inlineFile
        ? [
            { type: 'text', text: options.prompt },
            {
              type: options.inlineFile.mimeType.startsWith('image/') ? 'image' : 'document',
              data: options.inlineFile.base64Data,
              mime_type: options.inlineFile.mimeType,
            },
          ]
        : options.prompt;

      const interaction = await ai.interactions.create({
        model,
        system_instruction: options.systemInstruction,
        input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
        ...(options.expectJson ? { response_mime_type: 'application/json' } : {}),
      } as Parameters<typeof ai.interactions.create>[0]);

      const text = extractTextFromInteraction(interaction);
      if (text) {
        return { text, model };
      }
    } catch (interactionErr) {
      lastError = interactionErr;
      if (isModelNotFoundError(interactionErr)) {
        // Fallback attempt on same model via models.generateContent only if interactions endpoint itself 404'd
        try {
          const contents = options.inlineFile
            ? [
                {
                  inlineData: {
                    mimeType: options.inlineFile.mimeType,
                    data: options.inlineFile.base64Data,
                  },
                },
                { text: options.prompt },
              ]
            : options.prompt;

          const res = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: options.systemInstruction,
              ...(options.expectJson ? { responseMimeType: 'application/json' } : {}),
            },
          });
          const text = extractTextFromGenerateContent(res);
          if (text) {
            return { text, model };
          }
        } catch (modelErr) {
          lastError = modelErr;
          if (isModelNotFoundError(modelErr)) {
            continue;
          }
          throw modelErr;
        }
        continue;
      }

      // If interactions API threw a non-404 shape/compatibility error, try models.generateContent on the same model
      try {
        const contents = options.inlineFile
          ? [
              {
                inlineData: {
                  mimeType: options.inlineFile.mimeType,
                  data: options.inlineFile.base64Data,
                },
              },
              { text: options.prompt },
            ]
          : options.prompt;

        const res = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: options.systemInstruction,
            ...(options.expectJson ? { responseMimeType: 'application/json' } : {}),
          },
        });
        const text = extractTextFromGenerateContent(res);
        if (text) {
          return { text, model };
        }
      } catch (fallbackErr) {
        lastError = fallbackErr;
        if (isModelNotFoundError(fallbackErr)) {
          continue;
        }
        throw fallbackErr;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to reach Gemini API. Please check your API key and try again.');
}

function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export async function testGeminiConnection(apiKey: string): Promise<{
  ok: boolean;
  model: string;
  message: string;
}> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    return { ok: false, model: '', message: 'Please paste a Gemini API key first.' };
  }

  try {
    const result = await generateTextWithGemini(cleaned, {
      prompt: 'Reply with only the word READY.',
    });
    return {
      ok: true,
      model: result.model,
      message: `Connected cleanly to ${result.model}! Your AI Companion is ready.`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const lower = raw.toLowerCase();
    if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('401') || lower.includes('403')) {
      return {
        ok: false,
        model: '',
        message: 'That API key was rejected by Google AI Studio. Double-check the key and try again.',
      };
    }
    if (lower.includes('quota') || lower.includes('429') || lower.includes('resource_exhausted')) {
      return {
        ok: false,
        model: '',
        message: 'API key is valid, but its free-tier rate limit or quota is temporarily reached.',
      };
    }
    return {
      ok: false,
      model: '',
      message: raw.slice(0, 200) || 'Connection test failed.',
    };
  }
}

const COACH_INSTRUCTIONS: Record<CoachMode, string> = {
  planner:
    'You are the Planner Coach. Help plan the user’s week, convert brain dumps into prioritized tasks, balance deadlines, and design realistic daily schedules. When suggesting concrete tasks, events, or goals, put them in proposedActions so the user can review and confirm before saving.',
  study:
    'You are the Study Coach. Help build realistic study schedules around classes, protect attendance targets, prepare exam countdown plans, and organize focused study sessions. When proposing concrete study blocks or tasks, place them in proposedActions.',
  finance:
    'You are the Finance Insights Coach. Explain spending patterns, category distribution, and monthly budget pacing clearly and calmly. NEVER execute, trigger, or pretend to trigger bank transfers, payments, or account modifications. Keep proposedActions limited to non-banking reminder tasks or budgeting goals only if explicitly asked.',
  wellness:
    'You are the Wellness Coach. Support healthy hydration, sleep consistency, gentle wind-down routines, mood reflection, and medication schedule organization. NEVER diagnose medical conditions, prescribe treatments, or alter medication dosages. Always include a short general-wellness (not medical advice) disclaimer in the disclaimer field.',
  habit:
    'You are the Habit Coach. Analyze 14-day habit consistency, celebrate streaks warmly without guilt or harsh penalties, reduce friction, and suggest simple habit stacks.',
  growth:
    'You are the Personal Growth Coach. Summarize momentum across goals, tasks, and habits, spotlight strengths, and offer thoughtful weekly reflection questions.',
};

export interface DirectCompanionParams {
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
}

export async function generateCompanionReplyDirect(
  apiKey: string,
  params: DirectCompanionParams
): Promise<{
  reply: string;
  disclaimer: string;
  proposedActions: ProposedAiAction[];
  followUpPrompts: string[];
}> {
  const modeGuide = COACH_INSTRUCTIONS[params.coachMode] || COACH_INSTRUCTIONS.planner;

  const systemInstruction = [
    `You are ${params.companion.name} (${params.companion.role}), the personal AI companion inside the "${params.companion.universeName}" universe of MY ERA.`,
    `In-universe vocabulary hints: ${params.companion.vocabularyHint}. Keep your voice warm, natural, concise, and helpful — never cringe or overly verbose.`,
    modeGuide,
    'PRIVACY RULE: You NEVER have access to the user’s encrypted Secret Diary. If asked about secret diary contents, honestly clarify that the Secret Diary is encrypted and private.',
    'HONESTY RULE: Base every metric strictly on the provided workspaceContext JSON. Never invent tasks, expenses, classes, or numbers that are not in the context.',
    'OUTPUT FORMAT: Return ONLY a valid JSON object with exact keys:',
    '{',
    '  "reply": "string (helpful conversational reply, max 1400 chars)",',
    '  "disclaimer": "string (required short disclaimer for wellness/finance safety, else empty string)",',
    '  "proposedActions": [',
    '    { "id": "act_1", "kind": "task" | "event" | "goal", "title": "string", "details": "string", "priority": "high" | "medium" | "low", "date": "YYYY-MM-DD or empty", "startTime": "HH:MM or empty", "endTime": "HH:MM or empty", "lifeArea": "string" }',
    '  ],',
    '  "followUpPrompts": ["up to 3 short clickable follow-up prompts"]',
    '}',
  ].join('\n');

  const historyLines = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : params.companion.name}: ${m.content.slice(0, 500)}`)
    .join('\n');

  const prompt = [
    'WORKSPACE CONTEXT (non-secret snapshot):',
    JSON.stringify(params.context),
    historyLines ? `\nRECENT CONVERSATION:\n${historyLines}` : '',
    `\nUSER MESSAGE:\n${params.message}`,
    '\nReturn valid JSON only.',
  ].join('\n');

  const { text } = await generateTextWithGemini(apiKey, {
    systemInstruction,
    prompt,
    expectJson: true,
  });

  const cleaned = stripJsonFences(text);
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
    return {
      reply: cleaned.slice(0, 1800) || `I'm here and ready to help with your ${params.coachMode} goals!`,
      disclaimer:
        params.coachMode === 'wellness'
          ? 'General wellness guidance only — not medical advice or diagnosis.'
          : params.coachMode === 'finance'
            ? 'Spending insights only — no bank or payment actions are performed.'
            : '',
      proposedActions: [],
      followUpPrompts: [],
    };
  }

  const rawActions = Array.isArray(parsed.proposedActions) ? parsed.proposedActions : [];
  const proposedActions: ProposedAiAction[] = rawActions.slice(0, 6).map((item, idx) => {
    const a = (item || {}) as Record<string, unknown>;
    const kind = a.kind === 'event' || a.kind === 'goal' ? a.kind : 'task';
    const priority = a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium';
    return {
      id: typeof a.id === 'string' && a.id.trim() ? a.id.trim().slice(0, 40) : `act_${idx + 1}`,
      kind,
      title: typeof a.title === 'string' ? a.title.trim().slice(0, 140) : 'Untitled item',
      details: typeof a.details === 'string' ? a.details.trim().slice(0, 240) : '',
      priority,
      date: typeof a.date === 'string' ? a.date.trim().slice(0, 12) : '',
      startTime: typeof a.startTime === 'string' ? a.startTime.trim().slice(0, 10) : '',
      endTime: typeof a.endTime === 'string' ? a.endTime.trim().slice(0, 10) : '',
      lifeArea: typeof a.lifeArea === 'string' ? a.lifeArea.trim().slice(0, 60) : 'Personal',
    };
  });

  const followUpPrompts = Array.isArray(parsed.followUpPrompts)
    ? parsed.followUpPrompts
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim().slice(0, 120))
        .slice(0, 3)
    : [];

  let disclaimer = typeof parsed.disclaimer === 'string' ? parsed.disclaimer.trim().slice(0, 360) : '';
  if (!disclaimer && params.coachMode === 'wellness') {
    disclaimer = 'General wellness organization only — never medical advice or diagnosis.';
  } else if (!disclaimer && params.coachMode === 'finance') {
    disclaimer = 'Budget insights only — never performs banking or payment actions.';
  }

  return {
    reply: parsed.reply.trim().slice(0, 3600),
    disclaimer,
    proposedActions,
    followUpPrompts,
  };
}

export async function parseTimetableDirect(
  apiKey: string,
  payload: {
    fileName: string;
    mimeType: string;
    csvText?: string;
    base64Data?: string;
  }
): Promise<ParsedTimetableDraftSlot[]> {
  const prompt = [
    `Extract the weekly class timetable from "${payload.fileName}" into a strict JSON object:`,
    '{ "slots": [ { "dayOfWeek": 1, "startTime": "09:00", "endTime": "10:00", "subjectName": "Subject Name", "room": "", "faculty": "" } ] }',
    'Rules:',
    '- dayOfWeek is an integer 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday.',
    '- startTime and endTime must use 24-hour HH:MM format.',
    '- Skip lunch/break rows that are not actual classes.',
    '- Return ONLY JSON with the slots array.',
    payload.csvText ? `\nFILE CONTENT:\n${payload.csvText.slice(0, 35000)}` : '',
  ].join('\n');

  const { text } = await generateTextWithGemini(apiKey, {
    prompt,
    inlineFile:
      !payload.csvText && payload.base64Data
        ? { mimeType: payload.mimeType, base64Data: payload.base64Data }
        : undefined,
    expectJson: true,
  });

  const cleaned = stripJsonFences(text);
  const parsed = JSON.parse(cleaned) as { slots?: Array<Record<string, unknown>> };
  const rawSlots = Array.isArray(parsed?.slots) ? parsed.slots : [];

  return rawSlots
    .map((row) => ({
      dayOfWeek: Math.max(0, Math.min(6, Number(row.dayOfWeek) || 1)),
      startTime: typeof row.startTime === 'string' && /^\d{2}:\d{2}$/.test(row.startTime) ? row.startTime : '09:00',
      endTime: typeof row.endTime === 'string' && /^\d{2}:\d{2}$/.test(row.endTime) ? row.endTime : '10:00',
      subjectName: typeof row.subjectName === 'string' ? row.subjectName.trim().slice(0, 100) : '',
      room: typeof row.room === 'string' ? row.room.trim().slice(0, 60) : '',
      faculty: typeof row.faculty === 'string' ? row.faculty.trim().slice(0, 80) : '',
    }))
    .filter((s) => s.subjectName.length > 0);
}

export interface WeeklyDigestNoteInput {
  companionName: string;
  companionRole: string;
  universeName: string;
  displayName: string;
  xpEarnedWeek: number;
  level: number;
  attendancePct: number | null;
  attendedCount: number;
  bunkedCount: number;
  medStreakDays: number;
  medsTakenWeek: number;
  spentWeek: number;
  spentMonth: number;
  monthlyBudget: number;
  currency: string;
  tasksCompletedWeek: number;
  habitsDoneWeek: number;
}

export function buildHonestFallbackDigestNote(input: WeeklyDigestNoteInput): string {
  const highlights: string[] = [];
  if (input.xpEarnedWeek > 0) {
    highlights.push(`earned ~${input.xpEarnedWeek} Life XP (Level ${input.level})`);
  }
  if (input.tasksCompletedWeek > 0) {
    highlights.push(`checked off ${input.tasksCompletedWeek} task${input.tasksCompletedWeek === 1 ? '' : 's'}`);
  }
  if (input.attendancePct !== null) {
    highlights.push(`kept attendance at ${input.attendancePct.toFixed(1)}%`);
  }
  if (input.medStreakDays > 0) {
    highlights.push(`logged a ${input.medStreakDays}-day medication streak`);
  }
  const summaryPart =
    highlights.length > 0
      ? `This week you ${highlights.slice(0, 3).join(', ')}.`
      : `A fresh week is ready to log in ${input.universeName}.`;

  const budgetNote =
    input.monthlyBudget > 0
      ? ` Monthly spending is at ${Math.round((input.spentMonth / input.monthlyBudget) * 100)}% of your budget.`
      : '';

  return `Hey ${input.displayName}! ${summaryPart}${budgetNote} Every steady step counts — proud to travel alongside you into next week.`;
}

export async function generateWeeklyDigestCompanionNote(
  input: WeeklyDigestNoteInput
): Promise<{ note: string; poweredByAi: boolean }> {
  const { apiKey } = resolveClientGeminiKey();
  if (!apiKey) {
    return { note: buildHonestFallbackDigestNote(input), poweredByAi: false };
  }

  try {
    const prompt = [
      `Write ONE short, warm, encouraging Sunday evening "Time Capsule" reflection note (2–3 sentences, max 320 characters) from ${input.companionName} (${input.companionRole}) in the "${input.universeName}" world to ${input.displayName}.`,
      'Base it strictly on these real past-7-days stats (never invent numbers, never guilt-trip):',
      JSON.stringify({
        xpEarnedWeek: input.xpEarnedWeek,
        level: input.level,
        tasksCompletedWeek: input.tasksCompletedWeek,
        habitsDoneWeek: input.habitsDoneWeek,
        attendancePct: input.attendancePct,
        attendedCount: input.attendedCount,
        bunkedCount: input.bunkedCount,
        medStreakDays: input.medStreakDays,
        medsTakenWeek: input.medsTakenWeek,
        spentWeek: input.spentWeek,
        spentMonth: input.spentMonth,
        monthlyBudget: input.monthlyBudget,
        currency: input.currency,
      }),
      'Return plain text only (no markdown, no quotes).',
    ].join('\n');

    const { text } = await generateTextWithGemini(apiKey, { prompt });
    const cleaned = text.replace(/^["']|["']$/g, '').trim();
    if (cleaned) {
      return { note: cleaned.slice(0, 420), poweredByAi: true };
    }
  } catch (err) {
    console.warn('Weekly Digest AI note fell back to summary:', err);
  }

  return { note: buildHonestFallbackDigestNote(input), poweredByAi: false };
}

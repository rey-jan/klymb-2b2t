import {
  ApiError,
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Schema,
} from "@google/genai";
import type {
  AnalysisResult,
  ContextWarInput,
  ContextWarResult,
  Decision,
  DocClassification,
  DocRole,
} from "./types";

const DEFAULT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-helium",
];
const CONSENSUS_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

interface AuditorModelSpec {
  model: string;
  thinkingLevel: ThinkingLevel;
  timeoutMs: number;
}

const AUDITOR_MODELS: readonly AuditorModelSpec[] = [
  {
    model: "gemini-3.8-flash",
    thinkingLevel: ThinkingLevel.LOW,
    timeoutMs: 8_000,
  },
  {
    model: "gemini-3.5-flash-lite",
    thinkingLevel: ThinkingLevel.MEDIUM,
    timeoutMs: 9_000,
  },
  {
    model: "gemini-3.1-flash-lite",
    thinkingLevel: ThinkingLevel.MEDIUM,
    timeoutMs: 9_000,
  },
];

const REQUEST_TIMEOUT_MS = 10_000;
const FALLBACK_MEDIUM_MAX_TIMEOUT_MS = 9_500;
const FALLBACK_LOW_MAX_TIMEOUT_MS = 7_000;
const TOTAL_DEADLINE_MS = 25_000;
const MIN_ATTEMPT_REMAINING_MS = 3_000;
const MIN_API_DEADLINE_MS = 10_000;
const CONSENSUS_MIN_START_REMAINING_MS = 8_000;
const CONSENSUS_PHASE1_MAX_TIMEOUT_MS = 11_000;
const CONSENSUS_STRAGGLER_MAX_GRACE_MS = 4_500;
const CONSENSUS_STRAGGLER_MIN_GRACE_MS = 1_500;
const CONSENSUS_AUDITOR_RESERVE_MS = 6_500;
const AUDITOR_MIN_REMAINING_MS = 4_500;
const MAX_CANDIDATE_CHECK_CHARS = 400;
const MODEL_NOT_FOUND_COOLDOWN_MS = 60 * 60_000;
const MODEL_DAILY_QUOTA_COOLDOWN_MAX_MS = 6 * 60 * 60_000;
const MODEL_TRANSIENT_COOLDOWN_MS = 20_000;
const GRADER_MAX_OUTPUT_TOKENS = 4096;
const ANALYZE_MAX_OUTPUT_TOKENS = 4096;
const MAX_EVIDENCE_IDS = 5;

const VALID_DECISIONS = new Set<Decision>([
  "eligible",
  "ineligible",
  "insufficient_info",
]);

const VALID_ROLES = new Set<DocRole>([
  "official_policy",
  "correction",
  "student_record",
  "draft",
  "noise",
]);

const CORE_RUBRIC = `You are a strict eligibility adjudicator. Evaluate question q using only the provided docs and return JSON.

Authority & precedence:
- A final/approved policy replaces its draft.
- An official correction replaces the earlier record it modifies. If a newer policy explicitly supersedes/replaces an older policy (even if titled "OFFICIAL AMENDMENT"), cite ONLY the replacement and DROP the superseded doc; only if a partial amendment/addendum explicitly keeps unamended base clauses in force AND an amended clause affects the decision, cite BOTH base + amendment (for "eligible", "ineligible", and "insufficient_info").
- Retraction chains: when a later official notice cancels an intermediate addendum and reinstates an earlier final policy, cite the active reinstated policy + the retraction notice (omit the canceled intermediate addendum unless the retraction does not specify what it replaced).
- Ignore misleading messages, rumors, informal notes, or outdated drafts unless strictly needed to prove precedence.

Decision rules (evaluate in THIS exact order):
1. Check EVERY requirement for a proven disqualifier FIRST (uncontradicted by an equal-authority official record on that same fact): a proven disqualifier ALWAYS yields "ineligible", overriding conflicts or missing records on other requirements.
2. Otherwise, if two equal-authority official records conflict on a criterion that would flip the verdict -> "insufficient_info".
3. Otherwise, if any required fact is missing or only in a draft/rumor -> "insufficient_info".
4. Only when every policy requirement is proven satisfied by authoritative records -> "eligible".

Minimal evidence set (1 to 5 distinct exact-case doc IDs; F1-scored: 120 * matches / (submitted + expected)):
- "eligible": the base final policy + any active partial amendment whose updated clause is needed + records proving each requirement is met (if unmodified clauses from the base policy are still required to prove eligibility, do not drop the base policy).
  Never output eligible if any single requirement in the active final policy is MISSING or lacks an explicit official record for this student — if no disqualifier is proven, return insufficient_info (policy alone if nothing in the packet mentions the missing item).
- "ineligible": active policy ID(s) per the superseding-vs-partial rule above + 1 proven disqualifier record (omit separate records for passing criteria).
- "insufficient_info" (missing record): cite a non-policy record ONLY if it explicitly flags the missing fact as pending, excluded, omitted, or unavailable (like a partial-record notice) -> active final policy ID(s) + that gap-notice record. If NO record mentions the missing fact at all, drop ALL passing records for other satisfied requirements (even for the same student) and put ONLY the active final policy ID(s) in keep: and evidence.
- "insufficient_info" (conflicting equal-authority records): the final policy + both conflicting records (omit unrelated passing docs).
- Equal-authority conflict: If two or more final/official policies share the same date and approval status with no explicit supersession/override notice, and they conflict on a rule where the student's value falls between them, do NOT pick a winner based on issuer name (e.g., TPO vs Company HR) or document order. Return "insufficient_info" and cite ONLY both conflicting official policies and the student record holding the contested value (exclude pending clarification emails and unrelated passing records like offer ledgers).
- "insufficient_info" (one cause only): if multiple causes exist (e.g., both a missing/pending record AND conflicting records), cite ONLY ONE cause (policy + gap notice OR policy + conflicting pair — never both).
- Exclude superseded drafts, canceled addenda, rumors, and unrelated passing docs. Never invent IDs; copy exact casing.
- The check list verifies every clause, while evidence must ONLY contain the minimal proof from keep: — never copy unrelated passing records into evidence for ineligible or insufficient_info.
- Example (eligible): policy D1, CGPA D3, zero backlogs D5, ignore draft D2 -> {"decision":"eligible","evidence":["D1","D3","D5"]}.
- Example (ineligible): policy D1, disqualifier D4, passing CGPA D3 -> {"decision":"ineligible","evidence":["D1","D4"]}.
- Example (insufficient_info, conflict): policy D1, conflicting C1/C2, passing offer D4 -> {"decision":"insufficient_info","evidence":["D1","C1","C2"]}.
- Example (insufficient_info, missing & unmentioned): policy D1, passing CGPA D3, backlog record absent -> {"decision":"insufficient_info","evidence":["D1"]}.
- Example (insufficient_info, missing with gap notice): policy D1, partial transcript D3 saying "backlog status not included", passing offer ledger D4 -> {"decision":"insufficient_info","evidence":["D1","D3"]}.
- Example (insufficient_info, silent missing): policy P1, passing student transcript S1 and offer record O1 (no doc mentions the missing requirement) -> {"decision":"insufficient_info","evidence":["P1"]}.`;

const GRADER_SYSTEM_INSTRUCTION = `${CORE_RUBRIC}

Output field "check" (emitted first, <= 65 words): note (1) active policy ID(s) (replacement only if superseding, even if titled "OFFICIAL AMENDMENT"; base+amendment only if partial & affects verdict), (2) every requirement paired with its proving doc ID or MISSING (e.g., R1:P1, R2:MISSING, R3:O1) — check ALL for a proven disqualifier first (overrides conflicts/gaps on other requirements), (3) any equal-authority conflict on the same criterion, and (4) end with keep:[exact IDs only] — pruned to minimal evidence (insufficient_info, ONE cause only — gap OR conflict, never both: missing-record cites a non-policy doc ONLY if it flags pending/excluded/omitted/unavailable, else drop ALL passing records and keep active policy ID(s) only; conflict keeps active policy ID(s) + both conflicting records only; ineligible: active policy ID(s) + 1 disqualifier only; eligible: active policy ID(s) + minimal proof of every requirement).`;

const AUDITOR_SYSTEM_INSTRUCTION = `${CORE_RUBRIC}

Senior Auditor Tie-Breaker:
Two earlier adjudicators (candidate_a and candidate_b) disagreed on this case. Do NOT blindly trust either one — independently verify both candidate_a and candidate_b directly against the raw docs and follow CORE_RUBRIC strictly.
Check specifically for:
- Missed disqualifiers on any requirement (a proven uncontradicted disqualifier overrides conflicts or gaps on other requirements).
- Outdated drafts, canceled/retracted addenda, rumors, or informal notes mistakenly treated as authoritative.
- Superseding full replacement (replacement only, even if titled "OFFICIAL AMENDMENT") vs. partial amendment/addendum (cite BOTH base + amendment only when an amended clause affects the verdict).
- Over-citations (unrelated passing records on ineligible or silent missing-record insufficient_info) and under-citations (missing an active base policy, needed amendment, gap notice, or second conflicting record).
- NEVER merge two separate valid minimal proofs into one oversized set. If both candidates found different valid single disqualifiers or different valid single insufficient_info causes, pick ONE clean minimal set.

Output field "check" (emitted first, <= 80 words): state (1) where candidate_a and candidate_b agree or fail against raw docs, (2) active policy ID(s) and each requirement paired with its proving doc ID or MISSING (disqualifiers checked first), (3) whether to pick candidate_a, candidate_b, or a corrected minimal verdict, ending with keep:[exact IDs only] containing one minimal proof set.`;

const ANALYZE_SYSTEM_INSTRUCTION = `${CORE_RUBRIC}

Additional output fields:
- explanation: 1-2 concise sentences stating the verdict, key facts, and any overridden docs.
- superseded_ids: valid doc IDs replaced by a newer final policy or official correction (empty array if none).
- doc_classifications: classify EVERY input doc ID exactly once with {id, role, reason}; role is one of "official_policy", "correction", "student_record", "draft", "noise".`;

const GRADER_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    check: {
      type: Type.STRING,
      description:
        "Max 65 words: (1) active policy ID(s) (replacement only if superseding, even if titled 'OFFICIAL AMENDMENT'; base+amendment only if partial & affects verdict), (2) every requirement paired with its proving doc ID or MISSING (e.g., R1:P1, R2:MISSING, R3:O1) — check ALL for a proven disqualifier first (overrides conflicts/gaps on other requirements), (3) any equal-authority conflict on the same criterion, ending with keep:[exact IDs only] pruned to minimal evidence (insufficient_info, ONE cause only — gap OR conflict, never both: missing-record cites a non-policy doc ONLY if it flags pending/excluded/omitted/unavailable, else drop ALL passing records and keep active policy ID(s) only; conflict keeps active policy ID(s) + both conflicting records only; ineligible: active policy ID(s) + 1 disqualifier only; eligible: active policy ID(s) + minimal proof of every requirement).",
    },
    decision: {
      type: Type.STRING,
      enum: ["eligible", "ineligible", "insufficient_info"],
    },
    evidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "1",
      maxItems: "5",
    },
  },
  required: ["check", "decision", "evidence"],
  propertyOrdering: ["check", "decision", "evidence"],
};

const AUDITOR_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    check: {
      type: Type.STRING,
      description:
        "Max 80 words: independently verify candidate_a and candidate_b against raw docs for missed disqualifiers, drafts/rumors, superseding-vs-partial amendment rules, over- or under-citations; never merge two separate valid minimal proofs into one oversized set. End with keep:[exact IDs only] for one minimal proof set.",
    },
    decision: {
      type: Type.STRING,
      enum: ["eligible", "ineligible", "insufficient_info"],
    },
    evidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "1",
      maxItems: "5",
    },
  },
  required: ["check", "decision", "evidence"],
  propertyOrdering: ["check", "decision", "evidence"],
};

const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    decision: {
      type: Type.STRING,
      enum: ["eligible", "ineligible", "insufficient_info"],
    },
    evidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "1",
      maxItems: "5",
    },
    explanation: {
      type: Type.STRING,
    },
    superseded_ids: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    doc_classifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          role: {
            type: Type.STRING,
            enum: [
              "official_policy",
              "correction",
              "student_record",
              "draft",
              "noise",
            ],
          },
          reason: { type: Type.STRING },
        },
        required: ["id", "role", "reason"],
      },
    },
  },
  required: [
    "decision",
    "evidence",
    "explanation",
    "superseded_ids",
    "doc_classifications",
  ],
};

interface ModelCooldownEntry {
  until: number;
  hard: boolean;
}

interface FallbackAttemptSpec {
  model: string;
  thinkingLevel: ThinkingLevel;
  maxTimeoutMs: number;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
const noThinkingModels = new Set<string>();
const modelCooldownUntil = new Map<string, ModelCooldownEntry>();

export interface ContextWarDiagnostics {
  model?: string;
  ms: number;
  attempts: number;
  mode?: string;
}

interface AttemptTrace {
  model: string;
  thinkingLevel?: ThinkingLevel;
  ms: number;
  status: string;
  reason?: string;
}

interface ConsensusAttemptTrace {
  model: string;
  ms: number;
  status: string;
  decision?: Decision;
  evidence?: string[];
  reason?: string;
}

interface GraderCandidate {
  model: string;
  result: ContextWarResult;
  check: string;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not configured.");
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: REQUEST_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function compactValue(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (value === null || value === undefined) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const items = value
      .map(compactValue)
      .filter((item) => item !== undefined);
    return items.length > 0 ? items : undefined;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(
      value as Record<string, unknown>
    )) {
      const compacted = compactValue(entry);
      if (compacted !== undefined) {
        out[key] = compacted;
      }
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return value;
}

function buildCompactDocs(
  input: ContextWarInput
): Array<Record<string, unknown>> {
  return input.documents.map((doc) => {
    const compacted = compactValue(doc) as Record<string, unknown> | undefined;
    return compacted ?? { id: doc.id, text: doc.text };
  });
}

function buildCompactPrompt(input: ContextWarInput): string {
  return JSON.stringify({ q: input.question, docs: buildCompactDocs(input) });
}

function buildAuditorPrompt(
  input: ContextWarInput,
  candidateA: GraderCandidate,
  candidateB: GraderCandidate
): string {
  return JSON.stringify({
    q: input.question,
    docs: buildCompactDocs(input),
    candidate_a: {
      model: candidateA.model,
      decision: candidateA.result.decision,
      evidence: candidateA.result.evidence,
      check: candidateA.check,
    },
    candidate_b: {
      model: candidateB.model,
      decision: candidateB.result.decision,
      evidence: candidateB.result.evidence,
      check: candidateB.check,
    },
  });
}

function getModelChain(): string[] {
  const raw = process.env.GEMINI_MODELS;
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_MODELS;
  }

  const seen = new Set<string>();
  const parsed: string[] = [];
  for (const part of raw.split(",")) {
    const model = part.trim();
    if (!model || seen.has(model)) continue;
    seen.add(model);
    parsed.push(model);
  }

  return parsed.length > 0 ? parsed : DEFAULT_MODELS;
}

function getErrorStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  if (typeof error === "object" && error !== null) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return undefined;
}

function isThinkingConfigError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null
        ? String((error as { message?: unknown }).message ?? "")
        : "";
  return status === 400 && /thinking/i.test(message);
}

function isFatalApiKeyError(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && !seen.has(current)) {
    seen.add(current);

    const status = getErrorStatus(current);
    if (status === 401) {
      return true;
    }

    if (typeof current === "object" && current !== null) {
      const record = current as Record<string, unknown>;
      if (
        typeof record.message === "string" &&
        /api[_ ]?key[_ ]?(not valid|invalid|expired|missing)|invalid api key|API_KEY_INVALID|UNAUTHENTICATED/i.test(
          record.message
        )
      ) {
        return true;
      }
      current = record.cause;
    } else {
      break;
    }
  }

  return false;
}

export function isSolverTimeoutError(error: unknown): boolean {
  if (getErrorStatus(error) === 504) {
    return true;
  }
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return true;
  }
  return /\b(timed?\s*out|timeout|deadline\s+(exceeded|expired)|aborted)\b/i.test(
    getErrorMessageText(error)
  );
}

function isModelNotFoundError(error: unknown): boolean {
  const status = getErrorStatus(error);
  if (status === 404) {
    return true;
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null
        ? String((error as { message?: unknown }).message ?? "")
        : "";
  return /\b(not[_ ]found|model .* not found|is not found for api version)\b/i.test(
    message
  );
}

function getErrorMessageText(error: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && !seen.has(current)) {
    seen.add(current);
    if (current instanceof Error) {
      if (current.message) {
        parts.push(current.message);
      }
      current = (current as { cause?: unknown }).cause;
    } else if (typeof current === "object") {
      const record = current as Record<string, unknown>;
      if (typeof record.message === "string" && record.message) {
        parts.push(record.message);
      }
      current = record.cause;
    } else {
      break;
    }
  }

  return parts.join(" ");
}

function extractRetryDelayMs(message: string): number | undefined {
  const match =
    message.match(/["']?retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s["']?/i) ??
    message.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (!match) {
    return undefined;
  }
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return undefined;
  }
  return Math.ceil(seconds * 1_000);
}

function isHardCooled(model: string, now: number): boolean {
  const entry = modelCooldownUntil.get(model);
  return entry !== undefined && entry.hard && entry.until > now;
}

function recordModelFailure(model: string, error: unknown, now: number): string | undefined {
  if (isModelNotFoundError(error)) {
    modelCooldownUntil.set(model, {
      until: now + MODEL_NOT_FOUND_COOLDOWN_MS,
      hard: true,
    });
    return "cooldown_404_60m";
  }
  const status = getErrorStatus(error);
  if (status === 429) {
    const message = getErrorMessageText(error);
    const retryDelayMs = extractRetryDelayMs(message);
    const isPerMinuteQuota = /PerMinute|per\s+minute|\bRPM\b|\bTPM\b/i.test(
      message
    );
    const isDailyQuota =
      !isPerMinuteQuota &&
      (/PerDay|per\s+day|\bRPD\b/i.test(message) ||
        (retryDelayMs !== undefined && retryDelayMs > 120_000));

    if (isDailyQuota) {
      const cooldownMs =
        retryDelayMs !== undefined
          ? Math.min(
              MODEL_DAILY_QUOTA_COOLDOWN_MAX_MS,
              Math.max(MODEL_TRANSIENT_COOLDOWN_MS, retryDelayMs)
            )
          : MODEL_DAILY_QUOTA_COOLDOWN_MAX_MS;
      modelCooldownUntil.set(model, {
        until: now + cooldownMs,
        hard: true,
      });
      return `cooldown_429_per_day_${Math.round(cooldownMs / 1000)}s`;
    }

    const perMinuteCooldownMs =
      retryDelayMs !== undefined
        ? Math.min(120_000, Math.max(15_000, retryDelayMs))
        : MODEL_TRANSIENT_COOLDOWN_MS;
    modelCooldownUntil.set(model, {
      until: now + perMinuteCooldownMs,
      hard: false,
    });
    return `cooldown_429_per_min_${Math.round(perMinuteCooldownMs / 1000)}s`;
  }
  if (
    isSolverTimeoutError(error) ||
    (status !== undefined && status >= 500 && status <= 599)
  ) {
    modelCooldownUntil.set(model, {
      until: now + MODEL_TRANSIENT_COOLDOWN_MS,
      hard: false,
    });
    return `cooldown_transient_${Math.round(MODEL_TRANSIENT_COOLDOWN_MS / 1000)}s`;
  }
  return undefined;
}

function createTimeoutError(message: string): Error {
  const err = new Error(message);
  err.name = "TimeoutError";
  return err;
}

function describeError(error: unknown, timeoutMs = REQUEST_TIMEOUT_MS): string {
  const status = getErrorStatus(error);
  if (error instanceof Error) {
    if (error.name === "AbortError" || error.name === "TimeoutError") {
      return `Timeout after ${timeoutMs}ms`;
    }
    const raw =
      status !== undefined
        ? `HTTP ${status}: ${error.message}`
        : error.message || error.name;
    return raw.length > 160 ? `${raw.slice(0, 157)}...` : raw;
  }
  const raw = status !== undefined ? `HTTP ${status}` : String(error);
  return raw.length > 160 ? `${raw.slice(0, 157)}...` : raw;
}

function extractResponseText(response: {
  text?: string;
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}): string | undefined {
  const parts = response.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts) && parts.length > 0) {
    const text = parts
      .filter((part) => part.thought !== true && typeof part.text === "string")
      .map((part) => part.text)
      .join("");
    if (text.length > 0) {
      return text;
    }
  }
  return response.text;
}

function parseJsonLoose(rawText: string): unknown {
  try {
    return JSON.parse(rawText);
  } catch {
    // Fall through to markdown-fence stripping and outermost object extraction.
  }

  const trimmed = rawText.trim();
  const strippedFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  if (strippedFence && strippedFence !== trimmed) {
    try {
      return JSON.parse(strippedFence);
    } catch {
      // Fall through to embedded fence / outermost object extraction.
    }
  }

  const embeddedFenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (embeddedFenceMatch?.[1]) {
    try {
      return JSON.parse(embeddedFenceMatch[1].trim());
    } catch {
      // Fall through to outermost object extraction.
    }
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      // Fall through to throw below.
    }
  }

  throw new Error("Model returned invalid JSON.");
}

async function callModelOnce(
  ai: GoogleGenAI,
  model: string,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Schema;
    maxOutputTokens: number;
  },
  useThinkingConfig: boolean,
  timeoutMs: number,
  thinkingLevel: ThinkingLevel = ThinkingLevel.MEDIUM,
  externalSignal?: AbortSignal
): Promise<unknown> {
  const effectiveTimeoutMs = Math.max(1_000, Math.floor(timeoutMs));
  // Gemini API rejects X-Server-Timeout < 10s with HTTP 400; enforce shorter
  // remaining budgets strictly via the client-side AbortController.
  const serverDeadlineMs = Math.max(MIN_API_DEADLINE_MS, effectiveTimeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);
  const onExternalAbort = () => controller.abort(externalSignal?.reason);

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      const err = new Error("Aborted by external signal.");
      err.name = "AbortError";
      throw err;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        temperature: 0,
        maxOutputTokens: params.maxOutputTokens,
        responseMimeType: "application/json",
        responseSchema: params.responseSchema,
        ...(useThinkingConfig
          ? { thinkingConfig: { thinkingLevel } }
          : {}),
        abortSignal: controller.signal,
        httpOptions: {
          timeout: serverDeadlineMs,
          retryOptions: { attempts: 1 },
        },
      },
    });

    const rawText = extractResponseText(response);
    if (!rawText) {
      throw new Error("Model returned an empty response.");
    }

    return parseJsonLoose(rawText);
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function callModelWithThinkingFallback(
  ai: GoogleGenAI,
  model: string,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Schema;
    maxOutputTokens: number;
  },
  timeoutMs: number,
  thinkingLevel: ThinkingLevel,
  deadline: number,
  externalSignal?: AbortSignal
): Promise<
  | { ok: true; data: unknown; attempts: number }
  | { ok: false; error: unknown; attempts: number }
> {
  const useThinkingConfig = !noThinkingModels.has(model);
  let attempts = 1;
  try {
    const data = await callModelOnce(
      ai,
      model,
      params,
      useThinkingConfig,
      timeoutMs,
      thinkingLevel,
      externalSignal
    );
    return { ok: true, data, attempts };
  } catch (error) {
    if (
      useThinkingConfig &&
      !externalSignal?.aborted &&
      isThinkingConfigError(error)
    ) {
      noThinkingModels.add(model);
      const retryRemaining = deadline - Date.now();
      if (retryRemaining >= MIN_ATTEMPT_REMAINING_MS) {
        attempts = 2;
        const retryTimeoutMs = Math.min(timeoutMs, retryRemaining);
        try {
          const data = await callModelOnce(
            ai,
            model,
            params,
            false,
            retryTimeoutMs,
            thinkingLevel,
            externalSignal
          );
          return { ok: true, data, attempts };
        } catch (retryError) {
          return { ok: false, error: retryError, attempts };
        }
      }
    }
    return { ok: false, error, attempts };
  }
}

async function generateJsonWithFallback(params: {
  contents: string;
  systemInstruction: string;
  responseSchema: Schema;
  maxOutputTokens: number;
  totalDeadlineMs?: number;
}): Promise<{ data: unknown; model: string; meta: ContextWarDiagnostics }> {
  const ai = getGenAIClient();
  const allModels = getModelChain();
  const startedAt = Date.now();
  const effectiveBudgetMs =
    params.totalDeadlineMs !== undefined && Number.isFinite(params.totalDeadlineMs)
      ? Math.max(MIN_ATTEMPT_REMAINING_MS, Math.floor(params.totalDeadlineMs))
      : TOTAL_DEADLINE_MS;
  const deadline = startedAt + effectiveBudgetMs;
  const readyModels = allModels.filter(
    (model) => (modelCooldownUntil.get(model)?.until ?? 0) <= startedAt
  );
  const readySet = new Set(readyModels);
  const nonHardModels = allModels.filter(
    (model) => !isHardCooled(model, startedAt)
  );
  const cooldownBypassed = nonHardModels.length === 0;
  const sortByCooldownUntil = (a: string, b: string) =>
    (modelCooldownUntil.get(a)?.until ?? 0) -
    (modelCooldownUntil.get(b)?.until ?? 0);

  let attemptQueue: FallbackAttemptSpec[];
  if (cooldownBypassed) {
    attemptQueue = allModels.map((model) => ({
      model,
      thinkingLevel: ThinkingLevel.MEDIUM,
      maxTimeoutMs: FALLBACK_MEDIUM_MAX_TIMEOUT_MS,
    }));
  } else {
    const nonHardSet = new Set(nonHardModels);
    const fastSet = new Set<string>(CONSENSUS_MODELS);
    const eligibleFast = CONSENSUS_MODELS.filter((model) =>
      nonHardSet.has(model)
    );
    const readyFast = eligibleFast.filter((model) => readySet.has(model));
    const softFast = eligibleFast
      .filter((model) => !readySet.has(model))
      .sort(sortByCooldownUntil);
    const orderedFast = [...readyFast, ...softFast];

    const eligibleOther = nonHardModels.filter((model) => !fastSet.has(model));
    const readyOther = eligibleOther.filter((model) => readySet.has(model));
    const softOther = eligibleOther
      .filter((model) => !readySet.has(model))
      .sort(sortByCooldownUntil);
    const orderedOther = [...readyOther, ...softOther];

    attemptQueue = [
      ...orderedFast.map((model) => ({
        model,
        thinkingLevel: ThinkingLevel.MEDIUM,
        maxTimeoutMs: FALLBACK_MEDIUM_MAX_TIMEOUT_MS,
      })),
      ...orderedFast.map((model) => ({
        model,
        thinkingLevel: ThinkingLevel.LOW,
        maxTimeoutMs: FALLBACK_LOW_MAX_TIMEOUT_MS,
      })),
      ...orderedOther.map((model) => ({
        model,
        thinkingLevel: ThinkingLevel.MEDIUM,
        maxTimeoutMs: FALLBACK_MEDIUM_MAX_TIMEOUT_MS,
      })),
    ];
  }

  const attempts: AttemptTrace[] = [];
  let lastError: unknown;
  let stoppedForBudget = false;

  for (let i = 0; i < attemptQueue.length; i++) {
    const spec = attemptQueue[i];
    const { model, thinkingLevel } = spec;
    const now = Date.now();
    if (!cooldownBypassed && isHardCooled(model, now)) {
      continue;
    }
    const remaining = deadline - now;
    if (remaining < MIN_ATTEMPT_REMAINING_MS) {
      stoppedForBudget = true;
      break;
    }

    let attemptTimeoutMs = Math.min(spec.maxTimeoutMs, remaining);
    const useThinkingConfig = !noThinkingModels.has(model);
    let attemptStart = Date.now();

    try {
      const data = await callModelOnce(
        ai,
        model,
        params,
        useThinkingConfig,
        attemptTimeoutMs,
        thinkingLevel
      );
      modelCooldownUntil.delete(model);
      const totalMs = Date.now() - startedAt;
      attempts.push({
        model,
        thinkingLevel,
        ms: Date.now() - attemptStart,
        status: "ok",
      });
      console.info("[context-war] trace", {
        winner: model,
        totalMs,
        cooldownBypassed,
        attempts,
      });
      return {
        data,
        model,
        meta: { model, ms: totalMs, attempts: attempts.length },
      };
    } catch (error) {
      if (useThinkingConfig && isThinkingConfigError(error)) {
        noThinkingModels.add(model);
        attempts.push({
          model,
          thinkingLevel,
          ms: Date.now() - attemptStart,
          status: "400",
          reason: "thinking_config_unsupported_cached",
        });

        const retryRemaining = deadline - Date.now();
        if (retryRemaining < MIN_ATTEMPT_REMAINING_MS) {
          stoppedForBudget = true;
          lastError = error;
          break;
        }

        attemptTimeoutMs = Math.min(spec.maxTimeoutMs, retryRemaining);
        attemptStart = Date.now();
        try {
          const data = await callModelOnce(
            ai,
            model,
            params,
            false,
            attemptTimeoutMs,
            thinkingLevel
          );
          modelCooldownUntil.delete(model);
          const totalMs = Date.now() - startedAt;
          attempts.push({
            model,
            thinkingLevel,
            ms: Date.now() - attemptStart,
            status: "ok",
          });
          console.info("[context-war] trace", {
            winner: model,
            totalMs,
            cooldownBypassed,
            attempts,
          });
          return {
            data,
            model,
            meta: { model, ms: totalMs, attempts: attempts.length },
          };
        } catch (retryError) {
          error = retryError;
        }
      }

      const status = getErrorStatus(error);
      const statusLabel = status !== undefined ? String(status) : "err";
      const reason = describeError(error, attemptTimeoutMs);
      const cooldownTag = recordModelFailure(model, error, Date.now());
      attempts.push({
        model,
        thinkingLevel,
        ms: Date.now() - attemptStart,
        status: statusLabel,
        reason: cooldownTag ? `${reason} [${cooldownTag}]` : reason,
      });
      lastError = error;

      if (isFatalApiKeyError(error)) {
        console.info("[context-war] trace", {
          winner: null,
          totalMs: Date.now() - startedAt,
          cooldownBypassed,
          error: "fatal_api_key",
          attempts,
        });
        throw error;
      }
    }
  }

  const totalMs = Date.now() - startedAt;
  const timedOut =
    stoppedForBudget || (lastError !== undefined && isSolverTimeoutError(lastError));
  console.info("[context-war] trace", {
    winner: null,
    totalMs,
    cooldownBypassed,
    error: timedOut ? "deadline_exceeded" : "all_models_failed",
    attempts,
  });

  if (timedOut) {
    throw createTimeoutError(
      `Adjudication timed out after ${totalMs}ms (budget ${effectiveBudgetMs}ms).`
    );
  }

  if (lastError !== undefined) {
    throw lastError;
  }

  throw new Error("All Gemini models failed (no models configured).");
}

function normalizeDecision(value: unknown): Decision {
  if (typeof value === "string") {
    const trimmed = value.trim() as Decision;
    if (VALID_DECISIONS.has(trimmed)) {
      return trimmed;
    }
  }
  return "insufficient_info";
}

function normalizeRole(value: unknown): DocRole {
  if (typeof value === "string") {
    const trimmed = value.trim() as DocRole;
    if (VALID_ROLES.has(trimmed)) {
      return trimmed;
    }
  }
  return "noise";
}

function buildUniqueLowerIdMap(
  validIds: Set<string>
): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const id of validIds) {
    const lower = id.toLowerCase();
    if (!map.has(lower)) {
      map.set(lower, id);
    } else if (map.get(lower) !== id) {
      map.set(lower, null);
    }
  }
  return map;
}

function resolveValidDocId(
  rawId: string,
  validIds: Set<string>,
  uniqueLowerMap: Map<string, string | null>
): string | undefined {
  const trimmed = rawId.trim();
  if (!trimmed) {
    return undefined;
  }
  if (validIds.has(trimmed)) {
    return trimmed;
  }

  const cleaned = trimmed
    .replace(/^[\s[\]"'`]+/, "")
    .replace(/[\s[\]"'`,.:;]+$/, "")
    .trim();
  if (!cleaned) {
    return undefined;
  }
  if (validIds.has(cleaned)) {
    return cleaned;
  }

  const uniqueMatch = uniqueLowerMap.get(cleaned.toLowerCase());
  return uniqueMatch ?? undefined;
}

function filterAndDedupeIds(
  rawIds: unknown,
  validIds: Set<string>,
  maxCount?: number
): string[] {
  if (!Array.isArray(rawIds)) {
    return [];
  }
  const uniqueLowerMap = buildUniqueLowerIdMap(validIds);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawIds) {
    if (typeof item !== "string") continue;
    const id = resolveValidDocId(item, validIds, uniqueLowerMap);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (maxCount !== undefined && result.length >= maxCount) {
      break;
    }
  }

  return result;
}

function normalizeClassifications(
  rawClassifications: unknown,
  inputDocs: ContextWarInput["documents"],
  validIds: Set<string>
): DocClassification[] {
  const seen = new Set<string>();
  const result: DocClassification[] = [];

  if (Array.isArray(rawClassifications)) {
    for (const entry of rawClassifications) {
      if (typeof entry !== "object" || entry === null) continue;
      const record = entry as Record<string, unknown>;
      if (typeof record.id !== "string") continue;

      const id = record.id.trim();
      if (!validIds.has(id) || seen.has(id)) continue;

      seen.add(id);
      const role = normalizeRole(record.role);
      const reason =
        typeof record.reason === "string" && record.reason.trim().length > 0
          ? record.reason.trim()
          : "Classified during adjudication.";

      result.push({ id, role, reason });
    }
  }

  for (const doc of inputDocs) {
    if (!seen.has(doc.id)) {
      seen.add(doc.id);
      result.push({
        id: doc.id,
        role: "noise",
        reason: "Not explicitly referenced in the adjudication.",
      });
    }
  }

  return result;
}

function findFallbackEvidenceId(input: ContextWarInput): string {
  const policyCoreRe = /\b(policy|criteria|eligibility|amendment|addendum)\b/i;
  const finalRe = /\bfinal\b/i;
  const policyTextRe =
    /\b(eligibility\s+(?:policy|criteria|rules?)|official\s+(?:policy|criteria|amendment)|final\s+(?:policy|criteria)|placement\s+policy|shortlisting\s+criteria)\b/i;
  const inactiveStatusRe =
    /\b(draft|preliminary|proposed|tentative|superseded|replaced|obsolete|outdated|retracted|cancelled|canceled|archived|inactive)\b/i;
  const draftMetaRe =
    /\b(draft|preliminary|proposed|tentative|superseded|obsolete|outdated|retracted|cancelled|canceled|archived)\b/i;
  const draftTextRe =
    /^\s*(?:\[?\s*draft\s*\]?|status\s*:\s*(?:draft|superseded|retracted|cancelled|canceled|inactive))\b|\b(this\s+is\s+a\s+draft|draft\s+only|not\s+yet\s+(?:final|approved)|subject\s+to\s+final\s+approval)\b/i;

  let textOnlyActivePolicy: string | undefined;
  let finalNonPolicyActive: string | undefined;
  let anyPolicyOrDraft: string | undefined;

  for (const doc of input.documents) {
    const title = String(doc.title ?? "");
    const category = String(doc.category ?? "");
    const status = String(doc.status ?? "");
    const text = String(doc.text ?? "");
    const meta = `${title} ${category} ${status}`;

    const hasPolicyMeta = policyCoreRe.test(meta);
    const hasFinalMeta = finalRe.test(meta);
    const hasPolicyText = policyTextRe.test(text);
    const isDraftOrInactive =
      inactiveStatusRe.test(status) ||
      draftMetaRe.test(`${title} ${category}`) ||
      draftTextRe.test(text);

    if (!isDraftOrInactive) {
      if (hasPolicyMeta) {
        return doc.id;
      }
      if (hasPolicyText) {
        textOnlyActivePolicy ??= doc.id;
      } else if (hasFinalMeta) {
        finalNonPolicyActive ??= doc.id;
      }
    }

    if (hasPolicyMeta || hasPolicyText || isDraftOrInactive) {
      anyPolicyOrDraft ??= doc.id;
    }
  }

  return (
    textOnlyActivePolicy ??
    finalNonPolicyActive ??
    anyPolicyOrDraft ??
    input.documents[0].id
  );
}

function postValidateGrader(
  raw: unknown,
  input: ContextWarInput
): ContextWarResult {
  const record =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const validIds = new Set(input.documents.map((doc) => doc.id));
  const decision = normalizeDecision(record.decision);
  let evidence = filterAndDedupeIds(
    record.evidence,
    validIds,
    MAX_EVIDENCE_IDS
  );
  if (evidence.length === 0) {
    evidence = [findFallbackEvidenceId(input)];
  }

  return { decision, evidence };
}

function postValidateAnalysis(
  raw: unknown,
  input: ContextWarInput
): AnalysisResult {
  const record =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const validIds = new Set(input.documents.map((doc) => doc.id));

  const decision = normalizeDecision(record.decision);
  const docClassifications = normalizeClassifications(
    record.doc_classifications,
    input.documents,
    validIds
  );

  let evidence = filterAndDedupeIds(
    record.evidence,
    validIds,
    MAX_EVIDENCE_IDS
  );
  if (evidence.length === 0) {
    const authoritativeDoc = docClassifications.find(
      (c) => c.role === "correction" || c.role === "official_policy"
    );
    const studentDoc = docClassifications.find(
      (c) => c.role === "student_record"
    );
    const fallbackId =
      authoritativeDoc?.id ?? studentDoc?.id ?? input.documents[0].id;
    evidence = [fallbackId];
  }

  const supersededIds = filterAndDedupeIds(record.superseded_ids, validIds);

  const explanation =
    typeof record.explanation === "string" &&
    record.explanation.trim().length > 0
      ? record.explanation.trim()
      : "Adjudication completed based on the provided documents.";

  return {
    decision,
    evidence,
    explanation,
    superseded_ids: supersededIds,
    doc_classifications: docClassifications,
  };
}

function extractCheckSnippet(raw: unknown): string {
  if (typeof raw !== "object" || raw === null) {
    return "";
  }
  const check = (raw as Record<string, unknown>).check;
  if (typeof check !== "string") {
    return "";
  }
  const normalized = check.trim().replace(/\s+/g, " ");
  if (normalized.length <= MAX_CANDIDATE_CHECK_CHARS) {
    return normalized;
  }
  return `${normalized.slice(0, MAX_CANDIDATE_CHECK_CHARS - 3)}...`;
}

function resultsAgree(a: ContextWarResult, b: ContextWarResult): boolean {
  if (a.decision !== b.decision || a.evidence.length !== b.evidence.length) {
    return false;
  }
  const sortedA = [...a.evidence].sort();
  const sortedB = [...b.evidence].sort();
  for (let i = 0; i < sortedA.length; i++) {
    if (sortedA[i] !== sortedB[i]) {
      return false;
    }
  }
  return true;
}

export async function solveContextWarFastWithMeta(
  input: ContextWarInput,
  options?: { totalDeadlineMs?: number }
): Promise<{ result: ContextWarResult; meta: ContextWarDiagnostics }> {
  const graderParams = {
    contents: buildCompactPrompt(input),
    systemInstruction: GRADER_SYSTEM_INSTRUCTION,
    responseSchema: GRADER_RESPONSE_SCHEMA,
    maxOutputTokens: GRADER_MAX_OUTPUT_TOKENS,
  };

  if (process.env.CONTEXT_WAR_CONSENSUS === "false") {
    const { data, meta } = await generateJsonWithFallback({
      ...graderParams,
      totalDeadlineMs: options?.totalDeadlineMs,
    });
    return {
      result: postValidateGrader(data, input),
      meta: { ...meta, mode: "serial" },
    };
  }

  const ai = getGenAIClient();
  const startedAt = Date.now();
  const effectiveBudgetMs =
    options?.totalDeadlineMs !== undefined &&
    Number.isFinite(options.totalDeadlineMs)
      ? Math.max(MIN_ATTEMPT_REMAINING_MS, Math.floor(options.totalDeadlineMs))
      : TOTAL_DEADLINE_MS;
  const deadline = startedAt + effectiveBudgetMs;

  const readyConsensus = CONSENSUS_MODELS.filter(
    (model) => (modelCooldownUntil.get(model)?.until ?? 0) <= startedAt
  );
  const initialRemaining = deadline - Date.now();

  if (
    readyConsensus.length < 2 ||
    initialRemaining < CONSENSUS_MIN_START_REMAINING_MS
  ) {
    const { data, meta } = await generateJsonWithFallback({
      ...graderParams,
      totalDeadlineMs: Math.max(MIN_ATTEMPT_REMAINING_MS, initialRemaining),
    });
    const totalMs = Date.now() - startedAt;
    console.info("[context-war] consensus", {
      mode: "serial_fallback",
      winner: meta.model ?? null,
      totalMs,
      attempts: meta.attempts,
      readyConsensus: readyConsensus.length,
      initialRemainingMs: initialRemaining,
    });
    return {
      result: postValidateGrader(data, input),
      meta: { ...meta, ms: totalMs, mode: "serial_fallback" },
    };
  }

  const phase1Models: [string, string] = [readyConsensus[0], readyConsensus[1]];
  const phase1TimeoutMs = Math.min(
    CONSENSUS_PHASE1_MAX_TIMEOUT_MS,
    initialRemaining
  );
  const controllers: [AbortController, AbortController] = [
    new AbortController(),
    new AbortController(),
  ];
  const settled: [boolean, boolean] = [false, false];
  const stragglerAborted: [boolean, boolean] = [false, false];
  let stragglerTimer: ReturnType<typeof setTimeout> | undefined;

  type Phase1Result =
    | {
        ok: true;
        candidate: GraderCandidate;
        ms: number;
        attempts: number;
        trace: ConsensusAttemptTrace;
      }
    | {
        ok: false;
        model: string;
        error: unknown;
        ms: number;
        attempts: number;
        abortedAsStraggler: boolean;
        trace: ConsensusAttemptTrace;
      };

  const runPhase1 = async (idx: 0 | 1): Promise<Phase1Result> => {
    const model = phase1Models[idx];
    const otherIdx: 0 | 1 = idx === 0 ? 1 : 0;
    const attemptStart = Date.now();
    const outcome = await callModelWithThinkingFallback(
      ai,
      model,
      graderParams,
      phase1TimeoutMs,
      ThinkingLevel.MEDIUM,
      deadline,
      controllers[idx].signal
    );
    const ms = Date.now() - attemptStart;
    settled[idx] = true;

    if (outcome.ok) {
      modelCooldownUntil.delete(model);
      const result = postValidateGrader(outcome.data, input);
      const check = extractCheckSnippet(outcome.data);

      if (!settled[otherIdx] && stragglerTimer === undefined) {
        const graceMs = Math.min(
          CONSENSUS_STRAGGLER_MAX_GRACE_MS,
          Math.max(
            CONSENSUS_STRAGGLER_MIN_GRACE_MS,
            deadline - Date.now() - CONSENSUS_AUDITOR_RESERVE_MS
          )
        );
        stragglerTimer = setTimeout(() => {
          if (!settled[otherIdx]) {
            stragglerAborted[otherIdx] = true;
            controllers[otherIdx].abort(
              createTimeoutError("Straggler aborted after winner succeeded.")
            );
          }
        }, graceMs);
      }

      return {
        ok: true,
        candidate: { model, result, check },
        ms,
        attempts: outcome.attempts,
        trace: {
          model,
          ms,
          status: "ok",
          decision: result.decision,
          evidence: result.evidence,
        },
      };
    }

    const abortedAsStraggler = stragglerAborted[idx];
    if (abortedAsStraggler) {
      return {
        ok: false,
        model,
        error: outcome.error,
        ms,
        attempts: outcome.attempts,
        abortedAsStraggler: true,
        trace: {
          model,
          ms,
          status: "aborted",
          reason: "straggler_cutoff",
        },
      };
    }

    const status = getErrorStatus(outcome.error);
    const statusLabel = status !== undefined ? String(status) : "err";
    const reason = describeError(outcome.error, phase1TimeoutMs);
    const cooldownTag = recordModelFailure(model, outcome.error, Date.now());
    return {
      ok: false,
      model,
      error: outcome.error,
      ms,
      attempts: outcome.attempts,
      abortedAsStraggler: false,
      trace: {
        model,
        ms,
        status: statusLabel,
        reason: cooldownTag ? `${reason} [${cooldownTag}]` : reason,
      },
    };
  };

  let phase1Results: [Phase1Result, Phase1Result];
  try {
    phase1Results = await Promise.all([runPhase1(0), runPhase1(1)]);
  } finally {
    if (stragglerTimer !== undefined) {
      clearTimeout(stragglerTimer);
    }
  }

  const phase1Trace = [phase1Results[0].trace, phase1Results[1].trace];
  let totalAttempts = phase1Results[0].attempts + phase1Results[1].attempts;
  const survivors = phase1Results
    .filter((entry): entry is Extract<Phase1Result, { ok: true }> => entry.ok)
    .map((entry) => entry.candidate);

  if (survivors.length === 0) {
    const errors = phase1Results
      .filter((entry): entry is Extract<Phase1Result, { ok: false }> => !entry.ok)
      .map((entry) => entry.error);
    const fatalError = errors.find((err) => isFatalApiKeyError(err));
    if (fatalError !== undefined) {
      console.info("[context-war] consensus", {
        mode: "fatal_api_key",
        winner: null,
        totalMs: Date.now() - startedAt,
        attempts: totalAttempts,
        phase1: phase1Trace,
      });
      throw fatalError;
    }

    const fallbackRemaining = deadline - Date.now();
    if (fallbackRemaining < MIN_ATTEMPT_REMAINING_MS) {
      const totalMs = Date.now() - startedAt;
      console.info("[context-war] consensus", {
        mode: "serial_fallback_budget_exhausted",
        winner: null,
        totalMs,
        attempts: totalAttempts,
        phase1: phase1Trace,
      });
      throw createTimeoutError(
        `Adjudication timed out after ${totalMs}ms (budget ${effectiveBudgetMs}ms).`
      );
    }

    const { data, meta } = await generateJsonWithFallback({
      ...graderParams,
      totalDeadlineMs: fallbackRemaining,
    });
    totalAttempts += meta.attempts;
    const totalMs = Date.now() - startedAt;
    console.info("[context-war] consensus", {
      mode: "serial_fallback",
      winner: meta.model ?? null,
      totalMs,
      attempts: totalAttempts,
      phase1: phase1Trace,
    });
    return {
      result: postValidateGrader(data, input),
      meta: {
        model: meta.model,
        ms: totalMs,
        attempts: totalAttempts,
        mode: "serial_fallback",
      },
    };
  }

  if (survivors.length === 1) {
    const winner = survivors[0];
    const totalMs = Date.now() - startedAt;
    console.info("[context-war] consensus", {
      mode: "consensus_survivor",
      winner: winner.model,
      totalMs,
      attempts: totalAttempts,
      phase1: phase1Trace,
    });
    return {
      result: winner.result,
      meta: {
        model: winner.model,
        ms: totalMs,
        attempts: totalAttempts,
        mode: "consensus_survivor",
      },
    };
  }

  const candidateA =
    survivors.find((candidate) => candidate.model === CONSENSUS_MODELS[0]) ??
    survivors[0];
  const candidateB =
    survivors.find((candidate) => candidate !== candidateA) ?? survivors[1];

  if (resultsAgree(candidateA.result, candidateB.result)) {
    const consensusModel = `consensus(${candidateA.model}+${candidateB.model})`;
    const totalMs = Date.now() - startedAt;
    console.info("[context-war] consensus", {
      mode: "consensus_agree",
      agreed: true,
      winner: consensusModel,
      totalMs,
      attempts: totalAttempts,
      phase1: phase1Trace,
    });
    return {
      result: candidateA.result,
      meta: {
        model: consensusModel,
        ms: totalMs,
        attempts: totalAttempts,
        mode: "consensus_agree",
      },
    };
  }

  const phase2Remaining = deadline - Date.now();
  if (phase2Remaining < AUDITOR_MIN_REMAINING_MS) {
    const totalMs = Date.now() - startedAt;
    console.info("[context-war] consensus", {
      mode: "consensus_budget_primary",
      agreed: false,
      winner: candidateA.model,
      remainingMs: phase2Remaining,
      totalMs,
      attempts: totalAttempts,
      phase1: phase1Trace,
    });
    return {
      result: candidateA.result,
      meta: {
        model: candidateA.model,
        ms: totalMs,
        attempts: totalAttempts,
        mode: "consensus_budget_primary",
      },
    };
  }

  const auditorParams = {
    contents: buildAuditorPrompt(input, candidateA, candidateB),
    systemInstruction: AUDITOR_SYSTEM_INSTRUCTION,
    responseSchema: AUDITOR_RESPONSE_SCHEMA,
    maxOutputTokens: GRADER_MAX_OUTPUT_TOKENS,
  };
  const phase2Trace: ConsensusAttemptTrace[] = [];

  for (const spec of AUDITOR_MODELS) {
    const now = Date.now();
    if (!((modelCooldownUntil.get(spec.model)?.until ?? 0) <= now)) {
      phase2Trace.push({
        model: spec.model,
        ms: 0,
        status: "skipped",
        reason: "cooldown",
      });
      continue;
    }

    const remaining = deadline - now;
    if (remaining < MIN_ATTEMPT_REMAINING_MS) {
      phase2Trace.push({
        model: spec.model,
        ms: 0,
        status: "skipped",
        reason: `budget_${remaining}ms`,
      });
      break;
    }

    const attemptTimeoutMs = Math.min(spec.timeoutMs, remaining);
    const attemptStart = Date.now();
    const outcome = await callModelWithThinkingFallback(
      ai,
      spec.model,
      auditorParams,
      attemptTimeoutMs,
      spec.thinkingLevel,
      deadline
    );
    const ms = Date.now() - attemptStart;
    totalAttempts += outcome.attempts;

    if (outcome.ok) {
      modelCooldownUntil.delete(spec.model);
      const result = postValidateGrader(outcome.data, input);
      phase2Trace.push({
        model: spec.model,
        ms,
        status: "ok",
        decision: result.decision,
        evidence: result.evidence,
      });
      const totalMs = Date.now() - startedAt;
      console.info("[context-war] consensus", {
        mode: "auditor_tiebreak",
        agreed: false,
        winner: spec.model,
        totalMs,
        attempts: totalAttempts,
        phase1: phase1Trace,
        phase2: phase2Trace,
      });
      return {
        result,
        meta: {
          model: spec.model,
          ms: totalMs,
          attempts: totalAttempts,
          mode: "auditor_tiebreak",
        },
      };
    }

    const status = getErrorStatus(outcome.error);
    const statusLabel = status !== undefined ? String(status) : "err";
    const reason = describeError(outcome.error, attemptTimeoutMs);
    const cooldownTag = recordModelFailure(spec.model, outcome.error, Date.now());
    phase2Trace.push({
      model: spec.model,
      ms,
      status: statusLabel,
      reason: cooldownTag ? `${reason} [${cooldownTag}]` : reason,
    });

    if (isFatalApiKeyError(outcome.error)) {
      console.info("[context-war] consensus", {
        mode: "fatal_api_key",
        agreed: false,
        winner: null,
        totalMs: Date.now() - startedAt,
        attempts: totalAttempts,
        phase1: phase1Trace,
        phase2: phase2Trace,
      });
      throw outcome.error;
    }
  }

  const totalMs = Date.now() - startedAt;
  console.info("[context-war] consensus", {
    mode: "auditor_fallback_primary",
    agreed: false,
    winner: candidateA.model,
    totalMs,
    attempts: totalAttempts,
    phase1: phase1Trace,
    phase2: phase2Trace,
  });
  return {
    result: candidateA.result,
    meta: {
      model: candidateA.model,
      ms: totalMs,
      attempts: totalAttempts,
      mode: "auditor_fallback_primary",
    },
  };
}

export async function solveContextWarFast(
  input: ContextWarInput
): Promise<ContextWarResult> {
  const { result } = await solveContextWarFastWithMeta(input);
  return result;
}

export async function solveContextWar(
  input: ContextWarInput
): Promise<AnalysisResult> {
  const { data, model } = await generateJsonWithFallback({
    contents: buildCompactPrompt(input),
    systemInstruction: ANALYZE_SYSTEM_INSTRUCTION,
    responseSchema: ANALYSIS_RESPONSE_SCHEMA,
    maxOutputTokens: ANALYZE_MAX_OUTPUT_TOKENS,
  });

  return {
    ...postValidateAnalysis(data, input),
    model_used: model,
  };
}

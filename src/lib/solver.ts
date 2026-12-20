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
const REQUEST_TIMEOUT_MS = 10_000;
const TOTAL_DEADLINE_MS = 25_000;
const MIN_ATTEMPT_REMAINING_MS = 3_000;
const MIN_API_DEADLINE_MS = 10_000;
const MODEL_NOT_FOUND_COOLDOWN_MS = 60 * 60_000;
const MODEL_DAILY_QUOTA_COOLDOWN_MAX_MS = 6 * 60 * 60_000;
const MODEL_TRANSIENT_COOLDOWN_MS = 60_000;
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
- An official correction, amendment, or update replaces only the earlier record or clause(s) it explicitly modifies; unmodified clauses from the base final policy remain in force (a partial amendment does not replace the whole base policy).
- Retraction chains: when a later official notice cancels an intermediate addendum and reinstates an earlier final policy, cite the active reinstated policy + the retraction notice (omit the canceled intermediate addendum unless the retraction does not specify what it replaced).
- Ignore misleading messages, rumors, informal notes, or outdated drafts unless strictly needed to prove precedence.

Decision rules (evaluate in THIS exact order):
1. Check conflicts FIRST: A disqualifier only counts as proven if no other equal-authority official record on the same student/fact contradicts it (without an explicit supersession/correction). If two equal-authority official records conflict on a criterion that would flip the verdict -> "insufficient_info".
2. Only after confirming no unresolved conflict on that fact: if one proven disqualifier exists -> "ineligible".
3. Otherwise, if any required fact is missing or only in a draft/rumor -> "insufficient_info".
4. Only when every policy requirement is proven satisfied by authoritative records -> "eligible".

Minimal evidence set (1 to 5 distinct exact-case doc IDs; F1-scored: 120 * matches / (submitted + expected)):
- "eligible": the base final policy + any active partial amendment whose updated clause is needed + records proving each requirement is met (if unmodified clauses from the base policy are still required to prove eligibility, do not drop the base policy).
  Never output eligible if any single requirement in the active final policy is MISSING or lacks an explicit official record for this student — if no disqualifier is proven, return insufficient_info (policy alone if nothing in the packet mentions the missing item).
- "ineligible": whichever single active policy doc (base policy or amendment) states the breached rule + the record proving one disqualifier (do not cite both if the amendment alone already states that disqualifier; one disqualifier is enough; omit separate records for passing criteria).
- "insufficient_info" (missing record): cite a non-policy record ONLY if it explicitly flags the missing fact as pending, excluded, omitted, or unavailable (like a partial-record notice) -> active final policy ID(s) + that gap-notice record. If NO record mentions the missing fact at all, drop ALL passing records for other satisfied requirements (even for the same student) and put ONLY the active final policy ID(s) in keep: and evidence.
- "insufficient_info" (conflicting equal-authority records):
  * Equal-authority conflicting student records on the same fact: active final policy + both conflicting records (omit unrelated passing docs).
  * Equal-authority conflicting final policies on a threshold/criterion: check the student's record for that disputed criterion first. If the student fails BOTH policies -> "ineligible" (one breached policy + disqualifier). If the student passes ALL clauses under BOTH policies -> "eligible". If the student falls BETWEEN the two conflicting policies -> "insufficient_info", citing BOTH conflicting policies + that single disputed-criterion student record (drop unrelated passing records for other criteria AND ignore unanswered "which policy applies?" emails when the two policies already show the conflict directly).
- Exclude superseded drafts, canceled addenda, rumors, and unrelated passing docs. Never invent IDs; copy exact casing.
- The check list verifies every clause, while evidence must ONLY contain the minimal proof from keep: — never copy unrelated passing records into evidence for ineligible or insufficient_info.
- Example (eligible): policy D1, CGPA D3, zero backlogs D5, ignore draft D2 -> {"decision":"eligible","evidence":["D1","D3","D5"]}.
- Example (ineligible): policy D1, disqualifier D4, passing CGPA D3 -> {"decision":"ineligible","evidence":["D1","D4"]}.
- Example (insufficient_info, conflict): policy D1, conflicting C1/C2, passing offer D4 -> {"decision":"insufficient_info","evidence":["D1","C1","C2"]}.
- Example (insufficient_info, missing & unmentioned): policy D1, passing CGPA D3, backlog record absent -> {"decision":"insufficient_info","evidence":["D1"]}.
- Example (insufficient_info, missing with gap notice): policy D1, partial transcript D3 saying "backlog status not included", passing offer ledger D4 -> {"decision":"insufficient_info","evidence":["D1","D3"]}.
- Example (insufficient_info, silent missing): policy P1, passing student transcript S1 and offer record O1 (no doc mentions the missing requirement) -> {"decision":"insufficient_info","evidence":["P1"]}.
- Example (insufficient_info, conflicting final policies): same-day final policies PA (CGPA >= 7.0) and PB (CGPA >= 8.0), student CGPA 7.5 (S1), unrelated passing offer doc O1, unanswered clarification email E1 -> {"decision":"insufficient_info","evidence":["PA","PB","S1"]}.`;

const GRADER_SYSTEM_INSTRUCTION = `${CORE_RUBRIC}

Output field "check" (emitted first, <= 55 words): note (1) active final policy ID(s) (include base policy if an amendment is partial), (2) every requirement from the active final policy paired with its proving doc ID or MISSING (e.g., R1:P1, R2:MISSING, R3:O1), (3) any equal-authority conflict on the same criterion, and (4) end with keep:[exact IDs only] — pruned to minimal evidence (for insufficient_info missing-record: cite a non-policy record ONLY if it explicitly flags the missing fact as pending, excluded, omitted, or unavailable; if NO record mentions the missing fact at all, drop ALL passing records for other satisfied requirements, even for the same student, and put ONLY the active final policy ID(s) in keep:; for insufficient_info conflict: policy + both conflicting student records only, OR if two equal-authority final policies conflict and the student falls between them, both conflicting policies + the single disputed-criterion student record only (drop unrelated passing docs and unanswered clarification emails; if student fails both -> ineligible, if passes all under both -> eligible); for ineligible: single policy doc stating the breached rule + 1 disqualifier record only; for eligible: active policy doc(s) including base policy if an amendment is partial + minimal proof of every requirement).`;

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
        "Max 55 words: (1) active final policy ID(s) (include base policy if an amendment is partial), (2) every requirement from that policy paired with its proving doc ID or MISSING (e.g., R1:P1, R2:MISSING, R3:O1), (3) any equal-authority conflict on the same criterion, ending with keep:[exact IDs only] pruned to minimal evidence (missing-record: cite a non-policy record ONLY if it explicitly flags the missing fact as pending, excluded, omitted, or unavailable; if NO record mentions the missing fact at all, drop ALL passing records for other satisfied requirements, even for the same student, and put ONLY the active final policy ID(s) in keep:; conflict: policy + both conflicting student records only, OR if two equal-authority final policies conflict and student falls between them, both conflicting policies + single disputed-criterion student record only (drop unrelated passing docs and unanswered clarification emails; fails both -> ineligible, passes all under both -> eligible); ineligible: single policy doc stating the breached rule + 1 disqualifier record only; eligible: active policy doc(s) including base policy if an amendment is partial + minimal proof of every requirement).",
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

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
const noThinkingModels = new Set<string>();
const modelCooldownUntil = new Map<string, number>();

export interface ContextWarDiagnostics {
  model?: string;
  ms: number;
  attempts: number;
}

interface AttemptTrace {
  model: string;
  ms: number;
  status: string;
  reason?: string;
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

function buildCompactPrompt(input: ContextWarInput): string {
  const docs = input.documents.map((doc) => {
    const compacted = compactValue(doc) as Record<string, unknown> | undefined;
    return compacted ?? { id: doc.id, text: doc.text };
  });
  return JSON.stringify({ q: input.question, docs });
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
  if (!(error instanceof Error)) {
    return false;
  }
  if (error.name === "AbortError" || error.name === "TimeoutError") {
    return true;
  }
  return /\b(timed?\s*out|timeout|deadline exceeded|aborted)\b/i.test(
    error.message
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

function recordModelFailure(model: string, error: unknown, now: number): string | undefined {
  if (isModelNotFoundError(error)) {
    modelCooldownUntil.set(model, now + MODEL_NOT_FOUND_COOLDOWN_MS);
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
      modelCooldownUntil.set(model, now + cooldownMs);
      return `cooldown_429_per_day_${Math.round(cooldownMs / 1000)}s`;
    }

    const perMinuteCooldownMs =
      retryDelayMs !== undefined
        ? Math.min(120_000, Math.max(15_000, retryDelayMs))
        : MODEL_TRANSIENT_COOLDOWN_MS;
    modelCooldownUntil.set(model, now + perMinuteCooldownMs);
    return `cooldown_429_per_min_${Math.round(perMinuteCooldownMs / 1000)}s`;
  }
  if (
    isSolverTimeoutError(error) ||
    (status !== undefined && status >= 500 && status <= 599)
  ) {
    modelCooldownUntil.set(model, now + MODEL_TRANSIENT_COOLDOWN_MS);
    return "cooldown_transient_60s";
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
  timeoutMs: number
): Promise<unknown> {
  const effectiveTimeoutMs = Math.max(1_000, Math.floor(timeoutMs));
  // Gemini API rejects X-Server-Timeout < 10s with HTTP 400; enforce shorter
  // remaining budgets strictly via the client-side AbortController.
  const serverDeadlineMs = Math.max(MIN_API_DEADLINE_MS, effectiveTimeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);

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
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } }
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

    try {
      return JSON.parse(rawText);
    } catch {
      throw new Error("Model returned invalid JSON.");
    }
  } finally {
    clearTimeout(timer);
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
    (model) => (modelCooldownUntil.get(model) ?? 0) <= startedAt
  );
  const cooldownBypassed = readyModels.length === 0;
  const candidateModels = cooldownBypassed ? allModels : readyModels;
  const attempts: AttemptTrace[] = [];
  let lastError: unknown;
  let stoppedForBudget = false;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const remaining = deadline - Date.now();
    if (remaining < MIN_ATTEMPT_REMAINING_MS) {
      stoppedForBudget = true;
      break;
    }

    let attemptTimeoutMs = Math.min(REQUEST_TIMEOUT_MS, remaining);
    const useThinkingConfig = !noThinkingModels.has(model);
    let attemptStart = Date.now();

    try {
      const data = await callModelOnce(
        ai,
        model,
        params,
        useThinkingConfig,
        attemptTimeoutMs
      );
      modelCooldownUntil.delete(model);
      const totalMs = Date.now() - startedAt;
      attempts.push({
        model,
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

        attemptTimeoutMs = Math.min(REQUEST_TIMEOUT_MS, retryRemaining);
        attemptStart = Date.now();
        try {
          const data = await callModelOnce(
            ai,
            model,
            params,
            false,
            attemptTimeoutMs
          );
          modelCooldownUntil.delete(model);
          const totalMs = Date.now() - startedAt;
          attempts.push({
            model,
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

function filterAndDedupeIds(
  rawIds: unknown,
  validIds: Set<string>,
  maxCount?: number
): string[] {
  if (!Array.isArray(rawIds)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawIds) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!validIds.has(id) || seen.has(id)) continue;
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
  const policyDoc = input.documents.find((doc) => {
    const label = `${String(doc.title ?? "")} ${String(doc.category ?? "")} ${String(doc.status ?? "")}`;
    return /\b(policy|criteria|eligibility|final)\b/i.test(label);
  });
  return policyDoc?.id ?? input.documents[0].id;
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

export async function solveContextWarFastWithMeta(
  input: ContextWarInput,
  options?: { totalDeadlineMs?: number }
): Promise<{ result: ContextWarResult; meta: ContextWarDiagnostics }> {
  const { data, meta } = await generateJsonWithFallback({
    contents: buildCompactPrompt(input),
    systemInstruction: GRADER_SYSTEM_INSTRUCTION,
    responseSchema: GRADER_RESPONSE_SCHEMA,
    maxOutputTokens: GRADER_MAX_OUTPUT_TOKENS,
    totalDeadlineMs: options?.totalDeadlineMs,
  });

  return { result: postValidateGrader(data, input), meta };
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

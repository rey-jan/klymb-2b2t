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

const MODEL_NAME = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 12_000;
const RETRY_DELAYS_MS = [1000, 2000];
const GRADER_MAX_OUTPUT_TOKENS = 160;
const ANALYZE_MAX_OUTPUT_TOKENS = 1536;
const MAX_EVIDENCE_IDS = 5;

const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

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
- An official correction, amendment, or update replaces the earlier record or rule it updates.
- Ignore misleading messages, rumors, informal notes, or outdated drafts unless strictly needed to prove precedence.

Decision rules (pick exactly one):
- "ineligible": A single proven disqualifier (after applying official corrections and final policy) is enough.
- "insufficient_info": Otherwise, if any required fact is missing, only in a draft/rumor, or two records of equal authority conflict.
- "eligible": Only when every policy requirement is proven satisfied by authoritative records.

Minimal evidence set (F1-scored: 120 * matches / (submitted + expected)):
- Cite the smallest set of 1 to 5 distinct doc IDs from docs that strictly proves the decision.
- Extra unrelated, superseded, or redundant IDs hurt the score, and missing a required proof ID hurts it too.
- Example: policy D1, CGPA D3, zero backlogs D5, ignore draft D2 -> {"decision":"eligible","evidence":["D1","D3","D5"]}.`;

const ANALYZE_SYSTEM_INSTRUCTION = `${CORE_RUBRIC}

Additional output fields:
- explanation: 1-2 concise sentences stating the verdict, key facts, and any overridden docs.
- superseded_ids: valid doc IDs replaced by a newer final policy or official correction (empty array if none).
- doc_classifications: classify EVERY input doc ID exactly once with {id, role, reason}; role is one of "official_policy", "correction", "student_record", "draft", "noise".`;

const GRADER_RESPONSE_SCHEMA: Schema = {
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
  },
  required: ["decision", "evidence"],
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

function isTransientError(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && !seen.has(current)) {
    seen.add(current);

    if (current instanceof ApiError && RETRYABLE_STATUS_CODES.has(current.status)) {
      return true;
    }

    if (typeof current === "object" && current !== null) {
      const record = current as Record<string, unknown>;
      if (
        typeof record.status === "number" &&
        RETRYABLE_STATUS_CODES.has(record.status)
      ) {
        return true;
      }
      if (
        typeof record.code === "string" &&
        (record.code === "ECONNRESET" ||
          record.code === "ETIMEDOUT" ||
          record.code === "EAI_AGAIN" ||
          record.code === "ENOTFOUND" ||
          record.code.startsWith("UND_ERR_"))
      ) {
        return true;
      }
      if (record.name === "AbortError" || record.name === "TimeoutError") {
        return true;
      }
      if (
        current instanceof TypeError &&
        /fetch|network/i.test(current.message)
      ) {
        return true;
      }
      if (
        typeof record.message === "string" &&
        /\b(429|500|502|503|504|timeout|timed out|aborted|overloaded|unavailable|rate limit|resource exhausted|socket hang up|fetch failed|network)\b/i.test(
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateJsonWithRetry(params: {
  contents: string;
  systemInstruction: string;
  responseSchema: Schema;
  maxOutputTokens: number;
}): Promise<unknown> {
  const ai = getGenAIClient();
  let lastError: unknown;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: 0,
          maxOutputTokens: params.maxOutputTokens,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
          abortSignal: controller.signal,
          httpOptions: {
            timeout: REQUEST_TIMEOUT_MS,
            retryOptions: { attempts: 1 },
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error("Model returned an empty response.");
      }

      try {
        return JSON.parse(rawText);
      } catch {
        throw new Error("Model returned invalid JSON.");
      }
    } catch (error) {
      lastError = error;
      const canRetry =
        attempt < RETRY_DELAYS_MS.length && isTransientError(error);
      if (!canRetry) {
        throw error;
      }
      await sleep(RETRY_DELAYS_MS[attempt]);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to get a response from Gemini.");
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
    evidence = [input.documents[0].id];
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

export async function solveContextWarFast(
  input: ContextWarInput
): Promise<ContextWarResult> {
  const parsed = await generateJsonWithRetry({
    contents: buildCompactPrompt(input),
    systemInstruction: CORE_RUBRIC,
    responseSchema: GRADER_RESPONSE_SCHEMA,
    maxOutputTokens: GRADER_MAX_OUTPUT_TOKENS,
  });

  return postValidateGrader(parsed, input);
}

export async function solveContextWar(
  input: ContextWarInput
): Promise<AnalysisResult> {
  const parsed = await generateJsonWithRetry({
    contents: buildCompactPrompt(input),
    systemInstruction: ANALYZE_SYSTEM_INSTRUCTION,
    responseSchema: ANALYSIS_RESPONSE_SCHEMA,
    maxOutputTokens: ANALYZE_MAX_OUTPUT_TOKENS,
  });

  return postValidateAnalysis(parsed, input);
}

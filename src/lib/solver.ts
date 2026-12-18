import { GoogleGenAI, Type } from "@google/genai";
import type {
  AnalysisResult,
  ContextWarInput,
  Decision,
  DocClassification,
  DocRole,
} from "./types";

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

const SYSTEM_INSTRUCTION = `You are a strict, deterministic academic & administrative eligibility adjudicator.
Analyze the provided case_id, question, and documents, and return a structured JSON adjudication.

Follow these rules without exception:
1. Authority hierarchy (highest to lowest):
   - Official corrections, amendments, and errata ("correction") override conflicting prior policies.
   - Final, approved official policies ("official_policy") govern eligibility rules.
   - Student records ("student_record") provide facts about the applicant/case.
2. Ignore drafts, unapproved memos, rumors, and irrelevant noise ("draft", "noise") when deciding eligibility. Facts or rules appearing ONLY in drafts or noise must NOT be treated as authoritative.
3. Respect dates, effective timestamps, and explicit revocation, supersession, or override language. Newer effective official rules or explicit corrections supersede older conflicting rules; list superseded document IDs in superseded_ids.
4. Return "insufficient_info" as the decision if any required fact or rule is missing, ambiguous, unresolved, or only stated in a draft/unapproved document.
5. In evidence, return the smallest sufficient proof set (1 to 5 distinct valid document IDs from the input) needed to justify the decision. Exclude redundant or superseded documents from evidence.
6. In doc_classifications, classify EVERY input document ID exactly once with { id, role, reason }, where role is one of: "official_policy", "correction", "student_record", "draft", "noise".`;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    decision: {
      type: Type.STRING,
      enum: ["eligible", "ineligible", "insufficient_info"],
    },
    evidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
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

  let evidence = filterAndDedupeIds(record.evidence, validIds, 5);
  if (evidence.length === 0) {
    const authoritativeDoc = docClassifications.find(
      (c) => c.role === "correction" || c.role === "official_policy"
    );
    const fallbackId = authoritativeDoc?.id ?? input.documents[0].id;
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

export async function solveContextWar(
  input: ContextWarInput
): Promise<AnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const userPrompt = JSON.stringify(
    {
      case_id: input.case_id,
      question: input.question,
      documents: input.documents,
    },
    null,
    2
  );

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: userPrompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: ANALYSIS_RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Model returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Model returned invalid JSON.");
  }

  return postValidateAnalysis(parsed, input);
}

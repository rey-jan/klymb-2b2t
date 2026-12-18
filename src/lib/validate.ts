import type { ContextWarDocument, ContextWarInput } from "./types";

export type ValidationResult =
  | { ok: true; data: ContextWarInput }
  | { ok: false, error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateContextWarInput(body: unknown): ValidationResult {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const rawCaseId = body.case_id;
  if (typeof rawCaseId !== "string" || rawCaseId.trim().length === 0) {
    return { ok: false, error: "Field 'case_id' must be a non-empty string." };
  }

  const rawQuestion = body.question;
  if (typeof rawQuestion !== "string" || rawQuestion.trim().length === 0) {
    return { ok: false, error: "Field 'question' must be a non-empty string." };
  }

  const rawDocuments = body.documents;
  if (!Array.isArray(rawDocuments) || rawDocuments.length === 0) {
    return {
      ok: false,
      error: "Field 'documents' must be a non-empty array.",
    };
  }

  const normalizedDocuments: ContextWarDocument[] = [];

  for (let i = 0; i < rawDocuments.length; i++) {
    const rawDoc = rawDocuments[i];
    if (!isPlainObject(rawDoc)) {
      return {
        ok: false,
        error: `Document at index ${i} must be an object.`,
      };
    }

    if (typeof rawDoc.id !== "string" || rawDoc.id.trim().length === 0) {
      return {
        ok: false,
        error: `Document at index ${i} must have a non-empty string 'id'.`,
      };
    }

    if (typeof rawDoc.text !== "string" || rawDoc.text.trim().length === 0) {
      return {
        ok: false,
        error: `Document at index ${i} must have a non-empty string 'text'.`,
      };
    }

    normalizedDocuments.push({
      ...rawDoc,
      id: rawDoc.id.trim(),
      text: rawDoc.text.trim(),
    });
  }

  return {
    ok: true,
    data: {
      case_id: rawCaseId.trim(),
      question: rawQuestion.trim(),
      documents: normalizedDocuments,
    },
  };
}

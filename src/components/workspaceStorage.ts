import type { DocGroupTag } from "./docGrouping";
import { DEFAULT_TWIST_STATE, hasActiveTwists, type TwistState } from "./twists";
import type {
  AnalysisResult,
  CitedProof,
  DocClassification,
  DocRole,
  DocumentRecord,
  VerdictType,
} from "./types";
import type { JointCheckInfo } from "./VerdictBanner";

export const WORKSPACE_STORAGE_KEY = "klymb-context-war-workspace:v1";

export interface PersistedWorkspaceState {
  version: 1;
  documents: DocumentRecord[];
  baseDocuments?: DocumentRecord[];
  manualGroupTags: Record<string, DocGroupTag>;
  question: string;
  activeSampleId: VerdictType | null;
  twists: TwistState;
  isCustomJson: boolean;
  result: AnalysisResult | null;
  jointCheck: JointCheckInfo | null;
  hasPendingChanges: boolean;
}

export interface HydratedWorkspaceState {
  documents: DocumentRecord[];
  baseDocuments: DocumentRecord[];
  manualGroupTags: Record<string, DocGroupTag>;
  question: string;
  activeSampleId: VerdictType | null;
  twists: TwistState;
  isCustomJson: boolean;
  result: AnalysisResult | null;
  jointCheck: JointCheckInfo | null;
  hasPendingChanges: boolean;
}

const VALID_VERDICTS = new Set<VerdictType>([
  "eligible",
  "ineligible",
  "insufficient_info",
]);

const VALID_DOC_ROLES = new Set<DocRole>([
  "official_policy",
  "correction",
  "student_record",
  "draft",
  "noise",
]);

const VALID_GROUP_TAGS = new Set<DocGroupTag>([
  "student",
  "company_rule",
  "other",
]);

const VALID_SOURCE_MODES = new Set<AnalysisResult["sourceMode"]>([
  "api",
  "mock",
  "sample",
]);

const VALID_JOINT_KINDS = new Set<JointCheckInfo["kind"]>([
  "students",
  "companies",
  "both",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDocumentRecord(value: unknown): value is DocumentRecord {
  if (!isPlainObject(value)) return false;
  if (typeof value.id !== "string" || !value.id.trim()) return false;
  if (typeof value.title !== "string") return false;
  if (typeof value.category !== "string") return false;
  if (value.source !== undefined && typeof value.source !== "string") return false;
  if (value.text !== undefined && typeof value.text !== "string") return false;
  return true;
}

function isValidDocumentArray(value: unknown): value is DocumentRecord[] {
  return Array.isArray(value) && value.every(isValidDocumentRecord);
}

function sanitizeManualGroupTags(value: unknown): Record<string, DocGroupTag> {
  if (!isPlainObject(value)) return {};
  const out: Record<string, DocGroupTag> = {};
  for (const [docId, tag] of Object.entries(value)) {
    if (
      typeof docId === "string" &&
      docId.trim() &&
      typeof tag === "string" &&
      VALID_GROUP_TAGS.has(tag as DocGroupTag)
    ) {
      out[docId] = tag as DocGroupTag;
    }
  }
  return out;
}

function sanitizeTwists(value: unknown): TwistState {
  if (!isPlainObject(value)) return DEFAULT_TWIST_STATE;
  return {
    lateCorrection: Boolean(value.lateCorrection),
    conflictingUpdate: Boolean(value.conflictingUpdate),
    missingRecord: Boolean(value.missingRecord),
    extraClutter: Boolean(value.extraClutter),
  };
}

function isValidDocClassification(value: unknown): value is DocClassification {
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    typeof value.role === "string" &&
    VALID_DOC_ROLES.has(value.role as DocRole) &&
    typeof value.reason === "string"
  );
}

function isValidCitedProof(value: unknown): value is CitedProof {
  if (!isPlainObject(value)) return false;
  if (!isValidDocumentRecord(value.record)) return false;
  if (typeof value.reason !== "string") return false;
  if (
    !Array.isArray(value.matchedFields) ||
    !value.matchedFields.every((f) => typeof f === "string")
  ) {
    return false;
  }
  if (
    value.role !== undefined &&
    (typeof value.role !== "string" || !VALID_DOC_ROLES.has(value.role as DocRole))
  ) {
    return false;
  }
  return true;
}

function sanitizeResult(value: unknown): AnalysisResult | null {
  if (!isPlainObject(value)) return null;
  if (
    typeof value.verdict !== "string" ||
    !VALID_VERDICTS.has(value.verdict as VerdictType)
  ) {
    return null;
  }
  if (typeof value.headline !== "string" || typeof value.summary !== "string") {
    return null;
  }
  if (
    !Array.isArray(value.evidenceIds) ||
    !value.evidenceIds.every((id) => typeof id === "string")
  ) {
    return null;
  }
  if (!Array.isArray(value.citedProofs) || !value.citedProofs.every(isValidCitedProof)) {
    return null;
  }
  if (!isValidDocumentArray(value.filteredRecords)) return null;
  if (typeof value.totalRecords !== "number" || !Number.isFinite(value.totalRecords)) {
    return null;
  }
  if (typeof value.analyzedAt !== "string") return null;
  if (
    typeof value.sourceMode !== "string" ||
    !VALID_SOURCE_MODES.has(value.sourceMode as AnalysisResult["sourceMode"])
  ) {
    return null;
  }

  const supersededIds = Array.isArray(value.supersededIds)
    ? value.supersededIds.filter((id): id is string => typeof id === "string")
    : undefined;
  const docClassifications = Array.isArray(value.docClassifications)
    ? value.docClassifications.filter(isValidDocClassification)
    : undefined;
  const missingInfo = Array.isArray(value.missingInfo)
    ? value.missingInfo.filter((item): item is string => typeof item === "string")
    : undefined;

  return {
    verdict: value.verdict as VerdictType,
    headline: value.headline,
    summary: value.summary,
    evidenceIds: value.evidenceIds,
    ...(supersededIds ? { supersededIds } : {}),
    ...(docClassifications ? { docClassifications } : {}),
    ...(missingInfo ? { missingInfo } : {}),
    citedProofs: value.citedProofs,
    filteredRecords: value.filteredRecords,
    totalRecords: value.totalRecords,
    analyzedAt: value.analyzedAt,
    sourceMode: value.sourceMode as AnalysisResult["sourceMode"],
    ...(typeof value.isMockFallback === "boolean"
      ? { isMockFallback: value.isMockFallback }
      : {}),
    ...(typeof value.fallbackReason === "string"
      ? { fallbackReason: value.fallbackReason }
      : {}),
    ...(typeof value.modelUsed === "string"
      ? { modelUsed: value.modelUsed }
      : {}),
  };
}

function sanitizeJointCheck(value: unknown): JointCheckInfo | null {
  if (!isPlainObject(value)) return null;
  if (
    typeof value.kind !== "string" ||
    !VALID_JOINT_KINDS.has(value.kind as JointCheckInfo["kind"])
  ) {
    return null;
  }
  if (
    typeof value.studentCount !== "number" ||
    !Number.isFinite(value.studentCount) ||
    typeof value.companyCount !== "number" ||
    !Number.isFinite(value.companyCount)
  ) {
    return null;
  }
  return {
    kind: value.kind as JointCheckInfo["kind"],
    studentCount: value.studentCount,
    companyCount: value.companyCount,
  };
}

export function clearWorkspaceState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors (private browsing / restricted storage)
  }
}

export function loadWorkspaceState(): HydratedWorkspaceState | null {
  if (typeof window === "undefined") return null;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearWorkspaceState();
    return null;
  }

  if (
    !isPlainObject(parsed) ||
    parsed.version !== 1 ||
    !isValidDocumentArray(parsed.documents)
  ) {
    clearWorkspaceState();
    return null;
  }

  const question = typeof parsed.question === "string" ? parsed.question : "";
  const activeSampleId =
    typeof parsed.activeSampleId === "string" &&
    VALID_VERDICTS.has(parsed.activeSampleId as VerdictType)
      ? (parsed.activeSampleId as VerdictType)
      : null;
  const twists = activeSampleId
    ? sanitizeTwists(parsed.twists)
    : DEFAULT_TWIST_STATE;
  const baseDocuments = isValidDocumentArray(parsed.baseDocuments)
    ? parsed.baseDocuments
    : parsed.documents;
  const manualGroupTags = sanitizeManualGroupTags(parsed.manualGroupTags);
  const isCustomJson = Boolean(parsed.isCustomJson);
  const result = sanitizeResult(parsed.result);
  const jointCheck = result ? sanitizeJointCheck(parsed.jointCheck) : null;
  const hasPendingChanges = Boolean(parsed.hasPendingChanges);

  return {
    documents: parsed.documents,
    baseDocuments,
    manualGroupTags,
    question,
    activeSampleId,
    twists,
    isCustomJson,
    result,
    jointCheck,
    hasPendingChanges,
  };
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String(err.name) : "";
  const code = "code" in err ? Number(err.code) : -1;
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  );
}

export function saveWorkspaceState(
  state: HydratedWorkspaceState
): { ok: true } | { ok: false; quotaExceeded: boolean } {
  if (typeof window === "undefined") {
    return { ok: true };
  }

  const payload: PersistedWorkspaceState = {
    version: 1,
    documents: state.documents,
    ...(state.activeSampleId && hasActiveTwists(state.twists)
      ? { baseDocuments: state.baseDocuments }
      : {}),
    manualGroupTags: state.manualGroupTags,
    question: state.question,
    activeSampleId: state.activeSampleId,
    twists: state.twists,
    isCustomJson: state.isCustomJson,
    result: state.result,
    jointCheck: state.jointCheck,
    hasPendingChanges: state.hasPendingChanges,
  };

  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return { ok: false, quotaExceeded: isQuotaExceededError(err) };
  }
}

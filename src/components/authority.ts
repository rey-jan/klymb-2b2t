import type { DocRole, DocumentRecord } from "./types";

export interface AuthorityMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  tier: "official" | "policy" | "correction" | "record" | "draft" | "noise";
}

export const ROLE_META: Record<DocRole, AuthorityMeta> = {
  official_policy: {
    label: "Confirmed rule",
    shortLabel: "Confirmed rule",
    badgeClass:
      "border-[var(--foreground)]/15 bg-[var(--foreground)]/[0.06] text-[var(--foreground)]",
    dotClass: "bg-[var(--foreground)]",
    tier: "policy",
  },
  correction: {
    label: "Newer update",
    shortLabel: "Newer update",
    badgeClass:
      "border-[#FF4D2D]/30 bg-[#FF4D2D]/[0.09] text-[var(--accent-text)]",
    dotClass: "bg-[#FF4D2D]",
    tier: "correction",
  },
  student_record: {
    label: "Verified record",
    shortLabel: "Verified record",
    badgeClass:
      "border-[var(--foreground)]/18 bg-[var(--background)] text-[var(--foreground)]",
    dotClass: "bg-[var(--ink-secondary)]",
    tier: "record",
  },
  draft: {
    label: "Outdated draft",
    shortLabel: "Outdated draft",
    badgeClass:
      "border-amber-600/25 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300",
    dotClass: "bg-amber-500 dark:bg-amber-400",
    tier: "draft",
  },
  noise: {
    label: "Unrelated",
    shortLabel: "Unrelated",
    badgeClass:
      "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-muted)]",
    dotClass: "bg-[var(--ink-strikethrough)]",
    tier: "noise",
  },
};

const UNRELATED_CATEGORY_TOKENS = [
  "finance",
  "extracurricular",
  "internship",
  "transport",
  "library",
  "housing",
  "health",
  "it services",
  "career services",
  "campus notice",
  "attendance",
];

const UNRELATED_TITLE_TOKENS = [
  "hostel",
  "mess",
  "fee ledger",
  "sports",
  "cultural club",
  "club participation",
  "summer internship",
  "bus pass",
  "parking",
  "cafeteria",
  "meal plan",
  "library",
  "hackathon",
  "medical fitness",
  "mentorship",
  "github",
  "volunteer",
  "tech fest",
  "table tennis",
  "workshop attendance",
  "lab safety",
];

function isClearlyUnrelatedRecord(record: DocumentRecord): boolean {
  const category = (record.category ?? "").toLowerCase();
  const title = (record.title ?? "").toLowerCase();

  // Disciplinary / conduct checks can be real eligibility criteria
  if (
    title.includes("disciplinary") ||
    title.includes("conduct") ||
    title.includes("proctor")
  ) {
    return false;
  }

  return (
    UNRELATED_CATEGORY_TOKENS.some((tok) => category.includes(tok)) ||
    UNRELATED_TITLE_TOKENS.some((tok) => title.includes(tok))
  );
}

export function inferDocumentAuthority(
  record: DocumentRecord,
  classifiedRole?: DocRole,
  options?: { isCited?: boolean }
): AuthorityMeta {
  // Never mislabel obvious unrelated campus docs as "Verified record" unless actually cited as proof
  if (
    !options?.isCited &&
    (classifiedRole === "student_record" || !classifiedRole) &&
    isClearlyUnrelatedRecord(record)
  ) {
    return ROLE_META.noise;
  }

  if (classifiedRole && ROLE_META[classifiedRole]) {
    return ROLE_META[classifiedRole];
  }

  const haystack = [
    record.category,
    record.source,
    record.title,
    typeof record.text === "string" ? record.text : "",
    typeof record.status === "string" ? record.status : "",
    typeof record.cgpa_status === "string" ? record.cgpa_status : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    haystack.includes("corrigendum") ||
    haystack.includes("addendum") ||
    haystack.includes("amendment") ||
    haystack.includes("correction") ||
    haystack.includes("supersedes") ||
    haystack.includes("revised")
  ) {
    return ROLE_META.correction;
  }

  if (
    haystack.includes("draft") ||
    haystack.includes("provisional") ||
    haystack.includes("rumor") ||
    haystack.includes("unofficial") ||
    haystack.includes("pending") ||
    haystack.includes("tentative")
  ) {
    return ROLE_META.draft;
  }

  if (
    haystack.includes("policy") ||
    haystack.includes("criteria") ||
    haystack.includes("job description") ||
    haystack.includes("handbook") ||
    haystack.includes("placement offer")
  ) {
    return ROLE_META.official_policy;
  }

  if (
    haystack.includes("transcript") ||
    haystack.includes("registrar") ||
    haystack.includes("exam cell") ||
    haystack.includes("backlog") ||
    haystack.includes("disciplinary") ||
    haystack.includes("proctor") ||
    haystack.includes("academic record") ||
    haystack.includes("academic standing")
  ) {
    return ROLE_META.student_record;
  }

  return ROLE_META.noise;
}

export function formatRecordValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "—";
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return "[Object]";
    }
  }
  if (typeof val === "boolean") return val ? "Yes" : "No";
  return String(val);
}

export function formatFieldLabel(key: string): string {
  return key.replace(/_/g, " ");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Strip or replace raw internal document IDs (like DOC-02) from visual text
 * returned by the backend without mutating the raw API/grader JSON payload.
 */
export function sanitizeDisplayText(
  text: string,
  documents?: DocumentRecord[]
): string {
  if (!text) return "";

  const titleById = new Map<string, string>();
  if (documents) {
    for (const doc of documents) {
      if (typeof doc.id === "string" && doc.id) {
        titleById.set(doc.id.toUpperCase(), doc.title);
      }
    }
  }

  let out = text;

  const safeIds = (documents ?? [])
    .filter((d) => typeof d.id === "string")
    .map((d) => d.id.trim())
    .filter((id) => id.length >= 2 && /[0-9_-]/.test(id))
    .map(escapeRegExp);

  // 1. Remove parenthetical or bracketed lists that contain only DOC-XX / known IDs
  const idTokenPattern =
    safeIds.length > 0 ? `(?:DOC-\\d+|${safeIds.join("|")})` : `DOC-\\d+`;

  const parenIdListRegex = new RegExp(
    `\\s*[\\(\\[]\\s*${idTokenPattern}(?:\\s*(?:,|&|and|/)\\s*${idTokenPattern})*\\s*[\\)\\]]`,
    "gi"
  );
  out = out.replace(parenIdListRegex, "");

  // 2. Replace "DOC-02 (Title)" -> "Title" instead of duplicating the title
  out = out.replace(
    new RegExp(`\\b(${idTokenPattern})\\s*\\(([^)]{2,80})\\)`, "gi"),
    "$2"
  );

  // 3. Replace remaining "Document DOC-02" / "Record DOC-02" / "DOC-02" with a friendly title or plain wording
  out = out.replace(
    new RegExp(`\\b(?:Document|Record|Doc\\.?\\s*)\\s*(${idTokenPattern})\\b`, "gi"),
    (_, rawId: string) => {
      const title = titleById.get(rawId.toUpperCase());
      return title ? `the "${title}" record` : "that record";
    }
  );

  out = out.replace(
    new RegExp(`\\b(${idTokenPattern})\\b`, "gi"),
    (_, rawId: string) => {
      const title = titleById.get(rawId.toUpperCase());
      return title ? `"${title}"` : "that record";
    }
  );

  // 4. Clean up punctuation spacing left behind after removing IDs
  out = out
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return out;
}

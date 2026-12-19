import type { DocumentRecord } from "./types";

export type DocGroupTag = "student" | "company_rule" | "other";

export type UploadRoleChoice = "auto" | DocGroupTag;

export const DOC_GROUP_ORDER: DocGroupTag[] = [
  "student",
  "company_rule",
  "other",
];

export const DOC_GROUP_META: Record<
  DocGroupTag,
  {
    label: string;
    shortLabel: string;
    chipClass: string;
    activeChipClass: string;
    dotClass: string;
  }
> = {
  student: {
    label: "Students",
    shortLabel: "Student",
    chipClass:
      "border-sky-200/90 bg-sky-50/70 text-sky-950 hover:border-sky-400 dark:border-sky-500/30 dark:bg-sky-950/35 dark:text-sky-100 dark:hover:border-sky-400/60",
    activeChipClass:
      "border-sky-500 bg-sky-100/90 text-sky-950 ring-1 ring-sky-500/40 dark:border-sky-400 dark:bg-sky-950/70 dark:text-sky-100",
    dotClass: "bg-sky-500 dark:bg-sky-400",
  },
  company_rule: {
    label: "Companies & Rules",
    shortLabel: "Company / Rule",
    chipClass:
      "border-amber-200/90 bg-amber-50/70 text-amber-950 hover:border-amber-400 dark:border-amber-500/30 dark:bg-amber-950/35 dark:text-amber-100 dark:hover:border-amber-400/60",
    activeChipClass:
      "border-amber-500 bg-amber-100/90 text-amber-950 ring-1 ring-amber-500/40 dark:border-amber-400 dark:bg-amber-950/70 dark:text-amber-100",
    dotClass: "bg-amber-500 dark:bg-amber-400",
  },
  other: {
    label: "Other / Noise",
    shortLabel: "Other",
    chipClass:
      "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/30 dark:bg-[var(--surface)]/70",
    activeChipClass:
      "border-[var(--foreground)]/45 bg-[var(--surface-muted)] text-[var(--foreground)] ring-1 ring-[var(--foreground)]/20",
    dotClass: "bg-[var(--ink-strikethrough)]",
  },
};

export const ROLE_CHOICES: { value: UploadRoleChoice; label: string }[] = [
  { value: "auto", label: "Auto-detect" },
  { value: "student", label: "Student" },
  { value: "company_rule", label: "Company / Rule" },
  { value: "other", label: "Other" },
];

const NOISE_KEYWORDS = [
  "hostel",
  "mess menu",
  "cafeteria",
  "table tennis",
  "sports",
  "cultural club",
  "club participation",
  "bus pass",
  "parking sticker",
  "parking",
  "library extended",
  "library hours",
  "fee ledger",
  "hostel dues",
  "meal plan",
  "winter soup",
  "volunteer",
  "tech fest",
  "hackathon",
  "menu update",
];

const STUDENT_KEYWORDS: { token: string; weight: number }[] = [
  { token: "transcript", weight: 4 },
  { token: "resume", weight: 4 },
  { token: "marksheet", weight: 4 },
  { token: "cgpa", weight: 3 },
  { token: "backlog", weight: 3 },
  { token: "arrear", weight: 3 },
  { token: "stu-", weight: 4 },
  { token: "student_id", weight: 4 },
  { token: "roll", weight: 2 },
  { token: "grade", weight: 2 },
  { token: "cv", weight: 3 },
  { token: "offer ledger", weight: 4 },
  { token: "academic record", weight: 4 },
  { token: "academic standing", weight: 4 },
  { token: "student profile", weight: 4 },
  { token: "disciplinary", weight: 3 },
  { token: "proctor", weight: 3 },
  { token: "conduct", weight: 2 },
  { token: "semester", weight: 2 },
  { token: "student", weight: 1 },
];

const COMPANY_RULE_KEYWORDS: { token: string; weight: number }[] = [
  { token: "job description", weight: 5 },
  { token: "company criteria", weight: 5 },
  { token: "campus policy", weight: 5 },
  { token: "policy", weight: 4 },
  { token: "amendment", weight: 4 },
  { token: "corrigendum", weight: 4 },
  { token: "addendum", weight: 4 },
  { token: "waiver", weight: 4 },
  { token: "criteria", weight: 4 },
  { token: "requirements", weight: 3 },
  { token: "eligibility", weight: 3 },
  { token: "hiring", weight: 3 },
  { token: "drive", weight: 3 },
  { token: "jd", weight: 3 },
  { token: "cutoff", weight: 3 },
  { token: "handbook", weight: 3 },
  { token: "supersedes", weight: 3 },
  { token: "correction", weight: 3 },
  { token: "revised", weight: 2 },
  { token: "rule", weight: 2 },
  { token: "opening", weight: 2 },
  { token: "ctc_lpa", weight: 3 },
  { token: "min_cgpa", weight: 4 },
  { token: "max_active_backlogs", weight: 4 },
  { token: "dream_tier", weight: 3 },
  { token: "placement offer", weight: 3 },
  { token: "accepted offer", weight: 3 },
  { token: "offer log", weight: 3 },
];

function containsToken(text: string, token: string): boolean {
  if (token.length <= 3 && /^[a-z]+$/.test(token)) {
    return new RegExp(`\\b${token}\\b`, "i").test(text);
  }
  return text.includes(token);
}

/**
 * Lightweight client-side heuristic tagger (zero extra LLM API calls).
 */
export function autoTagDocument(record: DocumentRecord): DocGroupTag {
  const idStr = typeof record.id === "string" ? record.id : "";
  const titleStr = typeof record.title === "string" ? record.title : "";
  const sourceStr = typeof record.source === "string" ? record.source : "";
  const catStr = typeof record.category === "string" ? record.category : "";
  const textStr = typeof record.text === "string" ? record.text : "";

  const headerText = `${idStr} ${titleStr} ${sourceStr} ${catStr}`.toLowerCase();
  const bodySnippet = textStr.slice(0, 600).toLowerCase();
  const fieldKeys = Object.keys(record).join(" ").toLowerCase();
  const combined = `${headerText} ${fieldKeys} ${bodySnippet}`;

  // Strong explicit prefixes on ID
  if (/^stu[-_]/i.test(idStr)) return "student";
  if (/^(pol|jd|rule|amend|crit)[-_]/i.test(idStr)) return "company_rule";

  // Check clear unrelated/noise campus notices first on title/category/source
  const isObviousNoise =
    NOISE_KEYWORDS.some((kw) => containsToken(headerText, kw)) ||
    (catStr &&
      /^(finance|extracurricular|transport|library|campus notice|housing|internship|attendance)$/i.test(
        catStr.trim()
      ));

  if (
    isObviousNoise &&
    !headerText.includes("disciplinary") &&
    !headerText.includes("conduct") &&
    !headerText.includes("policy") &&
    !headerText.includes("criteria")
  ) {
    return "other";
  }

  let studentScore = 0;
  let companyScore = 0;

  for (const { token, weight } of STUDENT_KEYWORDS) {
    if (containsToken(headerText, token)) studentScore += weight * 1.5;
    else if (containsToken(combined, token)) studentScore += weight;
  }

  for (const { token, weight } of COMPANY_RULE_KEYWORDS) {
    if (containsToken(headerText, token)) companyScore += weight * 1.5;
    else if (containsToken(combined, token)) companyScore += weight;
  }

  // Structural tie-breakers from record fields
  if (
    typeof record.min_cgpa === "number" ||
    typeof record.max_active_backlogs === "number" ||
    Array.isArray(record.allowed_branches) ||
    typeof record.company === "string"
  ) {
    companyScore += 4;
  }
  if (
    typeof record.name === "string" &&
    (typeof record.cgpa === "number" ||
      record.cgpa === null ||
      typeof record.active_backlogs === "number" ||
      typeof record.student_id === "string")
  ) {
    studentScore += 4;
  }

  // Strong rule/policy/correction docs belong in Companies & Rules even when naming a student
  if (
    containsToken(headerText, "policy") ||
    containsToken(headerText, "job description") ||
    containsToken(headerText, "criteria") ||
    containsToken(headerText, "amendment") ||
    containsToken(headerText, "waiver") ||
    containsToken(headerText, "correction") ||
    containsToken(headerText, "corrigendum") ||
    containsToken(headerText, "addendum")
  ) {
    companyScore += 5;
  }

  if (studentScore === 0 && companyScore === 0) return "other";
  if (companyScore >= studentScore && companyScore >= 2) return "company_rule";
  if (studentScore > companyScore && studentScore >= 2) return "student";
  return "other";
}

export function resolveDocGroup(
  record: DocumentRecord,
  manualTags: Record<string, DocGroupTag>
): DocGroupTag {
  return manualTags[record.id] ?? autoTagDocument(record);
}

/**
 * Deduplicate and allocate unique document IDs when appending new batches.
 * Never mutates or overwrites existing documents.
 */
export function allocateUniqueIds(
  existingDocs: DocumentRecord[],
  incomingDocs: DocumentRecord[]
): DocumentRecord[] {
  const usedIds = new Set<string>(
    existingDocs.map((d) => d.id.trim()).filter(Boolean)
  );

  let nextNum = 1;
  const nextAutoId = (prefix = "DOC") => {
    while (true) {
      const candidate = `${prefix}-${String(nextNum++).padStart(2, "0")}`;
      if (!usedIds.has(candidate)) {
        usedIds.add(candidate);
        return candidate;
      }
    }
  };

  return incomingDocs.map((doc) => {
    const rawId = typeof doc.id === "string" ? doc.id.trim() : "";
    let finalId: string;
    if (!rawId) {
      finalId = nextAutoId();
    } else if (!usedIds.has(rawId)) {
      finalId = rawId;
      usedIds.add(finalId);
    } else {
      let suffix = 2;
      while (usedIds.has(`${rawId}-${suffix}`)) {
        suffix += 1;
      }
      finalId = `${rawId}-${suffix}`;
      usedIds.add(finalId);
    }
    return {
      ...doc,
      id: finalId,
    };
  });
}

export function getDocChipLabel(doc: DocumentRecord): string {
  if (typeof doc.name === "string" && doc.name.trim()) {
    const shortTitle = doc.title.replace(/^student\s+/i, "").trim();
    if (shortTitle.length <= 24) {
      return `${doc.name.trim()} · ${shortTitle}`;
    }
    return doc.name.trim();
  }
  if (typeof doc.company === "string" && doc.company.trim()) {
    const role = typeof doc.role === "string" && doc.role.trim() ? ` ${doc.role.trim()}` : "";
    return `${doc.company.trim()}${role}`;
  }
  const title = (doc.title || doc.source || doc.id).trim();
  return title.length > 34 ? `${title.slice(0, 32)}…` : title;
}

export function extractStudentLabel(doc: DocumentRecord): string {
  if (typeof doc.name === "string" && doc.name.trim()) {
    return doc.name.trim();
  }
  const raw = (doc.title || doc.source || doc.id)
    .replace(/\.(txt|md|json|csv)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b(cv|resume|transcript|grade|sheet|record|profile|student)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return raw || doc.title || "the student";
}

export function extractCompanyLabel(doc: DocumentRecord): string {
  if (typeof doc.company === "string" && doc.company.trim()) {
    const role =
      typeof doc.role === "string" && doc.role.trim()
        ? ` ${doc.role.trim()}`
        : "";
    return `${doc.company.trim()}${role}`;
  }
  const raw = (doc.title || doc.source || doc.id)
    .replace(/\.(txt|md|json|csv)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s*[—–-]\s*job description/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return raw || doc.title || "this role";
}

export function buildSuggestedQuestion(
  studentDoc: DocumentRecord,
  companyDoc: DocumentRecord
): string {
  const student = extractStudentLabel(studentDoc);
  const target = extractCompanyLabel(companyDoc);
  return `Is ${student} eligible for ${target}?`;
}

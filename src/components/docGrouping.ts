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

const GENERIC_STOPWORDS = new Set([
  "policy",
  "doc",
  "document",
  "rule",
  "rules",
  "cv",
  "resume",
  "transcript",
  "file",
  "company",
  "student",
  "eligible",
  "eligibility",
  "is",
  "are",
  "for",
  "the",
  "and",
  "or",
  "can",
  "apply",
  "to",
  "of",
  "in",
  "on",
  "at",
  "by",
  "as",
  "an",
  "a",
  "be",
  "has",
  "have",
  "if",
  "not",
  "no",
  "yes",
  "does",
  "meet",
  "requirements",
  "requirement",
  "criteria",
  "drive",
  "drives",
  "tier",
  "role",
  "campus",
  "placement",
  "job",
  "description",
  "jd",
  "official",
  "final",
  "draft",
  "note",
  "notes",
  "email",
  "record",
  "records",
  "profile",
  "sheet",
  "marksheet",
  "grade",
  "academic",
  "audit",
  "report",
  "info",
  "about",
  "this",
  "that",
  "with",
  "from",
  "under",
  "sit",
  "seat",
  "check",
  "please",
  "tell",
  "whether",
  "will",
  "would",
  "should",
  "could",
  "txt",
  "md",
  "json",
  "csv",
  "pdf",
  "doc1",
  "doc2",
  "doc3",
  "policy1",
  "policy2",
  "policy3",
  "other",
  "noise",
  "new",
  "old",
  "updated",
  "revised",
  "amendment",
  "corrigendum",
  "addendum",
  "notice",
  "circular",
  "memo",
  "handbook",
  "guidelines",
  "guideline",
  "override",
  "correction",
  "waiver",
  "version",
  "ver",
]);

const GENERIC_LABEL_RE =
  /^(?:(?:policy|student|company|rule|rules|doc|document|file|note|notes|draft|record|memo|circular|notice|amendment|corrigendum|addendum|untitled|pasted\s+note|text\s+doc|markdown\s+doc|uploaded\s+record|uploaded\s+csv)\s*(?:doc|document|file|note|draft|record)?\s*#?\d*)$/i;

const GENERIC_HEADER_SKIP_RE =
  /^(?:date|from|to|cc|bcc|subject|re|ref|reference|id|doc\s*id|student\s*id|roll|branch|cgpa|gpa|backlogs?|active\s+backlogs?|dead\s+backlogs?|status|verified|issued|effective|updated|version|note|summary|overview|table\s+of\s+contents)\s*[:\-]/i;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.(txt|md|json|csv|pdf)$/i, "")
    .replace(/[_—–-]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanDisplayCandidate(raw: string, maxLen = 58): string {
  let s = raw
    .replace(/^[#>*\s"'`]+/, "")
    .replace(/["'`\s]+$/, "")
    .replace(/\.(txt|md|json|csv|pdf)$/i, "")
    .replace(/\s*\([^)]*(?:stu[-_\s]?\w+|\d{2}[a-z]{2,4}\d{3,})[^)]*\)/gi, "")
    .replace(/\s*(?:\||—|–)\s*(?:cv|resume|transcript|marksheet|academic\s+record|job\s+description|jd|draft|final|official)\b.*$/i, "")
    .replace(/\s+[-–—]\s+(?:cv|resume|transcript|marksheet)\s*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[.,:;\-–—\s]+|[.,:;\-–—\s]+$/g, "")
    .trim();

  if (s.length > maxLen) {
    const sliced = s.slice(0, maxLen);
    const lastSpace = sliced.lastIndexOf(" ");
    s = (lastSpace > 18 ? sliced.slice(0, lastSpace) : sliced).trim();
    s = s.replace(/[.,:;\-–—\s]+$/, "");
  }
  return s;
}

function cleanExtractedStudent(raw: string): string {
  const cleaned = cleanDisplayCandidate(raw, 48)
    .replace(/[-_]+/g, " ")
    .replace(
      /\b(cv|resume|transcript|marksheet|grade\s*sheet|grade|sheet|academic\s+record|student\s+profile|record|profile|student|file|doc\s*\d*)\b/gi,
      ""
    )
    .replace(/\s+/g, " ")
    .replace(/^[.,:;\-–—\s]+|[.,:;\-–—\s]+$/g, "")
    .trim();
  return cleaned;
}

function isPlausibleStudentName(name: string): boolean {
  if (!name || name.length < 2 || name.length > 48) return false;
  if (GENERIC_LABEL_RE.test(name)) return false;
  if (/^\d+$/.test(name)) return false;
  const lower = name.toLowerCase();
  if (
    /\b(policy|criteria|amendment|corrigendum|addendum|notice|circular|memo|hostel|mess|bus\s+pass|library|job\s+description|handbook|guidelines|eligibility|drive|unknown|n\/a|none|tbd)\b/i.test(
      lower
    )
  ) {
    return false;
  }
  return /[a-z]/i.test(name);
}

function isPlausibleCompanyLabel(label: string): boolean {
  if (!label || label.length < 2 || label.length > 60) return false;
  if (GENERIC_LABEL_RE.test(label)) return false;
  if (/^\d+$/.test(label)) return false;
  const words = normalizeText(label).split(" ").filter(Boolean);
  if (words.length === 0) return false;
  const hasMeaningfulWord = words.some((w) => !GENERIC_STOPWORDS.has(w) && w.length >= 2);
  return hasMeaningfulWord;
}

function extractFirstTextLines(doc: DocumentRecord): string[] {
  if (typeof doc.text !== "string" || !doc.text.trim()) return [];
  return doc.text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[#>*\s]+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean)
    .slice(0, 6);
}

function stripLeadingPolicyClause(raw: string): string {
  return raw
    .replace(
      /\s+(?:effective|issued|dated|updated|supersedes|superseding|replaces|replacing|valid|applicable\s+from|starting|from\s+\d|as\s+of|which|where|unless|for\s+all\s+students|for\s+the\s+\d{4})\b.*$/i,
      ""
    )
    .replace(/\s*[.;|].*$/, "")
    .trim();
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
    const role =
      typeof doc.role === "string" && doc.role.trim()
        ? ` ${doc.role.trim()}`
        : "";
    return `${doc.company.trim()}${role}`;
  }
  const title = (doc.title || doc.source || doc.id).trim();
  return title.length > 34 ? `${title.slice(0, 32)}…` : title;
}

export function extractStudentLabel(doc: DocumentRecord): string {
  // 1. Explicit structured field
  if (typeof doc.name === "string" && doc.name.trim()) {
    const cleaned = cleanDisplayCandidate(doc.name, 48);
    if (isPlausibleStudentName(cleaned)) return cleaned;
  }

  // 2. Explicit labeled name in doc text (Name:, Candidate:, Student Name:, Applicant:)
  if (typeof doc.text === "string" && doc.text.trim()) {
    const labelMatch = doc.text.match(
      /(?:^|\n|[,;|])\s*(?:student\s+name|candidate\s+name|full\s+name|applicant\s+name|name|candidate|applicant)\s*[:\-–]\s*([^\n,;|()]+)/i
    );
    if (labelMatch?.[1]) {
      const candidate = cleanExtractedStudent(labelMatch[1]);
      if (isPlausibleStudentName(candidate)) return candidate;
    }

    // 3. Header line (first 1–3 non-empty lines) that looks like a person's name
    const lines = extractFirstTextLines(doc).slice(0, 3);
    for (const line of lines) {
      if (GENERIC_HEADER_SKIP_RE.test(line)) continue;
      if (line.includes(":") && !/^student\s*[:\-]/i.test(line)) continue;
      const stripped = line.replace(/^student\s*[:\-]\s*/i, "");
      const candidate = cleanExtractedStudent(stripped);
      const wordCount = candidate.split(/\s+/).filter(Boolean).length;
      if (
        wordCount >= 1 &&
        wordCount <= 4 &&
        isPlausibleStudentName(candidate) &&
        /^[A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3}$/.test(candidate)
      ) {
        return candidate;
      }
    }
  }

  // 4. Cleaned title / source fallback
  const titleCandidate = cleanExtractedStudent(doc.title || "");
  if (isPlausibleStudentName(titleCandidate)) return titleCandidate;

  const sourceCandidate = cleanExtractedStudent(doc.source || "");
  if (isPlausibleStudentName(sourceCandidate)) return sourceCandidate;

  const fallback = (doc.title || doc.source || doc.id)
    .replace(/\.(txt|md|json|csv|pdf)$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  return fallback || "the student";
}

export function extractCompanyLabel(doc: DocumentRecord): string {
  // 1. Explicit structured fields
  if (typeof doc.company === "string" && doc.company.trim()) {
    const company = cleanDisplayCandidate(doc.company, 44);
    const role =
      typeof doc.role === "string" && doc.role.trim()
        ? cleanDisplayCandidate(doc.role, 26)
        : "";
    if (role && !company.toLowerCase().includes(role.toLowerCase())) {
      return `${company} ${role}`.trim();
    }
    return company;
  }
  if (typeof doc.drive === "string" && doc.drive.trim()) {
    return cleanDisplayCandidate(doc.drive, 54);
  }

  // 2. Explicit labeled company / drive / role / "Policy for ..." in doc text
  if (typeof doc.text === "string" && doc.text.trim()) {
    const text = doc.text;

    const companyMatch = text.match(
      /(?:^|\n|[,;|])\s*(?:company(?:\s+name)?|employer|organization|organisation|firm)\s*[:\-–]\s*([^\n;|]+)/i
    );
    const driveMatch = text.match(
      /(?:^|\n|[,;|])\s*(?:drive(?:\s+name)?|placement\s+drive|campus\s+drive)\s*[:\-–]\s*([^\n;|]+)/i
    );
    const roleMatch = text.match(
      /(?:^|\n|[,;|])\s*(?:role|position|job\s+title|designation)\s*[:\-–]\s*([^\n;|]+)/i
    );

    const companyVal = companyMatch?.[1]
      ? cleanDisplayCandidate(stripLeadingPolicyClause(companyMatch[1]), 42)
      : "";
    const driveVal = driveMatch?.[1]
      ? cleanDisplayCandidate(stripLeadingPolicyClause(driveMatch[1]), 48)
      : "";
    const roleVal = roleMatch?.[1]
      ? cleanDisplayCandidate(stripLeadingPolicyClause(roleMatch[1]), 26)
      : "";

    if (companyVal && isPlausibleCompanyLabel(companyVal)) {
      if (
        roleVal &&
        roleVal.length <= 24 &&
        !companyVal.toLowerCase().includes(roleVal.toLowerCase())
      ) {
        return `${companyVal} ${roleVal}`;
      }
      return companyVal;
    }

    if (driveVal && isPlausibleCompanyLabel(driveVal)) {
      return driveVal;
    }

    // "Policy for X", "Eligibility criteria for X", "Guidelines for X", "Rules for X", "Job description for X"
    const forMatch = text.match(
      /\b(?:policy|amendment|corrigendum|addendum|criteria|eligibility\s+criteria|guidelines?|rules?|job\s+description|jd|hiring\s+drive|recruitment\s+drive)\s+(?:for|regarding|on)\s+([^\n.;|]{3,70})/i
    );
    if (forMatch?.[1]) {
      const cleaned = cleanDisplayCandidate(
        stripLeadingPolicyClause(forMatch[1]).replace(/^the\s+/i, ""),
        52
      );
      if (isPlausibleCompanyLabel(cleaned)) {
        return cleaned;
      }
    }

    if (roleVal && isPlausibleCompanyLabel(roleVal)) {
      return roleVal;
    }

    // 3. First meaningful title line in text
    const lines = extractFirstTextLines(doc).slice(0, 4);
    for (const line of lines) {
      if (GENERIC_HEADER_SKIP_RE.test(line)) continue;
      const stripped = line
        .replace(/^(?:title|policy|subject|drive|company|role)\s*[:\-–]\s*/i, "")
        .replace(/\s*[—–-]\s*(?:job\s+description|jd|official\s+policy|draft|final)\s*$/i, "")
        .trim();
      const cleaned = cleanDisplayCandidate(
        stripLeadingPolicyClause(stripped),
        52
      );
      if (cleaned.length <= 56 && isPlausibleCompanyLabel(cleaned)) {
        return cleaned;
      }
    }
  }

  // 4. Fallback to cleaned chip/title label
  const titleCleaned = cleanDisplayCandidate(
    (doc.title || "")
      .replace(/[-_]+/g, " ")
      .replace(/\s*[—–-]\s*job\s+description/i, "")
      .trim(),
    52
  );
  if (isPlausibleCompanyLabel(titleCleaned)) return titleCleaned;

  const chipCleaned = cleanDisplayCandidate(
    getDocChipLabel(doc).replace(/[-_]+/g, " "),
    48
  );
  return chipCleaned || doc.title || "this role";
}

const QUESTION_TEMPLATES: ((student: string, target: string) => string)[] = [
  (student, target) => `Is ${student} eligible for ${target}?`,
  (student, target) => `Does ${student} meet the requirements for ${target}?`,
  (student, target) => `Can ${student} apply to ${target}?`,
];

export function buildSuggestedQuestion(
  studentDoc: DocumentRecord,
  companyDoc: DocumentRecord,
  phrasingIndex = 0
): string {
  const student = extractStudentLabel(studentDoc);
  const target = extractCompanyLabel(companyDoc);
  const template =
    QUESTION_TEMPLATES[Math.abs(phrasingIndex) % QUESTION_TEMPLATES.length];
  return template(student, target);
}

/* -------------------------------------------------------------------------- */
/*  Live Question ↔ Workspace Chip Matching & Multi-Entity Detection          */
/* -------------------------------------------------------------------------- */

export interface MatchSpan {
  start: number;
  end: number;
  text: string;
}

export interface MatchedDocEntry {
  doc: DocumentRecord;
  group: DocGroupTag;
  label: string;
  shortLabel: string;
  rollIds: string[];
  spans: MatchSpan[];
  entitySpans: MatchSpan[];
}

export interface QuickSwitchOption {
  id: string;
  label: string;
  nextQuestion: string;
}

export interface QuestionMatchResult {
  hasQuery: boolean;
  matchedIds: Set<string>;
  matchedStudents: MatchedDocEntry[];
  matchedCompanies: MatchedDocEntry[];
  matchedOther: MatchedDocEntry[];
  studentEntityCount: number;
  companyEntityCount: number;
  multiStudent: boolean;
  multiCompany: boolean;
  studentQuickSwitches: QuickSwitchOption[];
  companyQuickSwitches: QuickSwitchOption[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findPhraseSpans(text: string, phrase: string): MatchSpan[] {
  const trimmed = phrase.trim();
  if (!trimmed) return [];
  const escaped = escapeRegExp(trimmed).replace(/\s+/g, "\\s+");
  const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "gi");
  const spans: MatchSpan[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    spans.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    if (m[0].length === 0) break;
  }
  return spans;
}

function findNumberedLabelSpans(text: string, source: string): MatchSpan[] {
  // Capture paired numbered labels like "doc 1", "policy 2", "rule 3", "draft 1", "amendment 2"
  const normSource = normalizeText(source);
  const re =
    /\b(policy|doc|document|rule|rules|draft|file|note|amendment|corrigendum|addendum|student|company)\s*(\d+)\b/gi;
  const spans: MatchSpan[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(normSource)) !== null) {
    const word = m[1];
    const num = m[2];
    const pat = new RegExp(
      `(?<![a-z0-9])${escapeRegExp(word)}[\\s_-]*${escapeRegExp(num)}(?![0-9])`,
      "gi"
    );
    let qm: RegExpExecArray | null;
    while ((qm = pat.exec(text)) !== null) {
      spans.push({ start: qm.index, end: qm.index + qm[0].length, text: qm[0] });
    }
  }
  return spans;
}

function extractDistinctiveTokens(phrase: string): string[] {
  const norm = normalizeText(phrase);
  if (!norm) return [];
  return norm
    .split(" ")
    .filter((tok) => {
      if (tok.length < 3) return false;
      if (/^\d+$/.test(tok)) return false;
      if (GENERIC_STOPWORDS.has(tok)) return false;
      return true;
    });
}

function shortEntityName(label: string, group: DocGroupTag): string {
  const clean = label
    .replace(/^the\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return group === "student" ? "student" : "company";
  const words = clean.split(" ");
  if (group === "student") {
    return words[0].length >= 2 ? words[0] : clean;
  }
  // Keep up to 2 meaningful words for company/drive pills (e.g. "Dream Tier", "ApexCloud Systems")
  if (words.length <= 2) return clean;
  const meaningful = words.slice(0, 2).join(" ");
  return meaningful.length <= 24 ? meaningful : words[0];
}

function dedupeSpans(spans: MatchSpan[]): MatchSpan[] {
  if (spans.length <= 1) return spans;
  const sorted = [...spans].sort(
    (a, b) => a.start - b.start || b.end - a.end
  );
  const out: MatchSpan[] = [];
  for (const s of sorted) {
    const prev = out[out.length - 1];
    if (prev && s.start < prev.end) {
      if (s.end - s.start > prev.end - prev.start) {
        out[out.length - 1] = s;
      }
      continue;
    }
    out.push(s);
  }
  return out;
}

function isConnectorOnly(fragment: string): boolean {
  const cleaned = fragment
    .toLowerCase()
    .replace(/[,&/|\s]+/g, " ")
    .trim();
  if (!cleaned) return true;
  return /^(?:and|or|vs|versus|and or|both)+$/.test(cleaned);
}

interface EntityCluster {
  key: string;
  label: string;
  shortLabel: string;
  docId: string;
  rollIds: Set<string>;
  primarySpan: MatchSpan;
  allSpans: MatchSpan[];
}

function clusterMatchedEntities(entries: MatchedDocEntry[]): EntityCluster[] {
  // Collapse multiple docs referencing the exact same entity (e.g. Aarav CV + Aarav Transcript,
  // docs sharing the same student_id, or Dream Tier Policy + Amendment on the same span).
  // Use `entitySpans` so e.g. a shared `student_id` on a policy doc doesn't count as a 2nd company.
  const clusters: EntityCluster[] = [];

  for (const entry of entries) {
    if (entry.entitySpans.length === 0) continue;
    const primary = entry.entitySpans[0];
    const normLabel = normalizeText(entry.label);
    const entryRollLower = entry.rollIds.map((r) => r.toLowerCase());

    const existing = clusters.find((c) => {
      const sameSpan =
        primary.start < c.primarySpan.end && c.primarySpan.start < primary.end;
      if (sameSpan) return true;
      const cNorm = normalizeText(c.label);
      if (normLabel && cNorm && normLabel === cNorm) return true;
      if (
        entry.group === "student" &&
        entryRollLower.length > 0 &&
        entryRollLower.some((rid) => c.rollIds.has(rid))
      ) {
        return true;
      }
      return false;
    });

    if (existing) {
      existing.allSpans = dedupeSpans([
        ...existing.allSpans,
        ...entry.entitySpans,
      ]);
      for (const rid of entryRollLower) existing.rollIds.add(rid);
      if (
        primary.end - primary.start >
        existing.primarySpan.end - existing.primarySpan.start
      ) {
        existing.primarySpan = primary;
      }
    } else {
      clusters.push({
        key: `${entry.doc.id}:${primary.start}-${primary.end}`,
        label: entry.label,
        shortLabel: entry.shortLabel,
        docId: entry.doc.id,
        rollIds: new Set(entryRollLower),
        primarySpan: primary,
        allSpans: [...entry.entitySpans],
      });
    }
  }

  clusters.sort((a, b) => a.primarySpan.start - b.primarySpan.start);
  return clusters;
}

function rewriteQuestionForSingleCluster(
  question: string,
  clusters: EntityCluster[],
  keepCluster: EntityCluster,
  group: "student" | "company_rule"
): string {
  const ordered = [...clusters].sort(
    (a, b) => a.primarySpan.start - b.primarySpan.start
  );
  const start = ordered[0].primarySpan.start;
  const end = ordered[ordered.length - 1].primarySpan.end;

  // Check if everything between the matched entity spans is just connectors (and, or, commas, &, /)
  let connectorsOnly = true;
  for (let i = 0; i < ordered.length - 1; i += 1) {
    const gap = question.slice(
      ordered[i].primarySpan.end,
      ordered[i + 1].primarySpan.start
    );
    if (!isConnectorOnly(gap)) {
      connectorsOnly = false;
      break;
    }
  }

  const keepText = keepCluster.primarySpan.text.trim() || keepCluster.shortLabel;

  let next: string;
  if (connectorsOnly) {
    const prefix = question.slice(0, start);
    const suffix = question.slice(end);
    // Clean leading "both " / "either " before a multi-entity list
    const cleanedPrefix = prefix.replace(/\b(?:both|either)\s+$/i, "");
    next = `${cleanedPrefix}${keepText}${suffix}`;
  } else {
    // Remove other clusters' spans & tidy nearby dangling connectors
    const others = ordered
      .filter((c) => c.key !== keepCluster.key)
      .sort((a, b) => b.primarySpan.start - a.primarySpan.start);
    next = question;
    for (const other of others) {
      const s = other.primarySpan.start;
      const e = other.primarySpan.end;
      const before = next
        .slice(0, s)
        .replace(/(?:,\s*|\s+(?:and|or|vs|versus)\s+|\s*[&/]\s*)$/i, "");
      const after = next
        .slice(e)
        .replace(/^(?:\s*,\s*|\s+(?:and|or|vs|versus)\s+|\s*[&/]\s*)/i, " ");
      next = `${before}${after}`;
    }
  }

  next = next
    .replace(/\s+/g, " ")
    .replace(/\s+([?.!,])/g, "$1")
    .trim();

  // Fix grammar when switching plural student phrasing ("Are A and B eligible?") -> ("Is A eligible?")
  if (group === "student") {
    next = next.replace(/^Are\s+/i, (m) => (m[0] === "A" ? "Is " : "is "));
    next = next.replace(/^Do\s+/i, (m) => (m[0] === "D" ? "Does " : "does "));
    next = next.replace(/^Were\s+/i, (m) => (m[0] === "W" ? "Was " : "was "));
    next = next.replace(/^Have\s+/i, (m) => (m[0] === "H" ? "Has " : "has "));
  }

  return next;
}

function maskSpan(text: string, span: MatchSpan): string {
  return (
    text.slice(0, span.start) +
    " ".repeat(span.end - span.start) +
    text.slice(span.end)
  );
}

/**
 * Client-side live question matcher across Workspace Docs.
 * Visual highlighting ONLY — never filters what Check Answer sends to the API.
 */
export function matchDocsInQuestion(
  question: string,
  documents: DocumentRecord[],
  manualGroupTags: Record<string, DocGroupTag>
): QuestionMatchResult {
  const empty: QuestionMatchResult = {
    hasQuery: false,
    matchedIds: new Set(),
    matchedStudents: [],
    matchedCompanies: [],
    matchedOther: [],
    studentEntityCount: 0,
    companyEntityCount: 0,
    multiStudent: false,
    multiCompany: false,
    studentQuickSwitches: [],
    companyQuickSwitches: [],
  };

  if (!question.trim() || documents.length === 0) {
    return empty;
  }

  // First pass: exact IDs, roll/student IDs (STU-...), full normalized chip labels,
  // paired numbered labels ("doc 1"), and FULL extracted student/company names.
  const prepared = documents.map((doc) => {
    const group = resolveDocGroup(doc, manualGroupTags);
    const chipLabel = getDocChipLabel(doc);
    const extractedLabel =
      group === "student"
        ? extractStudentLabel(doc)
        : group === "company_rule"
        ? extractCompanyLabel(doc)
        : cleanDisplayCandidate(doc.title || chipLabel, 48);

    const rollIds = new Set<string>();
    if (typeof doc.student_id === "string" && doc.student_id.trim()) {
      rollIds.add(doc.student_id.trim());
    }
    const headerBlob = `${doc.id} ${doc.title ?? ""} ${doc.source ?? ""} ${
      typeof doc.text === "string" ? doc.text.slice(0, 500) : ""
    }`;
    const stuMatches = headerBlob.match(/\bSTU[-_][A-Z0-9-]+\b/gi);
    if (stuMatches) {
      for (const sm of stuMatches) rollIds.add(sm);
    }

    return {
      doc,
      group,
      chipLabel,
      extractedLabel,
      rollIds: Array.from(rollIds),
      fullSpans: [] as MatchSpan[],
      entitySpans: [] as MatchSpan[],
      tokenSpans: [] as MatchSpan[],
      hasStrongMatch: false,
    };
  });

  // Track question text with multi-word full extracted names masked out so
  // e.g. "Aarav Sharma" doesn't also falsely single-token match "Aarav Patel".
  let maskedForStudentTokens = question;
  let maskedForCompanyTokens = question;

  for (const item of prepared) {
    const strong: MatchSpan[] = [];
    const entity: MatchSpan[] = [];

    // 1. Exact doc ID
    if (item.doc.id && item.doc.id.trim().length >= 2) {
      strong.push(...findPhraseSpans(question, item.doc.id.trim()));
    }

    // 2. Roll / student IDs (STU-..., 22CS1042, etc.)
    // Highlight any doc referencing the ID, but only count as a distinct entity on student docs.
    for (const rid of item.rollIds) {
      const rSpans = findPhraseSpans(question, rid);
      strong.push(...rSpans);
      if (item.group === "student") {
        entity.push(...rSpans);
      }
    }

    // 3. Full normalized chip label & title (only if non-generic)
    const labelNorm = normalizeText(item.chipLabel);
    if (labelNorm.length >= 4 && !GENERIC_STOPWORDS.has(labelNorm)) {
      const lSpans = findPhraseSpans(question, labelNorm);
      strong.push(...lSpans);
      entity.push(...lSpans);
    }
    const titleNorm = normalizeText(item.doc.title || "");
    if (
      titleNorm.length >= 4 &&
      titleNorm !== labelNorm &&
      !GENERIC_STOPWORDS.has(titleNorm)
    ) {
      const tSpans = findPhraseSpans(question, titleNorm);
      strong.push(...tSpans);
      entity.push(...tSpans);
    }

    // 4. Paired numbered labels ("doc 1", "policy 2") so "Policy doc 1" never matches "Policy doc 2"
    const numSpans = [
      ...findNumberedLabelSpans(question, item.chipLabel),
      ...(item.doc.title && item.doc.title !== item.chipLabel
        ? findNumberedLabelSpans(question, item.doc.title)
        : []),
    ];
    strong.push(...numSpans);
    if (item.group !== "other") {
      entity.push(...numSpans);
    }

    // 5. Full extracted student / company / drive name
    const extNorm = normalizeText(item.extractedLabel);
    if (extNorm.length >= 3 && !GENERIC_STOPWORDS.has(extNorm)) {
      const extSpans = findPhraseSpans(question, extNorm);
      if (extSpans.length > 0) {
        strong.push(...extSpans);
        entity.push(...extSpans);
        if (extNorm.includes(" ")) {
          for (const sp of extSpans) {
            if (item.group === "student") {
              maskedForStudentTokens = maskSpan(maskedForStudentTokens, sp);
            } else if (item.group === "company_rule") {
              maskedForCompanyTokens = maskSpan(maskedForCompanyTokens, sp);
            }
          }
        }
      }
    }

    item.fullSpans = dedupeSpans(strong);
    item.entitySpans = dedupeSpans(entity);
    item.hasStrongMatch = item.fullSpans.length > 0;
  }

  // Second pass: contiguous sub-phrases (e.g. "Dream Tier" inside "Dream Tier drive")
  // and distinctive tokens ONLY from extracted name/title (never arbitrary body prose).
  for (const item of prepared) {
    if (item.hasStrongMatch) continue;
    const tokenSource =
      item.group === "other" ? item.doc.title || item.chipLabel : item.extractedLabel;
    const tokens = extractDistinctiveTokens(tokenSource);
    if (tokens.length === 0) continue;

    const searchTarget =
      item.group === "student"
        ? maskedForStudentTokens
        : item.group === "company_rule"
        ? maskedForCompanyTokens
        : question;

    const found: MatchSpan[] = [];

    // Prefer longer contiguous word slices from the normalized label (so "Dream Tier" captures both words)
    const normWords = normalizeText(tokenSource).split(" ").filter(Boolean);
    for (let len = Math.min(normWords.length - 1, 3); len >= 2; len -= 1) {
      for (let i = 0; i + len <= normWords.length; i += 1) {
        const slice = normWords.slice(i, i + len);
        if (!slice.some((w) => !GENERIC_STOPWORDS.has(w) && w.length >= 3)) {
          continue;
        }
        const subSpans = findPhraseSpans(searchTarget, slice.join(" "));
        if (subSpans.length > 0) {
          found.push(...subSpans);
        }
      }
      if (found.length > 0) break;
    }

    if (found.length === 0) {
      for (const tok of tokens) {
        found.push(...findPhraseSpans(searchTarget, tok));
      }
    }

    if (found.length > 0) {
      item.tokenSpans = dedupeSpans(found);
      item.entitySpans = dedupeSpans([...item.entitySpans, ...item.tokenSpans]);
    }
  }

  const matchedIds = new Set<string>();
  const matchedStudents: MatchedDocEntry[] = [];
  const matchedCompanies: MatchedDocEntry[] = [];
  const matchedOther: MatchedDocEntry[] = [];

  for (const item of prepared) {
    const allSpans = dedupeSpans([...item.fullSpans, ...item.tokenSpans]);
    if (allSpans.length === 0) continue;
    matchedIds.add(item.doc.id);

    const entry: MatchedDocEntry = {
      doc: item.doc,
      group: item.group,
      label: item.extractedLabel || item.chipLabel,
      shortLabel: shortEntityName(item.extractedLabel || item.chipLabel, item.group),
      rollIds: item.rollIds,
      spans: allSpans,
      entitySpans: item.entitySpans,
    };

    if (item.group === "student") matchedStudents.push(entry);
    else if (item.group === "company_rule") matchedCompanies.push(entry);
    else matchedOther.push(entry);
  }

  const studentClusters = clusterMatchedEntities(matchedStudents);
  const companyClusters = clusterMatchedEntities(matchedCompanies);

  const multiStudent = studentClusters.length >= 2;
  const multiCompany = companyClusters.length >= 2;

  const studentQuickSwitches: QuickSwitchOption[] = multiStudent
    ? studentClusters.map((cluster) => ({
        id: cluster.docId,
        label: cluster.shortLabel,
        nextQuestion: rewriteQuestionForSingleCluster(
          question,
          studentClusters,
          cluster,
          "student"
        ),
      }))
    : [];

  const companyQuickSwitches: QuickSwitchOption[] = multiCompany
    ? companyClusters.map((cluster) => ({
        id: cluster.docId,
        label: cluster.shortLabel,
        nextQuestion: rewriteQuestionForSingleCluster(
          question,
          companyClusters,
          cluster,
          "company_rule"
        ),
      }))
    : [];

  return {
    hasQuery: true,
    matchedIds,
    matchedStudents,
    matchedCompanies,
    matchedOther,
    studentEntityCount: studentClusters.length,
    companyEntityCount: companyClusters.length,
    multiStudent,
    multiCompany,
    studentQuickSwitches,
    companyQuickSwitches,
  };
}

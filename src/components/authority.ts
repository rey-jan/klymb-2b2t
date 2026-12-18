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
    label: "Official Policy",
    shortLabel: "Final Policy",
    badgeClass: "border-[#111111]/15 bg-[#111111]/[0.05] text-[#111111]",
    dotClass: "bg-[#111111]",
    tier: "policy",
  },
  correction: {
    label: "Correction",
    shortLabel: "Correction",
    badgeClass: "border-[#FF4D2D]/30 bg-[#FF4D2D]/[0.08] text-[#C83217]",
    dotClass: "bg-[#FF4D2D]",
    tier: "correction",
  },
  student_record: {
    label: "Student Record",
    shortLabel: "Official",
    badgeClass: "border-[#111111]/18 bg-[#F6F5F1] text-[#111111]",
    dotClass: "bg-[#52504B]",
    tier: "record",
  },
  draft: {
    label: "Draft",
    shortLabel: "Draft",
    badgeClass: "border-amber-600/25 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500",
    tier: "draft",
  },
  noise: {
    label: "Noise",
    shortLabel: "Noise",
    badgeClass: "border-[#E4E2DC] bg-[#F6F5F1] text-[#78746C]",
    dotClass: "bg-[#A8A49B]",
    tier: "noise",
  },
};

export function inferDocumentAuthority(
  record: DocumentRecord,
  classifiedRole?: DocRole
): AuthorityMeta {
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
  if (typeof val === "object") return JSON.stringify(val);
  if (typeof val === "boolean") return val ? "Yes" : "No";
  return String(val);
}

export function formatFieldLabel(key: string): string {
  return key.replace(/_/g, " ");
}

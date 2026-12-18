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
    badgeClass:
      "border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300",
    dotClass: "bg-emerald-400",
    tier: "policy",
  },
  correction: {
    label: "Correction",
    shortLabel: "Correction",
    badgeClass: "border-sky-500/25 bg-sky-500/[0.08] text-sky-300",
    dotClass: "bg-sky-400",
    tier: "correction",
  },
  student_record: {
    label: "Student Record",
    shortLabel: "Official",
    badgeClass: "border-indigo-400/25 bg-indigo-500/[0.08] text-indigo-300",
    dotClass: "bg-indigo-400",
    tier: "record",
  },
  draft: {
    label: "Draft",
    shortLabel: "Draft",
    badgeClass: "border-amber-500/25 bg-amber-500/[0.08] text-amber-300",
    dotClass: "bg-amber-400",
    tier: "draft",
  },
  noise: {
    label: "Noise",
    shortLabel: "Noise",
    badgeClass: "border-white/[0.08] bg-white/[0.03] text-zinc-500",
    dotClass: "bg-zinc-600",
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

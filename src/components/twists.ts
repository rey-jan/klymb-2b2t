import type { DocumentRecord, VerdictType } from "./types";

export type TwistKey =
  | "lateCorrection"
  | "conflictingUpdate"
  | "missingRecord"
  | "extraClutter";

export interface TwistState {
  lateCorrection: boolean;
  conflictingUpdate: boolean;
  missingRecord: boolean;
  extraClutter: boolean;
}

export const DEFAULT_TWIST_STATE: TwistState = {
  lateCorrection: false,
  conflictingUpdate: false,
  missingRecord: false,
  extraClutter: false,
};

export interface TwistMeta {
  key: TwistKey;
  label: string;
  hint: string;
  description: string;
}

export const TWIST_OPTIONS: TwistMeta[] = [
  {
    key: "lateCorrection",
    label: "Late correction",
    hint: "+1 newer email",
    description: "Adds a newer official update that overrides an earlier mistake",
  },
  {
    key: "conflictingUpdate",
    label: "Conflicting update",
    hint: "+1 conflicting email",
    description: "Drops in a second official message that disagrees",
  },
  {
    key: "missingRecord",
    label: "Missing record",
    hint: "−1 key email",
    description: "Removes a key proof record so it asks instead of guessing",
  },
  {
    key: "extraClutter",
    label: "Extra clutter",
    hint: "+4 unrelated notices",
    description: "Adds 4 unrelated campus notices to show them getting set aside",
  },
];

export const TWIST_DOC_IDS = {
  lateCorrection: "DOC-31",
  conflictingUpdate: "DOC-32",
  clutter: ["DOC-41", "DOC-42", "DOC-43", "DOC-44"] as const,
};

const CLUTTER_DOCS: DocumentRecord[] = [
  {
    id: "DOC-41",
    title: "Library Extended Exam Hours Notice",
    category: "Library",
    source: "Central Library",
    notice_date: "2026-12-10",
    hours: "Open until 1:00 AM during finals week",
    text: "Central Library will stay open until 1:00 AM from Dec 12 to Dec 22 for exam preparation. Bring your campus ID.",
  },
  {
    id: "DOC-42",
    title: "Hostel Table Tennis Tournament Sign-Up",
    category: "Extracurricular",
    source: "Sports Committee",
    registration_deadline: "2026-12-21",
    venue: "Indoor Recreation Hall",
    text: "Inter-hostel table tennis doubles registrations close Friday. Open to all undergraduate and postgraduate residents.",
  },
  {
    id: "DOC-43",
    title: "Main Cafeteria Menu Update",
    category: "Campus Notice",
    source: "Dining Services",
    effective_from: "2026-12-15",
    text: "Winter soup and millet bowl options are now available at Counter 2 between 12:00 PM and 2:30 PM.",
  },
  {
    id: "DOC-44",
    title: "Campus Parking Sticker Renewal",
    category: "Transport",
    source: "Security Office",
    valid_till: "2027-06-30",
    text: "Two-wheeler parking stickers for the spring semester can be renewed at Gate 1 security desk.",
  },
];

function findMissingRecordCandidate(docs: DocumentRecord[]): DocumentRecord | null {
  if (docs.length <= 2) return null;

  // Prefer removing backlog/arrear clearance record first
  const backlogDoc = docs.find((d) => {
    const t = `${d.title} ${d.category}`.toLowerCase();
    return t.includes("backlog") || t.includes("arrear");
  });
  if (backlogDoc) return backlogDoc;

  // Next prefer conduct / disciplinary check (e.g., Insufficient Info sample)
  const conductDoc = docs.find((d) => {
    const t = `${d.title} ${d.category}`.toLowerCase();
    return t.includes("disciplinary") || t.includes("conduct");
  });
  if (conductDoc) return conductDoc;

  // Otherwise pick the first transcript/student record
  const studentDoc = docs.find((d) => {
    const t = `${d.title} ${d.category}`.toLowerCase();
    return t.includes("transcript") || t.includes("academic record");
  });
  return studentDoc ?? null;
}

function buildLateCorrectionDoc(
  sampleId: VerdictType | null,
  baseDocs: DocumentRecord[]
): DocumentRecord {
  if (sampleId === "ineligible") {
    return {
      id: TWIST_DOC_IDS.lateCorrection,
      title: "Exam Cell Update — Revaluation & Offer Correction",
      category: "Correction",
      source: "Exam Cell & T&P Director",
      dated: "2026-12-17",
      status: "FINAL — Supersedes earlier backlog & offer records",
      supersedes: "Earlier Backlog Clearance Audit and Accepted Placement Offer Log",
      active_backlogs: 0,
      accepted_offer_company: null,
      text: "Official correction dated Dec 17, 2026: Priya Nair's EC402 revaluation cleared her lone active backlog (now 0 active backlogs), and the earlier Veloce Semiconductors offer was formally withdrawn before acceptance. This signed update overrides both earlier records.",
    };
  }

  if (sampleId === "insufficient_info") {
    return {
      id: TWIST_DOC_IDS.lateCorrection,
      title: "Registrar Final Update — Official CGPA Released",
      category: "Correction",
      source: "ERP Registrar (Signed)",
      dated: "2026-12-17",
      status: "FINAL — Supersedes provisional profile",
      supersedes: "Provisional Student Profile",
      cgpa: 8.45,
      active_backlogs: 0,
      text: "Official signed update dated Dec 17, 2026: Semester 7 revaluation is finalized. Rohan Verma's official CGPA is 8.45 with 0 active backlogs. This update overrides the earlier withheld provisional profile.",
    };
  }

  const transcript = baseDocs.find((d) =>
    `${d.title} ${d.category}`.toLowerCase().includes("transcript")
  );
  const name =
    typeof transcript?.name === "string" ? transcript.name : "the student";

  return {
    id: TWIST_DOC_IDS.lateCorrection,
    title: "Exam Cell Update — Corrected Backlog Result",
    category: "Correction",
    source: "Exam Cell Official Notice",
    dated: "2026-12-17",
    status: "FINAL — Overrides Dec 1 backlog audit",
    supersedes: "Backlog & Arrear Clearance Audit (2026-12-01)",
    active_backlogs: 1,
    pending_course: "CS401 — Operating Systems",
    text: `Signed correction dated Dec 17, 2026: re-verification found an earlier clerical error in ${name}'s Dec 1 backlog audit. There is 1 unresolved active backlog in CS401 — Operating Systems. This newer official update overrides the earlier clearance notice.`,
  };
}

function buildConflictingUpdateDoc(
  sampleId: VerdictType | null,
  baseDocs: DocumentRecord[]
): DocumentRecord {
  if (sampleId === "ineligible") {
    return {
      id: TWIST_DOC_IDS.conflictingUpdate,
      title: "ECE Department Office — Conflicting Transcript Note",
      category: "Academic Record",
      source: "ECE Department Office (Signed)",
      dated: "2026-12-18",
      cgpa: 6.95,
      active_backlogs: 0,
      conflict_status: "Conflicts with Exam Cell audit — neither marked superseded",
      text: "Signed department standing letter reports Priya Nair has 0 active backlogs but a CGPA of 6.95 (disagreeing with both the registrar transcript and Exam Cell audit). Both records remain active with equal authority.",
    };
  }

  const transcript = baseDocs.find((d) =>
    `${d.title} ${d.category}`.toLowerCase().includes("transcript")
  );
  const name =
    typeof transcript?.name === "string" ? transcript.name : "the student";

  return {
    id: TWIST_DOC_IDS.conflictingUpdate,
    title: "CSE Department Office — Conflicting CGPA Standing",
    category: "Academic Record",
    source: "CSE Department Office (Signed)",
    dated: "2026-12-18",
    cgpa: 7.12,
    conflict_status: "Equal-authority record — conflicts with ERP transcript",
    text: `Signed department verification letter lists ${name}'s cumulative CGPA as 7.12 (below the 7.50 cutoff), directly disagreeing with the ERP Registrar transcript. Neither record is marked as replacing the other, so the discrepancy needs manual confirmation.`,
  };
}

export interface AppliedTwistResult {
  documents: DocumentRecord[];
  removedDocs: DocumentRecord[];
  addedIds: string[];
  missingTargetTitle: string | null;
}

export function applyTwistsToDocuments(
  baseDocs: DocumentRecord[],
  twists: TwistState,
  sampleId: VerdictType | null
): AppliedTwistResult {
  let docs = [...baseDocs];
  const removedDocs: DocumentRecord[] = [];
  const addedIds: string[] = [];
  let missingTargetTitle: string | null = null;

  if (twists.missingRecord) {
    const candidate = findMissingRecordCandidate(docs);
    if (candidate) {
      removedDocs.push(candidate);
      missingTargetTitle = candidate.title;
      docs = docs.filter((d) => d.id !== candidate.id);
    }
  }

  if (twists.lateCorrection) {
    const corr = buildLateCorrectionDoc(sampleId, baseDocs);
    // Avoid duplicate ID if user somehow loaded a custom doc with that ID
    if (!docs.some((d) => d.id === corr.id)) {
      docs = [corr, ...docs];
      addedIds.push(corr.id);
    }
  }

  if (twists.conflictingUpdate) {
    const conflict = buildConflictingUpdateDoc(sampleId, baseDocs);
    if (!docs.some((d) => d.id === conflict.id)) {
      const insertAt = twists.lateCorrection ? 1 : 0;
      docs = [...docs.slice(0, insertAt), conflict, ...docs.slice(insertAt)];
      addedIds.push(conflict.id);
    }
  }

  if (twists.extraClutter) {
    const existingIds = new Set(docs.map((d) => d.id));
    for (const item of CLUTTER_DOCS) {
      if (!existingIds.has(item.id)) {
        docs.push(item);
        addedIds.push(item.id);
      }
    }
  }

  return { documents: docs, removedDocs, addedIds, missingTargetTitle };
}

export function hasActiveTwists(twists: TwistState): boolean {
  return (
    twists.lateCorrection ||
    twists.conflictingUpdate ||
    twists.missingRecord ||
    twists.extraClutter
  );
}

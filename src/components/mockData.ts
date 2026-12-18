import type { AnalysisResult, CitedProof, DocumentRecord, SampleCase, VerdictType } from "./types";

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: "eligible",
    label: "Eligible",
    description: "Student meets CGPA, branch, and zero-backlog criteria",
    question:
      "Is Aarav Sharma (22CS1042) eligible to sit for the ApexCloud Systems SDE-1 campus drive?",
    documents: [
      {
        id: "DOC-01",
        title: "Student Academic Transcript",
        category: "Academic Record",
        source: "ERP Registrar",
        student_id: "22CS1042",
        name: "Aarav Sharma",
        branch: "B.Tech Computer Science & Engineering",
        graduation_year: 2026,
        cgpa: 8.64,
        tenth_percent: 93.2,
        twelfth_percent: 91.0,
      },
      {
        id: "DOC-02",
        title: "ApexCloud Systems — SDE-1 Job Description",
        category: "Company Criteria",
        source: "T&P Portal",
        company: "ApexCloud Systems",
        role: "SDE-1",
        ctc_lpa: 18.5,
        allowed_branches: ["CSE", "IT", "ECE"],
        min_cgpa: 7.5,
        max_active_backlogs: 0,
        max_dead_backlogs: 1,
        min_10th_12th_percent: 75,
      },
      {
        id: "DOC-03",
        title: "Backlog & Arrear Clearance Audit",
        category: "Academic Standing",
        source: "Exam Cell",
        student_id: "22CS1042",
        active_backlogs: 0,
        dead_backlogs: 0,
        last_verified: "2026-12-01",
      },
      {
        id: "DOC-04",
        title: "Placement Offer & Dream Tier Policy",
        category: "Campus Policy",
        source: "Placement Cell Handbook",
        student_id: "22CS1042",
        current_offers: 0,
        dream_tier_threshold_lpa: 15.0,
        blocked_from_drives: false,
      },
      {
        id: "DOC-05",
        title: "Hostel Mess & Fee Ledger",
        category: "Finance",
        source: "Accounts Office",
        student_id: "22CS1042",
        hostel_dues_inr: 0,
        library_fine_inr: 0,
      },
      {
        id: "DOC-06",
        title: "Sports & Cultural Club Participation",
        category: "Extracurricular",
        source: "Student Affairs",
        student_id: "22CS1042",
        clubs: ["ACM Student Chapter", "Badminton Team"],
      },
      {
        id: "DOC-07",
        title: "Prior Summer Internship Evaluation",
        category: "Internship",
        source: "Industry Relations",
        student_id: "22CS1042",
        company: "FinStack Labs",
        duration_weeks: 8,
        ppo_offered: false,
      },
      {
        id: "DOC-08",
        title: "Campus Bus Pass Renewal",
        category: "Transport",
        source: "Admin Desk",
        student_id: "22CS1042",
        route: "Route-4 North",
        valid_till: "2026-05-30",
      },
      {
        id: "DOC-09",
        title: "Mandatory Pre-Placement Workshop Attendance",
        category: "Attendance",
        source: "T&P Cell",
        student_id: "22CS1042",
        workshops_attended: 5,
        workshops_required: 4,
      },
    ],
  },
  {
    id: "ineligible",
    label: "Ineligible",
    description: "Fails active backlog limit and already holds a Dream offer",
    question:
      "Can Priya Nair (22EC0819) apply for the QuantEdge Capital Analyst drive?",
    documents: [
      {
        id: "DOC-11",
        title: "Student Academic Transcript",
        category: "Academic Record",
        source: "ERP Registrar",
        student_id: "22EC0819",
        name: "Priya Nair",
        branch: "B.Tech Electronics & Communication",
        graduation_year: 2026,
        cgpa: 7.92,
      },
      {
        id: "DOC-12",
        title: "QuantEdge Capital — Analyst Criteria",
        category: "Company Criteria",
        source: "T&P Portal",
        company: "QuantEdge Capital",
        role: "Quantitative Analyst",
        ctc_lpa: 14.0,
        allowed_branches: ["CSE", "ECE", "Mathematics & Computing"],
        min_cgpa: 7.5,
        max_active_backlogs: 0,
        allow_existing_dream_offer: false,
      },
      {
        id: "DOC-13",
        title: "Backlog & Arrear Clearance Audit",
        category: "Academic Standing",
        source: "Exam Cell",
        student_id: "22EC0819",
        active_backlogs: 1,
        pending_course: "EC402 — Digital Signal Processing",
        dead_backlogs: 0,
      },
      {
        id: "DOC-14",
        title: "Accepted Placement Offer Log",
        category: "Campus Policy",
        source: "T&P Portal",
        student_id: "22EC0819",
        accepted_offer_company: "Veloce Semiconductors",
        accepted_ctc_lpa: 16.2,
        tier: "Dream",
        policy_note: "Students with an accepted Dream offer cannot sit for <= 16.2 LPA drives.",
      },
      {
        id: "DOC-15",
        title: "Library Borrowing History",
        category: "Library",
        source: "Central Library",
        student_id: "22EC0819",
        books_checked_out: 2,
        overdue: false,
      },
      {
        id: "DOC-16",
        title: "Lab Safety Clearance Certificate",
        category: "Compliance",
        source: "ECE Dept",
        student_id: "22EC0819",
        status: "Cleared",
      },
      {
        id: "DOC-17",
        title: "Hackathon Merit Certificate",
        category: "Extracurricular",
        source: "Innovation Cell",
        student_id: "22EC0819",
        event: "Smart India Hackathon 2025",
        rank: "Finalist",
      },
      {
        id: "DOC-18",
        title: "Medical Fitness Form",
        category: "Health",
        source: "Campus Clinic",
        student_id: "22EC0819",
        verified: true,
      },
    ],
  },
  {
    id: "insufficient_info",
    label: "Insufficient Info",
    description: "Missing updated CGPA and branch equivalence confirmation",
    question:
      "Does Rohan Verma (22AI0315) qualify for the NovaRobotics Embedded AI Engineer role?",
    documents: [
      {
        id: "DOC-21",
        title: "NovaRobotics — Embedded AI Engineer JD",
        category: "Company Criteria",
        source: "T&P Portal",
        company: "NovaRobotics",
        role: "Embedded AI Engineer",
        ctc_lpa: 21.0,
        allowed_branches: ["CSE", "ECE", "AI & Data Science"],
        min_cgpa: 8.0,
        max_active_backlogs: 0,
        requires_no_disciplinary_action: true,
      },
      {
        id: "DOC-22",
        title: "Provisional Student Profile",
        category: "Academic Record",
        source: "ERP Registrar",
        student_id: "22AI0315",
        name: "Rohan Verma",
        branch: "B.Tech AI & Data Science",
        cgpa: null,
        cgpa_status: "Semester 7 revaluation pending — official CGPA withheld",
      },
      {
        id: "DOC-23",
        title: "Student Disciplinary & Conduct Check",
        category: "Compliance",
        source: "Proctor Office",
        student_id: "22AI0315",
        disciplinary_cases: 0,
        status: "Clean",
      },
      {
        id: "DOC-24",
        title: "Hostel Room Allotment",
        category: "Housing",
        source: "Hostel Office",
        student_id: "22AI0315",
        block: "Aryabhatta-B",
        room: "314",
      },
      {
        id: "DOC-25",
        title: "Cafeteria Meal Plan",
        category: "Finance",
        source: "Accounts Office",
        student_id: "22AI0315",
        plan: "Standard Veg",
      },
      {
        id: "DOC-26",
        title: "Alumni Mentorship Pairing",
        category: "Career Services",
        source: "Alumni Cell",
        student_id: "22AI0315",
        mentor_assigned: true,
      },
      {
        id: "DOC-27",
        title: "GitHub Campus Program Access",
        category: "IT Services",
        source: "Computer Center",
        student_id: "22AI0315",
        copilot_active: true,
      },
      {
        id: "DOC-28",
        title: "Annual Tech Fest Volunteer Badge",
        category: "Extracurricular",
        source: "Student Council",
        student_id: "22AI0315",
        role: "Logistics Lead",
      },
    ],
  },
];

const SAMPLE_INSIGHTS: Record<
  VerdictType,
  {
    headline: string;
    summary: string;
    missingInfo?: string[];
    citedIds: string[];
    reasons: Record<string, { reason: string; matchedFields: string[]; score: number }>;
  }
> = {
  eligible: {
    headline: "Eligible for ApexCloud Systems (SDE-1)",
    summary:
      "Aarav Sharma satisfies all academic, branch, backlog, and placement-tier rules. His 8.64 CGPA exceeds the 7.5 minimum, he has 0 active/dead backlogs, CSE is an allowed branch, and he holds no prior offers.",
    citedIds: ["DOC-01", "DOC-02", "DOC-03", "DOC-04"],
    reasons: {
      "DOC-01": {
        reason: "Confirms CSE branch, 8.64 CGPA (>= 7.5), and 10th/12th scores above 75%.",
        matchedFields: ["branch", "cgpa", "tenth_percent", "twelfth_percent"],
        score: 0.98,
      },
      "DOC-02": {
        reason: "Defines ApexCloud SDE-1 eligibility thresholds (CGPA >= 7.5, 0 active backlogs).",
        matchedFields: ["allowed_branches", "min_cgpa", "max_active_backlogs"],
        score: 0.97,
      },
      "DOC-03": {
        reason: "Verifies 0 active backlogs and 0 dead backlogs as of 2026-12-01.",
        matchedFields: ["active_backlogs", "dead_backlogs"],
        score: 0.95,
      },
      "DOC-04": {
        reason: "Confirms 0 current offers and no placement drive blocks.",
        matchedFields: ["current_offers", "blocked_from_drives"],
        score: 0.89,
      },
    },
  },
  ineligible: {
    headline: "Ineligible for QuantEdge Capital (Analyst)",
    summary:
      "Priya Nair is disqualified on two hard constraints: she currently has 1 active backlog (EC402) where 0 are permitted, and she already holds an accepted 16.2 LPA Dream-tier offer.",
    citedIds: ["DOC-12", "DOC-13", "DOC-14", "DOC-11"],
    reasons: {
      "DOC-12": {
        reason: "Requires 0 active backlogs and disallows applicants with an existing Dream offer.",
        matchedFields: ["max_active_backlogs", "allow_existing_dream_offer", "ctc_lpa"],
        score: 0.98,
      },
      "DOC-13": {
        reason: "Shows 1 active backlog in EC402 — violates max_active_backlogs: 0.",
        matchedFields: ["active_backlogs", "pending_course"],
        score: 0.97,
      },
      "DOC-14": {
        reason: "Student already accepted a 16.2 LPA Dream offer at Veloce Semiconductors.",
        matchedFields: ["accepted_offer_company", "accepted_ctc_lpa", "tier"],
        score: 0.96,
      },
      "DOC-11": {
        reason: "Confirms student identity, ECE branch, and 7.92 CGPA (meets CGPA bar, but fails other rules).",
        matchedFields: ["branch", "cgpa"],
        score: 0.84,
      },
    },
  },
  insufficient_info: {
    headline: "Insufficient Information to Verify Eligibility",
    summary:
      "NovaRobotics requires a minimum 8.0 CGPA and 0 active backlogs. Rohan Verma's official CGPA is currently withheld due to Semester 7 revaluation, and no backlog audit record was provided.",
    missingInfo: [
      "Official updated CGPA (currently null / pending Semester 7 revaluation)",
      "Backlog & arrear clearance record (active_backlogs / dead_backlogs)",
    ],
    citedIds: ["DOC-21", "DOC-22", "DOC-23"],
    reasons: {
      "DOC-21": {
        reason: "Sets NovaRobotics criteria: 8.0 min CGPA, 0 active backlogs, clean conduct.",
        matchedFields: ["min_cgpa", "max_active_backlogs", "requires_no_disciplinary_action"],
        score: 0.97,
      },
      "DOC-22": {
        reason: "Official CGPA is null because Semester 7 revaluation is still pending.",
        matchedFields: ["branch", "cgpa", "cgpa_status"],
        score: 0.96,
      },
      "DOC-23": {
        reason: "Confirms clean disciplinary record, satisfying the conduct requirement.",
        matchedFields: ["disciplinary_cases", "status"],
        score: 0.85,
      },
    },
  },
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

export function runMockAnalysis(
  question: string,
  documents: DocumentRecord[],
  analyzedAt = "Sample"
): AnalysisResult {
  const normalizedQ = question.trim().toLowerCase();

  // Check if the input matches one of our 3 sample scenarios
  for (const sample of SAMPLE_CASES) {
    if (normalizedQ === sample.question.trim().toLowerCase()) {
      const insight = SAMPLE_INSIGHTS[sample.id];
      const byId = new Map(documents.map((d) => [d.id, d]));
      const citedProofs: CitedProof[] = [];
      const citedSet = new Set<string>();

      for (const id of insight.citedIds) {
        const rec = byId.get(id);
        if (rec) {
          citedSet.add(id);
          const meta = insight.reasons[id];
          citedProofs.push({
            record: rec,
            reason: meta?.reason ?? "Cited as primary eligibility evidence.",
            matchedFields: meta?.matchedFields ?? [],
            relevanceScore: meta?.score ?? 0.9,
          });
        }
      }

      if (citedProofs.length > 0) {
        return {
          verdict: sample.id,
          headline: insight.headline,
          summary: insight.summary,
          missingInfo: insight.missingInfo,
          evidenceIds: citedProofs.slice(0, 5).map((p) => p.record.id),
          citedProofs: citedProofs.slice(0, 5),
          filteredRecords: documents.filter((d) => !citedSet.has(d.id)),
          totalRecords: documents.length,
          analyzedAt,
          sourceMode: analyzedAt === "Sample" ? "sample" : "mock",
        };
      }
    }
  }

  // Fallback generic mock analyzer for custom user-pasted JSON & questions
  const queryTokens = tokenize(question);
  const eligibilityKeywords = [
    "cgpa",
    "gpa",
    "backlog",
    "arrear",
    "branch",
    "criteria",
    "eligible",
    "offer",
    "company",
    "salary",
    "ctc",
    "disciplinary",
    "transcript",
    "policy",
  ];

  const scored = documents.map((doc) => {
    const raw = JSON.stringify(doc).toLowerCase();
    let score = 0;
    const matchedFields: string[] = [];

    for (const token of queryTokens) {
      if (raw.includes(token)) score += 2;
    }
    for (const kw of eligibilityKeywords) {
      if (raw.includes(kw)) score += 1.5;
    }

    for (const [k, v] of Object.entries(doc)) {
      if (["id", "title", "category", "source"].includes(k)) continue;
      const keyLower = k.toLowerCase();
      const valLower = String(v).toLowerCase();
      if (
        queryTokens.some((t) => keyLower.includes(t) || valLower.includes(t)) ||
        eligibilityKeywords.some((kw) => keyLower.includes(kw))
      ) {
        matchedFields.push(k);
      }
    }

    return {
      doc,
      score,
      matchedFields: matchedFields.slice(0, 4),
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const citedCount = Math.min(Math.max(1, Math.min(4, documents.length)), 5);
  const citedSlice = scored.slice(0, citedCount);
  const citedIds = new Set(citedSlice.map((s) => s.doc.id));

  const combinedText = citedSlice.map((s) => JSON.stringify(s.doc).toLowerCase()).join(" ");
  let verdict: VerdictType = "eligible";
  let headline = "Mock Verdict: Likely Eligible";
  let summary =
    "Based on keyword matching over your custom JSON documents, the cited records appear to satisfy standard placement criteria. Connect the backend AI engine for exact rule evaluation.";
  let missingInfo: string[] | undefined;

  if (
    combinedText.includes("null") ||
    combinedText.includes("pending") ||
    combinedText.includes("withheld") ||
    documents.length < 2
  ) {
    verdict = "insufficient_info";
    headline = "Mock Verdict: Insufficient Information";
    summary =
      "One or more cited records contain pending/null values or lack complete criteria to make a definitive eligibility decision.";
    missingInfo = ["Complete academic/criteria fields without null or pending values"];
  } else if (
    /"active_backlogs"\s*:\s*[1-9]/.test(combinedText) ||
    combinedText.includes("ineligible") ||
    combinedText.includes("blocked")
  ) {
    verdict = "ineligible";
    headline = "Mock Verdict: Ineligible";
    summary =
      "The cited records indicate a disqualifying constraint (such as active backlogs or a placement policy block).";
  }

  const citedProofs: CitedProof[] = citedSlice.map((item, idx) => ({
    record: item.doc,
    reason:
      item.matchedFields.length > 0
        ? `Matched relevant fields (${item.matchedFields.join(", ")}) for the query.`
        : `Selected as top-${idx + 1} relevant context record for this query.`,
    matchedFields: item.matchedFields,
    relevanceScore: Math.max(0.65, Math.min(0.98, 0.94 - idx * 0.06)),
  }));

  return {
    verdict,
    headline,
    summary,
    missingInfo,
    evidenceIds: citedProofs.map((p) => p.record.id),
    citedProofs,
    filteredRecords: documents.filter((d) => !citedIds.has(d.id)),
    totalRecords: documents.length,
    analyzedAt,
    sourceMode: analyzedAt === "Sample" ? "sample" : "mock",
  };
}

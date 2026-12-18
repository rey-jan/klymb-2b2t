export type VerdictType = "eligible" | "ineligible" | "insufficient_info";

export interface DocumentRecord {
  id: string;
  title: string;
  category: string;
  source?: string;
  [key: string]: unknown;
}

export interface CitedProof {
  record: DocumentRecord;
  reason: string;
  matchedFields: string[];
  relevanceScore: number;
}

export interface AnalysisResult {
  verdict: VerdictType;
  headline: string;
  summary: string;
  missingInfo?: string[];
  citedProofs: CitedProof[];
  filteredRecords: DocumentRecord[];
  totalRecords: number;
  analyzedAt: string;
}

export interface SampleCase {
  id: VerdictType;
  label: string;
  description: string;
  question: string;
  documents: DocumentRecord[];
}

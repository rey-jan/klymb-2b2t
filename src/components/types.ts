export type VerdictType = "eligible" | "ineligible" | "insufficient_info";

export type DocRole =
  | "official_policy"
  | "correction"
  | "student_record"
  | "draft"
  | "noise";

export interface DocClassification {
  id: string;
  role: DocRole;
  reason: string;
}

export interface BackendAnalyzeResponse {
  decision: VerdictType;
  evidence: string[];
  explanation: string;
  superseded_ids: string[];
  doc_classifications: DocClassification[];
  model_used?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  category: string;
  source?: string;
  text?: string;
  [key: string]: unknown;
}

export interface CitedProof {
  record: DocumentRecord;
  reason: string;
  matchedFields: string[];
  relevanceScore?: number;
  role?: DocRole;
}

export interface AnalysisResult {
  verdict: VerdictType;
  headline: string;
  summary: string;
  evidenceIds: string[];
  supersededIds?: string[];
  docClassifications?: DocClassification[];
  missingInfo?: string[];
  citedProofs: CitedProof[];
  filteredRecords: DocumentRecord[];
  totalRecords: number;
  analyzedAt: string;
  sourceMode: "api" | "mock" | "sample";
  isMockFallback?: boolean;
  fallbackReason?: string;
  modelUsed?: string;
}

export interface SampleCase {
  id: VerdictType;
  label: string;
  description: string;
  question: string;
  documents: DocumentRecord[];
}

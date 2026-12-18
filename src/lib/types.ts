export type DocRole =
  | "official_policy"
  | "correction"
  | "student_record"
  | "draft"
  | "noise";

export type Decision = "eligible" | "ineligible" | "insufficient_info";

export type ContextWarDocument = {
  id: string;
  text: string;
  [key: string]: unknown;
};

export type ContextWarInput = {
  case_id: string;
  question: string;
  documents: ContextWarDocument[];
};

export type DocClassification = {
  id: string;
  role: DocRole;
  reason: string;
};

export type ContextWarResult = {
  decision: Decision;
  evidence: string[];
};

export type AnalysisResult = {
  decision: Decision;
  evidence: string[];
  explanation: string;
  superseded_ids: string[];
  doc_classifications: DocClassification[];
  model_used?: string;
};

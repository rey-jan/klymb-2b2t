"use client";

import React, { useMemo, useState } from "react";
import { HeroSection } from "./HeroSection";
import { HowItWorksFooter } from "./HowItWorksFooter";
import { InputPanel } from "./InputPanel";
import { Navbar } from "./Navbar";
import { ResultsPanel } from "./ResultsPanel";
import { SAMPLE_CASES, runMockAnalysis } from "./mockData";
import type {
  AnalysisResult,
  BackendAnalyzeResponse,
  CitedProof,
  DocRole,
  DocumentRecord,
  SampleCase,
  VerdictType,
} from "./types";

const VERDICT_HEADLINES: Record<VerdictType, string> = {
  eligible: "Eligible for Placement Drive",
  ineligible: "Ineligible for Placement Drive",
  insufficient_info: "Insufficient Information to Verify Eligibility",
};

function parseDocumentsJson(raw: string): {
  documents: DocumentRecord[];
  error: string | null;
} {
  if (!raw.trim()) {
    return { documents: [], error: null };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        documents: [],
        error: "JSON must be an array of document objects ([ ... ]).",
      };
    }

    const documents: DocumentRecord[] = parsed.map((item, idx) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        throw new Error(`Item at index ${idx} is not a JSON object.`);
      }
      const obj = item as Record<string, unknown>;
      return {
        ...obj,
        id:
          typeof obj.id === "string" && obj.id.trim()
            ? obj.id
            : `DOC-${String(idx + 1).padStart(2, "0")}`,
        title:
          typeof obj.title === "string" && obj.title.trim()
            ? obj.title
            : `Document #${idx + 1}`,
        category:
          typeof obj.category === "string" && obj.category.trim()
            ? obj.category
            : "Record",
      };
    });

    return { documents, error: null };
  } catch (err) {
    return {
      documents: [],
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
    };
  }
}

function buildDocumentText(doc: DocumentRecord): string {
  if (typeof doc.text === "string" && doc.text.trim().length > 0) {
    return doc.text.trim();
  }

  const headerParts = [
    doc.title,
    doc.category ? `(${doc.category})` : "",
    doc.source ? `[Source: ${doc.source}]` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const extraPairs = Object.entries(doc)
    .filter(([k]) => !["id", "title", "category", "source", "text"].includes(k))
    .map(
      ([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : JSON.stringify(v)}`
    );

  return extraPairs.length > 0
    ? `${headerParts}. ${extraPairs.join("; ")}`
    : headerParts || `Document ${doc.id}`;
}

function mapApiResponseToResult(
  data: BackendAnalyzeResponse,
  documents: DocumentRecord[],
  analyzedAt: string
): AnalysisResult {
  const byId = new Map(documents.map((d) => [d.id, d]));
  const classificationMap = new Map(
    (data.doc_classifications ?? []).map((c) => [c.id, c])
  );

  const evidenceIds = Array.isArray(data.evidence)
    ? data.evidence.slice(0, 5)
    : [];
  const citedSet = new Set(evidenceIds);

  const citedProofs: CitedProof[] = [];
  for (const id of evidenceIds) {
    const rec = byId.get(id);
    if (!rec) continue;
    const cls = classificationMap.get(id);
    citedProofs.push({
      record: rec,
      reason: cls?.reason ?? "Cited as primary eligibility evidence by solver.",
      matchedFields: [],
      role: cls?.role,
    });
  }

  return {
    verdict: data.decision,
    headline: VERDICT_HEADLINES[data.decision],
    summary: data.explanation || "Analysis completed.",
    evidenceIds,
    supersededIds: data.superseded_ids ?? [],
    docClassifications: data.doc_classifications ?? [],
    citedProofs,
    filteredRecords: documents.filter((d) => !citedSet.has(d.id)),
    totalRecords: documents.length,
    analyzedAt,
    sourceMode: "api",
    isMockFallback: false,
    modelUsed: data.model_used,
  };
}

export function ContextWarWorkspace() {
  const initialSample = SAMPLE_CASES[0];

  const [question, setQuestion] = useState<string>(initialSample.question);
  const [jsonText, setJsonText] = useState<string>(() =>
    JSON.stringify(initialSample.documents, null, 2)
  );
  const [activeSampleId, setActiveSampleId] = useState<VerdictType | null>(
    initialSample.id
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(() =>
    runMockAnalysis(initialSample.question, initialSample.documents)
  );

  const { documents, error: jsonError } = useMemo(
    () => parseDocumentsJson(jsonText),
    [jsonText]
  );

  const classificationById = useMemo(() => {
    const map = new Map<string, DocRole>();
    if (result?.docClassifications) {
      for (const item of result.docClassifications) {
        map.set(item.id, item.role);
      }
    }
    return map;
  }, [result]);

  const citedIds = useMemo(
    () => new Set(result?.evidenceIds ?? []),
    [result]
  );

  const supersededIds = useMemo(
    () => new Set(result?.supersededIds ?? []),
    [result]
  );

  const analyzeViaApi = async (
    caseId: string,
    q: string,
    docs: DocumentRecord[]
  ) => {
    setIsAnalyzing(true);
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    try {
      const payload = {
        case_id: caseId,
        question: q.trim(),
        documents: docs.map((doc) => ({
          ...doc,
          id: doc.id,
          text: buildDocumentText(doc),
        })),
      };

      const res = await fetch("/api/context-war/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errBody?.error || `HTTP ${res.status}`);
      }

      const data = (await res.json()) as BackendAnalyzeResponse;
      setResult(mapApiResponseToResult(data, docs, timestamp));
    } catch (err) {
      const fallback = runMockAnalysis(q, docs, timestamp);
      setResult({
        ...fallback,
        sourceMode: "mock",
        isMockFallback: true,
        fallbackReason:
          err instanceof Error ? err.message : "Failed to reach backend",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSample = (sample: SampleCase) => {
    const formatted = JSON.stringify(sample.documents, null, 2);
    setQuestion(sample.question);
    setJsonText(formatted);
    setActiveSampleId(sample.id);
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setResult(runMockAnalysis(sample.question, sample.documents, timestamp));
  };

  const handleQuestionChange = (val: string) => {
    setQuestion(val);
    setActiveSampleId(null);
  };

  const handleJsonTextChange = (val: string) => {
    setJsonText(val);
    setActiveSampleId(null);
  };

  const handleFormatJson = () => {
    if (jsonError || !jsonText.trim()) return;
    try {
      const parsed = JSON.parse(jsonText);
      setJsonText(JSON.stringify(parsed, null, 2));
    } catch {
      // ignore
    }
  };

  const handleAnalyze = () => {
    if (jsonError || documents.length === 0 || !question.trim()) return;
    const caseId = activeSampleId ? `sample-${activeSampleId}` : "custom-case";
    void analyzeViaApi(caseId, question, documents);
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 selection:bg-zinc-700/60 selection:text-zinc-50">
      <Navbar
        sourceMode={result?.sourceMode}
        isMockFallback={result?.isMockFallback}
        isAnalyzing={isAnalyzing}
      />

      <main>
        <HeroSection />

        {/* Live Interactive Workbench */}
        <section
          id="workbench"
          className="scroll-mt-20 mx-auto max-w-[1440px] px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="mb-8 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-zinc-500">
                Interactive Evaluator
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
                Live Workbench
              </h2>
            </div>
            <p className="max-w-md text-sm text-zinc-400">
              Inspect structured context cards, test edge cases, and compare
              cited proof against filtered noise in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-7">
            {/* Left: Sample Pills, Question & Visual Context Pool */}
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              <InputPanel
                question={question}
                onQuestionChange={handleQuestionChange}
                jsonText={jsonText}
                onJsonTextChange={handleJsonTextChange}
                jsonError={jsonError}
                documents={documents}
                classificationById={classificationById}
                citedIds={citedIds}
                supersededIds={supersededIds}
                samples={SAMPLE_CASES}
                activeSampleId={activeSampleId}
                onSelectSample={handleSelectSample}
                onFormatJson={handleFormatJson}
                onAnalyze={handleAnalyze}
                isAnalyzing={isAnalyzing}
              />
            </div>

            {/* Right: Animated Verdict, Cited Proof & Filtered Noise */}
            <div className="lg:col-span-7">
              <ResultsPanel result={result} isAnalyzing={isAnalyzing} />
            </div>
          </div>
        </section>

        <HowItWorksFooter />
      </main>
    </div>
  );
}

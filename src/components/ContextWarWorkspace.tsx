"use client";

import React, { useMemo, useState } from "react";
import { Cpu, Shield } from "lucide-react";
import { InputPanel } from "./InputPanel";
import { ResultsPanel } from "./ResultsPanel";
import { SAMPLE_CASES, runMockAnalysis } from "./mockData";
import type {
  AnalysisResult,
  DocumentRecord,
  SampleCase,
  VerdictType,
} from "./types";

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

  const triggerAnalysis = (q: string, docs: DocumentRecord[]) => {
    setIsAnalyzing(true);
    setTimeout(() => {
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const next = runMockAnalysis(q, docs, timestamp);
      setResult(next);
      setIsAnalyzing(false);
    }, 320);
  };

  const handleSelectSample = (sample: SampleCase) => {
    const formatted = JSON.stringify(sample.documents, null, 2);
    setQuestion(sample.question);
    setJsonText(formatted);
    setActiveSampleId(sample.id);
    triggerAnalysis(sample.question, sample.documents);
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
    triggerAnalysis(question, documents);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-zinc-700/60 selection:text-zinc-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-100 sm:text-lg">
                  Context War
                </h1>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-400 uppercase">
                  Mock UI
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                AI Campus Placement Eligibility Checker &amp; Context Filter
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-lg border border-zinc-800/90 bg-zinc-900/60 px-3 py-1.5 text-xs text-zinc-400 sm:flex">
            <Cpu className="h-3.5 w-3.5 text-zinc-400" />
            <span>1–5 Proof Citations &middot; Noise Dimmed</span>
          </div>
        </div>
      </header>

      {/* Main Two-Column Split */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Side: Question + JSON Docs + 3 Sample Buttons + Analyze */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <InputPanel
              question={question}
              onQuestionChange={handleQuestionChange}
              jsonText={jsonText}
              onJsonTextChange={handleJsonTextChange}
              jsonError={jsonError}
              recordCount={documents.length}
              samples={SAMPLE_CASES}
              activeSampleId={activeSampleId}
              onSelectSample={handleSelectSample}
              onFormatJson={handleFormatJson}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
            />
          </div>

          {/* Right Side: Verdict Badge + 1-5 Cited Proofs + Dimmed Filtered Records */}
          <div className="lg:col-span-7">
            <ResultsPanel result={result} isAnalyzing={isAnalyzing} />
          </div>
        </div>
      </main>
    </div>
  );
}

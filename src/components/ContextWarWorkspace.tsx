"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CustomCursor } from "./CustomCursor";
import { HeroSection } from "./HeroSection";
import { HowItWorksFooter } from "./HowItWorksFooter";
import { InputPanel } from "./InputPanel";
import { PullCordToggle } from "./PullCordToggle";
import { ResultsPanel, type ResultsViewMode } from "./ResultsPanel";
import { ScrollProgressBar } from "./ScrollProgressBar";
import { ScrollReveal } from "./ScrollReveal";
import { SmoothScroll } from "./SmoothScroll";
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
  const [hoverState, setHoverState] = useState<{
    docId: string;
    source: "pool" | "results";
  } | null>(null);
  const [viewMode, setViewMode] = useState<ResultsViewMode>("visual");

  const hoverStateRef = useRef<{
    docId: string;
    source: "pool" | "results";
  } | null>(null);
  const cursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -1,
    y: -1,
    active: false,
  });

  const applyHoverState = useCallback(
    (next: { docId: string; source: "pool" | "results" } | null) => {
      const prev = hoverStateRef.current;
      if (prev?.docId === next?.docId && prev?.source === next?.source) {
        return;
      }
      hoverStateRef.current = next;
      setHoverState(next);
    },
    []
  );

  const hoveredDocId = hoverState?.docId ?? null;
  const autoScrollDocId =
    hoverState?.source === "results" ? hoverState.docId : null;

  const handleHoverFromPool = useCallback(
    (docId: string | null) => {
      applyHoverState(docId ? { docId, source: "pool" } : null);
    },
    [applyHoverState]
  );

  const handleHoverFromResults = useCallback(
    (docId: string | null) => {
      applyHoverState(docId ? { docId, source: "results" } : null);
    },
    [applyHoverState]
  );

  // Sync hover-linked highlight to the card actually under the stationary cursor while scrolling
  useEffect(() => {
    let rafId = 0;

    const syncHoverAtCursor = () => {
      rafId = 0;
      const cursor = cursorRef.current;
      if (!cursor.active) return;

      const hit = document.elementFromPoint(cursor.x, cursor.y);
      if (!(hit instanceof Element)) {
        applyHoverState(null);
        return;
      }

      const card = hit.closest<HTMLElement>("[data-doc-id]");
      const zoneEl = card?.closest<HTMLElement>("[data-hover-zone]");
      const docId = card?.dataset.docId;
      const zone = zoneEl?.dataset.hoverZone;

      if (docId && (zone === "pool" || zone === "results")) {
        applyHoverState({ docId, source: zone });
      } else {
        applyHoverState(null);
      }
    };

    const scheduleSync = () => {
      if (!cursorRef.current.active || rafId) return;
      rafId = window.requestAnimationFrame(syncHoverAtCursor);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cursorRef.current.x = e.clientX;
      cursorRef.current.y = e.clientY;
      cursorRef.current.active = true;
    };

    const onMouseLeave = () => {
      cursorRef.current.active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      applyHoverState(null);
    };

    const onDocumentScrollCapture = (e: Event) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        target.dataset.hoverZone === "pool"
      ) {
        scheduleSync();
      }
    };

    window.addEventListener("pointermove", onPointerMove, {
      passive: true,
      capture: true,
    });
    document.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("scroll", scheduleSync, { passive: true });
    document.addEventListener("scroll", onDocumentScrollCapture, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener("pointermove", onPointerMove, {
        capture: true,
      });
      document.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("scroll", scheduleSync);
      document.removeEventListener("scroll", onDocumentScrollCapture, {
        capture: true,
      });
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [applyHoverState]);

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

  const handleSelectSample = useCallback((sample: SampleCase) => {
    const formatted = JSON.stringify(sample.documents, null, 2);
    setQuestion(sample.question);
    setJsonText(formatted);
    setActiveSampleId(sample.id);
    applyHoverState(null);
    const timestamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setResult(runMockAnalysis(sample.question, sample.documents, timestamp));
  }, [applyHoverState]);

  const handleQuestionChange = (val: string) => {
    setQuestion(val);
    setActiveSampleId(null);
  };

  const handleJsonTextChange = (val: string) => {
    setJsonText(val);
    setActiveSampleId(null);
  };

  const handleAnalyze = useCallback(() => {
    if (isAnalyzing || jsonError || documents.length === 0 || !question.trim()) {
      return;
    }
    applyHoverState(null);
    const caseId = activeSampleId ? `sample-${activeSampleId}` : "custom-case";
    void analyzeViaApi(caseId, question, documents);
  }, [activeSampleId, applyHoverState, documents, isAnalyzing, jsonError, question]);

  // Lightweight keyboard shortcuts (ignored while typing in inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable);
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleAnalyze();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "1" || e.key === "2" || e.key === "3") {
        const sample = SAMPLE_CASES[Number(e.key) - 1];
        if (sample) {
          e.preventDefault();
          handleSelectSample(sample);
        }
        return;
      }

      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        applyHoverState(null);
        setViewMode((prev) => (prev === "visual" ? "json" : "visual"));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyHoverState, handleAnalyze, handleSelectSample]);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-[#FF4D2D]/25 selection:text-[var(--foreground)]">
      <SmoothScroll />
      <ScrollProgressBar />
      <PullCordToggle />
      <CustomCursor />

      <main>
        <HeroSection />

        {/* Interactive Workbench */}
        <section
          id="workbench"
          className="scroll-mt-8 mx-auto max-w-[1440px] px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
        >
          <div className="mb-10 grid grid-cols-1 items-end gap-5 border-b border-[var(--border-hairline)] pb-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <ScrollReveal variant="unmask">
                <h2 className="text-4xl font-semibold tracking-[-0.035em] text-[var(--foreground)] sm:text-5xl">
                  Live Workbench
                </h2>
              </ScrollReveal>
            </div>
            <ScrollReveal delay={140} className="md:col-span-5 md:text-right">
              <p className="text-[15px] leading-relaxed text-[var(--ink-secondary)] md:ml-auto md:max-w-sm">
                Inspect structured document cards, switch sample presets, and
                verify strict grader output against the live solver.
              </p>
            </ScrollReveal>
          </div>

          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5 lg:sticky lg:top-8">
              <ScrollReveal delay={60}>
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
                  onAnalyze={handleAnalyze}
                  isAnalyzing={isAnalyzing}
                  hoveredDocId={hoveredDocId}
                  autoScrollDocId={autoScrollDocId}
                  onHoverDoc={handleHoverFromPool}
                />
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7">
              <ScrollReveal delay={140}>
                <ResultsPanel
                  result={result}
                  isAnalyzing={isAnalyzing}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  hoveredDocId={hoveredDocId}
                  onHoverDoc={handleHoverFromResults}
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        <HowItWorksFooter />
      </main>
    </div>
  );
}

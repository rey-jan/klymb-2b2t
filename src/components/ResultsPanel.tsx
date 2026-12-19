"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MagneticButton } from "./MagneticButton";
import { RecordCard } from "./RecordCard";
import { VerdictBanner } from "./VerdictBanner";
import type { AnalysisResult } from "./types";

export type ResultsViewMode = "visual" | "json";

interface ResultsPanelProps {
  result: AnalysisResult | null;
  isAnalyzing: boolean;
  viewMode: ResultsViewMode;
  onViewModeChange: (mode: ResultsViewMode) => void;
  hoveredDocId: string | null;
  onHoverDoc: (id: string | null) => void;
}

const ANALYSIS_STEPS = [
  "Scanning context pool…",
  "Resolving draft vs. final policy…",
  "Selecting minimal 1–5 citations…",
] as const;

function AnalysisProgressCard() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % ANALYSIS_STEPS.length);
    }, 1450);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-6 shadow-[var(--card-shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--foreground)]">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF4D2D]/12 text-[#FF4D2D]">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
          </span>
          <span key={stepIndex} className="cw-step-fade">
            {ANALYSIS_STEPS[stepIndex]}
          </span>
        </div>
        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[var(--ink-muted)]">
          Step {stepIndex + 1} / {ANALYSIS_STEPS.length}
        </span>
      </div>

      {/* Subtle moving bar */}
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
        <div className="cw-scan-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-[#FF4D2D]" />
      </div>

      {/* Stepper pills */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ANALYSIS_STEPS.map((label, idx) => {
          const isActive = idx === stepIndex;
          const isDone = idx < stepIndex;
          return (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium transition-all duration-300 ${
                isActive
                  ? "border-[#FF4D2D]/40 bg-[var(--accent-soft)] text-[var(--foreground)]"
                  : isDone
                  ? "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]"
                  : "border-[var(--border-soft)] bg-[var(--surface-subtle)]/60 text-[var(--ink-subtle)]"
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    isActive
                      ? "cw-animate-pulse-dot bg-[#FF4D2D]"
                      : "bg-[var(--border-dashed)]"
                  }`}
                />
              )}
              <span className="truncate">{label}</span>
            </div>
          );
        })}
      </div>

      <div className="cw-skeleton-light h-32 rounded-2xl border border-[var(--border-hairline)]" />
      <div className="cw-skeleton-light h-3.5 w-40 rounded-full" />
      <div className="cw-skeleton-light h-28 rounded-2xl border border-[var(--border-hairline)]" />
      <div className="cw-skeleton-light h-28 rounded-2xl border border-[var(--border-hairline)]" />
    </section>
  );
}

function GraderJsonCode({
  decision,
  evidence,
}: {
  decision: string;
  evidence: string[];
}) {
  return (
    <code className="block font-mono text-[13px] leading-7">
      <span className="text-[var(--json-punct)]">{"{"}</span>
      {"\n"}
      {"  "}
      <span className="text-[var(--json-key)]">&quot;decision&quot;</span>
      <span className="text-[var(--json-punct)]">: </span>
      <span className="font-medium text-[var(--json-string)]">
        &quot;{decision}&quot;
      </span>
      <span className="text-[var(--json-punct)]">,</span>
      {"\n"}
      {"  "}
      <span className="text-[var(--json-key)]">&quot;evidence&quot;</span>
      <span className="text-[var(--json-punct)]">: </span>
      {evidence.length === 0 ? (
        <span className="text-[var(--ink-secondary)]">[]</span>
      ) : (
        <>
          <span className="text-[var(--json-punct)]">[</span>
          {"\n"}
          {evidence.map((id, i) => (
            <React.Fragment key={`${id}-${i}`}>
              {"    "}
              <span className="font-medium text-[var(--json-id)]">
                &quot;{id}&quot;
              </span>
              {i < evidence.length - 1 && (
                <span className="text-[var(--json-punct)]">,</span>
              )}
              {"\n"}
            </React.Fragment>
          ))}
          {"  "}
          <span className="text-[var(--json-punct)]">]</span>
        </>
      )}
      {"\n"}
      <span className="text-[var(--json-punct)]">{"}"}</span>
    </code>
  );
}

export function ResultsPanel({
  result,
  isAnalyzing,
  viewMode,
  onViewModeChange,
  hoveredDocId,
  onHoverDoc,
}: ResultsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [filteredOpen, setFilteredOpen] = useState(true);

  const graderJsonString = useMemo(() => {
    if (!result) return "";
    return JSON.stringify(
      {
        decision: result.verdict,
        evidence: result.evidenceIds,
      },
      null,
      2
    );
  }, [result]);

  const classificationMap = useMemo(() => {
    const map = new Map<
      string,
      {
        role: NonNullable<AnalysisResult["docClassifications"]>[number]["role"];
        reason: string;
      }
    >();
    if (result?.docClassifications) {
      for (const item of result.docClassifications) {
        map.set(item.id, { role: item.role, reason: item.reason });
      }
    }
    return map;
  }, [result]);

  const supersededSet = useMemo(
    () => new Set(result?.supersededIds ?? []),
    [result]
  );

  const supersededCount = useMemo(() => {
    if (!result) return 0;
    return result.filteredRecords.filter((r) => supersededSet.has(r.id)).length;
  }, [result, supersededSet]);

  const handleCopy = async () => {
    if (!graderJsonString) return;
    try {
      await navigator.clipboard.writeText(graderJsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (isAnalyzing) {
    return <AnalysisProgressCard />;
  }

  if (!result) {
    return (
      <section className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/70 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--background)] text-[var(--foreground)]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-[var(--foreground)]">
          Ready to Verify Placement Eligibility
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
          Select a sample case or paste custom JSON documents, then click{" "}
          <span className="font-semibold text-[var(--foreground)]">
            Analyze Eligibility
          </span>{" "}
          to inspect the verdict, citations, and filtered noise.
        </p>
      </section>
    );
  }

  const resultKey = `${result.verdict}-${result.sourceMode}-${result.analyzedAt}-${result.evidenceIds.join(",")}`;

  return (
    <section data-hover-zone="results" className="flex flex-col gap-5">
      {/* Toolbar: Visual Proof | Grader JSON Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Results view mode"
          className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] p-1 shadow-[var(--toolbar-shadow)]"
        >
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "visual"}
            title="Visual Proof (Shortcut: J)"
            onClick={() => {
              onHoverDoc(null);
              onViewModeChange("visual");
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
              viewMode === "visual"
                ? "bg-[var(--inverse-bg)] text-[var(--inverse-fg)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Visual Proof
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "json"}
            title="Toggle Grader JSON (Shortcut: J)"
            onClick={() => {
              onHoverDoc(null);
              onViewModeChange("json");
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
              viewMode === "json"
                ? "bg-[var(--inverse-bg)] text-[var(--inverse-fg)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            Grader JSON
          </button>
        </div>

        <span
          suppressHydrationWarning
          className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]"
        >
          {result.analyzedAt === "Sample"
            ? "Sample preview"
            : `Updated ${result.analyzedAt}`}
        </span>
      </div>

      {/* Subtle Mock Fallback Banner */}
      {result.isMockFallback && (
        <div className="cw-animate-verdict flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/45 dark:text-amber-200">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
            <span className="truncate">
              Live API unreachable — showing local mock fallback
              {result.fallbackReason ? ` (${result.fallbackReason})` : ""}.
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-amber-400/60 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/80 dark:text-amber-300">
            Mock Fallback
          </span>
        </div>
      )}

      {viewMode === "json" ? (
        <div
          key={`json-${resultKey}`}
          className="cw-panel-reveal overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] shadow-[var(--card-shadow)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                grader-output.json
              </span>
              <span className="hidden rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--ink-muted)] sm:inline-block">
                strict {"{ decision, evidence }"}
              </span>
            </div>

            <MagneticButton
              type="button"
              strength={0.22}
              dataCursor="COPY"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                copied
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "border-[var(--inverse-bg)] bg-[var(--inverse-bg)] text-[var(--inverse-fg)] hover:border-[#FF4D2D] hover:bg-[#FF4D2D] hover:text-[#F6F5F1]"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </MagneticButton>
          </div>

          <pre
            data-smooth-scroll
            className="cw-scroll max-h-[600px] overflow-auto overscroll-contain bg-[var(--surface)] p-6"
          >
            <GraderJsonCode
              decision={result.verdict}
              evidence={result.evidenceIds}
            />
          </pre>
        </div>
      ) : (
        <div key={`${viewMode}-${resultKey}`} className="flex flex-col gap-6">
          {/* Animated Verdict Banner */}
          <div className="cw-panel-reveal" style={{ animationDelay: "0ms" }}>
            <VerdictBanner result={result} />
          </div>

          {/* Cited Proof Cards */}
          <div className="flex flex-col gap-3">
            <div
              className="cw-panel-reveal flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5"
              style={{ animationDelay: "70ms" }}
            >
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#FF4D2D]" />
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">
                  Cited Proof ({result.citedProofs.length})
                </h3>
              </div>
              <span className="text-xs text-[var(--ink-muted)]">
                Minimal decisive evidence
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {result.citedProofs.map((proof, index) => (
                <div
                  key={proof.record.id}
                  className="cw-panel-reveal"
                  style={{ animationDelay: `${115 + index * 55}ms` }}
                >
                  <RecordCard
                    record={proof.record}
                    variant="cited"
                    rank={index + 1}
                    verdict={result.verdict}
                    reason={proof.reason}
                    matchedFields={proof.matchedFields}
                    relevanceScore={proof.relevanceScore}
                    role={proof.role}
                    isHighlighted={hoveredDocId === proof.record.id}
                    isDimmedByHover={
                      hoveredDocId !== null && hoveredDocId !== proof.record.id
                    }
                    onHoverChange={onHoverDoc}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Collapsible Filtered Out & Superseded Section */}
          {result.filteredRecords.length > 0 && (
            <div
              className="cw-panel-reveal overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-soft)]/85"
              style={{
                animationDelay: `${Math.min(
                  150 + result.citedProofs.length * 55,
                  420
                )}ms`,
              }}
            >
              <button
                type="button"
                onClick={() => setFilteredOpen((prev) => !prev)}
                aria-expanded={filteredOpen}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-muted)]/70 cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="h-4 w-4 text-[var(--ink-muted)]" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
                    Filtered Out &amp; Superseded
                  </span>
                  <span className="rounded-full border border-[var(--border-pill)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[var(--ink-muted)] line-through decoration-[var(--ink-strikethrough)]">
                    {result.filteredRecords.length} ignored
                  </span>
                  {supersededCount > 0 && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-rose-700 line-through dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300">
                      {supersededCount} superseded
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--ink-muted)]">
                  <span className="hidden sm:inline">
                    {filteredOpen ? "Collapse" : "Show excluded docs"}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${
                      filteredOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              <div className="cw-accordion" data-open={filteredOpen}>
                <div className="cw-accordion-inner">
                  <div className="flex flex-col gap-2 border-t border-[var(--border-hairline)] p-4">
                    {result.filteredRecords.map((rec) => {
                      const cls = classificationMap.get(rec.id);
                      return (
                        <RecordCard
                          key={rec.id}
                          record={rec}
                          variant="dimmed"
                          role={cls?.role}
                          isSuperseded={supersededSet.has(rec.id)}
                          classificationReason={cls?.reason}
                          isHighlighted={hoveredDocId === rec.id}
                          isDimmedByHover={
                            hoveredDocId !== null && hoveredDocId !== rec.id
                          }
                          onHoverChange={onHoverDoc}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

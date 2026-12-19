"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MagneticButton } from "./MagneticButton";
import { RecordCard } from "./RecordCard";
import { VerdictBanner } from "./VerdictBanner";
import type { AnalysisResult, DocumentRecord } from "./types";

export type ResultsViewMode = "visual" | "json";

export interface ResultsInputSnapshot {
  docCount: number;
  activeTwistLabels: string[];
  hasPendingChanges: boolean;
}

interface ResultsPanelProps {
  result: AnalysisResult | null;
  allDocuments?: DocumentRecord[];
  isAnalyzing: boolean;
  viewMode: ResultsViewMode;
  onViewModeChange: (mode: ResultsViewMode) => void;
  hoveredDocId: string | null;
  onHoverDoc: (id: string | null) => void;
  inputSnapshot?: ResultsInputSnapshot;
}

const ANALYSIS_STEPS = [
  "Reading emails & rules…",
  "Setting aside clutter & old drafts…",
  "Picking what proves the answer…",
] as const;

function AnalysisProgressCard() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % ANALYSIS_STEPS.length);
    }, 1400);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4D2D]/12 text-[var(--accent-text)]">
            <Sparkles
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none"
            />
          </span>
          <span key={stepIndex} className="cw-step-fade">
            {ANALYSIS_STEPS[stepIndex]}
          </span>
        </div>
        <span className="text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
          Step {stepIndex + 1} of {ANALYSIS_STEPS.length}
        </span>
      </div>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
        <div className="cw-scan-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-[#FF4D2D]" />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ANALYSIS_STEPS.map((label, idx) => {
          const isActive = idx === stepIndex;
          const isDone = idx < stepIndex;
          return (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-200 ${
                isActive
                  ? "border-[#FF4D2D]/40 bg-[var(--accent-soft)] text-[var(--foreground)]"
                  : isDone
                  ? "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]"
                  : "border-[var(--border-soft)] bg-[var(--surface-subtle)]/60 text-[var(--ink-subtle)]"
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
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

      <div className="cw-skeleton-light h-24 rounded-xl border border-[var(--border-soft)]" />
      <div className="cw-skeleton-light h-11 rounded-xl border border-[var(--border-soft)]" />
      <div className="cw-skeleton-light h-11 rounded-xl border border-[var(--border-soft)]" />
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
          {(() => {
            const seen = new Map<string, number>();
            return evidence.map((id, i) => {
              const count = (seen.get(id) ?? 0) + 1;
              seen.set(id, count);
              const key = count === 1 ? id : `${id}__${count}`;
              return (
                <React.Fragment key={key}>
                  {"    "}
                  <span className="font-medium text-[var(--json-id)]">
                    &quot;{id}&quot;
                  </span>
                  {i < evidence.length - 1 && (
                    <span className="text-[var(--json-punct)]">,</span>
                  )}
                  {"\n"}
                </React.Fragment>
              );
            });
          })()}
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
  allDocuments,
  isAnalyzing,
  viewMode,
  onViewModeChange,
  hoveredDocId,
  onHoverDoc,
  inputSnapshot,
}: ResultsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [filteredOpen, setFilteredOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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

  const copyFallback = (text: string): boolean => {
    if (typeof document === "undefined") return false;
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.pointerEvents = "none";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopy = async () => {
    if (!graderJsonString) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    let success = false;
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(graderJsonString);
        success = true;
      } else {
        success = copyFallback(graderJsonString);
      }
    } catch {
      success = copyFallback(graderJsonString);
    }

    if (success) {
      setCopyError(false);
      setCopied(true);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } else {
      setCopied(false);
      setCopyError(true);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyError(false);
        copyTimerRef.current = null;
      }, 2400);
    }
  };

  if (isAnalyzing) {
    return <AnalysisProgressCard />;
  }

  if (!result) {
    const hasEdits = Boolean(inputSnapshot?.hasPendingChanges);
    return (
      <section
        aria-live="polite"
        className={`relative flex min-h-[250px] flex-col justify-between gap-5 overflow-hidden rounded-2xl border border-dashed bg-[var(--background)]/55 p-6 transition-colors duration-200 ${
          hasEdits ? "border-[#FF4D2D]/50" : "border-[var(--border-strong)]"
        }`}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${
                hasEdits
                  ? "text-[var(--accent-text)]"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  hasEdits
                    ? "cw-animate-pulse-dot bg-[#FF4D2D]"
                    : "bg-[var(--ink-muted)]"
                }`}
              />
              {hasEdits ? "Ready to re-check" : "Ready to check"}
            </span>

            {inputSnapshot && (
              <span className="text-[11.5px] tabular-nums text-[var(--ink-muted)]">
                {inputSnapshot.docCount}{" "}
                {inputSnapshot.docCount === 1 ? "item" : "items"} in file
              </span>
            )}
          </div>

          <div className="flex items-start gap-3.5 pt-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--foreground)]">
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                Ready for your answer
              </h3>
              <p className="mt-1 max-w-[48ch] text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                Flip a twist above to throw a curveball into the file, then
                click{" "}
                <span className="font-semibold text-[var(--foreground)]">
                  Check Answer
                </span>{" "}
                to see what gets trusted and what gets set aside.
              </p>
            </div>
          </div>

          {inputSnapshot && inputSnapshot.activeTwistLabels.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[var(--ink-muted)]">
                Active twists:
              </span>
              {inputSnapshot.activeTwistLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-text)]"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="grid grid-cols-3 gap-2 border-t border-[var(--border-soft)] pt-4 text-[11px] text-[var(--ink-muted)]"
        >
          <span>1. Clear answer</span>
          <span>2. What proved it</span>
          <span>3. Set aside</span>
        </div>
      </section>
    );
  }

  const isStale = Boolean(inputSnapshot?.hasPendingChanges);
  const resultKey = `${result.verdict}-${result.sourceMode}-${result.analyzedAt}-${result.evidenceIds.join(",")}`;

  return (
    <section data-hover-zone="results" className="flex flex-col gap-3">
      {/* Clean header with Answer & Proof label and low-key corner API JSON link */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        {viewMode === "json" ? (
          <button
            type="button"
            onClick={() => {
              onHoverDoc(null);
              onViewModeChange("visual");
            }}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] rounded-md px-1 py-0.5 cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Back to Answer &amp; Proof</span>
          </button>
        ) : (
          <h3 className="text-[12.5px] font-semibold text-[var(--foreground)]">
            Answer &amp; Proof
          </h3>
        )}

        <button
          type="button"
          aria-pressed={viewMode === "json"}
          title="Toggle API / Grader JSON output (Shortcut: J)"
          onClick={() => {
            onHoverDoc(null);
            onViewModeChange(viewMode === "visual" ? "json" : "visual");
          }}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] cursor-pointer ${
            viewMode === "json"
              ? "bg-[var(--background)] text-[var(--foreground)]"
              : "text-[var(--ink-muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
          }`}
        >
          <Braces aria-hidden="true" className="h-3 w-3" />
          <span>API JSON</span>
        </button>
      </div>

      {/* Subtle Mock Fallback Banner */}
      {result.isMockFallback && (
        <div className="cw-animate-verdict flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/45 dark:text-amber-200">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
            <span className="truncate">
              Live API unreachable — showing local fallback preview.
            </span>
          </div>
        </div>
      )}

      {viewMode === "json" ? (
        <div
          key={`json-${resultKey}`}
          className="cw-panel-reveal overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                grader-output.json
              </span>
              <span className="hidden text-[11px] text-[var(--ink-muted)] sm:inline-block">
                raw IDs kept here for grading
              </span>
            </div>

            <MagneticButton
              type="button"
              strength={0.22}
              dataCursor="COPY"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-subtle)] cursor-pointer ${
                copied
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : copyError
                  ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-300"
                  : "border-[var(--inverse-bg)] bg-[var(--inverse-bg)] text-[var(--inverse-fg)] hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] hover:text-white dark:hover:text-[#141210]"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : copyError ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Copy blocked</span>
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
            className="cw-scroll max-h-[520px] overflow-auto overscroll-contain bg-[var(--surface)] p-5"
          >
            <GraderJsonCode
              decision={result.verdict}
              evidence={result.evidenceIds}
            />
          </pre>
        </div>
      ) : (
        <div key={`${viewMode}-${resultKey}`} className="flex flex-col gap-4">
          {/* Animated Verdict Banner */}
          <div className="cw-panel-reveal" style={{ animationDelay: "0ms" }}>
            <VerdictBanner
              result={result}
              allDocuments={allDocuments}
              isStale={isStale}
            />
          </div>

          {/* Cited Proof Cards (collapsed by default) */}
          <div
            className={`flex flex-col gap-2 transition-opacity duration-200 ${
              isStale ? "opacity-65" : "opacity-100"
            }`}
          >
            <div
              className="cw-panel-reveal flex items-center gap-1.5 px-0.5"
              style={{ animationDelay: "60ms" }}
            >
              <FileCheck2 aria-hidden="true" className="h-3.5 w-3.5 text-[#FF4D2D]" />
              <h3 className="text-[12px] font-semibold text-[var(--foreground)]">
                What proved it ({result.citedProofs.length})
              </h3>
            </div>

            <div className="flex flex-col gap-1.5">
              {result.citedProofs.map((proof, index) => (
                <div
                  key={proof.record.id}
                  className="cw-panel-reveal"
                  style={{ animationDelay: `${100 + index * 45}ms` }}
                >
                  <RecordCard
                    record={proof.record}
                    allDocuments={allDocuments}
                    variant="cited"
                    rank={index + 1}
                    verdict={result.verdict}
                    reason={proof.reason}
                    matchedFields={proof.matchedFields}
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

          {/* Collapsible Set Aside Section */}
          {result.filteredRecords.length > 0 && (
            <div
              className={`cw-panel-reveal overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--surface-soft)]/60 transition-opacity duration-200 ${
                isStale ? "opacity-65" : "opacity-100"
              }`}
              style={{
                animationDelay: `${Math.min(
                  130 + result.citedProofs.length * 45,
                  360
                )}ms`,
              }}
            >
              <button
                type="button"
                onClick={() => setFilteredOpen((prev) => !prev)}
                aria-expanded={filteredOpen}
                aria-controls="filtered-records-panel"
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--surface-muted)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF4D2D] cursor-pointer"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <Layers aria-hidden="true" className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
                    Set aside
                  </span>
                  <span className="text-[11.5px] tabular-nums text-[var(--ink-muted)]">
                    {result.filteredRecords.length}
                    {supersededCount > 0 ? ` (${supersededCount} replaced)` : ""}
                  </span>
                </span>

                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 motion-reduce:transition-none ${
                    filteredOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div
                id="filtered-records-panel"
                className="cw-accordion"
                data-open={filteredOpen}
              >
                <div className="cw-accordion-inner">
                  <div className="flex flex-col divide-y divide-[var(--border-soft)] border-t border-[var(--border-soft)] px-1.5 py-1.5">
                    {(() => {
                      const seenIds = new Map<string, number>();
                      return result.filteredRecords.map((rec) => {
                        const count = (seenIds.get(rec.id) ?? 0) + 1;
                        seenIds.set(rec.id, count);
                        const reactKey = count === 1 ? rec.id : `${rec.id}__${count}`;
                        const cls = classificationMap.get(rec.id);
                        return (
                          <RecordCard
                            key={reactKey}
                            record={rec}
                            allDocuments={allDocuments}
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
                      });
                    })()}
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

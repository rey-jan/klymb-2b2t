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
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { getDocChipLabel } from "./docGrouping";
import { MagneticButton } from "./MagneticButton";
import { RecordCard } from "./RecordCard";
import { VerdictBanner, type JointCheckInfo } from "./VerdictBanner";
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
  analysisError?: string | null;
  onRetryAnalyze?: () => void;
  jointCheck?: JointCheckInfo | null;
  viewMode: ResultsViewMode;
  onViewModeChange: (mode: ResultsViewMode) => void;
  hoveredDocId: string | null;
  onHoverDoc: (id: string | null) => void;
  onSelectDoc?: (id: string) => void;
  onOpenUploadModal?: () => void;
  inputSnapshot?: ResultsInputSnapshot;
}

const ANALYSIS_STEPS = [
  "Reading your docs…",
  "Skipping noise & old drafts…",
  "Picking the exact proof…",
] as const;

const LAST_STEP_INDEX = ANALYSIS_STEPS.length - 1;

function AnalysisProgressCard() {
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    // Calm clamped progression: 1 -> 2 (~1.8s) -> 3 (~3.8s), then hold on Step 3
    const t2 = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(Math.max(prev, 1), LAST_STEP_INDEX));
    }, 1800);
    const t3 = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, LAST_STEP_INDEX));
    }, 3800);
    const tick = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearInterval(tick);
    };
  }, []);

  const isHolding = stepIndex === LAST_STEP_INDEX && elapsedSeconds >= 4;
  const activeHeadline =
    elapsedSeconds >= 8
      ? "Still double-checking rules…"
      : ANALYSIS_STEPS[stepIndex];

  return (
    <section
      aria-live="polite"
      className="cw-glow flex flex-col gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4D2D]/12 text-[var(--accent-text)]">
            <Sparkles
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none"
            />
          </span>
          <span key={activeHeadline} className="cw-step-fade">
            {activeHeadline}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
          <span>
            Step {stepIndex + 1} of {ANALYSIS_STEPS.length}
          </span>
          {isHolding && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)]">
              <span className="cw-animate-pulse-dot h-1.5 w-1.5 rounded-full bg-[#FF4D2D]" />
              {elapsedSeconds}s
            </span>
          )}
        </div>
      </div>

      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
        <div
          className={`h-full rounded-full bg-[#FF4D2D] transition-all duration-700 ease-out ${
            isHolding ? "animate-pulse motion-reduce:animate-none" : ""
          }`}
          style={{
            width: `${
              stepIndex === 0 ? 30 : stepIndex === 1 ? 66 : isHolding ? 94 : 88
            }%`,
          }}
        />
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
  analysisError = null,
  onRetryAnalyze,
  jointCheck = null,
  viewMode,
  onViewModeChange,
  hoveredDocId,
  onHoverDoc,
  onSelectDoc,
  onOpenUploadModal,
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

  if (analysisError) {
    return (
      <section
        role="alert"
        className="cw-glow cw-animate-verdict flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/75 p-5 dark:border-rose-500/35 dark:bg-rose-950/35"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 dark:border-rose-500/35 dark:bg-rose-950/70 dark:text-rose-300">
            <AlertTriangle aria-hidden="true" className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-semibold text-rose-950 dark:text-rose-100">
              Check timed out
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-rose-900/90 dark:text-rose-200/90">
              {analysisError}
            </p>
          </div>
        </div>
        {onRetryAnalyze && (
          <div className="pl-12">
            <button
              type="button"
              onClick={onRetryAnalyze}
              className="cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-rose-900 transition-colors hover:bg-rose-100 dark:border-rose-500/45 dark:bg-rose-950/70 dark:text-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Try again</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  if (!result) {
    const isEmpty = !inputSnapshot || inputSnapshot.docCount === 0;
    if (isEmpty) {
      return (
        <section className="flex flex-1 flex-col gap-3">
          <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 px-0.5">
            <h3 className="text-[12.5px] font-semibold text-[var(--foreground)]">
              Answer &amp; Proof
            </h3>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Open Add docs modal to upload files"
            aria-live="polite"
            data-cursor="UPLOAD"
            onClick={() => onOpenUploadModal?.()}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenUploadModal?.();
              }
            }}
            className="cw-glow relative flex min-h-[220px] flex-1 cursor-pointer flex-col justify-center gap-4 overflow-hidden rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--background)]/55 p-6 transition-colors duration-200 hover:border-[#FF4D2D]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/50"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--foreground)]">
                <ShieldCheck aria-hidden="true" className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                  Drop docs to start
                </h3>
                <p className="mt-1 max-w-[46ch] text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                  Add a student file and a company rule, or pick a sample case.
                </p>
              </div>
            </div>

            <div className="pl-[54px] pt-1">
              <button
                type="button"
                data-cursor="UPLOAD"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenUploadModal?.();
                }}
                className="cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--foreground)] transition-colors hover:border-[#FF4D2D]/60 cursor-pointer"
              >
                <Upload aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Upload docs</span>
              </button>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-live="polite"
        className={`cw-glow relative flex min-h-[210px] flex-col justify-center gap-4 overflow-hidden rounded-2xl border border-dashed bg-[var(--background)]/55 p-6 transition-colors duration-200 ${
          inputSnapshot?.hasPendingChanges
            ? "border-[#FF4D2D]/50"
            : "border-[var(--border-strong)]"
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--foreground)]">
            <ShieldCheck aria-hidden="true" className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
              All set
            </h3>
            <p className="mt-1 max-w-[46ch] text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
              Hit Check Answer — we&apos;ll catch conflicts, ignore noise, and cite the exact proof.
            </p>
          </div>
        </div>

        {inputSnapshot && inputSnapshot.activeTwistLabels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pl-[54px]">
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
      </section>
    );
  }

  const isStale = Boolean(inputSnapshot?.hasPendingChanges);
  const resultKey = `${result.verdict}-${result.sourceMode}-${result.analyzedAt}-${result.evidenceIds.join(",")}`;

  return (
    <section data-hover-zone="results" className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 px-0.5">
        {viewMode === "json" ? (
          <button
            type="button"
            onClick={() => {
              onHoverDoc(null);
              onViewModeChange("visual");
            }}
            className="cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] cursor-pointer"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Back to Answer</span>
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
          className={`cw-glow cw-glow-sm inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] cursor-pointer ${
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
          className="cw-glow cw-panel-reveal overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]"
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
              className={`cw-glow cw-glow-inverse inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-subtle)] cursor-pointer ${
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
        <div key={`${viewMode}-${resultKey}`} className="flex flex-col gap-3.5">
          {/* Verdict Banner */}
          <div className="cw-panel-reveal" style={{ animationDelay: "0ms" }}>
            <VerdictBanner
              result={result}
              allDocuments={allDocuments}
              isStale={isStale}
              jointCheck={jointCheck}
            />
          </div>

          {/* Quick Trace Chips: Cited Proof & Ignored / Overruled */}
          <div
            className={`cw-panel-reveal flex flex-col gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 transition-opacity duration-200 ${
              isStale ? "opacity-65" : "opacity-100"
            }`}
            style={{ animationDelay: "50ms" }}
          >
            {/* Cited Proof chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--foreground)]">
                <FileCheck2 aria-hidden="true" className="h-3.5 w-3.5 text-[#FF4D2D]" />
                Cited proof:
              </span>
              {result.citedProofs.length === 0 ? (
                <span className="text-[11.5px] text-[var(--ink-muted)]">
                  None cited
                </span>
              ) : (
                result.citedProofs.map((proof) => {
                  const isHighlighted = hoveredDocId === proof.record.id;
                  return (
                    <button
                      key={`chip-cited-${proof.record.id}`}
                      type="button"
                      data-doc-id={proof.record.id}
                      onMouseEnter={() => onHoverDoc(proof.record.id)}
                      onMouseLeave={() => onHoverDoc(null)}
                      onClick={() => onSelectDoc?.(proof.record.id)}
                      title={`Highlight "${proof.record.title}" in workspace`}
                      className={`cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                        isHighlighted
                          ? "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--foreground)]"
                          : "border-emerald-300/80 bg-emerald-50/80 text-emerald-950 hover:border-emerald-500 dark:border-emerald-500/35 dark:bg-emerald-950/45 dark:text-emerald-100"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                      <span className="max-w-[180px] truncate">
                        {getDocChipLabel(proof.record)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Ignored / Overruled chips */}
            {result.filteredRecords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-soft)] pt-2.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                  <Layers aria-hidden="true" className="h-3.5 w-3.5" />
                  Ignored / Overruled:
                </span>
                {result.filteredRecords.slice(0, 8).map((rec) => {
                  const isSup = supersededSet.has(rec.id);
                  const isHighlighted = hoveredDocId === rec.id;
                  return (
                    <button
                      key={`chip-ign-${rec.id}`}
                      type="button"
                      data-doc-id={rec.id}
                      onMouseEnter={() => onHoverDoc(rec.id)}
                      onMouseLeave={() => onHoverDoc(null)}
                      onClick={() => onSelectDoc?.(rec.id)}
                      title={`${isSup ? "Overruled: " : "Ignored: "}${rec.title}`}
                      className={`cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                        isHighlighted
                          ? "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--foreground)]"
                          : isSup
                          ? "border-rose-300/70 bg-rose-50/70 text-rose-900 line-through decoration-rose-500/70 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200"
                          : "border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="max-w-[155px] truncate">
                        {getDocChipLabel(rec)}
                      </span>
                    </button>
                  );
                })}
                {result.filteredRecords.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setFilteredOpen(true)}
                    className="rounded-full px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    +{result.filteredRecords.length - 8} more
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Expandable Cited Proof Cards */}
          <div
            className={`flex flex-col gap-1.5 transition-opacity duration-200 ${
              isStale ? "opacity-65" : "opacity-100"
            }`}
          >
            {result.citedProofs.map((proof, index) => (
              <div
                key={proof.record.id}
                className="cw-panel-reveal"
                style={{ animationDelay: `${90 + index * 40}ms` }}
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
                  onHoverChange={onHoverDoc}
                />
              </div>
            ))}
          </div>

          {/* Collapsible Ignored / Overruled details */}
          {result.filteredRecords.length > 0 && (
            <div
              className={`cw-glow cw-panel-reveal overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--surface-soft)]/60 transition-opacity duration-200 ${
                isStale ? "opacity-65" : "opacity-100"
              }`}
              style={{
                animationDelay: `${Math.min(
                  120 + result.citedProofs.length * 40,
                  320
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
                    Details on ignored docs
                  </span>
                  <span className="text-[11.5px] tabular-nums text-[var(--ink-muted)]">
                    {result.filteredRecords.length}
                    {supersededCount > 0 ? ` (${supersededCount} overruled)` : ""}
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

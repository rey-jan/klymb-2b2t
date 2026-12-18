"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Braces,
  Check,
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

interface ResultsPanelProps {
  result: AnalysisResult | null;
  isAnalyzing: boolean;
}

type ViewMode = "visual" | "json";

function GraderJsonCode({
  decision,
  evidence,
}: {
  decision: string;
  evidence: string[];
}) {
  return (
    <code className="block font-mono text-[13px] leading-7">
      <span className="text-[#8A867E]">{"{"}</span>
      {"\n"}
      {"  "}
      <span className="text-[#1D4ED8]">&quot;decision&quot;</span>
      <span className="text-[#8A867E]">: </span>
      <span className="font-medium text-[#047857]">&quot;{decision}&quot;</span>
      <span className="text-[#8A867E]">,</span>
      {"\n"}
      {"  "}
      <span className="text-[#1D4ED8]">&quot;evidence&quot;</span>
      <span className="text-[#8A867E]">: </span>
      {evidence.length === 0 ? (
        <span className="text-[#52504B]">[]</span>
      ) : (
        <>
          <span className="text-[#8A867E]">[</span>
          {"\n"}
          {evidence.map((id, i) => (
            <React.Fragment key={`${id}-${i}`}>
              {"    "}
              <span className="font-medium text-[#D9381E]">
                &quot;{id}&quot;
              </span>
              {i < evidence.length - 1 && (
                <span className="text-[#8A867E]">,</span>
              )}
              {"\n"}
            </React.Fragment>
          ))}
          {"  "}
          <span className="text-[#8A867E]">]</span>
        </>
      )}
      {"\n"}
      <span className="text-[#8A867E]">{"}"}</span>
    </code>
  );
}

export function ResultsPanel({ result, isAnalyzing }: ResultsPanelProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("visual");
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
    return (
      <section className="flex flex-col gap-4 rounded-2xl border border-[#E4E2DC] bg-[#FFFFFF] p-6 shadow-[0_14px_40px_-24px_rgba(17,17,17,0.14)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#111111]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF4D2D]/10 text-[#FF4D2D]">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            </span>
            <span>Evaluating authority precedence &amp; extracting proof...</span>
          </div>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#78746C]">
            Live Solver
          </span>
        </div>

        <div className="relative h-1 w-full overflow-hidden rounded-full bg-[#EFEDE7]">
          <div className="cw-scan-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-[#FF4D2D]" />
        </div>

        <div className="cw-skeleton-light h-36 rounded-2xl border border-[#E4E2DC]" />
        <div className="cw-skeleton-light h-3.5 w-40 rounded-full" />
        <div className="cw-skeleton-light h-32 rounded-2xl border border-[#E4E2DC]" />
        <div className="cw-skeleton-light h-32 rounded-2xl border border-[#E4E2DC]" />
      </section>
    );
  }

  if (!result) {
    return (
      <section className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CFCCC3] bg-[#FFFFFF]/70 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4E2DC] bg-[#F6F5F1] text-[#111111]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-[#111111]">
          Ready to Verify Placement Eligibility
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[#52504B]">
          Select a sample case or paste custom JSON documents, then click{" "}
          <span className="font-semibold text-[#111111]">
            Analyze Eligibility
          </span>{" "}
          to inspect the verdict, citations, and filtered noise.
        </p>
      </section>
    );
  }

  const resultKey = `${result.verdict}-${result.sourceMode}-${result.analyzedAt}-${result.evidenceIds.join(",")}`;

  return (
    <section className="flex flex-col gap-5">
      {/* Toolbar: Visual Proof | Grader JSON Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Results view mode"
          className="inline-flex rounded-full border border-[#E4E2DC] bg-[#FFFFFF] p-1 shadow-[0_4px_16px_-10px_rgba(17,17,17,0.12)]"
        >
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "visual"}
            onClick={() => setViewMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
              viewMode === "visual"
                ? "bg-[#111111] text-[#F6F5F1]"
                : "text-[#52504B] hover:text-[#111111]"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Visual Proof
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "json"}
            onClick={() => setViewMode("json")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
              viewMode === "json"
                ? "bg-[#111111] text-[#F6F5F1]"
                : "text-[#52504B] hover:text-[#111111]"
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            Grader JSON
          </button>
        </div>

        <span
          suppressHydrationWarning
          className="font-mono text-[11px] uppercase tracking-wider text-[#78746C]"
        >
          {result.analyzedAt === "Sample"
            ? "Sample preview"
            : `Updated ${result.analyzedAt}`}
        </span>
      </div>

      {/* Subtle Mock Fallback Banner */}
      {result.isMockFallback && (
        <div className="cw-animate-verdict flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span className="truncate">
              Live API unreachable — showing local mock fallback
              {result.fallbackReason ? ` (${result.fallbackReason})` : ""}.
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-amber-400/60 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-900">
            Mock Fallback
          </span>
        </div>
      )}

      {viewMode === "json" ? (
        <div className="cw-animate-verdict overflow-hidden rounded-2xl border border-[#E4E2DC] bg-[#FFFFFF] shadow-[0_14px_40px_-24px_rgba(17,17,17,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E2DC] bg-[#FAF9F6] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#111111]">
                grader-output.json
              </span>
              <span className="hidden rounded-full border border-[#E4E2DC] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[10px] text-[#78746C] sm:inline-block">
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
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-[#111111] bg-[#111111] text-[#F6F5F1] hover:border-[#FF4D2D] hover:bg-[#FF4D2D]"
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

          <pre className="cw-scroll max-h-[600px] overflow-auto bg-[#FFFFFF] p-6">
            <GraderJsonCode
              decision={result.verdict}
              evidence={result.evidenceIds}
            />
          </pre>
        </div>
      ) : (
        <div key={resultKey} className="flex flex-col gap-6">
          {/* Animated Verdict Banner */}
          <VerdictBanner result={result} />

          {/* Cited Proof Cards */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E2DC] pb-2.5">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#FF4D2D]" />
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#111111]">
                  Cited Proof ({result.citedProofs.length})
                </h3>
              </div>
              <span className="text-xs text-[#78746C]">
                Minimal decisive evidence
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {result.citedProofs.map((proof, index) => (
                <RecordCard
                  key={proof.record.id}
                  record={proof.record}
                  variant="cited"
                  rank={index + 1}
                  verdict={result.verdict}
                  reason={proof.reason}
                  matchedFields={proof.matchedFields}
                  relevanceScore={proof.relevanceScore}
                  role={proof.role}
                  animationDelayMs={index * 60}
                />
              ))}
            </div>
          </div>

          {/* Collapsible Filtered Out & Superseded Section */}
          {result.filteredRecords.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-[#E4E2DC] bg-[#F1EFE9]/75">
              <button
                type="button"
                onClick={() => setFilteredOpen((prev) => !prev)}
                aria-expanded={filteredOpen}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#EAE7DF]/70 cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="h-4 w-4 text-[#78746C]" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#52504B]">
                    Filtered Out &amp; Superseded
                  </span>
                  <span className="rounded-full border border-[#DCD9D0] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#78746C] line-through decoration-[#A8A49B]">
                    {result.filteredRecords.length} ignored
                  </span>
                  {supersededCount > 0 && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-rose-700 line-through">
                      {supersededCount} superseded
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-medium text-[#78746C]">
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
                  <div className="flex flex-col gap-2 border-t border-[#E4E2DC] p-4">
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

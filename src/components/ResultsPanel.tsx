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
      <span className="text-zinc-500">{"{"}</span>
      {"\n"}
      {"  "}
      <span className="text-sky-300">&quot;decision&quot;</span>
      <span className="text-zinc-500">: </span>
      <span className="text-emerald-300">&quot;{decision}&quot;</span>
      <span className="text-zinc-500">,</span>
      {"\n"}
      {"  "}
      <span className="text-sky-300">&quot;evidence&quot;</span>
      <span className="text-zinc-500">: </span>
      {evidence.length === 0 ? (
        <span className="text-zinc-400">[]</span>
      ) : (
        <>
          <span className="text-zinc-500">[</span>
          {"\n"}
          {evidence.map((id, i) => (
            <React.Fragment key={`${id}-${i}`}>
              {"    "}
              <span className="text-amber-200">&quot;{id}&quot;</span>
              {i < evidence.length - 1 && (
                <span className="text-zinc-500">,</span>
              )}
              {"\n"}
            </React.Fragment>
          ))}
          {"  "}
          <span className="text-zinc-500">]</span>
        </>
      )}
      {"\n"}
      <span className="text-zinc-500">{"}"}</span>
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
      <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0b0b0f]/80 p-5 sm:p-6 cw-glass-panel">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-medium text-zinc-200">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-300">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            </span>
            <span>Evaluating authority precedence &amp; extracting proof...</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Live Solver
          </span>
        </div>

        {/* Animated progress track */}
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div className="cw-scan-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-zinc-200/80 to-transparent" />
        </div>

        {/* Verdict skeleton */}
        <div className="cw-skeleton h-36 rounded-2xl border border-white/[0.06]" />
        <div className="cw-skeleton h-3.5 w-36 rounded-full" />
        <div className="cw-skeleton h-32 rounded-xl border border-white/[0.06]" />
        <div className="cw-skeleton h-32 rounded-xl border border-white/[0.06]" />
      </section>
    );
  }

  if (!result) {
    return (
      <section className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.1] bg-[#0b0b0f]/50 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-zinc-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-zinc-100">
          Ready to Verify Placement Eligibility
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-zinc-400">
          Select one of the sample cases or paste custom JSON documents, then
          click{" "}
          <span className="font-medium text-zinc-200">Analyze Eligibility</span>{" "}
          to inspect the verdict, citations, and filtered noise.
        </p>
      </section>
    );
  }

  const resultKey = `${result.verdict}-${result.sourceMode}-${result.analyzedAt}-${result.evidenceIds.join(",")}`;

  return (
    <section className="flex flex-col gap-5">
      {/* Top Toolbar: Visual Proof | Grader JSON Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Results view mode"
          className="inline-flex rounded-xl border border-white/[0.08] bg-[#0b0b0f]/90 p-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={viewMode === "visual"}
            onClick={() => setViewMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
              viewMode === "visual"
                ? "bg-zinc-800 text-zinc-100 shadow-sm shadow-black/40"
                : "text-zinc-400 hover:text-zinc-200"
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all duration-150 cursor-pointer ${
              viewMode === "json"
                ? "bg-zinc-800 text-zinc-100 shadow-sm shadow-black/40"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            Grader JSON
          </button>
        </div>

        <span
          suppressHydrationWarning
          className="font-mono text-[11px] text-zinc-500"
        >
          {result.analyzedAt === "Sample"
            ? "Sample preview"
            : `Updated ${result.analyzedAt}`}
        </span>
      </div>

      {/* Subtle Mock Fallback Banner */}
      {result.isMockFallback && (
        <div className="cw-animate-verdict flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-3.5 py-2.5 text-xs text-amber-200/90">
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              Live API unreachable — showing local mock fallback
              {result.fallbackReason ? ` (${result.fallbackReason})` : ""}.
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-amber-300">
            Mock Fallback
          </span>
        </div>
      )}

      {viewMode === "json" ? (
        <div className="cw-animate-verdict overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0b0b0f]/95 cw-glass-panel">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              </div>
              <span className="font-mono text-[11px] text-zinc-400">
                grader-output.json
              </span>
              <span className="hidden rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline-block">
                strict {"{ decision, evidence }"}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all duration-150 cursor-pointer ${
                copied
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                  : "border-white/[0.1] bg-white/[0.04] text-zinc-200 hover:border-white/[0.2] hover:bg-white/[0.08]"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy JSON
                </>
              )}
            </button>
          </div>

          <pre className="cw-scroll max-h-[600px] overflow-auto bg-[#07070a] p-5">
            <GraderJsonCode
              decision={result.verdict}
              evidence={result.evidenceIds}
            />
          </pre>
        </div>
      ) : (
        <div key={resultKey} className="flex flex-col gap-5">
          {/* Animated Verdict Banner */}
          <VerdictBanner result={result} />

          {/* Cited Proof Section (1–5) */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-emerald-400/80" />
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
                  Cited Proof ({result.citedProofs.length})
                </h3>
              </div>
              <span className="text-xs text-zinc-500">
                Decisive evidence used in verdict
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
                  animationDelayMs={index * 55}
                />
              ))}
            </div>
          </div>

          {/* Collapsible Filtered Out / Superseded Section */}
          {result.filteredRecords.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0a0a0e]/60">
              <button
                type="button"
                onClick={() => setFilteredOpen((prev) => !prev)}
                aria-expanded={filteredOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.02] cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="h-4 w-4 text-zinc-500" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Filtered Out &amp; Superseded
                  </span>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400 line-through decoration-zinc-600">
                    {result.filteredRecords.length} ignored
                  </span>
                  {supersededCount > 0 && (
                    <span className="rounded-full border border-rose-500/20 bg-rose-500/[0.06] px-2 py-0.5 font-mono text-[10px] tabular-nums text-rose-300/80 line-through decoration-rose-400/60">
                      {supersededCount} superseded
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-zinc-500">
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
                  <div className="flex flex-col gap-2 border-t border-white/[0.06] p-3.5">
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

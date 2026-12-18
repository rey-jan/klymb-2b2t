"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Braces,
  Check,
  Copy,
  Eye,
  FileCheck2,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { RecordCard } from "./RecordCard";
import { VerdictBanner } from "./VerdictBanner";
import type { AnalysisResult } from "./types";

interface ResultsPanelProps {
  result: AnalysisResult | null;
  isAnalyzing: boolean;
}

type ViewMode = "visual" | "json";

export function ResultsPanel({ result, isAnalyzing }: ResultsPanelProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("visual");
  const [copied, setCopied] = useState(false);

  const graderJsonString = useMemo(() => {
    if (!result) return "";
    const payload = {
      decision: result.verdict,
      evidence: result.evidenceIds,
    };
    return JSON.stringify(payload, null, 2);
  }, [result]);

  const classificationMap = useMemo(() => {
    const map = new Map<
      string,
      { role: NonNullable<AnalysisResult["docClassifications"]>[number]["role"]; reason: string }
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
      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-6">
        <div className="h-32 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/80" />
        <div className="h-4 w-40 animate-pulse rounded bg-zinc-800" />
        <div className="h-36 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60" />
        <div className="h-36 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60" />
      </section>
    );
  }

  if (!result) {
    return (
      <section className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-zinc-200">
          Ready to Verify Placement Eligibility
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-zinc-400">
          Choose one of the 3 quick sample cases on the left—or paste your own
          question and JSON documents—then click{" "}
          <span className="font-medium text-zinc-200">Analyze Eligibility</span>{" "}
          to see the verdict, cited proof cards, and filtered-out records.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      {/* View Mode Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
          <button
            type="button"
            onClick={() => setViewMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              viewMode === "visual"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Visual Proof
          </button>
          <button
            type="button"
            onClick={() => setViewMode("json")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              viewMode === "json"
                ? "bg-zinc-800 text-zinc-100 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            Grader JSON
          </button>
        </div>

        <span suppressHydrationWarning className="text-xs text-zinc-500">
          {result.analyzedAt === "Sample"
            ? "Sample preview"
            : `Analyzed at ${result.analyzedAt}`}
        </span>
      </div>

      {/* Mock Fallback Subtle Banner */}
      {result.isMockFallback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3.5 py-2 text-xs text-amber-300/90">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              Backend API unreachable — showing local mock fallback
              {result.fallbackReason ? ` (${result.fallbackReason})` : ""}.
            </span>
          </div>
          <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
            Mock Fallback
          </span>
        </div>
      )}

      {viewMode === "json" ? (
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-zinc-400">
              {"{ decision, evidence }"}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 cursor-pointer"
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

          <pre className="max-h-[640px] overflow-auto rounded-xl bg-zinc-950/90 p-4 font-mono text-xs leading-relaxed text-zinc-200 [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-700/70 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-600">
            {graderJsonString}
          </pre>
        </div>
      ) : (
        <>
          {/* Verdict Badge + Summary */}
          <VerdictBanner result={result} />

          {/* Cited Proof Cards (1-5) */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-zinc-400" />
                <h3 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                  Cited Proof ({result.citedProofs.length})
                </h3>
              </div>
              <span className="text-xs text-zinc-500">
                Top {result.citedProofs.length} relevant records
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
                />
              ))}
            </div>
          </div>

          {/* Dimmed Out / Filtered Records */}
          {result.filteredRecords.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-zinc-500" />
                  <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    Filtered Out Records ({result.filteredRecords.length})
                  </h3>
                </div>
                <span className="text-xs text-zinc-500">
                  Excluded from final reasoning
                </span>
              </div>

              <div className="flex flex-col gap-2">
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
          )}
        </>
      )}
    </section>
  );
}

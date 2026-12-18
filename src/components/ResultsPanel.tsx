"use client";

import React from "react";
import { FileCheck2, Layers, ShieldCheck } from "lucide-react";
import { RecordCard } from "./RecordCard";
import { VerdictBanner } from "./VerdictBanner";
import type { AnalysisResult } from "./types";

interface ResultsPanelProps {
  result: AnalysisResult | null;
  isAnalyzing: boolean;
}

export function ResultsPanel({ result, isAnalyzing }: ResultsPanelProps) {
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
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-indigo-400">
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
    <section className="flex flex-col gap-6">
      {/* Verdict Badge + Summary */}
      <VerdictBanner result={result} />

      {/* Cited Proof Cards (1-5) */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold tracking-wide text-zinc-100 uppercase">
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
              <h3 className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">
                Filtered Out Records ({result.filteredRecords.length})
              </h3>
            </div>
            <span className="text-xs text-zinc-500">
              Excluded from final reasoning
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {result.filteredRecords.map((rec) => (
              <RecordCard key={rec.id} record={rec} variant="dimmed" />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

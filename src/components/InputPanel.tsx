"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  HelpCircle,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { SampleCase, VerdictType } from "./types";

interface InputPanelProps {
  question: string;
  onQuestionChange: (val: string) => void;
  jsonText: string;
  onJsonTextChange: (val: string) => void;
  jsonError: string | null;
  recordCount: number;
  samples: SampleCase[];
  activeSampleId: VerdictType | null;
  onSelectSample: (sample: SampleCase) => void;
  onFormatJson: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}

const SAMPLE_STYLES: Record<
  VerdictType,
  {
    icon: React.ComponentType<{ className?: string }>;
    idle: string;
    active: string;
  }
> = {
  eligible: {
    icon: CheckCircle2,
    idle: "border-emerald-500/25 bg-emerald-500/5 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-500/40",
    active:
      "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40",
  },
  ineligible: {
    icon: XCircle,
    idle: "border-rose-500/25 bg-rose-500/5 text-rose-300 hover:bg-rose-500/15 hover:border-rose-500/40",
    active:
      "border-rose-400/60 bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/40",
  },
  insufficient_info: {
    icon: HelpCircle,
    idle: "border-amber-500/25 bg-amber-500/5 text-amber-300 hover:bg-amber-500/15 hover:border-amber-500/40",
    active:
      "border-amber-400/60 bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40",
  },
};

export function InputPanel({
  question,
  onQuestionChange,
  jsonText,
  onJsonTextChange,
  jsonError,
  recordCount,
  samples,
  activeSampleId,
  onSelectSample,
  onFormatJson,
  onAnalyze,
  isAnalyzing,
}: InputPanelProps) {
  const canAnalyze =
    !isAnalyzing &&
    question.trim().length > 0 &&
    jsonText.trim().length > 0 &&
    !jsonError &&
    recordCount > 0;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5 shadow-xl shadow-black/30 backdrop-blur">
      {/* Header + Sample Case Pills */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-zinc-400" />
            <h2 className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
              Query &amp; Context Input
            </h2>
          </div>
          <span className="text-xs text-zinc-500">Quick Sample Cases</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {samples.map((sample) => {
            const style = SAMPLE_STYLES[sample.id];
            const Icon = style.icon;
            const isActive = activeSampleId === sample.id;

            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                title={sample.description}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                  isActive ? style.active : style.idle
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{sample.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Input */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="eligibility-question"
          className="text-xs font-medium text-zinc-400"
        >
          Eligibility Question
        </label>
        <textarea
          id="eligibility-question"
          rows={3}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="e.g., Is Aarav Sharma (22CS1042) eligible to sit for the ApexCloud Systems SDE-1 drive?"
          className="w-full resize-y rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-500/20"
        />
      </div>

      {/* JSON Documents Input */}
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="json-documents"
            className="text-xs font-medium text-zinc-400"
          >
            JSON Documents (Context Pool)
          </label>
          <div className="flex items-center gap-2">
            {jsonError ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-400 border border-rose-500/20">
                <AlertCircle className="h-3 w-3" />
                Invalid JSON
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800/80 px-2 py-0.5 text-[11px] font-medium text-zinc-300 border border-zinc-700/60">
                {recordCount} {recordCount === 1 ? "record" : "records"}
              </span>
            )}
            <button
              type="button"
              onClick={onFormatJson}
              disabled={Boolean(jsonError) || !jsonText.trim()}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Code2 className="h-3 w-3" />
              Format
            </button>
          </div>
        </div>

        <textarea
          id="json-documents"
          rows={15}
          spellCheck={false}
          value={jsonText}
          onChange={(e) => onJsonTextChange(e.target.value)}
          placeholder='[ { "id": "DOC-01", "title": "Academic Transcript", "cgpa": 8.5 } ]'
          className={`w-full flex-1 resize-y rounded-xl border bg-zinc-950/90 px-3.5 py-3 font-mono text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-700/70 hover:[&::-webkit-scrollbar-thumb]:bg-zinc-600 ${
            jsonError
              ? "border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/20"
              : "border-zinc-800 focus:border-zinc-600 focus:ring-zinc-500/20"
          }`}
        />

        {jsonError && (
          <p className="flex items-start gap-1.5 text-xs text-rose-400">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{jsonError}</span>
          </p>
        )}
      </div>

      {/* Analyze CTA */}
      <button
        type="button"
        onClick={onAnalyze}
        disabled={!canAnalyze}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-all hover:bg-white active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Filtering Context &amp; Analyzing...
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-current" />
            Analyze Eligibility
          </>
        )}
      </button>
    </section>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Code2,
  FileCode2,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import type { DocRole, DocumentRecord, SampleCase, VerdictType } from "./types";

interface InputPanelProps {
  question: string;
  onQuestionChange: (val: string) => void;
  jsonText: string;
  onJsonTextChange: (val: string) => void;
  jsonError: string | null;
  documents: DocumentRecord[];
  classificationById?: Map<string, DocRole>;
  citedIds?: Set<string>;
  supersededIds?: Set<string>;
  samples: SampleCase[];
  activeSampleId: VerdictType | null;
  onSelectSample: (sample: SampleCase) => void;
  onFormatJson: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}

type PoolViewMode = "cards" | "json";

const SAMPLE_STYLES: Record<
  VerdictType,
  {
    icon: React.ComponentType<{ className?: string }>;
    idle: string;
    active: string;
    dot: string;
  }
> = {
  eligible: {
    icon: CheckCircle2,
    idle: "text-zinc-400 hover:text-emerald-200 hover:bg-emerald-500/[0.06]",
    active:
      "bg-emerald-500/[0.14] text-emerald-200 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.35)]",
    dot: "bg-emerald-400",
  },
  ineligible: {
    icon: XCircle,
    idle: "text-zinc-400 hover:text-rose-200 hover:bg-rose-500/[0.06]",
    active:
      "bg-rose-500/[0.14] text-rose-200 shadow-[inset_0_0_0_1px_rgba(251,113,133,0.35)]",
    dot: "bg-rose-400",
  },
  insufficient_info: {
    icon: HelpCircle,
    idle: "text-zinc-400 hover:text-amber-200 hover:bg-amber-500/[0.06]",
    active:
      "bg-amber-500/[0.14] text-amber-200 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.35)]",
    dot: "bg-amber-400",
  },
};

function PoolDocumentCard({
  record,
  classifiedRole,
  isCited,
  isSuperseded,
}: {
  record: DocumentRecord;
  classifiedRole?: DocRole;
  isCited: boolean;
  isSuperseded: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const authority = inferDocumentAuthority(record, classifiedRole);

  const keyFields = useMemo(
    () =>
      Object.entries(record).filter(
        ([k]) =>
          !["id", "title", "category", "source", "text"].includes(k)
      ),
    [record]
  );

  const visibleFields = expanded ? keyFields : keyFields.slice(0, 4);
  const hiddenCount = keyFields.length - visibleFields.length;

  return (
    <article
      className={`group rounded-xl border p-3 transition-all duration-200 ${
        isSuperseded
          ? "border-white/[0.05] bg-white/[0.015] opacity-55 hover:opacity-85"
          : isCited
          ? "border-white/[0.12] bg-[#121218]/90 hover:border-white/[0.2]"
          : "border-white/[0.07] bg-[#0e0e13]/75 hover:border-white/[0.14] hover:bg-[#111117]"
      }`}
    >
      {/* Top row: ID pill + Authority badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
            {record.id}
          </span>
          {record.source && (
            <span className="truncate text-[11px] text-zinc-500">
              {record.source}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSuperseded && (
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-zinc-500 line-through">
              Superseded
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${authority.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`} />
            {authority.shortLabel}
          </span>
        </div>
      </div>

      {/* Title */}
      <h4
        className={`mt-2 text-[13px] font-medium leading-snug ${
          isSuperseded
            ? "text-zinc-400 line-through decoration-zinc-600"
            : "text-zinc-100"
        }`}
      >
        {record.title}
      </h4>

      {/* Text snippet if present (for custom text-only docs) */}
      {typeof record.text === "string" &&
        record.text.trim().length > 0 &&
        keyFields.length === 0 && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
            {record.text}
          </p>
        )}

      {/* Key fields pills */}
      {visibleFields.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {visibleFields.map(([key, value]) => {
            const formatted = formatRecordValue(value);
            return (
              <span
                key={key}
                title={`${key}: ${formatted}`}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-white/[0.06] bg-zinc-950/70 px-2 py-0.5 text-[11px]"
              >
                <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                  {formatFieldLabel(key)}:
                </span>
                <span
                  className={`truncate font-medium ${
                    value === null
                      ? "italic text-amber-300"
                      : "text-zinc-300"
                  }`}
                >
                  {formatted}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* Expand/collapse extra fields */}
      {keyFields.length > 4 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 transition-colors hover:text-zinc-300 cursor-pointer"
        >
          <span>
            {expanded
              ? "Show fewer fields"
              : `+${hiddenCount} more ${hiddenCount === 1 ? "field" : "fields"}`}
          </span>
          <ChevronDown
            className={`h-3 w-3 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </article>
  );
}

export function InputPanel({
  question,
  onQuestionChange,
  jsonText,
  onJsonTextChange,
  jsonError,
  documents,
  classificationById,
  citedIds,
  supersededIds,
  samples,
  activeSampleId,
  onSelectSample,
  onFormatJson,
  onAnalyze,
  isAnalyzing,
}: InputPanelProps) {
  const [poolView, setPoolView] = useState<PoolViewMode>("cards");

  const recordCount = documents.length;
  const canAnalyze =
    !isAnalyzing &&
    question.trim().length > 0 &&
    jsonText.trim().length > 0 &&
    !jsonError &&
    recordCount > 0;

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-[#0b0b0f]/90 p-5 backdrop-blur-sm cw-glass-panel">
      {/* Quick Sample Cases */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Quick Sample Cases
          </h2>
          {activeSampleId && (
            <span className="text-[11px] text-zinc-500">
              {samples.find((s) => s.id === activeSampleId)?.label} preset
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Sample eligibility cases"
          className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-zinc-950/90 p-1"
        >
          {samples.map((sample) => {
            const style = SAMPLE_STYLES[sample.id];
            const Icon = style.icon;
            const isActive = activeSampleId === sample.id;

            return (
              <button
                key={sample.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelectSample(sample)}
                title={sample.description}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-all duration-200 cursor-pointer ${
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

      {/* Eligibility Question */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="eligibility-question"
          className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400"
        >
          Eligibility Question
        </label>
        <textarea
          id="eligibility-question"
          rows={2}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="e.g., Is Aarav Sharma (22CS1042) eligible to sit for the ApexCloud Systems SDE-1 drive?"
          className="w-full resize-none rounded-xl border border-white/[0.08] bg-zinc-950/90 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 transition-colors focus:border-white/[0.22] focus:outline-none focus:ring-2 focus:ring-white/[0.06]"
        />
      </div>

      {/* Context Pool: Cards | Raw JSON */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Context Pool
            </span>
            {jsonError ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                <AlertCircle className="h-3 w-3" />
                Invalid JSON
              </span>
            ) : (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-400">
                {recordCount} {recordCount === 1 ? "doc" : "docs"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {poolView === "json" && (
              <button
                type="button"
                onClick={onFormatJson}
                disabled={Boolean(jsonError) || !jsonText.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-zinc-400 transition-colors hover:border-white/[0.18] hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Code2 className="h-3 w-3" />
                Format
              </button>
            )}

            {/* Sleek Cards | Raw JSON Segmented Toggle */}
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-zinc-950/90 p-0.5">
              <button
                type="button"
                onClick={() => setPoolView("cards")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                  poolView === "cards"
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                  poolView === "json"
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <FileCode2 className="h-3 w-3" />
                Raw JSON
              </button>
            </div>
          </div>
        </div>

        {poolView === "cards" ? (
          <div className="flex flex-col gap-2">
            {jsonError ? (
              <div className="flex flex-col items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-4 text-xs text-rose-300">
                <div className="flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>Could not parse Context Pool JSON</span>
                </div>
                <p className="font-mono text-[11px] text-rose-300/80">
                  {jsonError}
                </p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
                >
                  Open Raw JSON to fix
                </button>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 px-4 py-10 text-center">
                <p className="text-xs font-medium text-zinc-300">
                  No documents in context pool
                </p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-2 text-xs font-medium text-zinc-400 underline decoration-zinc-600 underline-offset-4 transition hover:text-zinc-200 cursor-pointer"
                >
                  Paste JSON documents
                </button>
              </div>
            ) : (
              <div className="cw-scroll flex max-h-[430px] flex-col gap-2 overflow-y-auto pr-1">
                {documents.map((doc) => (
                  <PoolDocumentCard
                    key={doc.id}
                    record={doc}
                    classifiedRole={classificationById?.get(doc.id)}
                    isCited={Boolean(citedIds?.has(doc.id))}
                    isSuperseded={Boolean(supersededIds?.has(doc.id))}
                  />
                ))}
              </div>
            )}

            <p className="text-[11px] text-zinc-500">
              Switch to{" "}
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className="font-medium text-zinc-400 underline decoration-white/[0.2] underline-offset-2 transition-colors hover:text-zinc-200 cursor-pointer"
              >
                Raw JSON
              </button>{" "}
              to inspect, edit, or paste custom records.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <textarea
              id="json-documents"
              rows={15}
              spellCheck={false}
              value={jsonText}
              onChange={(e) => onJsonTextChange(e.target.value)}
              placeholder='[ { "id": "DOC-01", "title": "Academic Transcript", "cgpa": 8.5 } ]'
              className={`cw-scroll w-full resize-y rounded-xl border bg-zinc-950/95 px-3.5 py-3 font-mono text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 transition-colors focus:outline-none focus:ring-2 ${
                jsonError
                  ? "border-rose-500/45 focus:border-rose-500 focus:ring-rose-500/15"
                  : "border-white/[0.08] focus:border-white/[0.22] focus:ring-white/[0.06]"
              }`}
            />
            {jsonError && (
              <p className="flex items-start gap-1.5 text-xs text-rose-400">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{jsonError}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Primary Analyze CTA */}
      <button
        type="button"
        onClick={onAnalyze}
        disabled={!canAnalyze}
        className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.45),inset_0_1px_0_0_rgba(255,255,255,0.6)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_14px_30px_-10px_rgba(255,255,255,0.22)] active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-800/80 disabled:text-zinc-500 disabled:shadow-none disabled:hover:translate-y-0 cursor-pointer"
      >
        {isAnalyzing ? (
          <>
            <span
              aria-hidden="true"
              className="cw-scan-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-zinc-500/20 to-transparent"
            />
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Filtering Context &amp; Analyzing...</span>
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5 fill-current transition-transform duration-200 group-hover:scale-110" />
            <span>Analyze Eligibility</span>
          </>
        )}
      </button>
    </section>
  );
}

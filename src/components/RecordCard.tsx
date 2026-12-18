"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  FileCheck2,
  FileX2,
} from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import type { DocRole, DocumentRecord, VerdictType } from "./types";

interface RecordCardProps {
  record: DocumentRecord;
  variant: "cited" | "dimmed";
  rank?: number;
  verdict?: VerdictType;
  reason?: string;
  matchedFields?: string[];
  relevanceScore?: number;
  role?: DocRole;
  isSuperseded?: boolean;
  classificationReason?: string;
  animationDelayMs?: number;
}

const RANK_BADGE: Record<VerdictType, string> = {
  eligible: "border-emerald-500/30 bg-emerald-500/[0.12] text-emerald-200",
  ineligible: "border-rose-500/30 bg-rose-500/[0.12] text-rose-200",
  insufficient_info: "border-amber-500/30 bg-amber-500/[0.12] text-amber-200",
};

const REASON_ACCENT: Record<VerdictType, string> = {
  eligible: "border-emerald-400/50 bg-emerald-500/[0.04]",
  ineligible: "border-rose-400/50 bg-rose-500/[0.04]",
  insufficient_info: "border-amber-400/50 bg-amber-500/[0.04]",
};

export function RecordCard({
  record,
  variant,
  rank,
  verdict = "eligible",
  reason,
  matchedFields = [],
  relevanceScore,
  role,
  isSuperseded = false,
  classificationReason,
  animationDelayMs = 0,
}: RecordCardProps) {
  const [showRaw, setShowRaw] = useState(false);

  const authority = inferDocumentAuthority(record, role);
  const detailEntries = Object.entries(record).filter(
    ([k]) => !["id", "title", "category", "source", "text"].includes(k)
  );

  if (variant === "dimmed") {
    return (
      <article className="group rounded-xl border border-white/[0.05] bg-[#0a0a0e]/70 px-3.5 py-2.5 opacity-60 transition-all duration-200 hover:border-white/[0.1] hover:opacity-90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <FileX2 className="h-3.5 w-3.5 shrink-0 text-zinc-600 transition-colors group-hover:text-zinc-400" />
            <span className="shrink-0 rounded border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              {record.id}
            </span>
            <span
              className={`truncate text-[13px] ${
                isSuperseded
                  ? "text-zinc-500 line-through decoration-zinc-600"
                  : "text-zinc-400"
              }`}
            >
              {record.title}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:inline-flex ${authority.badgeClass}`}
            >
              {authority.label}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] line-through decoration-current/70 ${
                isSuperseded
                  ? "border-rose-500/20 bg-rose-500/[0.06] text-rose-300/75"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-500"
              }`}
            >
              {isSuperseded ? "Superseded" : "Ignored"}
            </span>
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              aria-label="Toggle raw JSON"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showRaw ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {classificationReason && (
          <p className="mt-1.5 pl-6 text-[11px] leading-relaxed text-zinc-500">
            {classificationReason}
          </p>
        )}

        <div className="cw-accordion" data-open={showRaw}>
          <div className="cw-accordion-inner">
            <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-zinc-950/90 p-3 font-mono text-[11px] text-zinc-400">
              {JSON.stringify(record, null, 2)}
            </pre>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      style={{ animationDelay: `${animationDelayMs}ms` }}
      className="cw-animate-verdict group rounded-xl border border-white/[0.09] bg-[#0e0e14]/85 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.18] hover:bg-[#111118] cw-glass-panel"
    >
      {/* Header: Rank + ID + Title + Authority Badge */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {rank !== undefined && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${RANK_BADGE[verdict]}`}
            >
              <FileCheck2 className="h-3 w-3" />#{rank}
            </span>
          )}
          <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-300">
            {record.id}
          </span>
          <h4 className="text-sm font-semibold tracking-tight text-zinc-100">
            {record.title}
          </h4>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${authority.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`} />
            {authority.label}
          </span>
          {relevanceScore !== undefined && (
            <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-400">
              {Math.round(relevanceScore * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Prominent 1-line Why Cited Callout */}
      {reason && (
        <div
          className={`mt-3 rounded-r-lg border-l-2 px-3 py-2 text-xs leading-relaxed text-zinc-300 ${REASON_ACCENT[verdict]}`}
        >
          <span className="font-semibold text-zinc-100">Why cited: </span>
          <span>{reason}</span>
        </div>
      )}

      {/* Key Fields Grid */}
      {detailEntries.length > 0 && (
        <div className="mt-3.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => {
            const isMatched = matchedFields.includes(key);
            const formatted = formatRecordValue(value);
            return (
              <div
                key={key}
                className={`flex items-baseline justify-between gap-3 rounded-lg border px-2.5 py-1.5 text-xs ${
                  isMatched
                    ? "border-white/[0.1] bg-white/[0.035]"
                    : "border-white/[0.04] bg-zinc-950/50"
                }`}
              >
                <span
                  className={`shrink-0 font-mono text-[10px] ${
                    isMatched ? "font-medium text-zinc-300" : "text-zinc-500"
                  }`}
                >
                  {formatFieldLabel(key)}
                </span>
                <span
                  title={formatted}
                  className={`truncate text-right ${
                    value === null
                      ? "italic text-amber-300"
                      : isMatched
                      ? "font-medium text-zinc-100"
                      : "text-zinc-300"
                  }`}
                >
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer: Source + Category + Collapsible Raw JSON */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-zinc-500">
        <div className="flex items-center gap-2">
          <span>{record.source ? record.source : record.category}</span>
          {record.source && record.category && (
            <>
              <span className="text-zinc-700">&middot;</span>
              <span className="text-zinc-500">{record.category}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 font-medium text-zinc-400 transition-colors hover:text-zinc-100 cursor-pointer"
        >
          <span>{showRaw ? "Hide JSON" : "Raw JSON"}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              showRaw ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      <div className="cw-accordion" data-open={showRaw}>
        <div className="cw-accordion-inner">
          <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-zinc-950/95 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
            {JSON.stringify(record, null, 2)}
          </pre>
        </div>
      </div>
    </article>
  );
}

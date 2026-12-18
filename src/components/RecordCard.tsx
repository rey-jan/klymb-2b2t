"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, FileCheck2, FileX2 } from "lucide-react";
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
}

const ROLE_LABELS: Record<DocRole, string> = {
  official_policy: "Official Policy",
  correction: "Correction",
  student_record: "Student Record",
  draft: "Draft",
  noise: "Noise",
};

const RANK_BADGE: Record<VerdictType, string> = {
  eligible: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  ineligible: "bg-rose-500/10 text-rose-300 border-rose-500/25",
  insufficient_info: "bg-amber-500/10 text-amber-300 border-amber-500/25",
};

const REASON_ACCENT: Record<VerdictType, string> = {
  eligible: "border-emerald-500/40",
  ineligible: "border-rose-500/40",
  insufficient_info: "border-amber-500/40",
};

function formatValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "—";
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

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
}: RecordCardProps) {
  const [showRaw, setShowRaw] = useState(false);

  const detailEntries = Object.entries(record).filter(
    ([k]) => !["id", "title", "category", "source"].includes(k)
  );

  if (variant === "dimmed") {
    return (
      <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/35 px-4 py-2.5 opacity-45 transition-opacity duration-200 hover:opacity-75">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileX2 className="h-4 w-4 shrink-0 text-zinc-500" />
            <span className="font-mono text-[11px] text-zinc-400">
              {record.id}
            </span>
            <span className="truncate text-sm text-zinc-300">
              {record.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {role && (
              <span className="rounded-md bg-zinc-800/70 px-2 py-0.5 text-[11px] text-zinc-400">
                {ROLE_LABELS[role]}
              </span>
            )}
            {!role && (
              <span className="rounded-md bg-zinc-800/70 px-2 py-0.5 text-[11px] text-zinc-400">
                {record.category}
              </span>
            )}
            <span className="text-[11px] text-zinc-500">
              {isSuperseded ? "Superseded" : "Filtered out"}
            </span>
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
              aria-label="Toggle raw JSON"
            >
              {showRaw ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {classificationReason && (
          <p className="mt-1.5 pl-6 text-[11px] text-zinc-500">
            {classificationReason}
          </p>
        )}

        {showRaw && (
          <pre className="mt-2.5 overflow-x-auto rounded-lg bg-zinc-950/90 p-3 font-mono text-[11px] text-zinc-400 [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-700/70">
            {JSON.stringify(record, null, 2)}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/65 p-4 transition-colors hover:border-zinc-700/90">
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {rank !== undefined && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${RANK_BADGE[verdict]}`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />#{rank}
            </span>
          )}
          <span className="rounded-md bg-zinc-800/90 px-2 py-0.5 font-mono text-xs text-zinc-300">
            {record.id}
          </span>
          <h4 className="text-sm font-semibold text-zinc-100">{record.title}</h4>
        </div>

        <div className="flex items-center gap-2">
          {role && (
            <span className="rounded-md bg-zinc-800/90 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              {ROLE_LABELS[role]}
            </span>
          )}
          <span className="rounded-md bg-zinc-800/70 px-2 py-0.5 text-[11px] font-medium text-zinc-400">
            {record.category}
          </span>
          {relevanceScore !== undefined && (
            <span className="font-mono text-[11px] text-zinc-400">
              {Math.round(relevanceScore * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Why Cited */}
      {reason && (
        <p
          className={`mt-3 border-l-2 pl-3 text-xs leading-relaxed text-zinc-300 ${REASON_ACCENT[verdict]}`}
        >
          <span className="font-medium text-zinc-100">Why cited: </span>
          {reason}
        </p>
      )}

      {/* Key Fields Grid (borderless, crisp spacing) */}
      {detailEntries.length > 0 && (
        <div className="mt-3.5 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => {
            const isMatched = matchedFields.includes(key);
            return (
              <div
                key={key}
                className="flex items-baseline justify-between gap-3 rounded-md px-2 py-1 text-xs odd:bg-zinc-950/35"
              >
                <span
                  className={`shrink-0 font-mono text-[11px] ${
                    isMatched ? "text-zinc-200 font-medium" : "text-zinc-500"
                  }`}
                >
                  {key}
                </span>
                <span
                  className={`truncate text-right ${
                    value === null
                      ? "italic text-amber-300"
                      : isMatched
                      ? "font-medium text-zinc-100"
                      : "text-zinc-300"
                  }`}
                  title={formatValue(value)}
                >
                  {formatValue(value)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer: Source + Raw JSON Toggle */}
      <div className="mt-3 flex items-center justify-between pt-2 text-[11px] text-zinc-500">
        <span>{record.source ? `Source: ${record.source}` : "JSON Record"}</span>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
        >
          {showRaw ? "Hide Raw JSON" : "View Raw JSON"}
          {showRaw ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {showRaw && (
        <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-950/90 p-3 font-mono text-[11px] text-zinc-300 [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-zinc-700/70">
          {JSON.stringify(record, null, 2)}
        </pre>
      )}
    </div>
  );
}

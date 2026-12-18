"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, FileCheck2, FileX2 } from "lucide-react";
import type { DocumentRecord, VerdictType } from "./types";

interface RecordCardProps {
  record: DocumentRecord;
  variant: "cited" | "dimmed";
  rank?: number;
  verdict?: VerdictType;
  reason?: string;
  matchedFields?: string[];
  relevanceScore?: number;
}

const ACCENT_BORDER: Record<VerdictType, string> = {
  eligible:
    "border-emerald-500/40 bg-zinc-900/90 ring-1 ring-emerald-500/15 shadow-md shadow-emerald-950/20",
  ineligible:
    "border-rose-500/40 bg-zinc-900/90 ring-1 ring-rose-500/15 shadow-md shadow-rose-950/20",
  insufficient_info:
    "border-amber-500/40 bg-zinc-900/90 ring-1 ring-amber-500/15 shadow-md shadow-amber-950/20",
};

const RANK_BADGE: Record<VerdictType, string> = {
  eligible: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  ineligible: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  insufficient_info: "bg-amber-500/15 text-amber-300 border-amber-500/30",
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
}: RecordCardProps) {
  const [showRaw, setShowRaw] = useState(false);

  const detailEntries = Object.entries(record).filter(
    ([k]) => !["id", "title", "category", "source"].includes(k)
  );

  if (variant === "dimmed") {
    return (
      <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-4 py-3 opacity-45 transition-opacity duration-200 hover:opacity-75">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileX2 className="h-4 w-4 shrink-0 text-zinc-500" />
            <span className="rounded border border-zinc-700/70 bg-zinc-800/70 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
              {record.id}
            </span>
            <span className="truncate text-sm font-medium text-zinc-300">
              {record.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 text-[11px] text-zinc-400">
              {record.category}
            </span>
            <span className="rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-[11px] text-zinc-500">
              Filtered out
            </span>
            <button
              type="button"
              onClick={() => setShowRaw((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
            >
              {showRaw ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {showRaw && (
          <pre className="mt-2.5 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 font-mono text-[11px] text-zinc-400">
            {JSON.stringify(record, null, 2)}
          </pre>
        )}
      </div>
    );
  }

  return (
    <div className={`rounded-xl border p-4 transition-all ${ACCENT_BORDER[verdict]}`}>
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
          <span className="rounded-md border border-zinc-700 bg-zinc-800/90 px-2 py-0.5 font-mono text-xs text-zinc-200">
            {record.id}
          </span>
          <h4 className="text-sm font-semibold text-zinc-100">{record.title}</h4>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md border border-zinc-700/70 bg-zinc-800/70 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
            {record.category}
          </span>
          {relevanceScore !== undefined && (
            <span className="rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[11px] text-indigo-300 border border-indigo-500/20">
              {Math.round(relevanceScore * 100)}% match
            </span>
          )}
        </div>
      </div>

      {/* Why Cited */}
      {reason && (
        <p className="mt-2.5 rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-3 py-2 text-xs leading-relaxed text-zinc-300">
          <span className="font-semibold text-zinc-100">Why cited: </span>
          {reason}
        </p>
      )}

      {/* Key Fields Grid */}
      {detailEntries.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => {
            const isMatched = matchedFields.includes(key);
            return (
              <div
                key={key}
                className={`flex items-baseline justify-between gap-2 rounded-md px-2 py-1 text-xs ${
                  isMatched
                    ? "bg-indigo-500/10 border border-indigo-500/20"
                    : "bg-zinc-950/40"
                }`}
              >
                <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                  {key}:
                </span>
                <span
                  className={`truncate text-right font-medium ${
                    value === null
                      ? "text-amber-300 italic"
                      : isMatched
                      ? "text-zinc-100"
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
      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/70 pt-2 text-[11px] text-zinc-500">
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
        <pre className="mt-2 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
          {JSON.stringify(record, null, 2)}
        </pre>
      )}
    </div>
  );
}

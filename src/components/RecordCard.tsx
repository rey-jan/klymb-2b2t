"use client";

import React, { useState } from "react";
import { ChevronDown, FileX2 } from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import { SpotlightCard } from "./SpotlightCard";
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
  isHighlighted?: boolean;
  isDimmedByHover?: boolean;
  onHoverChange?: (id: string | null) => void;
}

const RANK_TEXT: Record<VerdictType, string> = {
  eligible:
    "text-emerald-700 border-emerald-200 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-300",
  ineligible:
    "text-rose-700 border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300",
  insufficient_info:
    "text-amber-800 border-amber-200 bg-amber-50 dark:border-amber-500/35 dark:bg-amber-950/55 dark:text-amber-300",
};

const REASON_ACCENT: Record<VerdictType, string> = {
  eligible:
    "border-emerald-600 bg-emerald-50/55 dark:border-emerald-500 dark:bg-emerald-950/30",
  ineligible:
    "border-rose-600 bg-rose-50/55 dark:border-rose-500 dark:bg-rose-950/30",
  insufficient_info:
    "border-amber-500 bg-amber-50/60 dark:border-amber-400 dark:bg-amber-950/30",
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
  isHighlighted = false,
  isDimmedByHover = false,
  onHoverChange,
}: RecordCardProps) {
  const [showRaw, setShowRaw] = useState(false);

  const authority = inferDocumentAuthority(record, role);
  const detailEntries = Object.entries(record).filter(
    ([k]) => !["id", "title", "category", "source", "text"].includes(k)
  );

  if (variant === "dimmed") {
    const toggle = () => setShowRaw((prev) => !prev);
    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    };

    return (
      <article
        role="button"
        tabIndex={0}
        aria-expanded={showRaw}
        data-doc-id={record.id}
        onClick={toggle}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => onHoverChange?.(record.id)}
        onMouseLeave={() => onHoverChange?.(null)}
        className={`group shrink-0 cursor-pointer rounded-xl border px-4 py-3 text-left transition-[color,background-color,border-color,opacity,transform] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40 ${
          isHighlighted
            ? "border-[#FF4D2D] bg-[var(--accent-soft)] opacity-100 ring-2 ring-[#FF4D2D]/20 shadow-[0_6px_20px_-10px_rgba(255,77,45,0.28)]"
            : isDimmedByHover
            ? "border-[var(--border-hairline)]/90 bg-[var(--surface-subtle)] opacity-40 hover:border-[var(--border-strong)] hover:bg-[var(--surface)] hover:opacity-100"
            : showRaw
            ? "border-[var(--border-strong)] bg-[var(--surface)] opacity-100 shadow-[var(--toolbar-shadow)]"
            : "border-[var(--border-hairline)]/90 bg-[var(--surface-subtle)] opacity-75 hover:border-[var(--border-strong)] hover:bg-[var(--surface)] hover:opacity-100"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <FileX2 className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)] transition-colors group-hover:text-[var(--ink-secondary)]" />
            <span className="shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ink-muted)]">
              {record.id}
            </span>
            <span
              className={`truncate text-[13px] transition-colors ${
                isSuperseded
                  ? "text-[var(--ink-muted)] line-through decoration-[var(--ink-strikethrough)] group-hover:text-[var(--ink-secondary)]"
                  : "text-[var(--ink-secondary)] group-hover:text-[var(--foreground)]"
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
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium line-through decoration-current/70 ${
                isSuperseded
                  ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300"
                  : "border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-muted)]"
              }`}
            >
              {isSuperseded ? "Superseded" : "Ignored"}
            </span>
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors group-hover:bg-[var(--border-hairline)]/70 group-hover:text-[var(--foreground)]"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showRaw ? "rotate-180 text-[var(--foreground)]" : ""
                }`}
              />
            </span>
          </div>
        </div>

        {classificationReason && (
          <p className="mt-1.5 pl-6 text-[11px] leading-relaxed text-[var(--ink-muted)]">
            {classificationReason}
          </p>
        )}

        <div className="cw-accordion" data-open={showRaw}>
          <div className="cw-accordion-inner">
            <div
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="cursor-text"
            >
              <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 font-mono text-[11px] text-[var(--ink-secondary)]">
                {JSON.stringify(record, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <SpotlightCard
      dataDocId={record.id}
      onMouseEnter={() => onHoverChange?.(record.id)}
      onMouseLeave={() => onHoverChange?.(null)}
      className={`rounded-2xl border p-5 transition-[color,background-color,border-color,opacity,transform] duration-200 ${
        isHighlighted
          ? "border-[#FF4D2D] bg-[var(--accent-soft)] opacity-100 ring-2 ring-[#FF4D2D]/20 shadow-[0_12px_30px_-14px_rgba(255,77,45,0.3)] -translate-y-0.5"
          : isDimmedByHover
          ? "border-[var(--border-hairline)] bg-[var(--surface)] opacity-50 shadow-[var(--card-shadow-sm)]"
          : "border-[var(--border-hairline)] bg-[var(--surface)] opacity-100 shadow-[var(--card-shadow-sm)] hover:-translate-y-0.5 hover:border-[var(--foreground)]/30"
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {rank !== undefined && (
            <span
              className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${RANK_TEXT[verdict]}`}
            >
              {String(rank).padStart(2, "0")}
            </span>
          )}
          <span className="shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--background)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--foreground)]">
            {record.id}
          </span>
          <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--foreground)]">
            {record.title}
          </h4>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${authority.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`} />
            {authority.label}
          </span>
          {relevanceScore !== undefined && (
            <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--ink-secondary)]">
              {Math.round(relevanceScore * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Prominent 1-line Why Cited */}
      {reason && (
        <div
          className={`mt-3.5 rounded-r-lg border-l-[3px] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--ink-body)] ${REASON_ACCENT[verdict]}`}
        >
          <span className="font-semibold text-[var(--foreground)]">
            Why cited:{" "}
          </span>
          <span>{reason}</span>
        </div>
      )}

      {/* Key Fields Grid */}
      {detailEntries.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-0 border-t border-[var(--border-soft)] pt-2 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => {
            const isMatched = matchedFields.includes(key);
            const formatted = formatRecordValue(value);
            return (
              <div
                key={key}
                className="flex items-baseline justify-between gap-3 border-b border-[var(--border-subtle)] py-2 text-xs"
              >
                <span
                  className={`shrink-0 font-mono text-[10px] uppercase tracking-wider ${
                    isMatched
                      ? "font-semibold text-[var(--foreground)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  {formatFieldLabel(key)}
                </span>
                <span
                  title={formatted}
                  className={`truncate text-right ${
                    value === null
                      ? "italic text-amber-700 dark:text-amber-400"
                      : isMatched
                      ? "font-semibold text-[var(--foreground)]"
                      : "font-medium text-[var(--ink-body)]"
                  }`}
                >
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--ink-muted)]">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[var(--ink-secondary)]">
            {record.source ? record.source : record.category}
          </span>
          {record.source && record.category && (
            <>
              <span className="text-[var(--border-strong)]">&middot;</span>
              <span>{record.category}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] transition-colors hover:text-[#FF4D2D] cursor-pointer"
        >
          <span>{showRaw ? "Hide JSON" : "Raw JSON"}</span>
          <ChevronDown
            className={`h-3 w-3 transition-transform duration-200 ${
              showRaw ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      <div className="cw-accordion" data-open={showRaw}>
        <div className="cw-accordion-inner">
          <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 font-mono text-[11px] leading-relaxed text-[var(--ink-body)]">
            {JSON.stringify(record, null, 2)}
          </pre>
        </div>
      </div>
    </SpotlightCard>
  );
}

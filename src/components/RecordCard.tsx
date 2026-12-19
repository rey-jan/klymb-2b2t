"use client";

import React, { useState } from "react";
import { ChevronDown, FileX2 } from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
  sanitizeDisplayText,
} from "./authority";
import { SpotlightCard } from "./SpotlightCard";
import type { DocRole, DocumentRecord, VerdictType } from "./types";

interface RecordCardProps {
  record: DocumentRecord;
  allDocuments?: DocumentRecord[];
  variant: "cited" | "dimmed";
  rank?: number;
  verdict?: VerdictType;
  reason?: string;
  matchedFields?: string[];
  role?: DocRole;
  isSuperseded?: boolean;
  classificationReason?: string;
  isHighlighted?: boolean;
  isDimmedByHover?: boolean;
  onHoverChange?: (id: string | null) => void;
}

const RANK_TEXT: Record<VerdictType, string> = {
  eligible:
    "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300",
  ineligible:
    "text-rose-700 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300",
  insufficient_info:
    "text-amber-800 bg-amber-50 dark:bg-amber-950/55 dark:text-amber-300",
};

export function RecordCard({
  record,
  allDocuments,
  variant,
  rank,
  verdict = "eligible",
  reason,
  matchedFields = [],
  role,
  isSuperseded = false,
  classificationReason,
  isHighlighted = false,
  isDimmedByHover = false,
  onHoverChange,
}: RecordCardProps) {
  const [expanded, setExpanded] = useState(false);

  const authority = inferDocumentAuthority(record, role);
  const displayReason = reason ? sanitizeDisplayText(reason, allDocuments) : "";
  const displayClassificationReason = classificationReason
    ? sanitizeDisplayText(classificationReason, allDocuments)
    : "";

  const detailEntries = Object.entries(record).filter(
    ([k]) => !["id", "title", "category", "source", "text"].includes(k)
  );

  const toggle = () => setExpanded((prev) => !prev);
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };

  if (variant === "dimmed") {
    return (
      <article
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-controls={`dimmed-json-${record.id}`}
        data-doc-id={record.id}
        onClick={toggle}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => onHoverChange?.(record.id)}
        onMouseLeave={() => onHoverChange?.(null)}
        className={`group shrink-0 cursor-pointer rounded-xl px-3 py-2.5 text-left transition-opacity duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface-soft)] ${
          isHighlighted
            ? "bg-[var(--accent-soft)] opacity-100 ring-1 ring-[#FF4D2D]"
            : isDimmedByHover
            ? "opacity-45"
            : expanded
            ? "bg-[var(--surface)] opacity-100"
            : "opacity-85 hover:bg-[var(--surface)]/70 hover:opacity-100"
        }`}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <FileX2
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-[var(--ink-subtle)] transition-colors group-hover:text-[var(--ink-secondary)]"
            />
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

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`text-[11px] font-medium ${
                isSuperseded
                  ? "text-rose-700 line-through decoration-current/70 dark:text-rose-300"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {isSuperseded ? "Replaced" : authority.shortLabel}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 motion-reduce:transition-none ${
                expanded ? "rotate-180 text-[var(--foreground)]" : ""
              }`}
            />
          </div>
        </div>

        {displayClassificationReason && expanded && (
          <p className="mt-1.5 pl-5.5 text-[12px] leading-relaxed text-[var(--ink-muted)]">
            {displayClassificationReason}
          </p>
        )}

        <div
          id={`dimmed-json-${record.id}`}
          className="cw-accordion"
          data-open={expanded}
        >
          <div className="cw-accordion-inner">
            <div
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-2.5 cursor-text border-t border-[var(--border-soft)] pt-2.5"
            >
              {typeof record.text === "string" && record.text.trim() && (
                <p className="mb-2 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {record.text.trim()}
                </p>
              )}
              {(record.source || record.category) && (
                <p className="mb-2 text-[11px] text-[var(--ink-muted)]">
                  {[record.source, record.category].filter(Boolean).join(" · ")}
                </p>
              )}
              {detailEntries.length > 0 && (
                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                  {detailEntries.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] py-1.5 text-[11.5px]"
                    >
                      <span className="shrink-0 text-[11px] capitalize text-[var(--ink-muted)]">
                        {formatFieldLabel(key)}
                      </span>
                      <span
                        title={formatRecordValue(value)}
                        className="truncate text-right font-medium text-[var(--ink-body)]"
                      >
                        {formatRecordValue(value)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <SpotlightCard
      role="button"
      tabIndex={0}
      ariaExpanded={expanded}
      dataDocId={record.id}
      onClick={toggle}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => onHoverChange?.(record.id)}
      onMouseLeave={() => onHoverChange?.(null)}
      className={`group cursor-pointer rounded-xl border px-4 py-3 text-left transition-opacity duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface)] ${
        isHighlighted
          ? "border-[#FF4D2D] bg-[var(--accent-soft)] opacity-100"
          : isDimmedByHover
          ? "border-[var(--border-hairline)] bg-[var(--background)]/70 opacity-50"
          : expanded
          ? "border-[var(--border-strong)] bg-[var(--surface)] opacity-100"
          : "border-[var(--border-hairline)] bg-[var(--background)]/60 opacity-100 hover:border-[var(--foreground)]/25 hover:bg-[var(--surface)]"
      }`}
    >
      {/* Collapsed row: focused on title + one simple tag (+ rank dot) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {rank !== undefined && (
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${RANK_TEXT[verdict]}`}
            >
              {rank}
            </span>
          )}
          <h4 className="truncate text-[13.5px] font-medium leading-snug tracking-[-0.01em] text-[var(--foreground)]">
            {record.title}
          </h4>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`}
            />
            <span className="hidden sm:inline">{authority.shortLabel}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 motion-reduce:transition-none group-hover:text-[var(--foreground)] ${
              expanded ? "rotate-180 text-[var(--foreground)]" : ""
            }`}
          />
        </div>
      </div>

      {/* Expandable details: why it mattered + key fields + source */}
      <div
        id={`cited-details-${record.id}`}
        className="cw-accordion"
        data-open={expanded}
      >
        <div className="cw-accordion-inner">
          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-3 cursor-text border-t border-[var(--border-soft)] pt-3"
          >
            {displayReason && (
              <p className="mb-2.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
                {displayReason}
              </p>
            )}

            {typeof record.text === "string" && record.text.trim().length > 0 && (
              <p className="mb-3 rounded-lg bg-[var(--surface-subtle)] px-3 py-2 text-[12px] leading-relaxed text-[var(--ink-body)]">
                {record.text.trim()}
              </p>
            )}

            {/* Key Fields Grid */}
            {detailEntries.length > 0 && (
              <div className="grid grid-cols-1 gap-x-5 sm:grid-cols-2">
                {detailEntries.map(([key, value]) => {
                  const isMatched = matchedFields.includes(key);
                  const formatted = formatRecordValue(value);
                  return (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-3 border-b border-[var(--border-subtle)] py-1.5 text-[12px]"
                    >
                      <span
                        className={`shrink-0 text-[11px] capitalize ${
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

            {(record.source || record.category) && (
              <p className="mt-2.5 text-[11px] text-[var(--ink-muted)]">
                {[record.source, record.category].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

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
  animationDelayMs?: number;
}

const RANK_TEXT: Record<VerdictType, string> = {
  eligible: "text-emerald-700 border-emerald-200 bg-emerald-50",
  ineligible: "text-rose-700 border-rose-200 bg-rose-50",
  insufficient_info: "text-amber-800 border-amber-200 bg-amber-50",
};

const REASON_ACCENT: Record<VerdictType, string> = {
  eligible: "border-emerald-600 bg-emerald-50/55",
  ineligible: "border-rose-600 bg-rose-50/55",
  insufficient_info: "border-amber-500 bg-amber-50/60",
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
        onClick={toggle}
        onKeyDown={handleKeyDown}
        className={`group shrink-0 cursor-pointer rounded-xl border px-4 py-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40 ${
          showRaw
            ? "border-[#CFCCC3] bg-[#FFFFFF] opacity-100 shadow-[0_4px_14px_-10px_rgba(17,17,17,0.12)]"
            : "border-[#E4E2DC]/90 bg-[#FAF9F6] opacity-70 hover:border-[#CFCCC3] hover:bg-[#FFFFFF] hover:opacity-100"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <FileX2 className="h-3.5 w-3.5 shrink-0 text-[#9A968E] transition-colors group-hover:text-[#52504B]" />
            <span className="shrink-0 rounded border border-[#E4E2DC] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#78746C]">
              {record.id}
            </span>
            <span
              className={`truncate text-[13px] transition-colors ${
                isSuperseded
                  ? "text-[#78746C] line-through decoration-[#A8A49B] group-hover:text-[#52504B]"
                  : "text-[#52504B] group-hover:text-[#111111]"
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
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-[#E4E2DC] bg-[#FFFFFF] text-[#78746C]"
              }`}
            >
              {isSuperseded ? "Superseded" : "Ignored"}
            </span>
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#78746C] transition-colors group-hover:bg-[#E4E2DC]/60 group-hover:text-[#111111]"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showRaw ? "rotate-180 text-[#111111]" : ""
                }`}
              />
            </span>
          </div>
        </div>

        {classificationReason && (
          <p className="mt-1.5 pl-6 text-[11px] leading-relaxed text-[#78746C]">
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
              <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] p-3 font-mono text-[11px] text-[#52504B]">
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
      style={{ animationDelay: `${animationDelayMs}ms` }}
      className="cw-animate-verdict rounded-2xl border border-[#E4E2DC] bg-[#FFFFFF] p-5 shadow-[0_8px_24px_-18px_rgba(17,17,17,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111111]/30"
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
          <span className="shrink-0 rounded-md border border-[#E4E2DC] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#111111]">
            {record.id}
          </span>
          <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-[#111111]">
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
            <span className="rounded-full border border-[#E4E2DC] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#52504B]">
              {Math.round(relevanceScore * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Prominent 1-line Why Cited */}
      {reason && (
        <div
          className={`mt-3.5 rounded-r-lg border-l-[3px] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#3D3B37] ${REASON_ACCENT[verdict]}`}
        >
          <span className="font-semibold text-[#111111]">Why cited: </span>
          <span>{reason}</span>
        </div>
      )}

      {/* Key Fields Grid */}
      {detailEntries.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-0 border-t border-[#ECEAE4] pt-2 sm:grid-cols-2">
          {detailEntries.map(([key, value]) => {
            const isMatched = matchedFields.includes(key);
            const formatted = formatRecordValue(value);
            return (
              <div
                key={key}
                className="flex items-baseline justify-between gap-3 border-b border-[#F2F0EA] py-2 text-xs"
              >
                <span
                  className={`shrink-0 font-mono text-[10px] uppercase tracking-wider ${
                    isMatched ? "font-semibold text-[#111111]" : "text-[#78746C]"
                  }`}
                >
                  {formatFieldLabel(key)}
                </span>
                <span
                  title={formatted}
                  className={`truncate text-right ${
                    value === null
                      ? "italic text-amber-700"
                      : isMatched
                      ? "font-semibold text-[#111111]"
                      : "font-medium text-[#3D3B37]"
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#78746C]">
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#52504B]">
            {record.source ? record.source : record.category}
          </span>
          {record.source && record.category && (
            <>
              <span className="text-[#CFCCC3]">&middot;</span>
              <span>{record.category}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52504B] transition-colors hover:text-[#FF4D2D] cursor-pointer"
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
          <pre className="cw-scroll mt-2.5 overflow-x-auto rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] p-3.5 font-mono text-[11px] leading-relaxed text-[#3D3B37]">
            {JSON.stringify(record, null, 2)}
          </pre>
        </div>
      </div>
    </SpotlightCard>
  );
}

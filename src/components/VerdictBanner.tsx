"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { sanitizeDisplayText } from "./authority";
import type { AnalysisResult, DocumentRecord, VerdictType } from "./types";

export interface JointCheckInfo {
  kind: "students" | "companies" | "both";
  studentCount: number;
  companyCount: number;
}

interface VerdictBannerProps {
  result: AnalysisResult;
  allDocuments?: DocumentRecord[];
  isStale?: boolean;
  jointCheck?: JointCheckInfo | null;
}

const VERDICT_CONFIG: Record<
  VerdictType,
  {
    badgeLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    containerClass: string;
    badgeClass: string;
    accentTop: string;
  }
> = {
  eligible: {
    badgeLabel: "Eligible",
    icon: CheckCircle2,
    containerClass:
      "border-emerald-200/90 bg-[var(--surface)] dark:border-emerald-500/30",
    badgeClass:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-300",
    accentTop: "bg-emerald-600 dark:bg-emerald-500",
  },
  ineligible: {
    badgeLabel: "Ineligible",
    icon: ShieldAlert,
    containerClass:
      "border-rose-200/90 bg-[var(--surface)] dark:border-rose-500/30",
    badgeClass:
      "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300",
    accentTop: "bg-rose-600 dark:bg-rose-500",
  },
  insufficient_info: {
    badgeLabel: "Needs more info",
    icon: AlertTriangle,
    containerClass:
      "border-amber-200/90 bg-[var(--surface)] dark:border-amber-500/30",
    badgeClass:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/55 dark:text-amber-300",
    accentTop: "bg-amber-500 dark:bg-amber-400",
  },
};

export function VerdictBanner({
  result,
  allDocuments,
  isStale = false,
  jointCheck = null,
}: VerdictBannerProps) {
  const cfg = VERDICT_CONFIG[result.verdict] ?? VERDICT_CONFIG.insufficient_info;
  const Icon = cfg.icon;

  const citedCount = result.citedProofs.length;
  const filteredCount = result.filteredRecords.length;
  const displaySummary = sanitizeDisplayText(result.summary, allDocuments);

  const sourceIndicator = result.isMockFallback
    ? {
        label: "Fallback",
        dot: "bg-amber-500 dark:bg-amber-400",
        text: "text-amber-800 dark:text-amber-300",
      }
    : result.sourceMode === "api"
    ? {
        label: "Live",
        dot: "bg-emerald-500 dark:bg-emerald-400",
        text: "text-emerald-800 dark:text-emerald-300",
      }
    : {
        label: "Preview",
        dot: "bg-[var(--ink-muted)]",
        text: "text-[var(--ink-muted)]",
      };

  return (
    <div
      className={`cw-glow relative overflow-hidden rounded-2xl border px-5 py-4 transition-all duration-200 sm:px-6 sm:py-5 ${
        isStale
          ? "border-[var(--border-hairline)] bg-[var(--surface)]/80 opacity-80"
          : cfg.containerClass
      }`}
    >
      {/* Crisp semantic top rule (muted when changes are pending) */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[3px] transition-colors duration-200 ${
          isStale ? "bg-[var(--border-strong)]" : cfg.accentTop
        }`}
      />

      {jointCheck && !isStale && (
        <div
          role="note"
          className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300/90 bg-amber-50/90 px-3 py-2 text-[12px] leading-snug text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/55 dark:text-amber-100"
        >
          <span className="mt-0.5 shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900 dark:bg-amber-400/20 dark:text-amber-200">
            Joint check
          </span>
          <span>
            {jointCheck.kind === "both"
              ? `Joint verdict across multiple students (${jointCheck.studentCount}) and companies (${jointCheck.companyCount}) — combined result can hide who passed. Use a quick-switch pill above to check each separately.`
              : jointCheck.kind === "companies"
              ? `Joint verdict across multiple companies (${jointCheck.companyCount}) — combined result can hide which role matched. Use a quick-switch pill above to check each separately.`
              : `Joint verdict across multiple students (${jointCheck.studentCount}) — combined result can hide who passed. Use a quick-switch pill above to check each separately.`}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {isStale ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)]">
              <RefreshCw aria-hidden="true" className="h-3 w-3 text-[#FF4D2D]" />
              Updated — click Check Answer to re-run
            </span>
          ) : (
            <>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${cfg.badgeClass}`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {cfg.badgeLabel}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${sourceIndicator.text}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${sourceIndicator.dot}`}
                />
                {sourceIndicator.label}
              </span>
            </>
          )}
        </div>

        <p className="text-[12px] tabular-nums text-[var(--ink-muted)]">
          {isStale ? (
            <span>Previous run</span>
          ) : (
            <>
              Based on{" "}
              <span className="font-medium text-[var(--foreground)]">
                {citedCount} {citedCount === 1 ? "item" : "items"}
              </span>
              {filteredCount > 0 ? ` · ${filteredCount} set aside` : ""}
            </>
          )}
        </p>
      </div>

      <h3
        className={`mt-3 text-xl font-semibold tracking-[-0.025em] sm:text-[22px] ${
          isStale ? "text-[var(--ink-secondary)]" : "text-[var(--foreground)]"
        }`}
      >
        {result.headline}
      </h3>
      <p className="mt-1.5 max-w-[62ch] text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
        {displaySummary}
      </p>

      {result.missingInfo && result.missingInfo.length > 0 && !isStale && (
        <div className="mt-3 border-t border-amber-200/80 pt-3 dark:border-amber-500/25">
          <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-300">
            Missing details
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
            {(() => {
              const seen = new Map<string, number>();
              return result.missingInfo.map((item) => {
                const count = (seen.get(item) ?? 0) + 1;
                seen.set(item, count);
                const key = count === 1 ? item : `${item}__${count}`;
                return <li key={key}>{sanitizeDisplayText(item, allDocuments)}</li>;
              });
            })()}
          </ul>
        </div>
      )}
    </div>
  );
}

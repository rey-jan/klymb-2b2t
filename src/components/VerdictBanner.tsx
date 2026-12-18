"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ShieldAlert,
} from "lucide-react";
import type { AnalysisResult, VerdictType } from "./types";

interface VerdictBannerProps {
  result: AnalysisResult;
}

const VERDICT_CONFIG: Record<
  VerdictType,
  {
    badgeLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    containerClass: string;
    badgeClass: string;
    barClass: string;
    accentTop: string;
  }
> = {
  eligible: {
    badgeLabel: "ELIGIBLE",
    icon: CheckCircle2,
    containerClass: "border-emerald-200/90 bg-[#FFFFFF]",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
    barClass: "bg-emerald-600",
    accentTop: "bg-emerald-600",
  },
  ineligible: {
    badgeLabel: "INELIGIBLE",
    icon: ShieldAlert,
    containerClass: "border-rose-200/90 bg-[#FFFFFF]",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-800",
    barClass: "bg-rose-600",
    accentTop: "bg-rose-600",
  },
  insufficient_info: {
    badgeLabel: "INSUFFICIENT INFO",
    icon: AlertTriangle,
    containerClass: "border-amber-200/90 bg-[#FFFFFF]",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-900",
    barClass: "bg-amber-500",
    accentTop: "bg-amber-500",
  },
};

export function VerdictBanner({ result }: VerdictBannerProps) {
  const cfg = VERDICT_CONFIG[result.verdict];
  const Icon = cfg.icon;

  const citedCount = result.citedProofs.length;
  const filteredCount = result.filteredRecords.length;
  const total = Math.max(1, citedCount + filteredCount);
  const citedPercent = Math.round((citedCount / total) * 100);

  const sourcePill = result.isMockFallback
    ? {
        label: "Mock Fallback",
        cls: "border-amber-300 bg-amber-50 text-amber-800",
      }
    : result.sourceMode === "api"
    ? {
        label: "Live API",
        cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
      }
    : {
        label: "Sample Preview",
        cls: "border-[#E4E2DC] bg-[#F6F5F1] text-[#52504B]",
      };

  return (
    <div
      className={`cw-animate-verdict relative overflow-hidden rounded-2xl border p-6 shadow-[0_14px_40px_-24px_rgba(17,17,17,0.14)] sm:p-7 ${cfg.containerClass}`}
    >
      {/* Crisp semantic top rule */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[3px] ${cfg.accentTop}`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono text-[11px] font-bold tracking-[0.08em] uppercase ${cfg.badgeClass}`}
          >
            <Icon className="h-3.5 w-3.5" />
            {cfg.badgeLabel}
          </span>

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${sourcePill.cls}`}
          >
            {sourcePill.label}
          </span>

          {result.modelUsed && result.sourceMode === "api" && (
            <span className="hidden items-center gap-1 rounded-full border border-[#E4E2DC] bg-[#F6F5F1] px-2.5 py-1 font-mono text-[10px] text-[#52504B] sm:inline-flex">
              <Cpu className="h-3 w-3 text-[#78746C]" />
              {result.modelUsed}
            </span>
          )}
        </div>

        {/* Signal vs Noise Ratio */}
        <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#78746C]">
          <span className="tabular-nums">
            <strong className="font-semibold text-[#111111]">
              {citedCount}
            </strong>{" "}
            cited /{" "}
            <strong className="font-medium text-[#52504B]">
              {filteredCount}
            </strong>{" "}
            filtered
          </span>
          <div
            aria-label={`${citedPercent}% cited proof`}
            className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#EFEDE7] sm:block"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${cfg.barClass}`}
              style={{ width: `${citedPercent}%` }}
            />
          </div>
        </div>
      </div>

      <h3 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-[#111111] sm:text-[26px]">
        {result.headline}
      </h3>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#52504B]">
        {result.summary}
      </p>

      {result.missingInfo && result.missingInfo.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-amber-900">
            Missing / Unverified Data
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-900/85">
            {result.missingInfo.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

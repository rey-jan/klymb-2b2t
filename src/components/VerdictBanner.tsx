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
    iconClass: string;
    glowClass: string;
    barClass: string;
  }
> = {
  eligible: {
    badgeLabel: "ELIGIBLE",
    icon: CheckCircle2,
    containerClass:
      "border-emerald-500/25 bg-gradient-to-br from-emerald-950/35 via-[#0d0e12] to-[#0b0b0f]",
    badgeClass:
      "border-emerald-400/35 bg-emerald-500/[0.14] text-emerald-200",
    iconClass: "text-emerald-400",
    glowClass: "bg-emerald-500/[0.08]",
    barClass: "bg-emerald-400",
  },
  ineligible: {
    badgeLabel: "INELIGIBLE",
    icon: ShieldAlert,
    containerClass:
      "border-rose-500/25 bg-gradient-to-br from-rose-950/35 via-[#0d0e12] to-[#0b0b0f]",
    badgeClass: "border-rose-400/35 bg-rose-500/[0.14] text-rose-200",
    iconClass: "text-rose-400",
    glowClass: "bg-rose-500/[0.08]",
    barClass: "bg-rose-400",
  },
  insufficient_info: {
    badgeLabel: "INSUFFICIENT INFO",
    icon: AlertTriangle,
    containerClass:
      "border-amber-500/25 bg-gradient-to-br from-amber-950/30 via-[#0d0e12] to-[#0b0b0f]",
    badgeClass: "border-amber-400/35 bg-amber-500/[0.14] text-amber-200",
    iconClass: "text-amber-400",
    glowClass: "bg-amber-500/[0.08]",
    barClass: "bg-amber-400",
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
        cls: "border-amber-500/25 bg-amber-500/[0.08] text-amber-300",
      }
    : result.sourceMode === "api"
    ? {
        label: "Live API",
        cls: "border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300",
      }
    : {
        label: "Sample Preview",
        cls: "border-white/[0.1] bg-white/[0.04] text-zinc-400",
      };

  return (
    <div
      className={`cw-animate-verdict relative overflow-hidden rounded-2xl border p-5 sm:p-6 cw-glass-panel ${cfg.containerClass}`}
    >
      {/* Subtle ambient corner glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl ${cfg.glowClass}`}
      />

      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold tracking-wider uppercase ${cfg.badgeClass}`}
          >
            <Icon className={`h-3.5 w-3.5 ${cfg.iconClass}`} />
            {cfg.badgeLabel}
          </span>

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${sourcePill.cls}`}
          >
            {sourcePill.label}
          </span>

          {result.modelUsed && result.sourceMode === "api" && (
            <span className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline-flex">
              <Cpu className="h-3 w-3 text-zinc-500" />
              {result.modelUsed}
            </span>
          )}
        </div>

        {/* Visual Signal vs Noise ratio */}
        <div className="flex items-center gap-2.5 text-[11px] text-zinc-400">
          <span className="tabular-nums">
            <strong className="font-semibold text-zinc-100">
              {citedCount}
            </strong>{" "}
            proof &middot;{" "}
            <strong className="font-medium text-zinc-400">
              {filteredCount}
            </strong>{" "}
            filtered
          </span>
          <div
            aria-label={`${citedPercent}% cited proof`}
            className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.08] sm:block"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${cfg.barClass}`}
              style={{ width: `${citedPercent}%` }}
            />
          </div>
        </div>
      </div>

      <h3 className="relative mt-4 text-xl font-semibold tracking-tight text-zinc-50">
        {result.headline}
      </h3>
      <p className="relative mt-1.5 text-sm leading-relaxed text-zinc-300">
        {result.summary}
      </p>

      {result.missingInfo && result.missingInfo.length > 0 && (
        <div className="relative mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-4 py-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
            Missing / Unverified Data
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-200/90">
            {result.missingInfo.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

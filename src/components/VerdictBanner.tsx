"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Filter,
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
  }
> = {
  eligible: {
    badgeLabel: "ELIGIBLE",
    icon: CheckCircle2,
    containerClass:
      "border-emerald-500/30 bg-gradient-to-br from-emerald-950/50 via-zinc-900/90 to-zinc-900/90",
    badgeClass:
      "border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-sm shadow-emerald-950/60",
    iconClass: "text-emerald-400",
  },
  ineligible: {
    badgeLabel: "INELIGIBLE",
    icon: ShieldAlert,
    containerClass:
      "border-rose-500/30 bg-gradient-to-br from-rose-950/50 via-zinc-900/90 to-zinc-900/90",
    badgeClass:
      "border-rose-400/40 bg-rose-500/15 text-rose-300 shadow-sm shadow-rose-950/60",
    iconClass: "text-rose-400",
  },
  insufficient_info: {
    badgeLabel: "INSUFFICIENT INFO",
    icon: AlertTriangle,
    containerClass:
      "border-amber-500/30 bg-gradient-to-br from-amber-950/40 via-zinc-900/90 to-zinc-900/90",
    badgeClass:
      "border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-sm shadow-amber-950/60",
    iconClass: "text-amber-400",
  },
};

export function VerdictBanner({ result }: VerdictBannerProps) {
  const cfg = VERDICT_CONFIG[result.verdict];
  const Icon = cfg.icon;

  return (
    <div
      className={`rounded-2xl border p-5 shadow-lg shadow-black/25 ${cfg.containerClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-bold tracking-wider uppercase ${cfg.badgeClass}`}
        >
          <Icon className={`h-4 w-4 ${cfg.iconClass}`} />
          {cfg.badgeLabel}
        </span>

        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1">
            <Filter className="h-3.5 w-3.5 text-indigo-400" />
            <span>
              <strong className="text-zinc-100">{result.citedProofs.length}</strong>{" "}
              cited &middot;{" "}
              <strong className="text-zinc-400">
                {result.filteredRecords.length}
              </strong>{" "}
              filtered out
            </span>
          </span>
        </div>
      </div>

      <h3 className="mt-3.5 text-lg font-semibold text-zinc-100">
        {result.headline}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
        {result.summary}
      </p>

      {result.missingInfo && result.missingInfo.length > 0 && (
        <div className="mt-3.5 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5">
          <p className="text-xs font-semibold tracking-wide text-amber-300 uppercase">
            Missing / Unverified Data
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-200/90">
            {result.missingInfo.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

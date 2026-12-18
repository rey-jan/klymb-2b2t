"use client";

import React from "react";
import { Shield } from "lucide-react";

interface NavbarProps {
  sourceMode: "api" | "mock" | "sample" | undefined;
  isMockFallback?: boolean;
  isAnalyzing: boolean;
}

export function Navbar({
  sourceMode,
  isMockFallback,
  isAnalyzing,
}: NavbarProps) {
  const status = isAnalyzing
    ? {
        label: "Analyzing",
        dot: "bg-sky-400 cw-animate-pulse-soft",
        cls: "border-sky-500/25 bg-sky-500/[0.08] text-sky-300",
      }
    : isMockFallback
    ? {
        label: "Mock Fallback",
        dot: "bg-amber-400",
        cls: "border-amber-500/25 bg-amber-500/[0.08] text-amber-300",
      }
    : sourceMode === "api"
    ? {
        label: "Live API",
        dot: "bg-emerald-400 cw-animate-pulse-soft",
        cls: "border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300",
      }
    : {
        label: "Ready",
        dot: "bg-emerald-400 cw-animate-pulse-soft",
        cls: "border-white/[0.1] bg-white/[0.04] text-zinc-300",
      };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#050507]/75 backdrop-blur-xl supports-[backdrop-filter]:bg-[#050507]/60">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="#top"
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)] transition-transform duration-200 group-hover:scale-105">
            <Shield className="h-4 w-4 text-zinc-100" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-zinc-100">
            Context War
          </span>
        </a>

        {/* Center/Right Nav */}
        <nav className="flex items-center gap-2.5 sm:gap-4">
          <a
            href="#workbench"
            className="hidden text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 md:inline-flex"
          >
            Workbench
          </a>
          <a
            href="#how-it-works"
            className="text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100"
          >
            How It Works
          </a>

          <span className="hidden h-4 w-px bg-white/[0.09] sm:inline-block" />

          {/* Live Status Pill */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider transition-colors ${status.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            <span>{status.label}</span>
          </span>

          {/* Team 2B2T Badge */}
          <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300 sm:inline-flex">
            <span className="text-zinc-500">by</span>
            <span className="font-semibold tracking-tight text-zinc-100">
              Team 2B2T
            </span>
          </span>
        </nav>
      </div>
    </header>
  );
}

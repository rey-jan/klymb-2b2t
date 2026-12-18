"use client";

import React from "react";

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
        dot: "bg-[#FF4D2D] cw-animate-pulse-dot",
        text: "text-[#111111]",
      }
    : isMockFallback
    ? {
        label: "Mock Fallback",
        dot: "bg-amber-500",
        text: "text-amber-800",
      }
    : sourceMode === "api"
    ? {
        label: "Live API",
        dot: "bg-emerald-600 cw-animate-pulse-dot",
        text: "text-emerald-800",
      }
    : {
        label: "Ready",
        dot: "bg-emerald-600 cw-animate-pulse-dot",
        text: "text-[#52504B]",
      };

  const scrollTo = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-40 px-4 sm:px-6">
      <div className="pointer-events-auto mx-auto flex h-13 max-w-[1160px] items-center justify-between gap-4 rounded-full border border-[#E4E2DC] bg-[#FFFFFF]/88 px-3.5 py-1.5 shadow-[0_8px_30px_-14px_rgba(17,17,17,0.12)] backdrop-blur-xl sm:px-5">
        {/* Brand */}
        <a
          href="#top"
          onClick={scrollTo("top")}
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111111] font-mono text-[10px] font-semibold tracking-tighter text-[#F6F5F1] transition-colors duration-200 group-hover:bg-[#FF4D2D]">
            CW
          </span>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
            Context War
          </span>
        </a>

        {/* Anchor Links + Status */}
        <nav className="flex items-center gap-2 sm:gap-5">
          <a
            href="#workbench"
            onClick={scrollTo("workbench")}
            className="hidden text-[13px] font-medium text-[#52504B] transition-colors hover:text-[#111111] md:inline-flex"
          >
            Workbench
          </a>
          <a
            href="#how-it-works"
            onClick={scrollTo("how-it-works")}
            className="hidden text-[13px] font-medium text-[#52504B] transition-colors hover:text-[#111111] sm:inline-flex"
          >
            How It Works
          </a>

          <span className="hidden h-4 w-px bg-[#E4E2DC] sm:inline-block" />

          {/* Live Status Dot */}
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider ${status.text}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            <span className="hidden sm:inline">{status.label}</span>
          </span>

          {/* Team 2B2T Pill */}
          <span className="inline-flex items-center rounded-full border border-[#E4E2DC] bg-[#F6F5F1] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#111111] uppercase">
            Team 2B2T
          </span>
        </nav>
      </div>
    </header>
  );
}

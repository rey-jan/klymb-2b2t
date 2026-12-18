"use client";

import React from "react";
import { ArrowDownRight, Braces, FileCheck2, ShieldCheck } from "lucide-react";

export function HeroSection() {
  const scrollToWorkbench = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById("workbench");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-white/[0.06]"
    >
      {/* Subtle Grid + Soft Ambient Glow */}
      <div
        aria-hidden="true"
        className="cw-bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,#000_35%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(120,130,255,0.12),rgba(16,185,129,0.04)_45%,transparent_72%)] blur-3xl"
      />

      <div className="relative mx-auto flex max-w-[1040px] flex-col items-center px-4 pb-16 pt-16 text-center sm:px-6 sm:pb-24 sm:pt-24">
        {/* Eyebrow Pill */}
        <div className="cw-animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 text-xs text-zinc-300 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="font-medium tracking-tight">
            Klymb AI Hackathon &middot; Context War
          </span>
        </div>

        {/* Display Headline */}
        <h1 className="cw-animate-fade-up cw-delay-1 mt-6 max-w-3xl bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-transparent sm:text-6xl">
          Signal over noise for placement eligibility.
        </h1>

        {/* 1-Line Value Prop */}
        <p className="cw-animate-fade-up cw-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
          Resolve conflicting policies, suppress superseded drafts, and return
          exact eligibility verdicts backed by 1–5 verifiable citations.
        </p>

        {/* CTA Row */}
        <div className="cw-animate-fade-up cw-delay-3 mt-8 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#workbench"
            onClick={scrollToWorkbench}
            className="group inline-flex items-center gap-2 rounded-full bg-zinc-100 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.2)_inset] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_12px_32px_-8px_rgba(255,255,255,0.25)] active:translate-y-0"
          >
            <span>Open Live Workbench</span>
            <ArrowDownRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
          </a>

          <a
            href="#how-it-works"
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.02] px-5 py-2.5 text-sm font-medium text-zinc-300 transition-all duration-200 hover:border-white/[0.2] hover:bg-white/[0.06] hover:text-white"
          >
            How It Works
          </a>
        </div>

        {/* Minimal Proof Strip */}
        <div className="cw-animate-fade-up cw-delay-4 mt-12 grid w-full max-w-2xl grid-cols-1 divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-[#0a0a0e]/70 backdrop-blur-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-center justify-center gap-2.5 px-4 py-3.5 text-xs text-zinc-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400/90" />
            <span>
              <strong className="font-semibold text-zinc-200">Authority</strong>{" "}
              precedence
            </span>
          </div>
          <div className="flex items-center justify-center gap-2.5 px-4 py-3.5 text-xs text-zinc-400">
            <FileCheck2 className="h-4 w-4 shrink-0 text-sky-400/90" />
            <span>
              <strong className="font-semibold tabular-nums text-zinc-200">
                1–5
              </strong>{" "}
              minimal citations
            </span>
          </div>
          <div className="flex items-center justify-center gap-2.5 px-4 py-3.5 text-xs text-zinc-400">
            <Braces className="h-4 w-4 shrink-0 text-indigo-400/90" />
            <span>
              <strong className="font-semibold text-zinc-200">Strict</strong>{" "}
              grader JSON
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

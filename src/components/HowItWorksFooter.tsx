"use client";

import React from "react";
import { ArrowRight, Braces, FileCheck2, Shield, Scale } from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Authority & Precedence",
    description:
      "Ranks official policies, registrar records, and final corrections above stale drafts and irrelevant campus noise.",
    icon: Scale,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    number: "02",
    title: "Minimal 1–5 Citations",
    description:
      "Selects only the decisive 1 to 5 proof documents required to justify the verdict—nothing padded, nothing superseded.",
    icon: FileCheck2,
    accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    number: "03",
    title: "Strict Grader JSON",
    description:
      "Outputs a clean, schema-validated { decision, evidence } payload alongside human-readable explanations for judges.",
    icon: Braces,
    accent: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  },
];

export function HowItWorksFooter() {
  return (
    <>
      {/* How It Works Strip */}
      <section
        id="how-it-works"
        className="scroll-mt-20 border-t border-white/[0.06] bg-[#07070a]"
      >
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mb-8 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-zinc-500">
                Pipeline
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-100">
                How It Works
              </h2>
            </div>
            <p className="max-w-md text-sm text-zinc-400">
              Three deterministic stages turn messy, contradictory placement
              pools into auditable decisions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="group relative flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c0c11]/80 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[#101016] cw-glass-panel"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${step.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-zinc-600 transition-colors group-hover:text-zinc-400">
                        {step.number}
                      </span>
                    </div>

                    <h3 className="mt-5 text-base font-semibold tracking-tight text-zinc-100">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {step.description}
                    </p>
                  </div>

                  {index < STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-3.5 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.1] bg-[#09090d] text-zinc-500 md:flex"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-white/[0.06] bg-[#050507]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-zinc-400">
            <Shield className="h-3.5 w-3.5 text-zinc-500" />
            <span className="font-medium text-zinc-200">Team 2B2T</span>
            <span className="text-zinc-600">&middot;</span>
            <span>Klymb AI Hackathon</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-zinc-500">
            <span className="font-mono">POST /api/context-war/analyze</span>
          </div>
        </div>
      </footer>
    </>
  );
}

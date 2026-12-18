"use client";

import React from "react";
import { ScrollReveal } from "./ScrollReveal";
import { SpotlightCard } from "./SpotlightCard";

const STEPS = [
  {
    number: "01",
    tag: "Precedence",
    title: "Authority & Conflict Resolution",
    description:
      "Ranks official policies, registrar records, and final corrections above stale drafts, emails, and irrelevant campus noise.",
  },
  {
    number: "02",
    tag: "F1 Scored",
    title: "Minimal 1–5 Citations",
    description:
      "Selects only the decisive 1 to 5 proof records needed to verify eligibility—never padding with superseded or redundant docs.",
  },
  {
    number: "03",
    tag: "Schema",
    title: "Strict Grader JSON",
    description:
      "Returns a clean { decision, evidence } payload ready for automated evaluation alongside readable explanations for judges.",
  },
];

export function HowItWorksFooter() {
  return (
    <>
      <section
        id="how-it-works"
        className="scroll-mt-24 border-t border-[#E4E2DC] bg-[#FFFFFF]"
      >
        <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 sm:py-24 lg:px-10">
          {/* Section header */}
          <div className="mb-12 grid grid-cols-1 items-end gap-6 border-b border-[#E4E2DC] pb-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <ScrollReveal variant="unmask">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FF4D2D]">
                  Methodology
                </p>
              </ScrollReveal>
              <ScrollReveal variant="unmask" delay={80}>
                <h2 className="mt-2 text-4xl font-semibold tracking-[-0.035em] text-[#111111] sm:text-5xl">
                  How It Works
                </h2>
              </ScrollReveal>
            </div>
            <ScrollReveal delay={140} className="md:col-span-5 md:text-right">
              <p className="text-[15px] leading-relaxed text-[#52504B] md:ml-auto md:max-w-sm">
                Three structured steps turn noisy, conflicting placement records
                into clear, auditable verdicts.
              </p>
            </ScrollReveal>
          </div>

          {/* 3-column numbered editorial breakdown */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <ScrollReveal key={step.number} delay={index * 90}>
                <SpotlightCard
                  as="div"
                  className="group flex h-full flex-col justify-between rounded-2xl border border-[#E4E2DC] bg-[#F6F5F1] p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#111111]/30 hover:bg-[#FFFFFF]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 border-b border-[#E4E2DC] pb-5">
                      <span className="font-mono text-5xl font-light tracking-[-0.06em] text-[#111111] transition-colors duration-200 group-hover:text-[#FF4D2D]">
                        {step.number}
                      </span>
                      <span className="rounded-full border border-[#DCD9D0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#52504B]">
                        {step.tag}
                      </span>
                    </div>

                    <h3 className="mt-6 text-xl font-semibold tracking-[-0.02em] text-[#111111]">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#52504B]">
                      {step.description}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center gap-2">
                    <span className="h-px flex-1 bg-[#DCD9D0] transition-colors duration-200 group-hover:bg-[#FF4D2D]/50" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#111111] transition-colors duration-200 group-hover:bg-[#FF4D2D]" />
                  </div>
                </SpotlightCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Editorial Footer */}
      <footer className="border-t border-[#E4E2DC] bg-[#F6F5F1]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#52504B] sm:flex-row sm:px-6 lg:px-10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] font-mono text-[9px] font-semibold text-[#F6F5F1]">
              CW
            </span>
            <span className="font-semibold text-[#111111]">Team 2B2T</span>
            <span className="text-[#CFCCC3]">&middot;</span>
            <span>Klymb AI Hackathon</span>
          </div>

          <div className="flex items-center gap-4 font-mono text-[11px] text-[#78746C]">
            <span>POST /api/context-war/analyze</span>
          </div>
        </div>
      </footer>
    </>
  );
}

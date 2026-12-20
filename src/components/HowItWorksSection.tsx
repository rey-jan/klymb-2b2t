"use client";

import React from "react";
import { Check, FileStack, Filter } from "lucide-react";
import { ScrollReveal } from "./ScrollReveal";
import { SpotlightCard } from "./SpotlightCard";

function StepPreviewGather() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex min-h-24 select-none flex-col justify-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-subtle)] p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-medium text-[var(--foreground)]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500 dark:bg-sky-400" />
          Students
        </span>
        <span className="h-2 w-14 rounded-full bg-sky-500/20 dark:bg-sky-400/20" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-medium text-[var(--foreground)]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
          Companies &amp; Rules
        </span>
        <span className="h-2 w-11 rounded-full bg-amber-500/20 dark:bg-amber-400/20" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-medium text-[var(--ink-muted)]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink-strikethrough)]" />
          Other
        </span>
        <span className="h-2 w-9 rounded-full bg-[var(--foreground)]/10" />
      </div>
    </div>
  );
}

function StepPreviewFilter() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex min-h-24 select-none flex-col justify-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-subtle)] p-3.5"
    >
      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--border-hairline)] px-2.5 py-1.5 opacity-60">
        <span className="text-[11px] text-[var(--ink-muted)] line-through decoration-[var(--ink-strikethrough)]">
          Outdated draft
        </span>
        <span className="text-[10px] font-medium text-[var(--ink-muted)]">
          Set aside
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FF4D2D]/35 bg-[var(--surface)] px-2.5 py-1.5">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--foreground)]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D2D]" />
          Verified update
        </span>
        <span className="text-[10px] font-semibold text-[var(--accent-text)]">
          Cited
        </span>
      </div>
    </div>
  );
}

function StepPreviewProof() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex min-h-24 select-none flex-col justify-center gap-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-subtle)] p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50/90 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-300">
          <Check className="h-2.5 w-2.5" />
          Eligible
        </span>
        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
          1–5 docs
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-medium text-[var(--ink-muted)]">
          Cited proof:
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-900 dark:bg-sky-400/15 dark:text-sky-200">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500 dark:bg-sky-400" />
          Student doc
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
          Company rule
        </span>
      </div>
    </div>
  );
}

const STEPS = [
  {
    number: "01",
    title: "Drop it in one pile",
    description:
      "Add student records, company rules, and extra notices together — messy or clean.",
    icon: FileStack,
    preview: StepPreviewGather,
  },
  {
    number: "02",
    title: "Catch what counts",
    description:
      "Spot conflicts, trust newer official fixes, and ignore rumors or outdated drafts.",
    icon: Filter,
    preview: StepPreviewFilter,
  },
  {
    number: "03",
    title: "Return exact proof",
    description:
      "Get Eligible, Ineligible, or Needs more info backed only by the 1–5 docs that prove it.",
    icon: Check,
    preview: StepPreviewProof,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-8 border-b border-[var(--border-hairline)] bg-[var(--surface)]"
    >
      <div className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="mb-12 grid grid-cols-1 items-end gap-5 md:mb-14 md:grid-cols-12">
          <div className="md:col-span-7">
            <ScrollReveal variant="unmask">
              <h2
                id="how-it-works-heading"
                className="text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)] sm:text-5xl"
              >
                How It Works
              </h2>
            </ScrollReveal>
          </div>
          <ScrollReveal delay={100} className="md:col-span-5 md:text-right">
            <p className="max-w-[38ch] text-[15px] leading-relaxed text-[var(--ink-secondary)] md:ml-auto">
              From messy campus files to one clear answer you can trust.
            </p>
          </ScrollReveal>
        </div>

        <ol className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-7">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const Preview = step.preview;

            return (
              <li key={step.number} className="h-full">
                <ScrollReveal delay={index * 90} className="h-full">
                  <SpotlightCard
                    as="div"
                    className="group flex h-full flex-col justify-between gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--background)] p-6 transition-colors duration-200 hover:border-[var(--foreground)]/25 sm:p-7"
                  >
                    <div className="flex flex-col gap-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-2xl font-light tracking-[-0.04em] tabular-nums text-[var(--ink-muted)] transition-colors duration-200 group-hover:text-[#FF4D2D]">
                          {step.number}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--foreground)]"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>

                      <Preview />

                      <div>
                        <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                          {step.title}
                        </h3>
                        <p className="mt-2 max-w-[34ch] text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

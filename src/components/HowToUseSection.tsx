"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  FileUp,
  Keyboard,
  MousePointerClick,
  ScanSearch,
} from "lucide-react";
import { ScrollReveal } from "./ScrollReveal";
import { SpotlightCard } from "./SpotlightCard";

const GUIDE_CARDS = [
  {
    step: "1",
    title: "Pick a case or twist",
    description:
      "Start with a sample, flip a twist toggle to muddy the pile, or upload your own .json / .txt file.",
    icon: FileUp,
  },
  {
    step: "2",
    title: "Scan & analyze",
    description:
      "Scan the emails and rules (click any card to peek at its full details) and hit Check Answer.",
    icon: ScanSearch,
  },
  {
    step: "3",
    title: "Trace the proof",
    description:
      "Hover any proof card on the right to trace it back to the original document on the left, or flip to the clean JSON output tab.",
    icon: MousePointerClick,
  },
];

const SHORTCUTS = [
  { keys: "Ctrl / ⌘ + Enter", label: "Check Answer" },
  { keys: "1 / 2 / 3", label: "Switch sample case" },
  { keys: "J", label: "Toggle clean JSON tab" },
];

export function HowToUseSection() {
  const [tipsOpen, setTipsOpen] = useState(false);

  return (
    <section
      id="how-to-use"
      aria-labelledby="how-to-use-heading"
      className="scroll-mt-8 border-b border-[var(--border-hairline)] bg-[var(--background)]"
    >
      <div className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-24 lg:px-12">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <ScrollReveal variant="unmask">
            <h2
              id="how-to-use-heading"
              className="text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)] sm:text-4xl"
            >
              How to Use
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={80}>
            <p className="max-w-[38ch] text-[14.5px] leading-relaxed text-[var(--ink-secondary)] sm:text-right">
              Three quick moves before you jump into the workbench below.
            </p>
          </ScrollReveal>
        </div>

        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
          {GUIDE_CARDS.map((card, index) => {
            const Icon = card.icon;
            return (
              <li key={card.step} className="h-full">
                <ScrollReveal delay={index * 90} className="h-full">
                  <SpotlightCard
                    as="div"
                    className="group flex h-full flex-col gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]/85 p-6 transition-colors duration-200 hover:border-[var(--foreground)]/25 hover:bg-[var(--surface)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--background)] font-mono text-xs font-semibold tabular-nums text-[var(--foreground)] transition-colors duration-200 group-hover:border-[#FF4D2D]/45 group-hover:text-[#FF4D2D]">
                        {card.step}
                      </span>
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 text-[var(--accent-text)]"
                      />
                    </div>

                    <div>
                      <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--foreground)]">
                        {card.title}
                      </h3>
                      <p className="mt-1.5 max-w-[36ch] text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                        {card.description}
                      </p>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              </li>
            );
          })}
        </ol>

        {/* Compact collapsible helper cue for optional tips & keyboard shortcuts */}
        <ScrollReveal delay={180} className="mt-6">
          <div className="inline-flex max-w-full flex-col items-start">
            <button
              type="button"
              aria-expanded={tipsOpen}
              aria-controls="workbench-tips-panel"
              onClick={() => setTipsOpen((prev) => !prev)}
              className="cw-glow cw-glow-sm inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] cursor-pointer"
            >
              <Keyboard aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Optional tips &amp; shortcuts</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none ${
                  tipsOpen ? "rotate-180 text-[var(--foreground)]" : ""
                }`}
              />
            </button>

            <div
              id="workbench-tips-panel"
              className="cw-accordion w-full"
              data-open={tipsOpen}
            >
              <div className="cw-accordion-inner">
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
                  {SHORTCUTS.map((item) => (
                    <div key={item.keys} className="flex items-center gap-2">
                      <kbd className="rounded-md border border-[var(--border-pill)] bg-[var(--background)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--foreground)]">
                        {item.keys}
                      </kbd>
                      <span>{item.label}</span>
                    </div>
                  ))}
                  <span className="hidden h-3.5 w-px bg-[var(--border-hairline)] sm:inline-block" />
                  <span className="text-[var(--ink-muted)]">
                    Tip: pull the hanging cord at the top right down to flip
                    between light and dark themes.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

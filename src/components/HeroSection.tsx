"use client";

import React, { useRef } from "react";
import { ArrowDown } from "lucide-react";
import { HeroDotField } from "./HeroDotField";
import { MagneticButton } from "./MagneticButton";
import { smoothScrollTo } from "./SmoothScroll";

export function HeroSection() {
  const heroRef = useRef<HTMLElement | null>(null);

  const handleScrollTo =
    (id: string, offset = 0) =>
    (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
      smoothScrollTo(id, offset);
    };

  return (
    <section
      ref={heroRef}
      id="top"
      aria-labelledby="hero-heading"
      className="relative flex min-h-[78vh] items-center overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--background)] py-12 opacity-100 lg:max-h-[820px] lg:py-16"
    >
      {/* Subtle architectural drafting lines (strictly behind hero content) */}
      <div
        aria-hidden="true"
        className="cw-editorial-grid pointer-events-none absolute inset-0 z-0 [mask-image:radial-gradient(ellipse_80%_68%_at_50%_40%,#000_30%,transparent_100%)]"
      />

      {/* Full-bleed interactive dot field aligned to the 64px hero grid intersections */}
      <HeroDotField heroRef={heroRef} />

      {/* Left-aligned Hero Copy (open right side stays clear for pull-cord & dot field) */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 opacity-100 lg:px-10">
        <div className="max-w-2xl opacity-100">
          <h1
            id="hero-heading"
            className="text-5xl font-bold leading-[1.03] tracking-[-0.04em] text-[#111110] dark:text-[#F5F3EE] sm:text-6xl lg:text-[4.5rem] xl:text-[5rem]"
          >
            <span className="block">Eligibility checks,</span>
            <span className="block">
              backed by{" "}
              <span className="text-[#EA580C] dark:text-[#FF5A36]">
                proof.
              </span>
            </span>
          </h1>

          <p className="mt-6 max-w-[46ch] text-[16.5px] leading-relaxed text-[#3f3f46] dark:text-neutral-300 sm:text-[18px]">
            Drop student records, company rules, and last-minute updates. It
            filters out outdated drafts and points to the exact files behind
            every verdict.
          </p>

          <div className="mt-8 flex items-center">
            <MagneticButton
              href="#workbench"
              onClick={handleScrollTo("workbench", -16)}
              dataCursor="OPEN"
              className="cw-glow cw-glow-inverse group inline-flex items-center gap-2.5 rounded-full bg-[#111110] px-7 py-3.5 text-[14.5px] font-semibold text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,0.38)] transition-colors duration-200 hover:bg-[#EA580C] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] dark:bg-[#F5F3EE] dark:text-[#111110] dark:shadow-[0_14px_32px_-12px_rgba(0,0,0,0.65)] dark:hover:bg-[#FF5A36] dark:hover:text-[#141210]"
            >
              <span>Open Workbench</span>
              <ArrowDown
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-200 motion-reduce:transition-none group-hover:translate-y-0.5"
              />
            </MagneticButton>
          </div>
        </div>
      </div>
    </section>
  );
}

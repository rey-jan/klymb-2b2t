"use client";

import React, { useEffect, useRef } from "react";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import { MagneticButton } from "./MagneticButton";
import { smoothScrollTo } from "./SmoothScroll";

export function HeroSection() {
  const headlineRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let rafId = 0;
    let lastClamped = -1;

    const resetParallax = () => {
      if (headlineRef.current) {
        headlineRef.current.style.transform = "";
        headlineRef.current.style.opacity = "";
      }
      lastClamped = -1;
    };

    const updateParallax = () => {
      if (reducedMotion.matches) {
        resetParallax();
        rafId = 0;
        return;
      }
      const y = window.scrollY || 0;
      const clamped = Math.min(y, 900);

      if (headlineRef.current && clamped !== lastClamped) {
        lastClamped = clamped;
        const translateY = clamped * 0.14;
        const scale = Math.max(0.92, 1 - clamped * 0.0001);
        const opacity = Math.max(0.25, 1 - clamped / 760);
        headlineRef.current.style.transform = `translate3d(0, ${translateY.toFixed(
          2
        )}px, 0) scale(${scale.toFixed(4)})`;
        headlineRef.current.style.opacity = opacity.toFixed(3);
      }

      rafId = 0;
    };

    const onScroll = () => {
      if (reducedMotion.matches) return;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        resetParallax();
      } else {
        updateParallax();
      }
    };

    if (!reducedMotion.matches) {
      updateParallax();
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    reducedMotion.addEventListener("change", onMotionChange);
    return () => {
      window.removeEventListener("scroll", onScroll);
      reducedMotion.removeEventListener("change", onMotionChange);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleScrollTo = (id: string) => (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    smoothScrollTo(id);
  };

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative flex min-h-[82svh] flex-col justify-center overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--background)] sm:min-h-[88svh]"
    >
      {/* Subtle architectural drafting lines */}
      <div
        aria-hidden="true"
        className="cw-editorial-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_68%_at_50%_40%,#000_30%,transparent_100%)]"
      />

      {/* Main Editorial Centerpiece */}
      <div className="relative mx-auto flex w-full max-w-[1320px] flex-col justify-center px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        {/* Scroll-linked Oversized Headline */}
        <div ref={headlineRef} className="origin-left will-change-transform">
          <h1
            id="hero-heading"
            className="max-w-[1060px] text-[clamp(2.55rem,9vw,8.1rem)] font-semibold leading-[0.94] tracking-[-0.048em] text-[var(--foreground)]"
          >
            <span className="block overflow-hidden pb-1">
              <span className="cw-hero-unmask block">Cut the noise</span>
            </span>
            <span className="block overflow-hidden pb-2">
              <span className="cw-hero-unmask cw-delay-1 block">
                Cite the <span className="text-[#FF4D2D]">proof.</span>
              </span>
            </span>
          </h1>
        </div>

        {/* Calm plain-English pitch + CTAs */}
        <div className="cw-animate-fade-up cw-delay-2 mt-12 grid grid-cols-1 items-end gap-8 md:mt-16 md:grid-cols-12">
          <p className="max-w-[54ch] text-lg leading-relaxed text-[var(--ink-secondary)] sm:text-xl md:col-span-7">
            Give it a question and a pile of mixed campus documents, and it
            returns one clear answer backed only by the records that prove it.
          </p>

          <div className="flex flex-wrap items-center gap-3 md:col-span-5 md:justify-end">
            <MagneticButton
              href="#workbench"
              onClick={handleScrollTo("workbench")}
              dataCursor="OPEN"
              className="cw-glow cw-glow-inverse group inline-flex items-center gap-2.5 rounded-full bg-[var(--inverse-bg)] px-6 py-3.5 text-sm font-semibold text-[var(--inverse-fg)] shadow-[var(--btn-shadow)] transition-colors duration-200 hover:bg-[var(--accent-hover)] hover:text-white dark:hover:text-[#141210] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            >
              <span>Check Eligibility</span>
              <ArrowDownRight
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-200 motion-reduce:transition-none group-hover:translate-x-0.5 group-hover:translate-y-0.5"
              />
            </MagneticButton>

            <MagneticButton
              href="#how-it-works"
              onClick={handleScrollTo("how-it-works")}
              strength={0.18}
              className="cw-glow inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dashed)] bg-[var(--surface)]/80 px-5 py-3.5 text-sm font-medium text-[var(--foreground)] transition-colors duration-200 hover:border-[var(--foreground)] hover:bg-[var(--surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            >
              <span>How It Works</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </MagneticButton>
          </div>
        </div>
      </div>
    </section>
  );
}

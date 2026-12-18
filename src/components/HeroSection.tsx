"use client";

import React, { useEffect, useRef } from "react";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

const TICKER_ITEMS = [
  "FINAL > DRAFT",
  "OFFICIAL CORRECTION",
  "1–5 CITATIONS",
  "F1 SCORED",
  "NOISE SUPPRESSED",
  "STRICT JSON",
];

export function HeroSection() {
  const headlineRef = useRef<HTMLDivElement | null>(null);
  const tickerParallaxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    if (reducedMotion.matches) return;

    let rafId = 0;

    const updateParallax = () => {
      const y = window.scrollY || 0;
      const clamped = Math.min(y, 900);

      if (headlineRef.current) {
        const translateY = clamped * 0.14;
        const scale = Math.max(0.92, 1 - clamped * 0.0001);
        const opacity = Math.max(0.25, 1 - clamped / 760);
        headlineRef.current.style.transform = `translate3d(0, ${translateY.toFixed(
          2
        )}px, 0) scale(${scale.toFixed(4)})`;
        headlineRef.current.style.opacity = opacity.toFixed(3);
      }

      if (tickerParallaxRef.current) {
        const shiftX = -clamped * 0.18;
        tickerParallaxRef.current.style.transform = `translate3d(${shiftX.toFixed(
          2
        )}px, 0, 0)`;
      }

      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollTo = (id: string) => (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section
      id="top"
      className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden border-b border-[#E4E2DC] bg-[#F6F5F1] pt-24"
    >
      {/* Subtle architectural drafting lines */}
      <div
        aria-hidden="true"
        className="cw-editorial-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_68%_at_50%_40%,#000_30%,transparent_100%)]"
      />

      {/* Main Editorial Centerpiece */}
      <div className="relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-10">
        {/* Top meta row */}
        <div className="cw-animate-fade-up mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E2DC] pb-4">
          <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#52504B]">
            <span className="h-2 w-2 rounded-full bg-[#FF4D2D]" />
            <span>Klymb AI Hackathon</span>
            <span className="text-[#CFCCC3]">/</span>
            <span>Eligibility Verification Engine</span>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#78746C]">
            Ed. 01 — 2026
          </span>
        </div>

        {/* Scroll-linked Oversized Headline */}
        <div ref={headlineRef} className="origin-left will-change-transform">
          <h1 className="max-w-[1100px] text-[clamp(3.3rem,9.2vw,8.25rem)] font-semibold leading-[0.94] tracking-[-0.048em] text-[#111111]">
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

        {/* Asymmetric editorial pitch + CTAs */}
        <div className="cw-animate-fade-up cw-delay-2 mt-10 grid grid-cols-1 items-end gap-8 md:grid-cols-12 md:mt-14">
          <p className="max-w-xl text-lg leading-relaxed text-[#52504B] sm:text-xl md:col-span-7">
            Resolve conflicting placement policies, suppress superseded drafts,
            and output auditable verdicts backed by 1–5 minimal citations.
          </p>

          <div className="flex flex-wrap items-center gap-3 md:col-span-5 md:justify-end">
            <MagneticButton
              href="#workbench"
              onClick={scrollTo("workbench")}
              dataCursor="OPEN"
              className="group inline-flex items-center gap-2.5 rounded-full bg-[#111111] px-6 py-3.5 text-sm font-semibold text-[#F6F5F1] shadow-[0_14px_30px_-12px_rgba(17,17,17,0.35)] transition-colors duration-200 hover:bg-[#FF4D2D]"
            >
              <span>Launch Workbench</span>
              <ArrowDownRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </MagneticButton>

            <MagneticButton
              href="#how-it-works"
              onClick={scrollTo("how-it-works")}
              strength={0.18}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D1C8] bg-[#FFFFFF]/70 px-5 py-3.5 text-sm font-medium text-[#111111] transition-colors duration-200 hover:border-[#111111] hover:bg-[#FFFFFF]"
            >
              <span>How It Works</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* Bottom Rules Marquee Ticker Strip */}
      <div className="relative overflow-hidden border-t border-[#E4E2DC] bg-[#FFFFFF] py-3.5">
        <div ref={tickerParallaxRef} className="will-change-transform">
          <div className="cw-marquee-track">
            {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map(
              (item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="flex items-center gap-6 pr-6 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#111111]"
                >
                  <span>{item}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D2D]" />
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: "fade-up" | "unmask" | "scale";
  once?: boolean;
}

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
  variant = "fade-up",
  once = true,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        typeof IntersectionObserver === "undefined")
    ) {
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  if (variant === "unmask") {
    return (
      <div ref={ref} className={`overflow-hidden ${className}`}>
        <div
          className="cw-scroll-reveal will-change-transform"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible
              ? "translate3d(0, 0, 0)"
              : "translate3d(0, 105%, 0)",
            transition: `transform 0.78s cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, opacity 0.55s ease ${delay}ms`,
          }}
        >
          {children}
        </div>
      </div>
    );
  }

  const hiddenTransform =
    variant === "scale"
      ? "translate3d(0, 16px, 0) scale(0.97)"
      : "translate3d(0, 22px, 0)";

  return (
    <div
      ref={ref}
      className={`cw-scroll-reveal will-change-transform ${className}`}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translate3d(0, 0, 0) scale(1)" : hiddenTransform,
        transition: `transform 0.72s cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, opacity 0.6s ease ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

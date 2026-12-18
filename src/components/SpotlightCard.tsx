"use client";

import React, { useRef } from "react";

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  as?: "article" | "div";
  style?: React.CSSProperties;
}

export function SpotlightCard({
  children,
  className = "",
  as = "article",
  style,
}: SpotlightCardProps) {
  const ref = useRef<HTMLElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  if (as === "div") {
    return (
      <div
        ref={(node) => {
          ref.current = node;
        }}
        onMouseMove={handleMouseMove}
        style={style}
        className={`cw-spotlight ${className}`}
      >
        {children}
      </div>
    );
  }

  return (
    <article
      ref={(node) => {
        ref.current = node;
      }}
      onMouseMove={handleMouseMove}
      style={style}
      className={`cw-spotlight ${className}`}
    >
      {children}
    </article>
  );
}

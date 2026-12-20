"use client";

import React, { useRef } from "react";

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  as?: "article" | "div";
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (e: React.MouseEvent<HTMLElement>) => void;
  onDragEnter?: (e: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLElement>) => void;
  onDragLeave?: (e: React.DragEvent<HTMLElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLElement>) => void;
  role?: string;
  tabIndex?: number;
  ariaExpanded?: boolean;
  ariaLabel?: string;
  dataDocId?: string;
  dataCursor?: string;
}

export function SpotlightCard({
  children,
  className = "",
  as = "article",
  style,
  onClick,
  onKeyDown,
  onMouseEnter,
  onMouseLeave,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  role,
  tabIndex,
  ariaExpanded,
  ariaLabel,
  dataDocId,
  dataCursor,
}: SpotlightCardProps) {
  const ref = useRef<HTMLElement | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (
      typeof window !== "undefined" &&
      (!window.matchMedia("(pointer: fine)").matches ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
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
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={onClick}
        onKeyDown={onKeyDown}
        role={role}
        tabIndex={tabIndex}
        aria-expanded={ariaExpanded}
        aria-label={ariaLabel}
        data-doc-id={dataDocId}
        data-cursor={dataCursor}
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
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={role}
      tabIndex={tabIndex}
      aria-expanded={ariaExpanded}
      aria-label={ariaLabel}
      data-doc-id={dataDocId}
      data-cursor={dataCursor}
      style={style}
      className={`cw-spotlight ${className}`}
    >
      {children}
    </article>
  );
}

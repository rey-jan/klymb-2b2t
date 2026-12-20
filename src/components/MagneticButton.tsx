"use client";

import React, { useEffect, useRef } from "react";

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
  dataCursor?: string;
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  title?: string;
  role?: string;
  ariaSelected?: boolean;
  ariaPressed?: boolean;
  ariaDisabled?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
}

export function MagneticButton({
  children,
  className = "",
  strength = 0.24,
  dataCursor,
  href,
  onClick,
  disabled = false,
  type = "button",
  title,
  role,
  ariaSelected,
  ariaPressed,
  ariaDisabled,
  ariaLabel,
  ariaDescribedBy,
}: MagneticButtonProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (disabled && ref.current) {
      ref.current.style.transition = "transform 0.2s ease";
      ref.current.style.transform = "translate3d(0, 0, 0)";
    }
  }, [disabled]);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (disabled) return;
    if (
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !window.matchMedia("(pointer: fine)").matches)
    ) {
      return;
    }

    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;

    const maxOffset = 10;
    const cx = Math.max(-maxOffset, Math.min(maxOffset, dx));
    const cy = Math.max(-maxOffset, Math.min(maxOffset, dy));

    el.style.transition = "transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
  };

  const handleMouseLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = "transform 0.45s cubic-bezier(0.22, 1.3, 0.36, 1)";
    el.style.transform = "translate3d(0, 0, 0)";
  };

  if (href) {
    return (
      <a
        ref={(node) => {
          ref.current = node;
        }}
        href={href}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        data-cursor={dataCursor}
        title={title}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        className={`will-change-transform ${className}`}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      ref={(node) => {
        ref.current = node;
      }}
      type={type}
      disabled={disabled}
      role={role}
      aria-selected={ariaSelected}
      aria-pressed={ariaPressed}
      aria-disabled={ariaDisabled || undefined}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      data-cursor={dataCursor}
      title={title}
      className={`will-change-transform ${className}`}
    >
      {children}
    </button>
  );
}

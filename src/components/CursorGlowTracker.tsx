"use client";

import { useEffect } from "react";

/**
 * Delegated pointer tracker that updates `--mx` and `--my` CSS variables
 * on any hovered `.cw-glow` or `.cw-spotlight` surface (cards, buttons, chips,
 * inputs, modals, dropzones) without React re-renders per mousemove.
 * Never attaches glow to `body` or the outer page background.
 */
export function CursorGlowTracker() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let rafId = 0;
    let pendingX = 0;
    let pendingY = 0;
    let pendingTarget: Element | null = null;

    const flush = () => {
      rafId = 0;
      let node: Element | null = pendingTarget;
      let depth = 0;
      while (node && depth < 10) {
        if (
          node instanceof HTMLElement &&
          (node.classList.contains("cw-glow") ||
            node.classList.contains("cw-spotlight"))
        ) {
          const rect = node.getBoundingClientRect();
          node.style.setProperty(
            "--mx",
            `${(pendingX - rect.left).toFixed(1)}px`
          );
          node.style.setProperty(
            "--my",
            `${(pendingY - rect.top).toFixed(1)}px`
          );
        }
        node = node.parentElement;
        depth += 1;
      }
    };

    const cancelPending = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      pendingTarget = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (!finePointer.matches || reducedMotion.matches) return;
      if (!(e.target instanceof Element)) return;

      pendingX = e.clientX;
      pendingY = e.clientY;
      pendingTarget = e.target;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointercancel", cancelPending, { passive: true });
    document.addEventListener("mouseleave", cancelPending);
    window.addEventListener("blur", cancelPending);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointercancel", cancelPending);
      document.removeEventListener("mouseleave", cancelPending);
      window.removeEventListener("blur", cancelPending);
      cancelPending();
    };
  }, []);

  return null;
}

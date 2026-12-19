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

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (!finePointer.matches || reducedMotion.matches) return;

      const target = e.target;
      if (!(target instanceof Element)) return;

      let node: Element | null = target;
      let depth = 0;
      while (node && depth < 12) {
        if (
          node instanceof HTMLElement &&
          (node.classList.contains("cw-glow") ||
            node.classList.contains("cw-spotlight"))
        ) {
          const rect = node.getBoundingClientRect();
          node.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
          node.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
        }
        node = node.parentElement;
        depth += 1;
      }
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return null;
}

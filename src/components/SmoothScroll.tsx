"use client";

import { useEffect } from "react";

type ScrollTarget = number | string | HTMLElement;

interface SmoothScrollController {
  scrollTo: (target: ScrollTarget, offset?: number) => void;
}

let activeController: SmoothScrollController | null = null;

export function smoothScrollTo(target: ScrollTarget, offset = 0) {
  if (typeof window === "undefined") return;

  const resolveY = (): number => {
    if (typeof target === "number") return target;
    const el =
      typeof target === "string"
        ? document.getElementById(target.replace(/^#/, ""))
        : target;
    if (!el) return window.scrollY;
    const rect = el.getBoundingClientRect();
    return rect.top + window.scrollY + offset;
  };

  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const y = Math.max(0, Math.min(maxScroll, resolveY()));

  if (
    activeController &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    activeController.scrollTo(y);
  } else {
    window.scrollTo({ top: y, behavior: "auto" });
  }
}

function findScrollableAncestor(
  target: EventTarget | null,
  deltaY: number
): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;

  while (node && node !== document.body && node !== document.documentElement) {
    const isScrollableCandidate =
      node.tagName === "TEXTAREA" ||
      node.hasAttribute("data-smooth-scroll-bypass") ||
      (() => {
        const style = window.getComputedStyle(node);
        return (
          style.overflowY === "auto" ||
          style.overflowY === "scroll" ||
          style.overflowY === "overlay"
        );
      })();

    if (isScrollableCandidate) {
      const hasOverflow = node.scrollHeight > node.clientHeight + 1;
      if (hasOverflow) {
        // Always let explicit bypass containers (like Context Pool) own the wheel
        // so CSS overscroll-behavior: contain prevents accidental page scrolling.
        if (node.hasAttribute("data-smooth-scroll-bypass")) {
          return node;
        }
        const canScrollUp = deltaY < 0 && node.scrollTop > 0.5;
        const canScrollDown =
          deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 0.5;
        if (canScrollUp || canScrollDown) {
          return node;
        }
      }
    }

    node = node.parentElement;
  }

  return null;
}

export function SmoothScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId = 0;
    let isAnimating = false;

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const clampTarget = (value: number) =>
      Math.max(0, Math.min(getMaxScroll(), value));

    const tick = () => {
      const diff = targetY - currentY;

      if (Math.abs(diff) < 0.35) {
        currentY = targetY;
        window.scrollTo(0, currentY);
        isAnimating = false;
        rafId = 0;
        return;
      }

      currentY += diff * 0.1;
      window.scrollTo(0, currentY);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!isAnimating) {
        isAnimating = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const controller: SmoothScrollController = {
      scrollTo: (dest) => {
        if (!isAnimating) {
          currentY = window.scrollY;
        }
        targetY = clampTarget(typeof dest === "number" ? dest : window.scrollY);
        startLoop();
      },
    };
    activeController = controller;

    const onWheel = (e: WheelEvent) => {
      // Allow browser zoom / horizontal swipes / modified clicks
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaY) < 0.1) return;

      // Normalize delta across wheel modes (pixel, line, page)
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= window.innerHeight;

      // Let inner scrollable containers handle wheel events natively first
      if (findScrollableAncestor(e.target, delta)) {
        return;
      }

      e.preventDefault();

      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      targetY = clampTarget(targetY + delta);
      startLoop();
    };

    const onNativeScroll = () => {
      // Sync positions when scroll originates from scrollbar drag, keyboard, or touch
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(e.key)
      ) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        isAnimating = false;
      }
    };

    const onResize = () => {
      targetY = clampTarget(targetY);
      currentY = clampTarget(currentY);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (activeController === controller) {
        activeController = null;
      }
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return null;
}

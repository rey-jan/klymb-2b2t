"use client";

import React, { useEffect, useRef } from "react";

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!dot || !ring || !label) return;

    let enabled = finePointer.matches && !reducedMotion.matches;
    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let hovering = false;
    let pressed = false;
    let cordDragging = false;
    let currentLabel = "";
    let lastStateKey = "";
    let dotDirty = false;
    let hitDirty = false;
    let lastTarget: HTMLElement | null = null;
    let prevHitTarget: HTMLElement | null = null;
    let lastDotScale = 1;
    let rafId = 0;

    if (enabled) {
      document.body.classList.add("cw-custom-cursor");
    }

    const formatCursorLabel = (raw: string): string => {
      const trimmed = raw.trim();
      const lower = trimmed.toLowerCase();
      if (lower === "upload") return "Upload";
      if (lower === "add docs") return "Add docs";
      return trimmed.toUpperCase();
    };

    const isSoftAccentLabel = (text: string): boolean =>
      text === "Upload" || text === "Add docs";

    const isWideLabel = (text: string): boolean =>
      isSoftAccentLabel(text) || text.length > 5 || text.includes(" ");

    const resolveInteractive = (el: HTMLElement | null): HTMLElement | null => {
      const candidate = el?.closest<HTMLElement>(
        "a, button, [role='tab'], [data-cursor], input[type='range'], input[type='checkbox']"
      );
      if (!candidate) return null;
      if (candidate.matches(":disabled")) return null;
      return candidate;
    };

    const isEditableTextField = (el: HTMLElement | null): boolean => {
      const field = el?.closest<HTMLElement>(
        "input:not([type='range']):not([type='checkbox']), textarea, [contenteditable='true'], [contenteditable='']"
      );
      if (!field) return false;
      if (field.getAttribute("aria-disabled") === "true") return false;
      if (field.matches(":disabled, [readonly]")) return false;
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement
      ) {
        if (field.disabled || field.readOnly) return false;
      }
      return true;
    };

    const updateLabel = (text: string) => {
      if (text === currentLabel) return;
      currentLabel = text;
      if (text === "Add docs") {
        label.replaceChildren("Add", document.createElement("br"), "docs");
      } else {
        label.textContent = text;
      }
      label.style.opacity = text ? "1" : "0";
      label.style.transform = text
        ? pressed
          ? "scale(0.92)"
          : "scale(1)"
        : "scale(0.8)";
    };

    const syncVisualState = () => {
      const hasLabel = Boolean(currentLabel);
      const isFlipped = currentLabel === "FLIP!";
      const isSoftAccent = isSoftAccentLabel(currentLabel) && !cordDragging;
      const isWide = isWideLabel(currentLabel) && !cordDragging;
      const stateKey = `${pressed ? 1 : 0}-${hovering ? 1 : 0}-${
        hasLabel ? 1 : 0
      }-${cordDragging ? 1 : 0}-${isFlipped ? 1 : 0}-${isSoftAccent ? 1 : 0}-${
        isWide ? 1 : 0
      }`;
      if (stateKey === lastStateKey) return;
      lastStateKey = stateKey;

      const size = cordDragging
        ? isFlipped
          ? 44
          : 34
        : isWide
        ? pressed
          ? 45
          : 50
        : hasLabel
        ? pressed
          ? 38
          : 42
        : pressed
        ? 20
        : hovering
        ? 34
        : 24;

      ring.style.width = `${size}px`;
      ring.style.height = `${size}px`;

      if (hasLabel) {
        label.style.transform = pressed ? "scale(0.92)" : "scale(1)";
      }

      if (isSoftAccent) {
        ring.style.backgroundColor = "var(--cursor-upload-bg)";
        ring.style.borderColor = "var(--cursor-upload-border)";
        ring.style.borderWidth = "1.5px";
        label.style.color = "var(--cursor-upload-label)";
        label.style.fontFamily =
          "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif";
        label.style.fontSize = "8.5px";
        label.style.letterSpacing = "0.02em";
        label.style.lineHeight = "1.08";
        label.style.textTransform = "none";
        label.style.whiteSpace =
          currentLabel === "Add docs" ? "normal" : "nowrap";
        return;
      }

      ring.style.borderWidth = "1px";
      label.style.fontFamily = "";
      label.style.fontSize = "8.5px";
      label.style.letterSpacing = "0.06em";
      label.style.lineHeight = isWide ? "1.08" : "1";
      label.style.textTransform = "uppercase";
      label.style.whiteSpace = isWide ? "normal" : "nowrap";

      if (cordDragging && isFlipped) {
        ring.style.backgroundColor = "#FF4D2D";
        ring.style.borderColor = "#FF4D2D";
        label.style.color = "#F6F5F1";
        dot.style.backgroundColor = "#FF4D2D";
      } else if (hasLabel) {
        ring.style.backgroundColor = "var(--cursor-ring-fill)";
        ring.style.borderColor = "var(--cursor-ring-fill)";
        label.style.color = "var(--cursor-label)";
        dot.style.backgroundColor = "#FF4D2D";
      } else if (hovering) {
        ring.style.backgroundColor = "rgba(255, 77, 45, 0.1)";
        ring.style.borderColor = "rgba(255, 77, 45, 0.65)";
        label.style.color = "var(--cursor-label)";
        dot.style.backgroundColor = "#FF4D2D";
      } else {
        ring.style.backgroundColor = "transparent";
        ring.style.borderColor = "var(--cursor-ring-border)";
        label.style.color = "var(--cursor-label)";
        dot.style.backgroundColor = "var(--cursor-dot)";
      }
    };

    const scheduleTick = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const applyHitTest = (target: HTMLElement | null) => {
      prevHitTarget = target;
      if (cordDragging) {
        hovering = true;
        updateLabel("");
        dot.style.opacity = visible ? "1" : "0";
        ring.style.opacity = visible ? "1" : "0";
        return;
      }

      const interactive = resolveInteractive(target);
      const isTextField = isEditableTextField(target);

      if (isTextField && !interactive) {
        hovering = false;
        updateLabel("");
        dot.style.opacity = "0";
        ring.style.opacity = visible ? "0.22" : "0";
        return;
      }

      ring.style.opacity = visible ? "1" : "0";

      if (interactive) {
        hovering = true;
        const customText = formatCursorLabel(
          interactive.getAttribute("data-cursor") ?? ""
        );
        updateLabel(customText);
        dot.style.opacity = customText ? "0" : visible ? "1" : "0";
      } else {
        hovering = false;
        updateLabel("");
        dot.style.opacity = visible ? "1" : "0";
      }
    };

    const tick = () => {
      if (hitDirty) {
        hitDirty = false;
        applyHitTest(lastTarget);
      }

      const ease = cordDragging ? 0.3 : hovering ? 0.24 : 0.18;
      const dx = targetX - ringX;
      const dy = targetY - ringY;
      ringX += dx * ease;
      ringY += dy * ease;

      const dotScale = pressed ? 0.72 : hovering && !currentLabel ? 0.65 : 1;
      if (dotDirty || dotScale !== lastDotScale) {
        dotDirty = false;
        lastDotScale = dotScale;
        dot.style.transform = `translate3d(${targetX.toFixed(
          1
        )}px, ${targetY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      }

      ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(
        1
      )}px, 0) translate(-50%, -50%)`;
      syncVisualState();

      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ringX = targetX;
        ringY = targetY;
        ring.style.transform = `translate3d(${ringX.toFixed(
          1
        )}px, ${ringY.toFixed(1)}px, 0) translate(-50%, -50%)`;
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent | MouseEvent) => {
      if (!enabled) return;
      if ("pointerType" in e && e.pointerType === "touch") return;
      if (
        visible &&
        !cordDragging &&
        e.clientX === targetX &&
        e.clientY === targetY
      ) {
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        ring.style.opacity = "1";
      }

      const target = e.target as HTMLElement | null;
      dotDirty = true;
      if (target !== prevHitTarget) {
        lastTarget = target;
        hitDirty = true;
      }
      scheduleTick();
    };

    const onCordCursor = (e: Event) => {
      if (!enabled) return;
      const detail = (e as CustomEvent<{ dragging?: boolean }>).detail;
      if (!detail) return;
      cordDragging = Boolean(detail.dragging);
      if (cordDragging) {
        hovering = true;
        updateLabel("");
        dot.style.opacity = visible ? "1" : "0";
        ring.style.opacity = visible ? "1" : "0";
      } else if (visible) {
        const el = document.elementFromPoint(
          targetX,
          targetY
        ) as HTMLElement | null;
        lastTarget = el;
        applyHitTest(el);
      }
      syncVisualState();
      scheduleTick();
    };

    const onCursorReset = () => {
      if (!enabled) return;
      hovering = false;
      pressed = false;
      cordDragging = false;
      prevHitTarget = null;
      updateLabel("");
      lastStateKey = "";
      dotDirty = true;
      hitDirty = false;
      dot.style.opacity = visible ? "1" : "0";
      ring.style.opacity = visible ? "1" : "0";
      syncVisualState();
      scheduleTick();
    };

    const onMouseDown = () => {
      pressed = true;
      dotDirty = true;
      if (currentLabel) {
        dot.style.opacity = "0";
      }
      scheduleTick();
    };

    const onMouseUp = () => {
      pressed = false;
      dotDirty = true;
      if (visible) {
        prevHitTarget = null;
        hitDirty = true;
      }
      if (currentLabel) {
        dot.style.opacity = "0";
      }
      scheduleTick();
    };

    const onMouseLeave = () => {
      if (cordDragging) return;
      visible = false;
      hovering = false;
      updateLabel("");
      dot.style.opacity = "0";
      ring.style.opacity = "0";
      scheduleTick();
    };

    const resetCursorState = () => {
      visible = false;
      hovering = false;
      pressed = false;
      cordDragging = false;
      prevHitTarget = null;
      updateLabel("");
      dot.style.opacity = "0";
      ring.style.opacity = "0";
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastStateKey = "";
    };

    const syncEnabled = () => {
      enabled = finePointer.matches && !reducedMotion.matches;
      if (enabled) {
        document.body.classList.add("cw-custom-cursor");
      } else {
        document.body.classList.remove("cw-custom-cursor");
        resetCursorState();
      }
    };

    const onWindowBlur = () => {
      resetCursorState();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("cw-cord-cursor", onCordCursor);
    window.addEventListener("cw-cursor-reset", onCursorReset);
    document.addEventListener("mouseleave", onMouseLeave);
    finePointer.addEventListener("change", syncEnabled);
    reducedMotion.addEventListener("change", syncEnabled);

    return () => {
      document.body.classList.remove("cw-custom-cursor");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("cw-cord-cursor", onCordCursor);
      window.removeEventListener("cw-cursor-reset", onCursorReset);
      document.removeEventListener("mouseleave", onMouseLeave);
      finePointer.removeEventListener("change", syncEnabled);
      reducedMotion.removeEventListener("change", syncEnabled);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] hidden [@media(pointer:fine)]:block"
    >
      {/* Compact trailing circular morph ring */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 flex h-[24px] w-[24px] items-center justify-center rounded-full border will-change-transform"
        style={{
          borderColor: "var(--cursor-ring-border)",
          opacity: 0,
          transition:
            "width 0.2s cubic-bezier(0.22, 1.24, 0.36, 1), height 0.2s cubic-bezier(0.22, 1.24, 0.36, 1), background-color 0.16s ease, border-color 0.16s ease, opacity 0.16s ease",
        }}
      >
        <span
          ref={labelRef}
          className="px-1 text-center font-mono text-[8.5px] font-semibold leading-none tracking-[0.06em] uppercase whitespace-nowrap"
          style={{
            color: "var(--cursor-label)",
            opacity: 0,
            transform: "scale(0.8)",
            transition:
              "opacity 0.14s ease, transform 0.18s ease, color 0.16s ease",
          }}
        />
      </div>

      {/* Crisp solid center dot (hidden while any label is active) */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-[5px] w-[5px] rounded-full will-change-transform"
        style={{
          backgroundColor: "var(--cursor-dot)",
          opacity: 0,
          transition: "background-color 0.16s ease, opacity 0.14s ease",
        }}
      />
    </div>
  );
}

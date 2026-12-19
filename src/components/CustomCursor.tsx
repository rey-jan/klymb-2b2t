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
    let rafId = 0;

    if (enabled) {
      document.body.classList.add("cw-custom-cursor");
    }

    const updateLabel = (text: string) => {
      if (text === currentLabel) return;
      currentLabel = text;
      label.textContent = text;
      label.style.opacity = text ? "1" : "0";
      label.style.transform = text
        ? pressed && text === "Upload"
          ? "scale(0.9)"
          : "scale(1)"
        : "scale(0.8)";
    };

    const syncVisualState = () => {
      const hasLabel = Boolean(currentLabel);
      const isFlipped = currentLabel === "FLIP!";
      const isUpload = currentLabel === "Upload" && !cordDragging;
      const stateKey = `${pressed ? 1 : 0}-${hovering ? 1 : 0}-${
        hasLabel ? 1 : 0
      }-${cordDragging ? 1 : 0}-${isFlipped ? 1 : 0}-${isUpload ? 1 : 0}`;
      if (stateKey === lastStateKey) return;
      lastStateKey = stateKey;

      const size = cordDragging
        ? isFlipped
          ? 62
          : 54
        : isUpload
        ? pressed
          ? 66
          : 76
        : pressed
        ? 30
        : hasLabel
        ? 56
        : hovering
        ? 46
        : 30;
      ring.style.width = `${size}px`;
      ring.style.height = `${size}px`;

      if (isUpload) {
        ring.style.backgroundColor = "var(--cursor-upload-bg)";
        ring.style.borderColor = "var(--cursor-upload-border)";
        ring.style.borderWidth = "1.5px";
        ring.style.backdropFilter = "blur(4px)";
        label.style.color = "var(--cursor-upload-label)";
        label.style.fontFamily =
          "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif";
        label.style.fontSize = "11px";
        label.style.letterSpacing = "0.04em";
        label.style.textTransform = "none";
        label.style.transform = pressed ? "scale(0.9)" : "scale(1)";
        dot.style.opacity = "0";
        return;
      }

      ring.style.borderWidth = "1px";
      ring.style.backdropFilter = "none";
      label.style.fontFamily = "";
      label.style.fontSize = "";
      label.style.letterSpacing = "";
      label.style.textTransform = "";
      if (hasLabel) {
        label.style.transform = "scale(1)";
      }

      if (cordDragging && isFlipped) {
        ring.style.backgroundColor = "#FF4D2D";
        ring.style.borderColor = "#FF4D2D";
        label.style.color = "#F6F5F1";
        dot.style.backgroundColor = "#F6F5F1";
      } else if (hasLabel) {
        ring.style.backgroundColor = "var(--cursor-ring-fill)";
        ring.style.borderColor = "var(--cursor-ring-fill)";
        label.style.color = "var(--cursor-label)";
        dot.style.backgroundColor = "#FF4D2D";
      } else if (hovering) {
        ring.style.backgroundColor = "rgba(255, 77, 45, 0.12)";
        ring.style.borderColor = "rgba(255, 77, 45, 0.7)";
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

    const tick = () => {
      const ease = cordDragging ? 0.28 : hovering ? 0.2 : 0.15;
      const dx = targetX - ringX;
      const dy = targetY - ringY;
      ringX += dx * ease;
      ringY += dy * ease;

      ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(
        1
      )}px, 0) translate(-50%, -50%)`;
      syncVisualState();

      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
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
        e.clientY === targetY &&
        e.type === "mousemove"
      ) {
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
      }

      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${
        pressed ? 0.65 : hovering ? 0.5 : 1
      })`;

      if (cordDragging) {
        hovering = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
        scheduleTick();
        return;
      }

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest<HTMLElement>(
        "a, button, [role='tab'], [data-cursor], input[type='range'], input[type='checkbox']"
      );
      const isTextField = Boolean(
        target?.closest(
          "input:not([type='range']):not([type='checkbox']), textarea"
        )
      );

      if (isTextField && !interactive) {
        hovering = false;
        dot.style.opacity = "0";
        ring.style.opacity = "0.25";
        updateLabel("");
        scheduleTick();
        return;
      }

      dot.style.opacity = "1";
      ring.style.opacity = "1";

      if (interactive) {
        hovering = true;
        const rawCursor = interactive.getAttribute("data-cursor")?.trim() ?? "";
        const customText =
          rawCursor.toLowerCase() === "upload"
            ? "Upload"
            : rawCursor.toUpperCase();
        updateLabel(customText);
        if (customText === "Upload") {
          dot.style.opacity = "0";
        }
      } else {
        hovering = false;
        updateLabel("");
      }

      syncVisualState();
      scheduleTick();
    };

    const onCordCursor = (e: Event) => {
      if (!enabled) return;
      const detail = (e as CustomEvent<{ dragging?: boolean }>).detail;
      if (!detail) return;
      cordDragging = Boolean(detail.dragging);
      if (cordDragging) {
        hovering = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
        updateLabel("");
      } else if (visible) {
        const el = document.elementFromPoint(targetX, targetY) as HTMLElement | null;
        const interactive = el?.closest<HTMLElement>(
          "a, button, [role='tab'], [data-cursor], input[type='range'], input[type='checkbox']"
        );
        if (interactive) {
          hovering = true;
          const rawCursor = interactive.getAttribute("data-cursor")?.trim() ?? "";
          const customText =
            rawCursor.toLowerCase() === "upload"
              ? "Upload"
              : rawCursor.toUpperCase();
          updateLabel(customText);
          dot.style.opacity = customText === "Upload" ? "0" : "1";
        } else {
          hovering = false;
          updateLabel("");
          dot.style.opacity = "1";
        }
      }
      syncVisualState();
      scheduleTick();
    };

    const onCursorReset = () => {
      if (!enabled) return;
      hovering = false;
      pressed = false;
      cordDragging = false;
      updateLabel("");
      lastStateKey = "";
      dot.style.opacity = visible ? "1" : "0";
      ring.style.opacity = visible ? "1" : "0";
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(1)`;
      syncVisualState();
      scheduleTick();
    };

    const onMouseDown = () => {
      pressed = true;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(0.65)`;
      if (currentLabel === "Upload" && !cordDragging) {
        dot.style.opacity = "0";
      }
      syncVisualState();
      scheduleTick();
    };

    const onMouseUp = () => {
      pressed = false;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${
        hovering ? 0.5 : 1
      })`;
      if (currentLabel === "Upload" && !cordDragging) {
        dot.style.opacity = "0";
      } else if (visible) {
        dot.style.opacity = "1";
      }
      syncVisualState();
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
      {/* Delayed trailing outer ring */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 flex h-[30px] w-[30px] items-center justify-center rounded-full border will-change-transform"
        style={{
          borderColor: "var(--cursor-ring-border)",
          opacity: 0,
          transition:
            "width 0.24s cubic-bezier(0.22, 1.32, 0.36, 1), height 0.24s cubic-bezier(0.22, 1.32, 0.36, 1), background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease",
        }}
      >
        <span
          ref={labelRef}
          className="font-mono text-[9px] font-semibold tracking-[0.14em] uppercase"
          style={{
            color: "var(--cursor-label)",
            opacity: 0,
            transform: "scale(0.8)",
            transition: "opacity 0.16s ease, transform 0.2s ease, color 0.18s ease",
          }}
        />
      </div>

      {/* Crisp solid center dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-[6px] w-[6px] rounded-full will-change-transform"
        style={{
          backgroundColor: "var(--cursor-dot)",
          opacity: 0,
          transition: "background-color 0.18s ease, opacity 0.18s ease",
        }}
      />
    </div>
  );
}

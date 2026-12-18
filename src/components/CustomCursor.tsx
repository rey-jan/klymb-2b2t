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
    if (!finePointer.matches || reducedMotion.matches) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!dot || !ring || !label) return;

    document.body.classList.add("cw-custom-cursor");

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let hovering = false;
    let pressed = false;
    let currentLabel = "";
    let rafId = 0;

    const updateLabel = (text: string) => {
      if (text === currentLabel) return;
      currentLabel = text;
      label.textContent = text;
      label.style.opacity = text ? "1" : "0";
      label.style.transform = text ? "scale(1)" : "scale(0.8)";
    };

    const onMouseMove = (e: MouseEvent) => {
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

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest<HTMLElement>(
        "a, button, [role='tab'], [data-cursor]"
      );
      const isTextField = Boolean(target?.closest("input, textarea"));

      if (isTextField && !interactive) {
        hovering = false;
        dot.style.opacity = "0";
        ring.style.opacity = "0.25";
        updateLabel("");
        return;
      }

      dot.style.opacity = "1";
      ring.style.opacity = "1";

      if (interactive) {
        hovering = true;
        const customText =
          interactive.getAttribute("data-cursor")?.trim().toUpperCase() ?? "";
        updateLabel(customText);
      } else {
        hovering = false;
        updateLabel("");
      }
    };

    const onMouseDown = () => {
      pressed = true;
    };

    const onMouseUp = () => {
      pressed = false;
    };

    const onMouseLeave = () => {
      visible = false;
      hovering = false;
      updateLabel("");
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    };

    const tick = () => {
      const ease = hovering ? 0.18 : 0.14;
      ringX += (targetX - ringX) * ease;
      ringY += (targetY - ringY) * ease;

      const hasLabel = Boolean(currentLabel);
      const size = pressed ? 30 : hasLabel ? 56 : hovering ? 46 : 30;
      ring.style.width = `${size}px`;
      ring.style.height = `${size}px`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;

      if (hasLabel) {
        ring.style.backgroundColor = "rgba(17, 17, 17, 0.92)";
        ring.style.borderColor = "rgba(17, 17, 17, 0.92)";
        dot.style.backgroundColor = "#FF4D2D";
      } else if (hovering) {
        ring.style.backgroundColor = "rgba(255, 77, 45, 0.1)";
        ring.style.borderColor = "rgba(255, 77, 45, 0.65)";
        dot.style.backgroundColor = "#FF4D2D";
      } else {
        ring.style.backgroundColor = "rgba(17, 17, 17, 0)";
        ring.style.borderColor = "rgba(17, 17, 17, 0.35)";
        dot.style.backgroundColor = "#111111";
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      document.body.classList.remove("cw-custom-cursor");
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] hidden [@media(pointer:fine)]:block">
      {/* Delayed trailing outer ring */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#111111]/35 will-change-transform"
        style={{
          opacity: 0,
          transition:
            "width 0.24s cubic-bezier(0.16, 1, 0.3, 1), height 0.24s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease",
        }}
      >
        <span
          ref={labelRef}
          className="font-mono text-[9px] font-semibold tracking-[0.14em] text-[#F6F5F1] uppercase"
          style={{
            opacity: 0,
            transform: "scale(0.8)",
            transition: "opacity 0.16s ease, transform 0.2s ease",
          }}
        />
      </div>

      {/* Crisp solid center dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-[6px] w-[6px] rounded-full bg-[#111111] will-change-transform"
        style={{
          opacity: 0,
          transition: "background-color 0.18s ease, opacity 0.18s ease",
        }}
      />
    </div>
  );
}

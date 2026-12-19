"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

type Theme = "light" | "dark";

const STORAGE_KEY = "cw-theme";
const PULL_THRESHOLD_PX = 42;
const MAX_PULL_PX = 80;
const CLICK_MOVE_TOLERANCE = 6;
const DESKTOP_REST_LEN = 82;
const MOBILE_REST_LEN = 66;
const SVG_WIDTH = 120;
const SVG_HEIGHT = 200;
const SVG_CENTER_X = SVG_WIDTH / 2;

const THEME_BG: Record<Theme, string> = {
  light: "#f6f5f1",
  dark: "#141210",
};

function getThemeSnapshot(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes" && m.attributeName === "data-theme") {
        onStoreChange();
        break;
      }
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const onStorage = (e: StorageEvent) => {
    if (
      e.key === STORAGE_KEY &&
      (e.newValue === "dark" || e.newValue === "light")
    ) {
      document.documentElement.setAttribute("data-theme", e.newValue);
      onStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}

function applyThemeAttribute(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

function resistancePull(rawDy: number): number {
  if (rawDy <= 0) {
    return Math.max(-6, rawDy * 0.14);
  }
  if (rawDy <= 18) {
    return rawDy * 0.88;
  }
  const extra = rawDy - 18;
  const maxExtra = MAX_PULL_PX - 18 * 0.88;
  return 18 * 0.88 + maxExtra * (1 - Math.exp(-extra / 56));
}

export function PullCordToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const scrimAnimRef = useRef<Animation | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const shadowPathRef = useRef<SVGPathElement | null>(null);
  const knobGroupRef = useRef<HTMLDivElement | null>(null);
  const glowRingRef = useRef<HTMLSpanElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const hitBtnRef = useRef<HTMLButtonElement | null>(null);

  const prefersReducedMotionRef = useRef(false);

  // Mutable physics state (zero React re-renders per frame)
  const physRef = useRef({
    restLen: DESKTOP_REST_LEN,
    anchorX: 0,
    anchorY: 0,
    pull: 0,
    pullVel: 0,
    angle: 0,
    angleVel: 0,
    targetAngle: 0,
    magActive: false,
    magTargetAngle: 0,
    magTargetPull: 0,
    flexLag: 0,
    isDragging: false,
    isHoveringKnob: false,
    didCrossThreshold: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastPointerX: 0,
    lastMoveX: 0,
    movedDist: 0,
    tensionFlash: 0,
    // Keyboard-only tug state
    keyTugActive: false,
    keyTugElapsed: 0,
    keyTugFlipped: false,
  });

  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  // Re-apply persisted theme after React Strict Mode dev remount (per Next.js guide)
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Instant inner swap (no per-node color/border/shadow transition storms) + lightweight GPU opacity scrim
  const triggerThemeSwitch = useCallback(() => {
    const prev = getThemeSnapshot();
    const next: Theme = prev === "dark" ? "light" : "dark";
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const root = document.documentElement;
    root.classList.add("cw-no-transitions");

    const releaseTransitions = () => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          root.classList.remove("cw-no-transitions");
        });
      });
    };

    const scrim = scrimRef.current;
    if (reduced || !scrim || typeof scrim.animate !== "function") {
      applyThemeAttribute(next);
      releaseTransitions();
      return;
    }

    if (scrimAnimRef.current) {
      scrimAnimRef.current.cancel();
      scrimAnimRef.current = null;
    }

    scrim.style.backgroundColor = THEME_BG[prev];
    scrim.style.opacity = "0.42";
    applyThemeAttribute(next);
    releaseTransitions();

    const anim = scrim.animate([{ opacity: 0.42 }, { opacity: 0 }], {
      duration: 180,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    });
    scrimAnimRef.current = anim;
    anim.onfinish = () => {
      scrim.style.opacity = "0";
      if (scrimAnimRef.current === anim) {
        scrimAnimRef.current = null;
      }
    };
  }, []);

  const renderCordRef = useRef<() => void>(() => {});
  const ensureLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotionRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener("change", onMqChange);

    const updateLayoutMetrics = () => {
      physRef.current.restLen =
        window.innerWidth < 640 ? MOBILE_REST_LEN : DESKTOP_REST_LEN;
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (rect) {
        physRef.current.anchorX = rect.left + rect.width / 2;
        physRef.current.anchorY = rect.top + 17;
      }
      renderCordRef.current();
    };

    const renderCord = () => {
      const p = physRef.current;
      const len = Math.max(40, p.restLen + p.pull);
      const knobX = Math.sin(p.angle) * len;
      const knobY = Math.cos(p.angle) * len;

      const midX = SVG_CENTER_X + knobX * 0.46 - p.flexLag * 10;
      const midY = knobY * 0.52;
      const endX = SVG_CENTER_X + knobX;
      const endY = knobY;

      const d = `M ${SVG_CENTER_X} 0 Q ${midX.toFixed(2)} ${midY.toFixed(
        2
      )} ${endX.toFixed(2)} ${endY.toFixed(2)}`;

      if (pathRef.current) pathRef.current.setAttribute("d", d);
      if (shadowPathRef.current) shadowPathRef.current.setAttribute("d", d);

      const tensionRatio = Math.max(0, Math.min(1, p.pull / PULL_THRESHOLD_PX));

      if (knobGroupRef.current) {
        const tiltDeg = (-p.angle * 180) / Math.PI;
        const scaleY = 1 + tensionRatio * 0.07;
        const scaleX = 1 - tensionRatio * 0.035;
        knobGroupRef.current.style.transform = `translate3d(${knobX.toFixed(
          2
        )}px, ${endY.toFixed(2)}px, 0) translate(-50%, -2px) rotate(${(
          tiltDeg * 0.85
        ).toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      if (glowRingRef.current) {
        const glowOpacity = Math.max(
          p.tensionFlash,
          p.isDragging ? tensionRatio * 0.9 : p.isHoveringKnob ? 0.22 : 0
        );
        const glowScale = 0.92 + tensionRatio * 0.45 + p.tensionFlash * 0.5;
        glowRingRef.current.style.opacity = glowOpacity.toFixed(3);
        glowRingRef.current.style.transform = `scale(${glowScale.toFixed(3)})`;
      }

      if (dotRef.current) {
        const lit =
          (p.isDragging && tensionRatio > 0.25) ||
          p.didCrossThreshold ||
          p.tensionFlash > 0.18;
        dotRef.current.style.backgroundColor = lit
          ? "#FF4D2D"
          : "var(--cord-knob-dot)";
        dotRef.current.style.transform = `scale(${(
          1 + tensionRatio * 0.36 + p.tensionFlash * 0.25
        ).toFixed(3)})`;
      }
    };

    renderCordRef.current = renderCord;

    const step = (now: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = now;
      const dt = Math.min(
        0.032,
        Math.max(0.001, (now - lastTimeRef.current) / 1000)
      );
      lastTimeRef.current = now;

      const p = physRef.current;

      if (p.tensionFlash > 0) {
        p.tensionFlash = Math.max(0, p.tensionFlash - dt * 2.6);
      }

      // Keyboard Enter/Space tug animation (accessible alternative to pointer drag)
      if (p.keyTugActive) {
        p.keyTugElapsed += dt;
        const tugDownDur = 0.14;
        if (p.keyTugElapsed < tugDownDur) {
          const t = p.keyTugElapsed / tugDownDur;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          p.pull = eased * (PULL_THRESHOLD_PX + 8);
          p.pullVel = 0;
          p.angleVel += Math.sin(t * Math.PI) * 0.12;
        } else {
          if (!p.keyTugFlipped) {
            p.keyTugFlipped = true;
            p.tensionFlash = 1;
            p.pullVel = -340;
            p.angleVel += 1.45;
            triggerThemeSwitch();
          }
          p.keyTugActive = false;
        }
      }

      // Vertical spring-damper
      if (!p.isDragging && !p.keyTugActive) {
        const targetPull = p.magActive
          ? p.magTargetPull
          : p.isHoveringKnob
          ? 2.5
          : 0;
        const stiffness = p.magActive ? 190 : 270;
        const damping = p.magActive ? 15 : 13;
        const forceY = (targetPull - p.pull) * stiffness;
        p.pullVel += forceY * dt;
        p.pullVel *= Math.exp(-damping * dt);
        p.pull += p.pullVel * dt;

        if (p.pull < -14) {
          p.pull = -14;
          p.pullVel = Math.max(0, -p.pullVel * 0.35);
        }
      }

      // Horizontal pendulum spring-damper with smooth magnetic hover lean
      if (p.isDragging) {
        const followRate = 18;
        p.angle += (p.targetAngle - p.angle) * (1 - Math.exp(-followRate * dt));
        p.angleVel *= Math.exp(-10 * dt);
      } else if (p.magActive) {
        const mStiffness = 46;
        const mDamping = 6.2;
        const torque = (p.magTargetAngle - p.angle) * mStiffness;
        p.angleVel += torque * dt;
        p.angleVel *= Math.exp(-mDamping * dt);
        p.angle += p.angleVel * dt;
        p.angle = Math.max(-0.46, Math.min(0.46, p.angle));
      } else {
        const pStiffness = 30;
        const pDamping = 2.4;
        const torque = -p.angle * pStiffness;
        p.angleVel += torque * dt;
        p.angleVel *= Math.exp(-pDamping * dt);
        p.angle += p.angleVel * dt;
        p.angle = Math.max(-0.52, Math.min(0.52, p.angle));
      }

      const targetFlex = Math.max(-1.6, Math.min(1.6, p.angleVel * 0.55));
      p.flexLag += (targetFlex - p.flexLag) * (1 - Math.exp(-12 * dt));

      renderCord();

      const restPullTarget = p.magActive
        ? p.magTargetPull
        : p.isHoveringKnob
        ? 2.5
        : 0;
      const restAngleTarget = p.magActive ? p.magTargetAngle : 0;

      const isMoving =
        p.isDragging ||
        p.keyTugActive ||
        p.tensionFlash > 0.005 ||
        Math.abs(p.pull - restPullTarget) > 0.08 ||
        Math.abs(p.pullVel) > 0.25 ||
        Math.abs(p.angle - restAngleTarget) > 0.0012 ||
        Math.abs(p.angleVel) > 0.003 ||
        Math.abs(p.flexLag) > 0.003;

      if (isMoving) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        p.pull = restPullTarget;
        p.pullVel = 0;
        p.angle = restAngleTarget;
        p.angleVel = 0;
        p.flexLag = 0;
        renderCord();
        rafRef.current = 0;
        lastTimeRef.current = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafRef.current) {
        lastTimeRef.current = 0;
        rafRef.current = window.requestAnimationFrame(step);
      }
    };
    ensureLoopRef.current = ensureLoop;

    // Smooth magnetic hover attraction (uses cached anchor coords — zero layout reads per mousemove)
    const onWindowMouseMove = (e: MouseEvent) => {
      if (prefersReducedMotionRef.current) return;
      const p = physRef.current;
      if (p.isDragging || p.keyTugActive) return;

      const knobRestX = p.anchorX;
      const knobRestY = p.anchorY + p.restLen + 8;

      const dx = e.clientX - knobRestX;
      const dy = e.clientY - knobRestY;
      const dist = Math.hypot(dx, dy);
      const MAGNET_RADIUS = 150;

      if (dist < MAGNET_RADIUS) {
        const t = 1 - dist / MAGNET_RADIUS;
        const falloff = t * t * (3 - 2 * t); // smoothstep falloff

        // Lean smoothly toward the cursor (left, right, or below)
        const angleToCursor = Math.atan2(
          dx * 0.62,
          Math.max(48, p.restLen + dy * 0.35)
        );
        p.magActive = true;
        p.magTargetAngle = Math.max(
          -0.38,
          Math.min(0.38, angleToCursor * falloff * 1.15)
        );
        p.magTargetPull = Math.max(-4, Math.min(11, dy * 0.16 * falloff));
        ensureLoop();
      } else if (p.magActive) {
        // Mouse exited magnetic field — gently release and swing back to center
        p.magActive = false;
        p.magTargetAngle = 0;
        p.magTargetPull = 0;
        ensureLoop();
      }
    };

    const onMouseLeaveWindow = () => {
      const p = physRef.current;
      if (p.magActive) {
        p.magActive = false;
        p.magTargetAngle = 0;
        p.magTargetPull = 0;
        ensureLoop();
      }
    };

    updateLayoutMetrics();
    window.addEventListener("resize", updateLayoutMetrics, { passive: true });
    window.addEventListener("mousemove", onWindowMouseMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeaveWindow);

    if (!prefersReducedMotionRef.current) {
      physRef.current.angle = 0.06;
      physRef.current.angleVel = -0.2;
      ensureLoop();
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("resize", updateLayoutMetrics);
      window.removeEventListener("mousemove", onWindowMouseMove);
      document.removeEventListener("mouseleave", onMouseLeaveWindow);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (scrimAnimRef.current) {
        scrimAnimRef.current.cancel();
        scrimAnimRef.current = null;
      }
      document.documentElement.classList.remove("cw-no-transitions");
      document.body.classList.remove("cw-dragging-cord");
    };
  }, [triggerThemeSwitch]);

  const setCordDraggingCursor = (dragging: boolean) => {
    window.dispatchEvent(
      new CustomEvent("cw-cord-cursor", {
        detail: { dragging },
      })
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const p = physRef.current;
    if (p.keyTugActive) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    p.isDragging = true;
    p.magActive = false;
    p.pointerId = e.pointerId;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.lastPointerX = e.clientX;
    p.lastMoveX = 0;
    p.movedDist = 0;
    p.didCrossThreshold = false;
    p.targetAngle = p.angle;

    document.body.classList.add("cw-dragging-cord");
    setCordDraggingCursor(true);
    ensureLoopRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = physRef.current;
    if (!p.isDragging || e.pointerId !== p.pointerId) return;

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    p.lastMoveX = e.clientX - p.lastPointerX;
    p.lastPointerX = e.clientX;
    p.movedDist = Math.max(p.movedDist, Math.hypot(dx, dy));

    if (prefersReducedMotionRef.current) {
      if (dy >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
        p.didCrossThreshold = true;
        triggerThemeSwitch();
      }
      return;
    }

    const offsetX = e.clientX - p.anchorX;
    const effectiveLen = Math.max(56, p.restLen + p.pull);
    p.targetAngle = Math.max(
      -0.44,
      Math.min(0.44, Math.atan2(offsetX * 0.65, effectiveLen))
    );

    p.pull = resistancePull(dy);

    if (p.pull >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
      p.didCrossThreshold = true;
      p.tensionFlash = 1;
      try {
        navigator.vibrate?.(10);
      } catch {
        // ignore
      }
      triggerThemeSwitch();
    }

    ensureLoopRef.current();
  };

  const finishPointerDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    cancelled: boolean
  ) => {
    const p = physRef.current;
    if (!p.isDragging || e.pointerId !== p.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const wasClick = !cancelled && p.movedDist < CLICK_MOVE_TOLERANCE;
    const crossed = p.didCrossThreshold;

    p.isDragging = false;
    p.pointerId = -1;
    p.didCrossThreshold = false;
    document.body.classList.remove("cw-dragging-cord");
    setCordDraggingCursor(false);

    if (!prefersReducedMotionRef.current) {
      if (wasClick) {
        p.pullVel = 120;
        p.angleVel += 0.45;
      } else {
        p.pullVel = crossed ? -240 : Math.min(0, -p.pull * 7.5);
        p.angleVel +=
          p.lastMoveX * 0.06 + (crossed ? (p.angle >= 0 ? -1.1 : 1.1) : 0);
      }
      ensureLoopRef.current();
    } else {
      p.pull = 0;
      p.angle = 0;
      renderCordRef.current();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (prefersReducedMotionRef.current) {
        triggerThemeSwitch();
        return;
      }
      const p = physRef.current;
      if (p.keyTugActive) return;
      p.keyTugActive = true;
      p.keyTugElapsed = 0;
      p.keyTugFlipped = false;
      ensureLoopRef.current();
    }
  };

  const handleKnobMouseEnter = () => {
    physRef.current.isHoveringKnob = true;
    if (!prefersReducedMotionRef.current) {
      physRef.current.pullVel += 40;
      ensureLoopRef.current();
    }
  };

  const handleKnobMouseLeave = () => {
    physRef.current.isHoveringKnob = false;
    if (!prefersReducedMotionRef.current && !physRef.current.isDragging) {
      ensureLoopRef.current();
    }
  };

  const isDark = theme === "dark";

  return (
    <>
      {/* Single GPU-composited scrim for ultra-smooth 60+ FPS theme crossfade */}
      <div ref={scrimRef} aria-hidden="true" className="cw-theme-scrim" />

      {/* Fully visible fixture positioned cleanly below top edge and well inward from scrollbar */}
      <div
        ref={wrapperRef}
        className="pointer-events-none fixed top-[10px] right-8 z-[60] h-[196px] w-[48px] select-none sm:right-12 lg:right-16"
      >
        {/* Complete ceiling/wall mount fixture */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-1/2 flex -translate-x-1/2 flex-col items-center"
        >
          {/* Rounded mounting canopy plate */}
          <div
            className="relative flex h-[10px] w-[26px] items-center justify-center rounded-full border shadow-[0_3px_8px_-2px_rgba(0,0,0,0.2)] transition-colors duration-200"
            style={{
              backgroundColor: "var(--cord-mount)",
              borderColor: "var(--cord-mount-ring)",
            }}
          >
            {/* Tiny recessed highlight dot */}
            <span className="h-[2px] w-[10px] rounded-full bg-white/25" />
          </div>
          {/* Stem collar + eyelet */}
          <div
            className="h-[5px] w-[8px] rounded-b-[3px] border-x border-b transition-colors duration-200"
            style={{
              backgroundColor: "var(--cord-mount)",
              borderColor: "var(--cord-mount-ring)",
            }}
          />
          <div
            className="h-[4px] w-[5px] rounded-b-full border-x-[1.5px] border-b-[1.5px] transition-colors duration-200"
            style={{ borderColor: "var(--cord-line)" }}
          />
        </div>

        {/* Flexible SVG pull cord (overflow-visible so sway never clips) */}
        <svg
          aria-hidden="true"
          width={SVG_WIDTH}
          height={SVG_HEIGHT}
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          fill="none"
          className="pointer-events-none absolute top-[17px] left-1/2 -translate-x-1/2 overflow-visible"
        >
          <path
            ref={shadowPathRef}
            d={`M ${SVG_CENTER_X} 0 Q ${SVG_CENTER_X} ${
              DESKTOP_REST_LEN * 0.5
            } ${SVG_CENTER_X} ${DESKTOP_REST_LEN}`}
            stroke="rgba(0,0,0,0.08)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            ref={pathRef}
            d={`M ${SVG_CENTER_X} 0 Q ${SVG_CENTER_X} ${
              DESKTOP_REST_LEN * 0.5
            } ${SVG_CENTER_X} ${DESKTOP_REST_LEN}`}
            stroke="var(--cord-line)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>

        {/* Weighted turned lamp-switch knob */}
        <div
          ref={knobGroupRef}
          className="pointer-events-none absolute top-[17px] left-1/2 origin-top will-change-transform"
          style={{
            transform: `translate3d(0px, ${DESKTOP_REST_LEN}px, 0) translate(-50%, -2px)`,
          }}
        >
          <button
            ref={hitBtnRef}
            type="button"
            aria-pressed={isDark}
            aria-label={
              isDark
                ? "Drag pull cord down to switch to light theme"
                : "Drag pull cord down to switch to dark theme"
            }
            title={
              isDark
                ? "Pull down to switch to light mode"
                : "Pull down to switch to dark mode"
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishPointerDrag(e, false)}
            onPointerCancel={(e) => finishPointerDrag(e, true)}
            onKeyDown={handleKeyDown}
            onMouseEnter={handleKnobMouseEnter}
            onMouseLeave={handleKnobMouseLeave}
            className="pointer-events-auto group relative flex h-[40px] w-[36px] touch-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] cursor-grab active:cursor-grabbing"
          >
            {/* Subtle tension glow ring */}
            <span
              ref={glowRingRef}
              aria-hidden="true"
              className="pointer-events-none absolute h-[34px] w-[26px] rounded-full bg-[#FF4D2D]/25 blur-[4px]"
              style={{ opacity: 0, transform: "scale(0.92)" }}
            />

            {/* Finial silhouette: collar + weighted capsule */}
            <span
              aria-hidden="true"
              className="relative flex flex-col items-center"
            >
              <span
                className="h-[4px] w-[7px] rounded-t-[2px] transition-colors duration-200"
                style={{ backgroundColor: "var(--cord-line)" }}
              />
              <span
                className="relative flex h-[24px] w-[15px] flex-col items-center justify-end rounded-b-[9px] rounded-t-[5px] border pb-[6px] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.28)] transition-[background-color,border-color,box-shadow] duration-200 group-hover:shadow-[0_8px_18px_-4px_rgba(255,77,45,0.28)]"
                style={{
                  backgroundColor: "var(--cord-knob-bg)",
                  borderColor: "var(--cord-knob-rim)",
                }}
              >
                <span
                  className="mb-[5px] h-px w-[9px] rounded-full opacity-30"
                  style={{ backgroundColor: "var(--cord-knob-dot)" }}
                />
                <span
                  ref={dotRef}
                  className="h-[4px] w-[4px] rounded-full transition-colors duration-200"
                  style={{ backgroundColor: "var(--cord-knob-dot)" }}
                />
              </span>
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

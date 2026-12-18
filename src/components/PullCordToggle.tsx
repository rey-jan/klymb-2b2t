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
const PULL_THRESHOLD_PX = 40;
const MAX_PULL_PX = 76;
const CLICK_MOVE_TOLERANCE = 6;
const DESKTOP_REST_LEN = 92;
const MOBILE_REST_LEN = 72;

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
    if (e.key === STORAGE_KEY && (e.newValue === "dark" || e.newValue === "light")) {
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
    // Tiny upward compression give
    return Math.max(-6, rawDy * 0.14);
  }
  // Smooth pre-movement tension curve: responsive at first, firmer near/past threshold
  if (rawDy <= 18) {
    return rawDy * 0.88;
  }
  const extra = rawDy - 18;
  const maxExtra = MAX_PULL_PX - 18 * 0.88;
  return 18 * 0.88 + maxExtra * (1 - Math.exp(-extra / 58));
}

export function PullCordToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const highlightPathRef = useRef<SVGPathElement | null>(null);
  const knobGroupRef = useRef<HTMLDivElement | null>(null);
  const glowRingRef = useRef<HTMLSpanElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const hitBtnRef = useRef<HTMLButtonElement | null>(null);

  const prefersReducedMotionRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);

  // Physics state kept in a mutable ref to avoid React re-renders per frame
  const physRef = useRef({
    restLen: DESKTOP_REST_LEN,
    pull: 0,
    pullVel: 0,
    angle: 0,
    angleVel: 0,
    targetAngle: 0,
    flexLag: 0,
    isDragging: false,
    isHoveringKnob: false,
    didCrossThreshold: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    lastMoveX: 0,
    movedDist: 0,
    tugActive: false,
    tugElapsed: 0,
    tugFlipped: false,
    tensionFlash: 0,
    lastHoverCursorX: -1,
    lastHoverCursorY: -1,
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

  const triggerThemeTransition = useCallback(
    (onBeforeNewSnapshot?: () => void) => {
      const current = getThemeSnapshot();
      const next: Theme = current === "dark" ? "light" : "dark";
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const root = document.documentElement;
      const runFadeFallback = () => {
        if (fadeTimerRef.current !== null) {
          window.clearTimeout(fadeTimerRef.current);
        }
        root.classList.add("cw-theme-fade");
        applyThemeAttribute(next);
        onBeforeNewSnapshot?.();
        fadeTimerRef.current = window.setTimeout(() => {
          root.classList.remove("cw-theme-fade");
          fadeTimerRef.current = null;
        }, 420);
      };

      if (reduced) {
        runFadeFallback();
        return;
      }

      const startVT = (
        document as Document & {
          startViewTransition?: (cb: () => void) => {
            ready: Promise<void>;
            finished: Promise<void>;
          };
        }
      ).startViewTransition;

      if (typeof startVT !== "function") {
        runFadeFallback();
        return;
      }

      // Compute exact top-right anchor coordinates
      const rect = wrapperRef.current?.getBoundingClientRect();
      const originX = rect ? rect.left + rect.width / 2 : window.innerWidth - 36;
      const originY = rect ? rect.top + 4 : 0;
      const endRadius = Math.hypot(
        Math.max(originX, window.innerWidth - originX),
        Math.max(originY, window.innerHeight - originY)
      );

      root.classList.add("cw-theme-transitioning");

      let transition: { ready: Promise<void>; finished: Promise<void> };
      try {
        transition = startVT.call(document, () => {
          applyThemeAttribute(next);
          onBeforeNewSnapshot?.();
        });
      } catch {
        root.classList.remove("cw-theme-transitioning");
        runFadeFallback();
        return;
      }

      transition.ready
        .then(() => {
          root.animate(
            {
              clipPath: [
                `circle(0px at ${originX.toFixed(1)}px ${originY.toFixed(1)}px)`,
                `circle(${Math.ceil(endRadius)}px at ${originX.toFixed(
                  1
                )}px ${originY.toFixed(1)}px)`,
              ],
            },
            {
              duration: 540,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {
          // ignore aborted transitions
        });

      transition.finished.finally(() => {
        root.classList.remove("cw-theme-transitioning");
      });
    },
    []
  );

  // Render cord SVG path + knob transform directly to the DOM
  const renderCordRef = useRef<() => void>(() => {});
  const ensureLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotionRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener("change", onMqChange);

    const updateRestLen = () => {
      physRef.current.restLen =
        window.innerWidth < 640 ? MOBILE_REST_LEN : DESKTOP_REST_LEN;
      renderCordRef.current();
    };

    const SVG_CENTER_X = 64;

    const renderCord = () => {
      const p = physRef.current;
      const len = Math.max(44, p.restLen + p.pull);
      const knobX = Math.sin(p.angle) * len;
      const knobY = Math.cos(p.angle) * len;

      // Natural flex curvature that lags slightly behind angular velocity
      const midX = SVG_CENTER_X + knobX * 0.46 - p.flexLag * 10;
      const midY = knobY * 0.52;
      const endX = SVG_CENTER_X + knobX;
      const endY = knobY;

      const d = `M ${SVG_CENTER_X} 0 Q ${midX.toFixed(2)} ${midY.toFixed(
        2
      )} ${endX.toFixed(2)} ${endY.toFixed(2)}`;

      if (pathRef.current) {
        pathRef.current.setAttribute("d", d);
      }
      if (highlightPathRef.current) {
        highlightPathRef.current.setAttribute("d", d);
      }

      if (knobGroupRef.current) {
        const tiltDeg = (-p.angle * 180) / Math.PI;
        // Subtle elongation stretch when pulled hard for tactile rubber feel
        const tensionRatio = Math.max(
          0,
          Math.min(1, p.pull / PULL_THRESHOLD_PX)
        );
        const scaleY = 1 + tensionRatio * 0.06;
        const scaleX = 1 - tensionRatio * 0.03;
        knobGroupRef.current.style.transform = `translate3d(${knobX.toFixed(
          2
        )}px, ${endY.toFixed(2)}px, 0) translate(-50%, -2px) rotate(${(
          tiltDeg * 0.85
        ).toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      if (glowRingRef.current) {
        const tensionRatio = Math.max(
          0,
          Math.min(1, p.pull / PULL_THRESHOLD_PX)
        );
        const glowOpacity = Math.max(
          p.tensionFlash,
          p.isDragging ? tensionRatio * 0.85 : p.isHoveringKnob ? 0.25 : 0
        );
        const glowScale =
          0.92 + tensionRatio * 0.4 + p.tensionFlash * 0.55;
        glowRingRef.current.style.opacity = glowOpacity.toFixed(3);
        glowRingRef.current.style.transform = `scale(${glowScale.toFixed(3)})`;
      }

      if (dotRef.current) {
        const tensionRatio = Math.max(
          0,
          Math.min(1, p.pull / PULL_THRESHOLD_PX)
        );
        const lit =
          p.isDragging && tensionRatio > 0.35
            ? true
            : p.didCrossThreshold || p.tensionFlash > 0.2;
        dotRef.current.style.backgroundColor = lit
          ? "#FF4D2D"
          : "var(--cord-knob-dot)";
        dotRef.current.style.transform = `scale(${(
          1 + tensionRatio * 0.32 + p.tensionFlash * 0.25
        ).toFixed(3)})`;
      }
    };

    renderCordRef.current = renderCord;

    const step = (now: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = now;
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const p = physRef.current;

      // Decay brief flash halo after threshold snap
      if (p.tensionFlash > 0) {
        p.tensionFlash = Math.max(0, p.tensionFlash - dt * 2.8);
      }

      // Scripted quick downward tug animation (triggered by click or keyboard)
      if (p.tugActive) {
        p.tugElapsed += dt;
        const tugDownDur = 0.135;

        if (p.tugElapsed < tugDownDur) {
          // Ease-in-out brisk pull downward past threshold
          const t = p.tugElapsed / tugDownDur;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          p.pull = eased * (PULL_THRESHOLD_PX + 10);
          p.pullVel = 0;
          // Gentle natural side tug anticipation
          p.angleVel += Math.sin(t * Math.PI) * 0.14;
        } else {
          if (!p.tugFlipped) {
            p.tugFlipped = true;
            p.tensionFlash = 1;
            // Launch crisp upward recoil & gentle pendulum sway
            p.pullVel = -360;
            p.angleVel += 1.55;
            try {
              navigator.vibrate?.(10);
            } catch {
              // ignore
            }
            triggerThemeTransition(() => {
              // Keep snapshot slightly past rest so the cord doesn't appear stuck down
              p.pull = 12;
              p.angle = 0.055;
              renderCord();
            });
          }
          p.tugActive = false;
        }
      }

      // Vertical spring-damper when not dragging and not in downward tug phase
      if (!p.isDragging && !p.tugActive) {
        const hoverDip = p.isHoveringKnob ? 2.5 : 0;
        const stiffness = 270;
        const damping = 13.5;
        const forceY = (hoverDip - p.pull) * stiffness;
        p.pullVel += forceY * dt;
        p.pullVel *= Math.exp(-damping * dt);
        p.pull += p.pullVel * dt;

        // Clamp subtle ceiling bump
        if (p.pull < -14) {
          p.pull = -14;
          p.pullVel = Math.max(0, -p.pullVel * 0.35);
        }
      }

      // Horizontal pendulum spring-damper
      if (p.isDragging) {
        const followRate = 18;
        p.angle += (p.targetAngle - p.angle) * (1 - Math.exp(-followRate * dt));
        p.angleVel *= Math.exp(-10 * dt);
      } else {
        const pStiffness = 30;
        const pDamping = 2.45;
        const torque = -p.angle * pStiffness;
        p.angleVel += torque * dt;
        p.angleVel *= Math.exp(-pDamping * dt);
        p.angle += p.angleVel * dt;
        // Safety clamp
        p.angle = Math.max(-0.55, Math.min(0.55, p.angle));
      }

      // Soft cord flex curve follows velocity
      const targetFlex = Math.max(-1.6, Math.min(1.6, p.angleVel * 0.55));
      p.flexLag += (targetFlex - p.flexLag) * (1 - Math.exp(-12 * dt));

      renderCord();

      const isMoving =
        p.isDragging ||
        p.tugActive ||
        p.tensionFlash > 0.005 ||
        Math.abs(p.pull - (p.isHoveringKnob ? 2.5 : 0)) > 0.08 ||
        Math.abs(p.pullVel) > 0.25 ||
        Math.abs(p.angle) > 0.0012 ||
        Math.abs(p.angleVel) > 0.003 ||
        Math.abs(p.flexLag) > 0.003;

      if (isMoving) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        p.pull = p.isHoveringKnob ? 2.5 : 0;
        p.pullVel = 0;
        p.angle = 0;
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

    // Gentle hover proximity sway when mouse brushes near the hanging cord
    const onWindowMouseMove = (e: MouseEvent) => {
      if (prefersReducedMotionRef.current) return;
      const p = physRef.current;
      if (p.isDragging) return;

      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      const anchorX = rect.left + rect.width / 2;
      const anchorY = rect.top;

      const dx = e.clientX - anchorX;
      const dy = e.clientY - anchorY;

      const prevX = p.lastHoverCursorX;
      const prevY = p.lastHoverCursorY;
      p.lastHoverCursorX = e.clientX;
      p.lastHoverCursorY = e.clientY;

      if (prevX < 0 || prevY < 0) return;

      const activeRadiusX = 96;
      const maxY = p.restLen + 96;

      if (Math.abs(dx) < activeRadiusX && dy >= -10 && dy <= maxY) {
        const moveX = e.clientX - prevX;
        const proxX = 1 - Math.abs(dx) / activeRadiusX;
        const proxY = Math.max(0.15, Math.min(1, dy / p.restLen));
        // Gentle brush impulse proportional to cursor horizontal velocity
        const impulse =
          Math.max(-36, Math.min(36, moveX)) * 0.042 * proxX * proxX * proxY;

        if (Math.abs(impulse) > 0.015) {
          // Gently push the cord in the direction the cursor brushes past
          p.angleVel += impulse;
          ensureLoop();
        }
      }
    };

    updateRestLen();
    window.addEventListener("resize", updateRestLen, { passive: true });
    window.addEventListener("mousemove", onWindowMouseMove, { passive: true });

    // Subtle organic greeting settle on initial mount
    if (!prefersReducedMotionRef.current) {
      physRef.current.angle = 0.065;
      physRef.current.angleVel = -0.22;
      ensureLoop();
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("resize", updateRestLen);
      window.removeEventListener("mousemove", onWindowMouseMove);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      document.body.classList.remove("cw-dragging-cord");
    };
  }, [triggerThemeTransition]);

  const setKnobCursorLabel = (label: string) => {
    if (hitBtnRef.current) {
      hitBtnRef.current.setAttribute("data-cursor", label);
    }
    window.dispatchEvent(
      new CustomEvent("cw-cord-cursor", {
        detail: {
          dragging: physRef.current.isDragging,
          label,
        },
      })
    );
  };

  const startClickTug = () => {
    const p = physRef.current;
    if (p.tugActive) return;

    if (prefersReducedMotionRef.current) {
      triggerThemeTransition();
      return;
    }

    p.tugActive = true;
    p.tugElapsed = 0;
    p.tugFlipped = false;
    p.didCrossThreshold = false;
    ensureLoopRef.current();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const p = physRef.current;
    if (p.tugActive) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    p.isDragging = true;
    p.pointerId = e.pointerId;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.lastPointerX = e.clientX;
    p.lastPointerY = e.clientY;
    p.lastMoveX = 0;
    p.movedDist = 0;
    p.didCrossThreshold = false;
    p.targetAngle = p.angle;

    document.body.classList.add("cw-dragging-cord");
    setKnobCursorLabel("PULL");
    ensureLoopRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = physRef.current;
    if (!p.isDragging || e.pointerId !== p.pointerId) return;

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    p.lastMoveX = e.clientX - p.lastPointerX;
    p.lastPointerX = e.clientX;
    p.lastPointerY = e.clientY;
    p.movedDist = Math.max(p.movedDist, Math.hypot(dx, dy));

    if (prefersReducedMotionRef.current) {
      if (dy >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
        p.didCrossThreshold = true;
        triggerThemeTransition();
      }
      return;
    }

    // Horizontal pendulum follow with gentle clamping
    const rect = wrapperRef.current?.getBoundingClientRect();
    const anchorX = rect ? rect.left + rect.width / 2 : window.innerWidth - 36;
    const offsetX = e.clientX - anchorX;
    const effectiveLen = Math.max(60, p.restLen + p.pull);
    p.targetAngle = Math.max(
      -0.48,
      Math.min(0.48, Math.atan2(offsetX * 0.65, effectiveLen))
    );

    // Progressive vertical tension pull
    p.pull = resistancePull(dy);

    // Trigger theme switch immediately once crossing the pull threshold
    if (p.pull >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
      p.didCrossThreshold = true;
      p.tensionFlash = 1;
      setKnobCursorLabel("FLIP!");
      try {
        navigator.vibrate?.(10);
      } catch {
        // ignore
      }
      triggerThemeTransition(() => {
        renderCordRef.current();
      });
    } else if (!p.didCrossThreshold && p.pull > PULL_THRESHOLD_PX * 0.55) {
      setKnobCursorLabel("HOLD");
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
    setKnobCursorLabel("PULL");

    if (wasClick) {
      startClickTug();
      return;
    }

    if (!prefersReducedMotionRef.current) {
      // Crisp snap-back bounce + natural pendulum sway on release
      p.pullVel = crossed ? -220 : Math.min(0, -p.pull * 7.5);
      p.angleVel +=
        p.lastMoveX * 0.065 +
        (crossed ? (p.angle >= 0 ? -1.15 : 1.15) : 0);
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
      startClickTug();
    }
  };

  const handleKnobMouseEnter = () => {
    physRef.current.isHoveringKnob = true;
    if (!prefersReducedMotionRef.current) {
      physRef.current.pullVel += 42; // subtle tactile anticipation dip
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
    <div
      ref={wrapperRef}
      className="cw-pull-cord-layer pointer-events-none fixed top-0 right-0 z-[60] h-[220px] w-[128px] translate-x-[40px] select-none sm:translate-x-[38px] lg:translate-x-[36px]"
    >
      {/* Minimal top ceiling grommet / anchor */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center"
      >
        <div
          className="h-[5px] w-[20px] rounded-b-full border-x border-b transition-colors duration-300"
          style={{
            backgroundColor: "var(--cord-mount)",
            borderColor: "var(--cord-mount-ring)",
          }}
        />
        <div
          className="h-[3px] w-[6px] rounded-b-sm transition-colors duration-300"
          style={{ backgroundColor: "var(--cord-line)" }}
        />
      </div>

      {/* Flexible SVG pull cord */}
      <svg
        aria-hidden="true"
        width="128"
        height="220"
        viewBox="0 0 128 220"
        fill="none"
        className="pointer-events-none absolute top-[2px] left-0 overflow-visible"
      >
        {/* Subtle depth shadow under cord */}
        <path
          ref={highlightPathRef}
          d={`M 64 0 Q 64 ${DESKTOP_REST_LEN * 0.5} 64 ${DESKTOP_REST_LEN}`}
          stroke="rgba(0,0,0,0.08)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Crisp main cord */}
        <path
          ref={pathRef}
          d={`M 64 0 Q 64 ${DESKTOP_REST_LEN * 0.5} 64 ${DESKTOP_REST_LEN}`}
          stroke="var(--cord-line)"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="transition-[stroke] duration-200"
        />
      </svg>

      {/* Weighted turned lamp-switch knob */}
      <div
        ref={knobGroupRef}
        className="pointer-events-none absolute top-[2px] left-1/2 origin-top will-change-transform"
        style={{
          transform: `translate3d(0px, ${DESKTOP_REST_LEN}px, 0) translate(-50%, -2px)`,
        }}
      >
        <button
          ref={hitBtnRef}
          type="button"
          data-cursor="PULL"
          aria-pressed={isDark}
          aria-label={
            isDark
              ? "Pull cord to switch to light theme"
              : "Pull cord to switch to dark theme"
          }
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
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
            {/* Tiny eyelet collar */}
            <span
              className="h-[4px] w-[7px] rounded-t-[2px] transition-colors duration-200"
              style={{ backgroundColor: "var(--cord-line)" }}
            />
            {/* Weighted body */}
            <span
              className="relative flex h-[24px] w-[15px] flex-col items-center justify-end rounded-b-[9px] rounded-t-[5px] border pb-[6px] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.28)] transition-[background-color,border-color,box-shadow] duration-200 group-hover:shadow-[0_8px_18px_-4px_rgba(255,77,45,0.28)]"
              style={{
                backgroundColor: "var(--cord-knob-bg)",
                borderColor: "var(--cord-knob-rim)",
              }}
            >
              {/* Fine lathe groove line */}
              <span
                className="mb-[5px] h-px w-[9px] rounded-full opacity-30"
                style={{ backgroundColor: "var(--cord-knob-dot)" }}
              />
              {/* Tiny glowing vermilion indicator dot */}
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
  );
}

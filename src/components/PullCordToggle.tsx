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
const PULL_THRESHOLD_PX = 18;
const MAX_PULL_PX = 68;
const CLICK_MOVE_TOLERANCE = 6;
const DESKTOP_REST_LEN = 82;
const MOBILE_REST_LEN = 66;
const MIN_HANDLE_Y = 26;
const MAX_SWING_X = 54;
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

/** Smooth C∞ softplus floor so the cord never hits a hard clamp or inverts above the mount */
function softFloor(val: number, floor: number, softness = 18): number {
  const t = (val - floor) / softness;
  const sp = t > 20 ? t : t < -20 ? Math.exp(t) : Math.log1p(Math.exp(t));
  return floor + sp * softness;
}

/** Smooth target vertical coordinate relative to anchor during pointer drag */
function computeDragTargetY(restLen: number, rawDy: number): number {
  const desired = restLen + rawDy * 0.94;
  const floored = softFloor(desired, MIN_HANDLE_Y, 16);
  const maxLen = restLen + MAX_PULL_PX;
  return -softFloor(-floored, -maxLen, 22);
}

/** C¹-continuous positive slack: 0 when taut or stretched, smooth growth when shorter than restLen */
function computeSmoothSlack(restLen: number, dist: number): number {
  const raw = restLen - dist;
  if (raw <= 0) return 0;
  return (raw * raw) / (raw + 10);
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
  const knobVisualRef = useRef<HTMLSpanElement | null>(null);
  const glowRingRef = useRef<HTMLSpanElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const hitBtnRef = useRef<HTMLButtonElement | null>(null);

  const prefersReducedMotionRef = useRef(false);

  // Continuous 2D damped-spring state for both handle (hx, hy) and Bezier midpoint (cx, cy).
  // Zero Math.sign or centerline branch flips — zero React re-renders per frame.
  const physRef = useRef({
    restLen: DESKTOP_REST_LEN,
    anchorX: 0,
    anchorY: 0,
    // Handle position & velocity relative to anchor (0, 0)
    hx: 0,
    hy: DESKTOP_REST_LEN,
    hvx: 0,
    hvy: 0,
    targetHx: 0,
    targetHy: DESKTOP_REST_LEN,
    // Curve midpoint control point & velocity relative to anchor (0, 0)
    cx: 0,
    cy: DESKTOP_REST_LEN * 0.5,
    cvx: 0,
    cvy: 0,
    // Magnetic hover lean
    magActive: false,
    magTargetX: 0,
    magTargetY: 0, // delta relative to restLen
    magStrength: 1,
    // Gesture flags
    isDragging: false,
    isHoveringKnob: false,
    didCrossThreshold: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    rawDragDy: 0,
    lastPointerX: 0,
    lastMoveX: 0,
    movedDist: 0,
    tensionFlash: 0,
    thresholdPop: 0,
    // Keyboard tug
    keyTugActive: false,
    keyTugElapsed: 0,
    keyTugFlipped: false,
  });

  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const releaseRaf1Ref = useRef<number>(0);
  const releaseRaf2Ref = useRef<number>(0);
  const finePointerRef = useRef<boolean>(true);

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

  const triggerThemeSwitch = useCallback(() => {
    const prev = getThemeSnapshot();
    const next: Theme = prev === "dark" ? "light" : "dark";
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const root = document.documentElement;
    root.classList.add("cw-no-transitions");

    const releaseTransitions = () => {
      if (releaseRaf1Ref.current)
        window.cancelAnimationFrame(releaseRaf1Ref.current);
      if (releaseRaf2Ref.current)
        window.cancelAnimationFrame(releaseRaf2Ref.current);
      releaseRaf1Ref.current = window.requestAnimationFrame(() => {
        releaseRaf1Ref.current = 0;
        releaseRaf2Ref.current = window.requestAnimationFrame(() => {
          releaseRaf2Ref.current = 0;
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

  const triggerThresholdToggle = useCallback(() => {
    const p = physRef.current;
    if (p.didCrossThreshold) return;
    p.didCrossThreshold = true;
    if (!prefersReducedMotionRef.current) {
      p.tensionFlash = 1;
      p.thresholdPop = 1;
    }
    try {
      navigator.vibrate?.(10);
    } catch {
      // ignore
    }
    triggerThemeSwitch();
  }, [triggerThemeSwitch]);

  const renderCordRef = useRef<() => void>(() => {});
  const ensureLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotionRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      prefersReducedMotionRef.current = e.matches;
    };
    mq.addEventListener("change", onMqChange);

    const fineMq = window.matchMedia("(pointer: fine)");
    finePointerRef.current = fineMq.matches;
    const onFineMqChange = (e: MediaQueryListEvent) => {
      finePointerRef.current = e.matches;
      if (!e.matches && physRef.current.magActive) {
        physRef.current.magActive = false;
        physRef.current.magTargetX = 0;
        physRef.current.magTargetY = 0;
        ensureLoopRef.current();
      }
    };
    fineMq.addEventListener("change", onFineMqChange);

    const updateLayoutMetrics = () => {
      const p = physRef.current;
      const prevRest = p.restLen;
      const nextRest =
        window.innerWidth < 640 ? MOBILE_REST_LEN : DESKTOP_REST_LEN;
      p.restLen = nextRest;
      if (!p.isDragging && Math.abs(p.hy - prevRest) < 1) {
        p.hy = nextRest;
        p.targetHy = nextRest;
        p.cy = nextRest * 0.5;
      }
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (rect) {
        p.anchorX = rect.left + rect.width / 2;
        p.anchorY = rect.top + 17;
      }
      renderCordRef.current();
    };

    const renderCord = () => {
      const p = physRef.current;
      const endX = SVG_CENTER_X + p.hx;
      const endY = p.hy;
      const ctrlX = SVG_CENTER_X + p.cx;
      const ctrlY = p.cy;

      const d = `M ${SVG_CENTER_X} 0 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(
        2
      )} ${endX.toFixed(2)} ${endY.toFixed(2)}`;

      if (pathRef.current) pathRef.current.setAttribute("d", d);
      if (shadowPathRef.current) shadowPathRef.current.setAttribute("d", d);

      const pullDelta = Math.max(0, p.hy - p.restLen);
      const tensionRatio = p.isDragging
        ? Math.max(
            0,
            Math.min(1, Math.max(pullDelta, p.rawDragDy) / PULL_THRESHOLD_PX)
          )
        : Math.max(0, Math.min(1, pullDelta / PULL_THRESHOLD_PX));
      const straightenRatio = Math.max(0, Math.min(1, pullDelta / 58));
      const popCurve =
        p.thresholdPop > 0 ? Math.sin(p.thresholdPop * Math.PI) : 0;

      // Tangent angle from the Bezier control point to the knob — perfectly continuous!
      const tangentAngle = Math.atan2(p.hx - p.cx, Math.max(12, p.hy - p.cy));
      const tiltDeg = (-tangentAngle * 180) / Math.PI;

      if (knobGroupRef.current) {
        const scaleY = 1 + straightenRatio * 0.07;
        const scaleX = 1 - straightenRatio * 0.035;
        knobGroupRef.current.style.transform = `translate3d(${p.hx.toFixed(
          2
        )}px, ${endY.toFixed(2)}px, 0) translate(-50%, -2px) rotate(${(
          tiltDeg * 0.72
        ).toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      if (knobVisualRef.current) {
        const popX = 1 + popCurve * 0.14;
        const popY = 1 + popCurve * 0.09;
        knobVisualRef.current.style.transform = `scale(${popX.toFixed(
          3
        )}, ${popY.toFixed(3)})`;
      }

      if (glowRingRef.current) {
        const glowOpacity = Math.max(
          p.tensionFlash,
          p.isDragging ? tensionRatio * 0.88 : p.isHoveringKnob ? 0.22 : 0
        );
        const glowScale =
          0.92 + tensionRatio * 0.42 + p.tensionFlash * 0.42 + popCurve * 0.24;
        glowRingRef.current.style.opacity = glowOpacity.toFixed(3);
        glowRingRef.current.style.transform = `scale(${glowScale.toFixed(3)})`;
      }

      if (dotRef.current) {
        const lit =
          (p.isDragging && tensionRatio > 0.28) ||
          p.didCrossThreshold ||
          p.tensionFlash > 0.18;
        dotRef.current.style.backgroundColor = lit
          ? "#FF4D2D"
          : "var(--cord-knob-dot)";
        dotRef.current.style.transform = `scale(${(
          1 + tensionRatio * 0.28 + popCurve * 0.72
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
      if (p.thresholdPop > 0) {
        p.thresholdPop = Math.max(0, p.thresholdPop - dt * 4.2);
      }

      // Smoothly ramp magnetic hover back on after release
      if (!p.isDragging && !p.keyTugActive && p.magStrength < 1) {
        p.magStrength = Math.min(1, p.magStrength + dt * 2.1);
      }
      const effectiveMag =
        !p.isDragging && p.magActive
          ? p.magStrength * p.magStrength * (3 - 2 * p.magStrength)
          : 0;

      // Keyboard Enter/Space tug animation
      if (p.keyTugActive) {
        p.keyTugElapsed += dt;
        const tugDownDur = 0.14;
        if (p.keyTugElapsed < tugDownDur) {
          const t = p.keyTugElapsed / tugDownDur;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          p.hy = p.restLen + eased * (PULL_THRESHOLD_PX + 10);
          p.hvy = 0;
          p.hvx += Math.sin(t * Math.PI) * 14;
        } else {
          if (!p.keyTugFlipped) {
            p.keyTugFlipped = true;
            p.tensionFlash = 1;
            p.thresholdPop = 1;
            p.hvy = -300;
            p.hvx += 110;
            triggerThemeSwitch();
          }
          p.keyTugActive = false;
        }
      }

      // Compute handle equilibrium target
      const hoverDeltaY = p.isHoveringKnob ? 2.5 : 0;
      const goalHx = p.isDragging
        ? p.targetHx
        : p.magTargetX * effectiveMag;
      const goalHy = p.isDragging
        ? p.targetHy
        : p.restLen +
          hoverDeltaY * (1 - effectiveMag) +
          p.magTargetY * effectiveMag;

      // Handle damped spring
      if (p.isDragging) {
        const kx = 185;
        const dxDamp = 16.5;
        const ky = p.targetHy >= p.restLen ? 240 : 195;
        const dyDamp = p.targetHy >= p.restLen ? 20 : 16;

        p.hvx += (goalHx - p.hx) * kx * dt;
        p.hvx *= Math.exp(-dxDamp * dt);
        p.hx += p.hvx * dt;

        p.hvy += (goalHy - p.hy) * ky * dt;
        p.hvy *= Math.exp(-dyDamp * dt);
        p.hy += p.hvy * dt;
      } else if (!p.keyTugActive) {
        const kx = 48 * (1 - effectiveMag) + 64 * effectiveMag;
        const dxDamp = 2.9 * (1 - effectiveMag) + 6.5 * effectiveMag;
        const ky = 265 * (1 - effectiveMag) + 195 * effectiveMag;
        const dyDamp = 11.5 * (1 - effectiveMag) + 15 * effectiveMag;

        p.hvx += (goalHx - p.hx) * kx * dt;
        p.hvx *= Math.exp(-dxDamp * dt);
        p.hx += p.hvx * dt;

        p.hvy += (goalHy - p.hy) * ky * dt;
        p.hvy *= Math.exp(-dyDamp * dt);
        p.hy += p.hvy * dt;
      }

      // Soft vertical safety bound (never lets handle invert above the mount)
      if (p.hy < 18) {
        p.hy = 18;
        p.hvy = Math.max(0, -p.hvy * 0.25);
      }

      // Continuous slack-based Bezier midpoint target — strictly smooth through 0 via tanh!
      const dist = Math.hypot(p.hx, p.hy);
      const effSlack = computeSmoothSlack(p.restLen, dist);
      // dirBlend passes smoothly through 0 as handle crosses centerline (zero jump!)
      const dirBlend = Math.tanh(p.hx * 0.055 + p.hvx * 0.0022);
      const whipX = Math.tanh(p.hvx * 0.0042) * 11;

      const targetCx = p.hx * 0.5 + dirBlend * effSlack * 0.85 - whipX;
      const targetCy =
        p.hy * 0.5 + effSlack * (0.28 + dirBlend * dirBlend * 0.18);

      // Control point damped spring for fluid rope follow-through
      const ck = 210;
      const cd = 18;
      p.cvx += (targetCx - p.cx) * ck * dt;
      p.cvx *= Math.exp(-cd * dt);
      p.cx += p.cvx * dt;

      p.cvy += (targetCy - p.cy) * ck * dt;
      p.cvy *= Math.exp(-cd * dt);
      p.cy += p.cvy * dt;

      renderCord();

      const isMoving =
        p.isDragging ||
        p.keyTugActive ||
        p.tensionFlash > 0.005 ||
        p.thresholdPop > 0.005 ||
        (p.magActive && p.magStrength < 0.999) ||
        Math.abs(p.hx - goalHx) > 0.08 ||
        Math.abs(p.hvx) > 0.25 ||
        Math.abs(p.hy - goalHy) > 0.08 ||
        Math.abs(p.hvy) > 0.25 ||
        Math.abs(p.cx - targetCx) > 0.08 ||
        Math.abs(p.cvx) > 0.25 ||
        Math.abs(p.cy - targetCy) > 0.08 ||
        Math.abs(p.cvy) > 0.25;

      if (isMoving) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        p.hx = goalHx;
        p.hy = goalHy;
        p.hvx = 0;
        p.hvy = 0;
        p.cx = targetCx;
        p.cy = targetCy;
        p.cvx = 0;
        p.cvy = 0;
        p.thresholdPop = 0;
        if (!p.magActive) p.magStrength = 1;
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

    // Smooth magnetic hover attraction
    const onWindowMouseMove = (e: MouseEvent) => {
      if (prefersReducedMotionRef.current || !finePointerRef.current) return;
      if (document.body.dataset.cwModalOpen === "1") return;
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
        const falloff = t * t * (3 - 2 * t);

        p.magActive = true;
        p.magTargetX = 32 * Math.tanh(dx / 72) * falloff;
        p.magTargetY = 12 * Math.tanh(dy / 58) * falloff;
        ensureLoop();
      } else if (p.magActive) {
        p.magActive = false;
        p.magTargetX = 0;
        p.magTargetY = 0;
        ensureLoop();
      }
    };

    const onMouseLeaveWindow = () => {
      const p = physRef.current;
      if (p.magActive) {
        p.magActive = false;
        p.magTargetX = 0;
        p.magTargetY = 0;
        ensureLoop();
      }
    };

    const abortActiveDrag = () => {
      const p = physRef.current;
      if (!p.isDragging) return;
      p.isDragging = false;
      p.pointerId = -1;
      p.didCrossThreshold = false;
      p.rawDragDy = 0;
      p.targetHx = 0;
      p.targetHy = p.restLen;
      p.magActive = false;
      p.magTargetX = 0;
      p.magTargetY = 0;
      p.magStrength = 0;
      document.body.classList.remove("cw-dragging-cord");
      window.dispatchEvent(
        new CustomEvent("cw-cord-cursor", {
          detail: { dragging: false },
        })
      );
      if (prefersReducedMotionRef.current) {
        p.hx = 0;
        p.hy = p.restLen;
        p.cx = 0;
        p.cy = p.restLen * 0.5;
        p.thresholdPop = 0;
        p.magStrength = 1;
        renderCord();
      } else {
        ensureLoop();
      }
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      const p = physRef.current;
      if (p.isDragging && e.pointerId === p.pointerId) {
        abortActiveDrag();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        abortActiveDrag();
      }
    };

    updateLayoutMetrics();
    window.addEventListener("resize", updateLayoutMetrics, { passive: true });
    window.addEventListener("mousemove", onWindowMouseMove, { passive: true });
    window.addEventListener("blur", abortActiveDrag);
    window.addEventListener("pointerup", onWindowPointerEnd);
    window.addEventListener("pointercancel", onWindowPointerEnd);
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("mouseleave", onMouseLeaveWindow);

    if (!prefersReducedMotionRef.current) {
      physRef.current.hx = 5;
      physRef.current.hvx = -18;
      ensureLoop();
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      fineMq.removeEventListener("change", onFineMqChange);
      window.removeEventListener("resize", updateLayoutMetrics);
      window.removeEventListener("mousemove", onWindowMouseMove);
      window.removeEventListener("blur", abortActiveDrag);
      window.removeEventListener("pointerup", onWindowPointerEnd);
      window.removeEventListener("pointercancel", onWindowPointerEnd);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("mouseleave", onMouseLeaveWindow);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (releaseRaf1Ref.current) {
        window.cancelAnimationFrame(releaseRaf1Ref.current);
        releaseRaf1Ref.current = 0;
      }
      if (releaseRaf2Ref.current) {
        window.cancelAnimationFrame(releaseRaf2Ref.current);
        releaseRaf2Ref.current = 0;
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

    const rect = wrapperRef.current?.getBoundingClientRect();
    if (rect) {
      p.anchorX = rect.left + rect.width / 2;
      p.anchorY = rect.top + 17;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic capture errors
    }
    p.isDragging = true;
    p.magActive = false;
    p.magTargetX = 0;
    p.magTargetY = 0;
    p.magStrength = 0;
    p.pointerId = e.pointerId;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.rawDragDy = 0;
    p.lastPointerX = e.clientX;
    p.lastMoveX = 0;
    p.movedDist = 0;
    p.didCrossThreshold = false;
    p.targetHx = p.hx;
    p.targetHy = p.hy;

    document.body.classList.add("cw-dragging-cord");
    setCordDraggingCursor(true);
    ensureLoopRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = physRef.current;
    if (!p.isDragging || e.pointerId !== p.pointerId) return;

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    p.rawDragDy = dy;
    p.lastMoveX = e.clientX - p.lastPointerX;
    p.lastPointerX = e.clientX;
    p.movedDist = Math.max(p.movedDist, Math.hypot(dx, dy));

    if (dy >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
      triggerThresholdToggle();
    }

    if (prefersReducedMotionRef.current) {
      return;
    }

    const offsetFromAnchorX = e.clientX - p.anchorX;
    // Pure tanh horizontal mapping — zero snap or branch flips at centerline
    p.targetHx = MAX_SWING_X * Math.tanh(offsetFromAnchorX / 66);
    p.targetHy = computeDragTargetY(p.restLen, dy);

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

    const finalDx = e.clientX - p.startX;
    const finalDy = e.clientY - p.startY;
    p.movedDist = Math.max(p.movedDist, Math.hypot(finalDx, finalDy));

    const wasClick = !cancelled && p.movedDist < CLICK_MOVE_TOLERANCE;
    if (!cancelled && !p.didCrossThreshold && (wasClick || finalDy >= PULL_THRESHOLD_PX)) {
      triggerThresholdToggle();
    }

    const crossed = p.didCrossThreshold;

    p.isDragging = false;
    p.pointerId = -1;
    p.didCrossThreshold = false;
    p.rawDragDy = 0;
    p.magActive = false;
    p.magTargetX = 0;
    p.magTargetY = 0;
    p.magStrength = 0;
    p.targetHx = 0;
    p.targetHy = p.restLen;
    document.body.classList.remove("cw-dragging-cord");
    setCordDraggingCursor(false);

    if (!prefersReducedMotionRef.current) {
      if (wasClick) {
        p.hvy = Math.max(p.hvy, 175);
        p.hvx += 34;
      } else {
        if (crossed) {
          p.hvy = Math.min(p.hvy - 160, -220);
          p.hvx += -Math.tanh(p.hx * 0.08) * 65;
        }
        p.hvx += Math.max(-240, Math.min(240, p.lastMoveX * 6));
      }
      ensureLoopRef.current();
    } else {
      p.hx = 0;
      p.hy = p.restLen;
      p.cx = 0;
      p.cy = p.restLen * 0.5;
      p.thresholdPop = 0;
      p.magStrength = 1;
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
    if (!prefersReducedMotionRef.current && !physRef.current.isDragging) {
      physRef.current.hvy += 38;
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
      <div ref={scrimRef} aria-hidden="true" className="cw-theme-scrim" />

      <div
        ref={wrapperRef}
        className="pointer-events-none fixed top-[10px] right-8 z-[60] h-[196px] w-[48px] select-none sm:right-12 lg:right-16"
      >
        {/* Ceiling mount fixture */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-1/2 flex -translate-x-1/2 flex-col items-center"
        >
          <div
            className="relative flex h-[10px] w-[26px] items-center justify-center rounded-full border shadow-[0_3px_8px_-2px_rgba(0,0,0,0.2)] transition-colors duration-200"
            style={{
              backgroundColor: "var(--cord-mount)",
              borderColor: "var(--cord-mount-ring)",
            }}
          >
            <span className="h-[2px] w-[10px] rounded-full bg-white/25" />
          </div>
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

        {/* Flexible SVG pull cord */}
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

        {/* Weighted lamp-switch knob (touch-none strictly on the handle) */}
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
                ? "Click or pull cord down to switch to light theme"
                : "Click or pull cord down to switch to dark theme"
            }
            title={
              isDark
                ? "Click or pull down to switch to light mode"
                : "Click or pull down to switch to dark mode"
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishPointerDrag(e, false)}
            onPointerCancel={(e) => finishPointerDrag(e, true)}
            onLostPointerCapture={(e) => finishPointerDrag(e, true)}
            onKeyDown={handleKeyDown}
            onMouseEnter={handleKnobMouseEnter}
            onMouseLeave={handleKnobMouseLeave}
            className="pointer-events-auto group relative flex h-[40px] w-[36px] touch-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] cursor-grab active:cursor-grabbing"
          >
            <span
              aria-hidden="true"
              className="pointer-events-auto absolute -top-[30px] -bottom-[10px] left-1/2 w-[56px] -translate-x-1/2 rounded-full"
            />

            <span
              ref={glowRingRef}
              aria-hidden="true"
              className="pointer-events-none absolute h-[34px] w-[26px] rounded-full bg-[#FF4D2D]/25 blur-[4px]"
              style={{ opacity: 0, transform: "scale(0.92)" }}
            />

            <span
              ref={knobVisualRef}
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

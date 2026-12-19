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
const MAX_PULL_PX = 72;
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
    // Allow pushing gently upward so the cord forms a loose, natural slack curve
    return -28 * (1 - Math.exp(rawDy / 36));
  }
  // Soft, near 1:1 downward response through the toggle zone so pulling feels effortless
  const softLinearEnd = 28;
  if (rawDy <= softLinearEnd) {
    return rawDy * 0.96;
  }
  const extra = rawDy - softLinearEnd;
  const base = softLinearEnd * 0.96;
  const maxExtra = MAX_PULL_PX - base;
  return base + maxExtra * (1 - Math.exp(-extra / 58));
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

  // Mutable physics state (zero React re-renders per frame)
  const physRef = useRef({
    restLen: DESKTOP_REST_LEN,
    anchorX: 0,
    anchorY: 0,
    pull: 0,
    pullVel: 0,
    targetPull: 0,
    angle: 0,
    angleVel: 0,
    targetAngle: 0,
    magActive: false,
    magTargetAngle: 0,
    magTargetPull: 0,
    magStrength: 1,
    flexLag: 0,
    slackSign: 1,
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
    // Keyboard-only tug state
    keyTugActive: false,
    keyTugElapsed: 0,
    keyTugFlipped: false,
  });

  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const releaseRaf1Ref = useRef<number>(0);
  const releaseRaf2Ref = useRef<number>(0);
  const finePointerRef = useRef<boolean>(true);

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
      if (releaseRaf1Ref.current) window.cancelAnimationFrame(releaseRaf1Ref.current);
      if (releaseRaf2Ref.current) window.cancelAnimationFrame(releaseRaf2Ref.current);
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
        physRef.current.magTargetAngle = 0;
        physRef.current.magTargetPull = 0;
        ensureLoopRef.current();
      }
    };
    fineMq.addEventListener("change", onFineMqChange);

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
      const len = Math.max(38, p.restLen + p.pull);
      const knobX = Math.sin(p.angle) * len;
      const knobY = Math.cos(p.angle) * len;

      const tensionRatio = p.isDragging
        ? Math.max(
            0,
            Math.min(1, Math.max(p.pull, p.rawDragDy) / PULL_THRESHOLD_PX)
          )
        : Math.max(0, Math.min(1, p.pull / PULL_THRESHOLD_PX));
      // Separate rope straightening from the shorter toggle threshold so the cord
      // stays visually soft and curved in any direction even past the switch point.
      const straightenRatio = Math.max(0, Math.min(1, p.pull / 58));
      const popCurve =
        p.thresholdPop > 0 ? Math.sin(p.thresholdPop * Math.PI) : 0;
      // Engage slack bow only past hover's -4px pull so hover is untouched and release un-bows seamlessly
      const slackRatio = p.pull < -4 ? Math.min(1, (-p.pull - 4) / 20) : 0;

      // Remember which side the cord leans so straight-up pushes bow smoothly without flipping
      if (Math.abs(p.angle) > 0.02) {
        p.slackSign = p.angle >= 0 ? 1 : -1;
      }

      // Soft rope bend: whip lags behind fast motion, slack bows outward when pushed up,
      // and downward pulls straighten only gently over full cord travel.
      const whipScale = 15 * (1 - straightenRatio * 0.48);
      const slackCurveX = slackRatio * 20 * p.slackSign;
      const slackCurveY = slackRatio * 12;
      const dragCurveBow =
        p.pull >= 0
          ? Math.sin(p.angle * 2.2) *
            (1 - straightenRatio * 0.5) *
            (p.isDragging ? 7.5 : 3.2)
          : 0;

      const midX =
        SVG_CENTER_X +
        knobX * 0.46 -
        p.flexLag * whipScale +
        slackCurveX +
        dragCurveBow;
      const midY = knobY * (0.52 + slackRatio * 0.14) + slackCurveY;
      const endX = SVG_CENTER_X + knobX;
      const endY = knobY;

      const d = `M ${SVG_CENTER_X} 0 Q ${midX.toFixed(2)} ${midY.toFixed(
        2
      )} ${endX.toFixed(2)} ${endY.toFixed(2)}`;

      if (pathRef.current) pathRef.current.setAttribute("d", d);
      if (shadowPathRef.current) shadowPathRef.current.setAttribute("d", d);

      if (knobGroupRef.current) {
        const tiltDeg = (-p.angle * 180) / Math.PI;
        const scaleY = 1 + straightenRatio * 0.07;
        const scaleX = 1 - straightenRatio * 0.035;
        knobGroupRef.current.style.transform = `translate3d(${knobX.toFixed(
          2
        )}px, ${endY.toFixed(2)}px, 0) translate(-50%, -2px) rotate(${(
          tiltDeg * 0.85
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

      // Smoothly ramp magnetic hover attraction back on after release so it never kills the bounce
      if (!p.isDragging && !p.keyTugActive && p.magStrength < 1) {
        p.magStrength = Math.min(1, p.magStrength + dt * 2.1);
      }
      const effectiveMag =
        !p.isDragging && p.magActive
          ? p.magStrength * p.magStrength * (3 - 2 * p.magStrength)
          : 0;

      // Keyboard Enter/Space tug animation (accessible alternative to pointer drag)
      if (p.keyTugActive) {
        p.keyTugElapsed += dt;
        const tugDownDur = 0.14;
        if (p.keyTugElapsed < tugDownDur) {
          const t = p.keyTugElapsed / tugDownDur;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          p.pull = eased * (PULL_THRESHOLD_PX + 10);
          p.pullVel = 0;
          p.angleVel += Math.sin(t * Math.PI) * 0.12;
        } else {
          if (!p.keyTugFlipped) {
            p.keyTugFlipped = true;
            p.tensionFlash = 1;
            p.thresholdPop = 1;
            p.pullVel = -320;
            p.angleVel += 1.45;
            triggerThemeSwitch();
          }
          p.keyTugActive = false;
        }
      }

      // Vertical spring-damper: softer effortless follow while dragging, crisp snap-back after release
      if (p.isDragging) {
        const pullingDown = p.targetPull >= 0;
        const dragStiffY = pullingDown ? 215 : 170;
        const dragDampY = pullingDown ? 20 : 15;
        const forceY = (p.targetPull - p.pull) * dragStiffY;
        p.pullVel += forceY * dt;
        p.pullVel *= Math.exp(-dragDampY * dt);
        p.pull += p.pullVel * dt;
      } else if (!p.keyTugActive) {
        const hoverTargetPull = p.isHoveringKnob ? 2.5 : 0;
        const targetPull =
          hoverTargetPull * (1 - effectiveMag) + p.magTargetPull * effectiveMag;
        const stiffness = 285 * (1 - effectiveMag) + 190 * effectiveMag;
        const damping = 12 * (1 - effectiveMag) + 15 * effectiveMag;
        const forceY = (targetPull - p.pull) * stiffness;
        p.pullVel += forceY * dt;
        p.pullVel *= Math.exp(-damping * dt);
        p.pull += p.pullVel * dt;

        if (p.pull < -28) {
          p.pull = -28;
          p.pullVel = Math.max(0, -p.pullVel * 0.35);
        }
      }

      // Horizontal pendulum spring-damper: soft rope follow while dragging, free pendulum after release
      if (p.isDragging) {
        const dStiffness = 56;
        const dDamping = 6.6;
        const torque = (p.targetAngle - p.angle) * dStiffness;
        p.angleVel += torque * dt;
        p.angleVel *= Math.exp(-dDamping * dt);
        p.angle += p.angleVel * dt;
        p.angle = Math.max(-0.52, Math.min(0.52, p.angle));
      } else {
        const hTarget = p.magTargetAngle * effectiveMag;
        const hStiffness = 32 * (1 - effectiveMag) + 46 * effectiveMag;
        const hDamping = 2.3 * (1 - effectiveMag) + 6.2 * effectiveMag;
        const torque = (hTarget - p.angle) * hStiffness;
        p.angleVel += torque * dt;
        p.angleVel *= Math.exp(-hDamping * dt);
        p.angle += p.angleVel * dt;
        const maxAngle = effectiveMag > 0.5 ? 0.46 : 0.52;
        p.angle = Math.max(-maxAngle, Math.min(maxAngle, p.angle));
      }

      const flexClamp = p.isDragging ? 2.2 : 1.6;
      const flexGain = p.isDragging ? 0.72 : 0.55;
      const targetFlex = Math.max(
        -flexClamp,
        Math.min(flexClamp, p.angleVel * flexGain)
      );
      p.flexLag += (targetFlex - p.flexLag) * (1 - Math.exp(-12 * dt));

      renderCord();

      const restPullTarget =
        (p.isHoveringKnob ? 2.5 : 0) * (1 - effectiveMag) +
        p.magTargetPull * effectiveMag;
      const restAngleTarget = p.magTargetAngle * effectiveMag;

      const isMoving =
        p.isDragging ||
        p.keyTugActive ||
        p.tensionFlash > 0.005 ||
        p.thresholdPop > 0.005 ||
        (p.magActive && p.magStrength < 0.999) ||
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

    // Smooth magnetic hover attraction (uses cached anchor coords — zero layout reads per mousemove)
    const onWindowMouseMove = (e: MouseEvent) => {
      if (prefersReducedMotionRef.current || !finePointerRef.current) return;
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

    const abortActiveDrag = () => {
      const p = physRef.current;
      if (!p.isDragging) return;
      p.isDragging = false;
      p.pointerId = -1;
      p.didCrossThreshold = false;
      p.rawDragDy = 0;
      p.targetPull = 0;
      p.magActive = false;
      p.magTargetAngle = 0;
      p.magTargetPull = 0;
      p.magStrength = 0;
      document.body.classList.remove("cw-dragging-cord");
      window.dispatchEvent(
        new CustomEvent("cw-cord-cursor", {
          detail: { dragging: false },
        })
      );
      if (prefersReducedMotionRef.current) {
        p.pull = 0;
        p.angle = 0;
        p.flexLag = 0;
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
      physRef.current.angle = 0.06;
      physRef.current.angleVel = -0.2;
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

    // Refresh anchor metrics on grab so high-DPI/zoom changes never skew the drag angle
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (rect) {
      p.anchorX = rect.left + rect.width / 2;
      p.anchorY = rect.top + 17;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported/synthetic pointer capture errors
    }
    p.isDragging = true;
    p.magActive = false;
    p.magTargetAngle = 0;
    p.magTargetPull = 0;
    p.magStrength = 0;
    p.pointerId = e.pointerId;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.rawDragDy = 0;
    p.lastPointerX = e.clientX;
    p.lastMoveX = 0;
    p.movedDist = 0;
    p.didCrossThreshold = false;
    p.targetAngle = p.angle;
    p.targetPull = p.pull;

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

    // Check actual downward pointer drag distance so fast tugs never miss the threshold
    if (dy >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
      triggerThresholdToggle();
    }

    if (prefersReducedMotionRef.current) {
      return;
    }

    const offsetX = e.clientX - p.anchorX;
    const effectiveLen = Math.max(52, p.restLen + p.pull);
    p.targetAngle = Math.max(
      -0.48,
      Math.min(0.48, Math.atan2(offsetX * 0.68, effectiveLen))
    );

    p.targetPull = resistancePull(dy);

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
    if (!cancelled && finalDy >= PULL_THRESHOLD_PX && !p.didCrossThreshold) {
      triggerThresholdToggle();
    }

    const wasClick = !cancelled && p.movedDist < CLICK_MOVE_TOLERANCE;
    const crossed = p.didCrossThreshold;

    p.isDragging = false;
    p.pointerId = -1;
    p.didCrossThreshold = false;
    p.rawDragDy = 0;
    p.magActive = false;
    p.magTargetAngle = 0;
    p.magTargetPull = 0;
    p.magStrength = 0;
    document.body.classList.remove("cw-dragging-cord");
    setCordDraggingCursor(false);

    if (!prefersReducedMotionRef.current) {
      if (wasClick) {
        p.pullVel = Math.max(p.pullVel, 120);
        p.angleVel += 0.45;
      } else {
        // Carry real dragging momentum straight into the crisp snap-back bounce & pendulum swing
        if (crossed) {
          p.pullVel = Math.min(p.pullVel - 165, -240);
          p.angleVel += p.angle >= 0 ? -0.95 : 0.95;
        }
        p.angleVel += p.lastMoveX * 0.03;
      }
      p.targetPull = 0;
      ensureLoopRef.current();
    } else {
      p.pull = 0;
      p.targetPull = 0;
      p.angle = 0;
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
            onLostPointerCapture={(e) => finishPointerDrag(e, true)}
            onKeyDown={handleKeyDown}
            onMouseEnter={handleKnobMouseEnter}
            onMouseLeave={handleKnobMouseLeave}
            className="pointer-events-auto group relative flex h-[40px] w-[36px] touch-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] cursor-grab active:cursor-grabbing"
          >
            {/* Invisible expanded grab comfort zone: follows knob & lower cord sway/lean */}
            <span
              aria-hidden="true"
              className="pointer-events-auto absolute -top-[30px] -bottom-[10px] left-1/2 w-[56px] -translate-x-1/2 rounded-full"
            />

            {/* Subtle tension glow ring */}
            <span
              ref={glowRingRef}
              aria-hidden="true"
              className="pointer-events-none absolute h-[34px] w-[26px] rounded-full bg-[#FF4D2D]/25 blur-[4px]"
              style={{ opacity: 0, transform: "scale(0.92)" }}
            />

            {/* Finial silhouette: collar + weighted capsule */}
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

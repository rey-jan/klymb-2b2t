"use client";

import React, { useEffect, useRef } from "react";

interface HeroDotFieldProps {
  heroRef: React.RefObject<HTMLElement | null>;
}

// Locked to .cw-editorial-grid (background-size: 64px 64px, origin 0 0)
const GRID_SPACING = 64;
const GRID_LINE_OFFSET = 0.5;
const EDGE_MARGIN = 16;

const BASE_SCALE = 0.42; // 4.2px diameter resting dot (2.1px radius)
const EXTRA_SCALE = 0.5; // grows up to 9.2px diameter (4.6px radius) near cursor
const ATTRACT_RADIUS = 160;
const ATTRACT_RADIUS_SQ = ATTRACT_RADIUS * ATTRACT_RADIUS;
const MAX_PULL_PX = 13;
const PULL_DIST_FACTOR = 0.3;

// Snappy attack for fast swipes, brisk spring-back so only a tight trail follows
const ATTACK_RATE = 52;
const RELEASE_RATE = 18;
const RELEASE_ALPHA_RATE = 22;
const MAX_HOLD_SEC = 0.025;
const MAX_QUEUED_POINTS = 16;

const SETTLE_POS_EPS = 0.08;
const SETTLE_SCALE_EPS = 0.004;
const SETTLE_ALPHA_EPS = 0.01;
const TARGET_POS_EPS = 0.06;
const TARGET_SCALE_EPS = 0.003;
const TARGET_ALPHA_EPS = 0.008;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface DotNode {
  el: HTMLSpanElement;
  orangeEl: HTMLSpanElement;
  restX: number;
  restY: number;
  ox: number;
  oy: number;
  scale: number;
  alpha: number;
  targetOX: number;
  targetOY: number;
  targetScale: number;
  targetAlpha: number;
  strength: number;
  hold: number;
  pinned: boolean;
  active: boolean;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Lightweight individual DOM dots aligned to `.cw-editorial-grid` intersections
 * (`0.5px mod 64px`). Zero canvas: tracks the full swept pointer path between
 * frames so fast swipes catch every dot in their wake, snapping quickly into
 * pull/scale/orange via GPU `transform` + `opacity` before gliding back home.
 */
export function HeroDotField({ heroRef }: HeroDotFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const heroEl = heroRef.current;
    const container = containerRef.current;
    if (!heroEl || !container) return;

    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let dots: DotNode[] = [];
    let cols = 0;
    let rows = 0;
    const activeList: DotNode[] = [];

    let heroLeft = 0;
    let heroTop = 0;
    let cssWidth = 0;
    let cssHeight = 0;

    let pointerActive = false;
    let hasPrevPoint = false;
    let prevRawX = 0;
    let prevRawY = 0;
    let currRawX = 0;
    let currRawY = 0;
    const pendingPoints: Point[] = [];

    let isIntersecting = true;
    let isDocVisible = !document.hidden;
    let rafId = 0;
    let lastTime = 0;

    const refreshOrigin = () => {
      const rect = heroEl.getBoundingClientRect();
      heroLeft = rect.left;
      heroTop = rect.top;
    };

    const applyDotStyle = (dot: DotNode) => {
      dot.el.style.transform = `translate3d(${dot.ox.toFixed(1)}px,${dot.oy.toFixed(
        1
      )}px,0) scale(${dot.scale.toFixed(3)})`;
      dot.orangeEl.style.opacity =
        dot.alpha <= 0.005 ? "0" : dot.alpha.toFixed(3);
    };

    const resetDotInstant = (dot: DotNode) => {
      dot.ox = 0;
      dot.oy = 0;
      dot.scale = BASE_SCALE;
      dot.alpha = 0;
      dot.targetOX = 0;
      dot.targetOY = 0;
      dot.targetScale = BASE_SCALE;
      dot.targetAlpha = 0;
      dot.strength = 0;
      dot.hold = 0;
      dot.pinned = false;
      dot.active = false;
      dot.el.style.willChange = "";
      dot.orangeEl.style.willChange = "";
      applyDotStyle(dot);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    const settleAllInstant = () => {
      stopLoop();
      pendingPoints.length = 0;
      hasPrevPoint = false;
      for (let k = 0; k < activeList.length; k++) {
        resetDotInstant(activeList[k]);
      }
      activeList.length = 0;
    };

    const activateDot = (d: DotNode) => {
      if (!d.active) {
        d.active = true;
        d.el.style.willChange = "transform";
        d.orangeEl.style.willChange = "opacity";
        activeList.push(d);
      }
    };

    // Hit-test every grid cell near segment A -> B (hero-local coordinates)
    const applySegment = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      pinLive: boolean
    ) => {
      const minX = Math.min(ax, bx) - ATTRACT_RADIUS;
      const maxX = Math.max(ax, bx) + ATTRACT_RADIUS;
      const minY = Math.min(ay, by) - ATTRACT_RADIUS;
      const maxY = Math.max(ay, by) + ATTRACT_RADIUS;

      const colStart = Math.max(
        0,
        Math.floor((minX - GRID_SPACING) / GRID_SPACING)
      );
      const colEnd = Math.min(
        cols - 1,
        Math.ceil((maxX - GRID_SPACING) / GRID_SPACING)
      );
      const rowStart = Math.max(
        0,
        Math.floor((minY - GRID_SPACING) / GRID_SPACING)
      );
      const rowEnd = Math.min(
        rows - 1,
        Math.ceil((maxY - GRID_SPACING) / GRID_SPACING)
      );

      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;

      for (let r = rowStart; r <= rowEnd; r++) {
        const rowBase = r * cols;
        for (let c = colStart; c <= colEnd; c++) {
          const d = dots[rowBase + c];

          let cx = bx;
          let cy = by;
          if (abLenSq > 0.0001) {
            const rawU =
              ((d.restX - ax) * abx + (d.restY - ay) * aby) / abLenSq;
            const u = rawU < 0 ? 0 : rawU > 1 ? 1 : rawU;
            cx = ax + abx * u;
            cy = ay + aby * u;
          }

          const dx = cx - d.restX;
          const dy = cy - d.restY;
          const distSq = dx * dx + dy * dy;
          if (distSq >= ATTRACT_RADIUS_SQ) continue;

          const dist = Math.sqrt(distSq);
          const t = 1 - dist / ATTRACT_RADIUS;
          const strength = t * t * (3 - 2 * t);
          const pull = Math.min(dist * PULL_DIST_FACTOR, strength * MAX_PULL_PX);
          const inv = dist > 0.5 ? 1 / dist : 0;
          const nextOX = dx * inv * pull;
          const nextOY = dy * inv * pull;
          const nextScale = BASE_SCALE + strength * EXTRA_SCALE;
          const nextAlpha = Math.min(1, strength * 1.15);

          if (pinLive) {
            d.pinned = true;
            // Live cursor holds full influence, or keeps an even stronger recent wake
            if (strength >= d.strength || d.hold <= 0) {
              d.strength = strength;
              d.targetOX = nextOX;
              d.targetOY = nextOY;
              d.targetScale = nextScale;
              d.targetAlpha = nextAlpha;
            }
          } else if (strength >= d.strength * 0.92 || d.hold <= 0) {
            // Swept wake hit: immediately latch peak pull/size/orange with a brief hold
            d.strength = strength;
            d.targetOX = nextOX;
            d.targetOY = nextOY;
            d.targetScale = nextScale;
            d.targetAlpha = nextAlpha;
            d.hold = Math.max(d.hold, strength * MAX_HOLD_SEC);
          }

          activateDot(d);
        }
      }
    };

    const buildGrid = () => {
      const rect = heroEl.getBoundingClientRect();
      heroLeft = rect.left;
      heroTop = rect.top;
      const nextW = Math.max(0, Math.round(rect.width));
      const nextH = Math.max(0, Math.round(rect.height));

      const nextCols = Math.max(
        0,
        Math.floor((nextW - EDGE_MARGIN) / GRID_SPACING)
      );
      const nextRows = Math.max(
        0,
        Math.floor((nextH - EDGE_MARGIN) / GRID_SPACING)
      );

      if (nextCols === cols && nextRows === rows && dots.length > 0) {
        cssWidth = nextW;
        cssHeight = nextH;
        return;
      }

      stopLoop();
      activeList.length = 0;
      pendingPoints.length = 0;
      hasPrevPoint = false;
      cssWidth = nextW;
      cssHeight = nextH;
      cols = nextCols;
      rows = nextRows;

      const frag = document.createDocumentFragment();
      const nextDots: DotNode[] = [];

      for (let r = 1; r <= rows; r++) {
        const y = r * GRID_SPACING + GRID_LINE_OFFSET;
        const ny = cssHeight > 0 ? y / cssHeight : 0.5;
        const verticalFade =
          (1 - smoothstep(0.68, 1.0, ny)) *
          (0.68 + 0.32 * smoothstep(0.0, 0.1, ny));

        for (let c = 1; c <= cols; c++) {
          const x = c * GRID_SPACING + GRID_LINE_OFFSET;
          const nx = cssWidth > 0 ? x / cssWidth : 0.5;

          const leftMask = smoothstep(0.38, 0.62, nx);
          const midY = 1 - smoothstep(0.15, 0.42, Math.abs(ny - 0.5));
          const copyFactor = 1 - 0.52 * (1 - leftMask) * midY;
          const restAlpha = Math.max(0.18, verticalFade * copyFactor);

          const el = document.createElement("span");
          el.className = "cw-hero-dot";
          el.style.left = `${x}px`;
          el.style.top = `${y}px`;
          el.style.transform = `translate3d(0px,0px,0) scale(${BASE_SCALE})`;

          const baseEl = document.createElement("span");
          baseEl.className = "cw-hero-dot-base";
          baseEl.style.opacity = restAlpha.toFixed(2);

          const orangeEl = document.createElement("span");
          orangeEl.className = "cw-hero-dot-orange";

          el.appendChild(baseEl);
          el.appendChild(orangeEl);
          frag.appendChild(el);

          nextDots.push({
            el,
            orangeEl,
            restX: x,
            restY: y,
            ox: 0,
            oy: 0,
            scale: BASE_SCALE,
            alpha: 0,
            targetOX: 0,
            targetOY: 0,
            targetScale: BASE_SCALE,
            targetAlpha: 0,
            strength: 0,
            hold: 0,
            pinned: false,
            active: false,
          });
        }
      }

      container.replaceChildren(frag);
      dots = nextDots;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (
        reducedMotion.matches ||
        !isIntersecting ||
        !isDocVisible ||
        dots.length === 0
      ) {
        return;
      }

      const dt = lastTime > 0 ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
      lastTime = now;

      const dampAttack = 1 - Math.exp(-dt * ATTACK_RATE);
      const dampRelease = 1 - Math.exp(-dt * RELEASE_RATE);
      const dampAlphaRelease = 1 - Math.exp(-dt * RELEASE_ALPHA_RATE);

      // Clear live pin flags; release any dot whose wake hold has elapsed
      for (let k = 0; k < activeList.length; k++) {
        const d = activeList[k];
        d.pinned = false;
        if (d.hold > 0) {
          d.hold = Math.max(0, d.hold - dt);
        } else {
          d.strength = 0;
          d.targetOX = 0;
          d.targetOY = 0;
          d.targetScale = BASE_SCALE;
          d.targetAlpha = 0;
        }
      }

      // Sweep every queued pointer segment from the last frame
      if (pointerActive && finePointer.matches) {
        if (pendingPoints.length > 0) {
          let ax = hasPrevPoint ? prevRawX - heroLeft : pendingPoints[0].x - heroLeft;
          let ay = hasPrevPoint ? prevRawY - heroTop : pendingPoints[0].y - heroTop;

          for (let i = 0; i < pendingPoints.length; i++) {
            const p = pendingPoints[i];
            const bx = p.x - heroLeft;
            const by = p.y - heroTop;
            applySegment(ax, ay, bx, by, false);
            ax = bx;
            ay = by;
          }

          prevRawX = currRawX;
          prevRawY = currRawY;
          hasPrevPoint = true;
          pendingPoints.length = 0;
        }

        // Keep dots right under the current pointer position live & pinned
        const px = currRawX - heroLeft;
        const py = currRawY - heroTop;
        applySegment(px, py, px, py, true);
      } else {
        pendingPoints.length = 0;
      }

      let needsAnotherFrame = false;

      // Advance only active dots; swap-pop settled dots to return to 0% idle CPU
      for (let k = activeList.length - 1; k >= 0; k--) {
        const d = activeList[k];

        const curDistSq = d.ox * d.ox + d.oy * d.oy;
        const tgtDistSq = d.targetOX * d.targetOX + d.targetOY * d.targetOY;
        const posDamp = tgtDistSq >= curDistSq ? dampAttack : dampRelease;
        const scaleDamp = d.targetScale >= d.scale ? dampAttack : dampRelease;
        const alphaDamp =
          d.targetAlpha >= d.alpha ? dampAttack : dampAlphaRelease;

        const nextOX = d.ox + (d.targetOX - d.ox) * posDamp;
        const nextOY = d.oy + (d.targetOY - d.oy) * posDamp;
        const nextScale = d.scale + (d.targetScale - d.scale) * scaleDamp;
        const nextAlpha = d.alpha + (d.targetAlpha - d.alpha) * alphaDamp;

        const goingHome =
          !d.pinned &&
          d.hold <= 0 &&
          d.targetOX === 0 &&
          d.targetOY === 0 &&
          d.targetScale === BASE_SCALE &&
          d.targetAlpha === 0;

        if (
          goingHome &&
          Math.abs(nextOX) < SETTLE_POS_EPS &&
          Math.abs(nextOY) < SETTLE_POS_EPS &&
          Math.abs(nextScale - BASE_SCALE) < SETTLE_SCALE_EPS &&
          nextAlpha < SETTLE_ALPHA_EPS
        ) {
          resetDotInstant(d);
          const last = activeList.pop()!;
          if (k < activeList.length) {
            activeList[k] = last;
          }
          continue;
        }

        const stillMoving =
          d.hold > 0 ||
          Math.abs(d.targetOX - nextOX) > TARGET_POS_EPS ||
          Math.abs(d.targetOY - nextOY) > TARGET_POS_EPS ||
          Math.abs(d.targetScale - nextScale) > TARGET_SCALE_EPS ||
          Math.abs(d.targetAlpha - nextAlpha) > TARGET_ALPHA_EPS;

        if (stillMoving) {
          d.ox = nextOX;
          d.oy = nextOY;
          d.scale = nextScale;
          d.alpha = nextAlpha;
          needsAnotherFrame = true;
        } else {
          d.ox = d.targetOX;
          d.oy = d.targetOY;
          d.scale = d.targetScale;
          d.alpha = d.targetAlpha;
        }

        applyDotStyle(d);
      }

      if (needsAnotherFrame || pendingPoints.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTime = 0;
      }
    };

    const wakeLoop = () => {
      if (
        rafId ||
        reducedMotion.matches ||
        !isIntersecting ||
        !isDocVisible ||
        dots.length === 0
      ) {
        return;
      }
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerEnter = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (!finePointer.matches || reducedMotion.matches) return;
      refreshOrigin();
      hasPrevPoint = false;
      prevRawX = e.clientX;
      prevRawY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (!finePointer.matches || reducedMotion.matches) return;
      currRawX = e.clientX;
      currRawY = e.clientY;
      if (pendingPoints.length < MAX_QUEUED_POINTS) {
        pendingPoints.push({ x: e.clientX, y: e.clientY });
      } else {
        pendingPoints[pendingPoints.length - 1] = {
          x: e.clientX,
          y: e.clientY,
        };
      }
      pointerActive = true;
      wakeLoop();
    };

    const onPointerLeave = () => {
      pointerActive = false;
      hasPrevPoint = false;
      pendingPoints.length = 0;
      if (activeList.length > 0) {
        wakeLoop();
      }
    };

    const onVisibilityChange = () => {
      isDocVisible = !document.hidden;
      if (!isDocVisible) {
        pointerActive = false;
        settleAllInstant();
      }
    };

    const onReducedMotionChange = () => {
      if (reducedMotion.matches) {
        pointerActive = false;
        settleAllInstant();
      }
    };

    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isIntersecting = entry.isIntersecting;
          if (!isIntersecting) {
            stopLoop();
            pointerActive = false;
            hasPrevPoint = false;
            pendingPoints.length = 0;
          } else {
            refreshOrigin();
            if (activeList.length > 0) {
              wakeLoop();
            }
          }
        },
        { threshold: 0.01 }
      );
      io.observe(heroEl);
    }

    const ro = new ResizeObserver(() => {
      buildGrid();
    });
    ro.observe(heroEl);

    heroEl.addEventListener("pointerenter", onPointerEnter, { passive: true });
    heroEl.addEventListener("pointermove", onPointerMove, { passive: true });
    heroEl.addEventListener("pointerleave", onPointerLeave, { passive: true });
    heroEl.addEventListener("pointercancel", onPointerLeave, { passive: true });
    window.addEventListener("scroll", refreshOrigin, { passive: true });
    window.addEventListener("resize", refreshOrigin, { passive: true });
    window.addEventListener("blur", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibilityChange);
    reducedMotion.addEventListener("change", onReducedMotionChange);

    buildGrid();

    return () => {
      stopLoop();
      io?.disconnect();
      ro.disconnect();
      heroEl.removeEventListener("pointerenter", onPointerEnter);
      heroEl.removeEventListener("pointermove", onPointerMove);
      heroEl.removeEventListener("pointerleave", onPointerLeave);
      heroEl.removeEventListener("pointercancel", onPointerLeave);
      window.removeEventListener("scroll", refreshOrigin);
      window.removeEventListener("resize", refreshOrigin);
      window.removeEventListener("blur", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.removeEventListener("change", onReducedMotionChange);
      container.replaceChildren();
    };
  }, [heroRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    />
  );
}

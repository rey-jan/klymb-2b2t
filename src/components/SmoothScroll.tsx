"use client";

import { useEffect } from "react";

type ScrollTarget = number | string | HTMLElement;

interface SmoothScrollContainerOptions {
  yieldToUser?: boolean;
}

interface SmoothScrollWindowOptions {
  damping?: number;
  durationMs?: number;
}

interface SmoothScrollController {
  scrollWindowTo: (targetY: number, options?: SmoothScrollWindowOptions) => void;
  scrollContainerTo: (
    el: HTMLElement,
    targetTop: number,
    options?: SmoothScrollContainerOptions
  ) => void;
}

interface ContainerScrollState {
  current: number;
  target: number;
  lastWritten: number;
  damping: number;
  isAnimating: boolean;
  isUserScrolling: boolean;
  maxScroll: number;
  clientHeight: number;
  metricsDirty: boolean;
  lastWheelTime: number;
  lastWheelDir: number;
  wheelStreak: number;
}

// Frame-rate-independent exponential damping constants (1/sec)
const WHEEL_DAMPING = 6.2; // Buttery glide & gentle coasting for mouse wheels
const TRACKPAD_DAMPING = 13.5; // Tight, crisp response for precision trackpads
const JUMP_DAMPING = 7.4; // Smooth deceleration for anchor links & auto-scroll

const SNAP_THRESHOLD = 0.5;
const MANUAL_SYNC_TOLERANCE = 4;
const MAX_FRAME_DT = 0.05; // Clamp to 50ms so tab switches never overshoot
const MIN_FRAME_DT = 0.001;
const FLICK_WINDOW_MS = 190;
const USER_SCROLL_YIELD_MS = 280;
const BASE_MOUSE_MULTIPLIER = 1.25;
const MAX_STREAK_BOOST = 0.75; // Up to 2.0x total on rapid flicks

const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);

let activeController: SmoothScrollController | null = null;

function isReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function smoothScrollTo(
  target: ScrollTarget,
  offset = 0,
  options?: SmoothScrollWindowOptions
) {
  if (typeof window === "undefined") return;

  const resolveY = (): number => {
    if (typeof target === "number") return target;
    const el =
      typeof target === "string"
        ? document.getElementById(target.replace(/^#/, ""))
        : target;
    if (!el) return window.scrollY;
    return el.getBoundingClientRect().top + window.scrollY + offset;
  };

  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const y = Math.max(0, Math.min(maxScroll, resolveY()));

  if (activeController && !isReducedMotion()) {
    activeController.scrollWindowTo(y, options);
  } else {
    window.scrollTo({ top: y, behavior: "instant" });
  }
}

export function smoothScrollContainerTo(
  el: HTMLElement,
  targetTop: number,
  options?: SmoothScrollContainerOptions
) {
  if (typeof window === "undefined") return;

  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
  const clamped = Math.max(0, Math.min(maxScroll, targetTop));

  if (activeController && !isReducedMotion()) {
    activeController.scrollContainerTo(el, clamped, options);
  } else {
    el.scrollTop = clamped;
  }
}

function normalizeWheelInput(
  e: WheelEvent,
  pageHeight: number
): { delta: number; isDiscreteMouse: boolean } {
  if (e.deltaMode === 1) {
    return { delta: e.deltaY * 36, isDiscreteMouse: true };
  }
  if (e.deltaMode === 2) {
    return { delta: e.deltaY * pageHeight * 0.85, isDiscreteMouse: true };
  }
  const isDiscreteMouse =
    Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 48;
  return { delta: e.deltaY, isDiscreteMouse };
}

function computeFlickDelta(
  rawDelta: number,
  isDiscreteMouse: boolean,
  now: number,
  tracker: { lastWheelTime: number; lastWheelDir: number; wheelStreak: number }
): number {
  if (!isDiscreteMouse) {
    tracker.wheelStreak = 0;
    tracker.lastWheelTime = now;
    tracker.lastWheelDir = Math.sign(rawDelta);
    return rawDelta;
  }

  const dir = Math.sign(rawDelta);
  const withinWindow = now - tracker.lastWheelTime < FLICK_WINDOW_MS;
  if (withinWindow && dir === tracker.lastWheelDir) {
    tracker.wheelStreak = Math.min(tracker.wheelStreak + 1, 4);
  } else {
    tracker.wheelStreak = 0;
  }
  tracker.lastWheelTime = now;
  tracker.lastWheelDir = dir;

  const streakBoost = (tracker.wheelStreak / 4) * MAX_STREAK_BOOST;
  return rawDelta * (BASE_MOUSE_MULTIPLIER + streakBoost);
}

function canScrollFromCached(
  actualTop: number,
  maxScroll: number,
  deltaY: number,
  state?: ContainerScrollState
): boolean {
  if (maxScroll <= 1) return false;
  if (deltaY < 0) {
    return actualTop > 0.5 || Boolean(state?.isAnimating && state.target > 0.5);
  }
  return (
    actualTop < maxScroll - 0.5 ||
    Boolean(state?.isAnimating && state.target < maxScroll - 0.5)
  );
}

function getFrameDt(now: number, prevTime: number): number {
  const raw = (now - prevTime) / 1000;
  return Math.max(MIN_FRAME_DT, Math.min(MAX_FRAME_DT, raw));
}

export function SmoothScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    if (reducedMotionQuery.matches) {
      return;
    }

    const clamp = (value: number, max: number) =>
      Math.max(0, Math.min(max, value));

    // Cached window metrics (updated on resize / ResizeObserver, never per-frame)
    let winMaxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    let winHeight = window.innerHeight;

    const refreshWindowMetrics = () => {
      winHeight = window.innerHeight;
      winMaxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - winHeight
      );
      if (winState.target > winMaxScroll) winState.target = winMaxScroll;
      if (winState.current > winMaxScroll) winState.current = winMaxScroll;
    };

    const winState = {
      current: window.scrollY,
      target: window.scrollY,
      lastWritten: window.scrollY,
      damping: WHEEL_DAMPING,
      isAnimating: false,
      lastWheelTime: 0,
      lastWheelDir: 0,
      wheelStreak: 0,
      glideActive: false,
      glideStartY: 0,
      glideElapsed: 0,
      glideDuration: 0,
    };

    const containerStates = new Map<HTMLElement, ContainerScrollState>();

    // Single shared rAF driver for window + all active inner scroll containers
    let driverRafId = 0;
    let driverLastTime = 0;

    const refreshContainerMetrics = (
      el: HTMLElement,
      state: ContainerScrollState
    ) => {
      const ch = el.clientHeight;
      state.clientHeight = ch;
      state.maxScroll = Math.max(0, el.scrollHeight - ch);
      state.metricsDirty = false;
      if (state.target > state.maxScroll) state.target = state.maxScroll;
      if (state.current > state.maxScroll) state.current = state.maxScroll;
    };

    const containerRO =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            for (const entry of entries) {
              const target = entry.target;
              if (
                target === document.documentElement ||
                target === document.body
              ) {
                refreshWindowMetrics();
                continue;
              }
              if (target instanceof HTMLElement) {
                const state = containerStates.get(target);
                if (state) {
                  state.metricsDirty = true;
                }
              }
            }
          })
        : null;

    if (containerRO) {
      containerRO.observe(document.documentElement);
      containerRO.observe(document.body);
    }

    // Track content mutations inside [data-smooth-scroll] containers to invalidate cache
    const contentMO =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver((mutations) => {
            let docDirty = false;
            for (const m of mutations) {
              const target = m.target;
              if (target instanceof HTMLElement) {
                const container = target.closest<HTMLElement>(
                  "[data-smooth-scroll]"
                );
                if (container) {
                  const st = containerStates.get(container);
                  if (st) st.metricsDirty = true;
                }
              }
              docDirty = true;
            }
            if (docDirty) {
              winMetricsDirty = true;
            }
          })
        : null;

    let winMetricsDirty = false;
    if (contentMO) {
      contentMO.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }

    const getOrCreateContainerState = (
      el: HTMLElement
    ): ContainerScrollState => {
      let state = containerStates.get(el);
      if (!state) {
        const top = el.scrollTop;
        const ch = el.clientHeight;
        state = {
          current: top,
          target: top,
          lastWritten: top,
          damping: WHEEL_DAMPING,
          isAnimating: false,
          isUserScrolling: false,
          maxScroll: Math.max(0, el.scrollHeight - ch),
          clientHeight: ch,
          metricsDirty: false,
          lastWheelTime: 0,
          lastWheelDir: 0,
          wheelStreak: 0,
        };
        containerStates.set(el, state);
        containerRO?.observe(el);
      } else if (state.metricsDirty) {
        refreshContainerMetrics(el, state);
      }
      return state;
    };

    const tickAll = (now: number) => {
      const dt = getFrameDt(now, driverLastTime || now - 16.67);
      driverLastTime = now;

      let anyActive = false;

      // Batch any lazy metric refreshes before issuing scroll writes
      if (winMetricsDirty && winState.isAnimating) {
        winMetricsDirty = false;
        refreshWindowMetrics();
      }

      // Compute window next position (no per-frame scrollHeight reads!)
      let writeWin: number | null = null;
      if (winState.isAnimating) {
        if (winState.glideActive && winState.glideDuration > 0) {
          winState.glideElapsed += dt;
          const progress = Math.min(
            1,
            winState.glideElapsed / winState.glideDuration
          );
          const eased = easeInOutCubic(progress);
          const clampedTarget = clamp(winState.target, winMaxScroll);
          winState.current =
            winState.glideStartY + (clampedTarget - winState.glideStartY) * eased;
          writeWin = winState.current;
          if (progress >= 1) {
            winState.current = clampedTarget;
            winState.target = clampedTarget;
            winState.glideActive = false;
            winState.isAnimating = false;
            writeWin = winState.current;
          } else {
            anyActive = true;
          }
        } else {
          const diff = winState.target - winState.current;
          if (Math.abs(diff) < SNAP_THRESHOLD) {
            winState.current = winState.target;
            winState.isAnimating = false;
            writeWin = winState.current;
          } else {
            const alpha = 1 - Math.exp(-winState.damping * dt);
            winState.current += diff * alpha;
            writeWin = winState.current;
            anyActive = true;
          }
        }
      }

      // Compute active container next positions
      const containerWrites: Array<[HTMLElement, ContainerScrollState, number]> =
        [];
      for (const [el, state] of containerStates.entries()) {
        if (!state.isAnimating) continue;
        if (!el.isConnected) {
          containerRO?.unobserve(el);
          containerStates.delete(el);
          continue;
        }
        if (state.metricsDirty) {
          refreshContainerMetrics(el, state);
        }

        const diff = state.target - state.current;
        if (Math.abs(diff) < SNAP_THRESHOLD) {
          state.current = state.target;
          state.isAnimating = false;
          state.isUserScrolling = false;
          containerWrites.push([el, state, state.current]);
        } else {
          const alpha = 1 - Math.exp(-state.damping * dt);
          state.current += diff * alpha;
          containerWrites.push([el, state, state.current]);
          anyActive = true;
        }
      }

      // Issue all scroll writes together (zero post-write layout reads)
      if (writeWin !== null) {
        winState.lastWritten = writeWin;
        window.scrollTo({ top: writeWin, behavior: "instant" });
      }
      for (let i = 0; i < containerWrites.length; i++) {
        const [el, state, nextTop] = containerWrites[i];
        state.lastWritten = nextTop;
        el.scrollTop = nextTop;
      }

      if (anyActive) {
        driverRafId = window.requestAnimationFrame(tickAll);
      } else {
        driverRafId = 0;
        driverLastTime = 0;
      }
    };

    const ensureDriver = () => {
      if (!driverRafId) {
        driverLastTime = performance.now();
        driverRafId = window.requestAnimationFrame(tickAll);
      }
    };

    const stopWindowAnimation = () => {
      winState.isAnimating = false;
      winState.glideActive = false;
      winState.glideElapsed = 0;
      const actual = window.scrollY;
      winState.current = actual;
      winState.target = actual;
      winState.lastWritten = actual;
      winState.wheelStreak = 0;
    };

    const stopContainerAnimation = (
      el: HTMLElement,
      state: ContainerScrollState
    ) => {
      state.isAnimating = false;
      state.isUserScrolling = false;
      const actual = el.scrollTop;
      state.current = actual;
      state.target = actual;
      state.lastWritten = actual;
      state.wheelStreak = 0;
    };

    const controller: SmoothScrollController = {
      scrollWindowTo: (destY, options) => {
        refreshWindowMetrics();
        const clamped = clamp(destY, winMaxScroll);

        if (!winState.isAnimating) {
          const actual = window.scrollY;
          winState.current = actual;
          winState.lastWritten = actual;
        }
        winState.wheelStreak = 0;
        winState.target = clamped;

        if (Math.abs(winState.target - winState.current) < SNAP_THRESHOLD) {
          winState.glideActive = false;
          winState.current = clamped;
          winState.target = clamped;
          winState.lastWritten = clamped;
          window.scrollTo({ top: clamped, behavior: "instant" });
          return;
        }

        if (options?.durationMs && options.durationMs > 0) {
          winState.glideActive = true;
          winState.glideStartY = winState.current;
          winState.glideElapsed = 0;
          winState.glideDuration = options.durationMs / 1000;
        } else {
          winState.glideActive = false;
          winState.damping = options?.damping ?? JUMP_DAMPING;
        }

        winState.isAnimating = true;
        ensureDriver();
      },
      scrollContainerTo: (el, destTop, options) => {
        const state = getOrCreateContainerState(el);

        // Let active user wheel momentum finish without fighting it
        if (options?.yieldToUser) {
          const recentlyWheeled =
            performance.now() - state.lastWheelTime < USER_SCROLL_YIELD_MS;
          if (state.isUserScrolling || recentlyWheeled) {
            return;
          }
        }

        refreshContainerMetrics(el, state);
        const clamped = clamp(destTop, state.maxScroll);

        if (!state.isAnimating) {
          const actual = el.scrollTop;
          state.current = actual;
          state.lastWritten = actual;
        }
        state.wheelStreak = 0;
        state.isUserScrolling = false;
        state.damping = JUMP_DAMPING;
        state.target = clamped;

        if (Math.abs(state.target - state.current) < SNAP_THRESHOLD) {
          state.current = clamped;
          state.target = clamped;
          state.lastWritten = clamped;
          el.scrollTop = clamped;
          return;
        }
        state.isAnimating = true;
        ensureDriver();
      },
    };
    activeController = controller;

    // Fast path lookup without calling getComputedStyle on every ancestor every wheel tick
    const findScrollTarget = (
      eventTarget: EventTarget | null,
      e: WheelEvent
    ):
      | {
          type: "container";
          el: HTMLElement;
          state: ContainerScrollState;
          delta: number;
          isDiscreteMouse: boolean;
        }
      | { type: "native" }
      | { type: "window"; delta: number; isDiscreteMouse: boolean } => {
      let node = eventTarget instanceof HTMLElement ? eventTarget : null;

      while (
        node &&
        node !== document.body &&
        node !== document.documentElement
      ) {
        if (node.hasAttribute("data-smooth-scroll")) {
          const state = getOrCreateContainerState(node);
          const { delta, isDiscreteMouse } = normalizeWheelInput(
            e,
            state.clientHeight || winHeight
          );
          if (
            canScrollFromCached(node.scrollTop, state.maxScroll, delta, state)
          ) {
            return {
              type: "container",
              el: node,
              state,
              delta,
              isDiscreteMouse,
            };
          }
        }
        node = node.parentElement;
      }

      const { delta, isDiscreteMouse } = normalizeWheelInput(e, winHeight);
      return { type: "window", delta, isDiscreteMouse };
    };

    const onWheel = (e: WheelEvent) => {
      if (reducedMotionQuery.matches) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (Math.abs(e.deltaY) < 0.1) return;

      const now = performance.now();
      const resolution = findScrollTarget(e.target, e);

      if (resolution.type === "native") {
        return;
      }

      if (resolution.type === "container") {
        const { el, state, delta, isDiscreteMouse } = resolution;
        e.preventDefault();

        if (!state.isAnimating) {
          const top = el.scrollTop;
          state.current = top;
          state.target = top;
          state.lastWritten = top;
        } else if (!state.isUserScrolling) {
          // Immediately hand control back from an auto-scroll to the user's wheel
          state.target = state.current;
        }

        const step = computeFlickDelta(delta, isDiscreteMouse, now, state);
        state.isUserScrolling = true;
        state.damping = isDiscreteMouse ? WHEEL_DAMPING : TRACKPAD_DAMPING;
        state.target = clamp(state.target + step, state.maxScroll);
        state.isAnimating = true;
        ensureDriver();
        return;
      }

      // Main window momentum scroll
      e.preventDefault();

      if (winMetricsDirty) {
        winMetricsDirty = false;
        refreshWindowMetrics();
      }

      if (!winState.isAnimating) {
        const y = window.scrollY;
        winState.current = y;
        winState.target = y;
        winState.lastWritten = y;
      } else if (winState.glideActive) {
        // Immediately hand control back from an auto-scroll glide to wheel input
        winState.glideActive = false;
        winState.target = winState.current;
      }

      const step = computeFlickDelta(
        resolution.delta,
        resolution.isDiscreteMouse,
        now,
        winState
      );
      winState.damping = resolution.isDiscreteMouse
        ? WHEEL_DAMPING
        : TRACKPAD_DAMPING;
      winState.target = clamp(winState.target + step, winMaxScroll);
      winState.isAnimating = true;
      ensureDriver();
    };

    const onWindowScroll = () => {
      const actual = window.scrollY;
      if (!winState.isAnimating) {
        winState.current = actual;
        winState.target = actual;
        winState.lastWritten = actual;
        return;
      }
      if (Math.abs(actual - winState.lastWritten) > MANUAL_SYNC_TOLERANCE) {
        stopWindowAnimation();
      }
    };

    const onDocumentScrollCapture = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const state = containerStates.get(target);
      if (!state) return;

      const actual = target.scrollTop;
      if (!state.isAnimating) {
        state.current = actual;
        state.target = actual;
        state.lastWritten = actual;
        return;
      }
      if (Math.abs(actual - state.lastWritten) > MANUAL_SYNC_TOLERANCE) {
        stopContainerAnimation(target, state);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.clientX >= document.documentElement.clientWidth) {
        stopWindowAnimation();
        return;
      }
      const target = e.target;
      if (target instanceof HTMLElement) {
        const container = target.closest<HTMLElement>("[data-smooth-scroll]");
        if (container) {
          const state = containerStates.get(container);
          if (state && state.maxScroll > 0) {
            const rect = container.getBoundingClientRect();
            if (e.clientX >= rect.left + container.clientWidth) {
              stopContainerAnimation(container, state);
            }
          }
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(e.key)) return;

      const target = e.target instanceof HTMLElement ? e.target : null;
      const scrollContainer = target?.closest<HTMLElement>(
        "[data-smooth-scroll]"
      );

      if (scrollContainer) {
        const state = containerStates.get(scrollContainer);
        if (state) {
          stopContainerAnimation(scrollContainer, state);
        }
        return;
      }

      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }

      stopWindowAnimation();
    };

    const onResize = () => {
      winMetricsDirty = false;
      refreshWindowMetrics();
      const actualWin = clamp(window.scrollY, winMaxScroll);
      if (!winState.isAnimating) {
        winState.current = actualWin;
        winState.target = actualWin;
        winState.lastWritten = actualWin;
      }

      for (const [el, state] of containerStates.entries()) {
        if (!el.isConnected) {
          containerRO?.unobserve(el);
          containerStates.delete(el);
          continue;
        }
        refreshContainerMetrics(el, state);
        if (!state.isAnimating) {
          const actual = el.scrollTop;
          state.current = actual;
          state.target = actual;
          state.lastWritten = actual;
        }
      }
    };

    const onReducedMotionChange = () => {
      if (reducedMotionQuery.matches) {
        stopWindowAnimation();
        for (const [el, state] of containerStates.entries()) {
          stopContainerAnimation(el, state);
        }
        if (driverRafId) {
          window.cancelAnimationFrame(driverRafId);
          driverRafId = 0;
        }
      }
    };

    const onTouchStart = () => {
      if (winState.isAnimating && winState.glideActive) {
        stopWindowAnimation();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    document.addEventListener("scroll", onDocumentScrollCapture, {
      passive: true,
      capture: true,
    });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    reducedMotionQuery.addEventListener("change", onReducedMotionChange);

    return () => {
      if (activeController === controller) {
        activeController = null;
      }
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onWindowScroll);
      document.removeEventListener("scroll", onDocumentScrollCapture, {
        capture: true,
      });
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      reducedMotionQuery.removeEventListener("change", onReducedMotionChange);
      containerRO?.disconnect();
      contentMO?.disconnect();
      if (driverRafId) window.cancelAnimationFrame(driverRafId);
      containerStates.clear();
    };
  }, []);

  return null;
}

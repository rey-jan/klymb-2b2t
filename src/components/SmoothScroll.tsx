"use client";

import { useEffect } from "react";

type ScrollTarget = number | string | HTMLElement;

interface SmoothScrollController {
  scrollWindowTo: (targetY: number) => void;
  scrollContainerTo: (el: HTMLElement, targetTop: number) => void;
}

interface ContainerScrollState {
  current: number;
  target: number;
  lastWritten: number;
  lastTime: number;
  damping: number;
  rafId: number;
  isAnimating: boolean;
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

export function smoothScrollTo(target: ScrollTarget, offset = 0) {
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
    activeController.scrollWindowTo(y);
  } else {
    window.scrollTo({ top: y, behavior: "instant" });
  }
}

export function smoothScrollContainerTo(el: HTMLElement, targetTop: number) {
  if (typeof window === "undefined") return;

  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
  const clamped = Math.max(0, Math.min(maxScroll, targetTop));

  if (activeController && !isReducedMotion()) {
    activeController.scrollContainerTo(el, clamped);
  } else {
    el.scrollTop = clamped;
  }
}

function normalizeWheelInput(
  e: WheelEvent,
  pageHeight: number
): { delta: number; isDiscreteMouse: boolean } {
  if (e.deltaMode === 1) {
    // DOM_DELTA_LINE (e.g. Firefox mouse wheel)
    return { delta: e.deltaY * 36, isDiscreteMouse: true };
  }
  if (e.deltaMode === 2) {
    // DOM_DELTA_PAGE
    return { delta: e.deltaY * pageHeight * 0.85, isDiscreteMouse: true };
  }
  // DOM_DELTA_PIXEL: discrete mice typically emit integer steps >= 48px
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

function canElementScroll(
  el: HTMLElement,
  deltaY: number,
  state?: ContainerScrollState
): boolean {
  const maxScroll = el.scrollHeight - el.clientHeight;
  if (maxScroll <= 1) return false;

  const actualTop = el.scrollTop;
  if (deltaY < 0) {
    return actualTop > 0.5 || Boolean(state?.isAnimating && state.target > 0.5);
  }
  return (
    actualTop < maxScroll - 0.5 ||
    Boolean(state?.isAnimating && state.target < maxScroll - 0.5)
  );
}

function findScrollTarget(
  eventTarget: EventTarget | null,
  e: WheelEvent,
  states: Map<HTMLElement, ContainerScrollState>
):
  | { type: "container"; el: HTMLElement; delta: number; isDiscreteMouse: boolean }
  | { type: "native" }
  | { type: "window"; delta: number; isDiscreteMouse: boolean } {
  let node = eventTarget instanceof HTMLElement ? eventTarget : null;

  while (node && node !== document.body && node !== document.documentElement) {
    if (node.hasAttribute("data-smooth-scroll")) {
      const { delta, isDiscreteMouse } = normalizeWheelInput(
        e,
        node.clientHeight || window.innerHeight
      );
      if (canElementScroll(node, delta, states.get(node))) {
        return { type: "container", el: node, delta, isDiscreteMouse };
      }
    } else {
      const style = window.getComputedStyle(node);
      const isNativeScrollable =
        style.overflowY === "auto" ||
        style.overflowY === "scroll" ||
        style.overflowY === "overlay";
      if (isNativeScrollable) {
        const { delta } = normalizeWheelInput(
          e,
          node.clientHeight || window.innerHeight
        );
        if (canElementScroll(node, delta)) {
          return { type: "native" };
        }
      }
    }

    node = node.parentElement;
  }

  const { delta, isDiscreteMouse } = normalizeWheelInput(e, window.innerHeight);
  return { type: "window", delta, isDiscreteMouse };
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

    const winState = {
      current: window.scrollY,
      target: window.scrollY,
      lastWritten: window.scrollY,
      lastTime: 0,
      damping: WHEEL_DAMPING,
      rafId: 0,
      isAnimating: false,
      lastWheelTime: 0,
      lastWheelDir: 0,
      wheelStreak: 0,
    };

    const containerStates = new Map<HTMLElement, ContainerScrollState>();

    const getWindowMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const clamp = (value: number, max: number) =>
      Math.max(0, Math.min(max, value));

    const stopWindowAnimation = () => {
      if (winState.rafId) {
        window.cancelAnimationFrame(winState.rafId);
        winState.rafId = 0;
      }
      winState.isAnimating = false;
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
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
      state.isAnimating = false;
      const actual = el.scrollTop;
      state.current = actual;
      state.target = actual;
      state.lastWritten = actual;
      state.wheelStreak = 0;
    };

    const tickWindow = (now: number) => {
      const dt = getFrameDt(now, winState.lastTime || now - 16.67);
      winState.lastTime = now;

      winState.target = clamp(winState.target, getWindowMaxScroll());
      const diff = winState.target - winState.current;

      if (Math.abs(diff) < SNAP_THRESHOLD) {
        winState.current = winState.target;
        window.scrollTo({ top: winState.current, behavior: "instant" });
        winState.lastWritten = window.scrollY;
        winState.isAnimating = false;
        winState.rafId = 0;
        return;
      }

      const alpha = 1 - Math.exp(-winState.damping * dt);
      winState.current += diff * alpha;
      window.scrollTo({ top: winState.current, behavior: "instant" });
      winState.lastWritten = window.scrollY;
      winState.rafId = window.requestAnimationFrame(tickWindow);
    };

    const startWindowLoop = () => {
      if (!winState.isAnimating) {
        winState.isAnimating = true;
        winState.lastTime = performance.now();
        winState.rafId = window.requestAnimationFrame(tickWindow);
      }
    };

    const getOrCreateContainerState = (
      el: HTMLElement
    ): ContainerScrollState => {
      let state = containerStates.get(el);
      if (!state) {
        const top = el.scrollTop;
        state = {
          current: top,
          target: top,
          lastWritten: top,
          lastTime: 0,
          damping: WHEEL_DAMPING,
          rafId: 0,
          isAnimating: false,
          lastWheelTime: 0,
          lastWheelDir: 0,
          wheelStreak: 0,
        };
        containerStates.set(el, state);
      }
      return state;
    };

    const startContainerLoop = (
      el: HTMLElement,
      state: ContainerScrollState
    ) => {
      if (state.isAnimating) return;
      state.isAnimating = true;
      state.lastTime = performance.now();

      const tickContainer = (now: number) => {
        if (!el.isConnected) {
          if (state.rafId) window.cancelAnimationFrame(state.rafId);
          containerStates.delete(el);
          return;
        }

        const dt = getFrameDt(now, state.lastTime || now - 16.67);
        state.lastTime = now;

        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        state.target = clamp(state.target, maxScroll);
        const diff = state.target - state.current;

        if (Math.abs(diff) < SNAP_THRESHOLD) {
          state.current = state.target;
          el.scrollTop = state.current;
          state.lastWritten = el.scrollTop;
          state.isAnimating = false;
          state.rafId = 0;
          return;
        }

        const alpha = 1 - Math.exp(-state.damping * dt);
        state.current += diff * alpha;
        el.scrollTop = state.current;
        state.lastWritten = el.scrollTop;
        state.rafId = window.requestAnimationFrame(tickContainer);
      };

      state.rafId = window.requestAnimationFrame(tickContainer);
    };

    const pruneDisconnectedContainers = () => {
      for (const [el, state] of containerStates.entries()) {
        if (!el.isConnected) {
          if (state.rafId) window.cancelAnimationFrame(state.rafId);
          containerStates.delete(el);
        }
      }
    };

    const controller: SmoothScrollController = {
      scrollWindowTo: (destY) => {
        const maxWin = getWindowMaxScroll();
        const clamped = clamp(destY, maxWin);

        if (!winState.isAnimating) {
          winState.current = window.scrollY;
          winState.lastWritten = window.scrollY;
        }
        winState.wheelStreak = 0;
        winState.damping = JUMP_DAMPING;
        winState.target = clamped;

        if (Math.abs(winState.target - winState.current) < SNAP_THRESHOLD) {
          window.scrollTo({ top: clamped, behavior: "instant" });
          winState.current = window.scrollY;
          winState.target = window.scrollY;
          winState.lastWritten = window.scrollY;
          return;
        }
        startWindowLoop();
      },
      scrollContainerTo: (el, destTop) => {
        const maxEl = Math.max(0, el.scrollHeight - el.clientHeight);
        const clamped = clamp(destTop, maxEl);
        const state = getOrCreateContainerState(el);

        if (!state.isAnimating) {
          state.current = el.scrollTop;
          state.lastWritten = el.scrollTop;
        }
        state.wheelStreak = 0;
        state.damping = JUMP_DAMPING;
        state.target = clamped;

        if (Math.abs(state.target - state.current) < SNAP_THRESHOLD) {
          el.scrollTop = clamped;
          state.current = el.scrollTop;
          state.target = el.scrollTop;
          state.lastWritten = el.scrollTop;
          return;
        }
        startContainerLoop(el, state);
      },
    };
    activeController = controller;

    const onWheel = (e: WheelEvent) => {
      if (reducedMotionQuery.matches) return;
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaY) < 0.1) return;

      pruneDisconnectedContainers();
      const now = performance.now();

      const resolution = findScrollTarget(e.target, e, containerStates);

      if (resolution.type === "native") {
        return;
      }

      if (resolution.type === "container") {
        const { el, delta, isDiscreteMouse } = resolution;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const state = getOrCreateContainerState(el);

        e.preventDefault();

        if (!state.isAnimating) {
          state.current = el.scrollTop;
          state.target = el.scrollTop;
          state.lastWritten = el.scrollTop;
        }

        const step = computeFlickDelta(delta, isDiscreteMouse, now, state);
        state.damping = isDiscreteMouse ? WHEEL_DAMPING : TRACKPAD_DAMPING;
        state.target = clamp(state.target + step, maxScroll);
        startContainerLoop(el, state);
        return;
      }

      // Main window momentum scroll
      e.preventDefault();

      if (!winState.isAnimating) {
        winState.current = window.scrollY;
        winState.target = window.scrollY;
        winState.lastWritten = window.scrollY;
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
      winState.target = clamp(winState.target + step, getWindowMaxScroll());
      startWindowLoop();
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
      // Immediately yield control if user grabs the browser's main scrollbar
      if (e.clientX >= document.documentElement.clientWidth) {
        stopWindowAnimation();
        return;
      }
      const target = e.target;
      if (target instanceof HTMLElement) {
        const container = target.closest<HTMLElement>("[data-smooth-scroll]");
        if (container) {
          const rect = container.getBoundingClientRect();
          // Clicking near the container's right scrollbar edge yields immediately
          if (
            container.scrollHeight > container.clientHeight &&
            e.clientX >= rect.left + container.clientWidth
          ) {
            const state = containerStates.get(container);
            if (state) stopContainerAnimation(container, state);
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
      const maxWin = getWindowMaxScroll();
      const actualWin = clamp(window.scrollY, maxWin);
      winState.target = clamp(winState.target, maxWin);
      winState.current = clamp(winState.current, maxWin);
      if (!winState.isAnimating) {
        winState.current = actualWin;
        winState.target = actualWin;
        winState.lastWritten = actualWin;
      }

      for (const [el, state] of containerStates.entries()) {
        if (!el.isConnected) {
          if (state.rafId) window.cancelAnimationFrame(state.rafId);
          containerStates.delete(el);
          continue;
        }
        const maxEl = Math.max(0, el.scrollHeight - el.clientHeight);
        state.target = clamp(state.target, maxEl);
        state.current = clamp(state.current, maxEl);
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
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    document.addEventListener("scroll", onDocumentScrollCapture, {
      passive: true,
      capture: true,
    });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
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
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      reducedMotionQuery.removeEventListener("change", onReducedMotionChange);
      if (winState.rafId) window.cancelAnimationFrame(winState.rafId);
      for (const state of containerStates.values()) {
        if (state.rafId) window.cancelAnimationFrame(state.rafId);
      }
      containerStates.clear();
    };
  }, []);

  return null;
}

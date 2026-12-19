"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorFallback({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "An unexpected issue interrupted the page.";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-5 py-16 text-[var(--foreground)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-7 shadow-[var(--card-shadow)]">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF4D2D]/12 text-[var(--accent-text)]"
          >
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
              Something went wrong
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              Context War hit an unexpected error.
            </p>
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          {message}
        </p>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--inverse-bg)] px-5 py-2.5 text-xs font-semibold text-[var(--inverse-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] dark:hover:text-[#141210] cursor-pointer"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Try again</span>
          </button>
        </div>
      </div>
    </main>
  );
}

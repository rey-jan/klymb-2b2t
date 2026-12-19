"use client";

import React from "react";
import { ArrowUp } from "lucide-react";
import { smoothScrollTo } from "./SmoothScroll";

export function HowItWorksFooter() {
  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--background)]">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 py-7 text-xs text-[var(--ink-secondary)] sm:px-8 lg:px-12">
        <span className="font-medium text-[var(--foreground)]">
          Context War
        </span>

        <div className="flex items-center gap-5">
          <span className="text-[var(--ink-secondary)]">Team 2B2T</span>
          <button
            type="button"
            onClick={() => smoothScrollTo("top")}
            aria-label="Scroll back to top of page"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp aria-hidden="true" className="h-3 w-3" />
          </button>
        </div>
      </div>
    </footer>
  );
}

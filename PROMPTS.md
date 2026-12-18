# AI Usage & Prompt Log (Team 2B2T)

## Reyansh (Frontend)

### 2026-12-18 15:14 UTC — Initial Context War UI (mock data)
- **What I asked:** Build a dark-mode frontend for Context War with a question/JSON input box, 3 quick sample buttons (eligible, ineligible, insufficient info), an Analyze button, a verdict badge, 1–5 highlighted proof cards, and dimmed-out filtered records using mock data.
- **Files changed:** `src/app/page.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/mockData.ts`, `src/components/types.ts`
- **Summary / result:** Ran the mock UI locally; layout worked, but it felt cramped with a bright white scrollbar and too much purple/border clutter.

### 2026-12-18 15:30 UTC — UI cleanup pass
- **What I asked:** Clean up the visual layout by tightening the color palette, widening the container, styling a dark scrollbar, and adding a Grader JSON toggle.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`
- **Summary / result:** UI looked much cleaner locally, but introduced a hydration mismatch on `Analyzed at {result.analyzedAt}`.

### 2026-12-18 15:35 UTC — Fix hydration mismatch
- **What I asked:** Fix the hydration mismatch on `Analyzed at {result.analyzedAt}` while keeping the cleaned-up UI (wider container, dark scrollbar, neutral zinc cards, Visual Proof / Grader JSON toggle, and copy button).
- **Files changed:** `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`
- **Summary / result:** Hydration warning cleared up locally; next blocker was a Vercel build error during prerendering.

### 2026-12-18 16:01 UTC — Fix Next.js 16 prerender build error
- **What I asked:** Fix the Next.js 16 prerender error caused by calling `new Date().toLocaleTimeString(...)` during initial render in `mockData.ts` by defaulting `analyzedAt` to `"Sample"` and only computing the timestamp on client Analyze clicks.
- **Files changed:** `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`
- **Summary / result:** `npm run build` passed, Vercel deployment turned green after setting Framework Preset to Next.js, and the PR merged into `main`.

### 2026-12-18 17:17 UTC — Wire frontend to live backend API
- **What I asked:** Connect the frontend to `POST /api/context-war/analyze`, send `{ case_id, question, documents }` on clicking Analyze, render `{ decision, evidence, explanation, superseded_ids, doc_classifications }`, keep mock data only as a fallback with a subtle badge/banner, and make Grader JSON show strictly `{ decision, evidence }`.
- **Files changed:** `src/components/types.ts`, `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`
- **Summary / result:** Merged cleanly with Krishna's `gemini-3.5-flash-lite` update on `main`; ready to push `reyansh`, configure `GEMINI_API_KEY` on Vercel + `.env.local`, and test live.

### 2026-12-18 18:57 UTC — Linear/Vercel SaaS UI redesign
- **What I asked:** Redesign the Context War frontend into a clean Linear/Vercel-style SaaS layout with a sticky glass navbar, hero scrolling to the workbench, visual document cards (with a Cards | Raw JSON toggle), animated verdict banner, collapsible filtered/superseded section with strikethrough badges, 3-step How It Works strip, and minimal footer—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/types.ts`, `src/components/authority.ts`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Summary / result:** Rebuilt the UI with pure CSS/Tailwind animations, visual context cards, syntax-colored Grader JSON, and full `POST /api/context-war/analyze` + mock fallback behavior kept intact.

### 2026-12-18 19:20 UTC — Editorial light UI with custom cursor & scroll motion
- **What I asked:** Ditch the dark SaaS look and rebuild the Context War frontend into a high-contrast editorial light experience (`#F6F5F1` paper canvas, `#FFFFFF` cards, `#111111` ink, `#FF4D2D` vermilion accent) with a custom lerp cursor, magnetic CTAs, scroll progress bar, IntersectionObserver scroll reveals, hero parallax + rules ticker, and cursor-tracking card spotlights—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/CustomCursor.tsx`, `src/components/MagneticButton.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/ScrollReveal.tsx`, `src/components/SpotlightCard.tsx`, `src/components/authority.ts`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/InputPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Summary / result:** Shipped the editorial light redesign with smooth transform/opacity animations, full reduced-motion and touch-device guards, and all `POST /api/context-war/analyze` + mock fallback logic untouched.

### 2026-12-18 19:59 UTC — UI polish fixes, smooth scrolling & clickable cards
- **What I asked:** Remove the floating top navbar and the hero marquee ticker strip, add inertial `requestAnimationFrame` wheel + anchor smooth scrolling (bypassing inner scrollable containers), drop the `SAMPLE CASES` / `ACTIVE PRESET` labels, fix the Context Pool cards so they show titles + compact summaries and click to expand JSON without scroll trapping (`overscroll-behavior: contain`), and make Filtered Out rows click-anywhere to expand—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/Navbar.tsx` (deleted), `src/components/HeroSection.tsx`, `src/components/SpotlightCard.tsx`, `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Summary / result:** Also caught and fixed the `shrink-0` bug where `.cw-spotlight { overflow: hidden }` was clipping Context Pool cards inside the `flex-col` scroll container; smooth scroll, click-anywhere JSON accordions, and clean hero flow all verified with `tsc`, `eslint`, and `next build`.

### 2026-12-18 21:25 UTC — Final UI cleanup pass
- **What I asked:** Remove the `</> Format` button in Raw JSON mode, remove the hero eyebrow bar and tighten top spacing above "Cut the noise", drop the `INTERACTIVE EVALUATOR` label above Live Workbench, and simplify the footer to just `Context War`, `Team 2B2T`, and a smooth `Back to top ↑` button—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/HeroSection.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/HowItWorksFooter.tsx`
- **Summary / result:** Cleaned out the extra labels, unused `handleFormatJson` / `Code2` code, and footer clutter while keeping all live API + mock fallback behavior and smooth scrolling intact.

### 2026-12-18 21:30 UTC — Tab animation fix, inner smooth scroll, hover linking & shortcuts
- **What I asked:** Fix the Grader JSON → Visual Proof animation flash with a keyed container and staggered `animation-fill-mode: both` reveals, upgrade smooth scrolling so both the window and `[data-smooth-scroll]` inner containers (Context Pool list and Raw JSON textarea) glide with a rAF lerp loop and sync on manual scrolling, add two-way hover linking between Context Pool and Proof/Filtered cards, add an animated analysis stepper (`Scanning context pool…` → `Resolving draft vs. final policy…` → `Selecting minimal 1–5 citations…`), and add `Ctrl/Cmd+Enter`, `1`/`2`/`3`, and `J` shortcuts—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/SpotlightCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/InputPanel.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Summary / result:** Wired all four upgrades cleanly with live API + mock fallback untouched, added a tiny shortcut hint pill in the footer, and verified everything passes `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-18 21:40 UTC — Frame-rate-independent momentum scroll & smart Context Pool auto-scroll
- **What I asked:** Fix choppy mouse-wheel scrolling by locking CSS `scroll-behavior: auto`, upgrading window and inner container scrolling to frame-rate-independent momentum coasting (with mouse vs. trackpad normalization and instant manual scrollbar/key/resize sync), cutting unnecessary cursor/scroll repaints, and adding smart auto-scroll that smoothly centers a hover-linked Context Pool card only when it's completely out of view—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/CustomCursor.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/HeroSection.tsx`, `src/components/RecordCard.tsx`, `src/components/InputPanel.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Summary / result:** Switched to exponential dt damping (`WHEEL_DAMPING` / `TRACKPAD_DAMPING` / `JUMP_DAMPING`), added `smoothScrollContainerTo` for out-of-view Context Pool cards with zero scrolling when already visible, eliminated idle cursor rAF churn, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-18 22:12 UTC — Interactive pull-cord dark mode toggle
- **What I asked:** Add a minimal hanging pull-cord dark mode toggle at the top-right edge with hover sway, click tug and drag-down spring physics, a warm charcoal/espresso editorial dark theme, radial View Transitions reveal from the cord anchor (with color fade fallback), flash-free `localStorage` persistence, custom cursor reactions, and reduced-motion support—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/PullCordToggle.tsx` (new), `src/components/CustomCursor.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/authority.ts`
- **Summary / result:** Built the spring-damped SVG pull cord with progressive pull tension, threshold detent flip, snap-back bounce, and pendulum sway, wired warm espresso dark tokens plus Tailwind `dark:` verdict badges across every section, kept `src/lib/solver.ts` / API routes / deps untouched, and verified everything passes `tsc --noEmit`, `eslint`, and `next build`.

## Krishna (Backend)

### 2026-12-18 15:14 UTC — Context War backend routes and solver
- **What I asked:** Build the types, input validator, Gemini 2.5 Flash solver with post-validation, and the `/api/context-war` and `/api/context-war/analyze` POST routes without touching UI, config, or running `npm install`.
- **Files changed:** `src/lib/types.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **Summary / result:** Initial local `curl` failed with missing `@google/genai` (fixed with `npm install`), then returned a 404 saying `gemini-2.5-flash` is unavailable and to switch to `gemini-3.5-flash-lite`.

### 2026-12-18 17:30 UTC — Switch Gemini model to gemini-3.5-flash-lite
- **What I asked:** Switch the Gemini model name in `src/lib/solver.ts` from `gemini-2.5-flash` to `gemini-3.5-flash-lite` to match the API error.
- **Files changed:** `src/lib/solver.ts`
- **Summary / result:** Local `curl` test against `/api/context-war` returned `{"decision":"eligible","evidence":["D1","D3","D5"]}` cleanly and merged into `main`.

### 2026-12-18 18:17 UTC — Optimize solver latency, retries, and Context War rubric
- **What I asked:** Speed up `src/lib/solver.ts` by compacting inputs, capping output tokens, minimizing thinking tokens, adding a faster grader path, reusing the SDK client, adding 12s timeouts + retries for 503/429/network errors, exporting `maxDuration = 60` on both routes, enforcing the exact 100-point rubric, and keeping strict post-validation without touching UI or running `npm install`.
- **Files changed:** `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **Summary / result:** Added compact prompts, `ThinkingLevel.MINIMAL`, `solveContextWarFast` for `/api/context-war`, client reuse with 2-retry backoff + 12s per-attempt timeout (SDK internal retries disabled), `maxDuration = 60`, strict rubric + post-validation; `tsc --noEmit` and `eslint` passed (`next build` was blocked offline only on Google Fonts).

### 2026-12-18 18:36 UTC — Add multi-model fallback chain for fast failover
- **What I asked:** Replace single-model retries in `src/lib/solver.ts` with a prioritized fallback chain (`DEFAULT_MODELS` overridable via `GEMINI_MODELS`), fast 9s per-model timeout, immediate failover on 503/429/404/timeout/network errors with logging, and keep both routes' response contracts and `maxDuration = 60` intact.
- **Files changed:** `src/lib/solver.ts`, `src/lib/types.ts`, `src/app/api/context-war/analyze/route.ts`
- **Summary / result:** Added ordered failover across the 6 Gemini models (plus `GEMINI_MODELS` env override, thinking-config 400 fallback, and optional `model_used` on `/api/context-war/analyze`) while keeping `/api/context-war` strictly `{ decision, evidence }`.

### 2026-12-18 18:53 UTC — Raise model timeout to 15s and broaden failover
- **What I asked:** Fix `HTTP 400: Manually set deadline 9s is too short. Minimum allowed deadline is 10s` by bumping per-model timeout to 15s and failing over on any non-fatal-API-key error with status-code logging.
- **Files changed:** `src/lib/solver.ts`
- **Summary / result:** Bumped `REQUEST_TIMEOUT_MS` to `15_000` and replaced status-allowlist checks with `isFatalApiKeyError` so only invalid/missing API key errors stop the fallback loop.
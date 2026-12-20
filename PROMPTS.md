# AI Usage & Prompt Log — Team 2B2T (Context War)

Chronological engineering log of how **Reyansh** and **Krishna** paired AI coding tools with manual browser inspection, `curl` / stress-harness testing, read-only root-cause audits, and disciplined reverts to build **Context War** across **89 logged iterations** (`2026-12-18 15:14 UTC` to `2026-12-20 14:38 UTC`, ~47.5 hours).

> **How to read this log:** Every entry records the exact intent, files touched, verification outcome—including regressions, dead ends, and deliberate reverts—and why the next pass followed. Earlier entries capture full requests; rapid polish passes match the concise session records. No prompts or benchmark metrics were fabricated.

---

## 1. At-a-Glance Engineering Discipline

| Dimension | How We Worked |
| --- | --- |
| **Team split** | **Reyansh (71 entries):** Frontend UI/UX, interaction physics, performance profiling, accessibility, unseen brutal holdout (`41–50`), latency diagnostics, and the soft-cooldown + `LOW`-thinking failover architecture. **Krishna (18 entries):** Core API routes, Gemini integration, 2-phase dual-model consensus + auditor tie-breaker, `ThinkingLevel.MEDIUM` & `check`/`keep:` pruning rubric, equal-authority policy conflict rule, branding, and the 40-case stress harness. |
| **Scope guardrails** | Almost every frontend prompt explicitly forbade touching `src/lib/solver.ts`, `/api/context-war`, `tests/`, or `package.json`. Every backend pass isolated changes to `solver.ts` / `route.ts` / `tests/`. High-risk fixes started with **read-only diagnosis first** (`2026-12-19 12:01 UTC`) before any code edits were approved. |
| **Willingness to revert** | We never forced an unstable AI patch. When a 7th few-shot fixed Case 35 (`+12 pts`) but regressed Case 22 (`-76 pts`), we immediately reverted to clean `1f080b8` (`2026-12-20 12:03 UTC`), trimmed to 3 concise 1-line rules, and later solved Case 35 cleanly with a single scoped line (`13:39 UTC`). |
| **Verification loop** | Every code pass ran `npx tsc --noEmit`, `npm run lint`, and `npm run build`, followed by offline `--validate` integrity checks and live sequential `curl` / Node sweeps against Vercel matching the grader's `30s` timeout. |
| **Final production proof** | Verified **`55 / 55` decisions, `55 / 55` exact minimal evidence (`100.00 / 100`), `0` errors/timeouts** live on `https://klymb-2b2t.vercel.app/api/context-war` (`5.75s` avg / `15.40s` max across 5 FAQs + 40 core/30-doc cases + 10 unseen brutal holdout cases including a 60-doc packet). |

---

## 2. Key Iterative Steering Arcs (Why We Never Accepted First Outputs)

| Arc | Path Taken (First Attempt → Dead Ends / Reverts → Final Production State) |
| --- | --- |
| **Solver accuracy & minimal evidence** | `gemini-2.5-flash` 404 → `gemini-3.5-flash-lite` → `ThinkingLevel.MINIMAL` → read-only Case 09 over-citation audit → stripped leading `check` scratchpad (`<=25` → `<=45` → `<=55` → `<=65` words) + `ThinkingLevel.MEDIUM` (`4096` tokens) + `keep:` pruning → 6 neutral few-shots → reverted bloated 7th few-shot after Case 22 regression → aligned Official FAQ #3 partial amendments vs. full replacements + disqualifier-first ordering + single-cause `insufficient_info` → Krishna's 1-line equal-authority conflicting-policies rule → **`55 / 55` (`100.00 / 100`) exact**. |
| **Consensus & peak-traffic resilience** | 6-model serial failover (9s hit HTTP 400 min deadline → 15s → 10s + 25s budget) → dropped `gemini-4-hydrogen` (empty outputs) + 6h-capped 429 cooldowns → upgraded to **2-Phase Parallel Dual-Model Consensus + Senior Auditor Tie-Breaker** with hedged straggler cutoff & anti-merge rule → peak-hour live test (`51/55`, 4 timeouts) exposed a cooldown bug aborting at `11.4s` with `13.6s` budget unused → split hard (`404`/RPD) vs. soft (`20s`) cooldowns, zero-waste retry queue, `ThinkingLevel.LOW` emergency survival pass, and 504 `Deadline expired` detection → **`0` fails across 55 live prod calls**. |
| **Hero visual & 0%-idle performance** | Dark SaaS → editorial light → split SaaS with animated `HeroProofPreview` → fixed initial `opacity: 0` washout → boxed Canvas 2D dot field → full-bleed grid-aligned Canvas → dirty-rect Canvas (still lagged) → GPU CSS dot mask (smooth but static) → individual magnetic DOM dots with swept-segment fast-swipe capture & `25ms` wake decay at **0% idle CPU**. |
| **Custom cursor, glow & pull-cord physics** | Oversized `76px`/`80px` circles → `22px` offset black pills (lost morph vibe) → compact centered circular morph (`42px`/`50px`) above modal (`z-[9999]`). Card glow tuned from wide peach wash → invisible `1px` rim → balanced `1.5px` rim + tight aura. Pull-cord dark toggle fixed from ~5 FPS clip-path lag & `42px` stiff drag → single-rAF `.cw-no-transitions` swap, `18px` threshold, and continuous `Math.tanh`/softplus damped-spring rope physics. |
| **Plain-English UX & workbench craft** | Jargon + pre-loaded sample → noisy CGPA sliders → compact stackable twist toggles (`Late fix`, `Conflicting doc`, `Missing doc`, `Extra noise`) → empty default + multi-file append modal + auto-grouped Workspace Tray + `Fill question` + live chip matching + clamped Step 1–3 loader (`35s` `AbortController`) + hydration-safe `localStorage` + softened terracotta active buttons matching the warm cream/espresso palette. |

---

## 3. Reyansh — Frontend, Interactions & Solver Latency/Rubric Passes (71 entries)

### 2026-12-18 15:14 UTC — Initial Context War UI (mock data)
- **Prompt / intent:** Build a dark-mode frontend for Context War with a question/JSON input box, 3 quick sample buttons (eligible, ineligible, insufficient info), an Analyze button, a verdict badge, 1–5 highlighted proof cards, and dimmed-out filtered records using mock data.
- **Files changed:** `src/app/page.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/mockData.ts`, `src/components/types.ts`
- **Result & next revision:** Ran the mock UI locally; layout worked, but it felt cramped with a bright white scrollbar and too much purple/border clutter.

### 2026-12-18 15:30 UTC — UI cleanup pass
- **Prompt / intent:** Clean up the visual layout by tightening the color palette, widening the container, styling a dark scrollbar, and adding a Grader JSON toggle.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`
- **Result & next revision:** UI looked much cleaner locally, but introduced a hydration mismatch on `Analyzed at {result.analyzedAt}`.

### 2026-12-18 15:35 UTC — Fix hydration mismatch
- **Prompt / intent:** Fix the hydration mismatch on `Analyzed at {result.analyzedAt}` while keeping the cleaned-up UI (wider container, dark scrollbar, neutral zinc cards, Visual Proof / Grader JSON toggle, and copy button).
- **Files changed:** `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`
- **Result & next revision:** Hydration warning cleared up locally; next blocker was a Vercel build error during prerendering.

### 2026-12-18 16:01 UTC — Fix Next.js 16 prerender build error
- **Prompt / intent:** Fix the Next.js 16 prerender error caused by calling `new Date().toLocaleTimeString(...)` during initial render in `mockData.ts` by defaulting `analyzedAt` to `"Sample"` and only computing the timestamp on client Analyze clicks.
- **Files changed:** `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`
- **Result & verification:** `npm run build` passed, Vercel deployment turned green after setting Framework Preset to Next.js, and the PR merged into `main`.

### 2026-12-18 17:17 UTC — Wire frontend to live backend API
- **Prompt / intent:** Connect the frontend to `POST /api/context-war/analyze`, send `{ case_id, question, documents }` on clicking Analyze, render `{ decision, evidence, explanation, superseded_ids, doc_classifications }`, keep mock data only as a fallback with a subtle badge/banner, and make Grader JSON show strictly `{ decision, evidence }`.
- **Files changed:** `src/components/types.ts`, `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`
- **Result & verification:** Merged cleanly with Krishna's `gemini-3.5-flash-lite` update on `main`; ready to push `reyansh`, configure `GEMINI_API_KEY` on Vercel + `.env.local`, and test live.

### 2026-12-18 18:57 UTC — Linear/Vercel SaaS UI redesign
- **Prompt / intent:** Redesign the Context War frontend into a clean Linear/Vercel-style SaaS layout with a sticky glass navbar, hero scrolling to the workbench, visual document cards (with a Cards | Raw JSON toggle), animated verdict banner, collapsible filtered/superseded section with strikethrough badges, 3-step How It Works strip, and minimal footer—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/types.ts`, `src/components/authority.ts`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Result & next revision:** Rebuilt the UI with pure CSS/Tailwind animations, visual context cards, syntax-colored Grader JSON, and full `POST /api/context-war/analyze` + mock fallback behavior kept intact. Later pivoted away from the dark SaaS aesthetic to stand out visually.

### 2026-12-18 19:20 UTC — Editorial light UI with custom cursor & scroll motion
- **Prompt / intent:** Ditch the dark SaaS look and rebuild the Context War frontend into a high-contrast editorial light experience (`#F6F5F1` paper canvas, `#FFFFFF` cards, `#111111` ink, `#FF4D2D` vermilion accent) with a custom lerp cursor, magnetic CTAs, scroll progress bar, IntersectionObserver scroll reveals, hero parallax + rules ticker, and cursor-tracking card spotlights—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/CustomCursor.tsx`, `src/components/MagneticButton.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/ScrollReveal.tsx`, `src/components/SpotlightCard.tsx`, `src/components/authority.ts`, `src/components/Navbar.tsx`, `src/components/HeroSection.tsx`, `src/components/InputPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Result & verification:** Shipped the editorial light redesign with smooth transform/opacity animations, full reduced-motion and touch-device guards, and all `POST /api/context-war/analyze` + mock fallback logic untouched.

### 2026-12-18 19:59 UTC — UI polish fixes, smooth scrolling & clickable cards
- **Prompt / intent:** Remove the floating top navbar and the hero marquee ticker strip, add inertial `requestAnimationFrame` wheel + anchor smooth scrolling (bypassing inner scrollable containers), drop the `SAMPLE CASES` / `ACTIVE PRESET` labels, fix the Context Pool cards so they show titles + compact summaries and click to expand JSON without scroll trapping (`overscroll-behavior: contain`), and make Filtered Out rows click-anywhere to expand—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/Navbar.tsx` (deleted), `src/components/HeroSection.tsx`, `src/components/SpotlightCard.tsx`, `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Result & verification:** Also caught and fixed the `shrink-0` bug where `.cw-spotlight { overflow: hidden }` was clipping Context Pool cards inside the `flex-col` scroll container; smooth scroll, click-anywhere JSON accordions, and clean hero flow all verified with `tsc`, `eslint`, and `next build`.

### 2026-12-18 21:25 UTC — UI cleanup pass
- **Prompt / intent:** Remove the `</> Format` button in Raw JSON mode, remove the hero eyebrow bar and tighten top spacing above "Cut the noise", drop the `INTERACTIVE EVALUATOR` label above Live Workbench, and simplify the footer to just `Context War`, `Team 2B2T`, and a smooth `Back to top ↑` button—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/HeroSection.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/HowItWorksFooter.tsx`
- **Result & verification:** Cleaned out the extra labels, unused `handleFormatJson` / `Code2` code, and footer clutter while keeping all live API + mock fallback behavior and smooth scrolling intact.

### 2026-12-18 21:30 UTC — Tab animation fix, inner smooth scroll, hover linking & shortcuts
- **Prompt / intent:** Fix the Grader JSON → Visual Proof animation flash with a keyed container and staggered `animation-fill-mode: both` reveals, upgrade smooth scrolling so both the window and `[data-smooth-scroll]` inner containers (Context Pool list and Raw JSON textarea) glide with a rAF lerp loop and sync on manual scrolling, add two-way hover linking between Context Pool and Proof/Filtered cards, add an animated analysis stepper (`Scanning context pool…` → `Resolving draft vs. final policy…` → `Selecting minimal 1–5 citations…`), and add `Ctrl/Cmd+Enter`, `1`/`2`/`3`, and `J` shortcuts—without touching `src/lib/solver.ts`, API routes, or running `npm install`.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/SpotlightCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `src/components/InputPanel.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Result & verification:** Wired all four upgrades cleanly with live API + mock fallback untouched, added a tiny shortcut hint pill in the footer, and verified everything passes `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-18 21:40 UTC — Frame-rate-independent momentum scroll & smart Context Pool auto-scroll
- **Prompt / intent:** Fix choppy mouse-wheel scrolling by locking CSS `scroll-behavior: auto`, upgrading window and inner container scrolling to frame-rate-independent momentum coasting (with mouse vs. trackpad normalization and instant manual scrollbar/key/resize sync), cutting unnecessary cursor/scroll repaints, and adding smart auto-scroll that smoothly centers a hover-linked Context Pool card only when it's completely out of view—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/app/globals.css`, `src/components/SmoothScroll.tsx`, `src/components/CustomCursor.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/HeroSection.tsx`, `src/components/RecordCard.tsx`, `src/components/InputPanel.tsx`, `src/components/ContextWarWorkspace.tsx`
- **Result & verification:** Switched to exponential dt damping (`WHEEL_DAMPING` / `TRACKPAD_DAMPING` / `JUMP_DAMPING`), added `smoothScrollContainerTo` for out-of-view Context Pool cards with zero scrolling when already visible, eliminated idle cursor rAF churn, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-18 22:12 UTC — Interactive pull-cord dark mode toggle
- **Prompt / intent:** Add a minimal hanging pull-cord dark mode toggle at the top-right edge with hover sway, click tug and drag-down spring physics, a warm charcoal/espresso editorial dark theme, radial View Transitions reveal from the cord anchor (with color fade fallback), flash-free `localStorage` persistence, custom cursor reactions, and reduced-motion support—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/PullCordToggle.tsx` (new), `src/components/CustomCursor.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/ScrollProgressBar.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/authority.ts`
- **Result & next revision:** Built the spring-damped SVG pull cord with progressive pull tension, threshold detent flip, snap-back bounce, and pendulum sway, wired warm espresso dark tokens plus Tailwind `dark:` verdict badges across every section, and passed `tsc --noEmit`, `eslint`, and `next build`. Testing caught mount clipping and ~5 FPS switch lag, fixed next.

### 2026-12-18 22:27 UTC — Fix pull-cord clipping, drag-only trigger & smooth 60 FPS switch
- **Prompt / intent:** Fix the clipped top mount/fixture positioning so the full cord assembly sits clearly inside the viewport inward from the scrollbar, disable instant toggle on plain click/tap so only dragging past the pull threshold switches themes (keeping hover sway and spring bounce), and fix the ~5 FPS theme-switch lag by removing heavy full-screen clip-path/broad CSS transitions in favor of a lightweight GPU-friendly fade—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/PullCordToggle.tsx`, `src/app/globals.css`
- **Result & verification:** Moved the complete canopy mount/collar/eyelet fixture to `top-[10px] right-4 sm:right-6 lg:right-8` with `overflow-visible` SVG, made pointer clicks play only a subtle elastic nudge while downward drags past `42px` flip the theme with tension glow and bounce, replaced View Transitions `clip-path` and broad per-node transitions with a single compositor-only opacity scrim (`240ms`), and verified `tsc --noEmit`, `eslint`, and `next build` pass.

### 2026-12-18 22:31 UTC — Single-rAF smooth scroll, magnetic cord hover & instant theme swap
- **Prompt / intent:** Eliminate remaining scroll lag with a single rAF driver and cached layout metrics (no per-frame `scrollHeight`/`getBoundingClientRect` reads), remove the `PULL` cursor bubble on the pull cord, add smooth magnetic hover attraction toward the cursor (keeping drag-down threshold toggle), and remove remaining theme-switch lag by disabling simultaneous per-element transitions during the swap—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/SmoothScroll.tsx`, `src/components/PullCordToggle.tsx`, `src/components/CustomCursor.tsx`, `src/app/globals.css`
- **Result & verification:** Unified window + container momentum scrolling into one shared rAF loop backed by `ResizeObserver`/`MutationObserver` metric caching (and dropped `getComputedStyle` walks on wheel events), removed `data-cursor="PULL"` and added `150px` smoothstep magnetic lean with cached anchor coords on the pull cord, added `.cw-no-transitions` during the swap with a fast `180ms` GPU scrim fade, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-19 09:44 UTC — Pull-cord offset, scroll hover sync, smoother cards & copy cleanup
- **Prompt / intent:** Nudge the pull-cord toggle further left away from the scrollbar, fix the stuck hover highlight when scrolling without moving the mouse (synced per scroll animation frame for both the main page and Context Pool), keep Context Pool auto-scroll smooth without fighting wheel input, cut heavy card highlight/dim transitions and repaints during scroll, and remove the `Precedence`, `Schema`, and `F1` labels—leaving `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/SmoothScroll.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/HowItWorksFooter.tsx`, `src/app/globals.css`
- **Result & verification:** Shifted the cord to `right-8 sm:right-12 lg:right-16`, added rAF-throttled stationary-cursor hit testing on page and Context Pool scrolls, made auto-scroll yield cleanly to user wheel scrolling, stripped heavy shadow/ring/transform transitions from card hover states, dropped the three jargon badges from How It Works, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-19 09:58 UTC — Reorder page flow, plain-English walkthrough & accessibility polish
- **Prompt / intent:** Reorder the page into Hero → How It Works → How to Use → Live Workbench → minimal single-line Footer so first-time visitors aren't overwhelmed, explain everything in plain English without jargon, tuck tips/shortcuts and ignored docs behind clean toggles, add a gentle cue by Analyze before running, keep `.json`/`.txt` upload working, tighten contrast/focus/heading/reduced-motion accessibility, and leave `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksSection.tsx` (new), `src/components/HowToUseSection.tsx` (new), `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/MagneticButton.tsx`, `src/components/ScrollReveal.tsx`
- **Result & verification:** Split out clean alternating How It Works (with minimal visual previews) and How to Use (with collapsible shortcuts cue) sections before the workbench, added client-side `.json`/`.txt` upload + drag-and-drop, collapsed ignored docs by default, added a skip link and better light/dark contrast + focus rings + reduced-motion handling, removed the leftover `Methodology` eyebrow and footer shortcut pill, and verified `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:04 UTC — Declutter Live Workbench cards & copy
- **Prompt / intent:** Declutter the Live Workbench by collapsing Cited Proof cards by default to rank, ID, title, and a one-line reason (click anywhere to expand fields + JSON), simplifying Context Pool cards to ID, title, and one subtle authority tag, stripping redundant micro-text/timestamps/subtitles/source footers/percentage badges, shortening verdict explanations to 1–2 crisp sentences, simplifying the Sample Preview badge to a dot label (`Preview`/`Live`/`Fallback`), and softening nested borders while leaving `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/RecordCard.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/mockData.ts`
- **Result & verification:** All 1–5 proof cards now fit comfortably on screen collapsed with smooth full-card accordions, Context Pool rows scan in one clean line, extra borders/timestamps/badges/helper copy are gone, verdict text is concise, and `tsc --noEmit`, `eslint`, and `next build` pass cleanly.

### 2026-12-19 10:32 UTC — Interactive Try It Live playground, scroll cues, mobile glide & matching glow
- **Prompt / intent:** Replace the pre-loaded sample result with an interactive Try It Live slider/toggle playground wired straight into the real Context Pool cards (keeping presets and `.json`/`.txt` upload right alongside it), add scroll-driven connector lines with short cues plus a subtle breathing beacon on Analyze after edits, add a slower eased mobile-only auto-scroll to the verdict after clicking Analyze, and match the cursor-tracking vermilion hover glow on all walkthrough cards—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/playgroundData.ts` (new), `src/components/TryItLiveBar.tsx` (new), `src/components/ScrollGuideLine.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/SmoothScroll.tsx`, `src/components/HowToUseSection.tsx`, `src/components/CustomCursor.tsx`, `src/components/mockData.ts`, `src/app/globals.css`
- **Result & next revision:** Built live CGPA sliders, Active Backlogs toggle, and Final Policy vs. Draft Memo switch updating `DOC-01`–`DOC-04`, plus scroll guides and mobile auto-scroll; `tsc --noEmit`, `eslint`, and `next build` passed. Felt visually noisy, so the next pass replaced sliders/arrows with compact twist toggles.

### 2026-12-19 10:43 UTC — Clean Live Workbench redesign with twist toggles
- **Prompt / intent:** Ditch the CGPA sliders and tall orange arrow banners, replace them with one compact row of "Test a twist" toggles (Late correction, Conflicting update, Missing record, Extra clutter), move the Analyze button up next to the question above the fold, hide visible DOC-XX IDs and replace jargon with everyday words, remove distracting model/count metadata, and keep everything calm and fitting cleanly on desktop without touching `src/lib/solver.ts`, API routes, grader JSON, or dependencies.
- **Files changed:** `src/components/twists.ts` (new), `src/components/TryItLiveBar.tsx` (deleted), `src/components/ScrollGuideLine.tsx` (deleted), `src/components/playgroundData.ts` (deleted), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/authority.ts`, `src/components/mockData.ts`, `src/components/HowItWorksSection.tsx`, `src/components/HowToUseSection.tsx`, `src/app/globals.css`
- **Result & verification:** Rebuilt the workbench around a single compact header (samples + upload), side-by-side question and Analyze bar, one row of twist toggles that flash added/removed cards and update mock fallback verdicts, plain-English tags (`Confirmed rule`, `Newer update`, `Verified record`, `Outdated draft`, `Unrelated`) with raw IDs stripped from visual prose while kept intact under the hood and in Grader JSON; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:48 UTC — Expand pull-cord grab area
- **Prompt / intent:** Make the dark mode pull cord easier to grab by expanding the invisible hit area around the knob and lower cord (roughly matching the custom cursor ring) so it moves with the sway/magnetic lean without blocking nearby UI or the scrollbar, while keeping the smooth grab/drag feel, no `PULL` label, and `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Result & verification:** Added a dynamic `56px`-wide invisible grab pill (`-top-[30px]` to `-bottom-[10px]`) inside the knob button so it tilts and moves with the cord every frame while keeping the focus ring tight on the knob, preserving all physics/theme-switch behavior; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:51 UTC — Plain-English UX pass, stackable twists & stale verdict fix
- **Prompt / intent:** Make the main tool immediately clear to a first-time non-technical visitor (rename Live Workbench, Analyze, Visual Proof, Records, and Ignored records to everyday words, add a plain-English subtitle, tuck Grader/Raw JSON into low-key links, move and de-spoiler sample cases to Case 1/2/3 next to Upload), fix unrelated doc tags showing Verified record, make twists stack cleanly with micro-hints and smooth scroll-to-top + New indicators, fix stale verdict dimming and record-count mismatches, and leave `src/lib/solver.ts`, API routes, grader JSON, and dependencies untouched.
- **Files changed:** `src/components/twists.ts`, `src/components/authority.ts`, `src/components/mockData.ts`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `src/components/HowToUseSection.tsx`, `PROMPTS.md`
- **Result & verification:** Reworded the workbench into plain English (`Check Eligibility`, `Check Answer`, `Answer & Proof`, `Emails & Rules`, `Set aside`) with tucked `View JSON` / `API JSON` links, moved neutral `Case 1 · Aarav` / `Case 2 · Priya` / `Case 3 · Rohan` pills above the question next to `Upload`, fixed unrelated campus docs to show `Unrelated` unless actually cited, added twist micro-hints + persistent `New` badges + scroll-to-top on added/removed cards, dimmed stale verdicts with `Updated — click Check Answer to re-run` and deduped result evidence counts; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:53 UTC — Flexible rope-like drag physics on pull cord
- **Prompt / intent:** Make dragging the dark mode pull cord feel just as soft, flexible, and rope-like as hovering (spring follow instead of stiff pixel lock, smooth bending left/right, loose slack curve when pushed upward, gentle tension when pulling down, momentum carried cleanly into pendulum swing on release) while keeping hover, expanded grab area, drag-only toggle, and `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Result & verification:** Replaced the stiff drag damping and direct `pull` overwrite with spring-damped horizontal/vertical drag physics (`dStiffness: 56`, `dDamping: 6.6`, `dragStiffY: 175`), added velocity-driven cord whip and a smooth upward slack bow that releases seamlessly into the pendulum swing with zero snap; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:55 UTC — Frontend bug-fix and production hardening sweep
- **Prompt / intent:** Do a focused frontend bug-fix and hardening pass for hydration/HTML nesting, API race conditions, listener/drag/cursor leaks, file upload and malformed-input safety, clipboard fallback, mobile/viewport polish, an error boundary, and full `tsc`/`eslint`/`next build` checks without touching `src/lib/solver.ts`, API routes, grader JSON, or `package.json`.
- **Files changed:** `src/app/error.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/PullCordToggle.tsx`, `src/components/CustomCursor.tsx`, `src/components/SmoothScroll.tsx`, `src/components/MagneticButton.tsx`, `src/components/SpotlightCard.tsx`, `src/components/HeroSection.tsx`, `src/components/authority.ts`, `PROMPTS.md`
- **Result & verification:** Fixed API race conditions with `AbortController` + request ID guards and runtime payload validation, added file type/size/shape checks and stuck-drag cleanup on uploads, fixed a `<div>` inside `<button>` and array-index/duplicate-ID keys, added safe clipboard fallback + timer cleanup, hardened pull-cord/cursor/magnetic button edge cases for blur/touch/reduced motion, added `src/app/error.tsx`, and verified `tsc --noEmit`, `eslint`, and `next build` pass cleanly.

### 2026-12-19 11:00 UTC — Tune pull-cord tug sensitivity and drag feel
- **Prompt / intent:** Make the dark mode pull cord trigger with a much shorter, easier downward tug on the first try, add a subtle pop/pulse when the threshold catches (once per pull), turn off opposing magnetic/hover pull and soften upward tension while dragging, keep the cord soft and curved in every direction, and smoothly re-enable magnetic hover after release without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Result & verification:** Dropped `PULL_THRESHOLD_PX` from `42px` to `18px`, switched threshold detection to raw pointer `dy` in pointer move/end so fast tugs never miss, added a crisp knob/dot pop on catch, softened downward drag response and separated rope straightening from the toggle threshold, disabled magnetic/hover impulses during drag and smoothly ramped magnetic hover back in after release.

### 2026-12-19 11:10 UTC — Remove bottom footer bar
- **Prompt / intent:** Remove the bottom footer strip completely (tinted band, top border, Context War, Team 2B2T, and Back to top button), leave balanced bottom padding under the workbench so the last cards don't hug the bottom edge in light or dark mode, and clean up unused footer code without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/HowItWorksFooter.tsx` (deleted), `PROMPTS.md`
- **Result & verification:** Deleted the footer component and its import/usage, bumped workbench bottom padding to `pb-16 sm:pb-20`, and verified `npx tsc --noEmit` and `npm run lint` pass cleanly.

### 2026-12-19 11:15 UTC — Hover dimming fix & fixed Emails & Rules list height
- **Prompt / intent:** Stop dimming non-hovered cards when hovering in Emails & Rules or Answer & Proof (just highlight the hovered card and its linked counterpart), and give the Emails & Rules scroll list a fixed height with stable scrollbar space so switching cases or toggling twists doesn't jump the layout. Leave `src/lib/solver.ts`, API routes, grader JSON, and `package.json` untouched.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `PROMPTS.md`
- **Result & verification:** Removed `isDimmedByHover` from all three components while keeping the vermilion border/glow highlight on hovered and linked cards, and switched the Emails & Rules scroll container from `max-h-[430px]` to `h-[430px]` with `[scrollbar-gutter:stable]` so the layout stays stationary and card widths don't shift.

### 2026-12-19 12:01 UTC — Read-only diagnosis of Case 09 extra ID & solver latency variance
- **Prompt / intent:** Inspect Case 09 (`OFF-KAB-13`) in `tests/cases.json` / `tests/results.json` and diagnose latency variance (2.4s–55.6s) plus the ~29.3s HTTP ERR in `src/lib/solver.ts` and `src/app/api/context-war/route.ts`, then propose the smallest surgical fix plan without editing code yet.
- **Files inspected:** `tests/cases.json`, `tests/results.json`, `tests/results.md`, `tests/run-context-war.mjs`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`, `PROMPTS.md` (only `PROMPTS.md` updated).
- **Result & next revision:** Confirmed `OFF-KAB-13` is unnecessary over-inclusion (passing offer status unrelated to the CGPA conflict, F1 `51.4/120`), traced latency spikes to sequential failover across 6 models at 15s each with no overall deadline budget and uncached `thinkingConfig` 400 retries, and proposed surgical rubric + solver timeout/failover edits pending approval.

### 2026-12-19 12:04 UTC — Tighten insufficient_info rubric, add deadline budget, cooldowns & 504 diagnostics
- **Prompt / intent:** Apply the surgical backend fixes to `src/lib/solver.ts` and `src/app/api/context-war/route.ts` only: tighten `CORE_RUBRIC` for `insufficient_info` so passing non-blocking docs aren't cited, cut `REQUEST_TIMEOUT_MS` to 10s with a 25s overall budget (3s min remaining), cache `noThinkingModels` + model cooldowns with a full-cooldown bypass safety net, log one compact per-request trace, return HTTP 504 JSON on timeouts, and add `x-cw-*` diagnostic headers without changing the grader JSON body.
- **Files changed:** `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `PROMPTS.md`
- **Result & verification:** Applied the edits cleanly, kept `AbortController` clamped to remaining budget while keeping `X-Server-Timeout >= 10s` to avoid Gemini HTTP 400s, preserved the `{ decision, evidence }` body and `analyze/route.ts`, and verified `tsc`, `eslint`, and `next build`.

### 2026-12-19 12:16 UTC — Reorder DEFAULT_MODELS, drop gemini-4-hydrogen & add 429 daily-quota cooldowns
- **Prompt / intent:** Reorder `DEFAULT_MODELS` to lead with `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.6-flash` → `gemini-3.8-flash` → `gemini-helium`, remove `gemini-4-hydrogen` (9/9 empty responses), check `response.text` extraction for bugs, and upgrade 429 daily-quota cooldowns to parse `retryDelay` (capped at 6h) in `src/lib/solver.ts` only.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Updated the model order and dropped `gemini-4-hydrogen`, confirmed no extraction bug (though `GRADER_MAX_OUTPUT_TOKENS = 160` plus `@google/genai`'s `get text()` skipping `thought` parts likely starved non-thought output on a thinking model), added `extractRetryDelayMs` + 6h-capped daily-quota cooldowns (keeping the all-cooldown bypass), and verified `tsc`, `eslint`, and `next build`.

### 2026-12-19 22:15 UTC — Upload modal append, Workspace Tray, cursor glow & pull-cord physics
- **Prompt / intent:** Ship 7 frontend-only UI/UX upgrades without touching `src/lib/solver.ts`, API routes, `tests/`, or `package.json`: compact multi-file append Upload modal (with role selector & paste tab), empty default state with `Sample cases:` + `Reset`, Students / Companies & Rules / collapsible Other Workspace Tray with client-side auto-tagging and smart question fill, red-orange cursor glow on every interactive surface (not `body`), concise plain-English copy, Cited Proof / Ignored chips on results, and continuous damped-spring pull-cord physics.
- **Files changed:** `src/app/globals.css`, `src/components/CursorGlowTracker.tsx` (new), `src/components/docGrouping.ts` (new), `src/components/UploadModal.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/PullCordToggle.tsx`, `src/components/twists.ts`, `src/components/HeroSection.tsx`, `src/components/HowToUseSection.tsx`, `PROMPTS.md`
- **Result & next revision:** Replaced direct OS file jump with a compact `.txt`/`.md`/`.json`/`.csv` multi-file modal that appends with deduplicated IDs, defaulted to empty with `Sample cases:` + `Reset` and softly disabled sample-only `Add a twist:` toggles, grouped docs client-side into Students / Companies & Rules / collapsible Other chips, added Cited Proof + Ignored/Overruled result chips, rolled out delegated CSS-variable red-orange glows, and rewrote pull-cord Bézier math with continuous `Math.tanh` + softplus damped springs. Follow-up testing caught the custom cursor rendering behind the modal overlay.

### 2026-12-19 22:19 UTC — Fix custom cursor disappearing over Add docs modal
- **Prompt / intent:** Keep the custom dot/ring cursor visible above the Add docs modal overlay without breaking modal cursor glows.
- **Files changed:** `src/components/CustomCursor.tsx`, `src/components/UploadModal.tsx`, `PROMPTS.md`
- **Result & verification:** Raised `CustomCursor` from `z-[100]` to `z-[9999]` and lowered `UploadModal` backdrop/dialog from `z-[100]` to `z-50` while keeping the `window` mousemove listener and modal red-orange cursor glows intact.

### 2026-12-19 22:34 UTC — Frontend polish batch: modal cursor, Fill question, clamped loader, live chip matching & multi-entity notices
- **Prompt / intent:** Apply the complete frontend polish batch without modifying `src/lib/solver.ts`, API routes, `tests/`, or `package.json`, and without adding extra LLM calls: fix cursor layering inside the Add docs modal, upgrade Fill question name extraction & cycling, fix the looping Step 1–3 loading card with a 35s timeout + retry state, add live question-to-chip highlighting (keeping full `documents` sent to `/api/context-war/analyze`), handle multi-student / multi-company questions with inline notices + quick-switch pills + Joint check verdict banner, and grep `src/` for `"No match"`.
- **Files changed:** `src/components/CustomCursor.tsx`, `src/components/UploadModal.tsx`, `src/components/docGrouping.ts`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:**
  1. **Modal cursor layering:** Attached both `pointermove` (touch-filtered) and `mousemove` to `window` in `CustomCursor` (`z-[9999]`, `fixed`, `pointer-events-none`), raised `UploadModal` (`fixed inset-0` overlay div, not `<dialog>`) to `z-[70]` (above `PullCordToggle` `z-[60]`, below cursor), and switched backdrop from `<button>` to `<div>` keeping `.cw-glow` surfaces intact.
  2. **Fill question extraction:** Upgraded `extractStudentLabel` and `extractCompanyLabel` in `docGrouping.ts`; kept `Fill question` subtly visible & disabled when either group is empty, respected highlighted/selected chips, cycled `(student, company)` pairs on repeat clicks, and rotated 3 natural question phrasings.
  3. **Clamped Step 1–3 loader + timeout:** Replaced `% 3` looping in `ResultsPanel` with `Math.min(step + 1, 2)` progression (`0s` → `1.8s` → `3.8s`), holding on Step 3 with elapsed-seconds counter and `"Still double-checking rules…"` at `8s`; added a 35s client-side `AbortController` timeout with `isAnalyzing` cleared in `finally` and a timeout error card + `Try again` button.
  4. **Live question ↔ chip highlighting:** Added client-side `matchDocsInQuestion` matching exact IDs, roll/`STU-...` IDs, full normalized chip labels, paired numbered labels (`"doc 1"` ≠ `"doc 2"`), full extracted names, and contiguous sub-phrases / distinctive tokens; matched chips get an accent ring while unmatched softly dim, and `Check Answer` still sends the full `documents` array unchanged.
  5. **Multi-entity handling & sanity check:** Deduplicated entity clusters so sample cases count accurately as 1 student / 1 company while multi-entity prompts show an inline notice + one-click `Check X only` pills and a `Joint check` banner (still strictly 1 API call per click). Confirmed `grep -rn "No match" src/` returned 0 matches (external browser extension, not app code).

### 2026-12-19 22:42 UTC — Empty-state card leveling, right-card upload CTA & "Upload" cursor circle
- **Prompt / intent:** Apply only the small empty-state UI patch on top of the latest frontend changes without touching `src/lib/solver.ts`, API routes, `tests/`, or `package.json`: level both empty-state cards flush top/bottom with a matching `Answer & Proof` header row above the right card, add a matching `Upload docs` button inside `"Drop docs to start"` (empty state only), make both empty cards whole-card clickable (keyboard accessible, with `e.stopPropagation()` on inner buttons) when `documents.length === 0`, and expand the custom cursor into a ~76px red-orange `"Upload"` circle on empty-card hover/press that resets immediately when the modal opens, pointer leaves, or docs are loaded.
- **Files changed:** `src/app/globals.css`, `src/components/SpotlightCard.tsx`, `src/components/CustomCursor.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Switched the empty 2-column grid to `items-stretch` with `flex flex-col` columns, `min-h-[28px]` matched headers (`Workspace Docs 0` / `Answer & Proof`), and `flex-1 min-h-[220px]` cards; added the matching `Upload docs` button inside `"Drop docs to start"` for empty state only; enabled empty-only `role="button"`/`tabIndex={0}`/`Enter`/`Space` click-to-upload on both cards with `e.stopPropagation()` on `Paste JSON` and `Upload docs`; added theme-aware `--cursor-upload-*` tokens and the `76px` (`66px` pressed bounce) `"Upload"` custom cursor circle with hidden center dot, excluded `Paste JSON`, and wired `cw-cursor-reset` on modal open and `0 -> >=1` doc transitions.

### 2026-12-19 22:55 UTC — Remove inner empty-card upload buttons & fix empty-state Check Answer hover/glow/"Add docs" cursor
- **Prompt / intent:** Simplify empty cards by removing redundant inner `↑ Upload docs` buttons and restore clear contrast, glow, and `"Add docs"` cursor cue on empty-state `Check Answer`.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/MagneticButton.tsx`, `src/components/CustomCursor.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & verification:** Removed both inner `↑ Upload docs` buttons (keeping `Paste JSON` with `e.stopPropagation()`, whole-card click-to-upload, leveled heights, top-right `↑ Upload`, and balanced centering); switched empty-state `Check Answer` (`documents.length === 0`, not loading) to `aria-disabled="true"` (opening `"Add docs"` modal on click, keeping native `disabled` while loading) with crisp light/dark contrast, restored `.cw-glow-allow-disabled`, and styled `"Add docs"` (`80px`), `"Upload"` (`76px`), and `"RUN"` (`64px`) cursor circles with `--cursor-upload-shadow` resetting on modal open, leave, or `documents.length > 0`.

### 2026-12-19 23:05 UTC — Fix modal cursor lag, simplify "No docs yet" card & refresh How It Works / How to Use copy
- **Prompt / intent:** Eliminate cursor lag inside the Add docs modal, declutter `"No docs yet"`, and tighten copy across `How It Works` and `How to Use`.
- **Files changed:** `src/components/UploadModal.tsx`, `src/components/CustomCursor.tsx`, `src/components/CursorGlowTracker.tsx`, `src/components/PullCordToggle.tsx`, `src/components/InputPanel.tsx`, `src/components/HowItWorksSection.tsx`, `src/components/HowToUseSection.tsx`, `PROMPTS.md`
- **Result & verification:** Removed `backdrop-blur-[3px]` from the modal backdrop (crisp `bg-black/40 dark:bg-black/75` scrim), removed `backdropFilter: "blur(4px)"` from `CustomCursor`, stripped full-shell `cw-glow` from the outer modal card (keeping lightweight glows on inner controls), coalesced `CustomCursor` transforms/hit-testing and `CursorGlowTracker` `--mx`/`--my` reads/writes inside `rAF` (settling `< 0.2px`), and paused `PullCordToggle` magnetic wake-ups while `document.body.dataset.cwModalOpen === "1"`. Removed `Paste JSON` from `"No docs yet"` (subtitle `"Upload student & company files"`) and refreshed `HowItWorksSection` (`Drop it in one pile`, `Sort what counts`, `Return exact proof`) and `HowToUseSection` (`Upload or load a sample`, `Check who's paired`, `Run & trace proof`, `J` shortcut `"Toggle API JSON view"`).

### 2026-12-19 23:14 UTC — Match How It Works mini previews to real UI & rename card 02
- **Prompt / intent:** Replace fake button-like chips in `How It Works` previews with accurate non-interactive UI snapshots and sharpen card `02`'s title.
- **Files changed:** `src/components/HowItWorksSection.tsx`, `PROMPTS.md`
- **Result & verification:** Replaced `01`/`02`/`03` chips with flat `aria-hidden="true"` `pointer-events-none select-none` snapshots of the real Workspace Tray (`Students` blue dot, `Companies & Rules` amber dot, `Other` grey dot), status rows (`Outdated draft` / `Set aside`, `Verified update` / `Cited`), and Answer & Proof card (`✓ Eligible`, `1–5 docs`, `Cited proof:` with flat tags), and renamed card `02` from `"Sort what counts"` to `"Catch what counts"`.

### 2026-12-19 23:16 UTC — Fix controlled/uncontrolled input warning in UploadModal
- **Prompt / intent:** Resolve React controlled/uncontrolled input warning when switching tabs in `UploadModal`.
- **Files changed:** `src/components/UploadModal.tsx`
- **Result & verification:** Added distinct `key` props to both tab panels and all three inputs/textarea (`modal-file-input`, `paste-title-input`, `paste-body-input`) with `?? ""` fallbacks so switching tabs never reuses the uncontrolled `<input type="file">` as a controlled text `<input>`.

### 2026-12-19 23:20 UTC — Remove redundant How to Use section
- **Prompt / intent:** Cut redundant walkthrough copy between `How It Works` and `#workbench`.
- **Files changed:** `src/components/HowToUseSection.tsx` (deleted), `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Deleted `HowToUseSection.tsx` and removed its import/render (adjusting `#workbench` top padding to `pt-12 sm:pt-16`) while keeping `How It Works` intact.

### 2026-12-19 23:22 UTC — Add hydration-safe localStorage workspace persistence
- **Prompt / intent:** Persist uploaded docs and workspace state safely across reloads without SSR hydration mismatches.
- **Files changed:** `src/components/workspaceStorage.ts` (new), `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Added versioned `klymb-context-war-workspace:v1` save/restore helpers with strict shape validation, corrupted-key cleanup, and `try/catch` + one-time quota warning; wired silent post-mount restore, `hasHydrated`-guarded 250ms debounced saving, and `Reset`/all-docs-removed clearing.

### 2026-12-19 23:27 UTC — Rename Check Eligibility to Workbench & simplify hero CTA
- **Prompt / intent:** Tighten section naming and keep only one primary hero CTA.
- **Files changed:** `src/components/HeroSection.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Renamed main heading and skip link to `Workbench`, removed the secondary `How It Works →` hero button, and changed the primary CTA to `Open Workbench ↓` scrolling to `#workbench`.

### 2026-12-19 23:35 UTC — Disable question input & swap placeholder when no docs are loaded
- **Prompt / intent:** Prevent typing a question before docs are loaded and clearly tell the user why.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Disabled `#eligibility-question` with muted empty-state styling (no glow/focus ring) and placeholder `"Upload some docs first, or pick a sample case above."` when `documents.length === 0`, restoring normal placeholder and active glow once docs exist.

### 2026-12-19 23:36 UTC — Fix stuck cursor glow on focused elements
- **Prompt / intent:** Stop the hover radial glow from staying stuck after clicking/focusing inputs and buttons.
- **Files changed:** `src/app/globals.css`, `src/components/CursorGlowTracker.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Removed `.cw-glow:focus-within::before` so radial cursor glow activates only on `:hover` and fades out (`180ms`) on pointer leave, switched focused question box ring to a subtle neutral border/ring in light and dark mode, and cancelled pending glow `rAF` frames on `pointercancel`, `mouseleave`, and window `blur`.

### 2026-12-19 23:38 UTC — Lock empty question box & text cursor
- **Prompt / intent:** Remove stray caret, selection, and text-cursor morph on the disabled empty question box.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/CustomCursor.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & verification:** Made `#eligibility-question` fully non-interactive when `documents.length === 0` (blurring on Reset/last-doc removal and excluding disabled/readonly/`aria-disabled` fields from text-cursor mode in `CustomCursor` and `globals.css`), restoring normal typing and cursor behavior once docs are loaded.

### 2026-12-19 23:40 UTC — Add compact Evaluation/API footer & tune #workbench framing
- **Prompt / intent:** Add a compact evaluation stat strip and minimal single-line credit footer below `#workbench`.
- **Files changed:** `src/components/EvalFooter.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `PROMPTS.md`
- **Result & next revision:** Added static ~230px strip (`30 / 30`, `1–5 docs`, `POST /api/context-war`) plus `Team 2B2T · Klymb AI 2026` / `Reyansh & Krishna` and tuned `#workbench` to `scroll-mt-8`. Later removed (`23:45 UTC`) for a cleaner bottom canvas.

### 2026-12-19 23:41 UTC — Remove View JSON button from Workspace Docs header
- **Prompt / intent:** Remove the raw JSON toggle from the `Workspace Docs` header to simplify the toolbar.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Removed the `View JSON` toggle, raw JSON textarea view, unused `FileCode2`/`LayoutGrid` imports, and `onJsonTextChange` plumbing while keeping `Fill question` right-aligned and `API JSON` on `Answer & Proof` intact.

### 2026-12-19 23:43 UTC — Split SaaS hero redesign & CSS-only proof preview
- **Prompt / intent:** Rebalance the hero into a 2-column split with a plain-English headline on the left and a looping document-filtering visual preview on the right.
- **Files changed:** `src/components/HeroProofPreview.tsx` (new), `src/components/HeroSection.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & next revision:** Added `CONTEXT WAR` eyebrow, `Eligibility checks, backed by proof.`, single `Open Workbench ↓` CTA, and a non-interactive 6.5s GPU-only `HeroProofPreview` card (`Student record`, `Drive policy v1`, `Late update`, `Random notice` → sweep → `Eligible · 2 docs cited`). Exposed initial washout/contrast bugs fixed at `23:48` and `23:53 UTC`.

### 2026-12-19 23:45 UTC — Remove bottom stat strip & footer
- **Prompt / intent:** Strip out the evaluation stat strip and credit footer added at `23:40 UTC` to eliminate visual clutter below `#workbench`.
- **Files changed:** `src/components/EvalFooter.tsx` (deleted), `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `PROMPTS.md`
- **Result & verification:** Deleted `EvalFooter` and framed `#workbench` cleanly with `min-h-[calc(100vh-4rem)] scroll-mt-4` and `pt-10 pb-20 sm:pt-12 sm:pb-24`.

### 2026-12-19 23:48 UTC — Fix hero washout, proportions, vertical framing & HeroProofPreview contrast
- **Prompt / intent:** Fix washed-out hero text and preview card opacity on initial paint and rebalance hero height/type scale.
- **Files changed:** `src/components/HeroSection.tsx`, `src/components/HeroProofPreview.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & verification:** Removed `cw-hero-unmask`/`cw-animate-fade-up`/`cw-delay-*` initial `opacity: 0` animations and parallax fading so the hero paints crisp at `opacity: 1` on frame 1; tightened height (`min-h-[80vh] lg:min-h-[84vh]`, `max-w-[1320px] lg:pr-14`), scaled headline (`text-5xl sm:text-6xl lg:text-[4.5rem] xl:text-[5rem]`), set strong light/dark colors (`#EA580C`/`#FF5A36`), and upgraded `HeroProofPreview` to a high-contrast `max-w-[520px]` card starting at `opacity: 1`.

### 2026-12-19 23:50 UTC — Read-only empty Answer & Proof card & populated Add more docs box
- **Prompt / intent:** Stop the empty right-hand `Answer & Proof` card from acting like a duplicate upload button, and give users an obvious drop/click zone to add more docs after files are already loaded.
- **Files changed:** `src/components/ResultsPanel.tsx`, `src/components/InputPanel.tsx`, `src/components/UploadModal.tsx`, `src/components/SpotlightCard.tsx`, `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Converted empty `Answer & Proof` into a calm solid-border read-only status card (`No verdict yet` / `"Add docs on the left, then click Check Answer."`) with no click/drop/glow/`"Upload"` cursor, and added a compact dashed `Add more docs` click-or-drop box (`min-h-[168px] py-8`, reusing `UploadModal` ingestion) beneath populated groups with `lg:sticky lg:top-6 lg:self-start`.

### 2026-12-19 23:53 UTC — Hero root-cause cleanup (stacking, parallax hook, dead fade CSS & height cap)
- **Prompt / intent:** Clean out leftover parallax/fade rules and stacking-context issues causing hero washout.
- **Files changed:** `src/components/HeroSection.tsx`, `src/components/HeroProofPreview.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & verification:** Removed lingering `headlineRef` scroll-parallax hook and dead `cw-hero-unmask`/`cw-animate-fade-up`/`cw-delay-*` CSS, layered `.cw-editorial-grid` at `z-0` behind `relative z-10 opacity-100 max-w-7xl` content with explicit light/dark contrast, and capped height at `min-h-[78vh] lg:max-h-[820px] py-12 lg:py-16`.

### 2026-12-19 23:54 UTC — Restyle Check Answer button colors for Workbench harmony
- **Prompt / intent:** Replace muddy empty/disabled grey-brown styling on `Check Answer` with clean colors matching the rest of the workbench.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Applied subtle bordered empty surfaces (`#f6f4ef`/`neutral-200`/`neutral-500→900` light, `#1d1c19`/`white/10`/`white/65→white` dark) and crisp primary active/loading surfaces (`#141311`/white light, `#f4f1ec`/`#141311` dark, orange hover border/glow) while keeping `"Add docs"`/`"RUN"` cursor and `aria-disabled` modal open intact.

### 2026-12-19 23:54 UTC — Remove redundant top-right Upload button from Sample cases row
- **Prompt / intent:** Remove the extra top-right `↑ Upload` button since the left empty card and populated `Add more docs` box already handle uploads.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Deleted the button and unused `Upload` icon import, simplifying the `Sample cases` / `Reset` bar to one left-aligned row with all other upload triggers and `UploadModal` intact.

### 2026-12-19 23:56 UTC — Tune dark-mode empty Check Answer styling
- **Prompt / intent:** Match dark-mode empty `Check Answer` contrast and softness to the light-mode button.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `PROMPTS.md`
- **Result & verification:** Updated dark-mode empty/`aria-disabled` styling (`dark:bg-white/[0.04]`, `dark:border-white/[0.08]`, `dark:text-white/50`, `opacity-100`, brightening to `dark:hover:text-white` with orange hover border/glow) without altering light-mode or active/loading states.

### 2026-12-19 23:59 UTC — Remove twist helper text & switch cursor labels to compact offset pills
- **Prompt / intent:** Remove the inline `(load a sample case to use twists)` text and shrink oversized `LOAD`/`Add docs` cursor circles that overlapped button text.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/CustomCursor.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & next revision:** Removed the visible inline span (keeping native `title` tooltip on disabled pills) and rebuilt `CustomCursor` with `5px` dot, `24px`/`28px` ring, and `22px` offset pill badges. Visual check showed the separate black pills lost the original circular morph aesthetic, so the next pass reverted to compact centered circles.

### 2026-12-20 00:02 UTC — Revert to compact centered circular morph cursor
- **Prompt / intent:** Restore the centered circular morph cursor style from before—just noticeably smaller, without the center dot covering letters or translucent bleed hiding button labels.
- **Files changed:** `src/components/CustomCursor.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & verification:** Removed the offset floating pill and restored centered circles resized down (`5px` dot, `24px` idle ring, `42px` for `OPEN`/`LOAD`/`RUN`, `50px` for `Upload`/two-line `Add docs`) with solid/near-opaque light/dark theme fills (no `backdrop-blur`) and center dot hidden whenever a label is active.

### 2026-12-20 00:03 UTC — Match empty left-card copy/typography to No verdict yet
- **Prompt / intent:** Make the empty left card heading match `No verdict yet`'s bold weight and size, and rewrite copy so users know to click it.
- **Files changed:** `src/components/InputPanel.tsx`, `PROMPTS.md`
- **Result & next revision:** Changed heading to `Click to add docs` and subtitle to `No docs yet — drop files or paste text` using the exact heading/subtitle typography classes from `ResultsPanel`. Follow-up screenshot showed vertical icon stacking pushed text lower than `No verdict yet`.

### 2026-12-20 00:06 UTC — Align empty left card horizontally with No verdict yet
- **Prompt / intent:** Line up `Click to add docs` horizontally on the exact same baseline as `No verdict yet`.
- **Files changed:** `src/components/InputPanel.tsx`, `PROMPTS.md`
- **Result & verification:** Switched the empty left card to `ResultsPanel`'s horizontal `flex items-start gap-3.5` layout (`px-6 py-8 sm:px-8`, `h-10 w-10` icon box, `h-4.5 w-4.5` inbox icon, left-aligned text stack with `min-w-0`), and tightened `Fill question` line-height (`py-1.5 leading-none`) so both `min-h-[28px]` headers and cards stay flush top-to-bottom.

### 2026-12-20 00:11 UTC — Minimal hero dot grid, eyebrow removal & empty verdict hover glow
- **Prompt / intent:** Remove the `CONTEXT WAR` eyebrow, replace the boxed `HeroProofPreview` card with a very minimal interactive dot animation, and restore the subtle red-orange hover glow on the read-only `No verdict yet` card.
- **Files changed:** `src/components/HeroDotField.tsx` (new), `src/components/HeroProofPreview.tsx` (deleted), `src/components/HeroSection.tsx`, `src/components/ResultsPanel.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & next revision:** Built a frameless Canvas 2D `HeroDotField` (12×10 dots, idle wave, `120px` pointer repel/orange tint, DPR-capped, `IntersectionObserver` + `visibilitychange` + reduced-motion + theme observer) and restored hover-only `.cw-glow` on read-only `No verdict yet`. Right-column patch looked like an isolated floating rectangle next to the separate background grid.

### 2026-12-20 00:13 UTC — Full-bleed grid-aligned hero dot field
- **Prompt / intent:** Stop isolating the dots inside one floating right-side rectangle; spread them seamlessly across the entire hero aligned to the existing graph-paper grid intersections.
- **Files changed:** `src/components/HeroDotField.tsx`, `src/components/HeroSection.tsx`, `PROMPTS.md`
- **Result & next revision:** Moved `HeroDotField` to an `absolute inset-0` full-bleed hero canvas locked to `.cw-editorial-grid`'s `64px` intersections (`+0.5px` line centers), attenuated behind left `max-w-2xl` copy (`~40%`) and faded toward the bottom edge with `140px` pointer repel/orange tint. Looked much better visually, but moving the mouse across it caused noticeable lag.

### 2026-12-20 00:16 UTC — Zero-idle dirty-rect HeroDotField & CustomCursor hit-test cache
- **Prompt / intent:** Diagnose and eliminate mouse lag when sweeping across the full-bleed hero canvas without changing visuals.
- **Files changed:** `src/components/HeroDotField.tsx`, `src/components/CustomCursor.tsx`, `PROMPTS.md`
- **Result & next revision:** Killed the continuous idle wave, cached hero origin metrics outside `pointermove`, added O(1) cell bounds + sparse dirty-rect `clearRect`/`clip` partial redraws with pre-bucketed neutral paths and precomputed orange LUT strings, capped DPR at `1.5` with `contain: layout paint style`, slept `rAF` on settle/static hover, and cached `prevHitTarget` in `CustomCursor`. Testing showed cursor lag still persisted exclusively over the dotted hero area.

### 2026-12-20 00:19 UTC — Tighter border-first cursor spotlight glow
- **Prompt / intent:** Fix the wide, blurry peach hover glow sliding sideways inside short light-mode cards by tightening it into a crisp edge highlight.
- **Files changed:** `src/app/globals.css`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/UploadModal.tsx`, `PROMPTS.md`
- **Result & next revision:** Removed the light-mode interior wash, tightened the `1px` masked `#EA580C` border spotlight to `170px` (`0.42` light / `0.50` dark), kept subtle dark-mode inner warmth (`180px`, `0.055`), tightened `.cw-glow-sm`/`.cw-glow-inverse` radii, and kept dashed borders unbroken. Visual check showed the light-mode glow was over-corrected to nearly invisible.

### 2026-12-20 00:22 UTC — Replace Canvas HeroDotField with GPU-composited CSS dot grid
- **Prompt / intent:** Ditch the lagging `<canvas>` entirely and switch hero dots to a lightweight CSS grid locked to the same intersections, lighting up orange near the cursor.
- **Files changed:** `src/components/HeroDotField.tsx`, `src/components/HeroSection.tsx`, `src/app/globals.css`, `PROMPTS.md`
- **Result & next revision:** Replaced the 815-line Canvas 2D renderer with static CSS radial-gradient dots (`64px`, `-31.5px` offset) plus a `280px` circular spotlight window and modulo-wrapped `352px` orange tile driven only by two integer `translate3d` transforms in `rAF`. Lag disappeared, but dots only changed color without growing.

### 2026-12-20 00:24 UTC — Balance card hover spotlight glow
- **Prompt / intent:** Restore the card hover glow from nearly invisible back to a balanced middle ground—visible orange border highlight plus a tight soft aura without staining the whole card.
- **Files changed:** `src/app/globals.css`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/UploadModal.tsx`, `PROMPTS.md`
- **Result & verification:** Set a `1.5px` masked orange border (`190px`, `0.72` light / `0.80` dark) plus a tight soft cursor aura (`170px`, `0.085` light / `0.13` dark fading at `70%`) and `hover:border-[#EA580C]/60` on dashed cards (keeping dashes unbroken and `No verdict yet` read-only).

### 2026-12-20 00:26 UTC — Enlarge CSS hero orange dots near cursor
- **Prompt / intent:** Make the orange hero dots visibly grow near the mouse while staying on the smooth CSS implementation.
- **Files changed:** `src/app/globals.css`, `src/components/HeroDotField.tsx`, `PROMPTS.md`
- **Result & next revision:** Upgraded the GPU-composited spotlight to two modulo-wrapped static CSS dot layers (`3.4px` radius outer halo at `140px`, `4.6px` radius inner core at `78px`, vs. `2px` resting) using only integer `translate3d` transforms. Dots still felt frozen/static because they lacked magnetic pull toward the cursor.

### 2026-12-20 00:28 UTC — Switch HeroDotField to individual magnetic DOM dots
- **Prompt / intent:** Bring back the first Canvas version's physical pull-toward-mouse feel without canvas lag by swapping to lightweight individual DOM dots animated only near the pointer.
- **Files changed:** `src/app/globals.css`, `src/components/HeroDotField.tsx`, `PROMPTS.md`
- **Result & next revision:** Built individual `<span>` dots locked to `.cw-editorial-grid` intersections (`0.5px mod 64px`, `16px` edge margin), animating only dots within `155px` via GPU `transform` + orange overlay `opacity` (`max 12px` pull, `4.2px`→`9.2px` size) at 0% idle CPU. Smooth and magnetic on slow motion, but fast mouse swipes skipped right over dots.

### 2026-12-20 00:31 UTC — Make HeroDotField snappy on fast cursor swipes
- **Prompt / intent:** Catch dots along fast pointer swipes immediately instead of skipping over them, while keeping the return glide smooth and lag-free.
- **Files changed:** `src/components/HeroDotField.tsx`, `PROMPTS.md`
- **Result & next revision:** Queued in-frame pointer segments and hit-tested dots along the swept line path (with an `85ms` peak hold), splitting damping into snappy attack (`46`) and smooth release (`7.2`) at 0% idle CPU. Caught fast swipes cleanly, but the glowing trail stayed lit too long across the screen.

### 2026-12-20 00:33 UTC — Shorten HeroDotField trail
- **Prompt / intent:** Tighten the orange wake duration so dots snap and fade back quickly after fast swipes without losing swipe responsiveness.
- **Files changed:** `src/components/HeroDotField.tsx`, `PROMPTS.md`
- **Result & verification:** Cut wake hold (`85ms` → `25ms`), raised attack (`52`), and sped up release (`18` position/scale, `22` orange fade). Fast swipes stay crisp, trail clears cleanly, and idle CPU stays at 0%.

### 2026-12-20 12:03 UTC — Revert Case 35 conflict-policy prompt patch back to `1f080b8`
- **Why tested:** On the blind 20-case 30-doc holdout (`21–40`), `1f080b8` hit `20/20` decisions, `0` errors, and `18/20` raw exact matches (`97.9/100` raw avg; `19/20` adjusted after fixing Case 38's narrow single-disqualifier test). Case 35 missed `TRN-SGR-35` (`88.0/100`).
- **What broke:** Adding the conflicting-final-policies rule + few-shot fixed Case 35 (`100.0/100`) but caused Case 22 (`disqualifier beats conflict`) to wobble on `gemini-3.5-flash-lite` — Run 1 returned `insufficient_info` (`24.0/100`, `10,013ms`), and Run 2 hit `HTTP 504 DEADLINE_EXCEEDED` at `9,972ms` before `gemini-3.1-flash-lite` failover recovered it (`3,884ms`, `100.0/100`).
- **Decision & verification:** Net trade (`+12` vs `-76` + latency risk) was worse, so reverted `src/lib/solver.ts` cleanly to `1f080b8` while keeping Case 38's multi-set test fix in `tests/`. `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed cleanly.

### 2026-12-20 13:20 UTC — Unseen brutal holdout (`41–50`) & 55-case live verification on `028846c`
- **Prompt / intent:** Author a 10-case unseen brutal holdout (`tests/cases-unseen.json`, covering revoked offers, dream-CTC exceptions, post-deadline clearances, strict `>` cutoffs, ghost students, metadata-only precedence, percentage conversions, appeal reversals, multi-track scoping, and a 60-doc scale packet) and run a full sequential 55-case live sweep against Vercel without modifying `src/`.
- **Files changed:** `tests/cases-unseen.json`, `README.md`, `PROMPTS.md`
- **Result & verification:** Live production check (`028846c`) scored **55/55 decisions, 54/55 exact (`99.78/100`), `0` errors/timeouts, `4/4` API contract fuzz checks** (FAQs `5/5`, `01–20` `20/20`, `21–40` `19/20` exact with only Case 35 at `88/100`, unseen `41–50` `10/10` including live failover during transient primary cooldown).

### 2026-12-20 14:15 UTC — Peak-traffic reliability fix: soft/hard cooldowns, zero-waste queue & `LOW`-thinking survival pass
- **Prompt / intent:** After Krishna's Case 35 merge (`0265428`) hit **`51/51` (`100.0%`)** accuracy on every responding case during peak pre-deadline Gemini traffic but suffered 4 transient `504`/`503` timeouts (including Case 03 aborting at `11.45s` with `13.5s` of budget left because soft-cooled backups were discarded), apply a surgical reliability-only fix in `src/lib/solver.ts` with zero changes to `CORE_RUBRIC`, schemas, routes, or UI.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Split `modelCooldownUntil` into `{ until, hard }` (`hard: true` only for `404`/RPD exhaustion; transient `5xx`/timeout cooldown reduced `60s` → `20s`), queued ready fast models followed by soft-cooled fast models so budget is never wasted, added a `ThinkingLevel.LOW` emergency survival pass (`<= 7s`) before slower backup models, and taught `isSolverTimeoutError()` to recognize Google `504 Deadline expired`. Merged to `main` (`5d63011`) and verified live on Vercel: **20/20 gauntlet (`100.00/100`, `0` fails, `5.69s` avg, `10.79s` max)** + **35/35 remaining (`100.00/100`, `0` fails, `5.79s` avg, `15.40s` max)** = **`55/55` (`100.00/100`), `0` errors/timeouts** (`23` `consensus_agree`, `9` `consensus_survivor`, `23` `serial_fallback`).

### 2026-12-20 14:38 UTC — Final Workbench button contrast polish & documentation pass
- **Prompt / intent:** Soften the harsh pure-black (light mode) and bright-white (dark mode) active sample pill and `Check Answer` CTA to refined muted terracotta tones matching the warm cream/espresso theme while keeping the 0-doc empty/disabled state calm and understated, and finalize `README.md` and `PROMPTS.md` with verified live production telemetry.
- **Files changed:** Workbench UI styling, `README.md`, `PROMPTS.md` (zero edits to `src/lib/solver.ts` or `/api/context-war`).
- **Result & verification:** Verified `npx tsc --noEmit`, `npm run lint`, and `npm run build`, checked light/dark empty and active states in an incognito browser, confirmed public GitHub rendering, and froze `main` for submission.

---

## 4. Krishna — Backend Solver, Failover & Stress-Test Harness (18 entries)

### 2026-12-18 15:14 UTC — Context War backend routes and solver
- **Prompt / intent:** Build the types, input validator, Gemini 2.5 Flash solver with post-validation, and the `/api/context-war` and `/api/context-war/analyze` POST routes without touching UI, config, or running `npm install`.
- **Files changed:** `src/lib/types.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **Result & next revision:** Initial local `curl` failed with missing `@google/genai` (fixed with `npm install`), then returned a 404 saying `gemini-2.5-flash` is unavailable and to switch to `gemini-3.5-flash-lite`.

### 2026-12-18 17:30 UTC — Switch Gemini model to gemini-3.5-flash-lite
- **Prompt / intent:** Switch the Gemini model name in `src/lib/solver.ts` from `gemini-2.5-flash` to `gemini-3.5-flash-lite` to match the API error.
- **Files changed:** `src/lib/solver.ts`
- **Result & verification:** Local `curl` test against `/api/context-war` returned `{"decision":"eligible","evidence":["D1","D3","D5"]}` cleanly and merged into `main`.

### 2026-12-18 18:17 UTC — Optimize solver latency, retries, and Context War rubric
- **Prompt / intent:** Speed up `src/lib/solver.ts` by compacting inputs, capping output tokens, minimizing thinking tokens, adding a faster grader path, reusing the SDK client, adding 12s timeouts + retries for 503/429/network errors, exporting `maxDuration = 60` on both routes, enforcing the exact 100-point rubric, and keeping strict post-validation without touching UI or running `npm install`.
- **Files changed:** `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **Result & verification:** Added compact prompts, `ThinkingLevel.MINIMAL`, `solveContextWarFast` for `/api/context-war`, client reuse with 2-retry backoff + 12s per-attempt timeout (SDK internal retries disabled), `maxDuration = 60`, strict rubric + post-validation; `tsc --noEmit` and `eslint` passed (`next build` was blocked offline only on Google Fonts).

### 2026-12-18 18:36 UTC — Add multi-model fallback chain for fast failover
- **Prompt / intent:** Replace single-model retries in `src/lib/solver.ts` with a prioritized fallback chain (`DEFAULT_MODELS` overridable via `GEMINI_MODELS`), fast 9s per-model timeout, immediate failover on 503/429/404/timeout/network errors with logging, and keep both routes' response contracts and `maxDuration = 60` intact.
- **Files changed:** `src/lib/solver.ts`, `src/lib/types.ts`, `src/app/api/context-war/analyze/route.ts`
- **Result & next revision:** Added ordered failover across the 6 Gemini models (plus `GEMINI_MODELS` env override, thinking-config 400 fallback, and optional `model_used` on `/api/context-war/analyze`) while keeping `/api/context-war` strictly `{ decision, evidence }`. Testing caught HTTP 400 rejecting the 9s deadline, fixed next.

### 2026-12-18 18:53 UTC — Raise model timeout to 15s and broaden failover
- **Prompt / intent:** Fix `HTTP 400: Manually set deadline 9s is too short. Minimum allowed deadline is 10s` by bumping per-model timeout to 15s and failing over on any non-fatal-API-key error with status-code logging.
- **Files changed:** `src/lib/solver.ts`
- **Result & verification:** Bumped `REQUEST_TIMEOUT_MS` to `15_000` and replaced status-allowlist checks with `isFatalApiKeyError` so only invalid/missing API key errors stop the fallback loop.

### 2026-12-19 12:03 UTC — Expand Context War stress tests and runner
- **Prompt / intent:** Add 6 tougher placement-drive cases (13–18: branch mismatch, multi-hop override + retraction, similar student names, 5-ID boundary, missing company criteria, exact cutoff boundary) and upgrade `tests/run-context-war.mjs` with `--concurrency`/`--burst`, full error logging, fixed `/60` F1 + `/100` estimated score, and comma/range `--filter` support without touching `src/`, `package.json`, or `next.config.*`.
- **Files changed:** `tests/build-cases.mjs`, `tests/cases.json`, `tests/run-context-war.mjs`
- **Result & verification:** Regenerated all 18 validated cases (26–28 docs each) and verified the upgraded runner with `--validate` and `node --check`.

### 2026-12-19 15:36 UTC — Add leading check scratchpad, conflict-first rubric, and cases 19–20
- **Prompt / intent:** Fix Case 09 conflict-before-disqualifier and Case 14 retracted-addendum citations in `src/lib/solver.ts` with a stripped leading `check` field (`<= 25` words), confirm `temperature: 0`, add missing cases 19–20 to `tests/cases.json`, and add `Connection: close` + WSL2 keep-alive note in `tests/run-context-war.mjs` without touching UI or `package.json`.
- **Files changed:** `src/lib/solver.ts`, `tests/build-cases.mjs`, `tests/cases.json`, `tests/run-context-war.mjs`, `PROMPTS.md`
- **Result & verification:** Confirmed `temperature` was already `0`, added `check` (`propertyOrdering`, `GRADER_MAX_OUTPUT_TOKENS = 256`, stripped by `postValidateGrader`), tightened conflict-first + retraction-chain rules in `CORE_RUBRIC`, regenerated all 20 validated cases, and passed `tsc`, `eslint`, and `--validate` (`next build` blocked offline only on Google Fonts).

### 2026-12-19 20:17 UTC — Enable MEDIUM thinking, clause-by-clause check, and retry audit
- **Prompt / intent:** Upgrade `src/lib/solver.ts` only to use `thinkingLevel: "MEDIUM"`, raise `maxOutputTokens` to avoid thought-token truncation, safely filter thought parts, expand the stripped `check` field to `<= 45` words with requirement-to-doc/`MISSING` pairing plus the strict no-`eligible`-when-missing rule, and verify SDK retries/timeouts.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Switched to `ThinkingLevel.MEDIUM` (no `thinkingBudget`, `includeThoughts` omitted), bumped both `GRADER_MAX_OUTPUT_TOKENS` (`256`→`4096`) and `ANALYZE_MAX_OUTPUT_TOKENS` (`1536`→`4096`) with `temperature: 0` unchanged, added `extractResponseText`, confirmed `retryOptions: { attempts: 1 }` disables SDK retries (0 hidden retries) and `REQUEST_TIMEOUT_MS = 10_000` fits failover inside `budgetMs`, and passed `tsc --noEmit`, `npm run lint`, and `npm run build`.

### 2026-12-19 20:35 UTC — Clarify partial amendments and gap-notice few-shot in solver rubric
- **Prompt / intent:** Clarify partial policy amendments vs. full replacements and add a gap-notice + unrelated-doc few-shot example in `src/lib/solver.ts`.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Updated `CORE_RUBRIC` (keeping unmodified base clauses active for `eligible` and citing only the single breached policy doc for `ineligible`), updated `"active final policy ID"` → `"active final policy ID(s) (include base policy if an amendment is partial)"` in `GRADER_SYSTEM_INSTRUCTION` and `GRADER_RESPONSE_SCHEMA.properties.check.description`, added the 5th few-shot example for explicit gap-notice + unrelated passing doc, and added `"if no disqualifier is proven, "` to the `eligible` guard note. `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed cleanly; no other code files touched.

### 2026-12-19 20:54 UTC — Final check→evidence pruning hardening & contract audit
- **Prompt / intent:** Harden `check` → `evidence` pruning to prevent over-citation and audit the full `/api/context-war` contract and worst-case latency budget before submission.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Bumped `check` cap from `<= 45` to `<= 55` words, replaced `CGP-11`/`OFF-19` format-hint examples with neutral labels (`R1:P1, R2:MISSING, R3:O1`), added trailing `keep:[exact IDs only]` pruning rules to `GRADER_SYSTEM_INSTRUCTION` and `GRADER_RESPONSE_SCHEMA.properties.check.description`, and added the `CORE_RUBRIC` bullet instructing `evidence` to use only minimal proof from `keep:`. Left `DEFAULT_MODELS`, cooldowns, 5s pacer, `thinkingLevel: "MEDIUM"`, `temperature: 0`, `maxOutputTokens`, partial-amendment/conflict-first/retraction rules, all 5 few-shot examples, UI, `tests/`, and `package.json` untouched. Audited `src/app/api/context-war/route.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`, and `@google/genai`'s `pRetry` (`attempts: 1` → `retries: 0`), confirming strict `{ case_id, decision, evidence }` output (`check` stripped), enum/dedupe/exact-case/`1–5` bounds with safe fallback, no truncation, and `<= 26s` worst-case budget clearing a 30s timeout (noted minor outer-whitespace `.trim()` on `case_id` in `route.ts` and `doc.id`/`doc.text` in `validate.ts`/`compactValue`). `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed.

### 2026-12-20 11:04 UTC — Sharpen silent missing-record pruning rule & add 6th neutral few-shot
- **Prompt / intent:** After live stress testing hit 20/20 decisions and 19/20 exact ID matches (98.5/100 avg; only miss was Case 20 citing unrelated passing docs alongside the policy for a silent missing requirement, while Case 10 passed with its explicit gap-notice doc), tighten the `insufficient_info` (missing record) rule in `src/lib/solver.ts` only and add one neutral few-shot without touching models, cooldowns, pacing, thinking/temp/tokens, existing 5 few-shots, routes, UI, `tests/`, or `package.json`.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Updated the `insufficient_info` (missing record) bullet in `CORE_RUBRIC` and the `keep:` pruning clause in `GRADER_SYSTEM_INSTRUCTION` / `GRADER_RESPONSE_SCHEMA.properties.check.description` to explicitly distinguish explicit gap-notice records (pending/excluded/omitted/unavailable) from silent missing facts (drop all passing records for other satisfied requirements, even for the same student; keep active final policy ID(s) only), and appended a 6th neutral few-shot (`P1`/`S1`/`O1`). `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed.

### 2026-12-20 11:38 UTC — Conflicting final-policy rule (Case 35) & multi-set accepted evidence (Case 38)
- **Prompt / intent:** Fix the two findings on commit `1f080b8`: (1) Case 35 dropped `TRN-SGR-35` when two same-day final policies conflicted around the student's CGPA; (2) Case 38's test expectation only allowed one of three valid single-disqualifier pairs.
- **Files changed:** `src/lib/solver.ts`, `tests/run-context-war.mjs`, `tests/cases-21-40.mjs`, `tests/cases.json`, `PROMPTS.md`
- **Result & verification:** Tightened the `insufficient_info` conflict rule in `CORE_RUBRIC` and `keep:` guidance in `GRADER_SYSTEM_INSTRUCTION` / `GRADER_RESPONSE_SCHEMA.properties.check.description` to distinguish conflicting student records from conflicting final policies (student fails both -> `ineligible`, passes all under both -> `eligible`, falls between -> `insufficient_info` citing both policies + the single disputed-criterion student record, dropping unrelated passing docs and unanswered clarification emails), keeping silent-missing and gap-notice rules untouched and appending one neutral few-shot (`PA`/`PB`/`S1`/`O1`/`E1`). Added minimal optional `expected.accepted_evidence` support in `tests/run-context-war.mjs` and populated all 3 valid pairs on Case 38. `node tests/run-context-war.mjs --validate`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed.

### 2026-12-20 12:12 UTC — Align partial-amendment vs. full-replacement citation rule with Official FAQ #3
- **Prompt / intent:** Official FAQ #3 confirmed that for a partial amendment/addendum (where unamended base clauses stay in effect), both the base policy and the amendment must be cited whenever an amended clause affects the decision — including for `ineligible` verdicts — while a full superseding replacement (such as Case 06 `POL-MR-AMD`) must still cite only the replacement policy.
- **Files changed:** `src/lib/solver.ts`, `tests/cases-21-40.mjs`, `tests/cases.json`, `PROMPTS.md`
- **Result & verification:** Updated `CORE_RUBRIC`, `GRADER_SYSTEM_INSTRUCTION`, and `GRADER_RESPONSE_SCHEMA.properties.check.description` to distinguish full superseding replacements (replacement only) from partial amendments/addenda affecting the decision (both base policy and amendment across `eligible`, `ineligible`, and `insufficient_info`), appended one neutral few-shot (`P1`/`A1`/`S1`/`B1` -> `ineligible`, `["P1","A1","S1"]`), and updated Case 25 (`25-partial-amendment-ineligible-amended-clause`) expected evidence from `["AMD-SLX-25","TRN-ZOY-25"]` to `["POL-SLX-25","AMD-SLX-25","TRN-ZOY-25"]` (and its note), leaving Case 06, Cases 1–20, existing few-shots, models, cooldowns, pacing, thinking/temp/tokens, routes, UI, and `package.json` untouched. `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `node tests/run-context-war.mjs --validate` all passed.

### 2026-12-20 12:27 UTC — Trim to 3 concise 1-line rubric rules on clean `1f080b8` (no 7th few-shot)
- **Prompt / intent:** After the 14-case check showed the 7th few-shot regressed Case 22 (`24/100`), Case 06 (`88/100`), and FAQ-2 (`91.4/100`), apply only 3 ultra-concise rules on top of `1f080b8` in `src/lib/solver.ts` (no new few-shot, keep prompt length near `1f080b8`, leave `tests/`, models, cooldowns, pacing, thinking/temp/tokens, routes, UI, and `package.json` untouched).
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Reordered `Decision rules` + `check` step (2) to check every requirement for a proven (uncontradicted on that fact) disqualifier first (always `ineligible`, overriding conflicts/gaps on other requirements) and bumped `check` cap `<= 55` → `<= 65` words; replaced single-policy-on-`ineligible` wording with the concise superseding-replacement-only (even if titled `"OFFICIAL AMENDMENT"`) vs. partial-amendment-plus-base rule across verdicts; added 1 line capping `insufficient_info` to one cause (gap notice OR conflicting pair, never both). Combined grader prompt + `check` schema length moved from 6,202 → 6,334 chars (+132 chars, +1 line in `CORE_RUBRIC`, 6 few-shots unchanged). `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed.

### 2026-12-20 12:58 UTC — Parallel dual-model consensus + senior auditor tie-breaker & hardening
- **Prompt / intent:** Upgrade `solveContextWarFastWithMeta` in `src/lib/solver.ts` from single-model serial failover to a Parallel Dual-Model Consensus + Senior Auditor Tie-Breaker architecture with 3 post-validation hardening fixes, keeping `CORE_RUBRIC`, all 6 few-shots, `tests/`, `validate.ts`, UI components, and `solveContextWar` (`/api/context-war/analyze`) untouched, and forward `x-cw-mode` / `mode` diagnostics from `src/app/api/context-war/route.ts`.
- **Files changed:** `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `PROMPTS.md`
- **Architecture & hardening:**
  - **Hardening:** Added `parseJsonLoose()` (`JSON.parse` → fenced block strip → outermost `{...}` extraction), safe ID recovery in `filterAndDedupeIds()` (exact match → wrapper/trailing punctuation strip → unique case-insensitive lookup only, preventing lookalike collisions like `doc-07` vs. `DOC-07`), and `findFallbackEvidenceId()` inspecting `title`, `category`, `status`, and `text` (active non-draft policy/criteria → final non-draft → any policy/draft → `documents[0].id`).
  - **Phase 1 (Parallel Consensus):** With `CONTEXT_WAR_CONSENSUS !== "false"`, launches `gemini-3.5-flash-lite` + `gemini-3.1-flash-lite` concurrently when both are out of cooldown and remaining budget `>= 8,000ms` (`attemptTimeoutMs = min(11_000, remaining)`). First winner caps the straggler at `min(4_500, max(1_500, deadline - now - 6_500))` ms via `AbortController` without cooling down an intentionally aborted straggler. Returns immediately on exact agreement (`mode: "consensus_agree"`, `model: "consensus(a+b)"`), single survivor (`mode: "consensus_survivor"`), or falls back to `generateJsonWithFallback` (`mode: "serial_fallback"`).
  - **Phase 2 (Senior Auditor Tie-Breaker):** On Phase 1 disagreement with `>= 4,500ms` remaining, calls `AUDITOR_MODELS` (`gemini-3.8-flash` LOW 8s → `gemini-3.5-flash-lite` MEDIUM 9s → `gemini-3.1-flash-lite` MEDIUM 9s) with `AUDITOR_SYSTEM_INSTRUCTION` (`CORE_RUBRIC` + independent raw-doc verification and no-merge rule for separate valid minimal proofs) and `AUDITOR_RESPONSE_SCHEMA` (`check <= 80` words), falling back safely to Candidate A (`mode: "consensus_budget_primary"` / `"auditor_fallback_primary"`).
  - **Observability:** Added `mode?: string` to `ContextWarDiagnostics`, structured `[context-war] consensus` trace logging, `x-cw-mode` response header, and `mode` in `[context-war] response` log without altering pacing, `TOTAL_CALL_BUDGET_MS`, or the JSON body contract.
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed cleanly (exit code 0); `git diff --stat` confirmed only `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, and `PROMPTS.md` changed.

### 2026-12-20 13:09 UTC — Add Navbar with logo and swap browser tab icon
- **Prompt / intent:** Add a navbar/header component with `<img src="/logo.png" alt="Logo" className="h-8 w-auto" />`, copy `public/logo.png` to `src/app/icon.png`, and delete `src/app/favicon.ico` without touching `src/lib/`, `src/app/api/`, or `package.json`.
- **Files changed:** `src/components/Navbar.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/app/icon.png` (new), `src/app/favicon.ico` (deleted), `PROMPTS.md`
- **Result & next revision:** Tab icon updated cleanly across builds; navbar logo felt visually redundant with the minimal hero, so removed it in the next pass.

### 2026-12-20 13:13 UTC — Remove logo from Navbar
- **Prompt / intent:** Remove the `<img src="/logo.png" alt="Logo" className="h-8 w-auto" />` and its wrapping link from the navbar while keeping clean alignment and the `src/app/icon.png` tab icon.
- **Files changed:** `src/components/Navbar.tsx`, `src/app/icon.png`, `src/app/favicon.ico`, `PROMPTS.md`
- **Result & verification:** Merged via PR #41 (`4f4efff`); confirmed zero changes under `src/lib/` or `src/app/api/` and live `/api/context-war` smoke ping returned `HTTP 200` (`consensus_agree`, `3.47s`).

### 2026-12-20 13:39 UTC — Add 1-line equal-authority policy conflict rule (Case 35)
- **Prompt / intent:** Add a single tightly scoped rule to `CORE_RUBRIC` in `src/lib/solver.ts` (zero extra few-shots, no changes to models, timeouts, schema, post-validator, UI, or `package.json`) so two same-day final policies conflicting around a student's value return `insufficient_info` citing both policies plus the contested student record—fixing the sole remaining imperfect case (`35-conflicting-same-day-final-policies-between-cutoffs`).
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Result & verification:** Verified on `krishna` branch before merging: **13/13 (`100.0/100`)** on the full regression & FAQ trap gate (flipping Case 35 from a `19.2s` tie-break to `3.26s` `consensus_agree` with zero regressions on Case 22, Case 06, or FAQs #1–#4), plus **41/41 (`100.0/100`)** on every responding remaining case (single transient `504` on Case 13 retried cleanly in `5.05s`). Merged via PR #42 (`0265428`), setting up the final `55/55 (100.00/100)` production run.
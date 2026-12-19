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

### 2026-12-18 22:27 UTC — Fix pull-cord clipping, drag-only trigger & smooth 60 FPS switch
- **What I asked:** Fix the clipped top mount/fixture positioning so the full cord assembly sits clearly inside the viewport inward from the scrollbar, disable instant toggle on plain click/tap so only dragging past the pull threshold switches themes (keeping hover sway and spring bounce), and fix the ~5 FPS theme-switch lag by removing heavy full-screen clip-path/broad CSS transitions in favor of a lightweight GPU-friendly fade—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/PullCordToggle.tsx`, `src/app/globals.css`
- **Summary / result:** Moved the complete canopy mount/collar/eyelet fixture to `top-[10px] right-4 sm:right-6 lg:right-8` with `overflow-visible` SVG, made pointer clicks play only a subtle elastic nudge while downward drags past `42px` flip the theme with tension glow and bounce, replaced View Transitions `clip-path` and broad per-node transitions with a single compositor-only opacity scrim (`240ms`), and verified `tsc --noEmit`, `eslint`, and `next build` pass.

### 2026-12-18 22:31 UTC — Single-rAF smooth scroll, magnetic cord hover & instant theme swap
- **What I asked:** Eliminate remaining scroll lag with a single rAF driver and cached layout metrics (no per-frame `scrollHeight`/`getBoundingClientRect` reads), remove the `PULL` cursor bubble on the pull cord, add smooth magnetic hover attraction toward the cursor (keeping drag-down threshold toggle), and remove remaining theme-switch lag by disabling simultaneous per-element transitions during the swap—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/SmoothScroll.tsx`, `src/components/PullCordToggle.tsx`, `src/components/CustomCursor.tsx`, `src/app/globals.css`
- **Summary / result:** Unified window + container momentum scrolling into one shared rAF loop backed by `ResizeObserver`/`MutationObserver` metric caching (and dropped `getComputedStyle` walks on wheel events), removed `data-cursor="PULL"` and added `150px` smoothstep magnetic lean with cached anchor coords on the pull cord, added `.cw-no-transitions` during the swap with a fast `180ms` GPU scrim fade, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-19 09:44 UTC — Pull-cord offset, scroll hover sync, smoother cards & copy cleanup
- **What I asked:** Nudge the pull-cord toggle further left away from the scrollbar, fix the stuck hover highlight when scrolling without moving the mouse (synced per scroll animation frame for both the main page and Context Pool), keep Context Pool auto-scroll smooth without fighting wheel input, cut heavy card highlight/dim transitions and repaints during scroll, and remove the `Precedence`, `Schema`, and `F1` labels—leaving `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/SmoothScroll.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/HowItWorksFooter.tsx`, `src/app/globals.css`
- **Summary / result:** Shifted the cord to `right-8 sm:right-12 lg:right-16`, added rAF-throttled stationary-cursor hit testing on page and Context Pool scrolls, made auto-scroll yield cleanly to user wheel scrolling, stripped heavy shadow/ring/transform transitions from card hover states, dropped the three jargon badges from How It Works, and passed `tsc --noEmit`, `eslint`, and `next build`.

### 2026-12-19 09:58 UTC — Reorder page flow, plain-English walkthrough & accessibility polish
- **What I asked:** Reorder the page into Hero → How It Works → How to Use → Live Workbench → minimal single-line Footer so first-time visitors aren't overwhelmed, explain everything in plain English without jargon, tuck tips/shortcuts and ignored docs behind clean toggles, add a gentle cue by Analyze before running, keep `.json`/`.txt` upload working, tighten contrast/focus/heading/reduced-motion accessibility, and leave `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `src/components/HowItWorksSection.tsx` (new), `src/components/HowToUseSection.tsx` (new), `src/components/HowItWorksFooter.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/MagneticButton.tsx`, `src/components/ScrollReveal.tsx`
- **Summary / result:** Split out clean alternating How It Works (with minimal visual previews) and How to Use (with collapsible shortcuts cue) sections before the workbench, added client-side `.json`/`.txt` upload + drag-and-drop, collapsed ignored docs by default, added a skip link and better light/dark contrast + focus rings + reduced-motion handling, removed the leftover `Methodology` eyebrow and footer shortcut pill, and verified `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:04 UTC — Declutter Live Workbench cards & copy
- **What I asked:** Declutter the Live Workbench by collapsing Cited Proof cards by default to rank, ID, title, and a one-line reason (click anywhere to expand fields + JSON), simplifying Context Pool cards to ID, title, and one subtle authority tag, stripping redundant micro-text/timestamps/subtitles/source footers/percentage badges, shortening verdict explanations to 1–2 crisp sentences, simplifying the Sample Preview badge to a dot label (`Preview`/`Live`/`Fallback`), and softening nested borders while leaving `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/RecordCard.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/mockData.ts`
- **Summary / result:** All 1–5 proof cards now fit comfortably on screen collapsed with smooth full-card accordions, Context Pool rows scan in one clean line, extra borders/timestamps/badges/helper copy are gone, verdict text is concise, and `tsc --noEmit`, `eslint`, and `next build` pass cleanly.

### 2026-12-19 10:32 UTC — Interactive Try It Live playground, scroll cues, mobile glide & matching glow
- **What I asked:** Replace the pre-loaded sample result with an interactive Try It Live slider/toggle playground wired straight into the real Context Pool cards (keeping presets and `.json`/`.txt` upload right alongside it), add scroll-driven connector lines with short cues plus a subtle breathing beacon on Analyze after edits, add a slower eased mobile-only auto-scroll to the verdict after clicking Analyze, and match the cursor-tracking vermilion hover glow on all walkthrough cards—without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/playgroundData.ts` (new), `src/components/TryItLiveBar.tsx` (new), `src/components/ScrollGuideLine.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/SmoothScroll.tsx`, `src/components/HowToUseSection.tsx`, `src/components/CustomCursor.tsx`, `src/components/mockData.ts`, `src/app/globals.css`
- **Summary / result:** Opening the workbench now shows a live waiting panel with interactive CGPA sliders, Active Backlogs toggle, and Final Policy vs. Draft Memo switch updating `DOC-01`–`DOC-04` in real time, accurate mock fallback logic for edited playground docs, transform/opacity scroll guides and Analyze beacon, gentle `1150ms` cubic-eased mobile auto-scroll, and matching vermilion glow + border sheen across How It Works and How to Use cards; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:43 UTC — Clean Live Workbench redesign with twist toggles
- **What I asked:** Ditch the CGPA sliders and tall orange arrow banners, replace them with one compact row of "Test a twist" toggles (Late correction, Conflicting update, Missing record, Extra clutter), move the Analyze button up next to the question above the fold, hide visible DOC-XX IDs and replace jargon with everyday words, remove distracting model/count metadata, and keep everything calm and fitting cleanly on desktop without touching `src/lib/solver.ts`, API routes, grader JSON, or dependencies.
- **Files changed:** `src/components/twists.ts` (new), `src/components/TryItLiveBar.tsx` (deleted), `src/components/ScrollGuideLine.tsx` (deleted), `src/components/playgroundData.ts` (deleted), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`, `src/components/authority.ts`, `src/components/mockData.ts`, `src/components/HowItWorksSection.tsx`, `src/components/HowToUseSection.tsx`, `src/app/globals.css`
- **Summary / result:** Rebuilt the workbench around a single compact header (samples + upload), side-by-side question and Analyze bar, one row of twist toggles that flash added/removed cards and update mock fallback verdicts, plain-English tags (`Confirmed rule`, `Newer update`, `Verified record`, `Outdated draft`, `Unrelated`) with raw IDs stripped from visual prose while kept intact under the hood and in Grader JSON; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:48 UTC — Expand pull-cord grab area
- **What I asked:** Make the dark mode pull cord easier to grab by expanding the invisible hit area around the knob and lower cord (roughly matching the custom cursor ring) so it moves with the sway/magnetic lean without blocking nearby UI or the scrollbar, while keeping the smooth grab/drag feel, no `PULL` label, and `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Summary / result:** Added a dynamic `56px`-wide invisible grab pill (`-top-[30px]` to `-bottom-[10px]`) inside the knob button so it tilts and moves with the cord every frame while keeping the focus ring tight on the knob, preserving all physics/theme-switch behavior; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:51 UTC — Plain-English UX pass, stackable twists & stale verdict fix
- **What I asked:** Make the main tool immediately clear to a first-time non-technical visitor (rename Live Workbench, Analyze, Visual Proof, Records, and Ignored records to everyday words, add a plain-English subtitle, tuck Grader/Raw JSON into low-key links, move and de-spoiler sample cases to Case 1/2/3 next to Upload), fix unrelated doc tags showing Verified record, make twists stack cleanly with micro-hints and smooth scroll-to-top + New indicators, fix stale verdict dimming and record-count mismatches, and leave `src/lib/solver.ts`, API routes, grader JSON, and dependencies untouched.
- **Files changed:** `src/components/twists.ts`, `src/components/authority.ts`, `src/components/mockData.ts`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/HeroSection.tsx`, `src/components/HowToUseSection.tsx`, `PROMPTS.md`
- **Summary / result:** Reworded the workbench into plain English (`Check Eligibility`, `Check Answer`, `Answer & Proof`, `Emails & Rules`, `Set aside`) with tucked `View JSON` / `API JSON` links, moved neutral `Case 1 · Aarav` / `Case 2 · Priya` / `Case 3 · Rohan` pills above the question next to `Upload`, fixed unrelated campus docs to show `Unrelated` unless actually cited, added twist micro-hints + persistent `New` badges + scroll-to-top on added/removed cards, dimmed stale verdicts with `Updated — click Check Answer to re-run` and deduped result evidence counts; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:53 UTC — Flexible rope-like drag physics on pull cord
- **What I asked:** Make dragging the dark mode pull cord feel just as soft, flexible, and rope-like as hovering (spring follow instead of stiff pixel lock, smooth bending left/right, loose slack curve when pushed upward, gentle tension when pulling down, momentum carried cleanly into pendulum swing on release) while keeping hover, expanded grab area, drag-only toggle, and `src/lib/solver.ts`, API routes, and dependencies untouched.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Summary / result:** Replaced the stiff drag damping and direct `pull` overwrite with spring-damped horizontal/vertical drag physics (`dStiffness: 56`, `dDamping: 6.6`, `dragStiffY: 175`), added velocity-driven cord whip and a smooth upward slack bow that releases seamlessly into the pendulum swing with zero snap; `tsc --noEmit`, `eslint`, and `next build` all pass.

### 2026-12-19 10:55 UTC — Frontend bug-fix and production hardening sweep
- **What I asked:** Do a focused frontend bug-fix and hardening pass for hydration/HTML nesting, API race conditions, listener/drag/cursor leaks, file upload and malformed-input safety, clipboard fallback, mobile/viewport polish, an error boundary, and full `tsc`/`eslint`/`next build` checks without touching `src/lib/solver.ts`, API routes, grader JSON, or `package.json`.
- **Files changed:** `src/app/error.tsx` (new), `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/PullCordToggle.tsx`, `src/components/CustomCursor.tsx`, `src/components/SmoothScroll.tsx`, `src/components/MagneticButton.tsx`, `src/components/SpotlightCard.tsx`, `src/components/HeroSection.tsx`, `src/components/authority.ts`, `PROMPTS.md`
- **Summary / result:** Fixed API race conditions with `AbortController` + request ID guards and runtime payload validation, added file type/size/shape checks and stuck-drag cleanup on uploads, fixed a `<div>` inside `<button>` and array-index/duplicate-ID keys, added safe clipboard fallback + timer cleanup, hardened pull-cord/cursor/magnetic button edge cases for blur/touch/reduced motion, added `src/app/error.tsx`, and verified `tsc --noEmit`, `eslint`, and `next build` pass cleanly.

### 2026-12-19 11:00 UTC — Tune pull-cord tug sensitivity and drag feel
- **What I asked:** Make the dark mode pull cord trigger with a much shorter, easier downward tug on the first try, add a subtle pop/pulse when the threshold catches (once per pull), turn off opposing magnetic/hover pull and soften upward tension while dragging, keep the cord soft and curved in every direction, and smoothly re-enable magnetic hover after release without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/PullCordToggle.tsx`, `PROMPTS.md`
- **Summary / result:** Dropped `PULL_THRESHOLD_PX` from `42px` to `18px`, switched threshold detection to raw pointer `dy` in pointer move/end so fast tugs never miss, added a crisp knob/dot pop on catch, softened downward drag response and separated rope straightening from the toggle threshold, disabled magnetic/hover impulses during drag and smoothly ramped magnetic hover back in after release.

### 2026-12-19 11:10 UTC — Remove bottom footer bar
- **What I asked:** Remove the bottom footer strip completely (tinted band, top border, Context War, Team 2B2T, and Back to top button), leave balanced bottom padding under the workbench so the last cards don't hug the bottom edge in light or dark mode, and clean up unused footer code without touching `src/lib/solver.ts`, API routes, or dependencies.
- **Files changed:** `src/components/ContextWarWorkspace.tsx`, `src/components/HowItWorksFooter.tsx` (deleted), `PROMPTS.md`
- **Summary / result:** Deleted the footer component and its import/usage, bumped workbench bottom padding to `pb-16 sm:pb-20`, and verified `npx tsc --noEmit` and `npm run lint` pass cleanly.

### 2026-12-19 11:15 UTC — Hover dimming fix & fixed Emails & Rules list height
- **What I asked:** Stop dimming non-hovered cards when hovering in Emails & Rules or Answer & Proof (just highlight the hovered card and its linked counterpart), and give the Emails & Rules scroll list a fixed height with stable scrollbar space so switching cases or toggling twists doesn't jump the layout. Leave `src/lib/solver.ts`, API routes, grader JSON, and `package.json` untouched.
- **Files changed:** `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/ResultsPanel.tsx`, `PROMPTS.md`
- **Summary / result:** Removed `isDimmedByHover` from all three components while keeping the vermilion border/glow highlight on hovered and linked cards, and switched the Emails & Rules scroll container from `max-h-[430px]` to `h-[430px]` with `[scrollbar-gutter:stable]` so the layout stays stationary and card widths don't shift.

### 2026-12-19 12:01 UTC — Read-only diagnosis of Case 09 extra ID & solver latency variance
- **What I asked:** Inspect Case 09 (`OFF-KAB-13`) in `tests/cases.json` / `tests/results.json` and diagnose latency variance (2.4s–55.6s) plus the ~29.3s HTTP ERR in `src/lib/solver.ts` and `src/app/api/context-war/route.ts`, then propose the smallest surgical fix plan without editing code yet.
- **Files inspected:** `tests/cases.json`, `tests/results.json`, `tests/results.md`, `tests/run-context-war.mjs`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`, `PROMPTS.md` (only `PROMPTS.md` updated).
- **Summary / result:** Confirmed `OFF-KAB-13` is unnecessary over-inclusion (passing offer status unrelated to the CGPA conflict, F1 `51.4/120`), traced latency spikes to sequential failover across 6 models at 15s each with no overall deadline budget and uncached `thinkingConfig` 400 retries, and proposed surgical rubric + solver timeout/failover edits pending approval.

### 2026-12-19 12:04 UTC — Tighten insufficient_info rubric, add deadline budget, cooldowns & 504 diagnostics
- **What I asked:** Apply the surgical backend fixes to `src/lib/solver.ts` and `src/app/api/context-war/route.ts` only: tighten `CORE_RUBRIC` for `insufficient_info` so passing non-blocking docs aren't cited, cut `REQUEST_TIMEOUT_MS` to 10s with a 25s overall budget (3s min remaining), cache `noThinkingModels` + model cooldowns with a full-cooldown bypass safety net, log one compact per-request trace, return HTTP 504 JSON on timeouts, and add `x-cw-*` diagnostic headers without changing the grader JSON body.
- **Files changed:** `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `PROMPTS.md`
- **Summary / result:** Applied the edits cleanly, kept `AbortController` clamped to remaining budget while keeping `X-Server-Timeout >= 10s` to avoid Gemini HTTP 400s, preserved the `{ decision, evidence }` body and `analyze/route.ts`, and verified `tsc`, `eslint`, and `next build`.

### 2026-12-19 12:16 UTC — Reorder DEFAULT_MODELS, drop gemini-4-hydrogen & add 429 daily-quota cooldowns
- **What I asked:** Reorder `DEFAULT_MODELS` to lead with `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.6-flash` → `gemini-3.8-flash` → `gemini-helium`, remove `gemini-4-hydrogen` (9/9 empty responses), check `response.text` extraction for bugs, and upgrade 429 daily-quota cooldowns to parse `retryDelay` (capped at 6h) in `src/lib/solver.ts` only.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Summary / result:** Updated the model order and dropped `gemini-4-hydrogen`, confirmed no extraction bug (though `GRADER_MAX_OUTPUT_TOKENS = 160` plus `@google/genai`'s `get text()` skipping `thought` parts likely starved non-thought output on a thinking model), added `extractRetryDelayMs` + 6h-capped daily-quota cooldowns (keeping the all-cooldown bypass), and verified `tsc`, `eslint`, and `next build`.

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

### 2026-12-19 12:03 UTC — Expand Context War stress tests and runner
- **What I asked:** Add 6 tougher placement-drive cases (13–18: branch mismatch, multi-hop override + retraction, similar student names, 5-ID boundary, missing company criteria, exact cutoff boundary) and upgrade `tests/run-context-war.mjs` with `--concurrency`/`--burst`, full error logging, fixed `/60` F1 + `/100` estimated score, and comma/range `--filter` support without touching `src/`, `package.json`, or `next.config.*`.
- **Files changed:** `tests/build-cases.mjs`, `tests/cases.json`, `tests/run-context-war.mjs`
- **Summary / result:** Regenerated all 18 validated cases (26–28 docs each) and verified the upgraded runner with `--validate` and `node --check`.

### 2026-12-19 15:36 UTC — Add leading check scratchpad, conflict-first rubric, and cases 19–20
- **What I asked:** Fix Case 09 conflict-before-disqualifier and Case 14 retracted-addendum citations in `src/lib/solver.ts` with a stripped leading `check` field (`<= 25` words), confirm `temperature: 0`, add missing cases 19–20 to `tests/cases.json`, and add `Connection: close` + WSL2 keep-alive note in `tests/run-context-war.mjs` without touching UI or `package.json`.
- **Files changed:** `src/lib/solver.ts`, `tests/build-cases.mjs`, `tests/cases.json`, `tests/run-context-war.mjs`, `PROMPTS.md`
- **Summary / result:** Confirmed `temperature` was already `0`, added `check` (`propertyOrdering`, `GRADER_MAX_OUTPUT_TOKENS = 256`, stripped by `postValidateGrader`), tightened conflict-first + retraction-chain rules in `CORE_RUBRIC`, regenerated all 20 validated cases, and passed `tsc`, `eslint`, and `--validate` (`next build` blocked offline only on Google Fonts).

### 2026-12-19 20:17 UTC — Enable MEDIUM thinking, clause-by-clause check, and retry audit
- **What I asked:** Upgrade `src/lib/solver.ts` only to use `thinkingLevel: "MEDIUM"`, raise `maxOutputTokens` to avoid thought-token truncation, safely filter thought parts, expand the stripped `check` field to `<= 45` words with requirement-to-doc/`MISSING` pairing plus the strict no-`eligible`-when-missing rule, and verify SDK retries/timeouts.
- **Files changed:** `src/lib/solver.ts`, `PROMPTS.md`
- **Summary / result:** Switched to `ThinkingLevel.MEDIUM` (no `thinkingBudget`, `includeThoughts` omitted), bumped both `GRADER_MAX_OUTPUT_TOKENS` (`256`→`4096`) and `ANALYZE_MAX_OUTPUT_TOKENS` (`1536`→`4096`) with `temperature: 0` unchanged, added `extractResponseText`, confirmed `retryOptions: { attempts: 1 }` disables SDK retries (0 hidden retries) and `REQUEST_TIMEOUT_MS = 10_000` fits failover inside `budgetMs`, and passed `tsc --noEmit`, `npm run lint`, and `npm run build`.

### 2026-12-19 20:35 UTC — Clarify partial amendments and gap-notice few-shot in solver rubric
- **Change (`src/lib/solver.ts`):** Clarified partial policy amendments vs. full replacements in `CORE_RUBRIC` (keeping unmodified base clauses active for `eligible` and citing only the single breached policy doc for `ineligible`), updated `"active final policy ID"` → `"active final policy ID(s) (include base policy if an amendment is partial)"` in `GRADER_SYSTEM_INSTRUCTION` and `GRADER_RESPONSE_SCHEMA.properties.check.description`, added the 5th few-shot example for explicit gap-notice + unrelated passing doc, and added `"if no disqualifier is proven, "` to the `eligible` guard note.
- **Verification:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` all passed cleanly; no other code files touched.
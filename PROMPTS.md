# AI Usage & Prompt Log (Team 2B2T)

## Reyansh (Frontend)
- **2026-12-18 15:14 UTC:** Asked for a dark-mode frontend for Context War with a question/JSON input box, 3 quick sample buttons (eligible, ineligible, insufficient info), an Analyze button, a verdict badge, 1–5 highlighted proof cards, and dimmed-out filtered records using mock data.
- **Files changed:** `src/app/page.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/ResultsPanel.tsx`, `src/components/VerdictBanner.tsx`, `src/components/RecordCard.tsx`, `src/components/mockData.ts`, `src/components/types.ts`.
- **What I tested / next fix: UI doesnt looks good locally ** 

### [9:00 PM] - UI cleanup pass
- **What I tested:** Ran the mock UI locally; layout worked but looked cramped with a bright white scrollbar and too much purple/border clutter.
- **How I steered the fix:** Tightened the color palette, widened the container, styled the dark scrollbar, and added a Grader JSON toggle.

- **2026-12-18 15:35 UTC:** Asked to fix the hydration mismatch on `Analyzed at {result.analyzedAt}` and keep the cleaned-up UI (wider container, dark scrollbar, neutral zinc cards, and Visual Proof / Grader JSON toggle with copy button).
- **Files changed:** `src/components/ResultsPanel.tsx`, `src/components/ContextWarWorkspace.tsx`, `src/components/InputPanel.tsx`, `src/components/RecordCard.tsx`, `src/components/VerdictBanner.tsx`.
- **What I tested / next fix:** 

- **2026-12-18 16:01 UTC:** Asked to fix the Next.js 16 prerender build error caused by calling `new Date().toLocaleTimeString(...)` during initial render in `mockData.ts`, defaulting `analyzedAt` to `"Sample"` and only computing the timestamp on client analyze clicks.
- **Files changed:** `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`.
- **What I tested / next fix:** 

- **2026-12-18 17:17 UTC:** Asked to connect the frontend to `POST /api/context-war/analyze`, send `{ case_id, question, documents }` on clicking Analyze, render `{ decision, evidence, explanation, superseded_ids, doc_classifications }`, keep mock data only as a fallback with a subtle badge/banner, and make Grader JSON show strictly `{ decision, evidence }`.
- **Files changed:** `src/components/types.ts`, `src/components/mockData.ts`, `src/components/ContextWarWorkspace.tsx`, `src/components/ResultsPanel.tsx`, `src/components/RecordCard.tsx`.
- **What I tested / next fix:** 

## Krishna (Backend)

### 2026-12-18T15:14:18Z - Context-war backend routes and solver
- **What I asked:** Build the types, input validator, Gemini 2.5 Flash solver with post-validation, and the `/api/context-war` and `/api/context-war/analyze` POST routes without touching UI, config, or running `npm install`.
- **What files changed:** `src/lib/types.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`, `src/app/api/context-war/route.ts`, `src/app/api/context-war/analyze/route.ts`
- **What I tested / next fix:** 

### 2026-12-18T17:30:47Z - Switch Gemini model to gemini-3.5-flash-lite
- **What I asked:** Switch the Gemini model name in `src/lib/solver.ts` from `gemini-2.5-flash` to `gemini-3.5-flash-lite` to match the API error.
- **What files changed:** `src/lib/solver.ts`
- **What I tested / next fix:** 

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

## Krishna (Backend)
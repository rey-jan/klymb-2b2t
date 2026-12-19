# Context War

Campus placement eligibility checker built by **Team 2B2T** for the Klymb AI Hackathon.

Given a question and a packet of campus records (policies, transcripts, corrections, drafts, and noise), it determines whether a student qualifies for a drive and cites the smallest set of 1–5 documents that prove the answer.

**Live:** https://klymb-2b2t.vercel.app

## How it decides

- **Precedence:** Final policies override drafts. Official corrections override earlier records.
- **Disqualifiers:** A single proven disqualifier is enough to mark a student `ineligible`.
- **Uncertainty:** Missing facts or conflicting records of equal authority return `insufficient_info`.
- **Minimal proof:** Returns 1–5 distinct document IDs that strictly prove the decision—unrelated citations hurt the F1 score.

## API

### Grader endpoint — `POST /api/context-war`

Accepts a case ID, question, and list of documents:

```json
{
  "case_id": "demo-1",
  "question": "Is Asha eligible for Nexa?",
  "documents": [
    { "id": "D1", "text": "Final policy: Nexa requires CGPA >= 7.0 and zero active backlogs." },
    { "id": "D2", "text": "Draft policy: Nexa requires CGPA >= 7.5." },
    { "id": "D3", "text": "Official transcript: Asha has a 7.2 CGPA." },
    { "id": "D5", "text": "Backlog audit: Asha has no active backlogs." }
  ]
}
```

Returns strictly `{ decision, evidence }`:

```json
{
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

- `decision` is always one of `"eligible"`, `"ineligible"`, or `"insufficient_info"`.
- `evidence` is deduplicated, filtered against the input document IDs, and capped at 1–5 entries.

### Workbench endpoint — `POST /api/context-war/analyze`

Used by the frontend UI. Returns the same decision and evidence along with a short explanation, superseded IDs, and per-document classifications (with a local mock fallback in the UI if the backend is unreachable).

## Backend notes

The solver (`src/lib/solver.ts`) uses `@google/genai` with a multi-model failover chain so transient `503`, `429`, or timeout spikes roll directly to the next available model:

1. `gemini-helium`
2. `gemini-4-hydrogen`
3. `gemini-3.8-flash`
4. `gemini-3.6-flash`
5. `gemini-3.5-flash-lite`
6. `gemini-3.1-flash-lite`

You can override this order with a comma-separated `GEMINI_MODELS` environment variable. Documents are compacted before prompting, temperature is pinned to `0`, and both API routes export `maxDuration = 60`.

## UI features

- Visual document cards with a `Cards | Raw JSON` toggle and sample cases (`Eligible`, `Ineligible`, `Insufficient Info`).
- Two-way hover linking between cited/filtered proof cards and the Context Pool (with auto-scroll when a linked card is out of view).
- Strict `Grader JSON` tab alongside the visual breakdown.
- Momentum scrolling, custom cursor, magnetic buttons, and a pull-cord light/dark mode toggle.

## Local setup

```bash
npm install
```

Add a `.env.local` file at the project root:

```env
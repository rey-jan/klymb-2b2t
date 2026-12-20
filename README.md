# Context War

Campus placement eligibility checker built by **Team 2B2T** (Reyansh & Krishna) for the **Klymb AI Hackathon**.

Given a question and a packet of campus records (policies, transcripts, late corrections, outdated drafts, and noise), Context War decides whether a student qualifies for a drive and cites the smallest set of **1–5 documents** that prove the answer.

**Live:** https://klymb-2b2t.vercel.app  
**AI Prompt & Iteration Log:** [`PROMPTS.md`](./PROMPTS.md) (77 documented iterations)

---

## How It Decides

Context War wraps Gemini structured reasoning (`temperature: 0`) inside deterministic rubric and validation guardrails:

- **Authority & precedence:** Final policies replace drafts. Official corrections replace earlier records.
- **Partial amendments vs. full replacements:** When an amendment updates only part of a policy, unmodified clauses in the base policy stay active for `eligible` verdicts; for `ineligible`, only the single breached policy doc is cited.
- **Conflict before disqualifier:** Two conflicting records of equal authority return `insufficient_info` rather than guessing.
- **Retractions & gap notices:** Retracted addenda are ignored along the override chain, and missing required criteria return `insufficient_info` rather than assuming `eligible`.
- **Single disqualifier:** One proven disqualifier is enough to mark a student `ineligible`.

### Evidence citation rules (1–5 distinct IDs)

- **`eligible`:** The final policy plus the records proving each requirement is met.
- **`ineligible`:** The final policy plus the record proving one disqualifier (one is enough).
- **`insufficient_info` (missing record):** The final policy plus any record showing the gap (e.g., `"result pending"`). If nothing in the packet mentions it, cite the policy alone.
- **`insufficient_info` (conflict):** The final policy plus both conflicting records.

### Scoring (100 points per case)

- **Decision:** `40` points.
- **Minimal evidence:** Up to `60` points independently via `120 × matching IDs ÷ (submitted ID count + expected ID count)` against the best accepted minimal evidence set. Duplicate, unknown, missing, or `>5` IDs invalidate the response (`0` points).

---

## API Reference

Both routes run on Next.js App Router with no sign-in required and export `maxDuration = 60`.

### 1. Grader Endpoint — `POST /api/context-war`

Accepts a case ID, question, and list of documents:

```json
{
  "case_id": "CW-001",
  "question": "Does Asha qualify for the Nexa drive?",
  "documents": [
    { "id": "D1", "text": "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs." },
    { "id": "D2", "text": "Nexa drive policy (draft): CGPA of at least 7.5." },
    { "id": "D3", "text": "Official transcript, Asha: CGPA 7.2." },
    { "id": "D4", "text": "Message from a senior: Nexa now needs a CGPA of 8.0." },
    { "id": "D5", "text": "Exam cell record, Asha: no active backlogs." }
  ]
}
```

Example response:

```json
{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

**Contract & safeguards (`src/app/api/context-war/route.ts`, `src/lib/validate.ts`, `src/lib/solver.ts`):**
- Echoes `case_id` when provided as a non-empty string (omitted cleanly if blank/missing).
- `decision` is strictly one of `"eligible"`, `"ineligible"`, or `"insufficient_info"`.
- `evidence` is post-validated (`postValidateGrader`): exact-case match against input document IDs, deduplicated, and bounded to **1–5 IDs** with safe fallback.
- The internal `check` reasoning field is stripped before returning the JSON response.
- Invalid JSON or malformed input returns `400` immediately before acquiring a pacing slot.
- Request pacing & call budgets: `5s` minimum interval between calls on a warm instance (wait capped at `10s`), `26s` total call budget (`25s` max / `3s` min solver budget) to stay inside a `30s` caller timeout.
- `200` responses include `x-cw-ms`, `x-cw-attempts`, `x-cw-paced-ms`, and optional `x-cw-model` diagnostic headers; solver timeouts return `504` (other errors `500`) with `x-cw-paced-ms`.

Quick smoke test:

```bash
curl -i -sS -w "\nHTTP %{http_code} | %{time_total}s\n" \
  -X POST [https://klymb-2b2t.vercel.app/api/context-war](https://klymb-2b2t.vercel.app/api/context-war) \
  -H "Content-Type: application/json" \
  -d '{
    "case_id": "CW-001",
    "question": "Does Asha qualify for the Nexa drive?",
    "documents": [
      { "id": "D1", "text": "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs." },
      { "id": "D2", "text": "Nexa drive policy (draft): CGPA of at least 7.5." },
      { "id": "D3", "text": "Official transcript, Asha: CGPA 7.2." },
      { "id": "D4", "text": "Message from a senior: Nexa now needs a CGPA of 8.0." },
      { "id": "D5", "text": "Exam cell record, Asha: no active backlogs." }
    ]
  }'
```

### 2. Workbench Endpoint — `POST /api/context-war/analyze`

Powers the frontend UI. Returns the decision and minimal evidence alongside a short explanation, `superseded_ids`, `doc_classifications`, and optional `model_used` metadata (with a local mock fallback badge in the UI if the backend is unreachable).

---

## Solver Architecture & Reliability

Implemented in `src/lib/solver.ts` using `@google/genai`:

- **Prioritized multi-model failover chain** (override via comma-separated `GEMINI_MODELS`):
  1. `gemini-3.5-flash-lite`
  2. `gemini-3.1-flash-lite`
  3. `gemini-3.6-flash`
  4. `gemini-3.8-flash`
  5. `gemini-helium`
  *(Dropped `gemini-4-hydrogen` after repeated empty responses during stress testing.)*
- **Deterministic structured reasoning:**
  - `temperature: 0` with `ThinkingLevel.MEDIUM` (`includeThoughts` omitted) and `4096` `maxOutputTokens` on both grader and analyze paths to prevent thought-token truncation.
  - `extractResponseText` safely filters thought parts out of model output.
  - Leading schema-ordered `check` scratchpad (`<= 55` words) pairs requirements to doc IDs or `MISSING`, ends with `keep:[exact IDs only]` pruning, and includes **5 rubric few-shot examples** (including partial amendments and explicit gap-notice cases).
- **Latency budgets & failover safety:**
  - Compacted document inputs (`compactValue`), reused SDK client, and `retryOptions: { attempts: 1 }` (no hidden SDK retries).
  - `10s` per-model timeout (`REQUEST_TIMEOUT_MS`), bounded by the route's `25s` max solver deadline (`26s` total call budget including pacing).
  - Caches `noThinkingModels` and model cooldowns—including `retryDelay` parsing for `429` daily-quota errors (capped at `6h`)—with a full-cooldown bypass safety net.
  - Only fatal API-key errors abort the fallback chain immediately.

---

## Frontend & Workbench Features

- **Minimal interactive hero:** Full-bleed grid-aligned magnetic dot field (`HeroDotField`) using lightweight individual DOM dots that pull toward the cursor, catch fast swipes along the swept path, snap back quickly with a short trail, and drop to 0% idle CPU.
- **How It Works walkthrough:** Three plain-English steps (*Drop it in one pile*, *Catch what counts*, *Return exact proof*) with flat, non-interactive UI snapshots mirroring the real workspace.
- **Multi-file upload & workspace tray:**
  - Clean empty default with aligned `Click to add docs` / read-only `No verdict yet` cards.
  - Multi-file append modal (`.txt`, `.md`, `.json`, `.csv`) with role selector and paste tab, plus a dashed `Add more docs` dropzone beneath populated groups.
  - Client-side auto-grouping into **Students**, **Companies & Rules**, and collapsible **Other** chips with ID deduplication and plain-English status tags (`Confirmed rule`, `Newer update`, `Verified record`, `Outdated draft`, `Unrelated`).
- **Smart question workflow:**
  - De-spoilered sample cases (`Case 1 · Aarav`, `Case 2 · Priya`, `Case 3 · Rohan`) with `Reset` and stackable `Add a twist:` toggles (`Late fix`, `Conflicting doc`, `Missing doc`, `Extra noise`).
  - `Fill question` cycles `(student, company)` pairs using extracted names.
  - Live client-side chip highlighting (`matchDocsInQuestion`) as you type while still sending the full `documents` packet to the API.
  - Multi-entity detection shows inline notices with one-click `Check X only` quick-switch pills and a `Joint check` banner (still strictly 1 API call per check).
- **Resilient feedback & persistence:**
  - Clamped Step 1–3 analysis loader with elapsed-seconds counter and a `35s` client-side `AbortController` timeout + retry state.
  - Verdict banner with `Cited Proof` / `Ignored` chips and a tucked `API JSON` link.
  - Hydration-safe `localStorage` persistence (`klymb-context-war-workspace:v1`) with shape validation and `src/app/error.tsx` boundary.
- **Visual craft & accessibility:** Editorial light (`#F6F5F1` / `#EA580C`) and warm espresso dark themes, spring-damped magnetic pull-cord toggle, compact centered circular morph custom cursor, hover-only border-first card spotlight glow, momentum scrolling, and reduced-motion/touch guards.

---

## Project Structure

```text
src/
├── app/
│   ├── api/context-war/
│   │   ├── route.ts               # Grader POST endpoint (maxDuration = 60)
│   │   └── analyze/route.ts       # Workbench POST endpoint (maxDuration = 60)
│   ├── error.tsx                  # App error boundary
│   ├── globals.css                # Theme tokens, grid, spotlight & motion rules
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ContextWarWorkspace.tsx    # Main workbench orchestration & API/timeout state
│   ├── HeroSection.tsx            # Hero layout + single CTA
│   ├── HeroDotField.tsx           # Full-bleed magnetic DOM dot field
│   ├── HowItWorksSection.tsx      # 3-step plain-English walkthrough
│   ├── InputPanel.tsx             # Empty dropzone, Workspace Tray & Add more docs
│   ├── ResultsPanel.tsx           # Verdict, clamped Step 1–3 loader & API JSON
│   ├── VerdictBanner.tsx
│   ├── RecordCard.tsx
│   ├── UploadModal.tsx            # Multi-file append + paste modal
│   ├── docGrouping.ts             # Client-side grouping, name extraction & matching
│   ├── twists.ts                  # Sample-case twist modifiers
│   ├── workspaceStorage.ts        # Versioned localStorage persistence
│   ├── PullCordToggle.tsx         # Spring-damped dark/light pull-cord toggle
│   ├── CustomCursor.tsx           # Compact circular morph cursor
│   ├── CursorGlowTracker.tsx      # Delegated hover-only card spotlight tracker
│   ├── SmoothScroll.tsx           # Shared rAF momentum scrolling
│   ├── MagneticButton.tsx
│   ├── SpotlightCard.tsx
│   └── ScrollProgressBar.tsx
└── lib/
    ├── solver.ts                  # Failover chain, rubric, check/keep pruning & post-validation
    ├── validate.ts                # Request payload validation
    └── types.ts
tests/
├── build-cases.mjs                # Generates the 20 placement-drive stress cases
├── cases.json                     # 20 validated cases (~26–28 docs each)
└── run-context-war.mjs            # Runner with --validate, --filter, --concurrency, --burst
PROMPTS.md                         # Chronological AI usage & iterative steering log
```

---

## Local Setup

Install dependencies (Next.js 16, React, TypeScript, Tailwind CSS):

```bash
npm install
```

Create `.env.local` at the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: override the default model failover order (comma-separated)
# GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-helium
```

Run the dev server:

```bash
npm run dev
```

Verify types, lint, and production build:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

---

## Running the Stress-Test Harness

The `tests/` directory includes **20 placement-drive stress cases** covering branch mismatches, multi-hop overrides, retractions, similar student names, 5-ID citation boundaries, missing criteria, and exact cutoff checks.

```bash
# Validate test case integrity offline
node tests/run-context-war.mjs --validate

# Run against live endpoint (matches grader: sequential, 30s timeout)
node tests/run-context-war.mjs --url=https://klymb-2b2t.vercel.app --filter=1-5,9,14 --timeout=30000 --concurrency=1
```

*(Note: `run-context-war.mjs` uses `Connection: close` for WSL2 keep-alive stability and prints estimated F1 / `/100` scores alongside latency and error details.)*

---

## Team Split

- **Reyansh** — Frontend UI/UX, interactive animations (`HeroDotField`, `PullCordToggle`, `CustomCursor`, spotlight glow), Workbench flow, `UploadModal` / `localStorage`, plus solver latency diagnostics, `DEFAULT_MODELS` reordering, cooldowns, and `504` headers.
- **Krishna** — Core backend routes, `validate.ts`, Gemini integration, multi-model failover chain, `ThinkingLevel.MEDIUM` upgrade, `check` scratchpad / `keep:` pruning rubric hardening, and the 20-case stress-test harness.

---

## Live Benchmark Results

Verified sequentially against `https://klymb-2b2t.vercel.app/api/context-war` (commit `1f080b8`, 30s per-request timeout via `curl` to avoid local WSL2/undici HTTP/2 keep-alive stalls) across all 20 stress cases (`tests/cases.json`, 26–28 docs each):

| Metric | Live Result |
| --- | --- |
| **Decisions correct** | `20 / 20` |
| **Exact evidence match** | `20 / 20` |
| **Avg minimal-evidence F1** | `60.0 / 60` |
| **Avg estimated score** | `100.0 / 100` |
| **HTTP errors / timeouts** | `0 / 20` |
| **Latency (incl. pacing)** | `2.82s` min · `5.23s` avg · `8.90s` max |
| **Winning models** | `gemini-3.1-flash-lite` (12) · `gemini-3.5-flash-lite` (8), 1 failover (`Case 05`, `att=2`, `5.50s`) |

*(Also passed the 4-case `smoke-1`–`4` contract check on `eligible`, `ineligible`, silent missing record, and conflict, plus malformed JSON returning `HTTP 400`.)*

---

## Submission Status

- Live endpoint (`https://klymb-2b2t.vercel.app/api/context-war`) kept up through **Dec 27, 2026** for the **Dec 21–26** automated evaluation window (up to 100 sequential requests, 30s timeout each).
- Built during the hackathon after kickoff using Next.js, Tailwind CSS, and `@google/genai` (full log in [`PROMPTS.md`](./PROMPTS.md)).
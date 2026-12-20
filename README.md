# Context War

Campus placement eligibility checker built by **Team 2B2T** (Reyansh & Krishna) for the **Klymb AI Hackathon**.

Given a question and a packet of campus records (policies, transcripts, late corrections, outdated drafts, and noise), Context War decides whether a student qualifies for a drive and cites the smallest set of **1–5 documents** that prove the answer.

**Live:** https://klymb-2b2t.vercel.app  
**AI Prompt & Iteration Log:** [`PROMPTS.md`](./PROMPTS.md) (84 documented iterations)

---

## How It Decides

Context War wraps Gemini structured reasoning (`temperature: 0`) inside deterministic rubric and validation guardrails:

- **Authority & precedence:** Final policies replace drafts. Official corrections replace earlier records.
- **Partial amendments vs. full replacements (official FAQ #3):** When a newer policy explicitly supersedes/replaces an older policy (even if titled `"OFFICIAL AMENDMENT"`), cite **only** the replacement and drop the superseded doc. When a **partial amendment/addendum** keeps unamended base clauses in force and an amended clause affects the decision, cite **both** base + amendment (for `eligible`, `ineligible`, and `insufficient_info`).
- **Disqualifier-first precedence:** Check every requirement for a proven disqualifier (uncontradicted by an equal-authority official record on that same fact) first—a proven disqualifier yields `ineligible`, overriding conflicts or missing records on other requirements.
- **Conflicts & missing facts:** When no disqualifier is proven, two conflicting records of equal authority on a verdict-flipping criterion return `insufficient_info` rather than guessing, and missing required criteria return `insufficient_info` rather than assuming `eligible`.
- **Retractions & gap notices:** Retracted intermediate addenda are omitted along override chains when the retraction identifies what it replaced.

### Evidence citation rules (1–5 distinct IDs)

- **`eligible`:** Active final policy ID(s) (base + partial amendment when an amended clause matters) plus the records proving each requirement is met.
- **`ineligible`:** Active final policy ID(s) (replacement only if superseding; base + amendment if partial and affecting the verdict) plus the record proving one disqualifier (one is enough).
- **`insufficient_info` (missing record):** Active final policy ID(s) plus a record showing the gap only when it explicitly flags the missing fact (e.g., `"result pending"`). If nothing in the packet mentions it, cite the active policy ID(s) alone.
- **`insufficient_info` (conflict):** Active final policy ID(s) plus both conflicting records (one cause only—never combine a gap notice and a conflict pair).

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
- `evidence` is post-validated (`postValidateGrader`): loose JSON recovery (`parseJsonLoose`), exact-case match with safe bracket/punctuation and unique case-insensitive recovery (`filterAndDedupeIds`), deduplicated, and bounded to **1–5 IDs** with `doc.text`-aware policy fallback (`findFallbackEvidenceId`).
- The internal `check` reasoning field is stripped before returning the JSON response.
- Invalid JSON or malformed input returns `400` immediately before acquiring a pacing slot.
- Request pacing & call budgets: `5s` minimum interval between calls on a warm instance (wait capped at `10s`), `26s` total call budget (`25s` max / `3s` min solver budget) to stay inside a `30s` caller timeout.
- `200` responses include `x-cw-ms`, `x-cw-attempts`, `x-cw-paced-ms`, optional `x-cw-model`, and `x-cw-mode` diagnostic headers; solver timeouts return `504` (other errors `500`) with `x-cw-paced-ms`.

Quick smoke test:

```bash
curl -i -sS -w "\nHTTP %{http_code} | %{time_total}s\n" \
  -X POST https://klymb-2b2t.vercel.app/api/context-war \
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

Implemented in `src/lib/solver.ts` using `@google/genai`. **`POST /api/context-war`** runs a **2-Phase Parallel Dual-Model Consensus + Senior Auditor Tie-Breaker** engine (all code under `src/` is now frozen):

- **Phase 1 — Parallel Dual-Model Consensus (`ThinkingLevel.MEDIUM`):**
  - Launches `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite` in parallel (`temperature: 0`, `4096` `maxOutputTokens`, up to `11s` per call when `>= 8s` budget remains).
  - Applies a **hedged straggler cutoff** of up to `4.5s` after the first survivor (floored at `1.5s`, reserving `6.5s` for Phase 2); intentionally aborted stragglers are not cooled down.
  - Per-model cooldowns track transient errors (`60s`), missing models (`1h`), and `429` daily-quota `retryDelay` (capped at `6h`), with a full-cooldown bypass safety net.
  - **Exact agreement** returns immediately (`x-cw-mode: consensus_agree`, `x-cw-model: consensus(a+b)`).
  - **Single-model survival** returns immediately without stalling (`x-cw-mode: consensus_survivor`).
  - If fewer than 2 consensus models are ready or both fail, falls back cleanly to the prioritized serial chain (`x-cw-mode: serial_fallback`).
- **Phase 2 — Senior Auditor Tie-Breaker (disagreement only):**
  - Triggered only when Phase 1 survivors disagree (with `>= 4.5s` budget remaining).
  - Calls `AUDITOR_MODELS` in order: `gemini-3.8-flash` (`ThinkingLevel.LOW`, `8s`) → `gemini-3.5-flash-lite` (`MEDIUM`, `9s`) → `gemini-3.1-flash-lite` (`MEDIUM`, `9s`).
  - Evaluates raw documents independently with `check <= 80` words and an explicit **anti-merge rule** so valid competing minimal proofs are chosen rather than merged into over-cited unions (`x-cw-mode: auditor_tiebreak`; falls back to Candidate A via `consensus_budget_primary` / `auditor_fallback_primary` if time runs out or auditors fail).
- **Structured reasoning & post-validation hardening:**
  - Leading schema-ordered `check` scratchpad (`<= 65` words on Phase 1) pairs requirements to doc IDs or `MISSING`, checks disqualifiers first, ends with `keep:[exact IDs only]`, and uses **6 rubric few-shot examples** (plus `extractResponseText` filtering out thought parts).
  - **`parseJsonLoose()`:** `JSON.parse` → fenced-block strip → outermost `{...}` extraction.
  - **`filterAndDedupeIds()`:** exact match → wrapper/trailing punctuation strip → unique case-insensitive lookup only (preserving exact casing and preventing lookalike collisions).
  - **`findFallbackEvidenceId()`:** `doc.text`-aware policy fallback scanning `title`, `category`, `status`, and `text` before falling back to `documents[0].id`.
  - **Kill-switch & serial fallback chain:** Set `CONTEXT_WAR_CONSENSUS=false` to force serial mode (`x-cw-mode: serial`) across `DEFAULT_MODELS` (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-helium`, overridable via `GEMINI_MODELS`). Only fatal API-key errors abort fallback.
  - Compacted document inputs (`compactValue`), reused SDK client, and `retryOptions: { attempts: 1 }` keep requests inside the route's `25s` max solver deadline (`26s` total call budget including pacing). *(Dropped `gemini-4-hydrogen` after repeated empty responses; `/api/context-war/analyze` retains the serial analysis path with explanation and per-doc classifications.)*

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
├── build-cases.mjs                # Generates cases 01–40 into cases.json
├── cases-21-40.mjs                # 30-doc holdout suite (cases 21–40)
├── cases.json                     # 40 validated cases (26–30 docs each)
├── cases-unseen.json              # 10 unseen brutal holdout cases (41–50, incl. 60-doc scale)
├── blind-cases.json               # 10 blind sanity-check cases
└── run-context-war.mjs            # Runner with --validate, --cases=, --filter=, --concurrency=, --burst=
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

# Optional: override the default serial failover order (comma-separated)
# GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-helium

# Optional: disable 2-phase parallel consensus and run serial failover only
# CONTEXT_WAR_CONSENSUS=false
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

The `tests/` directory includes **50 validated stress cases** across `cases.json` (`01–40`) and `cases-unseen.json` (`41–50`, including a 60-doc scale packet and metadata-only precedence check), covering branch mismatches, multi-hop overrides, retractions, partial amendments, strict inequalities, unit conversions, rescind/appeal chains, track scoping, similar student names, 5-ID citation boundaries, and missing criteria.

```bash
# Validate test case integrity offline
node tests/run-context-war.mjs --validate
node tests/run-context-war.mjs --cases=tests/cases-unseen.json --validate

# Run against live endpoint (matches grader: sequential, 30s timeout)
node tests/run-context-war.mjs --url=https://klymb-2b2t.vercel.app --filter=1-5,9,14 --timeout=30000 --concurrency=1

# Run the unseen 41–50 brutal holdout
node tests/run-context-war.mjs --url=https://klymb-2b2t.vercel.app --cases=tests/cases-unseen.json --timeout=30000 --concurrency=1
```

*(Note: `run-context-war.mjs` uses `Connection: close` for WSL2 keep-alive stability and prints estimated F1 / `/100` scores alongside latency and error details.)*

---

## Team Split

- **Reyansh** — Frontend UI/UX, interactive animations (`HeroDotField`, `PullCordToggle`, `CustomCursor`, spotlight glow), Workbench flow, `UploadModal` / `localStorage`, plus solver latency diagnostics, `DEFAULT_MODELS` reordering, cooldowns, and `504` headers.
- **Krishna** — Core backend routes, `validate.ts`, Gemini integration, multi-model failover chain, `ThinkingLevel.MEDIUM` upgrade, `check` scratchpad / `keep:` pruning rubric hardening, and the 20-case stress-test harness.

---

## Live Benchmark Results

Verified sequentially against `https://klymb-2b2t.vercel.app/api/context-war` (commit `028846c`, code under `src/` frozen):

| Suite | Decisions | Exact Evidence | Avg Score | Notes |
| --- | :---: | :---: | :---: | --- |
| **Official FAQ checks (5)** | `5/5` | `5/5` | `100.00/100` | FAQ #1–#5 alignment |
| **Core suite `01–20`** | `20/20` | `20/20` | `100.00/100` | `tests/cases.json` |
| **30-doc holdout `21–40`** | `20/20` | `19/20` | `99.40/100` | `tests/cases.json` (partial amendments, conflicts, retractions) |
| **Unseen brutal holdout `41–50`** | `10/10` | `10/10` | `100.00/100` | `tests/cases-unseen.json` (incl. 60-doc packet & metadata-only fields; proved live failover during a transient primary cooldown) |
| **Combined (55 cases)** | **`55/55`** | **`54/55`** | **`99.78/100`** | **`0` errors/timeouts · `4/4` API contract fuzz checks passed** |

---

## Submission Status

- Live endpoint (`https://klymb-2b2t.vercel.app/api/context-war`) kept up through **Dec 27, 2026** for the **Dec 21–26** automated evaluation window (up to 100 sequential requests, 30s timeout each).
- Built during the hackathon after kickoff using Next.js, Tailwind CSS, and `@google/genai` (full log in [`PROMPTS.md`](./PROMPTS.md)).
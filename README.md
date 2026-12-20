# Context War

**Adversarial placement-eligibility adjudicator** built by **Team 2B2T** (Reyansh & Krishna) for the **Klymb AI Hackathon**.

Given an eligibility question and a noisy packet of campus records—final policies, outdated drafts, partial amendments, retractions, rumors, and conflicting transcripts—**Context War** determines whether a student qualifies and cites the **minimal set of 1–5 document IDs** that prove the verdict.

- **Live Workbench:** https://klymb-2b2t.vercel.app
- **Grader Endpoint:** `POST https://klymb-2b2t.vercel.app/api/context-war`
- **AI Iteration & Steering Log:** [`PROMPTS.md`](./PROMPTS.md)

| Metric | Live Production Result (`main` · `5d63011`) |
| --- | --- |
| **Combined Accuracy (55 cases)** | **`55 / 55` decisions · `55 / 55` exact minimal evidence (`100.00 / 100`)** |
| **Unseen Brutal Holdout (`41–50`)** | **`10 / 10` (`100.00 / 100`)**, including 60-doc scale & metadata-only fields |
| **Official FAQ Alignment (`#1–#5`)** | **`5 / 5` (`100.00 / 100`)** |
| **Reliability & Latency** | **`0` errors / timeouts · `5.75s` avg · `15.40s` max** (well inside 30s grader timeout) |

---

## Why This Problem Is Tricky

Standard RAG fails on Context War for three reasons:
1. **Non-monotonic truth:** A document buried at index 47 can retroactively amend, correct, or retract a policy from index 2—while drafts, rumors, and unsigned memos must be ignored completely.
2. **Strict precedence hierarchies:** A proven disqualifier beats missing or conflicting data on a different metric; a partial amendment keeps unamended base clauses alive, whereas a full replacement wipes the prior policy.
3. **F1-penalized over-citation:** Evidence is scored by `120 × matches / (submitted + expected)`. Citing even one extra passing transcript on an `ineligible` verdict drops a perfect case to `88/100`.

---

## System Architecture

`POST /api/context-war` runs a **2-Phase Parallel Dual-Model Consensus + Senior Auditor Tie-Breaker** engine (`src/lib/solver.ts`, `@google/genai`, `temperature: 0`) wrapped in deterministic validation and latency-survival guardrails:

```text
POST /api/context-war
  │
  ├─► 1. Input Validation & Warm-Instance Pacing (validate.ts, route.ts)
  │      • Rejects malformed JSON / schema with 400 immediately
  │      • 5s min interval (10s cap), 26s total budget (25s max solver deadline)
  │
  ├─► 2. Phase 1: Parallel Dual-Model Consensus (ThinkingLevel.MEDIUM, temp=0)
  │      ├── gemini-3.5-flash-lite ─┐
  │      └── gemini-3.1-flash-lite ─┴─► Hedged straggler cutoff (1.5s–4.5s)
  │            │
  │            ├── Exact match ──────────────► Return immediately (consensus_agree)
  │            ├── Single survivor ──────────► Return immediately (consensus_survivor)
  │            └── Disagreement (≥4.5s left) ─► 3. Phase 2: Senior Auditor Tie-Breaker
  │                                                • gemini-3.8-flash (LOW) → 3.5 / 3.1-flash-lite (MEDIUM)
  │                                                • Re-evaluates raw docs with strict anti-merge rule
  │
  ├─► 4. Spike Resilience & Failover Queue (serial_fallback)
  │      • Hard vs. soft cooldowns: 404/RPD = hard bench; transient 5xx/timeout = 20s soft cooldown
  │      • Zero-waste queue: ready fast models → soft-cooled fast models (never aborts with unused budget)
  │      • Emergency survival pass: flash-lite @ ThinkingLevel.LOW (~1–2s) before slower backup models
  │      • Recognizes Google 504 "Deadline expired" as retryable timeout
  │
  └─► 5. Deterministic Post-Validation (postValidateGrader)
         • Strips internal check/keep scratchpad before returning JSON
         • parseJsonLoose() → exact/safe-punctuation ID matching → dedupe → 1–5 ID bound → text-aware policy fallback
```

---

## Decision & Minimal-Evidence Rubric

Every model call uses a schema-ordered `check` scratchpad (`<= 65` words in Phase 1, `<= 80` in Phase 2) that pairs each policy requirement to exact doc IDs or `MISSING`, checks disqualifiers first, and ends with `keep:[exact IDs]` so unrelated passing records are pruned before emitting `evidence`.

| Case Type | Verdict | Minimal Evidence Rule (1–5 distinct exact-case IDs) |
| --- | --- | --- |
| **All requirements proven** | `eligible` | Active final policy ID(s) + student records proving every required criterion. |
| **Any proven disqualifier** *(beats conflicts or gaps on other criteria)* | `ineligible` | Active final policy ID(s) + **1** proven disqualifier record (omit passing records for other criteria). |
| **Partial amendment vs. replacement** *(Official FAQ #3)* | Any | **Full replacement** → cite replacement only. **Partial addendum** keeping base clauses in force → cite **both** base + amendment when the amended clause affects the verdict. |
| **Missing required fact** | `insufficient_info` | Active final policy ID(s) + gap notice **only** if a doc explicitly flags it as pending/omitted/unavailable. If unmentioned anywhere, cite active policy ID(s) alone. |
| **Conflicting student records** *(equal authority)* | `insufficient_info` | Active final policy ID(s) + both conflicting records (one cause only—never combine a gap notice and a conflict pair). |
| **Conflicting final policies** *(same date & status, no override)* | `insufficient_info` | Both conflicting official policies + the student record holding the contested value when it falls between cutoffs (never guess by issuer name or doc order). |
| **Draft-only policy** *(Official FAQ #4)* | `insufficient_info` | The draft policy ID alone (drop student records). |

---

## Live Production Benchmarks

Verified sequentially against `https://klymb-2b2t.vercel.app/api/context-war` (commit `5d63011`, `30s` client timeout, matching automated evaluation conditions):

| Suite | Decisions | Exact Evidence | Avg Score | What It Tests |
| --- | :---: | :---: | :---: | --- |
| **Official FAQ checks (5)** | `5 / 5` | `5 / 5` | **`100.00 / 100`** | Anti-merge, one-cause, partial amendment, draft-only |
| **Core suite `01–20`** | `20 / 20` | `20 / 20` | **`100.00 / 100`** | Corrections, rumors, retractions, 5-ID boundary, exact cutoffs |
| **30-doc holdout `21–40`** | `20 / 20` | `20 / 20` | **`100.00 / 100`** | Disqualifier > conflict, equal-authority policy & backlog conflicts, prompt injection |
| **Unseen brutal holdout `41–50`** | `10 / 10` | `10 / 10` | **`100.00 / 100`** | Revoked offers, strict `>` cutoffs, % conversion, track scoping, metadata-only fields, **60-doc scale** |
| **Combined Production Total (55)** | **`55 / 55`** | **`55 / 55`** | **`100.00 / 100`** | **`0` errors · `5.75s` avg · `15.40s` max** |

**Live Failover Telemetry (across the 55-case prod sweep):**
- `consensus_agree`: **23** · `consensus_survivor`: **9** · `serial_fallback`: **23** · Errors/504s: **0**
- Every request resolved on fast `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` tiers without timing out—even during peak pre-deadline API congestion.

---

## API Reference

Both routes run on Next.js App Router with no authentication required (`export const maxDuration = 60`).

### 1. Grader Endpoint — `POST /api/context-war`

**Request:**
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

**Response (`200 OK`):**
```json
{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

**Contract guarantees (`route.ts`, `validate.ts`, `solver.ts`):**
- Echoes `case_id` when provided as a non-empty string (cleanly omitted if blank/missing).
- `decision` is strictly `"eligible" | "ineligible" | "insufficient_info"`.
- `evidence` is deduplicated, exact-case matched against input `documents`, and bounded to **1–5 IDs**.
- Diagnostic headers on `200`: `x-cw-ms`, `x-cw-attempts`, `x-cw-paced-ms`, `x-cw-model`, `x-cw-mode`. Solver timeouts return `504` (invalid payloads `400`).

**Quick live smoke test:**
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

Powers the frontend UI—returns `decision`, `evidence`, a plain-English `explanation`, `superseded_ids`, `doc_classifications`, and `model_used` metadata.

---

## Interactive Workbench

Built to feel fast, minimal, and transparent without clutter:
- **Multi-file workspace tray:** Upload `.txt`, `.md`, `.json`, or `.csv` files (or paste raw text) into auto-grouped **Students**, **Companies & Rules**, and **Other** trays with ID deduplication and plain-English status tags (`Confirmed rule`, `Newer update`, `Verified record`, `Outdated draft`, `Unrelated`).
- **Interactive sample cases & adversarial twists:** Try `Case 1 · Aarav`, `Case 2 · Priya`, or `Case 3 · Rohan`, then stack live twists (`Late fix`, `Conflicting doc`, `Missing doc`, `Extra noise`) to watch the verdict and minimal proof update in real time.
- **Smart question UX:** Live client-side chip highlighting as you type, multi-entity quick-switch pills (`Check X only` / `Joint check`), clamped Step 1–3 progress loader with `35s` `AbortController` timeout + retry, and tucked `API JSON` inspector.
- **Craft & persistence:** Warm editorial cream (`#F6F5F1`) and espresso dark themes with muted terracotta accents, spring-damped pull-cord theme toggle, 0%-idle-CPU magnetic dot field (`HeroDotField`), hover-only card spotlight glow, versioned `localStorage` persistence, and `error.tsx` recovery boundary.

---

## Project Structure

```text
src/
├── app/
│   ├── api/context-war/
│   │   ├── route.ts               # Grader POST endpoint (maxDuration = 60)
│   │   └── analyze/route.ts       # Workbench POST endpoint (maxDuration = 60)
│   ├── error.tsx                  # App error boundary
│   ├── globals.css                # Theme tokens, spotlight & motion rules
│   ├── icon.png                   # App icon
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ContextWarWorkspace.tsx    # Workbench state, API calls & 35s AbortController
│   ├── HeroSection.tsx            # Minimal hero + single CTA
│   ├── HeroDotField.tsx           # Full-bleed magnetic DOM dot field (0% idle CPU)
│   ├── HowItWorksSection.tsx      # 3-step visual walkthrough
│   ├── InputPanel.tsx             # Empty dropzone, Workspace Tray & Add more docs
│   ├── ResultsPanel.tsx           # Verdict, clamped Step 1–3 loader & API JSON
│   ├── VerdictBanner.tsx
│   ├── RecordCard.tsx
│   ├── UploadModal.tsx            # Multi-file append + paste modal
│   ├── docGrouping.ts             # Client-side grouping, name extraction & matching
│   ├── twists.ts                  # Stackable adversarial twist modifiers
│   ├── workspaceStorage.ts        # Versioned localStorage persistence
│   ├── PullCordToggle.tsx         # Spring-damped dark/light pull-cord toggle
│   ├── CustomCursor.tsx           # Compact circular morph cursor
│   ├── CursorGlowTracker.tsx      # Hover-only delegated spotlight tracker
│   └── SmoothScroll.tsx           # Shared rAF momentum scrolling
└── lib/
    ├── solver.ts                  # 2-phase consensus, auditor, survival pass & rubric
    ├── validate.ts                # Request payload validation
    └── types.ts
tests/
├── build-cases.mjs                # Generates cases 01–40 into cases.json
├── cases-21-40.mjs                # 30-doc holdout suite (cases 21–40)
├── cases.json                     # 40 validated cases (26–30 docs each)
├── cases-unseen.json              # 10 unseen brutal holdout cases (41–50, incl. 60-doc scale)
├── blind-cases.json               # 10 blind sanity-check cases
└── run-context-war.mjs            # Harness with --validate, --cases=, --filter=, --concurrency=
PROMPTS.md                         # Chronological AI usage & iterative steering log
```

---

## Local Setup & Verification

```bash
npm install
```

Create `.env.local`:
```env
GEMINI_API_KEY=your_gemini_api_key_here

# Optional overrides:
# GEMINI_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-helium
# CONTEXT_WAR_CONSENSUS=false   # Kill-switch to force serial failover mode
```

Run locally & verify production build:
```bash
npm run dev
npx tsc --noEmit && npm run lint && npm run build
```

Run the stress-test harness:
```bash
# Offline test integrity check
node tests/run-context-war.mjs --validate
node tests/run-context-war.mjs --cases=tests/cases-unseen.json --validate

# Live sequential verification (30s timeout, matches grader)
node tests/run-context-war.mjs --url=[https://klymb-2b2t.vercel.app](https://klymb-2b2t.vercel.app) --filter=1-5,9,14 --timeout=30000 --concurrency=1
node tests/run-context-war.mjs --url=[https://klymb-2b2t.vercel.app](https://klymb-2b2t.vercel.app) --cases=tests/cases-unseen.json --timeout=30000 --concurrency=1
```

---

## Team Split

- **Reyansh** — Frontend architecture & UI/UX craft (`HeroDotField`, `PullCordToggle`, `CustomCursor`, Workbench flow, `UploadModal`, `localStorage`), unseen brutal holdout suite (`41–50`), latency diagnostics, and the soft-cooldown retry queue + `LOW`-thinking survival failover architecture.
- **Krishna** — Core backend routes, `validate.ts`, Gemini integration, multi-model consensus & failover chain, `ThinkingLevel.MEDIUM` upgrade, `check`/`keep:` pruning rubric, equal-authority policy conflict rule, app branding, and the 40-case stress-test harness.

---

## Submission Readiness

- Live endpoint (`https://klymb-2b2t.vercel.app/api/context-war`) remains online through **Dec 27, 2026** for the **Dec 21–26** automated evaluation window (up to 100 sequential requests, 30s timeout each).
- Built from scratch during the hackathon using Next.js 16, React, TypeScript, Tailwind CSS, and `@google/genai` (full steering log in [`PROMPTS.md`](./PROMPTS.md)).
# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-20T10:52:13.151Z
- **Concurrency:** 1
- **Total Wall Time:** 72277 ms
- **Exact Pass (decision + exact IDs):** 3/5
- **Decision Match:** 3/5
- **Strict IDs Valid (1–5 distinct valid):** 3/5
- **Avg Latency:** 14455 ms
- **Avg Evidence F1 (out of 60):** 36.0/60
- **Avg Estimated Score (40 decision + 60 F1):** 60.0/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=2, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `01-eligible-buried-in-noise` | 200 | 3416 | `eligible` | `eligible` | YES | `["P-CORE-14","REC-KAVYA-T","REC-KAVYA-O"]` | - | - | 60.0 | 100.0 | **PASS** |
| `02-ineligible-active-backlog` | 200 | 5964 | `ineligible` | `ineligible` | YES | `["CS-POL-01","EXM-BKL-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `03-ineligible-offer-cap` | 200 | 2868 | `ineligible` | `ineligible` | YES | `["POL-NV-02","OFF-LED-11"]` | - | - | 60.0 | 100.0 | **PASS** |
| `04-ineligible-grad-year-mismatch` | TMOUT | 30014 | `ineligible` | `N/A` | NO | `[]` | - | `HR-ARC-07, REG-COH-22` | 0.0 | 0.0 | **FAIL** |
| `05-correction-overrides-old-transcript` | TMOUT | 30013 | `eligible` | `N/A` | NO | `[]` | - | `POL-QLX-01, COE-COR-24, PLC-OFR-18` | 0.0 | 0.0 | **FAIL** |

## Failing / Partial Cases

### `04-ineligible-grad-year-mismatch` (buried_disqualifier)
- **Trap:** CGPA 9.10, CSE, 0 backlogs, 0 offers, mentor thinks May 2027, but official Registrar cohort is 2028 due to medical leave.
- **HTTP:** TIMEOUT | **Latency:** 30014 ms
- **Decision:** expected `ineligible`, got `N/A`
- **Evidence:** expected `["HR-ARC-07","REG-COH-22"]`, got `[]`
- **Score:** F1=0.0/60 | Est=0.0/100
- **IDs Valid (1–5 distinct valid):** NO ({"countOk":false,"noDupes":true,"allStrings":true,"allExist":true})
- **Missing IDs:** `HR-ARC-07, REG-COH-22`
- **Error:** `AbortError: This operation was aborted | (client aborted after 30000ms)`

### `05-correction-overrides-old-transcript` (official_correction)
- **Trap:** Older transcript shows CGPA 7.32 (< 7.50). Newer official CoE revaluation correction email updates it to 7.64.
- **HTTP:** TIMEOUT | **Latency:** 30013 ms
- **Decision:** expected `eligible`, got `N/A`
- **Evidence:** expected `["POL-QLX-01","COE-COR-24","PLC-OFR-18"]`, got `[]`
- **Score:** F1=0.0/60 | Est=0.0/100
- **IDs Valid (1–5 distinct valid):** NO ({"countOk":false,"noDupes":true,"allStrings":true,"allExist":true})
- **Missing IDs:** `POL-QLX-01, COE-COR-24, PLC-OFR-18`
- **Error:** `AbortError: This operation was aborted | (client aborted after 30000ms)`


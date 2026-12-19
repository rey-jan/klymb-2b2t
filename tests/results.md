# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T20:52:35.138Z
- **Concurrency:** 1
- **Total Wall Time:** 3495 ms
- **Exact Pass (decision + exact IDs):** 1/1
- **Decision Match:** 1/1
- **Strict IDs Valid (1–5 distinct valid):** 1/1
- **Avg Latency:** 3495 ms
- **Avg Evidence F1 (out of 60):** 60.0/60
- **Avg Estimated Score (40 decision + 60 F1):** 100.0/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=0, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `17-missing-company-criteria` | 200 | 3495 | `insufficient_info` | `insufficient_info` | YES | `["JD-KQS-01"]` | - | - | 60.0 | 100.0 | **PASS** |

## Failing / Partial Cases

None — all cases passed with exact decision and evidence match.

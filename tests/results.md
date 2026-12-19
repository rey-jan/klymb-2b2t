# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T21:21:18.728Z
- **Concurrency:** 1
- **Total Wall Time:** 3931 ms
- **Exact Pass (decision + exact IDs):** 1/1
- **Decision Match:** 1/1
- **Strict IDs Valid (1–5 distinct valid):** 1/1
- **Avg Latency:** 3930 ms
- **Avg Evidence F1 (out of 60):** 60.0/60
- **Avg Estimated Score (40 decision + 60 F1):** 100.0/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=0, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `12-edge-formatting-weird-dates-long-email` | 200 | 3930 | `ineligible` | `ineligible` | YES | `["pOl_QuAnT_27","eMl_ReG_908"]` | - | - | 60.0 | 100.0 | **PASS** |

## Failing / Partial Cases

None — all cases passed with exact decision and evidence match.

# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T11:53:04.877Z
- **Exact Pass (decision + exact IDs):** 0/1
- **Decision Match:** 1/1
- **Strict IDs Valid (1–5 distinct valid):** 1/1
- **Avg Latency:** 8937 ms
- **Avg Evidence F1 (out of 120):** 51.4

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | Status |
|---|---:|---:|---|---|---|---|---|---|---|
| `09-equal-authority-conflict-cgpa` | 200 | 8937 | `insufficient_info` | `insufficient_info` | YES | `["POL-STR-01","REG-KAB-08","COE-KAB-19","OFF-KAB-13"]` | `OFF-KAB-13` | - | **PARTIAL** |

## Failing / Partial Cases

### `09-equal-authority-conflict-cgpa` (authority_conflict)
- **Trap:** Same-date, equal-authority Registrar vs CoE verified CGPA notices directly contradict (7.68 vs 7.39) across 7.50 cutoff.
- **HTTP:** 200 | **Latency:** 8937 ms
- **Decision:** expected `insufficient_info`, got `insufficient_info`
- **Evidence:** expected `["POL-STR-01","REG-KAB-08","COE-KAB-19"]`, got `["POL-STR-01","REG-KAB-08","COE-KAB-19","OFF-KAB-13"]`
- **IDs Valid (1–5 distinct valid):** YES
- **Extra IDs:** `OFF-KAB-13`
- **Raw body:** `{"decision":"insufficient_info","evidence":["POL-STR-01","REG-KAB-08","COE-KAB-19","OFF-KAB-13"]}`


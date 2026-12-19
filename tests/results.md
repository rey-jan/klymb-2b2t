# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T14:17:19.835Z
- **Concurrency:** 4
- **Total Wall Time:** 1995 ms
- **Exact Pass (decision + exact IDs):** 4/4
- **Decision Match:** 4/4
- **Strict IDs Valid (1–5 distinct valid):** 4/4
- **Avg Latency:** 1787 ms
- **Avg Evidence F1 (out of 60):** 60.0/60
- **Avg Estimated Score (40 decision + 60 F1):** 100.0/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=0, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `01-eligible-buried-in-noise` | 200 | 1994 | `eligible` | `eligible` | YES | `["P-CORE-14","REC-KAVYA-T","REC-KAVYA-O"]` | - | - | 60.0 | 100.0 | **PASS** |
| `09-equal-authority-conflict-cgpa` | 200 | 1863 | `insufficient_info` | `insufficient_info` | YES | `["POL-STR-01","REG-KAB-08","COE-KAB-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `14-multihop-override-retraction` | 200 | 1460 | `eligible` | `eligible` | YES | `["AET-POL-V1","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]` | - | - | 60.0 | 100.0 | **PASS** |
| `16-hard-5-id-boundary` | 200 | 1829 | `eligible` | `eligible` | YES | `["POL-VLT-01","AMD-VLT-02","COE-REV-03","WAV-TPO-04","OFF-NIK-05"]` | - | - | 60.0 | 100.0 | **PASS** |

## Failing / Partial Cases

None — all cases passed with exact decision and evidence match.

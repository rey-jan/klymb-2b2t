# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T21:33:21.073Z
- **Concurrency:** 1
- **Total Wall Time:** 49675 ms
- **Exact Pass (decision + exact IDs):** 10/10
- **Decision Match:** 10/10
- **Strict IDs Valid (1–5 distinct valid):** 10/10
- **Avg Latency:** 4968 ms
- **Avg Evidence F1 (out of 60):** 60.0/60
- **Avg Estimated Score (40 decision + 60 F1):** 100.0/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=0, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `01-kt-slang-cleared-vs-pending` | 200 | 3757 | `eligible` | `eligible` | YES | `["BG-POL-07","REG-SAM-04","COE-SUP-19","TPO-OFR-21"]` | - | - | 60.0 | 100.0 | **PASS** |
| `02-identical-full-name-roll-id` | 200 | 4776 | `eligible` | `eligible` | YES | `["IBN-POL-12","TRN-0642","OFR-0642"]` | - | - | 60.0 | 100.0 | **PASS** |
| `03-ambiguous-wordy-dates-precedence` | 200 | 6178 | `ineligible` | `ineligible` | YES | `["TBC-POL-09","COE-PRA-03"]` | - | - | 60.0 | 100.0 | **PASS** |
| `04-bare-bones-id-text-only` | 200 | 3975 | `eligible` | `eligible` | YES | `["DOC-11","DOC-17","DOC-22"]` | - | - | 60.0 | 100.0 | **PASS** |
| `05-retraction-of-student-correction` | 200 | 3762 | `eligible` | `eligible` | YES | `["SFT-POL-04","REG-VAR-01","COE-RET-03","TPO-VAR-04"]` | - | - | 60.0 | 100.0 | **PASS** |
| `06-six-requirements-five-id-cap` | 200 | 6415 | `eligible` | `eligible` | YES | `["KRM-POL-06","TRN-TAN-01","COE-TAN-02","TPO-TAN-03","ASM-TAN-04"]` | - | - | 60.0 | 100.0 | **PASS** |
| `07-equal-authority-conflict-offers` | 200 | 5630 | `insufficient_info` | `insufficient_info` | YES | `["RWM-POL-08","TPO-LED-14","ERP-OFR-21"]` | - | - | 60.0 | 100.0 | **PASS** |
| `08-partial-amendment-base-disqualifier` | 200 | 5402 | `ineligible` | `ineligible` | YES | `["HLC-POL-01","REG-KUN-16"]` | - | - | 60.0 | 100.0 | **PASS** |
| `09-waiver-for-wrong-company` | 200 | 3763 | `ineligible` | `ineligible` | YES | `["CFR-POL-10","REG-NAN-07"]` | - | - | 60.0 | 100.0 | **PASS** |
| `10-official-blanket-waiver-vs-rumor` | 200 | 6017 | `eligible` | `eligible` | YES | `["PCS-POL-03","TPO-CIR-15","REG-HAR-09"]` | - | - | 60.0 | 100.0 | **PASS** |

## Failing / Partial Cases

None — all cases passed with exact decision and evidence match.

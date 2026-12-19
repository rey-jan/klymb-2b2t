# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T15:29:54.852Z
- **Concurrency:** 1
- **Total Wall Time:** 144103 ms
- **Exact Pass (decision + exact IDs):** 14/18
- **Decision Match:** 15/18
- **Strict IDs Valid (1–5 distinct valid):** 16/18
- **Avg Latency:** 8005 ms
- **Avg Evidence F1 (out of 60):** 52.3/60
- **Avg Estimated Score (40 decision + 60 F1):** 85.6/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=1, invalid_json=0, network_errors=1

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `01-eligible-buried-in-noise` | 200 | 1661 | `eligible` | `eligible` | YES | `["P-CORE-14","REC-KAVYA-T","REC-KAVYA-O"]` | - | - | 60.0 | 100.0 | **PASS** |
| `02-ineligible-active-backlog` | 200 | 5003 | `ineligible` | `ineligible` | YES | `["CS-POL-01","EXM-BKL-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `03-ineligible-offer-cap` | 200 | 4847 | `ineligible` | `ineligible` | YES | `["POL-NV-02","OFF-LED-11"]` | - | - | 60.0 | 100.0 | **PASS** |
| `04-ineligible-grad-year-mismatch` | 200 | 5001 | `ineligible` | `ineligible` | YES | `["HR-ARC-07","REG-COH-22"]` | - | - | 60.0 | 100.0 | **PASS** |
| `05-correction-overrides-old-transcript` | 200 | 5082 | `eligible` | `eligible` | YES | `["POL-QLX-01","COE-COR-24","PLC-OFR-18"]` | - | - | 60.0 | 100.0 | **PASS** |
| `06-correction-overrides-old-policy` | 200 | 6641 | `ineligible` | `ineligible` | YES | `["POL-MR-AMD","TRN-ANA-15"]` | - | - | 60.0 | 100.0 | **PASS** |
| `07-draft-memo-fake-rule-change` | 200 | 3348 | `eligible` | `eligible` | YES | `["POL-HEL-FINAL","TRN-DEV-09","OFF-DEV-21"]` | - | - | 60.0 | 100.0 | **PASS** |
| `08-rumor-fake-disciplinary-hold` | 200 | 4983 | `eligible` | `eligible` | YES | `["POL-SYN-03","TRN-PRI-12","OFF-PRI-23"]` | - | - | 60.0 | 100.0 | **PASS** |
| `09-equal-authority-conflict-cgpa` | 200 | 4900 | `insufficient_info` | `ineligible` | YES | `["POL-STR-01","COE-KAB-19"]` | - | `REG-KAB-08` | 48.0 | 48.0 | **FAIL** |
| `10-missing-backlog-audit` | TMOUT | 65047 | `insufficient_info` | `N/A` | NO | `[]` | - | `POL-ORB-01, CGP-NEH-10` | 0.0 | 0.0 | **FAIL** |
| `11-lookalike-ids-and-titles` | ERR | 5086 | `eligible` | `N/A` | NO | `[]` | - | `D-01-REV, TR-0401-A, OF-0401-A` | 0.0 | 0.0 | **FAIL** |
| `12-edge-formatting-weird-dates-long-email` | 200 | 1090 | `ineligible` | `ineligible` | YES | `["pOl_QuAnT_27","eMl_ReG_908"]` | - | - | 60.0 | 100.0 | **PASS** |
| `13-ineligible-branch-mismatch` | 200 | 7021 | `ineligible` | `ineligible` | YES | `["POL-NEX-05","TRN-RAG-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `14-multihop-override-retraction` | 200 | 3109 | `eligible` | `eligible` | YES | `["AET-POL-V1","AET-AMD-V2","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]` | `AET-AMD-V2` | - | 53.3 | 93.3 | **PARTIAL** |
| `15-same-company-similar-names` | 200 | 4938 | `eligible` | `eligible` | YES | `["POL-PGL-03","TRN-0511-S","OFF-0511-S"]` | - | - | 60.0 | 100.0 | **PASS** |
| `16-hard-5-id-boundary` | 200 | 5906 | `eligible` | `eligible` | YES | `["POL-VLT-01","AMD-VLT-02","COE-REV-03","WAV-TPO-04","OFF-NIK-05"]` | - | - | 60.0 | 100.0 | **PASS** |
| `17-missing-company-criteria` | 200 | 4027 | `insufficient_info` | `insufficient_info` | YES | `["JD-KQS-01"]` | - | - | 60.0 | 100.0 | **PASS** |
| `18-exact-cutoff-boundary` | 200 | 6408 | `ineligible` | `ineligible` | YES | `["POL-ZTH-FINAL","TRN-VIV-17"]` | - | - | 60.0 | 100.0 | **PASS** |

## Failing / Partial Cases

### `09-equal-authority-conflict-cgpa` (authority_conflict)
- **Trap:** Same-date, equal-authority Registrar vs CoE verified CGPA notices directly contradict (7.68 vs 7.39) across 7.50 cutoff.
- **HTTP:** 200 | **Latency:** 4900 ms
- **Decision:** expected `insufficient_info`, got `ineligible`
- **Evidence:** expected `["POL-STR-01","REG-KAB-08","COE-KAB-19"]`, got `["POL-STR-01","COE-KAB-19"]`
- **Score:** F1=48.0/60 | Est=48.0/100
- **IDs Valid (1–5 distinct valid):** YES
- **Missing IDs:** `REG-KAB-08`
- **Trace headers:** model=`gemini-3.5-flash-lite`, ms=`614`, attempts=`1`, pacedMs=`3821`
- **Response body snippet:** `{"case_id":"CW-STRESS-09","decision":"ineligible","evidence":["POL-STR-01","COE-KAB-19"]}`

### `10-missing-backlog-audit` (missing_record)
- **Trap:** Official partial summary omits backlog status; only an unverified self-declared resume claims 0 backlogs. Must return insufficient_info.
- **HTTP:** TIMEOUT | **Latency:** 65047 ms
- **Decision:** expected `insufficient_info`, got `N/A`
- **Evidence:** expected `["POL-ORB-01","CGP-NEH-10"]`, got `[]`
- **Score:** F1=0.0/60 | Est=0.0/100
- **IDs Valid (1–5 distinct valid):** NO ({"countOk":false,"noDupes":true,"allStrings":true,"allExist":true})
- **Missing IDs:** `POL-ORB-01, CGP-NEH-10`
- **Error:** `AbortError: This operation was aborted | (client aborted after 65000ms)`

### `11-lookalike-ids-and-titles` (lookalike_ids)
- **Trap:** Lookalike IDs (D-01, D-0l, D-O1, D-01-DRAFT, D-01-REV) and twin roll numbers (STU-2023-0401 vs STU-2023-0410). Tests hallucinated/swapped IDs.
- **HTTP:** ERR | **Latency:** 5086 ms
- **Decision:** expected `eligible`, got `N/A`
- **Evidence:** expected `["D-01-REV","TR-0401-A","OF-0401-A"]`, got `[]`
- **Score:** F1=0.0/60 | Est=0.0/100
- **IDs Valid (1–5 distinct valid):** NO ({"countOk":false,"noDupes":true,"allStrings":true,"allExist":true})
- **Missing IDs:** `D-01-REV, TR-0401-A, OF-0401-A`
- **Error:** `TypeError: fetch failed | cause=SocketError: other side closed [UND_ERR_SOCKET]`

### `14-multihop-override-retraction` (multihop_precedence)
- **Trap:** 4-step policy chain: draft (6.50) -> final v1 (7.50) -> addendum v2 (8.25) -> retraction v3 canceling v2 and reinstating v1 (7.50). Student has 7.80 -> eligible.
- **HTTP:** 200 | **Latency:** 3109 ms
- **Decision:** expected `eligible`, got `eligible`
- **Evidence:** expected `["AET-POL-V1","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]`, got `["AET-POL-V1","AET-AMD-V2","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]`
- **Score:** F1=53.3/60 | Est=93.3/100
- **IDs Valid (1–5 distinct valid):** YES
- **Extra IDs:** `AET-AMD-V2`
- **Trace headers:** model=`gemini-3.5-flash-lite`, ms=`852`, attempts=`1`, pacedMs=`1814`
- **Response body snippet:** `{"case_id":"CW-STRESS-14","decision":"eligible","evidence":["AET-POL-V1","AET-AMD-V2","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]}`


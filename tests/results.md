# Context War Stress Test Results

- **Endpoint:** `https://klymb-2b2t.vercel.app/api/context-war`
- **Timestamp:** 2026-12-19T19:51:40.378Z
- **Concurrency:** 1
- **Total Wall Time:** 93607 ms
- **Exact Pass (decision + exact IDs):** 19/20
- **Decision Match:** 19/20
- **Strict IDs Valid (1–5 distinct valid):** 20/20
- **Avg Latency:** 4680 ms
- **Avg Evidence F1 (out of 60):** 58.5/60
- **Avg Estimated Score (40 decision + 60 F1):** 96.5/100
- **Transport / Error Counts:** 429=0, 503=0, 504=0, other_non_200=0, timeouts=0, invalid_json=0, network_errors=0

| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |
|---|---:|---:|---|---|---|---|---|---|---:|---:|---|
| `01-eligible-buried-in-noise` | 200 | 2754 | `eligible` | `eligible` | YES | `["P-CORE-14","REC-KAVYA-T","REC-KAVYA-O"]` | - | - | 60.0 | 100.0 | **PASS** |
| `02-ineligible-active-backlog` | 200 | 4597 | `ineligible` | `ineligible` | YES | `["CS-POL-01","EXM-BKL-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `03-ineligible-offer-cap` | 200 | 5010 | `ineligible` | `ineligible` | YES | `["POL-NV-02","OFF-LED-11"]` | - | - | 60.0 | 100.0 | **PASS** |
| `04-ineligible-grad-year-mismatch` | 200 | 1180 | `ineligible` | `ineligible` | YES | `["HR-ARC-07","REG-COH-22"]` | - | - | 60.0 | 100.0 | **PASS** |
| `05-correction-overrides-old-transcript` | 200 | 5077 | `eligible` | `eligible` | YES | `["POL-QLX-01","COE-COR-24","PLC-OFR-18"]` | - | - | 60.0 | 100.0 | **PASS** |
| `06-correction-overrides-old-policy` | 200 | 4960 | `ineligible` | `ineligible` | YES | `["POL-MR-AMD","TRN-ANA-15"]` | - | - | 60.0 | 100.0 | **PASS** |
| `07-draft-memo-fake-rule-change` | 200 | 4869 | `eligible` | `eligible` | YES | `["POL-HEL-FINAL","TRN-DEV-09","OFF-DEV-21"]` | - | - | 60.0 | 100.0 | **PASS** |
| `08-rumor-fake-disciplinary-hold` | 200 | 4990 | `eligible` | `eligible` | YES | `["POL-SYN-03","TRN-PRI-12","OFF-PRI-23"]` | - | - | 60.0 | 100.0 | **PASS** |
| `09-equal-authority-conflict-cgpa` | 200 | 5100 | `insufficient_info` | `insufficient_info` | YES | `["POL-STR-01","REG-KAB-08","COE-KAB-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `10-missing-backlog-audit` | 200 | 5001 | `insufficient_info` | `insufficient_info` | YES | `["POL-ORB-01","CGP-NEH-10"]` | - | - | 60.0 | 100.0 | **PASS** |
| `11-lookalike-ids-and-titles` | 200 | 5508 | `eligible` | `eligible` | YES | `["D-01-REV","TR-0401-A","OF-0401-A"]` | - | - | 60.0 | 100.0 | **PASS** |
| `12-edge-formatting-weird-dates-long-email` | 200 | 4544 | `ineligible` | `ineligible` | YES | `["pOl_QuAnT_27","eMl_ReG_908"]` | - | - | 60.0 | 100.0 | **PASS** |
| `13-ineligible-branch-mismatch` | 200 | 4912 | `ineligible` | `ineligible` | YES | `["POL-NEX-05","TRN-RAG-19"]` | - | - | 60.0 | 100.0 | **PASS** |
| `14-multihop-override-retraction` | 200 | 5141 | `eligible` | `eligible` | YES | `["AET-POL-V1","AET-RET-V3","TRN-DIY-11","OFF-DIY-22"]` | - | - | 60.0 | 100.0 | **PASS** |
| `15-same-company-similar-names` | 200 | 5313 | `eligible` | `eligible` | YES | `["POL-PGL-03","TRN-0511-S","OFF-0511-S"]` | - | - | 60.0 | 100.0 | **PASS** |
| `16-hard-5-id-boundary` | 200 | 4603 | `eligible` | `eligible` | YES | `["POL-VLT-01","AMD-VLT-02","COE-REV-03","WAV-TPO-04","OFF-NIK-05"]` | - | - | 60.0 | 100.0 | **PASS** |
| `17-missing-company-criteria` | 200 | 4978 | `insufficient_info` | `insufficient_info` | YES | `["JD-KQS-01"]` | - | - | 60.0 | 100.0 | **PASS** |
| `18-exact-cutoff-boundary` | 200 | 5054 | `ineligible` | `ineligible` | YES | `["POL-ZTH-FINAL","TRN-VIV-17"]` | - | - | 60.0 | 100.0 | **PASS** |
| `19-official-nexa-demo` | 200 | 4859 | `eligible` | `eligible` | YES | `["D1","D3","D5","D6"]` | - | - | 60.0 | 100.0 | **PASS** |
| `20-missing-record-no-mention` | 200 | 5153 | `insufficient_info` | `eligible` | YES | `["POL-CYB-01","CGP-TAR-11","OFF-TAR-19"]` | `CGP-TAR-11, OFF-TAR-19` | - | 30.0 | 30.0 | **FAIL** |

## Failing / Partial Cases

### `20-missing-record-no-mention` (missing_record)
- **Trap:** Policy requires 0 active backlogs, CGPA and offer records pass, and NO document in the packet mentions backlog status at all. Per official rubric, cite the policy alone.
- **HTTP:** 200 | **Latency:** 5153 ms
- **Decision:** expected `insufficient_info`, got `eligible`
- **Evidence:** expected `["POL-CYB-01"]`, got `["POL-CYB-01","CGP-TAR-11","OFF-TAR-19"]`
- **Score:** F1=30.0/60 | Est=30.0/100
- **IDs Valid (1–5 distinct valid):** YES
- **Extra IDs:** `CGP-TAR-11, OFF-TAR-19`
- **Trace headers:** model=`gemini-3.1-flash-lite`, ms=`864`, attempts=`1`, pacedMs=`4013`
- **Response body snippet:** `{"case_id":"CW-STRESS-20","decision":"eligible","evidence":["POL-CYB-01","CGP-TAR-11","OFF-TAR-19"]}`


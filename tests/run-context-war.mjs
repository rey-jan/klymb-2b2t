import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_BASE_URL = "https://klymb-2b2t.vercel.app";
const VALID_DECISIONS = new Set(["eligible", "ineligible", "insufficient_info"]);

function parseArgs(argv) {
  const args = {
    url: process.env.TARGET_URL || process.env.API_URL || DEFAULT_BASE_URL,
    casesPath: "",
    filter: "",
    timeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 65_000),
    concurrency: Number(process.env.CONCURRENCY || 1),
    validateOnly: false,
  };

  for (const arg of argv) {
    if (arg === "--validate") {
      args.validateOnly = true;
    } else if (arg.startsWith("--cases=")) {
      args.casesPath = arg.slice("--cases=".length);
    } else if (arg.startsWith("--url=")) {
      args.url = arg.slice("--url=".length);
    } else if (arg.startsWith("--filter=")) {
      args.filter = arg.slice("--filter=".length);
    } else if (arg.startsWith("--timeout=")) {
      args.timeoutMs = Number(arg.slice("--timeout=".length));
    } else if (arg.startsWith("--concurrency=")) {
      args.concurrency = Number(arg.slice("--concurrency=".length));
    } else if (arg.startsWith("--burst=")) {
      args.concurrency = Number(arg.slice("--burst=".length));
    }
  }

  if (!Number.isFinite(args.concurrency) || args.concurrency < 1) {
    args.concurrency = 1;
  } else {
    args.concurrency = Math.floor(args.concurrency);
  }

  if (!Number.isFinite(args.timeoutMs) || args.timeoutMs < 1000) {
    args.timeoutMs = 65_000;
  }

  return args;
}

function buildEndpointUrl(baseOrFullUrl) {
  const trimmed = baseOrFullUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/api/context-war")) {
    return trimmed;
  }
  return `${trimmed}/api/context-war`;
}

function matchesFilter(tc, rawFilter) {
  if (!rawFilter || !rawFilter.trim()) return true;
  const numMatch = /^(\d+)-/.exec(tc.name);
  const caseNum = numMatch ? Number(numMatch[1]) : null;
  const lowerName = tc.name.toLowerCase();
  const lowerCategory = String(tc.category || "").toLowerCase();

  const tokens = rawFilter
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  return tokens.some((token) => {
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch && caseNum !== null) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      return caseNum >= Math.min(start, end) && caseNum <= Math.max(start, end);
    }
    if (/^\d+$/.test(token) && caseNum !== null) {
      return caseNum === Number(token);
    }
    const lowerToken = token.toLowerCase();
    return lowerName.includes(lowerToken) || lowerCategory.includes(lowerToken);
  });
}

function validateCases(cases) {
  const errors = [];
  for (const tc of cases) {
    const docs = tc?.payload?.documents;
    if (!Array.isArray(docs) || docs.length === 0) {
      errors.push(`${tc?.name ?? "unknown"}: documents must be non-empty array`);
      continue;
    }
    const ids = new Set();
    for (const d of docs) {
      if (typeof d.id !== "string" || !d.id.trim()) {
        errors.push(`${tc.name}: empty/non-string document id`);
      } else if (ids.has(d.id)) {
        errors.push(`${tc.name}: duplicate document id "${d.id}"`);
      } else {
        ids.add(d.id);
      }
      if (typeof d.text !== "string" || !d.text.trim()) {
        errors.push(`${tc.name}/${d.id}: empty/non-string text`);
      }
    }
    if (!VALID_DECISIONS.has(tc?.expected?.decision)) {
      errors.push(`${tc.name}: invalid expected.decision`);
    }
    const exp = tc?.expected?.evidence;
    if (
      !Array.isArray(exp) ||
      exp.length < 1 ||
      exp.length > 5 ||
      new Set(exp).size !== exp.length ||
      exp.some((id) => !ids.has(id))
    ) {
      errors.push(`${tc.name}: invalid expected.evidence`);
    }
    const accepted = tc?.expected?.accepted_evidence;
    if (accepted !== undefined) {
      if (!Array.isArray(accepted) || accepted.length === 0) {
        errors.push(`${tc.name}: expected.accepted_evidence must be non-empty array`);
      } else {
        for (const set of accepted) {
          if (
            !Array.isArray(set) ||
            set.length < 1 ||
            set.length > 5 ||
            new Set(set).size !== set.length ||
            set.some((id) => !ids.has(id))
          ) {
            errors.push(`${tc.name}: invalid set in expected.accepted_evidence`);
            break;
          }
        }
      }
    }
  }
  return errors;
}

function formatError(err, timeoutMs) {
  if (!err) return null;
  if (err instanceof Error) {
    const parts = [`${err.name}: ${err.message}`];
    if (err.name === "AbortError" || err.name === "TimeoutError") {
      parts.push(`(client aborted after ${timeoutMs}ms)`);
    }
    if (err.cause !== undefined && err.cause !== null) {
      const cause = err.cause;
      if (cause instanceof Error) {
        const code = typeof cause.code === "string" ? ` [${cause.code}]` : "";
        parts.push(`cause=${cause.name}: ${cause.message}${code}`);
      } else {
        parts.push(`cause=${String(cause)}`);
      }
    }
    return parts.join(" | ");
  }
  return String(err);
}

function truncateText(text, maxLen = 800) {
  if (typeof text !== "string") return "";
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length <= maxLen ? compact : `${compact.slice(0, maxLen)}…`;
}

function evaluateResponse(tc, httpStatus, body, meta) {
  const validIdSet = new Set(tc.payload.documents.map((d) => d.id));
  const actualDecision =
    body && typeof body === "object" && typeof body.decision === "string"
      ? body.decision
      : null;
  const rawEvidence =
    body && typeof body === "object" && Array.isArray(body.evidence)
      ? body.evidence
      : [];

  const allStrings = rawEvidence.every((x) => typeof x === "string");
  const distinct = new Set(rawEvidence);
  const allExist = rawEvidence.every(
    (x) => typeof x === "string" && validIdSet.has(x)
  );
  const countOk = rawEvidence.length >= 1 && rawEvidence.length <= 5;
  const noDupes = distinct.size === rawEvidence.length;
  const idsValid =
    httpStatus === 200 &&
    !meta.isInvalidJson &&
    allStrings &&
    countOk &&
    noDupes &&
    allExist;

  const candidateSets =
    Array.isArray(tc.expected.accepted_evidence) &&
    tc.expected.accepted_evidence.length > 0
      ? tc.expected.accepted_evidence
      : [tc.expected.evidence];

  let best = null;
  for (const candidate of candidateSets) {
    const expectedSet = new Set(candidate);
    const extraIds = [...distinct].filter((id) => !expectedSet.has(id));
    const missingIds = candidate.filter((id) => !distinct.has(id));
    const matches = candidate.filter((id) => distinct.has(id)).length;
    // Context War evidence F1 is out of 60: 60 * (2 * matches / (submitted + expected))
    // = 120 * matches / (submitted + expected). Decision is worth 40 pts.
    const f1Score60 =
      idsValid && distinct.size + candidate.length > 0
        ? (120 * matches) / (distinct.size + candidate.length)
        : 0;
    const isExact = extraIds.length === 0 && missingIds.length === 0;
    if (
      !best ||
      (isExact && !best.isExact) ||
      (isExact === best.isExact && f1Score60 > best.f1Score60)
    ) {
      best = { candidate, extraIds, missingIds, f1Score60, isExact };
    }
  }

  const { extraIds, missingIds, f1Score60 } = best;

  const decisionOk =
    httpStatus === 200 &&
    !meta.isInvalidJson &&
    VALID_DECISIONS.has(actualDecision) &&
    actualDecision === tc.expected.decision;

  const estScore100 = idsValid ? (decisionOk ? 40 : 0) + f1Score60 : 0;

  const passed =
    decisionOk && idsValid && extraIds.length === 0 && missingIds.length === 0;
  const extraResponseKeys =
    body && typeof body === "object" && !Array.isArray(body)
      ? Object.keys(body).filter(
          (k) => k !== "case_id" && k !== "decision" && k !== "evidence"
        )
      : [];
  const returnedCaseId =
    body && typeof body === "object" && typeof body.case_id === "string"
      ? body.case_id
      : undefined;
  const caseIdMismatch =
    returnedCaseId !== undefined && returnedCaseId !== tc.payload.case_id;

  return {
    httpStatus,
    actualDecision,
    returnedIds: rawEvidence,
    returnedCaseId,
    caseIdMismatch,
    idsValid,
    idsValidDetail: {
      countOk,
      noDupes,
      allStrings,
      allExist,
    },
    extraIds,
    missingIds,
    extraResponseKeys,
    f1Score60: Number(f1Score60.toFixed(1)),
    estScore100: Number(estScore100.toFixed(1)),
    decisionOk,
    passed,
  };
}

function pad(str, width) {
  const s = String(str);
  return s.length >= width ? s : s + " ".repeat(width - s.length);
}

function printTable(results) {
  const headers = [
    ["Test", 36],
    ["HTTP", 5],
    ["ms", 7],
    ["Expected", 17],
    ["Actual", 17],
    ["IDs OK", 6],
    ["Returned IDs", 34],
    ["Extra IDs", 18],
    ["Missing IDs", 18],
    ["F1/60", 6],
    ["Est/100", 7],
    ["Result", 6],
  ];

  const line = headers.map(([name, w]) => pad(name, w)).join(" | ");
  const sep = headers.map(([, w]) => "-".repeat(w)).join("-+-");
  console.log("");
  console.log(line);
  console.log(sep);

  for (const r of results) {
    const httpLabel = r.httpStatus ?? (r.isTimeout ? "TMOUT" : "ERR");
    const row = [
      pad(r.name.slice(0, 36), 36),
      pad(httpLabel, 5),
      pad(r.latencyMs, 7),
      pad(r.expectedDecision, 17),
      pad(r.actualDecision ?? "N/A", 17),
      pad(r.idsValid ? "YES" : "NO", 6),
      pad(JSON.stringify(r.returnedIds).slice(0, 34), 34),
      pad(r.extraIds.length ? r.extraIds.join(",") : "-", 18),
      pad(r.missingIds.length ? r.missingIds.join(",") : "-", 18),
      pad(r.f1Score60.toFixed(1), 6),
      pad(r.estScore100.toFixed(1), 7),
      pad(r.passed ? "PASS" : r.decisionOk && r.idsValid ? "PART" : "FAIL", 6),
    ].join(" | ");
    console.log(row);

    if (r.error || (r.httpStatus !== 200 && r.rawBodySnippet)) {
      const detail = r.error || `body: ${r.rawBodySnippet}`;
      console.log(`    ↳ error detail: ${truncateText(detail, 240)}`);
    }
  }
  console.log("");
}

function summarizeTransportIssues(results) {
  const counts = {
    http429: results.filter((r) => r.httpStatus === 429).length,
    http503: results.filter((r) => r.httpStatus === 503).length,
    http504: results.filter((r) => r.httpStatus === 504).length,
    httpOtherNon200: results.filter(
      (r) =>
        r.httpStatus !== null &&
        r.httpStatus !== 200 &&
        r.httpStatus !== 429 &&
        r.httpStatus !== 503 &&
        r.httpStatus !== 504
    ).length,
    timeouts: results.filter((r) => r.isTimeout).length,
    invalidJson: results.filter((r) => r.isInvalidJson).length,
    networkErrors: results.filter(
      (r) => r.httpStatus === null && !r.isTimeout && Boolean(r.error)
    ).length,
  };
  return counts;
}

function buildMarkdownReport(endpoint, timestamp, meta, results) {
  const passed = results.filter((r) => r.passed).length;
  const decisionOkCount = results.filter((r) => r.decisionOk).length;
  const idsValidCount = results.filter((r) => r.idsValid).length;
  const avgLatency =
    results.length > 0
      ? Math.round(results.reduce((a, r) => a + r.latencyMs, 0) / results.length)
      : 0;
  const avgF1 =
    results.length > 0
      ? (results.reduce((a, r) => a + r.f1Score60, 0) / results.length).toFixed(1)
      : "0.0";
  const avgEst =
    results.length > 0
      ? (results.reduce((a, r) => a + r.estScore100, 0) / results.length).toFixed(1)
      : "0.0";
  const issues = summarizeTransportIssues(results);

  const lines = [
    "# Context War Stress Test Results",
    "",
    `- **Endpoint:** \`${endpoint}\``,
    `- **Timestamp:** ${timestamp}`,
    `- **Concurrency:** ${meta.concurrency}`,
    `- **Total Wall Time:** ${meta.totalWallMs} ms`,
    `- **Exact Pass (decision + exact IDs):** ${passed}/${results.length}`,
    `- **Decision Match:** ${decisionOkCount}/${results.length}`,
    `- **Strict IDs Valid (1–5 distinct valid):** ${idsValidCount}/${results.length}`,
    `- **Avg Latency:** ${avgLatency} ms`,
    `- **Avg Evidence F1 (out of 60):** ${avgF1}/60`,
    `- **Avg Estimated Score (40 decision + 60 F1):** ${avgEst}/100`,
    `- **Transport / Error Counts:** 429=${issues.http429}, 503=${issues.http503}, 504=${issues.http504}, other_non_200=${issues.httpOtherNon200}, timeouts=${issues.timeouts}, invalid_json=${issues.invalidJson}, network_errors=${issues.networkErrors}`,
    "",
    "| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | F1/60 | Est/100 | Status |",
    "|---|---:|---:|---|---|---|---|---|---|---:|---:|---|",
  ];

  for (const r of results) {
    const httpLabel = r.httpStatus ?? (r.isTimeout ? "TMOUT" : "ERR");
    const status = r.passed
      ? "PASS"
      : r.decisionOk && r.idsValid
        ? "PARTIAL"
        : "FAIL";
    lines.push(
      `| \`${r.name}\` | ${httpLabel} | ${r.latencyMs} | \`${r.expectedDecision}\` | \`${r.actualDecision ?? "N/A"}\` | ${r.idsValid ? "YES" : "NO"} | \`${JSON.stringify(r.returnedIds)}\` | ${r.extraIds.length ? `\`${r.extraIds.join(", ")}\`` : "-"} | ${r.missingIds.length ? `\`${r.missingIds.join(", ")}\`` : "-"} | ${r.f1Score60.toFixed(1)} | ${r.estScore100.toFixed(1)} | **${status}** |`
    );
  }

  const failing = results.filter((r) => !r.passed);
  lines.push("", "## Failing / Partial Cases", "");
  if (failing.length === 0) {
    lines.push("None — all cases passed with exact decision and evidence match.");
  } else {
    for (const r of failing) {
      const httpLabel = r.httpStatus ?? (r.isTimeout ? "TIMEOUT" : "ERR");
      lines.push(`### \`${r.name}\` (${r.category})`);
      lines.push(`- **Trap:** ${r.notes}`);
      lines.push(`- **HTTP:** ${httpLabel} | **Latency:** ${r.latencyMs} ms`);
      lines.push(
        `- **Decision:** expected \`${r.expectedDecision}\`, got \`${r.actualDecision ?? "N/A"}\``
      );
      lines.push(
        `- **Evidence:** expected \`${JSON.stringify(r.expectedIds)}\`, got \`${JSON.stringify(r.returnedIds)}\``
      );
      lines.push(
        `- **Score:** F1=${r.f1Score60.toFixed(1)}/60 | Est=${r.estScore100.toFixed(1)}/100`
      );
      lines.push(
        `- **IDs Valid (1–5 distinct valid):** ${r.idsValid ? "YES" : `NO (${JSON.stringify(r.idsValidDetail)})`}`
      );
      if (r.extraIds.length) {
        lines.push(`- **Extra IDs:** \`${r.extraIds.join(", ")}\``);
      }
      if (r.missingIds.length) {
        lines.push(`- **Missing IDs:** \`${r.missingIds.join(", ")}\``);
      }
      if (r.caseIdMismatch) {
        lines.push(
          `- **case_id mismatch:** expected \`${r.expectedCaseId}\`, got \`${r.returnedCaseId}\``
        );
      }
      if (r.extraResponseKeys.length) {
        lines.push(
          `- **Unexpected response keys:** \`${r.extraResponseKeys.join(", ")}\``
        );
      }
      if (
        r.traceHeaders &&
        (r.traceHeaders.model || r.traceHeaders.attempts || r.traceHeaders.pacedMs)
      ) {
        lines.push(
          `- **Trace headers:** model=\`${r.traceHeaders.model ?? "-"}\`, ms=\`${r.traceHeaders.ms ?? "-"}\`, attempts=\`${r.traceHeaders.attempts ?? "-"}\`, pacedMs=\`${r.traceHeaders.pacedMs ?? "-"}\``
        );
      }
      if (r.isInvalidJson) {
        lines.push(`- **Invalid JSON response:** true`);
      }
      if (r.error) {
        lines.push(`- **Error:** \`${r.error}\``);
      }
      if (r.rawBodySnippet) {
        lines.push(`- **Response body snippet:** \`${r.rawBodySnippet}\``);
      }
      lines.push("");
    }
  }

  return lines.join("\n") + "\n";
}

async function executeCase(tc, endpoint, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();
  let httpStatus = null;
  let body = null;
  let rawText = "";
  let error = null;
  let isTimeout = false;
  let isInvalidJson = false;
  let traceHeaders = {};

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      // Note: Node undici may ignore hop-by-hop "Connection: close" on HTTP/2
      // or pooled connections; if stale WSL2 keep-alive sockets stall, pass
      // a shorter --timeout (e.g. --timeout=35000).
      headers: {
        "Content-Type": "application/json",
        Connection: "close",
      },
      body: JSON.stringify(tc.payload),
      signal: controller.signal,
    });
    httpStatus = res.status;
    traceHeaders = {
      model: res.headers.get("x-cw-model") ?? undefined,
      ms: res.headers.get("x-cw-ms") ?? undefined,
      attempts: res.headers.get("x-cw-attempts") ?? undefined,
      pacedMs: res.headers.get("x-cw-paced-ms") ?? undefined,
    };
    rawText = await res.text();
    try {
      body = rawText.length > 0 ? JSON.parse(rawText) : null;
      if (rawText.length === 0) {
        isInvalidJson = true;
        error = `HTTP ${httpStatus}: empty response body`;
      }
    } catch (parseErr) {
      isInvalidJson = true;
      body = rawText;
      const parseMsg =
        parseErr instanceof Error ? parseErr.message : String(parseErr);
      error = `HTTP ${httpStatus}: invalid JSON response (${parseMsg})`;
    }
    if (httpStatus !== 200 && !error) {
      const serverMsg =
        body && typeof body === "object" && typeof body.error === "string"
          ? body.error
          : truncateText(rawText, 300);
      error = `HTTP ${httpStatus}${serverMsg ? `: ${serverMsg}` : ""}`;
    }
  } catch (err) {
    isTimeout =
      err instanceof Error &&
      (err.name === "AbortError" || err.name === "TimeoutError");
    error = formatError(err, timeoutMs);
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Math.round(performance.now() - start);
  const evaluation = evaluateResponse(tc, httpStatus, body, {
    isInvalidJson,
  });
  const needsSnippet = !evaluation.passed || httpStatus !== 200 || isInvalidJson;

  const record = {
    name: tc.name,
    category: tc.category,
    notes: tc.notes,
    docCount: tc.payload.documents.length,
    latencyMs,
    expectedCaseId: tc.payload.case_id,
    expectedDecision: tc.expected.decision,
    expectedIds: tc.expected.evidence,
    ...evaluation,
    traceHeaders,
    isTimeout,
    isInvalidJson,
    error,
    rawBodySnippet: needsSnippet && rawText ? truncateText(rawText, 800) : undefined,
    rawBody: !evaluation.passed ? body : undefined,
  };

  const tag = record.passed
    ? "PASS"
    : record.decisionOk && record.idsValid
      ? "PART"
      : "FAIL";
  const httpLabel = httpStatus ?? (isTimeout ? "TMOUT" : "ERR");
  const errSuffix = error ? ` | err=${truncateText(error, 160)}` : "";
  const paceSuffix =
    traceHeaders.pacedMs && traceHeaders.pacedMs !== "0"
      ? ` | paced=${traceHeaders.pacedMs}ms`
      : "";
  const modelSuffix = traceHeaders.model ? ` | model=${traceHeaders.model}` : "";
  console.log(
    `[${tag}] ${tc.name} (${latencyMs}ms, HTTP ${httpLabel}) -> ${record.actualDecision ?? "N/A"} ${JSON.stringify(record.returnedIds)} | IDs=${record.idsValid ? "OK" : "BAD"} | F1=${record.f1Score60.toFixed(1)}/60${modelSuffix}${paceSuffix}${errSuffix}`
  );

  return record;
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  const workerCount = Math.min(concurrency, items.length);
  const runners = Array.from({ length: workerCount }, async () => {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx]);
    }
  });

  await Promise.all(runners);
  return results;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const casesPath = args.casesPath
    ? path.resolve(process.cwd(), args.casesPath)
    : path.join(__dirname, "cases.json");
  const allCases = JSON.parse(await readFile(casesPath, "utf8"));

  const validationErrors = validateCases(allCases);
  if (validationErrors.length > 0) {
    console.error("Test case validation failed:");
    for (const e of validationErrors) console.error("  -", e);
    process.exit(1);
  }

  if (args.validateOnly) {
    console.log(`Validated ${allCases.length} test cases successfully.`);
    for (const tc of allCases) {
      console.log(
        `  - ${tc.name}: ${tc.payload.documents.length} docs | ${tc.expected.decision} | ${JSON.stringify(tc.expected.evidence)}`
      );
    }
    return;
  }

  const selected = args.filter
    ? allCases.filter((tc) => matchesFilter(tc, args.filter))
    : allCases;

  if (selected.length === 0) {
    console.error(`No test cases matched filter "${args.filter}".`);
    process.exit(1);
  }

  const endpoint = buildEndpointUrl(args.url);
  const timestamp = new Date().toISOString();
  console.log(
    `Running ${selected.length} Context War stress tests against ${endpoint}`
  );
  console.log(
    `Per-request timeout: ${args.timeoutMs} ms | Concurrency: ${args.concurrency} | Note: Connection: close set (undici may ignore on HTTP/2; use --timeout=35000 on WSL2 if keep-alive stalls)`
  );

  const wallStart = performance.now();
  const results = await runWithConcurrency(
    selected,
    args.concurrency,
    (tc) => executeCase(tc, endpoint, args.timeoutMs)
  );
  const totalWallMs = Math.round(performance.now() - wallStart);

  printTable(results);

  const exactPass = results.filter((r) => r.passed).length;
  const decisionPass = results.filter((r) => r.decisionOk).length;
  const idsPass = results.filter((r) => r.idsValid).length;
  const avgMs = Math.round(
    results.reduce((sum, r) => sum + r.latencyMs, 0) / results.length
  );
  const avgF1 = (
    results.reduce((sum, r) => sum + r.f1Score60, 0) / results.length
  ).toFixed(1);
  const avgEst = (
    results.reduce((sum, r) => sum + r.estScore100, 0) / results.length
  ).toFixed(1);
  const issues = summarizeTransportIssues(results);

  console.log(
    `Summary: exact=${exactPass}/${results.length} | decision=${decisionPass}/${results.length} | valid_ids=${idsPass}/${results.length} | avg_latency=${avgMs}ms | wall=${totalWallMs}ms | avg_f1=${avgF1}/60 | avg_est=${avgEst}/100`
  );
  console.log(
    `Transport issues: 429=${issues.http429} | 503=${issues.http503} | 504=${issues.http504} | other_non_200=${issues.httpOtherNon200} | timeouts=${issues.timeouts} | invalid_json=${issues.invalidJson} | network_errors=${issues.networkErrors}`
  );

  const jsonOut = path.join(__dirname, "results.json");
  const mdOut = path.join(__dirname, "results.md");

  await writeFile(
    jsonOut,
    JSON.stringify(
      {
        endpoint,
        timestamp,
        summary: {
          total: results.length,
          concurrency: args.concurrency,
          totalWallMs,
          exactPass,
          decisionPass,
          idsPass,
          avgLatencyMs: avgMs,
          avgF1OutOf60: Number(avgF1),
          avgEstScoreOutOf100: Number(avgEst),
          transportIssues: issues,
        },
        results,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  await writeFile(
    mdOut,
    buildMarkdownReport(
      endpoint,
      timestamp,
      { concurrency: args.concurrency, totalWallMs },
      results
    ),
    "utf8"
  );
  console.log(`Saved results to:\n  - ${jsonOut}\n  - ${mdOut}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

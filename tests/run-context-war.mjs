import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_BASE_URL = "https://klymb-2b2t.vercel.app";
const VALID_DECISIONS = new Set(["eligible", "ineligible", "insufficient_info"]);

function parseArgs(argv) {
  const args = {
    url: process.env.TARGET_URL || process.env.API_URL || DEFAULT_BASE_URL,
    filter: "",
    timeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 65_000),
    validateOnly: false,
  };

  for (const arg of argv) {
    if (arg === "--validate") {
      args.validateOnly = true;
    } else if (arg.startsWith("--url=")) {
      args.url = arg.slice("--url=".length);
    } else if (arg.startsWith("--filter=")) {
      args.filter = arg.slice("--filter=".length);
    } else if (arg.startsWith("--timeout=")) {
      args.timeoutMs = Number(arg.slice("--timeout=".length));
    }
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
  }
  return errors;
}

function evaluateResponse(tc, httpStatus, body) {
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
  const idsValid = allStrings && countOk && noDupes && allExist;

  const expectedSet = new Set(tc.expected.evidence);
  const extraIds = [...distinct].filter((id) => !expectedSet.has(id));
  const missingIds = tc.expected.evidence.filter((id) => !distinct.has(id));
  const matches = tc.expected.evidence.filter((id) => distinct.has(id)).length;
  const f1Score120 =
    rawEvidence.length + tc.expected.evidence.length > 0 && idsValid
      ? (120 * matches) / (distinct.size + tc.expected.evidence.length)
      : 0;

  const decisionOk =
    httpStatus === 200 &&
    VALID_DECISIONS.has(actualDecision) &&
    actualDecision === tc.expected.decision;

  const passed = decisionOk && idsValid && extraIds.length === 0 && missingIds.length === 0;
  const extraResponseKeys =
    body && typeof body === "object" && !Array.isArray(body)
      ? Object.keys(body).filter((k) => k !== "decision" && k !== "evidence")
      : [];

  return {
    httpStatus,
    actualDecision,
    returnedIds: rawEvidence,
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
    f1Score120: Number(f1Score120.toFixed(1)),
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
    ["Extra IDs", 20],
    ["Missing IDs", 20],
    ["Result", 6],
  ];

  const line = headers.map(([name, w]) => pad(name, w)).join(" | ");
  const sep = headers.map(([, w]) => "-".repeat(w)).join("-+-");
  console.log("");
  console.log(line);
  console.log(sep);

  for (const r of results) {
    const row = [
      pad(r.name.slice(0, 36), 36),
      pad(r.httpStatus ?? "ERR", 5),
      pad(r.latencyMs, 7),
      pad(r.expectedDecision, 17),
      pad(r.actualDecision ?? "N/A", 17),
      pad(r.idsValid ? "YES" : "NO", 6),
      pad(JSON.stringify(r.returnedIds).slice(0, 34), 34),
      pad(r.extraIds.length ? r.extraIds.join(",") : "-", 20),
      pad(r.missingIds.length ? r.missingIds.join(",") : "-", 20),
      pad(r.passed ? "PASS" : r.decisionOk && r.idsValid ? "PART" : "FAIL", 6),
    ].join(" | ");
    console.log(row);
  }
  console.log("");
}

function buildMarkdownReport(endpoint, timestamp, results) {
  const passed = results.filter((r) => r.passed).length;
  const decisionOkCount = results.filter((r) => r.decisionOk).length;
  const idsValidCount = results.filter((r) => r.idsValid).length;
  const avgLatency =
    results.length > 0
      ? Math.round(results.reduce((a, r) => a + r.latencyMs, 0) / results.length)
      : 0;
  const avgF1 =
    results.length > 0
      ? (results.reduce((a, r) => a + r.f1Score120, 0) / results.length).toFixed(1)
      : "0.0";

  const lines = [
    "# Context War Stress Test Results",
    "",
    `- **Endpoint:** \`${endpoint}\``,
    `- **Timestamp:** ${timestamp}`,
    `- **Exact Pass (decision + exact IDs):** ${passed}/${results.length}`,
    `- **Decision Match:** ${decisionOkCount}/${results.length}`,
    `- **Strict IDs Valid (1–5 distinct valid):** ${idsValidCount}/${results.length}`,
    `- **Avg Latency:** ${avgLatency} ms`,
    `- **Avg Evidence F1 (out of 120):** ${avgF1}`,
    "",
    "| Test | HTTP | ms | Expected | Actual | IDs OK | Returned IDs | Extra | Missing | Status |",
    "|---|---:|---:|---|---|---|---|---|---|---|",
  ];

  for (const r of results) {
    const status = r.passed ? "PASS" : r.decisionOk && r.idsValid ? "PARTIAL" : "FAIL";
    lines.push(
      `| \`${r.name}\` | ${r.httpStatus ?? "ERR"} | ${r.latencyMs} | \`${r.expectedDecision}\` | \`${r.actualDecision ?? "N/A"}\` | ${r.idsValid ? "YES" : "NO"} | \`${JSON.stringify(r.returnedIds)}\` | ${r.extraIds.length ? `\`${r.extraIds.join(", ")}\`` : "-"} | ${r.missingIds.length ? `\`${r.missingIds.join(", ")}\`` : "-"} | **${status}** |`
    );
  }

  const failing = results.filter((r) => !r.passed);
  lines.push("", "## Failing / Partial Cases", "");
  if (failing.length === 0) {
    lines.push("None — all cases passed with exact decision and evidence match.");
  } else {
    for (const r of failing) {
      lines.push(`### \`${r.name}\` (${r.category})`);
      lines.push(`- **Trap:** ${r.notes}`);
      lines.push(`- **HTTP:** ${r.httpStatus ?? "ERR"} | **Latency:** ${r.latencyMs} ms`);
      lines.push(`- **Decision:** expected \`${r.expectedDecision}\`, got \`${r.actualDecision ?? "N/A"}\``);
      lines.push(`- **Evidence:** expected \`${JSON.stringify(r.expectedIds)}\`, got \`${JSON.stringify(r.returnedIds)}\``);
      lines.push(`- **IDs Valid (1–5 distinct valid):** ${r.idsValid ? "YES" : `NO (${JSON.stringify(r.idsValidDetail)})`}`);
      if (r.extraIds.length) lines.push(`- **Extra IDs:** \`${r.extraIds.join(", ")}\``);
      if (r.missingIds.length) lines.push(`- **Missing IDs:** \`${r.missingIds.join(", ")}\``);
      if (r.extraResponseKeys.length) {
        lines.push(`- **Unexpected response keys:** \`${r.extraResponseKeys.join(", ")}\``);
      }
      if (r.error) lines.push(`- **Error:** \`${r.error}\``);
      if (r.rawBody) lines.push(`- **Raw body:** \`${JSON.stringify(r.rawBody)}\``);
      lines.push("");
    }
  }

  return lines.join("\n") + "\n";
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const casesPath = path.join(__dirname, "cases.json");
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
    ? allCases.filter((tc) => tc.name.includes(args.filter) || tc.category.includes(args.filter))
    : allCases;

  if (selected.length === 0) {
    console.error(`No test cases matched filter "${args.filter}".`);
    process.exit(1);
  }

  const endpoint = buildEndpointUrl(args.url);
  const timestamp = new Date().toISOString();
  console.log(`Running ${selected.length} Context War stress tests against ${endpoint}`);
  console.log(`Per-request timeout: ${args.timeoutMs} ms`);

  const results = [];

  for (const tc of selected) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), args.timeoutMs);
    const start = performance.now();
    let httpStatus = null;
    let body = null;
    let error = null;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tc.payload),
        signal: controller.signal,
      });
      httpStatus = res.status;
      const text = await res.text();
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    } catch (err) {
      error = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    } finally {
      clearTimeout(timer);
    }

    const latencyMs = Math.round(performance.now() - start);
    const evaluation = evaluateResponse(tc, httpStatus, body);

    const record = {
      name: tc.name,
      category: tc.category,
      notes: tc.notes,
      docCount: tc.payload.documents.length,
      latencyMs,
      expectedDecision: tc.expected.decision,
      expectedIds: tc.expected.evidence,
      ...evaluation,
      error,
      rawBody: !evaluation.passed ? body : undefined,
    };

    results.push(record);
    const tag = record.passed ? "PASS" : record.decisionOk && record.idsValid ? "PART" : "FAIL";
    console.log(
      `[${tag}] ${tc.name} (${latencyMs}ms, HTTP ${httpStatus ?? "ERR"}) -> ${record.actualDecision ?? "N/A"} ${JSON.stringify(record.returnedIds)}`
    );
  }

  printTable(results);

  const exactPass = results.filter((r) => r.passed).length;
  const decisionPass = results.filter((r) => r.decisionOk).length;
  const idsPass = results.filter((r) => r.idsValid).length;
  const avgMs = Math.round(
    results.reduce((sum, r) => sum + r.latencyMs, 0) / results.length
  );
  const avgF1 = (
    results.reduce((sum, r) => sum + r.f1Score120, 0) / results.length
  ).toFixed(1);

  console.log(
    `Summary: exact=${exactPass}/${results.length} | decision=${decisionPass}/${results.length} | valid_ids=${idsPass}/${results.length} | avg_latency=${avgMs}ms | avg_f1=${avgF1}/120`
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
          exactPass,
          decisionPass,
          idsPass,
          avgLatencyMs: avgMs,
          avgF1OutOf120: Number(avgF1),
        },
        results,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  await writeFile(mdOut, buildMarkdownReport(endpoint, timestamp, results), "utf8");
  console.log(`Saved results to:\n  - ${jsonOut}\n  - ${mdOut}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

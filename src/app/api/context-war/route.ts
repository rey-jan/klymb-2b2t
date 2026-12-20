import { NextResponse } from "next/server";
import {
  isSolverTimeoutError,
  solveContextWarFastWithMeta,
} from "@/lib/solver";
import { validateContextWarInput } from "@/lib/validate";

export const maxDuration = 60;

const MIN_REQUEST_INTERVAL_MS = 5_000;
const MAX_PACE_WAIT_MS = 10_000;
const TOTAL_CALL_BUDGET_MS = 26_000;
const MAX_SOLVER_BUDGET_MS = 25_000;
const MIN_SOLVER_BUDGET_MS = 3_000;

let nextAllowedAt = 0;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function acquirePaceSlot(): Promise<number> {
  const now = Date.now();
  const scheduledAt = Math.max(now, nextAllowedAt);
  const waitedMs = Math.min(scheduledAt - now, MAX_PACE_WAIT_MS);
  nextAllowedAt =
    Math.min(now + MAX_PACE_WAIT_MS, scheduledAt) + MIN_REQUEST_INTERVAL_MS;

  if (waitedMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitedMs));
  }
  return waitedMs;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  let echoCaseId: string | undefined;
  let validationInput: unknown = body;

  if (isPlainObject(body)) {
    const rawCaseId = body.case_id;
    if (typeof rawCaseId === "string" && rawCaseId.trim().length > 0) {
      echoCaseId = rawCaseId.trim();
    } else if (rawCaseId === undefined || rawCaseId === null || (typeof rawCaseId === "string" && rawCaseId.trim().length === 0)) {
      validationInput = { ...body, case_id: "__omitted__" };
    }
  }

  const validation = validateContextWarInput(validationInput);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const waitedMs = await acquirePaceSlot();
  const totalDeadlineMs = Math.max(
    MIN_SOLVER_BUDGET_MS,
    Math.min(MAX_SOLVER_BUDGET_MS, TOTAL_CALL_BUDGET_MS - waitedMs)
  );

  try {
    const { result, meta } = await solveContextWarFastWithMeta(
      validation.data,
      { totalDeadlineMs }
    );
    const headers: Record<string, string> = {
      "x-cw-ms": String(meta.ms),
      "x-cw-attempts": String(meta.attempts),
      "x-cw-paced-ms": String(waitedMs),
    };
    if (meta.model) {
      headers["x-cw-model"] = meta.model;
    }
    if (meta.mode) {
      headers["x-cw-mode"] = meta.mode;
    }

    console.info("[context-war] response", {
      case_id: echoCaseId ?? null,
      pacedMs: waitedMs,
      budgetMs: totalDeadlineMs,
      ms: meta.ms,
      attempts: meta.attempts,
      model: meta.model ?? null,
      mode: meta.mode ?? null,
      decision: result.decision,
      evidenceCount: result.evidence.length,
    });

    const responseBody =
      echoCaseId !== undefined
        ? {
            case_id: echoCaseId,
            decision: result.decision,
            evidence: result.evidence,
          }
        : {
            decision: result.decision,
            evidence: result.evidence,
          };

    return NextResponse.json(responseBody, { status: 200, headers });
  } catch (err) {
    const timedOut = isSolverTimeoutError(err);
    const message =
      err instanceof Error
        ? err.message
        : timedOut
          ? "Request timed out while adjudicating."
          : "Internal server error.";
    console.info("[context-war] error", {
      case_id: echoCaseId ?? null,
      pacedMs: waitedMs,
      budgetMs: totalDeadlineMs,
      status: timedOut ? 504 : 500,
      message,
    });
    return NextResponse.json(
      { error: message },
      {
        status: timedOut ? 504 : 500,
        headers: { "x-cw-paced-ms": String(waitedMs) },
      }
    );
  }
}

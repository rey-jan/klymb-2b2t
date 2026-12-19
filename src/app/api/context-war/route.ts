import { NextResponse } from "next/server";
import {
  isSolverTimeoutError,
  solveContextWarFastWithMeta,
} from "@/lib/solver";
import { validateContextWarInput } from "@/lib/validate";

export const maxDuration = 60;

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

  const validation = validateContextWarInput(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const { result, meta } = await solveContextWarFastWithMeta(validation.data);
    const headers: Record<string, string> = {
      "x-cw-ms": String(meta.ms),
      "x-cw-attempts": String(meta.attempts),
    };
    if (meta.model) {
      headers["x-cw-model"] = meta.model;
    }
    return NextResponse.json(
      {
        decision: result.decision,
        evidence: result.evidence,
      },
      { status: 200, headers }
    );
  } catch (err) {
    const timedOut = isSolverTimeoutError(err);
    const message =
      err instanceof Error
        ? err.message
        : timedOut
          ? "Request timed out while adjudicating."
          : "Internal server error.";
    return NextResponse.json(
      { error: message },
      { status: timedOut ? 504 : 500 }
    );
  }
}

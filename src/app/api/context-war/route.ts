import { NextResponse } from "next/server";
import { solveContextWarFast } from "@/lib/solver";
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
    const result = await solveContextWarFast(validation.data);
    return NextResponse.json(
      {
        decision: result.decision,
        evidence: result.evidence,
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Internal server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";

import { getConfig } from "@/lib/env";
import { releaseExpiredClaims } from "@/lib/memorial";

export const dynamic = "force-dynamic";

/** Scheduled job: returns unfinished claims past their window to the pool. */
export async function GET(request: NextRequest) {
  const { cronSecret } = getConfig();
  if (cronSecret && request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "forbidden" }, { status: 401 });
  }

  return NextResponse.json({ ok: true, released: await releaseExpiredClaims() });
}

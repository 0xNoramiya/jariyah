import { NextRequest } from "next/server";

import { fail, isSameOrigin, json, readBody } from "@/lib/http";
import { createMemorial } from "@/lib/memorial";
import { readAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Only someone signed in, with Quran ID or as a guest, creates a memorial. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return fail("forbidden");
  }

  const auth = await readAuth();
  if (!auth) {
    return fail("forbidden");
  }

  const result = await createMemorial(await readBody(request), auth.sub);
  return result.ok ? json(result, 201) : fail(result.error);
}

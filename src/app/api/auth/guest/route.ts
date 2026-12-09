import { NextRequest, NextResponse } from "next/server";

import { appUrl, getConfig } from "@/lib/env";
import { isSameOrigin } from "@/lib/http";
import { safeReturnTo } from "@/lib/oauth";
import { readAuth, writeGuestAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Starts a guest session: an organiser without Quran ID, known only to this browser. */
export async function POST(request: NextRequest) {
  if (!getConfig().guestSignIn) {
    return new NextResponse(null, { status: 404 });
  }

  if (!isSameOrigin(request)) {
    return new NextResponse(null, { status: 403 });
  }

  let returnTo = "/";
  try {
    const value = (await request.formData()).get("returnTo");
    returnTo = safeReturnTo(typeof value === "string" ? value : null);
  } catch {
    /* No form body: go home. */
  }

  // Someone already signed in keeps the session they have.
  if (!(await readAuth())) {
    await writeGuestAuth();
  }

  const response = NextResponse.redirect(appUrl(returnTo), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

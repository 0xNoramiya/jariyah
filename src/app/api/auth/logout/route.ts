import { NextResponse } from "next/server";

import { getConfig } from "@/lib/env";
import { buildLogoutUrl, createRandomToken } from "@/lib/oauth";
import { clearAuth, readIdToken } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Ends the local session and the Quran ID session (OIDC end-session). */
export async function GET() {
  const { auth } = getConfig();
  const idToken = await readIdToken();
  clearAuth();

  const response = NextResponse.redirect(
    buildLogoutUrl({
      idToken,
      oauth2BaseUrl: auth.oauthBase,
      postLogoutRedirectUri: idToken ? auth.redirectUri : undefined,
      state: createRandomToken(16),
    }),
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

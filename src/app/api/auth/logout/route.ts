import { NextResponse } from "next/server";

import { appUrl, getConfig } from "@/lib/env";
import { buildLogoutUrl, createRandomToken } from "@/lib/oauth";
import { clearAuth, readAuth, readIdToken } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Ends the local session and the Quran ID session (OIDC end-session). */
export async function GET() {
  const { auth } = getConfig();
  const session = await readAuth();
  const idToken = await readIdToken();
  clearAuth();

  // A guest has no Quran ID session to end.
  if (session?.guest) {
    const home = NextResponse.redirect(appUrl("/"));
    home.headers.set("Cache-Control", "no-store");
    return home;
  }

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

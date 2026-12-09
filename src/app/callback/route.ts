import { NextRequest, NextResponse } from "next/server";

import { appUrl, getConfig } from "@/lib/env";
import { decodeJwt, displayNameFromClaims } from "@/lib/oauth";
import { createUserClient } from "@/lib/sdk";
import { clearOAuth, readOAuth, writeAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

const fail = (reason: string, returnTo = "/") => {
  const url = new URL(appUrl(returnTo));
  url.searchParams.set("signin", reason);
  clearOAuth();
  return NextResponse.redirect(url);
};

/** Quran ID redirect target: exchanges the code on the server and seals the session. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const error = params.get("error");
  const code = params.get("code");
  const tx = await readOAuth();

  // Also the post-logout landing: nothing to exchange, go home.
  if (!error && !code) {
    return NextResponse.redirect(appUrl("/"));
  }

  if (error) {
    return fail(error === "access_denied" ? "cancelled" : "failed", tx?.returnTo);
  }

  if (!tx || !code || params.get("state") !== tx.state) {
    return fail("failed", tx?.returnTo);
  }

  try {
    const handle = createUserClient(null);
    await handle.client.oauth2.v1.exchangeCode({
      code,
      codeVerifier: tx.codeVerifier,
      redirectUri: getConfig().auth.redirectUri,
    });

    const session = handle.current();
    const claims = decodeJwt(session?.idToken);
    const sub = typeof claims?.sub === "string" ? claims.sub : null;

    if (!session?.accessToken || !sub || claims?.nonce !== tx.nonce) {
      return fail("failed", tx.returnTo);
    }

    let name = displayNameFromClaims(claims);
    if (!name) {
      try {
        const info = (await handle.client.oauth2.v1.getUserInfo()) as Record<
          string,
          unknown
        >;
        name = displayNameFromClaims(info);
      } catch {
        name = null;
      }
    }

    const { idToken, ...tokens } = session;
    await writeAuth({ name, sub, tokens }, idToken);
    clearOAuth();

    return NextResponse.redirect(appUrl(tx.returnTo));
  } catch (cause) {
    console.error("Quran ID code exchange failed:", (cause as Error).message);
    return fail("failed", tx.returnTo);
  }
}

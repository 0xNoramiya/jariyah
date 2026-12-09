import { NextRequest, NextResponse } from "next/server";

import { getConfig } from "@/lib/env";
import { createPkcePair, createRandomToken, safeReturnTo } from "@/lib/oauth";
import { createUserClient } from "@/lib/sdk";
import { writeOAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Starts Quran ID sign-in: Authorization Code with PKCE. */
export async function GET(request: NextRequest) {
  const { auth } = getConfig();
  const { challenge, verifier } = createPkcePair();
  const nonce = createRandomToken(24);
  const state = createRandomToken(24);

  await writeOAuth({
    codeVerifier: verifier,
    nonce,
    returnTo: safeReturnTo(request.nextUrl.searchParams.get("returnTo")),
    state,
  });

  const authorizeUrl = createUserClient(null).client.oauth2.v1.authorizeUrl({
    client_id: auth.clientId,
    code_challenge: challenge,
    code_challenge_method: "S256",
    nonce,
    redirect_uri: auth.redirectUri,
    response_type: "code",
    scope: auth.scopes,
    state,
  });

  return NextResponse.redirect(authorizeUrl);
}

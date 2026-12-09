import "server-only";

import { createServerClient, type ServerClient } from "@quranjs/api/server";

import { getConfig } from "@/lib/env";

export interface UserSession {
  accessToken: string;
  expiresAt?: number;
  idToken?: string;
  refreshToken?: string;
  scope?: string;
  tokenType?: string;
}

/**
 * The SDK asks for the broad `content` scope on client-credentials requests.
 * Console clients are granted the granular `content.*.read` scopes instead, so
 * the token request is rewritten to ask for exactly those.
 */
const withContentScopes =
  (scopes: string): typeof fetch =>
  async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const body = init?.body;

    if (
      url.endsWith("/oauth2/token") &&
      body instanceof URLSearchParams &&
      body.get("grant_type") === "client_credentials"
    ) {
      const rewritten = new URLSearchParams(body);
      rewritten.set("scope", scopes);
      return fetch(input, { ...init, body: rewritten, cache: "no-store" });
    }

    return fetch(input, { ...init, cache: "no-store" });
  };

const globalForSdk = globalThis as unknown as {
  jariyahContentClient?: ServerClient;
};

/** App-token client for the Content API. Its token is cached in-process until expiry. */
export const getContentClient = (): ServerClient => {
  if (globalForSdk.jariyahContentClient) {
    return globalForSdk.jariyahContentClient;
  }

  const { content } = getConfig();

  const client = createServerClient({
    clientId: content.clientId,
    clientSecret: content.clientSecret,
    fetch: withContentScopes(content.scopes),
    services: {
      contentBaseUrl: `${content.apiBase}/content`,
      gatewayUrl: content.apiBase,
      oauth2BaseUrl: content.oauthBase,
    },
  });

  globalForSdk.jariyahContentClient = client;
  return client;
};

export interface UserClientHandle {
  client: ServerClient;
  /** The session as the SDK last left it (after an exchange or a refresh). */
  current: () => UserSession | null;
}

/** Signed-in client for Quran ID token exchange, refresh and User APIs. */
export const createUserClient = (
  userSession: UserSession | null,
): UserClientHandle => {
  const { auth } = getConfig();
  let current = userSession;

  const client = createServerClient({
    clientId: auth.clientId,
    clientSecret: auth.clientSecret,
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    services: {
      authBaseUrl: `${auth.apiBase}/auth`,
      gatewayUrl: auth.apiBase,
      oauth2BaseUrl: auth.oauthBase,
    },
    storage: {
      clearSession: () => {
        current = null;
      },
      getSession: () => current,
      setSession: (next) => {
        current = next;
      },
    },
    userSession: userSession ?? undefined,
  });

  return { client, current: () => current };
};

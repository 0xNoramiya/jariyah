import "server-only";

import crypto from "node:crypto";

import { sealData, unsealData } from "iron-session";
import { cookies } from "next/headers";

import {
  GUEST_ACCOUNT_COOKIE,
  GUEST_COOKIE_PREFIX,
  GUEST_TTL_SECONDS,
  ID_TOKEN_COOKIE,
  OAUTH_COOKIE,
  OAUTH_TTL_SECONDS,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "@/lib/constants";
import { getConfig } from "@/lib/env";
import { createUserClient, type UserSession } from "@/lib/sdk";

/**
 * Sessions are sealed (encrypted and signed) httpOnly cookies. Quran ID tokens
 * never reach browser code and are never written to the database.
 */

export interface AuthSession {
  /** A guest has no Quran ID behind the session: no tokens and no User API calls. */
  guest?: true;
  name: string | null;
  /** Stable Quran ID subject, or `guest:<id>` for a guest. */
  sub: string;
  tokens: Omit<UserSession, "idToken"> | null;
}

export interface OAuthTransaction {
  codeVerifier: string;
  nonce: string;
  returnTo: string;
  state: string;
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  maxAge,
  path: "/",
  sameSite: "lax" as const,
  secure: getConfig().isProduction,
});

const seal = (data: unknown, ttl: number): Promise<string> =>
  sealData(data, { password: getConfig().sessionSecret, ttl });

const unseal = async <T>(value: string | undefined): Promise<T | null> => {
  if (!value) {
    return null;
  }

  try {
    const data = await unsealData<T>(value, {
      password: getConfig().sessionSecret,
    });
    return data && Object.keys(data as object).length > 0 ? data : null;
  } catch {
    return null;
  }
};

const GUEST_SUB = /^guest:[0-9a-f-]{36}$/;

export const readAuth = async (): Promise<AuthSession | null> => {
  const session = await unseal<AuthSession>(cookies().get(SESSION_COOKIE)?.value);
  if (!session?.sub) {
    return null;
  }

  if (session.guest) {
    return GUEST_SUB.test(session.sub) ? { ...session, tokens: null } : null;
  }

  return session.tokens?.accessToken ? session : null;
};

/**
 * Starts a guest session. The guest's id is kept in a cookie of its own that
 * outlives signing out, so the same browser comes back to the memorials it made.
 * Only callable where cookies can be set.
 */
export const writeGuestAuth = async (): Promise<void> => {
  const jar = cookies();
  const known = await unseal<{ sub: string }>(jar.get(GUEST_ACCOUNT_COOKIE)?.value);
  const sub = known?.sub && GUEST_SUB.test(known.sub) ? known.sub : `guest:${crypto.randomUUID()}`;
  const session: AuthSession = { guest: true, name: null, sub, tokens: null };

  jar.set(GUEST_ACCOUNT_COOKIE, await seal({ sub }, GUEST_TTL_SECONDS), cookieOptions(GUEST_TTL_SECONDS));
  jar.set(SESSION_COOKIE, await seal(session, GUEST_TTL_SECONDS), cookieOptions(GUEST_TTL_SECONDS));
};

/** Only callable where cookies can be set: route handlers and server actions. */
export const writeAuth = async (
  session: AuthSession,
  idToken?: string | null,
): Promise<void> => {
  const jar = cookies();
  jar.set(
    SESSION_COOKIE,
    await seal(session, SESSION_TTL_SECONDS),
    cookieOptions(SESSION_TTL_SECONDS),
  );

  if (idToken) {
    jar.set(
      ID_TOKEN_COOKIE,
      await seal({ idToken }, SESSION_TTL_SECONDS),
      cookieOptions(SESSION_TTL_SECONDS),
    );
  }
};

export const readIdToken = async (): Promise<string | null> => {
  const data = await unseal<{ idToken: string }>(
    cookies().get(ID_TOKEN_COOKIE)?.value,
  );
  return data?.idToken ?? null;
};

export const clearAuth = (): void => {
  const jar = cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(ID_TOKEN_COOKIE);
};

export const writeOAuth = async (tx: OAuthTransaction): Promise<void> => {
  cookies().set(
    OAUTH_COOKIE,
    await seal(tx, OAUTH_TTL_SECONDS),
    cookieOptions(OAUTH_TTL_SECONDS),
  );
};

export const readOAuth = (): Promise<OAuthTransaction | null> =>
  unseal<OAuthTransaction>(cookies().get(OAUTH_COOKIE)?.value);

export const clearOAuth = (): void => {
  cookies().delete(OAUTH_COOKIE);
};

/**
 * A signed-in SDK client with a fresh access token. Refreshes on the server and
 * re-seals the session when the token is close to expiry. Returns null when
 * nobody is signed in or the refresh fails.
 */
export const getUserClient = async () => {
  const session = await readAuth();
  if (!session?.tokens) {
    return null;
  }

  const handle = createUserClient(session.tokens);
  const expiresAt = session.tokens.expiresAt ?? 0;

  if (expiresAt && expiresAt - Date.now() < 60_000) {
    if (!session.tokens.refreshToken) {
      return null;
    }

    try {
      await handle.client.oauth2.v1.refresh();
      const next = handle.current();
      if (!next?.accessToken) {
        return null;
      }

      const { idToken, ...tokens } = next;
      // Refreshing in a Server Component cannot set cookies; the next handler will.
      try {
        await writeAuth({ ...session, tokens }, idToken);
      } catch {
        /* read-only cookie context */
      }
    } catch {
      return null;
    }
  }

  return { client: handle.client, session };
};

// ---- Guest readers: a signed cookie per memorial holding readers.id ----

const signGuest = (value: string): string =>
  crypto
    .createHmac("sha256", getConfig().sessionSecret)
    .update(`guest:${value}`)
    .digest("base64url");

const guestCookieName = (slug: string): string => `${GUEST_COOKIE_PREFIX}${slug}`;

export const readGuestReaderId = (slug: string): string | null => {
  const raw = cookies().get(guestCookieName(slug))?.value;
  if (!raw) {
    return null;
  }

  const separator = raw.lastIndexOf(".");
  if (separator <= 0) {
    return null;
  }

  const readerId = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  const expected = signGuest(`${slug}:${readerId}`);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return readerId;
};

export const writeGuestReaderId = (slug: string, readerId: string): void => {
  cookies().set(
    guestCookieName(slug),
    `${readerId}.${signGuest(`${slug}:${readerId}`)}`,
    cookieOptions(GUEST_TTL_SECONDS),
  );
};

export const clearGuestReaderId = (slug: string): void => {
  cookies().delete(guestCookieName(slug));
};

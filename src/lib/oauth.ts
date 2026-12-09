import crypto from "node:crypto";

const toBase64Url = (value: Buffer | string): string =>
  Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

export const createRandomToken = (size = 32): string =>
  toBase64Url(crypto.randomBytes(size));

export const createPkcePair = (): { challenge: string; verifier: string } => {
  const verifier = createRandomToken(48);
  const challenge = toBase64Url(
    crypto.createHash("sha256").update(verifier).digest(),
  );

  return {
    challenge,
    verifier,
  };
};

export const decodeJwt = (
  token: string | null | undefined,
): Record<string, unknown> | null => {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length < 2) {
    return null;
  }

  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padding = "=".repeat((4 - (payload.length % 4)) % 4);
    return JSON.parse(
      Buffer.from(`${payload}${padding}`, "base64").toString("utf8"),
    );
  } catch {
    return null;
  }
};

export const buildLogoutUrl = ({
  idToken,
  oauth2BaseUrl,
  postLogoutRedirectUri,
  state,
}: {
  idToken?: string | null;
  oauth2BaseUrl: string;
  postLogoutRedirectUri?: string;
  state?: string;
}): string => {
  const url = new URL("/oauth2/sessions/logout", oauth2BaseUrl);

  if (idToken) {
    url.searchParams.set("id_token_hint", idToken);
  }

  if (postLogoutRedirectUri) {
    url.searchParams.set("post_logout_redirect_uri", postLogoutRedirectUri);
  }

  if (postLogoutRedirectUri && state) {
    url.searchParams.set("state", state);
  }

  return url.toString();
};

/** Only same-origin paths are accepted as a post-sign-in destination. */
export const safeReturnTo = (value: string | null | undefined): string => {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return /[\\\u0000-\u001f]/.test(value) ? "/" : value;
};

const firstString = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
};

/** A first name for display, from ID token or userinfo claims. Never an email. */
export const displayNameFromClaims = (
  claims: Record<string, unknown> | null | undefined,
): string | null => {
  if (!claims) {
    return null;
  }

  return firstString(
    claims.first_name,
    claims.firstName,
    claims.given_name,
    typeof claims.name === "string" ? claims.name.split(" ")[0] : null,
  );
};

const getRequired = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const getOptional = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

const trimSlash = (value: string): string => value.replace(/\/+$/, "");

export interface QfClientConfig {
  apiBase: string;
  clientId: string;
  clientSecret: string;
  oauthBase: string;
}

export interface RuntimeConfig {
  appBaseUrl: string;
  /** Sign-in and User API client (Quran ID). */
  auth: QfClientConfig & { redirectUri: string; scopes: string };
  /** App-token client for the Content API. */
  content: QfClientConfig & {
    /** True when no dedicated content secret is set and the sign-in client is used instead. */
    usesAuthClient: boolean;
    scopes: string;
  };
  cronSecret?: string;
  /** A direct connection for LISTEN. A pooler does not carry notifications; DATABASE_URL_UNPOOLED names the way around it. */
  databaseListenUrl: string;
  databaseUrl: string;
  /** Whether a memorial can be created without Quran ID. On unless GUEST_SIGN_IN=off. */
  guestSignIn: boolean;
  isProduction: boolean;
  sessionSecret: string;
}

export const DEFAULT_CONTENT_SCOPES =
  "content.quran.read content.translations.read content.audio.read content.tafsirs.read content.metadata.read";

let cachedConfig: RuntimeConfig | null = null;

export const getConfig = (): RuntimeConfig => {
  if (cachedConfig) {
    return cachedConfig;
  }

  const appBaseUrl = trimSlash(getRequired("APP_BASE_URL"));

  const auth = {
    apiBase: trimSlash(
      getOptional("QF_AUTH_API_BASE") ?? "https://apis-prelive.quran.foundation",
    ),
    clientId: getRequired("QF_AUTH_CLIENT_ID"),
    clientSecret: getRequired("QF_AUTH_CLIENT_SECRET"),
    oauthBase: trimSlash(
      getOptional("QF_AUTH_OAUTH_BASE") ??
        "https://prelive-oauth2.quran.foundation",
    ),
    redirectUri: getOptional("QF_REDIRECT_URI") ?? `${appBaseUrl}/callback`,
    scopes:
      getOptional("QF_AUTH_SCOPES") ??
      "openid offline_access profile activity_day reading_session",
  };

  const contentSecret = getOptional("QF_CLIENT_SECRET");
  const contentId = getOptional("QF_CLIENT_ID");
  const hasContentClient = Boolean(contentSecret && contentId);

  const content = hasContentClient
    ? {
        apiBase: trimSlash(
          getOptional("QF_API_BASE") ?? "https://apis.quran.foundation",
        ),
        clientId: contentId as string,
        clientSecret: contentSecret as string,
        oauthBase: trimSlash(
          getOptional("QF_OAUTH_BASE") ?? "https://oauth2.quran.foundation",
        ),
        usesAuthClient: false,
      }
    : {
        apiBase: auth.apiBase,
        clientId: auth.clientId,
        clientSecret: auth.clientSecret,
        oauthBase: auth.oauthBase,
        usesAuthClient: true,
      };

  const sessionSecret = getRequired("SESSION_SECRET");
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long.");
  }

  cachedConfig = {
    appBaseUrl,
    auth,
    content: {
      ...content,
      scopes: getOptional("QF_CONTENT_SCOPES") ?? DEFAULT_CONTENT_SCOPES,
    },
    cronSecret: getOptional("CRON_SECRET"),
    databaseListenUrl: getOptional("DATABASE_URL_UNPOOLED") ?? getRequired("DATABASE_URL"),
    databaseUrl: getRequired("DATABASE_URL"),
    guestSignIn: getOptional("GUEST_SIGN_IN")?.toLowerCase() !== "off",
    isProduction: process.env.NODE_ENV === "production",
    sessionSecret,
  };

  return cachedConfig;
};

export const appUrl = (path = "/"): string =>
  new URL(path, `${getConfig().appBaseUrl}/`).toString();

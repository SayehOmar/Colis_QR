export const graphqlUri =
  import.meta.env.GRAPHQL_URI ??
  import.meta.env.VITE_GRAPHQL_URI ??
  "https://api.example.com/graphql";

export const apiBaseUrl =
  import.meta.env.API_URL ??
  import.meta.env.VITE_API_URL ??
  graphqlUri.replace(/\/graphql\/?$/, "");

export const googleClientId =
  import.meta.env.GOOGLE_CLIENT_ID ??
  import.meta.env.VITE_GOOGLE_CLIENT_ID ??
  "";

/** Public Turnstile site key. The secret stays on the backend. */
export const turnstileSiteKey =
  import.meta.env.TURNSTILE_SITE_KEY ??
  import.meta.env.VITE_TURNSTILE_SITE_KEY ??
  "";

export const turnstileEnabled =
  (
    import.meta.env.TURNSTILE_ENABLED ??
    import.meta.env.VITE_TURNSTILE_ENABLED ??
    "false"
  ).toLowerCase() === "true";

/** Quick-access code; must match pc-backend BYPASS. */
export const authBypass =
  (import.meta.env.VITE_BYPASS ?? import.meta.env.VITE_bypass ?? "").trim();

export const AUTH_TOKEN_KEY = "transporteur-auth-token";

/** Canonical site origin for SEO (sitemap / llm.txt should match). */
export { siteUrl, absoluteUrl, getRuntimeOrigin } from "./seo/site";

/** Google Play listing. Scanning the site QR opens this page. */
export const PLAY_STORE_APP_URL =
  "https://play.google.com/store/apps/details?id=com.crossmediterraneo.crossmediterraneoApp";

/** Public phone-app install URL. */
export function getApkDownloadUrl(): string {
  return PLAY_STORE_APP_URL;
}

/** Resolved at module load; prefer getApkDownloadUrl() when origin may change. */
export const apkDownloadUrl = getApkDownloadUrl();

export function isAuthBypassIdentity(value: string): boolean {
  return Boolean(authBypass) && value.trim().toLowerCase() === authBypass.toLowerCase();
}

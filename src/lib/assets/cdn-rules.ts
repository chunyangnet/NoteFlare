import type { CdnAssetMap, CdnCrossOrigin, CdnScriptStrategy, SiteSettings } from "@/lib/types";

export type CdnProvider = SiteSettings["cdnProvider"];
export type CdnUrlIssue =
  | "invalid-url"
  | "non-https"
  | "credentials"
  | "host-not-allowed"
  | "local-host"
  | "latest-version";

export type CdnUrlValidation =
  | {
      ok: true;
      hostname: string;
      url: string;
    }
  | {
      ok: false;
      hostname?: string;
      reason: CdnUrlIssue;
    };

export const JSDELIVR_CDN_HOST = "cdn.jsdelivr.net";

const integrityPattern = /^(sha256|sha384|sha512)-[A-Za-z0-9+/=]+(?:\s+(sha256|sha384|sha512)-[A-Za-z0-9+/=]+)*$/;
const localHostnamePattern = /(^localhost$|\.local$|^127\.|^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[0-1])\.)/i;
const latestVersionPattern = /(^|[\/@])latest([\/?#]|$)/i;
const dataAttributePattern = /^data-[a-z0-9][a-z0-9._:-]*$/i;

export function normalizeCdnAllowedHost(value: string) {
  return value.trim().toLowerCase();
}

export function cdnAllowedHosts(provider: CdnProvider, assetMap: Pick<CdnAssetMap, "allowedHosts">) {
  if (provider === "jsdelivr") {
    return new Set([JSDELIVR_CDN_HOST]);
  }

  if (provider === "custom") {
    return new Set(assetMap.allowedHosts.map(normalizeCdnAllowedHost).filter(Boolean));
  }

  return new Set<string>();
}

export function isLocalCdnHostname(hostname: string) {
  return localHostnamePattern.test(hostname);
}

export function hasLatestCdnVersionReference(pathAndSearch: string) {
  return latestVersionPattern.test(pathAndSearch);
}

export function validateCdnUrl(value: string, allowedHosts: Set<string>): CdnUrlValidation {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();

    if (url.protocol !== "https:") {
      return { ok: false, hostname, reason: "non-https" };
    }

    if (url.username || url.password) {
      return { ok: false, hostname, reason: "credentials" };
    }

    if (isLocalCdnHostname(hostname)) {
      return { ok: false, hostname, reason: "local-host" };
    }

    if (!allowedHosts.has(hostname)) {
      return { ok: false, hostname, reason: "host-not-allowed" };
    }

    if (hasLatestCdnVersionReference(`${url.pathname}${url.search}`)) {
      return { ok: false, hostname, reason: "latest-version" };
    }

    return { ok: true, hostname, url: url.toString() };
  } catch {
    return { ok: false, reason: "invalid-url" };
  }
}

export function normalizeCdnUrl(value: string, allowedHosts: Set<string>) {
  const result = validateCdnUrl(value, allowedHosts);
  return result.ok ? result.url : null;
}

export function normalizeCdnIntegrity(value?: string) {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  return integrityPattern.test(trimmed) ? trimmed : undefined;
}

export function normalizeCdnCrossOrigin(value?: CdnCrossOrigin, integrity?: string) {
  if (value === "anonymous" || value === "use-credentials") {
    return value;
  }

  return integrity ? "anonymous" : undefined;
}

export function normalizeCdnScriptStrategy(value?: CdnScriptStrategy) {
  return value === "lazyOnload" ? "lazyOnload" : "afterInteractive";
}

export function normalizeCdnDataAttributes(data?: Record<string, string | number | boolean>) {
  const attributes: Record<string, string> = {};

  for (const [rawKey, rawValue] of Object.entries(data ?? {})) {
    const key = rawKey.startsWith("data-") ? rawKey : `data-${rawKey}`;

    if (!dataAttributePattern.test(key)) {
      continue;
    }

    attributes[key] = String(rawValue);
  }

  return attributes;
}

export function invalidCdnDataAttributeKeys(data?: Record<string, string | number | boolean>) {
  return Object.keys(data ?? {}).filter((rawKey) => {
    const key = rawKey.startsWith("data-") ? rawKey : `data-${rawKey}`;
    return !dataAttributePattern.test(key);
  });
}

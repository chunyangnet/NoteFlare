import {
  normalizeCdnAllowedHost,
  normalizeCdnCrossOrigin,
  normalizeCdnDataAttributes,
  normalizeCdnIntegrity,
  normalizeCdnScriptStrategy
} from "@/lib/assets/cdn-rules";
import { cleanPublicLinks, type PublicLinkItem } from "@/lib/links/public-links";
import type { CdnAssetMap, CdnCrossOrigin, CdnScriptStrategy } from "@/lib/types";

export type SettingValueType = "string" | "boolean" | "number" | "json";

export type SiteSettingNormalizationError =
  | "unknown-setting"
  | "invalid-boolean"
  | "invalid-json"
  | "invalid-number"
  | "invalid-value";

export type SiteSettingNormalizationResult =
  | {
      ok: true;
      value: unknown;
    }
  | {
      ok: false;
      error: SiteSettingNormalizationError;
    };

const settingKeys = [
  "site.title",
  "site.description",
  "site.logo_url",
  "theme.mode",
  "theme.density",
  "comments.enabled",
  "comments.default_status",
  "comments.close_after_days",
  "contact.enabled",
  "contact.default_status",
  "security.turnstile_enabled",
  "security.turnstile_protect_login",
  "security.turnstile_protect_comments",
  "security.turnstile_protect_contact",
  "announcement.enabled",
  "announcement.content",
  "navigation.items",
  "footer.links",
  "cdn.external_assets_enabled",
  "cdn.provider",
  "cdn.asset_map",
  "maintenance.enabled",
  "maintenance.message"
] as const;

export type SiteSettingKey = (typeof settingKeys)[number];

export const knownSiteSettingKeys = new Set<string>(settingKeys);

type ParsedInput =
  | {
      ok: true;
      value: unknown;
    }
  | {
      ok: false;
      error: SiteSettingNormalizationError;
    };

function parseJson(value: string): ParsedInput {
  try {
    return { ok: true, value: JSON.parse(value) as unknown };
  } catch {
    return { ok: false, error: "invalid-json" };
  }
}

function parseMaybeJsonString(value: string, valueType: SettingValueType): ParsedInput {
  if (valueType !== "json") {
    return { ok: true, value };
  }

  const parsed = parseJson(value);

  if (!parsed.ok || typeof parsed.value !== "string") {
    return { ok: false, error: parsed.ok ? "invalid-value" : parsed.error };
  }

  return parsed;
}

function normalizeString(value: string, valueType: SettingValueType, maxLength: number, options?: { required?: boolean }) {
  const parsed = parseMaybeJsonString(value, valueType);

  if (!parsed.ok) {
    return parsed;
  }

  const normalized = String(parsed.value).trim();

  if (options?.required && normalized.length === 0) {
    return { ok: false, error: "invalid-value" } as const;
  }

  if (normalized.length > maxLength) {
    return { ok: false, error: "invalid-value" } as const;
  }

  return { ok: true, value: normalized } as const;
}

function normalizeEnum<const T extends readonly string[]>(
  value: string,
  valueType: SettingValueType,
  allowed: T
): SiteSettingNormalizationResult {
  const parsed = parseMaybeJsonString(value, valueType);

  if (!parsed.ok) {
    return parsed;
  }

  const normalized = String(parsed.value).trim();

  if (!allowed.includes(normalized)) {
    return { ok: false, error: "invalid-value" };
  }

  return { ok: true, value: normalized };
}

function normalizeBoolean(value: string, valueType: SettingValueType): SiteSettingNormalizationResult {
  if (valueType === "json") {
    const parsed = parseJson(value);

    if (!parsed.ok) {
      return parsed;
    }

    if (typeof parsed.value !== "boolean") {
      return { ok: false, error: "invalid-boolean" };
    }

    return { ok: true, value: parsed.value };
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "true" || normalized === "on" || normalized === "1") {
    return { ok: true, value: true };
  }

  if (normalized === "false" || normalized === "off" || normalized === "0" || normalized === "") {
    return { ok: true, value: false };
  }

  return { ok: false, error: "invalid-boolean" };
}

function normalizeNumber(value: string, valueType: SettingValueType): SiteSettingNormalizationResult {
  const parsedValue = valueType === "json" ? parseJson(value) : ({ ok: true, value } as const);

  if (!parsedValue.ok) {
    return parsedValue;
  }

  const numberValue = typeof parsedValue.value === "number" ? parsedValue.value : Number(parsedValue.value);

  if (!Number.isFinite(numberValue)) {
    return { ok: false, error: "invalid-number" };
  }

  return { ok: true, value: Math.min(3650, Math.max(0, Math.trunc(numberValue))) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function normalizeCrossOrigin(value: unknown, integrity?: string): CdnCrossOrigin | undefined {
  if (value === "anonymous" || value === "use-credentials") {
    return normalizeCdnCrossOrigin(value, integrity);
  }

  return normalizeCdnCrossOrigin(undefined, integrity);
}

function normalizeScriptStrategy(value: unknown): CdnScriptStrategy {
  return normalizeCdnScriptStrategy(value === "lazyOnload" ? value : "afterInteractive");
}

function normalizeDataAttributes(value: unknown) {
  if (!isRecord(value)) {
    return undefined;
  }

  const primitiveData = Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string | number | boolean] =>
        typeof entry[1] === "string" || typeof entry[1] === "number" || typeof entry[1] === "boolean"
    )
  );
  const normalized = normalizeCdnDataAttributes(primitiveData);

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizePublicLinks(value: unknown): PublicLinkItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return cleanPublicLinks(
    value.flatMap((item): PublicLinkItem[] => {
      if (!isRecord(item) || typeof item.label !== "string" || typeof item.href !== "string") {
        return [];
      }

      return [{ label: item.label, href: item.href }];
    })
  );
}

function normalizeCdnAssetMap(value: unknown): CdnAssetMap {
  if (!isRecord(value)) {
    return {
      allowedHosts: [],
      stylesheets: [],
      scripts: []
    };
  }

  return {
    allowedHosts: [...new Set(stringArray(value.allowedHosts).map(normalizeCdnAllowedHost).filter(Boolean))],
    stylesheets: Array.isArray(value.stylesheets)
      ? value.stylesheets.flatMap((item) => {
          if (!isRecord(item) || typeof item.href !== "string" || item.href.trim().length === 0) {
            return [];
          }

          const integrity = normalizeCdnIntegrity(optionalString(item.integrity));

          return [
            {
              id: optionalString(item.id),
              href: item.href.trim(),
              integrity,
              media: optionalString(item.media),
              crossOrigin: normalizeCrossOrigin(item.crossOrigin, integrity)
            }
          ];
        })
      : [],
    scripts: Array.isArray(value.scripts)
      ? value.scripts.flatMap((item) => {
          if (!isRecord(item) || typeof item.src !== "string" || item.src.trim().length === 0) {
            return [];
          }

          const integrity = normalizeCdnIntegrity(optionalString(item.integrity));

          return [
            {
              id: optionalString(item.id),
              src: item.src.trim(),
              integrity,
              strategy: normalizeScriptStrategy(item.strategy),
              crossOrigin: normalizeCrossOrigin(item.crossOrigin, integrity),
              data: normalizeDataAttributes(item.data)
            }
          ];
        })
      : []
  };
}

export function normalizeSiteSettingValue(
  key: string,
  value: string,
  valueType: SettingValueType
): SiteSettingNormalizationResult {
  if (!knownSiteSettingKeys.has(key)) {
    return { ok: false, error: "unknown-setting" };
  }

  switch (key as SiteSettingKey) {
    case "site.title":
      return normalizeString(value, valueType, 160, { required: true });
    case "site.description":
      return normalizeString(value, valueType, 500);
    case "site.logo_url":
      return normalizeString(value, valueType, 800);
    case "theme.mode":
      return normalizeEnum(value, valueType, ["portal", "reading"] as const);
    case "theme.density":
      return normalizeEnum(value, valueType, ["comfortable", "compact"] as const);
    case "comments.enabled":
    case "contact.enabled":
    case "security.turnstile_enabled":
    case "security.turnstile_protect_login":
    case "security.turnstile_protect_comments":
    case "security.turnstile_protect_contact":
    case "announcement.enabled":
    case "cdn.external_assets_enabled":
    case "maintenance.enabled":
      return normalizeBoolean(value, valueType);
    case "comments.default_status":
      return normalizeEnum(value, valueType, ["pending", "approved", "spam", "trash"] as const);
    case "comments.close_after_days":
      return normalizeNumber(value, valueType);
    case "contact.default_status":
      return normalizeEnum(value, valueType, ["unread", "read", "archived", "spam"] as const);
    case "announcement.content":
      return normalizeString(value, valueType, 500);
    case "navigation.items":
    case "footer.links": {
      const parsed = parseJson(value);
      return parsed.ok ? { ok: true, value: normalizePublicLinks(parsed.value) } : parsed;
    }
    case "cdn.provider":
      return normalizeEnum(value, valueType, ["local", "jsdelivr", "custom"] as const);
    case "cdn.asset_map": {
      const parsed = parseJson(value);
      return parsed.ok ? { ok: true, value: normalizeCdnAssetMap(parsed.value) } : parsed;
    }
    case "maintenance.message":
      return normalizeString(value, valueType, 500);
    default:
      return { ok: false, error: "unknown-setting" };
  }
}

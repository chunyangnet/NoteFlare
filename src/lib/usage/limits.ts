import type { UsageProvider, UsageSnapshot } from "@/lib/types";

export const USAGE_LIMITS_JSON_ENV = "NOTEFLARE_USAGE_LIMITS_JSON";

type UsageLimitTarget = {
  provider: UsageProvider;
  metricKey: string;
};

type UsageLimitOverride = {
  envKey: string;
  limitValue: number;
};

function numericLimit(value: unknown) {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function usageLimitEnvKey(provider: UsageProvider, metricKey: string) {
  const suffix = `${provider}_${metricKey}`.replace(/[^a-z0-9]+/gi, "_").toUpperCase();
  return `NOTEFLARE_USAGE_LIMIT_${suffix}`;
}

function jsonLimitValue(provider: UsageProvider, metricKey: string) {
  const raw = process.env[USAGE_LIMITS_JSON_ENV];

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    const root = parsed as Record<string, unknown>;
    const flat = numericLimit(root[`${provider}.${metricKey}`]);

    if (flat !== null) {
      return flat;
    }

    const providerConfig = root[provider];

    if (providerConfig && typeof providerConfig === "object" && !Array.isArray(providerConfig)) {
      return numericLimit((providerConfig as Record<string, unknown>)[metricKey]);
    }
  } catch {
    return null;
  }

  return null;
}

export function usageLimitOverride({ provider, metricKey }: UsageLimitTarget): UsageLimitOverride | null {
  const specificEnvKey = usageLimitEnvKey(provider, metricKey);
  const specific = numericLimit(process.env[specificEnvKey]);

  if (specific !== null) {
    return {
      envKey: specificEnvKey,
      limitValue: specific
    };
  }

  const fromJson = jsonLimitValue(provider, metricKey);

  if (fromJson !== null) {
    return {
      envKey: USAGE_LIMITS_JSON_ENV,
      limitValue: fromJson
    };
  }

  return null;
}

export function applyUsageLimitOverride(snapshot: UsageSnapshot): UsageSnapshot {
  const override = usageLimitOverride(snapshot);

  if (override) {
    return {
      ...snapshot,
      limitEnvKey: override.envKey,
      limitSource: "env",
      limitValue: override.limitValue
    };
  }

  return {
    ...snapshot,
    limitSource: snapshot.limitValue === null ? undefined : "snapshot"
  };
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasSupabasePublicEnv, hasSupabaseServiceEnv } from "@/lib/env";
import { resolveExternalAssets } from "@/lib/assets/external-assets";
import { USAGE_LIMITS_JSON_ENV } from "@/lib/usage/limits";
import type { SiteSettings } from "@/lib/types";

export type ReadinessTone = "success" | "warning" | "danger" | "primary";

export type ReadinessCheck = {
  help: string;
  key: string;
  label: string;
  tone: ReadinessTone;
};

const staticArtifactFreshHours = 24;

function envValue(name: string) {
  return process.env[name]?.trim() ?? "";
}

function hasEnv(name: string) {
  return envValue(name).length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeStaticOutDir(value: string) {
  return value.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/g, "");
}

function resolveDefaultStaticManifestPath() {
  const configured = process.env.NOTEFLARE_STATIC_OUT_DIR?.trim() || "out-static";

  if (normalizeStaticOutDir(configured) !== "out-static") {
    return null;
  }

  return path.join(process.cwd(), "out-static", "noteflare-static-manifest.json");
}

function originReadiness(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return "missing" as const;
  }

  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    if (local || url.protocol !== "https:") {
      return "not-production" as const;
    }
  } catch {
    return "invalid" as const;
  }

  return "ready" as const;
}

function normalizeOriginValue(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return "";
  }

  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
}

function formatAgeHours(ageHours: number) {
  if (ageHours < 1) {
    return `${Math.max(0, Math.round(ageHours * 60))} minute(s) ago`;
  }

  return `${ageHours.toFixed(1)} hour(s) ago`;
}

function staticManifestSummaryCheck(manifest: Record<string, unknown>): ReadinessCheck {
  const exportedAt = typeof manifest.exportedAt === "string" ? new Date(manifest.exportedAt) : null;
  const exportedAtLabel = exportedAt && !Number.isNaN(exportedAt.getTime()) ? exportedAt.toISOString() : "";
  const exportedAtMs = exportedAt && !Number.isNaN(exportedAt.getTime()) ? exportedAt.getTime() : null;
  const files = Array.isArray(manifest.files) ? manifest.files.filter((file) => typeof file === "string").length : 0;
  const format = typeof manifest.format === "string" ? manifest.format : "unknown";
  const staticMode = manifest.staticExportMode === true ? "static-export mode" : "external-source mode";

  if (!exportedAtLabel || files === 0 || format !== "noteflare-static-export-v1.2") {
    return {
      key: "static-artifact-summary",
      label: "Static export artifact needs review",
      help: `Manifest format ${format}, exportedAt ${exportedAtLabel || "unreadable"}, ${files} file(s), ${staticMode}. Run check:static before publishing out-static.`,
      tone: "warning"
    };
  }

  if (exportedAtMs !== null) {
    const ageHours = (Date.now() - exportedAtMs) / 1000 / 60 / 60;

    if (ageHours < -0.1) {
      return {
        key: "static-artifact-summary",
        label: "Static export artifact timestamp is ahead",
        help: `Last export ${exportedAtLabel}; check the server clock before publishing out-static.`,
        tone: "warning"
      };
    }

    if (ageHours > staticArtifactFreshHours) {
      return {
        key: "static-artifact-summary",
        label: "Static export artifact is stale",
        help: `Last export ${exportedAtLabel} (${formatAgeHours(ageHours)}). Rerun check:static before publishing out-static.`,
        tone: "warning"
      };
    }
  }

  return {
    key: "static-artifact-summary",
    label: "Static export artifact fresh",
    help: `Last export ${exportedAtLabel}; manifest lists ${files} file(s), was built in ${staticMode}, and is within ${staticArtifactFreshHours} hours.`,
    tone: "success"
  };
}

function staticManifestOriginCheck(manifest: Record<string, unknown>): ReadinessCheck {
  const status = originReadiness(manifest.publicOrigin);
  const manifestOrigin = normalizeOriginValue(manifest.publicOrigin);
  const configuredRaw = envValue("NOTEFLARE_EXPORT_PUBLIC_URL");
  const configuredOrigin = normalizeOriginValue(configuredRaw);

  if (status === "ready") {
    if (configuredRaw && configuredOrigin && manifestOrigin !== configuredOrigin) {
      return {
        key: "static-artifact-origin",
        label: "Static artifact origin differs from env",
        help: `Last static manifest records publicOrigin=${manifestOrigin}, but NOTEFLARE_EXPORT_PUBLIC_URL is ${configuredOrigin}. Rerun check:static before publishing.`,
        tone: "warning"
      };
    }

    return {
      key: "static-artifact-origin",
      label: configuredOrigin ? "Static artifact origin matches env" : "Static artifact public origin recorded",
      help: configuredOrigin
        ? `Last static manifest publicOrigin matches NOTEFLARE_EXPORT_PUBLIC_URL=${configuredOrigin}.`
        : `Last static manifest records publicOrigin=${manifestOrigin}.`,
      tone: "success"
    };
  }

  if (status === "missing") {
    if (configuredRaw) {
      return {
        key: "static-artifact-origin",
        label: "Static artifact has no public origin",
        help: `NOTEFLARE_EXPORT_PUBLIC_URL is set to ${configuredRaw}, but the last static export was local-only. Rerun check:static before publishing out-static.`,
        tone: "warning"
      };
    }

    return {
      key: "static-artifact-origin",
      label: "Static artifact has no public origin",
      help: "The last static export was local-only. Set NOTEFLARE_EXPORT_PUBLIC_URL and rerun check:static before publishing out-static.",
      tone: "primary"
    };
  }

  return {
    key: "static-artifact-origin",
    label: "Static artifact public origin needs review",
    help:
      status === "invalid"
        ? "The last static manifest publicOrigin is not a valid URL origin."
        : "The last static manifest publicOrigin is local or non-HTTPS.",
    tone: "warning"
  };
}

function staticManifestWarningsCheck(manifest: Record<string, unknown>): ReadinessCheck {
  const value = manifest.warnings;

  if (!Array.isArray(value) || !value.every((warning) => typeof warning === "string")) {
    return {
      key: "static-artifact-warnings",
      label: "Static artifact warnings are unreadable",
      help: "The last static manifest should contain a warnings string array. Rerun check:static before publishing out-static.",
      tone: "warning"
    };
  }

  if (value.length > 0) {
    return {
      key: "static-artifact-warnings",
      label: `${value.length} static export warning${value.length === 1 ? "" : "s"}`,
      help: value[0],
      tone: "warning"
    };
  }

  return {
    key: "static-artifact-warnings",
    label: "Static artifact warnings clear",
    help: "The latest static manifest did not record export warnings.",
    tone: "success"
  };
}

export async function getStaticExportArtifactChecks(): Promise<ReadinessCheck[]> {
  const manifestPath = resolveDefaultStaticManifestPath();

  if (!manifestPath) {
    return [
      {
        key: "static-artifact-path",
        label: "Custom static export path not inspected",
        help: "The maintenance panel inspects the default out-static manifest. Run verify:static for the configured NOTEFLARE_STATIC_OUT_DIR before publishing.",
        tone: "primary"
      }
    ];
  }

  try {
    const manifestText = await readFile(manifestPath, "utf8");
    const manifest = JSON.parse(manifestText) as unknown;

    if (!isRecord(manifest)) {
      return [
        {
          key: "static-artifact-summary",
          label: "Static export manifest is invalid",
          help: "noteflare-static-manifest.json must be a JSON object. Rerun check:static before publishing out-static.",
          tone: "warning"
        }
      ];
    }

    return [staticManifestSummaryCheck(manifest), staticManifestOriginCheck(manifest), staticManifestWarningsCheck(manifest)];
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";

    if (code === "ENOENT") {
      return [
        {
          key: "static-artifact-summary",
          label: "No static export artifact found",
          help: "Run npx --yes pnpm@10.12.1 check:static to create out-static/noteflare-static-manifest.json before static publishing.",
          tone: "primary"
        }
      ];
    }

    return [
      {
        key: "static-artifact-summary",
        label: "Static export artifact is unreadable",
        help: "Could not read or parse out-static/noteflare-static-manifest.json. Rerun check:static before publishing out-static.",
        tone: "warning"
      }
    ];
  }
}

function siteUrlCheck(): ReadinessCheck {
  const value = envValue("NEXT_PUBLIC_SITE_URL");

  if (!value) {
    return {
      key: "site-url",
      label: "Public site URL missing",
      help: "Set NEXT_PUBLIC_SITE_URL before production so metadata, RSS, sitemap, and redirects use the final origin.",
      tone: "danger"
    };
  }

  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    if (local || url.protocol !== "https:") {
      return {
        key: "site-url",
        label: "Public site URL is not production-ready",
        help: "Use an https:// production origin instead of a local or non-HTTPS URL before release.",
        tone: "warning"
      };
    }
  } catch {
    return {
      key: "site-url",
      label: "Public site URL is invalid",
      help: "NEXT_PUBLIC_SITE_URL must be a complete URL such as https://example.com.",
      tone: "danger"
    };
  }

  return {
    key: "site-url",
    label: "Public site URL configured",
    help: "Metadata, RSS, sitemap, and redirects can use the configured production origin.",
    tone: "success"
  };
}

function staticExportPublicOriginCheck(): ReadinessCheck {
  const value = envValue("NOTEFLARE_EXPORT_PUBLIC_URL");

  if (!value) {
    return {
      key: "static-export-origin",
      label: "Static export public origin optional",
      help: "Set NOTEFLARE_EXPORT_PUBLIC_URL before publishing out-static so RSS and sitemap use the final static-site origin.",
      tone: "primary"
    };
  }

  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    if (local || url.protocol !== "https:") {
      return {
        key: "static-export-origin",
        label: "Static export origin is not production-ready",
        help: "Use an https:// production origin for NOTEFLARE_EXPORT_PUBLIC_URL before publishing the static artifact.",
        tone: "warning"
      };
    }
  } catch {
    return {
      key: "static-export-origin",
      label: "Static export origin is invalid",
      help: "NOTEFLARE_EXPORT_PUBLIC_URL must be a complete URL such as https://static.example.com.",
      tone: "warning"
    };
  }

  return {
    key: "static-export-origin",
    label: "Static export public origin configured",
    help: "Static exports can rewrite RSS, sitemap, and absolute site URLs to the configured public origin.",
    tone: "success"
  };
}

function hashSaltCheck(): ReadinessCheck {
  const value = envValue("NOTEFLARE_HASH_SALT");

  if (value.length < 24) {
    return {
      key: "hash-salt",
      label: "Hash salt needs production value",
      help: "Set NOTEFLARE_HASH_SALT to a long random value before accepting real comments or contact messages.",
      tone: "warning"
    };
  }

  return {
    key: "hash-salt",
    label: "Hash salt configured",
    help: "Privacy-preserving hashes will use the deployment-specific salt.",
    tone: "success"
  };
}

function turnstileCheck(settings: SiteSettings): ReadinessCheck {
  const siteKey = hasEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  const secret = hasEnv("TURNSTILE_SECRET_KEY");
  const protectsSurface =
    settings.turnstileEnabled &&
    (settings.turnstileProtectLogin || settings.turnstileProtectComments || settings.turnstileProtectContact);

  if (protectsSurface && (!siteKey || !secret)) {
    return {
      key: "turnstile",
      label: "Turnstile protection is missing env",
      help: "Configured protected surfaces need both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY.",
      tone: "danger"
    };
  }

  if (siteKey !== secret) {
    return {
      key: "turnstile",
      label: "Turnstile env is partially configured",
      help: "Set both Turnstile variables together, or clear both while protection is disabled.",
      tone: "warning"
    };
  }

  if (protectsSurface) {
    return {
      key: "turnstile",
      label: "Turnstile protection configured",
      help: "Enabled protected surfaces have both public and secret Turnstile keys available.",
      tone: "success"
    };
  }

  return {
    key: "turnstile",
    label: "Turnstile protection inactive",
    help: "No protected Turnstile scenario is active. This is acceptable if moderation remains manual.",
    tone: "primary"
  };
}

function usageProviderCheck(): ReadinessCheck {
  const vercelReady = hasEnv("VERCEL_API_TOKEN");
  const supabaseReady = hasEnv("SUPABASE_MANAGEMENT_TOKEN") && hasEnv("SUPABASE_PROJECT_REF");
  const supabasePartial = hasEnv("SUPABASE_MANAGEMENT_TOKEN") !== hasEnv("SUPABASE_PROJECT_REF");

  if (vercelReady && supabaseReady) {
    return {
      key: "usage-providers",
      label: "Usage provider APIs configured",
      help: "Vercel billing and Supabase Management API signals can refresh into usage snapshots.",
      tone: "success"
    };
  }

  if (supabasePartial) {
    return {
      key: "usage-providers",
      label: "Supabase usage API is partially configured",
      help: "Set both SUPABASE_MANAGEMENT_TOKEN and SUPABASE_PROJECT_REF to collect Supabase Management API metrics.",
      tone: "warning"
    };
  }

  return {
    key: "usage-providers",
    label: "Usage provider APIs optional",
    help: "Missing provider tokens degrade /admin/usage to SQL metrics, demo fallback, and manual guidance.",
    tone: vercelReady || supabaseReady ? "warning" : "primary"
  };
}

function usageLimitCheck(): ReadinessCheck {
  const hasJson = hasEnv(USAGE_LIMITS_JSON_ENV);
  const hasSpecific = Object.keys(process.env).some(
    (key) => key.startsWith("NOTEFLARE_USAGE_LIMIT_") && key !== USAGE_LIMITS_JSON_ENV
  );

  if (hasJson || hasSpecific) {
    return {
      key: "usage-limits",
      label: "Usage limit overrides configured",
      help: "/admin/usage can score provider metrics against deployment-specific limits.",
      tone: "success"
    };
  }

  return {
    key: "usage-limits",
    label: "Usage limits use snapshot defaults",
    help: "Set NOTEFLARE_USAGE_LIMITS_JSON or per-metric limit variables when vendor metrics arrive without limits.",
    tone: "primary"
  };
}

function externalAssetCheck(settings: SiteSettings): ReadinessCheck {
  if (!settings.cdnExternalAssetsEnabled || settings.cdnProvider === "local") {
    return {
      key: "external-assets",
      label: "External assets inactive",
      help: "Public pages use bundled/local assets only. This is the safest default for static export and domestic-access fallbacks.",
      tone: "primary"
    };
  }

  const configuredAssets = settings.cdnAssetMap.stylesheets.length + settings.cdnAssetMap.scripts.length;
  const resolvedAssets = resolveExternalAssets(settings);
  const resolvedCount = resolvedAssets.stylesheets.length + resolvedAssets.scripts.length;

  if (settings.cdnProvider === "custom" && settings.cdnAssetMap.allowedHosts.length === 0) {
    return {
      key: "external-assets",
      label: "Custom CDN has no allowed hosts",
      help: "Add at least one hostname in cdn.asset_map.allowedHosts or switch the provider back to local before release.",
      tone: "warning"
    };
  }

  if (configuredAssets === 0) {
    return {
      key: "external-assets",
      label: "External assets enabled with empty map",
      help: "Either add stylesheet/script URLs that pass provider rules, or disable external assets before release.",
      tone: "warning"
    };
  }

  if (resolvedCount === 0) {
    return {
      key: "external-assets",
      label: "External assets will all be skipped",
      help: "The public runtime resolver found no eligible CDN assets. Check HTTPS URLs, allowed hosts, credentials, latest-version paths, and SRI values.",
      tone: "warning"
    };
  }

  if (resolvedCount < configuredAssets) {
    return {
      key: "external-assets",
      label: "Some external assets will be skipped",
      help: `${resolvedCount} of ${configuredAssets} configured asset(s) pass the public runtime resolver. Review skipped URLs before release.`,
      tone: "warning"
    };
  }

  return {
    key: "external-assets",
    label: "External assets pass runtime rules",
    help: `${resolvedCount} configured CDN asset(s) can be injected by the public runtime resolver.`,
    tone: "success"
  };
}

export function getProductionReadinessChecks(settings: SiteSettings): ReadinessCheck[] {
  return [
    {
      key: "supabase-public",
      label: hasSupabasePublicEnv() ? "Supabase public env configured" : "Supabase public env missing",
      help: hasSupabasePublicEnv()
        ? "Browser and middleware clients can initialize Supabase auth."
        : "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before production login.",
      tone: hasSupabasePublicEnv() ? "success" : "danger"
    },
    {
      key: "supabase-service",
      label: hasSupabaseServiceEnv() ? "Supabase service env configured" : "Supabase service env missing",
      help: hasSupabaseServiceEnv()
        ? "Admin reads and writes can use the service-role client."
        : "Set SUPABASE_SERVICE_ROLE_KEY before production admin writes, imports, cleanup, and usage refresh.",
      tone: hasSupabaseServiceEnv() ? "success" : "danger"
    },
    siteUrlCheck(),
    staticExportPublicOriginCheck(),
    {
      key: "demo-admin",
      label: process.env.NOTEFLARE_DEMO_ADMIN === "1" ? "Demo admin bypass enabled" : "Demo admin bypass disabled",
      help:
        process.env.NOTEFLARE_DEMO_ADMIN === "1"
          ? "Disable NOTEFLARE_DEMO_ADMIN before production."
          : "Protected admin routes require normal Supabase admin authorization.",
      tone: process.env.NOTEFLARE_DEMO_ADMIN === "1" ? "danger" : "success"
    },
    hashSaltCheck(),
    turnstileCheck(settings),
    externalAssetCheck(settings),
    usageProviderCheck(),
    usageLimitCheck()
  ];
}

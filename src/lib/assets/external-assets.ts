import type { CdnScriptAsset, CdnStylesheetAsset, SiteSettings } from "@/lib/types";
import {
  cdnAllowedHosts,
  normalizeCdnCrossOrigin,
  normalizeCdnDataAttributes,
  normalizeCdnIntegrity,
  normalizeCdnScriptStrategy,
  normalizeCdnUrl
} from "@/lib/assets/cdn-rules";

type ResolvedStylesheetAsset = Required<Pick<CdnStylesheetAsset, "id" | "href">> &
  Pick<CdnStylesheetAsset, "integrity" | "media" | "crossOrigin">;

type ResolvedScriptAsset = Required<Pick<CdnScriptAsset, "id" | "src" | "strategy">> &
  Pick<CdnScriptAsset, "integrity" | "crossOrigin"> & {
    dataAttributes: Record<string, string>;
  };

export type ResolvedExternalAssets = {
  stylesheets: ResolvedStylesheetAsset[];
  scripts: ResolvedScriptAsset[];
};

function stableAssetId(prefix: string, url: string, index: number) {
  const slug = url
    .replace(/^https:\/\//, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .toLowerCase();

  return `noteflare-${prefix}-${slug || index}`;
}

export function resolveExternalAssets(settings: SiteSettings): ResolvedExternalAssets {
  if (!settings.cdnExternalAssetsEnabled || settings.cdnProvider === "local") {
    return { stylesheets: [], scripts: [] };
  }

  const allowedHosts = cdnAllowedHosts(settings.cdnProvider, settings.cdnAssetMap);

  if (allowedHosts.size === 0) {
    return { stylesheets: [], scripts: [] };
  }

  const stylesheets = settings.cdnAssetMap.stylesheets.flatMap((asset, index): ResolvedStylesheetAsset[] => {
    const href = normalizeCdnUrl(asset.href, allowedHosts);

    if (!href) {
      return [];
    }

    const integrity = normalizeCdnIntegrity(asset.integrity);

    return [
      {
        id: asset.id?.trim() || stableAssetId("style", href, index),
        href,
        integrity,
        media: asset.media?.trim() || undefined,
        crossOrigin: normalizeCdnCrossOrigin(asset.crossOrigin, integrity)
      }
    ];
  });

  const scripts = settings.cdnAssetMap.scripts.flatMap((asset, index): ResolvedScriptAsset[] => {
    const src = normalizeCdnUrl(asset.src, allowedHosts);

    if (!src) {
      return [];
    }

    const integrity = normalizeCdnIntegrity(asset.integrity);

    return [
      {
        id: asset.id?.trim() || stableAssetId("script", src, index),
        src,
        integrity,
        strategy: normalizeCdnScriptStrategy(asset.strategy),
        crossOrigin: normalizeCdnCrossOrigin(asset.crossOrigin, integrity),
        dataAttributes: normalizeCdnDataAttributes(asset.data)
      }
    ];
  });

  return { stylesheets, scripts };
}

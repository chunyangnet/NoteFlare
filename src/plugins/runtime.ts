import { getPublicPluginState } from "@/lib/data/repository";

export type CodeHighlightRuntimeOptions = {
  theme: string;
  lineNumbers: boolean;
  copyButton: boolean;
};

export type SeoRuntimeOptions = {
  openGraph: boolean;
  twitterCard: boolean;
  jsonLdArticle: boolean;
  completenessHints: boolean;
};

function booleanConfig(config: Record<string, unknown>, key: string, fallback: boolean) {
  const value = config[key];
  return typeof value === "boolean" ? value : fallback;
}

function stringConfig(config: Record<string, unknown>, key: string, fallback: string) {
  const value = config[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

export async function getCodeHighlightRuntimeOptions(): Promise<CodeHighlightRuntimeOptions | null> {
  const plugin = await getPublicPluginState("noteflare-code-highlight");

  if (!plugin?.enabled || !plugin.permissions.includes("post.render")) {
    return null;
  }

  return {
    theme: stringConfig(plugin.configJson, "theme", "github-light"),
    lineNumbers: booleanConfig(plugin.configJson, "lineNumbers", false),
    copyButton: booleanConfig(plugin.configJson, "copyButton", true)
  };
}

export async function getSeoRuntimeOptions(): Promise<SeoRuntimeOptions | null> {
  const plugin = await getPublicPluginState("noteflare-seo");

  if (!plugin?.enabled || !plugin.permissions.includes("site.head")) {
    return null;
  }

  return {
    openGraph: booleanConfig(plugin.configJson, "openGraph", true),
    twitterCard: booleanConfig(plugin.configJson, "twitterCard", true),
    jsonLdArticle: booleanConfig(plugin.configJson, "jsonLdArticle", true),
    completenessHints: booleanConfig(plugin.configJson, "completenessHints", true)
  };
}

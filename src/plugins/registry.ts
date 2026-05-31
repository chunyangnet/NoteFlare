import { codeHighlightPlugin } from "@/plugins/builtin/code-highlight";
import { seoPlugin } from "@/plugins/builtin/seo";
import type { BuiltinPlugin } from "@/plugins/types";

export const builtinPlugins = [seoPlugin, codeHighlightPlugin] as const;

export function getPluginById(pluginId: string) {
  return builtinPlugins.find((plugin) => plugin.id === pluginId) ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizePluginConfig(plugin: BuiltinPlugin, config: unknown) {
  const input = isRecord(config) ? config : {};

  return Object.fromEntries(
    Object.entries(plugin.configSchema).map(([key, fallback]) => {
      const value = input[key];
      return [key, typeof value === typeof fallback ? value : fallback];
    })
  );
}

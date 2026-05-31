export type PluginPermission =
  | "site.head"
  | "post.render"
  | "editor.preview"
  | "sitemap.collect"
  | "rss.collect";

export type BuiltinPlugin = {
  id: string;
  name: string;
  description: string;
  enabledByDefault: boolean;
  permissions: PluginPermission[];
  configSchema: Record<string, unknown>;
};

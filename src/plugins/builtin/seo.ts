import type { BuiltinPlugin } from "@/plugins/types";

export const seoPlugin: BuiltinPlugin = {
  id: "noteflare-seo",
  name: "SEO Assistant",
  description: "Adds metadata fields, canonical hints, Open Graph data, and JSON-LD article support.",
  enabledByDefault: true,
  permissions: ["site.head", "sitemap.collect", "rss.collect"],
  configSchema: {
    openGraph: true,
    twitterCard: true,
    jsonLdArticle: true,
    completenessHints: true
  }
};

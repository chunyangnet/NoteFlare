import { getPublishedPosts, getSiteSettings } from "@/lib/data/repository";
import { absoluteUrl } from "@/lib/utils";

export const revalidate = 300;

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const [settings, posts] = await Promise.all([getSiteSettings(), getPublishedPosts()]);
  const items = posts
    .map(
      (post) => `<item>
  <title>${escapeXml(post.title)}</title>
  <link>${absoluteUrl(`/posts/${post.slug}`)}</link>
  <guid>${absoluteUrl(`/posts/${post.slug}`)}</guid>
  <description>${escapeXml(post.excerpt)}</description>
  <pubDate>${new Date(post.publishedAt ?? post.createdAt).toUTCString()}</pubDate>
</item>`
    )
    .join("\n");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
<channel>
  <title>${escapeXml(settings.title)}</title>
  <link>${absoluteUrl("/")}</link>
  <description>${escapeXml(settings.description)}</description>
  ${items}
</channel>
</rss>`,
    {
      headers: {
        "content-type": "application/rss+xml; charset=utf-8"
      }
    }
  );
}

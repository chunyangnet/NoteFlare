import { getCategories, getPublishedPosts, getTags } from "@/lib/data/repository";
import { absoluteUrl } from "@/lib/utils";

export const revalidate = 300;

export async function GET() {
  const [posts, categories, tags] = await Promise.all([getPublishedPosts(), getCategories(), getTags()]);
  const staticPaths = ["", "/archive", "/search", "/about", "/contact", "/links"];
  const urls = [
    ...staticPaths.map((path) => absoluteUrl(path || "/")),
    ...posts.map((post) => absoluteUrl(`/posts/${post.slug}`)),
    ...categories.map((category) => absoluteUrl(`/categories/${category.slug}`)),
    ...tags.map((tag) => absoluteUrl(`/tags/${tag.slug}`))
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8" ?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>`,
    {
      headers: {
        "content-type": "application/xml; charset=utf-8"
      }
    }
  );
}

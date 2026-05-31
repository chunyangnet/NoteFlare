import { absoluteUrl } from "@/lib/utils";

export const revalidate = 300;

export async function GET() {
  return new Response(
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /api",
      `Sitemap: ${absoluteUrl("/sitemap.xml")}`,
      ""
    ].join("\n"),
    {
      headers: {
        "content-type": "text/plain; charset=utf-8"
      }
    }
  );
}

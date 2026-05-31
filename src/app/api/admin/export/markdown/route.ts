import { postsToPortableMarkdown } from "@/import-export/portable";
import { getAdminPosts } from "@/lib/admin/repository";
import { requireAdmin } from "@/lib/auth/require-admin";

export async function GET() {
  await requireAdmin();

  const posts = await getAdminPosts();
  const exportedAt = new Date().toISOString();

  return new Response(postsToPortableMarkdown(posts), {
    headers: {
      "content-disposition": `attachment; filename="noteflare-posts-${exportedAt.slice(0, 10)}.md"`,
      "content-type": "text/markdown; charset=utf-8"
    }
  });
}

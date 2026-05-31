import { NextResponse } from "next/server";
import { getAdminComments, getAdminPosts } from "@/lib/admin/repository";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getCategories, getTags } from "@/lib/data/repository";

export async function GET() {
  await requireAdmin();

  const [posts, comments, categories, tags] = await Promise.all([
    getAdminPosts(),
    getAdminComments(),
    getCategories(),
    getTags()
  ]);

  const exportedAt = new Date().toISOString();
  const payload = {
    format: "noteflare-json-v1",
    exportedAt,
    posts,
    categories,
    tags,
    comments
  };

  return NextResponse.json(payload, {
    headers: {
      "content-disposition": `attachment; filename="noteflare-export-${exportedAt.slice(0, 10)}.json"`
    }
  });
}

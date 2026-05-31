import { NextResponse } from "next/server";
import { z } from "zod";
import { renderMarkdown } from "@/content/markdown";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getCodeHighlightRuntimeOptions } from "@/plugins/runtime";

const previewSchema = z.object({
  markdown: z.string().max(200_000).default("")
});

export async function POST(request: Request) {
  await requireAdmin();

  const parsed = previewSchema.safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Invalid preview payload." }, { status: 400 });
  }

  const codeHighlight = await getCodeHighlightRuntimeOptions();
  const html = await renderMarkdown(parsed.data.markdown, { codeHighlight });

  return NextResponse.json({ ok: true, html });
}

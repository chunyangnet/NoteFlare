import { notFound } from "next/navigation";
import { renderMarkdown } from "@/content/markdown";
import { getPageBySlug } from "@/lib/data/repository";
import { getCodeHighlightRuntimeOptions } from "@/plugins/runtime";

export default async function AboutPage() {
  const page = await getPageBySlug("about");

  if (!page) {
    notFound();
  }

  const codeHighlight = await getCodeHighlightRuntimeOptions();
  const html = await renderMarkdown(page.contentMd, { codeHighlight });

  return (
    <section className="nf-shell mt-10 max-w-3xl">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">About</p>
      <h1 className="mt-2 text-4xl font-black">{page.title}</h1>
      <p className="mt-3 text-lg leading-8 text-[var(--nf-text-muted)]">{page.excerpt}</p>
      <div className="nf-prose mt-8" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}

import { importJsonAction, importMarkdownAction } from "@/lib/admin/actions";

const markdownExample = `---
title: "Imported Markdown Draft"
slug: "imported-markdown-draft"
excerpt: "A draft created from portable Markdown."
type: "post"
---

# Imported Markdown Draft

Write or paste Markdown here. The importer stores it as a draft.`;

const jsonExample = `{
  "posts": [
    {
      "title": "Imported JSON Draft",
      "slug": "imported-json-draft",
      "excerpt": "A draft created from portable JSON.",
      "contentMd": "# Imported JSON Draft\\n\\nWrite portable content here.",
      "type": "post",
      "allowComments": true
    }
  ]
}`;

export default function AdminImportPage() {
  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Import / Export</p>
        <h1 className="mt-1 text-3xl font-black">Portable content</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <form action={importMarkdownAction} className="nf-card grid gap-4 p-5">
          <h2 className="font-black">Markdown import</h2>
          <p className="text-sm text-[var(--nf-text-muted)]">
            Paste Markdown with optional front matter. It will be stored as a draft.
          </p>
          <input name="returnTo" type="hidden" value="/admin/import" />
          <textarea className="nf-field min-h-80 font-mono text-xs" defaultValue={markdownExample} name="markdown" />
          <button className="nf-button nf-button-primary w-fit" type="submit">
            Import Markdown draft
          </button>
        </form>
        <form action={importJsonAction} className="nf-card grid gap-4 p-5">
          <h2 className="font-black">JSON import</h2>
          <p className="text-sm text-[var(--nf-text-muted)]">
            Import one post, an array, or an object with `posts` and `pages` arrays.
          </p>
          <input name="returnTo" type="hidden" value="/admin/import" />
          <textarea className="nf-field min-h-80 font-mono text-xs" defaultValue={jsonExample} name="json" />
          <button className="nf-button nf-button-primary w-fit" type="submit">
            Import JSON drafts
          </button>
        </form>
      </div>
      <div className="nf-card p-5">
        <h2 className="font-black">Content export</h2>
        <p className="mt-2 text-sm text-[var(--nf-text-muted)]">
          Admin-only export endpoints include posts, categories, tags, and comments for backup.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="nf-button nf-button-secondary" href="/api/admin/export/json">
            Download JSON
          </a>
          <a className="nf-button nf-button-secondary" href="/api/admin/export/markdown">
            Download Markdown
          </a>
        </div>
      </div>
      <div className="nf-card p-5">
        <h2 className="font-black">Static site export</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--nf-text-muted)]">
          v1.2 exports a read-only public static site. It builds with `NOTEFLARE_STATIC_EXPORT=1`, writes HTML, RSS,
          sitemap, and local Next.js assets into `out-static`, then verifies the generated folder before publishing.
        </p>
        <div className="mt-4 rounded-[var(--nf-radius-md)] bg-[var(--nf-surface-muted)] p-4 font-mono text-xs leading-6 text-[var(--nf-text-muted)]">
          npx --yes pnpm@10.12.1 check:static
        </div>
        <p className="mt-3 text-xs font-semibold text-[var(--nf-text-muted)]">
          Optional environment: `NOTEFLARE_EXPORT_PUBLIC_URL`, `NOTEFLARE_STATIC_OUT_DIR`, `NOTEFLARE_EXPORT_PORT`,
          and `NOTEFLARE_EXPORT_SOURCE_URL`.
        </p>
      </div>
    </section>
  );
}

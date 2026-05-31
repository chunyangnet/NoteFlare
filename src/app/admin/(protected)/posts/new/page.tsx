import { SeoCompletenessPanel } from "@/components/admin/SeoCompletenessPanel";
import { MarkdownEditor } from "@/editor/MarkdownEditor";
import { savePostAction } from "@/lib/admin/actions";
import { getAdminCategories, getAdminTags } from "@/lib/admin/repository";
import { getSeoRuntimeOptions } from "@/plugins/runtime";

const starter = `# Untitled draft

Start in Markdown. The editor surface is wired for CodeMirror and will share the same preview pipeline as public articles.
`;

export default async function NewPostPage() {
  const [categories, tags, seo] = await Promise.all([getAdminCategories(), getAdminTags(), getSeoRuntimeOptions()]);

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Editor</p>
        <h1 className="mt-1 text-3xl font-black">New draft</h1>
      </div>
      <form action={savePostAction} className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <input name="returnTo" type="hidden" value="/admin/posts/new" />
        <div className="overflow-hidden rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white">
          <input
            className="w-full border-b border-[var(--nf-border)] px-5 py-4 text-2xl font-black outline-none"
            name="title"
            placeholder="Title"
            required
          />
          <MarkdownEditor name="contentMd" storageKey="noteflare:new-post" value={starter} />
        </div>
        <aside className="grid content-start gap-4">
          <section className="nf-card p-5">
            <h2 className="font-black">Status</h2>
            <p className="mt-2 text-sm text-[var(--nf-text-muted)]">
              Save drafts without touching the public site, or publish and trigger public page revalidation.
            </p>
            <button className="nf-button nf-button-secondary mt-4 w-full" name="status" type="submit" value="draft">
              Save draft
            </button>
            <button className="nf-button nf-button-primary mt-3 w-full" name="status" type="submit" value="published">
              Publish
            </button>
            <button className="nf-button nf-button-secondary mt-3 w-full" name="status" type="submit" value="private">
              Save private
            </button>
          </section>
          <section className="nf-card p-5">
            <h2 className="font-black">Post details</h2>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Type
              <select className="nf-field" defaultValue="post" name="type">
                <option value="post">Post</option>
                <option value="page">Page</option>
                <option value="note">Note</option>
              </select>
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Slug
              <input className="nf-field" name="slug" placeholder="auto-generated-from-title" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Category
              <select className="nf-field" name="categoryId">
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-4 grid gap-2 text-sm font-bold">
              Tags
              <div className="flex flex-wrap gap-2">
                {tags.length === 0 ? (
                  <span className="text-sm font-semibold text-[var(--nf-text-muted)]">No tags yet.</span>
                ) : (
                  tags.map((tag) => (
                    <label
                      className="inline-flex min-h-8 items-center gap-2 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white px-2 text-xs font-bold"
                      key={tag.id}
                    >
                      <input name="tagIds" type="checkbox" value={tag.id} />
                      {tag.name}
                    </label>
                  ))
                )}
              </div>
            </div>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Excerpt
              <textarea className="nf-field min-h-24" name="excerpt" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Cover URL
              <input className="nf-field" name="coverUrl" placeholder="https://..." />
            </label>
            <label className="mt-4 flex items-center gap-2 text-sm font-bold">
              <input defaultChecked name="allowComments" type="checkbox" />
              Allow comments
            </label>
          </section>
          <section className="nf-card p-5">
            <h2 className="font-black">SEO</h2>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              SEO title
              <input className="nf-field" name="seoTitle" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              SEO description
              <textarea className="nf-field min-h-24" name="seoDescription" />
            </label>
            {seo?.completenessHints ? (
              <SeoCompletenessPanel
                post={{
                  contentMd: starter
                }}
              />
            ) : null}
          </section>
        </aside>
      </form>
    </section>
  );
}

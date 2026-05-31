import { notFound } from "next/navigation";
import { SeoCompletenessPanel } from "@/components/admin/SeoCompletenessPanel";
import { MarkdownEditor } from "@/editor/MarkdownEditor";
import { savePostAction } from "@/lib/admin/actions";
import { getAdminCategories, getAdminPostById, getAdminTags } from "@/lib/admin/repository";
import { getSeoRuntimeOptions } from "@/plugins/runtime";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditPostPage({ params }: Props) {
  const { id } = await params;
  const [post, categories, tags, seo] = await Promise.all([
    getAdminPostById(id),
    getAdminCategories(),
    getAdminTags(),
    getSeoRuntimeOptions()
  ]);

  if (!post) {
    notFound();
  }

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Editor</p>
        <h1 className="mt-1 text-3xl font-black">{post.title}</h1>
      </div>
      <form action={savePostAction} className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <input name="id" type="hidden" value={post.id} />
        <input name="returnTo" type="hidden" value={`/admin/posts/${post.id}`} />
        <div className="overflow-hidden rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white">
          <input
            className="w-full border-b border-[var(--nf-border)] px-5 py-4 text-2xl font-black outline-none"
            defaultValue={post.title}
            name="title"
            required
          />
          <MarkdownEditor name="contentMd" storageKey={`noteflare:post:${post.id}`} value={post.contentMd} />
        </div>
        <aside className="grid content-start gap-4">
          <section className="nf-card p-5">
            <h2 className="font-black">Publish controls</h2>
            <p className="mt-2 text-sm text-[var(--nf-text-muted)]">Status: {post.status}</p>
            <button className="nf-button nf-button-secondary mt-4 w-full" name="status" type="submit" value="draft">
              Save changes
            </button>
            <button className="nf-button nf-button-primary mt-3 w-full" name="status" type="submit" value="published">
              Publish
            </button>
            <button className="nf-button nf-button-secondary mt-3 w-full" name="status" type="submit" value="private">
              Save private
            </button>
            <button className="nf-button border-red-200 bg-red-50 text-red-700 mt-3 w-full" name="status" type="submit" value="trash">
              Move to trash
            </button>
          </section>
          <section className="nf-card p-5">
            <h2 className="font-black">Post details</h2>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Type
              <select className="nf-field" defaultValue={post.type} name="type">
                <option value="post">Post</option>
                <option value="page">Page</option>
                <option value="note">Note</option>
              </select>
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Slug
              <input className="nf-field" defaultValue={post.slug} name="slug" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Category
              <select className="nf-field" defaultValue={post.category?.id ?? ""} name="categoryId">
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
                      <input
                        defaultChecked={post.tags.some((postTag) => postTag.id === tag.id)}
                        name="tagIds"
                        type="checkbox"
                        value={tag.id}
                      />
                      {tag.name}
                    </label>
                  ))
                )}
              </div>
            </div>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Excerpt
              <textarea className="nf-field min-h-24" defaultValue={post.excerpt} name="excerpt" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              Cover URL
              <input className="nf-field" defaultValue={post.coverUrl ?? ""} name="coverUrl" />
            </label>
            <label className="mt-4 flex items-center gap-2 text-sm font-bold">
              <input defaultChecked={post.allowComments} name="allowComments" type="checkbox" />
              Allow comments
            </label>
          </section>
          <section className="nf-card p-5">
            <h2 className="font-black">SEO</h2>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              SEO title
              <input className="nf-field" defaultValue={post.seoTitle ?? ""} name="seoTitle" />
            </label>
            <label className="mt-4 grid gap-2 text-sm font-bold">
              SEO description
              <textarea className="nf-field min-h-24" defaultValue={post.seoDescription ?? ""} name="seoDescription" />
            </label>
            {seo?.completenessHints ? <SeoCompletenessPanel post={post} /> : null}
          </section>
        </aside>
      </form>
    </section>
  );
}

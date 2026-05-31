import {
  deleteCategoryAction,
  deleteTagAction,
  upsertCategoryAction,
  upsertTagAction
} from "@/lib/admin/actions";
import { getAdminCategories, getAdminTags } from "@/lib/admin/repository";

export default async function AdminTaxonomyPage() {
  const [categories, tags] = await Promise.all([getAdminCategories(), getAdminTags()]);

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Taxonomy</p>
        <h1 className="mt-1 text-3xl font-black">Categories and tags</h1>
        <p className="mt-2 text-sm text-[var(--nf-text-muted)]">
          Keep content structure small and deliberate. Slugs are generated from names when left blank.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="grid content-start gap-4">
          <form action={upsertCategoryAction} className="nf-card grid gap-4 p-5">
            <input name="returnTo" type="hidden" value="/admin/taxonomy" />
            <h2 className="font-black">New category</h2>
            <label className="grid gap-2 text-sm font-bold">
              Name
              <input className="nf-field" name="name" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Slug
              <input className="nf-field" name="slug" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Description
              <textarea className="nf-field min-h-24" name="description" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Sort order
              <input className="nf-field" defaultValue={0} min={0} name="sortOrder" type="number" />
            </label>
            <button className="nf-button nf-button-primary w-fit" type="submit">
              Save category
            </button>
          </form>
          <div className="grid gap-3">
            {categories.map((category) => (
              <article className="nf-card grid gap-4 p-4" key={category.id}>
                <form action={upsertCategoryAction} className="grid gap-3">
                  <input name="id" type="hidden" value={category.id} />
                  <input name="returnTo" type="hidden" value="/admin/taxonomy" />
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="grid gap-2 text-sm font-bold">
                      Name
                      <input className="nf-field" defaultValue={category.name} name="name" required />
                    </label>
                    <label className="grid gap-2 text-sm font-bold">
                      Slug
                      <input className="nf-field" defaultValue={category.slug} name="slug" />
                    </label>
                  </div>
                  <label className="grid gap-2 text-sm font-bold">
                    Description
                    <textarea className="nf-field min-h-20" defaultValue={category.description ?? ""} name="description" />
                  </label>
                  <label className="grid gap-2 text-sm font-bold">
                    Sort order
                    <input className="nf-field" defaultValue={category.sortOrder} min={0} name="sortOrder" type="number" />
                  </label>
                  <button className="nf-button nf-button-secondary w-fit" type="submit">
                    Update
                  </button>
                </form>
                <form action={deleteCategoryAction}>
                  <input name="id" type="hidden" value={category.id} />
                  <input name="returnTo" type="hidden" value="/admin/taxonomy" />
                  <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
                    Delete category
                  </button>
                </form>
              </article>
            ))}
          </div>
        </section>
        <section className="grid content-start gap-4">
          <form action={upsertTagAction} className="nf-card grid gap-4 p-5">
            <input name="returnTo" type="hidden" value="/admin/taxonomy" />
            <h2 className="font-black">New tag</h2>
            <label className="grid gap-2 text-sm font-bold">
              Name
              <input className="nf-field" name="name" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Slug
              <input className="nf-field" name="slug" />
            </label>
            <button className="nf-button nf-button-primary w-fit" type="submit">
              Save tag
            </button>
          </form>
          <div className="grid gap-3">
            {tags.map((tag) => (
              <article className="nf-card grid gap-4 p-4" key={tag.id}>
                <form action={upsertTagAction} className="grid gap-3">
                  <input name="id" type="hidden" value={tag.id} />
                  <input name="returnTo" type="hidden" value="/admin/taxonomy" />
                  <label className="grid gap-2 text-sm font-bold">
                    Name
                    <input className="nf-field" defaultValue={tag.name} name="name" required />
                  </label>
                  <label className="grid gap-2 text-sm font-bold">
                    Slug
                    <input className="nf-field" defaultValue={tag.slug} name="slug" />
                  </label>
                  <button className="nf-button nf-button-secondary w-fit" type="submit">
                    Update
                  </button>
                </form>
                <form action={deleteTagAction}>
                  <input name="id" type="hidden" value={tag.id} />
                  <input name="returnTo" type="hidden" value="/admin/taxonomy" />
                  <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
                    Delete tag
                  </button>
                </form>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}

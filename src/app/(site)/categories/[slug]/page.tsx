import { notFound } from "next/navigation";
import { PostCard } from "@/theme/components/PostCard";
import { getCategories, getCategoryBySlug, getPostsByCategory } from "@/lib/data/repository";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((category) => ({ slug: category.slug }));
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const [category, posts] = await Promise.all([getCategoryBySlug(slug), getPostsByCategory(slug)]);

  if (!category) {
    notFound();
  }

  return (
    <section className="nf-shell mt-10">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Category</p>
      <h1 className="mt-2 text-4xl font-black">{category.name}</h1>
      <p className="mt-3 max-w-2xl text-[var(--nf-text-muted)]">{category.description}</p>
      <div className="mt-8 grid gap-5">
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8">
            No published posts in this category yet.
          </div>
        )}
      </div>
    </section>
  );
}

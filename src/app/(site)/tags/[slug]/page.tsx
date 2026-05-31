import { notFound } from "next/navigation";
import { PostCard } from "@/theme/components/PostCard";
import { getPostsByTag, getTagBySlug, getTags } from "@/lib/data/repository";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const tags = await getTags();
  return tags.map((tag) => ({ slug: tag.slug }));
}

export default async function TagPage({ params }: Props) {
  const { slug } = await params;
  const [tag, posts] = await Promise.all([getTagBySlug(slug), getPostsByTag(slug)]);

  if (!tag) {
    notFound();
  }

  return (
    <section className="nf-shell mt-10">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Tag</p>
      <h1 className="mt-2 text-4xl font-black">#{tag.name}</h1>
      <div className="mt-8 grid gap-5">
        {posts.length > 0 ? (
          posts.map((post) => <PostCard key={post.id} post={post} />)
        ) : (
          <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8">
            No published posts with this tag yet.
          </div>
        )}
      </div>
    </section>
  );
}

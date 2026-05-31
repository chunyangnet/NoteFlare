import Link from "next/link";
import { getPublishedPosts } from "@/lib/data/repository";
import { formatDate } from "@/lib/utils";

export default async function ArchivePage() {
  const posts = await getPublishedPosts();

  return (
    <section className="nf-shell mt-10 max-w-4xl">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Archive</p>
      <h1 className="mt-2 text-4xl font-black">All published posts</h1>
      <div className="mt-8 divide-y divide-[var(--nf-border)] rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white">
        {posts.map((post) => (
          <Link
            className="grid gap-2 p-5 hover:bg-[var(--nf-surface-muted)] md:grid-cols-[140px_1fr]"
            href={`/posts/${post.slug}`}
            key={post.id}
          >
            <time className="text-sm font-bold text-[var(--nf-text-muted)]">{formatDate(post.publishedAt)}</time>
            <span className="font-black">{post.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

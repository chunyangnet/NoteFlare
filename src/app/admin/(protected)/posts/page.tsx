import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getAdminPosts } from "@/lib/admin/repository";
import { formatDate } from "@/lib/utils";

export default async function AdminPostsPage() {
  const posts = await getAdminPosts();

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Posts</p>
          <h1 className="mt-1 text-3xl font-black">Content library</h1>
        </div>
        <Link className="nf-button nf-button-primary" href="/admin/posts/new">
          New post
        </Link>
      </div>
      <div className="overflow-hidden rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white">
        {posts.length === 0 ? (
          <div className="p-6 text-sm text-[var(--nf-text-muted)]">No posts yet.</div>
        ) : (
          posts.map((post) => (
            <Link
              className="grid gap-3 border-b border-[var(--nf-border)] p-4 last:border-b-0 hover:bg-[var(--nf-surface-muted)] md:grid-cols-[1fr_120px_120px]"
              href={`/admin/posts/${post.id}`}
              key={post.id}
            >
              <span>
                <span className="block font-black">{post.title}</span>
                <span className="text-sm text-[var(--nf-text-muted)]">/{post.slug}</span>
              </span>
              <span>
                <Badge tone={post.status === "published" ? "success" : "warning"}>{post.status}</Badge>
              </span>
              <span className="text-sm font-bold text-[var(--nf-text-muted)]">{formatDate(post.publishedAt)}</span>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}

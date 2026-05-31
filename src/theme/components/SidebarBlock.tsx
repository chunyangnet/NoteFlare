import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getPopularPosts, getRecentComments, getSiteSettings, getTags } from "@/lib/data/repository";

export async function SidebarBlock() {
  const [settings, popularPosts, tags, recentComments] = await Promise.all([
    getSiteSettings(),
    getPopularPosts(),
    getTags(),
    getRecentComments()
  ]);

  return (
    <aside className="grid content-start gap-4">
      {settings.announcementEnabled ? (
        <section className="nf-card p-5">
          <Badge tone="warning">Announcement</Badge>
          <p className="mt-3 text-sm leading-6 text-[var(--nf-text-muted)]">{settings.announcementContent}</p>
        </section>
      ) : null}

      <section className="nf-card p-5">
        <h2 className="text-sm font-black uppercase tracking-wide text-[var(--nf-text-muted)]">Popular</h2>
        <div className="mt-4 grid gap-3">
          {popularPosts.map((post, index) => (
            <Link className="group grid grid-cols-[28px_1fr] gap-3" href={`/posts/${post.slug}`} key={post.id}>
              <span className="grid h-7 w-7 place-items-center rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)] text-xs font-black text-[var(--nf-primary)]">
                {index + 1}
              </span>
              <span className="text-sm font-bold leading-5 group-hover:text-[var(--nf-primary)]">{post.title}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-sm font-black uppercase tracking-wide text-[var(--nf-text-muted)]">Tags</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Link
              className="rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white px-2.5 py-1.5 text-xs font-bold text-[var(--nf-text-muted)] hover:border-[var(--nf-primary)] hover:text-[var(--nf-primary)]"
              href={`/tags/${tag.slug}`}
              key={tag.id}
            >
              #{tag.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="nf-card p-5">
        <h2 className="text-sm font-black uppercase tracking-wide text-[var(--nf-text-muted)]">Latest Comments</h2>
        <div className="mt-4 grid gap-3">
          {recentComments.map((comment) => (
            <p className="text-sm leading-6 text-[var(--nf-text-muted)]" key={comment.id}>
              <span className="font-black text-[var(--nf-text)]">{comment.authorName}</span>: {comment.content}
            </p>
          ))}
        </div>
      </section>
    </aside>
  );
}

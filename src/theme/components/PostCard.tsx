import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

export function PostCard({ post, priority = false }: { post: Post; priority?: boolean }) {
  return (
    <article className="group grid gap-4 rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-[var(--nf-surface)] p-3 shadow-[var(--nf-shadow-soft)] md:grid-cols-[220px_1fr]">
      <Link
        className="relative aspect-[16/10] overflow-hidden rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)]"
        href={`/posts/${post.slug}`}
      >
        {post.coverUrl ? (
          <Image
            alt=""
            className="object-cover transition duration-300 group-hover:scale-105"
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, 220px"
            src={post.coverUrl}
          />
        ) : (
          <div className="grid h-full place-items-center text-sm font-black text-[var(--nf-text-muted)]">
            {post.category?.name ?? "Post"}
          </div>
        )}
      </Link>
      <div className="flex min-w-0 flex-col justify-between gap-4 py-1">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {post.category ? <Badge tone="primary">{post.category.name}</Badge> : null}
            <span className="text-xs font-bold text-[var(--nf-text-muted)]">{formatDate(post.publishedAt)}</span>
          </div>
          <h2 className="text-balance text-xl font-black leading-tight">
            <Link className="hover:text-[var(--nf-primary)]" href={`/posts/${post.slug}`}>
              {post.title}
            </Link>
          </h2>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--nf-text-muted)]">{post.excerpt}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((tag) => (
              <Link
                className="rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)] px-2 py-1 text-xs font-bold text-[var(--nf-text-muted)] hover:text-[var(--nf-text)]"
                href={`/tags/${tag.slug}`}
                key={tag.id}
              >
                #{tag.name}
              </Link>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--nf-text-muted)]">
            <MessageCircle size={14} />
            {post.commentCount}
          </span>
        </div>
      </div>
    </article>
  );
}

import Image from "next/image";
import Link from "next/link";
import { Clock, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { estimateReadingMinutes, formatDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

export function ArticleLayout({
  post,
  html,
  children
}: {
  post: Post;
  html: string;
  children?: React.ReactNode;
}) {
  return (
    <article className="nf-shell mt-8">
      <header className="mx-auto max-w-4xl text-center">
        <div className="flex flex-wrap justify-center gap-2">
          {post.category ? (
            <Link href={`/categories/${post.category.slug}`}>
              <Badge tone="primary">{post.category.name}</Badge>
            </Link>
          ) : null}
          <Badge>{formatDate(post.publishedAt)}</Badge>
        </div>
        <h1 className="mt-5 text-balance text-4xl font-black leading-tight md:text-6xl">{post.title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-[var(--nf-text-muted)]">{post.excerpt}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm font-bold text-[var(--nf-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={16} />
            {estimateReadingMinutes(post.contentMd)} min read
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle size={16} />
            {post.commentCount} comments
          </span>
        </div>
      </header>

      {post.coverUrl ? (
        <div className="relative mt-8 aspect-[16/7] overflow-hidden rounded-[var(--nf-radius-md)] bg-[var(--nf-surface-muted)] shadow-[var(--nf-shadow-soft)]">
          <Image alt="" className="object-cover" fill priority sizes="min(1180px, 100vw)" src={post.coverUrl} />
        </div>
      ) : null}

      <div className="mx-auto mt-10 max-w-3xl">
        <div className="nf-prose" dangerouslySetInnerHTML={{ __html: html }} />
        {post.tags.length > 0 ? (
          <div className="mt-10 flex flex-wrap gap-2 border-t border-[var(--nf-border)] pt-6">
            {post.tags.map((tag) => (
              <Link
                className="rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)] px-3 py-2 text-sm font-bold text-[var(--nf-text-muted)] hover:text-[var(--nf-primary)]"
                href={`/tags/${tag.slug}`}
                key={tag.id}
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        ) : null}
        {children}
      </div>
    </article>
  );
}

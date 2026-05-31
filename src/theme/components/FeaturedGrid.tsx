import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

export function FeaturedGrid({ posts }: { posts: Post[] }) {
  if (posts.length === 0) {
    return (
      <section className="nf-shell mt-8 rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-[var(--nf-surface)] p-8 text-center">
        <p className="text-sm font-bold uppercase tracking-wide text-[var(--nf-primary)]">No featured posts yet</p>
        <h1 className="mt-2 text-3xl font-black">Publish a first article to light up the portal.</h1>
      </section>
    );
  }

  const [lead, ...rest] = posts;

  return (
    <section className="nf-shell mt-8 grid gap-4 lg:grid-cols-[1.35fr_0.9fr]">
      <Link
        className="group relative min-h-[420px] overflow-hidden rounded-[var(--nf-radius-md)] bg-[#14201c] text-white shadow-[var(--nf-shadow-soft)]"
        href={`/posts/${lead.slug}`}
      >
        {lead.coverUrl ? (
          <Image
            alt=""
            className="object-cover opacity-72 transition duration-500 group-hover:scale-105"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 680px"
            src={lead.coverUrl}
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {lead.category ? <Badge tone="primary">{lead.category.name}</Badge> : null}
            <span className="text-xs font-bold text-white/75">{formatDate(lead.publishedAt)}</span>
          </div>
          <h1 className="max-w-3xl text-balance text-3xl font-black leading-tight md:text-5xl">{lead.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/78 md:text-base">{lead.excerpt}</p>
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-black">
            Read story <ArrowUpRight size={17} />
          </span>
        </div>
      </Link>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
        {rest.map((post) => (
          <Link
            className="group grid min-h-[200px] grid-cols-[0.9fr_1fr] overflow-hidden rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-[var(--nf-surface)] shadow-[var(--nf-shadow-soft)]"
            href={`/posts/${post.slug}`}
            key={post.id}
          >
            <div className="relative bg-[var(--nf-surface-muted)]">
              {post.coverUrl ? (
                <Image
                  alt=""
                  className="object-cover transition duration-300 group-hover:scale-105"
                  fill
                  sizes="(max-width: 1024px) 45vw, 220px"
                  src={post.coverUrl}
                />
              ) : null}
            </div>
            <div className="flex flex-col justify-between p-4">
              <div>
                {post.category ? <Badge tone="primary">{post.category.name}</Badge> : null}
                <h2 className="mt-3 text-lg font-black leading-tight group-hover:text-[var(--nf-primary)]">
                  {post.title}
                </h2>
              </div>
              <span className="text-xs font-bold text-[var(--nf-text-muted)]">{formatDate(post.publishedAt)}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

type SearchItem = {
  title: string;
  slug: string;
  excerpt: string;
  tags: string[];
  category: string | null;
  publishedAt?: string | null;
};

export function SearchClient({ index }: { index: SearchItem[] }) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!normalized) {
      return index;
    }

    return index.filter((item) => {
      const haystack = [item.title, item.excerpt, item.category, ...item.tags].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(normalized);
    });
  }, [index, normalized]);

  return (
    <div className="mt-8">
      <label className="grid gap-2 text-sm font-bold">
        Search published posts
        <span className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--nf-text-muted)]" size={18} />
          <Input className="pl-10" onChange={(event) => setQuery(event.target.value)} placeholder="Try Markdown, free tier, theme..." value={query} />
        </span>
      </label>

      <div className="mt-6 grid gap-3">
        {results.length === 0 ? (
          <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-6 text-sm text-[var(--nf-text-muted)]">
            No matches. Try a title, category, or tag.
          </div>
        ) : (
          results.map((item) => (
            <Link
              className="rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white p-5 hover:border-[var(--nf-primary)]"
              href={`/posts/${item.slug}`}
              key={item.slug}
            >
              <h2 className="text-lg font-black">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--nf-text-muted)]">{item.excerpt}</p>
              <p className="mt-3 text-xs font-bold text-[var(--nf-text-muted)]">{item.tags.map((tag) => `#${tag}`).join(" ")}</p>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

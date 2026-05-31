import { SearchClient } from "@/app/(site)/search/SearchClient";
import { buildStaticSearchIndex } from "@/content/search-index";

export default async function SearchPage() {
  const index = await buildStaticSearchIndex();

  return (
    <section className="nf-shell mt-10 max-w-4xl">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Static search</p>
      <h1 className="mt-2 text-4xl font-black">Search without hitting the database</h1>
      <p className="mt-3 text-[var(--nf-text-muted)]">
        The MVP search index is generated from published content and runs in the browser.
      </p>
      <SearchClient index={index} />
    </section>
  );
}

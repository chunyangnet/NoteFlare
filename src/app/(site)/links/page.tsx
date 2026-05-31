import Link from "next/link";
import { ArrowUpRight, Hash, Mail, Navigation2, Phone, Rss } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getSiteSettings } from "@/lib/data/repository";
import { isStaticExportMode } from "@/lib/env";

export const revalidate = 300;

type LinkSource = "navigation" | "footer";

type DirectoryLink = {
  href: string;
  label: string;
  sources: LinkSource[];
};

function visibleConfiguredLinks(links: Array<{ href: string; label: string }>) {
  if (!isStaticExportMode()) {
    return links;
  }

  return links.filter((link) => !link.href.startsWith("/admin"));
}

function mergeLinks(...groups: Array<{ links: Array<{ href: string; label: string }>; source: LinkSource }>) {
  const merged = new Map<string, DirectoryLink>();

  for (const group of groups) {
    for (const link of visibleConfiguredLinks(group.links)) {
      const key = link.href;
      const existing = merged.get(key);

      if (existing) {
        existing.sources = [...new Set([...existing.sources, group.source])];
        continue;
      }

      merged.set(key, {
        href: link.href,
        label: link.label,
        sources: [group.source]
      });
    }
  }

  return [...merged.values()];
}

function linkKind(href: string) {
  if (href.startsWith("#")) {
    return { icon: Hash, label: "Jump", tone: "primary" as const };
  }

  if (href.startsWith("mailto:")) {
    return { icon: Mail, label: "Email", tone: "success" as const };
  }

  if (href.startsWith("tel:")) {
    return { icon: Phone, label: "Phone", tone: "success" as const };
  }

  if (href.endsWith(".xml")) {
    return { icon: Rss, label: "Feed", tone: "warning" as const };
  }

  if (href.startsWith("/")) {
    return { icon: Navigation2, label: "Site", tone: "primary" as const };
  }

  return { icon: ArrowUpRight, label: "External", tone: "neutral" as const };
}

function sourceLabel(sources: LinkSource[]) {
  return sources.length > 1 ? "Navigation + footer" : sources[0] === "navigation" ? "Navigation" : "Footer";
}

function DirectoryCard({ item }: { item: DirectoryLink }) {
  const kind = linkKind(item.href);
  const Icon = kind.icon;
  const isExternal = !item.href.startsWith("/") && !item.href.startsWith("#");
  const opensNewTab = item.href.startsWith("http://") || item.href.startsWith("https://");
  const content = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--nf-radius-sm)] bg-[var(--nf-primary-soft)] text-[var(--nf-primary)]">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-black">{item.label}</span>
        <span className="mt-1 block truncate text-sm font-semibold text-[var(--nf-text-muted)]">{item.href}</span>
      </span>
      <span className="hidden shrink-0 sm:block">
        <Badge tone={kind.tone}>{kind.label}</Badge>
      </span>
    </>
  );

  const className =
    "nf-card group flex min-h-24 items-center gap-4 p-4 transition duration-160 hover:-translate-y-0.5 hover:border-[var(--nf-primary)]";

  if (isExternal) {
    return (
      <a className={className} href={item.href} rel={opensNewTab ? "noopener noreferrer" : undefined} target={opensNewTab ? "_blank" : undefined}>
        {content}
      </a>
    );
  }

  return (
    <Link className={className} href={item.href}>
      {content}
    </Link>
  );
}

function SourceRail({ links }: { links: DirectoryLink[] }) {
  if (links.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2">
      {links.map((item) => (
        <div
          className="flex min-h-10 items-center justify-between gap-3 border-b border-[var(--nf-border)] py-2 text-sm"
          key={`${item.href}-source`}
        >
          <span className="min-w-0 truncate font-bold">{item.label}</span>
          <span className="shrink-0 text-xs font-black uppercase text-[var(--nf-text-muted)]">
            {sourceLabel(item.sources)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default async function LinksPage() {
  const settings = await getSiteSettings();
  const links = mergeLinks(
    { links: settings.navigation, source: "navigation" },
    { links: settings.footerLinks, source: "footer" }
  );

  return (
    <section className="nf-shell mt-10 grid gap-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
        <div>
          <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Links</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-black leading-tight md:text-5xl">Friendly links</h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--nf-text-muted)]">
            A compact directory for the public paths, feeds, and contact routes connected to {settings.title}.
          </p>
        </div>
        <div className="border-l-4 border-[var(--nf-accent)] bg-white px-5 py-4 shadow-[var(--nf-shadow-soft)]">
          <p className="text-3xl font-black">{links.length}</p>
          <p className="mt-1 text-sm font-bold text-[var(--nf-text-muted)]">configured destination{links.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {links.length === 0 ? (
        <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8 text-center">
          <h2 className="text-xl font-black">No public links yet</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--nf-text-muted)]">
            Saved navigation and footer links will appear here after they pass the public link rules.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-3 sm:grid-cols-2">
            {links.map((item) => (
              <DirectoryCard item={item} key={item.href} />
            ))}
          </div>
          <aside className="h-fit border-t-4 border-[var(--nf-primary)] bg-[var(--nf-surface-muted)] p-5">
            <h2 className="text-base font-black">Directory index</h2>
            <SourceRail links={links} />
          </aside>
        </div>
      )}
    </section>
  );
}

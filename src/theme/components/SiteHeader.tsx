import Link from "next/link";
import { Rss, Search, ShieldCheck } from "lucide-react";
import { getSiteSettings } from "@/lib/data/repository";
import { isStaticExportMode } from "@/lib/env";

export async function SiteHeader() {
  const settings = await getSiteSettings();
  const staticExport = isStaticExportMode();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--nf-border)] bg-[rgb(247_248_245/0.9)] backdrop-blur">
      <div className="nf-shell flex min-h-16 items-center justify-between gap-4">
        <Link aria-label="NoteFlare home" className="flex items-center gap-3" href="/">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--nf-radius-sm)] bg-[var(--nf-text)] text-sm font-black text-white">
            NF
          </span>
          <span>
            <span className="block text-base font-black leading-tight">{settings.title}</span>
            <span className="hidden text-xs font-semibold text-[var(--nf-text-muted)] sm:block">
              Free-tier friendly CMS
            </span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {settings.navigation.map((item) => (
            <Link
              className="rounded-[var(--nf-radius-sm)] px-3 py-2 text-sm font-bold text-[var(--nf-text-muted)] hover:bg-white hover:text-[var(--nf-text)]"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            aria-label="Search"
            className="nf-button nf-button-secondary h-10 w-10 p-0"
            href="/search"
            title="Search"
          >
            <Search size={18} />
          </Link>
          <Link
            aria-label="RSS"
            className="nf-button nf-button-secondary hidden h-10 w-10 p-0 sm:inline-flex"
            href="/rss.xml"
            title="RSS"
          >
            <Rss size={18} />
          </Link>
          {!staticExport ? (
            <Link className="nf-button nf-button-primary hidden sm:inline-flex" href="/admin">
              <ShieldCheck size={17} />
              Admin
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}

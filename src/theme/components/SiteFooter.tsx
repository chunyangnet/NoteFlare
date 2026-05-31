import Link from "next/link";
import { getSiteSettings } from "@/lib/data/repository";
import { isStaticExportMode } from "@/lib/env";

export async function SiteFooter() {
  const settings = await getSiteSettings();
  const links = isStaticExportMode()
    ? settings.footerLinks.filter((link) => !link.href.startsWith("/admin"))
    : settings.footerLinks;

  return (
    <footer className="mt-16 border-t border-[var(--nf-border)] bg-[var(--nf-surface)]">
      <div className="nf-shell flex flex-col gap-5 py-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-black">{settings.title}</p>
          <p className="mt-1 max-w-2xl text-sm text-[var(--nf-text-muted)]">{settings.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {links.map((link) => (
            <Link
              className="rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] px-3 py-2 text-sm font-bold text-[var(--nf-text-muted)] hover:text-[var(--nf-text)]"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}

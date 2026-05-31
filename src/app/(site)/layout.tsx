import { SiteFooter } from "@/theme/components/SiteFooter";
import { SiteHeader } from "@/theme/components/SiteHeader";
import { getSiteSettings } from "@/lib/data/repository";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();

  if (settings.maintenanceEnabled) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <section className="max-w-xl rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white p-8 text-center shadow-[var(--nf-shadow-soft)]">
          <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Maintenance</p>
          <h1 className="mt-3 text-3xl font-black">We will be back soon</h1>
          <p className="mt-4 leading-7 text-[var(--nf-text-muted)]">{settings.maintenanceMessage}</p>
        </section>
      </main>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="nf-main">{children}</main>
      <SiteFooter />
    </>
  );
}

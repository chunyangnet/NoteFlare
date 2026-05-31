import { UsagePanel } from "@/components/admin/UsagePanel";

export default function AdminUsagePage() {
  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Usage</p>
        <h1 className="mt-1 text-3xl font-black">Vercel and Supabase health</h1>
        <p className="mt-2 text-sm text-[var(--nf-text-muted)]">
          Provider tokens are optional. Missing API access should show setup guidance instead of breaking the admin dashboard.
        </p>
      </div>
      <UsagePanel />
    </section>
  );
}

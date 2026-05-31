import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ProductionReadinessPanel } from "@/components/admin/ProductionReadinessPanel";
import { cleanupMaintenanceAction, deleteUnusedMediaAction } from "@/lib/admin/actions";
import { getAdminMaintenanceStats, getAdminSiteSettings } from "@/lib/admin/repository";
import { getProductionReadinessChecks, getStaticExportArtifactChecks } from "@/lib/admin/readiness";

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const cleanupTasks = [
  {
    label: "Spam and trash comments",
    task: "comments",
    description: "Deletes comments already marked as spam or trash."
  },
  {
    label: "Archived and spam messages",
    task: "messages",
    description: "Deletes contact messages that were archived or marked spam."
  },
  {
    label: "Old audit logs",
    task: "audit_logs",
    description: "Deletes audit logs older than the retention window."
  },
  {
    label: "Old usage snapshots",
    task: "usage_snapshots",
    description: "Deletes cached usage snapshots older than the retention window."
  },
  {
    label: "Run all database cleanup",
    task: "all",
    description: "Runs every database cleanup task above."
  }
] as const;

export default async function AdminMaintenancePage() {
  const retentionDays = 30;
  const [stats, settings, staticArtifactChecks] = await Promise.all([
    getAdminMaintenanceStats(retentionDays),
    getAdminSiteSettings(),
    getStaticExportArtifactChecks()
  ]);
  const readinessChecks = [...getProductionReadinessChecks(settings), ...staticArtifactChecks];
  const statCards = [
    { label: "Spam/trash comments", value: stats.staleComments },
    { label: "Archived/spam messages", value: stats.staleMessages },
    { label: "Old audit logs", value: stats.oldAuditLogs },
    { label: "Old usage snapshots", value: stats.oldUsageSnapshots },
    { label: "Unused media records", value: stats.orphanedMedia },
    { label: "Tracked media size", value: formatBytes(stats.totalMediaBytes) }
  ];

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Maintenance</p>
          <h1 className="mt-1 text-3xl font-black">Cleanup and backup controls</h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--nf-text-muted)]">
            Keep the site portable and comfortably inside free-tier limits with explicit cleanup, export, and maintenance-mode controls.
          </p>
        </div>
        <Badge tone={stats.source === "database" ? "success" : "warning"}>
          {stats.source === "database" ? "database" : "demo fallback"}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {statCards.map((item) => (
          <div className="nf-card p-5" key={item.label}>
            <p className="text-xs font-black uppercase tracking-wide text-[var(--nf-primary)]">{item.label}</p>
            <p className="mt-3 text-3xl font-black">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <section className="grid gap-3">
          {cleanupTasks.map((item) => (
            <form action={cleanupMaintenanceAction} className="nf-card flex flex-wrap items-center justify-between gap-4 p-5" key={item.task}>
              <div>
                <h2 className="font-black">{item.label}</h2>
                <p className="mt-1 text-sm text-[var(--nf-text-muted)]">{item.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input name="returnTo" type="hidden" value="/admin/maintenance" />
                <input name="task" type="hidden" value={item.task} />
                <label className="flex items-center gap-2 text-sm font-bold">
                  Retain days
                  <input className="nf-field w-24" defaultValue={retentionDays} min={1} name="retentionDays" type="number" />
                </label>
                <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
                  Run cleanup
                </button>
              </div>
            </form>
          ))}
          <form action={deleteUnusedMediaAction} className="nf-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h2 className="font-black">Unused media files</h2>
              <p className="mt-1 text-sm text-[var(--nf-text-muted)]">
                Deletes media records and storage objects that are not referenced by covers or Markdown content.
              </p>
            </div>
            <input name="returnTo" type="hidden" value="/admin/maintenance" />
            <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
              Delete unused media
            </button>
          </form>
        </section>

        <aside className="grid content-start gap-4">
          <ProductionReadinessPanel checks={readinessChecks} />
          <section className="nf-card grid gap-3 p-5">
            <h2 className="font-black">Backups</h2>
            <p className="text-sm leading-6 text-[var(--nf-text-muted)]">
              Export before large cleanup runs. JSON includes posts, categories, tags, and comments; Markdown is designed for portable article backups.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className="nf-button nf-button-secondary" href="/api/admin/export/json">
                JSON export
              </Link>
              <Link className="nf-button nf-button-secondary" href="/api/admin/export/markdown">
                Markdown export
              </Link>
            </div>
          </section>
          <section className="nf-card grid gap-3 p-5">
            <h2 className="font-black">Maintenance mode</h2>
            <p className="text-sm leading-6 text-[var(--nf-text-muted)]">
              Public routes can show a quiet maintenance notice while the admin area remains available.
            </p>
            <Link className="nf-button nf-button-secondary w-fit" href="/admin/settings/maintenance">
              Open settings
            </Link>
          </section>
          <section className="nf-card grid gap-3 p-5">
            <h2 className="font-black">Static degradation</h2>
            <p className="text-sm leading-6 text-[var(--nf-text-muted)]">
              Public content uses cached reads and demo fallback during local setup. Keep exports fresh for recovery when Supabase is unavailable.
            </p>
            <Link className="nf-button nf-button-secondary w-fit" href="/admin/usage">
              Usage health
            </Link>
          </section>
        </aside>
      </div>
    </section>
  );
}

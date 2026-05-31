import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { getUsageSnapshots, healthLabel, metricHealth, providerHealth, recommendedActions } from "@/lib/usage/health";
import { percent } from "@/lib/utils";
import type { UsageProvider, UsageSnapshot } from "@/lib/types";

function sourceLabel(snapshot: UsageSnapshot) {
  return snapshot.source.toUpperCase();
}

function limitLabel(snapshot: UsageSnapshot) {
  if (snapshot.limitSource === "env") {
    return "ENV limit";
  }

  if (snapshot.limitValue !== null) {
    return "Snapshot limit";
  }

  return "No limit";
}

export async function UsagePanel({ provider }: { provider?: UsageProvider }) {
  const snapshots = await getUsageSnapshots(provider);
  const grouped = snapshots.reduce<Record<string, UsageSnapshot[]>>((acc, snapshot) => {
    acc[snapshot.provider] ??= [];
    acc[snapshot.provider].push(snapshot);
    return acc;
  }, {});

  return (
    <div className="grid gap-4">
      <form action="/api/admin/usage/refresh?force=1" className="nf-card flex flex-wrap items-center justify-between gap-3 p-4" method="post">
        <div>
          <p className="text-sm font-black">Refresh usage snapshots</p>
          <p className="text-xs font-semibold text-[var(--nf-text-muted)]">
            Supabase SQL metrics are cached in `usage_snapshots`; environment limit overrides can make provider metrics scoreable.
          </p>
        </div>
        <button className="nf-button nf-button-primary" type="submit">
          Refresh now
        </button>
      </form>
      <div className="grid gap-4 lg:grid-cols-2">
        {Object.entries(grouped).map(([key, items]) => {
          const health = providerHealth(items);

          return (
            <section className="nf-card p-5" key={key}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-[var(--nf-primary)]">{key}</p>
                  <h2 className="mt-1 text-xl font-black">{healthLabel(health)} usage posture</h2>
                </div>
                <Badge tone={health === "green" ? "success" : health === "red" ? "danger" : "warning"}>
                  {healthLabel(health)}
                </Badge>
              </div>
              <div className="mt-5 grid gap-4">
                {items.map((snapshot) => {
                  const value = percent(snapshot.usedValue, snapshot.limitValue);
                  const metric = metricHealth(snapshot);

                  return (
                    <div className="grid gap-2" key={snapshot.id}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="text-sm font-black">{snapshot.metricLabel}</span>
                          {snapshot.limitEnvKey ? (
                            <span className="mt-1 block text-xs font-semibold text-[var(--nf-text-muted)]">
                              Limit override: {snapshot.limitEnvKey}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 text-right">
                          <Badge tone={snapshot.limitSource === "env" ? "primary" : snapshot.limitValue === null ? "warning" : "neutral"}>
                            {limitLabel(snapshot)}
                          </Badge>
                          <span className="text-xs font-bold text-[var(--nf-text-muted)]">
                            {snapshot.usedValue}
                            {snapshot.limitValue ? ` / ${snapshot.limitValue}` : ""} {snapshot.unit} · {sourceLabel(snapshot)}
                          </span>
                        </div>
                      </div>
                      <ProgressBar
                        tone={
                          metric === "green"
                            ? "success"
                            : metric === "red"
                              ? "danger"
                              : metric === "unknown"
                                ? "primary"
                                : "warning"
                        }
                        value={value}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 rounded-[var(--nf-radius-md)] bg-[var(--nf-surface-muted)] p-4">
                <p className="text-sm font-black">Suggested actions</p>
                <ul className="mt-2 grid gap-1 text-sm text-[var(--nf-text-muted)]">
                  {recommendedActions(items).map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

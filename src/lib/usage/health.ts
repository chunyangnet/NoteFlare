import { demoUsageSnapshots } from "@/lib/data/demo-data";
import { readUsageSnapshots } from "@/lib/usage/collector";
import { percent } from "@/lib/utils";
import type { UsageHealth, UsageProvider, UsageSnapshot } from "@/lib/types";

export function metricHealth(snapshot: UsageSnapshot): UsageHealth {
  const ratio = percent(snapshot.usedValue, snapshot.limitValue);

  if (ratio === null) {
    return "unknown";
  }

  if (ratio >= 90) {
    return "red";
  }

  if (ratio >= 80) {
    return "orange";
  }

  if (ratio >= 60) {
    return "yellow";
  }

  return "green";
}

export function providerHealth(snapshots: UsageSnapshot[]): UsageHealth {
  const ordered: UsageHealth[] = ["red", "orange", "yellow", "green", "unknown"];

  return snapshots.reduce<UsageHealth>((current, snapshot) => {
    const next = metricHealth(snapshot);
    return ordered.indexOf(next) < ordered.indexOf(current) ? next : current;
  }, "unknown");
}

export function healthLabel(health: UsageHealth) {
  const labels: Record<UsageHealth, string> = {
    green: "Safe",
    yellow: "Watch",
    orange: "Pressure",
    red: "Critical",
    unknown: "Unknown"
  };

  return labels[health];
}

export function recommendedActions(snapshots: UsageSnapshot[]) {
  const actions = new Set<string>();

  for (const snapshot of snapshots) {
    const ratio = percent(snapshot.usedValue, snapshot.limitValue);

    if (ratio === null || ratio < 60) {
      continue;
    }

    if (snapshot.metricKey.includes("storage")) {
      actions.add("Compress images and remove unused media.");
    }

    if (snapshot.metricKey.includes("database")) {
      actions.add("Clean spam, trash, and old audit logs.");
    }

    if (snapshot.metricKey.includes("transfer") || snapshot.metricKey.includes("function")) {
      actions.add("Increase ISR cache windows and avoid live statistics scripts.");
    }
  }

  if (actions.size === 0) {
    actions.add("Current metrics are comfortably below configured limits.");
  }

  return Array.from(actions);
}

export async function getUsageSnapshots(provider?: UsageProvider) {
  const snapshots = await readUsageSnapshots(provider);

  return snapshots.length > 0
    ? snapshots
    : demoUsageSnapshots.filter((snapshot) => (provider ? snapshot.provider === provider : true));
}

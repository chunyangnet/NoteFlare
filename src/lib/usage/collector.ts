import { demoUsageSnapshots } from "@/lib/data/demo-data";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { applyUsageLimitOverride, usageLimitOverride } from "@/lib/usage/limits";
import type { UsageProvider, UsageSnapshot, UsageSource } from "@/lib/types";

type UsageSnapshotRow = {
  id: string;
  provider: UsageProvider;
  metric_key: string;
  metric_label: string;
  used_value: number | string;
  limit_value: number | string | null;
  unit: string;
  source: UsageSource;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
};

type SupabaseUsageMetricRow = {
  metric_key: string;
  metric_label: string;
  used_value: number | string;
  limit_value: number | string | null;
  unit: string;
  raw_json: Record<string, unknown> | null;
  source: UsageSource;
};

type UsageInsertRow = {
  provider: UsageProvider;
  metric_key: string;
  metric_label: string;
  used_value: number;
  limit_value: number | null;
  unit: string;
  raw_json: Record<string, unknown>;
  source: UsageSource;
};

type RefreshResult = {
  ok: boolean;
  inserted: number;
  message: string;
  snapshots: UsageSnapshot[];
};

function numeric(value: number | string | null) {
  if (value === null) {
    return null;
  }

  return typeof value === "number" ? value : Number(value);
}

function startOfRangeIso(days = 30) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function nowIso() {
  return new Date().toISOString();
}

function recordValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }

  return 0;
}

function manualSnapshot(provider: UsageProvider, metricKey: string, label: string, message: string): UsageInsertRow {
  return {
    provider,
    metric_key: metricKey,
    metric_label: label,
    used_value: 0,
    limit_value: null,
    unit: "status",
    raw_json: {
      message,
      source: "noteflare-fallback"
    },
    source: "manual"
  };
}

function mapSnapshot(row: UsageSnapshotRow): UsageSnapshot {
  return {
    id: row.id,
    provider: row.provider,
    metricKey: row.metric_key,
    metricLabel: row.metric_label,
    usedValue: numeric(row.used_value) ?? 0,
    limitValue: numeric(row.limit_value),
    unit: row.unit,
    source: row.source,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    createdAt: row.created_at
  };
}

function withLimitOverrides(rows: UsageInsertRow[]) {
  return rows.map((row) => {
    const override = usageLimitOverride({
      provider: row.provider,
      metricKey: row.metric_key
    });

    if (!override) {
      return row;
    }

    return {
      ...row,
      limit_value: override.limitValue,
      raw_json: {
        ...row.raw_json,
        limit_override: {
          env_key: override.envKey,
          previous_limit_value: row.limit_value
        }
      }
    };
  });
}

function fallbackSnapshots(provider?: UsageProvider) {
  return demoUsageSnapshots
    .filter((snapshot) => (provider ? snapshot.provider === provider : true))
    .map(applyUsageLimitOverride);
}

async function collectVercelUsageRows(): Promise<UsageInsertRow[]> {
  const token = process.env.VERCEL_API_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;
  const teamSlug = process.env.VERCEL_TEAM_SLUG;

  if (!token) {
    return [
      manualSnapshot(
        "vercel",
        "vercel_dashboard_required",
        "Vercel dashboard required",
        "Set VERCEL_API_TOKEN to collect Vercel billing charges through the API."
      )
    ];
  }

  try {
    const url = new URL("https://api.vercel.com/v1/billing/charges");
    url.searchParams.set("from", startOfRangeIso(30));
    url.searchParams.set("to", nowIso());

    if (teamId) {
      url.searchParams.set("teamId", teamId);
    }

    if (teamSlug) {
      url.searchParams.set("slug", teamSlug);
    }

    const response = await fetch(url, {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/jsonl, application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      return [
        manualSnapshot(
          "vercel",
          "vercel_api_unavailable",
          "Vercel API unavailable",
          `Vercel billing endpoint returned ${response.status}. Check token role and team settings.`
        )
      ];
    }

    const body = await response.text();
    const lines = body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const charges = lines.flatMap((line) => {
      try {
        return [JSON.parse(line) as Record<string, unknown>];
      } catch {
        return [];
      }
    });
    const total = charges.reduce(
      (sum, charge) => sum + recordValue(charge, ["BilledCost", "billedCost", "billed_cost", "EffectiveCost", "effectiveCost"]),
      0
    );

    return [
      {
        provider: "vercel",
        metric_key: "billing_charges_30d",
        metric_label: "Billing charges, last 30 days",
        used_value: Number(total.toFixed(4)),
        limit_value: null,
        unit: "USD",
        raw_json: {
          endpoint: "/v1/billing/charges",
          from: startOfRangeIso(30),
          to: nowIso(),
          charge_count: charges.length
        },
        source: "api"
      }
    ];
  } catch (error) {
    return [
      manualSnapshot(
        "vercel",
        "vercel_api_error",
        "Vercel API error",
        error instanceof Error ? error.message : "Could not read Vercel billing charges."
      )
    ];
  }
}

function sumSupabaseUsageCounts(items: unknown[]) {
  type UsageTotals = {
    rest: number;
    auth: number;
    realtime: number;
    storage: number;
  };

  return items.reduce<UsageTotals>(
    (total, item) => {
      if (!item || typeof item !== "object") {
        return total;
      }

      const record = item as Record<string, unknown>;

      return {
        rest: total.rest + recordValue(record, ["total_rest_requests", "rest", "rest_requests"]),
        auth: total.auth + recordValue(record, ["total_auth_requests", "auth", "auth_requests"]),
        realtime: total.realtime + recordValue(record, ["total_realtime_requests", "realtime", "realtime_requests"]),
        storage: total.storage + recordValue(record, ["total_storage_requests", "storage", "storage_requests"])
      };
    },
    { rest: 0, auth: 0, realtime: 0, storage: 0 }
  );
}

async function collectSupabaseManagementRows(): Promise<UsageInsertRow[]> {
  const token = process.env.SUPABASE_MANAGEMENT_TOKEN;
  const ref = process.env.SUPABASE_PROJECT_REF;

  if (!token || !ref) {
    return [
      manualSnapshot(
        "supabase",
        "supabase_management_required",
        "Supabase dashboard required",
        "Set SUPABASE_MANAGEMENT_TOKEN and SUPABASE_PROJECT_REF to collect Management API usage."
      )
    ];
  }

  try {
    const response = await fetch(
      `https://api.supabase.com/v1/projects/${encodeURIComponent(ref)}/analytics/endpoints/usage.api-counts`,
      {
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/json"
        },
        cache: "no-store"
      }
    );

    if (!response.ok) {
      return [
        manualSnapshot(
          "supabase",
          "supabase_management_unavailable",
          "Supabase Management API unavailable",
          `Supabase Management API returned ${response.status}. Check token permissions.`
        )
      ];
    }

    const payload = (await response.json()) as { result?: unknown[] };
    const counts = sumSupabaseUsageCounts(Array.isArray(payload.result) ? payload.result : []);

    return [
      {
        provider: "supabase",
        metric_key: "api_requests_rest",
        metric_label: "REST API requests",
        used_value: counts.rest,
        limit_value: null,
        unit: "requests",
        raw_json: { endpoint: "usage.api-counts" },
        source: "api"
      },
      {
        provider: "supabase",
        metric_key: "api_requests_auth",
        metric_label: "Auth API requests",
        used_value: counts.auth,
        limit_value: null,
        unit: "requests",
        raw_json: { endpoint: "usage.api-counts" },
        source: "api"
      },
      {
        provider: "supabase",
        metric_key: "api_requests_storage",
        metric_label: "Storage API requests",
        used_value: counts.storage,
        limit_value: null,
        unit: "requests",
        raw_json: { endpoint: "usage.api-counts" },
        source: "api"
      }
    ];
  } catch (error) {
    return [
      manualSnapshot(
        "supabase",
        "supabase_management_error",
        "Supabase Management API error",
        error instanceof Error ? error.message : "Could not read Supabase Management API usage."
      )
    ];
  }
}

export async function readUsageSnapshots(provider?: UsageProvider) {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return fallbackSnapshots(provider);
  }

  try {
    let query = supabase
      .from("usage_snapshots")
      .select(
        "id,provider,metric_key,metric_label,used_value,limit_value,unit,source,period_start,period_end,created_at"
      )
      .order("created_at", { ascending: false })
      .limit(48);

    if (provider) {
      query = query.eq("provider", provider);
    }

    const { data, error } = await query;

    if (error || !data || data.length === 0) {
      return fallbackSnapshots(provider);
    }

    const latestByMetric = new Map<string, UsageSnapshot>();

    for (const row of data as UsageSnapshotRow[]) {
      const snapshot = mapSnapshot(row);
      const key = `${snapshot.provider}:${snapshot.metricKey}`;

      if (!latestByMetric.has(key)) {
        latestByMetric.set(key, snapshot);
      }
    }

    return Array.from(latestByMetric.values()).map(applyUsageLimitOverride);
  } catch {
    return fallbackSnapshots(provider);
  }
}

async function readLatestSnapshotAge(provider: UsageProvider) {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("usage_snapshots")
    .select("created_at")
    .eq("provider", provider)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.created_at) {
    return null;
  }

  return Date.now() - Number(new Date(data.created_at));
}

export async function refreshUsageSnapshots(force = false): Promise<RefreshResult> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return {
      ok: false,
      inserted: 0,
      message: "Supabase service role environment variables are not configured.",
      snapshots: await readUsageSnapshots()
    };
  }

  const age = await readLatestSnapshotAge("supabase");

  if (!force && age !== null && age < 60 * 60 * 1000) {
    return {
      ok: true,
      inserted: 0,
      message: "Using cached usage snapshots from the last hour.",
      snapshots: await readUsageSnapshots()
    };
  }

  const [{ data, error }, vercelRows, supabaseManagementRows] = await Promise.all([
    supabase.rpc("noteflare_collect_supabase_usage"),
    collectVercelUsageRows(),
    collectSupabaseManagementRows()
  ]);
  const sqlRows: UsageInsertRow[] =
    error || !data
      ? []
      : (data as SupabaseUsageMetricRow[]).map((metric) => ({
          provider: "supabase" as UsageProvider,
          metric_key: metric.metric_key,
          metric_label: metric.metric_label,
          used_value: numeric(metric.used_value) ?? 0,
          limit_value: numeric(metric.limit_value),
          unit: metric.unit,
          raw_json: metric.raw_json ?? {},
          source: metric.source
        }));
  const rows = withLimitOverrides([...sqlRows, ...vercelRows, ...supabaseManagementRows]);

  if (rows.length === 0) {
    return {
      ok: false,
      inserted: 0,
      message: "No usage metrics were available. Run the latest migration or configure provider tokens.",
      snapshots: await readUsageSnapshots()
    };
  }

  const { error: insertError } = await supabase.from("usage_snapshots").insert(rows);

  if (insertError) {
    return {
      ok: false,
      inserted: 0,
      message: "Could not cache usage snapshots.",
      snapshots: await readUsageSnapshots()
    };
  }

  return {
    ok: true,
    inserted: rows.length,
    message:
      error || !data
        ? "External usage snapshots refreshed; Supabase SQL collector is unavailable."
        : "Usage snapshots refreshed.",
    snapshots: await readUsageSnapshots()
  };
}

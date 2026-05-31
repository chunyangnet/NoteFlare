import { AlertCircle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ReadinessCheck, ReadinessTone } from "@/lib/admin/readiness";

function badgeTone(tone: ReadinessTone) {
  return tone === "primary" ? "primary" : tone;
}

function iconForTone(tone: ReadinessTone) {
  if (tone === "success") {
    return <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={16} />;
  }

  if (tone === "danger") {
    return <XCircle className="mt-0.5 shrink-0 text-red-600" size={16} />;
  }

  if (tone === "warning") {
    return <AlertCircle className="mt-0.5 shrink-0 text-amber-700" size={16} />;
  }

  return <Info className="mt-0.5 shrink-0 text-[var(--nf-primary)]" size={16} />;
}

function summary(checks: ReadinessCheck[]) {
  const danger = checks.filter((check) => check.tone === "danger").length;
  const warning = checks.filter((check) => check.tone === "warning").length;

  if (danger > 0) {
    return {
      label: `${danger} blocker${danger === 1 ? "" : "s"}`,
      tone: "danger" as const
    };
  }

  if (warning > 0) {
    return {
      label: `${warning} warning${warning === 1 ? "" : "s"}`,
      tone: "warning" as const
    };
  }

  return {
    label: "ready",
    tone: "success" as const
  };
}

export function ProductionReadinessPanel({ checks }: { checks: ReadinessCheck[] }) {
  const state = summary(checks);

  return (
    <section className="nf-card grid gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-black">Production readiness</h2>
          <p className="mt-1 text-sm leading-6 text-[var(--nf-text-muted)]">
            Environment and policy checks before a real deployment.
          </p>
        </div>
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>
      <ul className="grid gap-3">
        {checks.map((check) => (
          <li className="flex gap-2 text-xs leading-5" key={check.key}>
            {iconForTone(check.tone)}
            <span>
              <span
                className={
                  check.tone === "danger"
                    ? "font-black text-red-700"
                    : check.tone === "warning"
                      ? "font-black text-amber-800"
                      : "font-black text-[var(--nf-text)]"
                }
              >
                {check.label}
              </span>
              <span className="block text-[var(--nf-text-muted)]">{check.help}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {(["success", "warning", "danger", "primary"] as const).map((tone) => {
          const count = checks.filter((check) => check.tone === tone).length;

          return count > 0 ? (
            <Badge key={tone} tone={badgeTone(tone)}>
              {count} {tone}
            </Badge>
          ) : null;
        })}
      </div>
    </section>
  );
}

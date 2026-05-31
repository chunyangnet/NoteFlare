import { cn } from "@/lib/utils";

export function ProgressBar({
  value,
  tone = "primary"
}: {
  value: number | null;
  tone?: "primary" | "success" | "warning" | "danger";
}) {
  const width = value === null ? 100 : Math.min(100, Math.max(0, value));
  const colors = {
    primary: "bg-[var(--nf-primary)]",
    success: "bg-[var(--nf-success)]",
    warning: "bg-[var(--nf-warning)]",
    danger: "bg-[var(--nf-danger)]"
  };

  return (
    <div className="h-2 overflow-hidden rounded-full bg-[var(--nf-surface-muted)]">
      <div
        className={cn("h-full rounded-full", value === null ? "bg-[var(--nf-border)]" : colors[tone])}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

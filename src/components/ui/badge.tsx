import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "neutral",
  className
}: {
  children: React.ReactNode;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "border-[var(--nf-border)] bg-white text-[var(--nf-text-muted)]",
    primary: "border-transparent bg-[var(--nf-primary-soft)] text-[var(--nf-primary)]",
    success: "border-transparent bg-emerald-50 text-emerald-700",
    warning: "border-transparent bg-amber-50 text-amber-800",
    danger: "border-transparent bg-red-50 text-red-700"
  };

  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center rounded-[var(--nf-radius-sm)] border px-2 py-0.5 text-xs font-bold",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

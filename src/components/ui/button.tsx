import { cn } from "@/lib/utils";

export function Button({
  children,
  variant = "secondary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const variants = {
    primary: "nf-button-primary",
    secondary: "nf-button-secondary",
    ghost: "border-transparent bg-transparent text-[var(--nf-text-muted)] shadow-none",
    danger: "border-red-200 bg-red-50 text-red-700"
  };

  return (
    <button className={cn("nf-button", variants[variant], className)} {...props}>
      {children}
    </button>
  );
}

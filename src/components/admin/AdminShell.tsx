import Link from "next/link";
import {
  BarChart3,
  FilePenLine,
  Gauge,
  ImageIcon,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  Plug,
  Settings,
  Shield,
  Tags,
  Wrench
} from "lucide-react";
import type { AdminSession } from "@/lib/auth/require-admin";

const adminNav = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Posts", href: "/admin/posts", icon: FilePenLine },
  { label: "Taxonomy", href: "/admin/taxonomy", icon: Tags },
  { label: "Comments", href: "/admin/comments", icon: MessageSquareText },
  { label: "Messages", href: "/admin/messages", icon: Inbox },
  { label: "Media", href: "/admin/media", icon: ImageIcon },
  { label: "Plugins", href: "/admin/plugins", icon: Plug },
  { label: "Usage", href: "/admin/usage", icon: Gauge },
  { label: "Settings", href: "/admin/settings/site", icon: Settings },
  { label: "Security", href: "/admin/settings/security", icon: Shield },
  { label: "Maintenance", href: "/admin/maintenance", icon: Wrench },
  { label: "Import", href: "/admin/import", icon: BarChart3 }
];

export function AdminShell({ children, session }: { children: React.ReactNode; session: AdminSession }) {
  return (
    <div className="min-h-screen bg-[var(--nf-admin-bg)] text-[var(--nf-admin-ink)]">
      <div className="grid min-h-screen lg:grid-cols-[248px_1fr]">
        <aside className="border-b border-[var(--nf-border)] bg-white lg:border-b-0 lg:border-r">
          <div className="flex h-16 items-center justify-between border-b border-[var(--nf-border)] px-5">
            <Link className="font-black" href="/admin">
              NoteFlare Admin
            </Link>
            <Link className="text-xs font-bold text-[var(--nf-primary)]" href="/">
              Site
            </Link>
          </div>
          <nav aria-label="Admin navigation" className="flex gap-1 overflow-x-auto p-3 lg:grid">
            {adminNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-[var(--nf-radius-sm)] px-3 py-2 text-sm font-bold text-[var(--nf-text-muted)] hover:bg-[var(--nf-surface-muted)] hover:text-[var(--nf-text)]"
                  href={item.href}
                  key={item.href}
                >
                  <Icon size={17} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <div>
          <header className="flex min-h-16 items-center justify-between border-b border-[var(--nf-border)] bg-white px-5">
            <div>
              <p className="text-xs font-black uppercase tracking-wide text-[var(--nf-primary)]">Writing desk</p>
              <p className="text-sm font-bold text-[var(--nf-text-muted)]">Signed in as {session.displayName}</p>
            </div>
            <Link className="nf-button nf-button-secondary" href="/admin/posts/new">
              New post
            </Link>
          </header>
          <main className="p-4 md:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

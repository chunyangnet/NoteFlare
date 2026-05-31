import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { UsagePanel } from "@/components/admin/UsagePanel";
import { getAdminDashboardStats } from "@/lib/admin/repository";

export default async function AdminDashboardPage() {
  const { drafts, pendingComments, publishedPosts, recentComments, unreadMessages } = await getAdminDashboardStats();

  return (
    <div className="grid gap-6">
      <section>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Dashboard</p>
        <h1 className="mt-1 text-3xl font-black">Free-tier health and editorial queue</h1>
      </section>
      <UsagePanel />
      <section className="grid gap-4 lg:grid-cols-4">
        <div className="nf-card p-5">
          <Badge tone="primary">Posts</Badge>
          <p className="mt-3 text-3xl font-black">{publishedPosts.length}</p>
          <p className="text-sm text-[var(--nf-text-muted)]">Published articles</p>
        </div>
        <div className="nf-card p-5">
          <Badge tone="warning">Drafts</Badge>
          <p className="mt-3 text-3xl font-black">{drafts.length}</p>
          <p className="text-sm text-[var(--nf-text-muted)]">Waiting in the writing desk</p>
        </div>
        <div className="nf-card p-5">
          <Badge tone="success">Comments</Badge>
          <p className="mt-3 text-3xl font-black">{pendingComments.length}</p>
          <p className="text-sm text-[var(--nf-text-muted)]">Pending comments</p>
        </div>
        <div className="nf-card p-5">
          <Badge tone="warning">Messages</Badge>
          <p className="mt-3 text-3xl font-black">{unreadMessages.length}</p>
          <p className="text-sm text-[var(--nf-text-muted)]">Unread messages</p>
        </div>
      </section>
      <section className="nf-card p-5">
        <h2 className="text-xl font-black">Recent comments</h2>
        <div className="mt-4 grid gap-3">
          {recentComments.length === 0 ? (
            <p className="text-sm text-[var(--nf-text-muted)]">No comments yet.</p>
          ) : (
            recentComments.map((comment) => (
              <p className="text-sm leading-6 text-[var(--nf-text-muted)]" key={comment.id}>
                <span className="font-black text-[var(--nf-text)]">{comment.authorName}</span>: {comment.content}
              </p>
            ))
          )}
        </div>
      </section>
      <section className="nf-card p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-black">Suggested next actions</h2>
          <Link className="nf-button nf-button-secondary" href="/admin/usage">
            Usage details
          </Link>
        </div>
        <div className="mt-4 grid gap-3 text-sm text-[var(--nf-text-muted)]">
          <p>Configure Supabase and Vercel tokens to replace demo metrics with cached provider data.</p>
          <p>Publish from the editor, then revalidate the homepage, article page, RSS, and sitemap paths.</p>
          <p>Keep Turnstile optional; when enabled, verify tokens on the server before accepting comments or messages.</p>
        </div>
      </section>
    </div>
  );
}

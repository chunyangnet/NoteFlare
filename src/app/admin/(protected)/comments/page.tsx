import { Badge } from "@/components/ui/badge";
import {
  deleteModerationRuleAction,
  moderateCommentAction,
  replyToCommentAction,
  upsertModerationRuleAction
} from "@/lib/admin/actions";
import { getAdminComments, getAdminModerationRules } from "@/lib/admin/repository";
import { formatDate } from "@/lib/utils";

export default async function AdminCommentsPage() {
  const [comments, rules] = await Promise.all([getAdminComments(), getAdminModerationRules()]);

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Moderation</p>
        <h1 className="mt-1 text-3xl font-black">Comments</h1>
        <p className="mt-2 text-sm text-[var(--nf-text-muted)]">
          Review guest comments, reply as the site owner, and keep a small set of anti-spam rules.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="grid content-start gap-3">
          {comments.length === 0 ? (
            <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8 text-[var(--nf-text-muted)]">
              No comments yet.
            </div>
          ) : (
            comments.map((comment) => (
              <article className="nf-card p-5" key={comment.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-black">{comment.authorName}</h2>
                    <p className="mt-1 text-xs font-bold text-[var(--nf-text-muted)]">
                      {formatDate(comment.createdAt)}
                      {comment.parentId ? " · reply" : ""}
                    </p>
                  </div>
                  <Badge tone={comment.status === "approved" ? "success" : comment.status === "spam" ? "danger" : "warning"}>
                    {comment.status}
                  </Badge>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[var(--nf-text-muted)]">{comment.content}</p>
                {comment.moderationReason ? (
                  <p className="mt-3 rounded-[var(--nf-radius-sm)] bg-amber-50 p-3 text-xs font-bold text-amber-800">
                    {comment.moderationReason}
                  </p>
                ) : null}
                <form action={moderateCommentAction} className="mt-4 flex flex-wrap gap-2">
                  <input name="commentId" type="hidden" value={comment.id} />
                  <input name="returnTo" type="hidden" value="/admin/comments" />
                  <button className="nf-button nf-button-primary" name="action" type="submit" value="approve">
                    Approve
                  </button>
                  <button className="nf-button nf-button-secondary" name="action" type="submit" value="trash">
                    Trash
                  </button>
                  <button className="nf-button border-red-200 bg-red-50 text-red-700" name="action" type="submit" value="spam">
                    Spam
                  </button>
                  <button className="nf-button border-red-200 bg-white text-red-700" name="action" type="submit" value="delete">
                    Delete
                  </button>
                </form>
                {!comment.parentId ? (
                  <form action={replyToCommentAction} className="mt-4 grid gap-3 border-t border-[var(--nf-border)] pt-4">
                    <input name="commentId" type="hidden" value={comment.id} />
                    <input name="returnTo" type="hidden" value="/admin/comments" />
                    <label className="grid gap-2 text-sm font-bold">
                      Reply
                      <textarea className="nf-field min-h-24" name="content" placeholder="Write an owner reply..." />
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold">
                      <input defaultChecked name="approveParent" type="checkbox" />
                      Approve original comment with reply
                    </label>
                    <button className="nf-button nf-button-secondary w-fit" type="submit">
                      Reply and approve
                    </button>
                  </form>
                ) : null}
              </article>
            ))
          )}
        </div>
        <aside className="grid content-start gap-4">
          <form action={upsertModerationRuleAction} className="nf-card grid gap-4 p-5">
            <input name="returnTo" type="hidden" value="/admin/comments" />
            <h2 className="font-black">New moderation rule</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
              <label className="grid gap-2 text-sm font-bold">
                Type
                <select className="nf-field" name="type">
                  <option value="keyword">Keyword</option>
                  <option value="url_domain">URL domain</option>
                  <option value="email_hash">Email hash</option>
                  <option value="ip_hash">IP hash</option>
                </select>
              </label>
              <label className="grid gap-2 text-sm font-bold">
                Action
                <select className="nf-field" name="action">
                  <option value="spam">Spam</option>
                  <option value="pending">Pending</option>
                  <option value="block">Block</option>
                </select>
              </label>
            </div>
            <label className="grid gap-2 text-sm font-bold">
              Pattern
              <input className="nf-field" name="pattern" required />
            </label>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input defaultChecked name="enabled" type="checkbox" />
              Enabled
            </label>
            <button className="nf-button nf-button-primary w-fit" type="submit">
              Save rule
            </button>
          </form>
          <section className="grid gap-3">
            {rules.map((rule) => (
              <article className="nf-card p-4" key={rule.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-black">{rule.pattern}</p>
                    <p className="mt-1 text-xs font-bold text-[var(--nf-text-muted)]">
                      {rule.type} · {rule.action} · {rule.enabled ? "enabled" : "disabled"}
                    </p>
                  </div>
                  <Badge tone={rule.enabled ? "success" : "neutral"}>{rule.enabled ? "on" : "off"}</Badge>
                </div>
                <form action={upsertModerationRuleAction} className="mt-4 grid gap-3">
                  <input name="id" type="hidden" value={rule.id} />
                  <input name="returnTo" type="hidden" value="/admin/comments" />
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                    <select className="nf-field" defaultValue={rule.type} name="type">
                      <option value="keyword">Keyword</option>
                      <option value="url_domain">URL domain</option>
                      <option value="email_hash">Email hash</option>
                      <option value="ip_hash">IP hash</option>
                    </select>
                    <select className="nf-field" defaultValue={rule.action} name="action">
                      <option value="spam">Spam</option>
                      <option value="pending">Pending</option>
                      <option value="block">Block</option>
                    </select>
                  </div>
                  <input className="nf-field" defaultValue={rule.pattern} name="pattern" />
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input defaultChecked={rule.enabled} name="enabled" type="checkbox" />
                    Enabled
                  </label>
                  <button className="nf-button nf-button-secondary w-fit" type="submit">
                    Update rule
                  </button>
                </form>
                <form action={deleteModerationRuleAction} className="mt-3">
                  <input name="ruleId" type="hidden" value={rule.id} />
                  <input name="returnTo" type="hidden" value="/admin/comments" />
                  <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
                    Delete rule
                  </button>
                </form>
              </article>
            ))}
            {rules.length === 0 ? (
              <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-6 text-sm text-[var(--nf-text-muted)]">
                No database moderation rules yet. Built-in link and keyword checks still run.
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </section>
  );
}

import { Badge } from "@/components/ui/badge";
import { moderateMessageAction } from "@/lib/admin/actions";
import { getAdminMessages } from "@/lib/admin/repository";
import { formatDate } from "@/lib/utils";

export default async function AdminMessagesPage() {
  const messages = await getAdminMessages();

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Inbox</p>
        <h1 className="mt-1 text-3xl font-black">Contact messages</h1>
      </div>
      <div className="grid gap-3">
        {messages.length === 0 ? (
          <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8 text-[var(--nf-text-muted)]">
            No contact messages yet.
          </div>
        ) : (
          messages.map((message) => (
            <article className="nf-card p-5" key={message.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-black">{message.subject || "Untitled message"}</h2>
                  <p className="mt-1 text-sm font-bold text-[var(--nf-text-muted)]">
                    {message.name} · {formatDate(message.createdAt)}
                  </p>
                </div>
                <Badge tone={message.status === "unread" ? "warning" : message.status === "spam" ? "danger" : "neutral"}>
                  {message.status}
                </Badge>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[var(--nf-text-muted)]">
                {message.content}
              </p>
              {message.website ? (
                <a
                  className="mt-3 inline-block text-xs font-bold text-[var(--nf-primary)]"
                  href={message.website}
                  rel="nofollow ugc noopener"
                  target="_blank"
                >
                  Website
                </a>
              ) : null}
              <form action={moderateMessageAction} className="mt-4 flex flex-wrap gap-2">
                <input name="messageId" type="hidden" value={message.id} />
                <input name="returnTo" type="hidden" value="/admin/messages" />
                <button className="nf-button nf-button-primary" name="action" type="submit" value="read">
                  Mark read
                </button>
                <button className="nf-button nf-button-secondary" name="action" type="submit" value="archive">
                  Archive
                </button>
                <button className="nf-button border-red-200 bg-red-50 text-red-700" name="action" type="submit" value="spam">
                  Spam
                </button>
                <button className="nf-button border-red-200 bg-white text-red-700" name="action" type="submit" value="delete">
                  Delete
                </button>
              </form>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

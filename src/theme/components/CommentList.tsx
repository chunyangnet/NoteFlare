import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { isStaticExportMode } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import type { Comment, Post } from "@/lib/types";

export function CommentList({
  comments,
  post,
  turnstileSiteKey
}: {
  comments: Comment[];
  post: Post;
  turnstileSiteKey?: string;
}) {
  const staticExport = isStaticExportMode();

  return (
    <section className="mt-12 border-t border-[var(--nf-border)] pt-8">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-black">Comments</h2>
        <span className="text-sm font-bold text-[var(--nf-text-muted)]">{comments.length} approved</span>
      </div>

      <div className="mt-6 grid gap-4">
        {comments.length === 0 ? (
          <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-6 text-sm text-[var(--nf-text-muted)]">
            No approved comments yet.
          </div>
        ) : (
          comments.map((comment) => (
            <article className="rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white p-5" key={comment.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-black">{comment.authorName}</h3>
                <time className="text-xs font-bold text-[var(--nf-text-muted)]">{formatDate(comment.createdAt)}</time>
              </div>
              <p className="mt-3 text-sm leading-6 text-[var(--nf-text-muted)]">{comment.content}</p>
              {comment.authorUrl ? (
                <Link
                  className="mt-3 inline-block text-xs font-bold text-[var(--nf-primary)]"
                  href={comment.authorUrl}
                  rel="nofollow ugc noopener"
                  target="_blank"
                >
                  Website
                </Link>
              ) : null}
            </article>
          ))
        )}
      </div>

      {post.allowComments && staticExport ? (
        <div
          className="mt-8 rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-5 text-sm leading-6 text-[var(--nf-text-muted)]"
          data-noteflare-static-readonly="comments"
        >
          <strong className="block text-[var(--nf-text)]">Static export</strong>
          <span>Comment submissions are unavailable on this static copy.</span>
        </div>
      ) : null}

      {post.allowComments && !staticExport ? (
        <form action="/api/comments" className="mt-8 grid gap-4 rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white p-5" method="post">
          {turnstileSiteKey ? (
            <script async defer src="https://challenges.cloudflare.com/turnstile/v0/api.js" />
          ) : null}
          <input name="postId" type="hidden" value={post.id} />
          <input aria-hidden="true" className="hidden" name="honeypot" tabIndex={-1} />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-bold">
              Nickname
              <Input name="authorName" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Email
              <Input name="authorEmail" required type="email" />
            </label>
          </div>
          <label className="grid gap-2 text-sm font-bold">
            Website
            <Input name="authorUrl" placeholder="https://example.com" />
          </label>
          <label className="grid gap-2 text-sm font-bold">
            Comment
            <Textarea name="content" required />
          </label>
          {turnstileSiteKey ? <div className="cf-turnstile" data-sitekey={turnstileSiteKey} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[var(--nf-text-muted)]">
              Comments enter review by default. Email is stored as a hash.
            </p>
            <Button type="submit" variant="primary">
              Submit for review
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

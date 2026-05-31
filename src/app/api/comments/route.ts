import { NextResponse } from "next/server";
import { commentSchema } from "@/lib/validators/comment";
import { mapSettings, type SettingRow } from "@/lib/data/supabase-mappers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { hashPrivateValue, normalizeOptionalUrl } from "@/moderation/privacy";
import { evaluateGuestSubmission } from "@/moderation/rules";
import type { SiteSettings } from "@/lib/types";

function formValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

function requestMeta(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const userAgent = request.headers.get("user-agent")?.trim();

  return {
    ipHash: forwardedFor || realIp ? hashPrivateValue(forwardedFor ?? realIp ?? "") : null,
    userAgentHash: userAgent ? hashPrivateValue(userAgent) : null
  };
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const parsed = commentSchema.safeParse({
    postId: formValue(formData, "postId"),
    authorName: formValue(formData, "authorName"),
    authorEmail: formValue(formData, "authorEmail"),
    authorUrl: formValue(formData, "authorUrl"),
    content: formValue(formData, "content"),
    honeypot: formValue(formData, "honeypot"),
    turnstileToken: formValue(formData, "turnstileToken")
      ?? formValue(formData, "cf-turnstile-response")
  });

  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Invalid comment submission." }, { status: 400 });
  }

  const supabase = createSupabaseServiceClient();

  let shouldVerifyTurnstile = false;
  let siteSettings: SiteSettings | null = null;

  if (supabase) {
    const [{ data: settingRows }, { data: post }] = await Promise.all([
      supabase
        .from("site_settings")
        .select("key,value_json")
        .in("key", [
          "comments.enabled",
          "comments.default_status",
          "comments.close_after_days",
          "security.turnstile_enabled",
          "security.turnstile_protect_comments"
        ]),
      supabase
        .from("posts")
        .select("id,status,allow_comments,published_at")
        .eq("id", parsed.data.postId)
        .maybeSingle()
    ]);
    siteSettings = mapSettings((settingRows ?? []) as SettingRow[]);
    shouldVerifyTurnstile = siteSettings.turnstileEnabled && siteSettings.turnstileProtectComments;

    if (!post || post.status !== "published" || !post.allow_comments || !siteSettings.commentsEnabled) {
      return NextResponse.json({ ok: false, message: "Comments are closed." }, { status: 403 });
    }

    if (siteSettings.commentsCloseAfterDays > 0 && typeof post.published_at === "string") {
      const ageMs = Date.now() - Number(new Date(post.published_at));

      if (ageMs > siteSettings.commentsCloseAfterDays * 24 * 60 * 60 * 1000) {
        return NextResponse.json({ ok: false, message: "Comments are closed for this post." }, { status: 403 });
      }
    }
  }

  const turnstile = shouldVerifyTurnstile
    ? await verifyTurnstileToken(parsed.data.turnstileToken)
    : { ok: true as const, skipped: true };

  if (!turnstile.ok) {
    return NextResponse.json({ ok: false, message: turnstile.message }, { status: 400 });
  }

  const authorUrl = normalizeOptionalUrl(parsed.data.authorUrl);
  const authorEmailHash = hashPrivateValue(parsed.data.authorEmail);
  const meta = requestMeta(request);
  const moderation = await evaluateGuestSubmission({
    content: parsed.data.content,
    website: authorUrl,
    emailHash: authorEmailHash,
    ipHash: meta.ipHash
  });

  if (moderation.blocked) {
    return NextResponse.json({ ok: false, message: "Comment could not be accepted." }, { status: 400 });
  }

  if (supabase) {
    const defaultStatus = siteSettings?.commentsDefaultStatus ?? "pending";
    const status = moderation.status === "spam" ? "spam" : defaultStatus;
    const { error } = await supabase.from("comments").insert({
      post_id: parsed.data.postId,
      author_name: parsed.data.authorName,
      author_email_hash: authorEmailHash,
      author_url: authorUrl,
      content: parsed.data.content,
      status,
      moderation_reason: moderation.reason,
      ip_hash: meta.ipHash,
      user_agent_hash: meta.userAgentHash
    });

    if (error) {
      return NextResponse.json({ ok: false, message: "Could not save comment." }, { status: 500 });
    }

    if (status === "approved") {
      const { count } = await supabase
        .from("comments")
        .select("id", { count: "exact", head: true })
        .eq("post_id", parsed.data.postId)
        .eq("status", "approved");

      await supabase.from("posts").update({ comment_count: count ?? 0 }).eq("id", parsed.data.postId);
    }

    return NextResponse.json({
      ok: true,
      status,
      message:
        status === "approved"
          ? "Comment approved and published."
          : status === "pending"
            ? "Comment received and waiting for review."
            : "Comment received and marked for moderation."
    });
  }

  return NextResponse.json({
    ok: true,
    status: moderation.status,
    message:
      moderation.status === "pending"
        ? "Comment received and waiting for review."
        : "Comment received and marked for moderation."
  });
}

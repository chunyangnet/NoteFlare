import { NextResponse } from "next/server";
import { contactSchema } from "@/lib/validators/contact";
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
  const parsed = contactSchema.safeParse({
    name: formValue(formData, "name"),
    email: formValue(formData, "email"),
    website: formValue(formData, "website"),
    subject: formValue(formData, "subject"),
    content: formValue(formData, "content"),
    honeypot: formValue(formData, "honeypot"),
    turnstileToken: formValue(formData, "turnstileToken")
      ?? formValue(formData, "cf-turnstile-response")
  });

  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Invalid contact submission." }, { status: 400 });
  }

  const supabase = createSupabaseServiceClient();

  let shouldVerifyTurnstile = false;
  let siteSettings: SiteSettings | null = null;

  if (supabase) {
    const { data: settingRows } = await supabase
      .from("site_settings")
      .select("key,value_json")
      .in("key", [
        "contact.enabled",
        "contact.default_status",
        "security.turnstile_enabled",
        "security.turnstile_protect_contact"
      ]);
    siteSettings = mapSettings((settingRows ?? []) as SettingRow[]);
    shouldVerifyTurnstile = siteSettings.turnstileEnabled && siteSettings.turnstileProtectContact;

    if (!siteSettings.contactEnabled) {
      return NextResponse.json({ ok: false, message: "Contact form is closed." }, { status: 403 });
    }
  }

  const turnstile = shouldVerifyTurnstile
    ? await verifyTurnstileToken(parsed.data.turnstileToken)
    : { ok: true as const, skipped: true };

  if (!turnstile.ok) {
    return NextResponse.json({ ok: false, message: turnstile.message }, { status: 400 });
  }

  const website = normalizeOptionalUrl(parsed.data.website);
  const emailHash = hashPrivateValue(parsed.data.email);
  const meta = requestMeta(request);
  const moderation = await evaluateGuestSubmission({
    content: parsed.data.content,
    website,
    emailHash,
    ipHash: meta.ipHash
  });

  if (moderation.blocked) {
    return NextResponse.json({ ok: false, message: "Message could not be accepted." }, { status: 400 });
  }

  if (supabase) {
    const defaultStatus = siteSettings?.contactDefaultStatus ?? "unread";
    const { error } = await supabase.from("messages").insert({
      name: parsed.data.name,
      email_hash: emailHash,
      website,
      subject: parsed.data.subject ?? null,
      content: parsed.data.content,
      status: moderation.status === "spam" ? "spam" : defaultStatus,
      ip_hash: meta.ipHash,
      user_agent_hash: meta.userAgentHash
    });

    if (error) {
      return NextResponse.json({ ok: false, message: "Could not save message." }, { status: 500 });
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Message received."
  });
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { absoluteUrl } from "@/lib/utils";
import { hasSupabasePublicEnv } from "@/lib/env";
import { getAdminSiteSettings } from "@/lib/admin/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const magicLinkSchema = z.object({
  email: z.string().trim().email().max(160),
  turnstileToken: z.string().optional()
});

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function requestMagicLink(formData: FormData) {
  if (process.env.NOTEFLARE_DEMO_ADMIN === "1") {
    redirect("/admin");
  }

  if (!hasSupabasePublicEnv()) {
    redirect("/admin/login?error=supabase-env");
  }

  const parsed = magicLinkSchema.safeParse({
    email: formString(formData, "email"),
    turnstileToken:
      formString(formData, "cf-turnstile-response") ?? formString(formData, "turnstileToken")
  });

  if (!parsed.success) {
    redirect("/admin/login?error=invalid-email");
  }

  const settings = await getAdminSiteSettings();
  const turnstile = settings.turnstileEnabled && settings.turnstileProtectLogin
    ? await verifyTurnstileToken(parsed.data.turnstileToken)
    : { ok: true as const, skipped: true };

  if (!turnstile.ok) {
    redirect("/admin/login?error=turnstile");
  }

  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    redirect("/admin/login?error=supabase-env");
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: absoluteUrl("/auth/callback")
    }
  });

  if (error) {
    redirect("/admin/login?error=send-failed");
  }

  redirect("/admin/login?sent=1");
}

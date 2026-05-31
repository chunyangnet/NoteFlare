import { MailCheck } from "lucide-react";
import { requestMagicLink } from "@/app/admin/login/actions";
import { getAdminSiteSettings } from "@/lib/admin/repository";

type LoginPageProps = {
  searchParams: Promise<{
    sent?: string;
    error?: string;
  }>;
};

const errorCopy: Record<string, string> = {
  "supabase-env": "Supabase public environment variables are not configured.",
  "invalid-email": "Enter a valid admin email address.",
  turnstile: "Turnstile verification failed.",
  "send-failed": "Could not send the magic link.",
  "missing-code": "The login callback was missing a code.",
  "auth-failed": "The login link could not be verified."
};

export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const [params, settings] = await Promise.all([searchParams, getAdminSiteSettings()]);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const showTurnstile = Boolean(
    turnstileSiteKey && settings.turnstileEnabled && settings.turnstileProtectLogin
  );

  return (
    <main className="grid min-h-screen place-items-center bg-[var(--nf-admin-bg)] p-4">
      <section className="nf-card w-full max-w-md p-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-[var(--nf-radius-md)] bg-[var(--nf-primary-soft)] text-[var(--nf-primary)]">
          <MailCheck size={24} />
        </div>
        <h1 className="mt-5 text-2xl font-black">Admin sign in</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--nf-text-muted)]">
          NoteFlare v1 uses Supabase Magic Link / Email OTP. Only users promoted to `profiles.role = admin`
          can enter the protected admin area.
        </p>

        {params.sent === "1" ? (
          <p className="mt-5 rounded-[var(--nf-radius-sm)] bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            Magic link sent. Check the admin inbox and open the link in this browser.
          </p>
        ) : null}

        {params.error ? (
          <p className="mt-5 rounded-[var(--nf-radius-sm)] bg-red-50 p-3 text-sm font-semibold text-red-700">
            {errorCopy[params.error] ?? "Sign in failed."}
          </p>
        ) : null}

        {showTurnstile ? (
          <script async defer src="https://challenges.cloudflare.com/turnstile/v0/api.js" />
        ) : null}

        <form action={requestMagicLink} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm font-bold">
            Email
            <input
              className="nf-field"
              disabled={!supabaseConfigured}
              name="email"
              placeholder="admin@example.com"
              required
              type="email"
            />
          </label>

          {showTurnstile ? (
            <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
          ) : null}

          <button className="nf-button nf-button-primary" disabled={!supabaseConfigured} type="submit">
            Send magic link
          </button>
        </form>
        {!supabaseConfigured ? (
          <p className="mt-4 rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)] p-3 text-xs font-semibold text-[var(--nf-text-muted)]">
            Supabase public env vars are not configured. Set `NOTEFLARE_DEMO_ADMIN=1` locally to preview protected admin pages.
          </p>
        ) : null}
      </section>
    </main>
  );
}

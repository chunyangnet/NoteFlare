import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { getSiteSettings } from "@/lib/data/repository";
import { isStaticExportMode } from "@/lib/env";

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const staticExport = isStaticExportMode();
  const turnstileSiteKey =
    settings.turnstileEnabled && settings.turnstileProtectContact
      ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      : undefined;

  return (
    <section className="nf-shell mt-10 max-w-3xl">
      <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Contact</p>
      <h1 className="mt-2 text-4xl font-black">Send a message</h1>
      <p className="mt-3 text-[var(--nf-text-muted)]">
        Messages are stored for the site owner to review. The MVP does not promise email delivery.
      </p>

      {staticExport ? (
        <div
          className="mt-8 rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-5 text-sm leading-6 text-[var(--nf-text-muted)]"
          data-noteflare-static-readonly="contact"
        >
          <strong className="block text-[var(--nf-text)]">Static export</strong>
          <span>Contact submissions are unavailable on this static copy.</span>
        </div>
      ) : !settings.contactEnabled ? (
        <div className="mt-8 rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8">
          Contact form is currently closed.
        </div>
      ) : (
        <form action="/api/contact" className="mt-8 grid gap-4 rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-white p-5" method="post">
          {turnstileSiteKey ? (
            <script async defer src="https://challenges.cloudflare.com/turnstile/v0/api.js" />
          ) : null}
          <input aria-hidden="true" className="hidden" name="honeypot" tabIndex={-1} />
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-bold">
              Name
              <Input name="name" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Email
              <Input name="email" required type="email" />
            </label>
          </div>
          <label className="grid gap-2 text-sm font-bold">
            Website
            <Input name="website" placeholder="https://example.com" />
          </label>
          <label className="grid gap-2 text-sm font-bold">
            Subject
            <Input name="subject" />
          </label>
          <label className="grid gap-2 text-sm font-bold">
            Message
            <Textarea name="content" required />
          </label>
          {turnstileSiteKey ? <div className="cf-turnstile" data-sitekey={turnstileSiteKey} /> : null}
          <div className="flex justify-end">
            <Button type="submit" variant="primary">
              Send message
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

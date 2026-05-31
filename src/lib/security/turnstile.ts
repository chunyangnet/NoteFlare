export type TurnstileResult =
  | { ok: true; skipped: boolean }
  | { ok: false; skipped: false; message: string };

export async function verifyTurnstileToken(token?: string | null): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    return { ok: true, skipped: true };
  }

  if (!token) {
    return { ok: false, skipped: false, message: "Missing Turnstile token." };
  }

  const formData = new FormData();
  formData.append("secret", secret);
  formData.append("response", token);

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    body: formData,
    method: "POST"
  });

  if (!response.ok) {
    return { ok: false, skipped: false, message: "Turnstile verification failed." };
  }

  const data = (await response.json()) as { success?: boolean };

  return data.success
    ? { ok: true, skipped: false }
    : { ok: false, skipped: false, message: "Turnstile rejected this submission." };
}

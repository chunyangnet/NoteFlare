import { createHash } from "node:crypto";

const salt = process.env.NOTEFLARE_HASH_SALT ?? "noteflare-local-development-salt";

export function hashPrivateValue(value: string) {
  return createHash("sha256")
    .update(`${salt}:${value.trim().toLowerCase()}`)
    .digest("hex");
}

export function normalizeOptionalUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    return url.toString();
  } catch {
    return null;
  }
}

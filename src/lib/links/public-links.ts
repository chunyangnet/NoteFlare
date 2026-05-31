export type PublicLinkItem = {
  label: string;
  href: string;
};

export type PublicLinkHrefValidation =
  | {
      ok: true;
      kind: "internal" | "external" | "contact";
      warning?: string;
    }
  | {
      ok: false;
      reason: string;
    };

const allowedProtocols = new Set(["http:", "https:", "mailto:", "tel:"]);

export function validatePublicLinkHref(rawHref: string): PublicLinkHrefValidation {
  const href = rawHref.trim();

  if (!href) {
    return { ok: false, reason: "Enter a link before saving this row." };
  }

  if (/[\u0000-\u001f\s]/.test(href)) {
    return { ok: false, reason: "Links cannot contain spaces or control characters. Use encoded URLs instead." };
  }

  if (href.startsWith("//")) {
    return { ok: false, reason: "Protocol-relative links are skipped. Use a full https:// URL." };
  }

  if (href.startsWith("/") || href.startsWith("#")) {
    return {
      ok: true,
      kind: "internal",
      warning: href.startsWith("/admin")
        ? "Admin links are hidden from static footers but can still expose admin entry points elsewhere."
        : undefined
    };
  }

  try {
    const url = new URL(href);

    if (!allowedProtocols.has(url.protocol)) {
      return { ok: false, reason: `${url.protocol} links are not allowed in public navigation settings.` };
    }

    if (url.username || url.password) {
      return { ok: false, reason: "Links with usernames or passwords are skipped." };
    }

    if (url.protocol === "mailto:" || url.protocol === "tel:") {
      return { ok: true, kind: "contact" };
    }

    return {
      ok: true,
      kind: "external",
      warning: url.protocol === "http:" ? "Prefer https:// for external links before publishing." : undefined
    };
  } catch {
    return { ok: false, reason: "Use an internal path like /archive or a complete URL like https://example.com." };
  }
}

export function cleanPublicLinks(links: PublicLinkItem[]) {
  return links
    .map((link) => ({
      label: link.label.trim(),
      href: link.href.trim()
    }))
    .filter((link) => link.label.length > 0 && validatePublicLinkHref(link.href).ok);
}

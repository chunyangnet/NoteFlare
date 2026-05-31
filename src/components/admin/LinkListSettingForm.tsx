"use client";

import { AlertCircle, CheckCircle2, Info, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  cleanPublicLinks,
  validatePublicLinkHref,
  type PublicLinkHrefValidation,
  type PublicLinkItem
} from "@/lib/links/public-links";

type LinkItem = PublicLinkItem;

type LinkCheck = {
  help: string;
  key: string;
  label: string;
  tone: "success" | "warning" | "primary";
};

function cleanLinks(links: LinkItem[]) {
  return cleanPublicLinks(links);
}

function linkChecks(rows: LinkItem[], savedCount: number): LinkCheck[] {
  const checks: LinkCheck[] = [
    {
      key: "saved-count",
      label: `${savedCount} link${savedCount === 1 ? "" : "s"} ready to save`,
      help: "Only rows with a label and a safe internal, http(s), mailto, or tel link are serialized.",
      tone: savedCount > 0 ? "success" : "primary"
    }
  ];

  for (const [index, row] of rows.entries()) {
    const label = row.label.trim();
    const href = row.href.trim();
    const rowLabel = `Row ${index + 1}`;

    if (!label && !href) {
      checks.push({
        key: `row-${index}-empty`,
        label: `${rowLabel} ignored`,
        help: "Empty rows are not saved.",
        tone: "primary"
      });
      continue;
    }

    if (!label) {
      checks.push({
        key: `row-${index}-label`,
        label: `${rowLabel} needs a label`,
        help: "Rows without labels are ignored before saving.",
        tone: "warning"
      });
      continue;
    }

    const validation: PublicLinkHrefValidation = validatePublicLinkHref(href);

    if (!validation.ok) {
      checks.push({
        key: `row-${index}-href`,
        label: `${rowLabel} will be skipped`,
        help: validation.reason,
        tone: "warning"
      });
      continue;
    }

    if (validation.warning) {
      checks.push({
        key: `row-${index}-warning`,
        label: `${rowLabel} needs review`,
        help: validation.warning,
        tone: "warning"
      });
      continue;
    }

    checks.push({
      key: `row-${index}-ready`,
      label: `${rowLabel} ${validation.kind} link ready`,
      help: `${label} will be saved as ${href}.`,
      tone: "success"
    });
  }

  return checks;
}

function checkSummary(checks: LinkCheck[]) {
  const warnings = checks.filter((check) => check.tone === "warning").length;

  if (warnings > 0) {
    return {
      label: `${warnings} warning${warnings === 1 ? "" : "s"}`,
      tone: "warning" as const
    };
  }

  return {
    label: "ready",
    tone: "success" as const
  };
}

function LinkPreSaveCheck({ checks }: { checks: LinkCheck[] }) {
  const summary = checkSummary(checks);

  return (
    <section
      aria-live="polite"
      className="grid gap-3 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-[var(--nf-surface-muted)] p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black">Pre-save check</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">
            Public links are filtered before they are written to the JSON setting.
          </p>
        </div>
        <Badge tone={summary.tone}>{summary.label}</Badge>
      </div>
      <ul className="grid gap-2">
        {checks.map((check) => (
          <li className="flex gap-2 text-xs leading-5" key={check.key}>
            {check.tone === "success" ? (
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={15} />
            ) : check.tone === "warning" ? (
              <AlertCircle className="mt-0.5 shrink-0 text-amber-700" size={15} />
            ) : (
              <Info className="mt-0.5 shrink-0 text-[var(--nf-primary)]" size={15} />
            )}
            <span>
              <span className={check.tone === "warning" ? "font-black text-amber-800" : "font-black text-[var(--nf-text)]"}>
                {check.label}
              </span>
              <span className="block text-[var(--nf-text-muted)]">{check.help}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LinkListSettingForm({ links }: { links: LinkItem[] }) {
  const [rows, setRows] = useState<LinkItem[]>(links.length > 0 ? links : [{ label: "", href: "" }]);
  const cleanedLinks = useMemo(() => cleanLinks(rows), [rows]);
  const checks = useMemo(() => linkChecks(rows, cleanedLinks.length), [cleanedLinks.length, rows]);
  const serialized = useMemo(() => JSON.stringify(cleanedLinks, null, 2), [cleanedLinks]);

  function updateRow(index: number, key: keyof LinkItem, value: string) {
    setRows((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row))
    );
  }

  function removeRow(index: number) {
    setRows((current) => {
      const next = current.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [{ label: "", href: "" }];
    });
  }

  return (
    <div className="grid gap-3">
      <input name="value" type="hidden" value={serialized} />
      <LinkPreSaveCheck checks={checks} />
      <div className="grid gap-2">
        {rows.map((row, index) => (
          <div className="grid gap-2 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3" key={index}>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_36px]">
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Label
                <input
                  className="nf-field"
                  onChange={(event) => updateRow(index, "label", event.target.value)}
                  placeholder="Archive"
                  type="text"
                  value={row.label}
                />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Link
                <input
                  className="nf-field"
                  onChange={(event) => updateRow(index, "href", event.target.value)}
                  placeholder="/archive"
                  type="text"
                  value={row.href}
                />
              </label>
              <button
                aria-label="Remove link"
                className="nf-button nf-button-secondary self-end p-0"
                onClick={() => removeRow(index)}
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          className="nf-button nf-button-secondary gap-2"
          onClick={() => setRows((current) => [...current, { label: "", href: "" }])}
          type="button"
        >
          <Plus size={16} />
          Add link
        </button>
        <span className="text-xs font-semibold text-[var(--nf-text-muted)]">
          Empty rows are ignored before saving.
        </span>
      </div>
    </div>
  );
}

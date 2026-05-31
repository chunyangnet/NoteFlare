"use client";

import { AlertCircle, CheckCircle2, Info, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  cdnAllowedHosts,
  invalidCdnDataAttributeKeys,
  isLocalCdnHostname,
  JSDELIVR_CDN_HOST,
  normalizeCdnAllowedHost,
  normalizeCdnCrossOrigin,
  normalizeCdnDataAttributes,
  normalizeCdnIntegrity,
  type CdnProvider,
  type CdnUrlIssue,
  validateCdnUrl
} from "@/lib/assets/cdn-rules";
import type { CdnAssetMap, CdnCrossOrigin, CdnScriptStrategy } from "@/lib/types";

type StylesheetRow = {
  id: string;
  href: string;
  integrity: string;
  media: string;
  crossOrigin: "" | CdnCrossOrigin;
};

type ScriptRow = {
  id: string;
  src: string;
  integrity: string;
  strategy: CdnScriptStrategy;
  crossOrigin: "" | CdnCrossOrigin;
  dataJson: string;
};

type DataJsonResult = {
  data?: Record<string, string | number | boolean>;
  droppedKeys: string[];
  invalidAttributeKeys: string[];
  error?: "invalid-json" | "object-required";
};

type CdnCheckItem = {
  help: string;
  key: string;
  label: string;
  tone: "success" | "warning" | "primary";
};

type CdnDiagnostics = {
  activeAssets: number;
  items: CdnCheckItem[];
  summary: string;
  tone: "success" | "warning" | "primary";
};

function text(value?: string | null) {
  return value?.trim() ?? "";
}

function crossOriginValue(value?: CdnCrossOrigin): "" | CdnCrossOrigin {
  return value ?? "";
}

function stylesheetRows(assetMap: CdnAssetMap): StylesheetRow[] {
  const rows = assetMap.stylesheets.map((asset) => ({
    id: text(asset.id),
    href: text(asset.href),
    integrity: text(asset.integrity),
    media: text(asset.media),
    crossOrigin: crossOriginValue(asset.crossOrigin)
  }));

  return rows.length > 0 ? rows : [blankStylesheet()];
}

function scriptRows(assetMap: CdnAssetMap): ScriptRow[] {
  const rows = assetMap.scripts.map((asset) => ({
    id: text(asset.id),
    src: text(asset.src),
    integrity: text(asset.integrity),
    strategy: asset.strategy ?? "afterInteractive",
    crossOrigin: crossOriginValue(asset.crossOrigin),
    dataJson: asset.data && Object.keys(asset.data).length > 0 ? JSON.stringify(asset.data, null, 2) : ""
  }));

  return rows.length > 0 ? rows : [blankScript()];
}

function blankStylesheet(): StylesheetRow {
  return {
    id: "",
    href: "",
    integrity: "",
    media: "",
    crossOrigin: ""
  };
}

function blankScript(): ScriptRow {
  return {
    id: "",
    src: "",
    integrity: "",
    strategy: "afterInteractive",
    crossOrigin: "",
    dataJson: ""
  };
}

function parseDataJsonResult(value: string): DataJsonResult {
  const trimmed = value.trim();

  if (!trimmed) {
    return {
      droppedKeys: [],
      invalidAttributeKeys: []
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        droppedKeys: [],
        invalidAttributeKeys: [],
        error: "object-required"
      };
    }

    const entries = Object.entries(parsed);
    const data = Object.fromEntries(
      entries.filter(
        (entry): entry is [string, string | number | boolean] =>
          typeof entry[1] === "string" || typeof entry[1] === "number" || typeof entry[1] === "boolean"
      )
    );

    return {
      data: Object.keys(data).length > 0 ? data : undefined,
      droppedKeys: entries
        .filter(([, value]) => typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean")
        .map(([key]) => key),
      invalidAttributeKeys: invalidCdnDataAttributeKeys(data)
    };
  } catch {
    return {
      droppedKeys: [],
      invalidAttributeKeys: [],
      error: "invalid-json"
    };
  }
}

function parseDataJson(value: string) {
  return parseDataJsonResult(value).data;
}

function cleanAssetMap(allowedHosts: string[], stylesheets: StylesheetRow[], scripts: ScriptRow[]): CdnAssetMap {
  return {
    allowedHosts: allowedHosts.map(normalizeCdnAllowedHost).filter(Boolean),
    stylesheets: stylesheets
      .map((row) => ({
        id: text(row.id) || undefined,
        href: text(row.href),
        integrity: text(row.integrity) || undefined,
        media: text(row.media) || undefined,
        crossOrigin: row.crossOrigin || undefined
      }))
      .filter((asset) => asset.href.length > 0),
    scripts: scripts
      .map((row) => ({
        id: text(row.id) || undefined,
        src: text(row.src),
        integrity: text(row.integrity) || undefined,
        strategy: row.strategy,
        crossOrigin: row.crossOrigin || undefined,
        data: parseDataJson(row.dataJson)
      }))
      .filter((asset) => asset.src.length > 0)
  };
}

function urlIssueMessage(reason: CdnUrlIssue) {
  const messages = {
    "invalid-url": "Enter a complete URL such as https://cdn.example.com/file.js.",
    "non-https": "Only https:// asset URLs are injected.",
    credentials: "URLs with usernames or passwords are skipped.",
    "host-not-allowed": "This hostname is not allowed by the current CDN provider rules.",
    "local-host": "Local or private network hostnames are skipped in public output.",
    "latest-version": "Pin an exact package version; paths containing latest are skipped."
  };

  return messages[reason];
}

function hasHostShapeIssue(host: string) {
  const normalized = normalizeCdnAllowedHost(host);
  return /^https?:\/\//i.test(normalized) || normalized.includes("/") || normalized.includes(":");
}

function checkIntegrity(rowLabel: string, integrity: string, items: CdnCheckItem[]) {
  if (text(integrity) && !normalizeCdnIntegrity(integrity)) {
    items.push({
      key: `${rowLabel}-integrity`,
      label: `${rowLabel} integrity ignored`,
      help: "Use sha256-, sha384-, or sha512- followed by the base64 digest.",
      tone: "warning"
    });
  }
}

function checkAutoCrossOrigin(rowLabel: string, crossOrigin: "" | CdnCrossOrigin, integrity: string, items: CdnCheckItem[]) {
  const normalizedIntegrity = normalizeCdnIntegrity(integrity);

  if (!crossOrigin && normalizeCdnCrossOrigin(undefined, normalizedIntegrity) === "anonymous") {
    items.push({
      key: `${rowLabel}-cross-origin`,
      label: `${rowLabel} crossOrigin will default`,
      help: "SRI is set, so public output will use crossOrigin=\"anonymous\" unless you choose another mode.",
      tone: "primary"
    });
  }
}

function checkScriptData(rowLabel: string, dataJson: string, items: CdnCheckItem[]) {
  const result = parseDataJsonResult(dataJson);

  if (result.error === "invalid-json") {
    items.push({
      key: `${rowLabel}-data-json`,
      label: `${rowLabel} data JSON ignored`,
      help: "Data attributes must be a valid JSON object.",
      tone: "warning"
    });
    return;
  }

  if (result.error === "object-required") {
    items.push({
      key: `${rowLabel}-data-object`,
      label: `${rowLabel} data JSON ignored`,
      help: "Use a JSON object such as {\"domain\":\"example.com\"}.",
      tone: "warning"
    });
    return;
  }

  if (result.droppedKeys.length > 0) {
    items.push({
      key: `${rowLabel}-data-values`,
      label: `${rowLabel} data values ignored`,
      help: `${result.droppedKeys.join(", ")} must be string, number, or boolean values.`,
      tone: "warning"
    });
  }

  if (result.invalidAttributeKeys.length > 0) {
    items.push({
      key: `${rowLabel}-data-keys`,
      label: `${rowLabel} data keys ignored`,
      help: `${result.invalidAttributeKeys.join(", ")} cannot be normalized to valid data-* attributes.`,
      tone: "warning"
    });
  }

  if (result.data && Object.keys(normalizeCdnDataAttributes(result.data)).length > 0) {
    items.push({
      key: `${rowLabel}-data-ready`,
      label: `${rowLabel} data attributes ready`,
      help: `${Object.keys(normalizeCdnDataAttributes(result.data)).length} data attribute(s) will be added to the script tag.`,
      tone: "success"
    });
  }
}

function buildDiagnostics({
  allowedHosts,
  externalAssetsEnabled,
  provider,
  scripts,
  stylesheets
}: {
  allowedHosts: string[];
  externalAssetsEnabled: boolean;
  provider: CdnProvider;
  scripts: ScriptRow[];
  stylesheets: StylesheetRow[];
}): CdnDiagnostics {
  const assetMap = cleanAssetMap(allowedHosts, stylesheets, scripts);
  const providerHosts = cdnAllowedHosts(provider, assetMap);
  const items: CdnCheckItem[] = [];
  let activeAssets = 0;

  if (!externalAssetsEnabled) {
    return {
      activeAssets: 0,
      items: [
        {
          key: "disabled",
          label: "External assets are disabled",
          help: "This JSON can be saved now, but public pages will not inject it until the enable switch is on.",
          tone: "primary"
        }
      ],
      summary: "Saved but inactive",
      tone: "primary"
    };
  }

  if (provider === "local") {
    return {
      activeAssets: 0,
      items: [
        {
          key: "local-provider",
          label: "Provider is local only",
          help: "The asset map is stored for later, but local mode intentionally injects no external assets.",
          tone: "primary"
        }
      ],
      summary: "Saved but inactive",
      tone: "primary"
    };
  }

  if (provider === "custom") {
    for (const host of allowedHosts.map(normalizeCdnAllowedHost).filter(Boolean)) {
      if (hasHostShapeIssue(host)) {
        items.push({
          key: `host-shape-${host}`,
          label: "Allowed host needs a hostname only",
          help: `${host} includes a protocol, port, or path. Use a bare hostname such as static.example.com.`,
          tone: "warning"
        });
      }

      if (isLocalCdnHostname(host)) {
        items.push({
          key: `host-local-${host}`,
          label: "Allowed host is private",
          help: `${host} is a local or private hostname and matching asset URLs will still be skipped.`,
          tone: "warning"
        });
      }
    }
  }

  if (providerHosts.size === 0) {
    items.push({
      key: "no-hosts",
      label: "No allowed hosts",
      help: provider === "custom" ? "Add at least one custom hostname before assets can load." : "No CDN hosts are active.",
      tone: "warning"
    });
  }

  if (provider === "jsdelivr" && assetMap.allowedHosts.length > 0) {
    items.push({
      key: "jsdelivr-hosts",
      label: "Custom hosts ignored in jsDelivr mode",
      help: `Only ${JSDELIVR_CDN_HOST} is allowed when the provider is jsDelivr.`,
      tone: "primary"
    });
  }

  for (const [index, row] of stylesheets.entries()) {
    const href = text(row.href);

    if (!href) {
      continue;
    }

    const label = `Stylesheet ${index + 1}`;
    const result = validateCdnUrl(href, providerHosts);

    if (!result.ok) {
      items.push({
        key: `style-${index}-url`,
        label: `${label} will be skipped`,
        help: urlIssueMessage(result.reason),
        tone: "warning"
      });
    } else {
      activeAssets += 1;
    }

    checkIntegrity(label, row.integrity, items);
    checkAutoCrossOrigin(label, row.crossOrigin, row.integrity, items);
  }

  for (const [index, row] of scripts.entries()) {
    const src = text(row.src);

    if (!src) {
      continue;
    }

    const label = `Script ${index + 1}`;
    const result = validateCdnUrl(src, providerHosts);

    if (!result.ok) {
      items.push({
        key: `script-${index}-url`,
        label: `${label} will be skipped`,
        help: urlIssueMessage(result.reason),
        tone: "warning"
      });
    } else {
      activeAssets += 1;
    }

    checkIntegrity(label, row.integrity, items);
    checkAutoCrossOrigin(label, row.crossOrigin, row.integrity, items);
    checkScriptData(label, row.dataJson, items);
  }

  const hasWarnings = items.some((item) => item.tone === "warning");
  const configuredAssets =
    stylesheets.filter((row) => text(row.href)).length + scripts.filter((row) => text(row.src)).length;

  if (configuredAssets === 0) {
    return {
      activeAssets: 0,
      items: [
        {
          key: "empty-map",
          label: "No asset URLs configured",
          help: "Add a stylesheet href or script src before this map can inject anything.",
          tone: "primary"
        },
        ...items
      ],
      summary: "No active assets",
      tone: hasWarnings ? "warning" : "primary"
    };
  }

  return {
    activeAssets,
    items:
      activeAssets > 0
        ? [
            {
              key: "active-assets",
              label: `${activeAssets} asset(s) eligible to load`,
              help: "The runtime resolver will still enforce these same rules before public output is injected.",
              tone: hasWarnings ? "primary" : "success"
            },
            ...items
          ]
        : items,
    summary: activeAssets > 0 ? `${activeAssets} active asset(s)` : "No active assets",
    tone: hasWarnings ? "warning" : activeAssets > 0 ? "success" : "primary"
  };
}

function CdnPreSaveCheck({ diagnostics }: { diagnostics: CdnDiagnostics }) {
  const toneClasses = {
    primary: "border-[var(--nf-border)] bg-[var(--nf-surface-muted)]",
    success: "border-emerald-100 bg-emerald-50",
    warning: "border-amber-200 bg-amber-50"
  };

  return (
    <section aria-live="polite" className={`grid gap-3 rounded-[var(--nf-radius-sm)] border p-3 ${toneClasses[diagnostics.tone]}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black">Pre-save check</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">
            Previewed against the current saved CDN switch and provider.
          </p>
        </div>
        <Badge tone={diagnostics.tone}>{diagnostics.summary}</Badge>
      </div>
      <ul className="grid gap-2">
        {diagnostics.items.map((item) => (
          <li className="flex gap-2 text-xs leading-5" key={item.key}>
            {item.tone === "success" ? (
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={15} />
            ) : item.tone === "warning" ? (
              <AlertCircle className="mt-0.5 shrink-0 text-amber-700" size={15} />
            ) : (
              <Info className="mt-0.5 shrink-0 text-[var(--nf-primary)]" size={15} />
            )}
            <span>
              <span className={item.tone === "warning" ? "font-black text-amber-900" : "font-black text-[var(--nf-text)]"}>
                {item.label}
              </span>
              <span className="block text-[var(--nf-text-muted)]">{item.help}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CdnAssetMapSettingForm({
  assetMap,
  externalAssetsEnabled,
  provider
}: {
  assetMap: CdnAssetMap;
  externalAssetsEnabled: boolean;
  provider: CdnProvider;
}) {
  const [allowedHosts, setAllowedHosts] = useState(
    assetMap.allowedHosts.length > 0 ? assetMap.allowedHosts : [""]
  );
  const [stylesheets, setStylesheets] = useState<StylesheetRow[]>(stylesheetRows(assetMap));
  const [scripts, setScripts] = useState<ScriptRow[]>(scriptRows(assetMap));
  const serialized = useMemo(
    () => JSON.stringify(cleanAssetMap(allowedHosts, stylesheets, scripts), null, 2),
    [allowedHosts, stylesheets, scripts]
  );
  const diagnostics = useMemo(
    () => buildDiagnostics({ allowedHosts, externalAssetsEnabled, provider, scripts, stylesheets }),
    [allowedHosts, externalAssetsEnabled, provider, scripts, stylesheets]
  );

  function updateHost(index: number, value: string) {
    setAllowedHosts((current) => current.map((host, hostIndex) => (hostIndex === index ? value : host)));
  }

  function removeHost(index: number) {
    setAllowedHosts((current) => {
      const next = current.filter((_, hostIndex) => hostIndex !== index);
      return next.length > 0 ? next : [""];
    });
  }

  function updateStylesheet(index: number, patch: Partial<StylesheetRow>) {
    setStylesheets((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    );
  }

  function removeStylesheet(index: number) {
    setStylesheets((current) => {
      const next = current.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [blankStylesheet()];
    });
  }

  function updateScript(index: number, patch: Partial<ScriptRow>) {
    setScripts((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    );
  }

  function removeScript(index: number) {
    setScripts((current) => {
      const next = current.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [blankScript()];
    });
  }

  return (
    <div className="grid gap-5">
      <input name="value" type="hidden" value={serialized} />
      <CdnPreSaveCheck diagnostics={diagnostics} />

      <section className="grid gap-3">
        <div>
          <h3 className="text-sm font-black">Allowed hosts</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">
            Custom mode only loads assets from these hostnames. Do not include protocol or path.
          </p>
        </div>
        <div className="grid gap-2">
          {allowedHosts.map((host, index) => (
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_36px]" key={index}>
              <input
                className="nf-field"
                onChange={(event) => updateHost(index, event.target.value)}
                placeholder="static.example.com"
                type="text"
                value={host}
              />
              <button
                aria-label="Remove host"
                className="nf-button nf-button-secondary p-0"
                onClick={() => removeHost(index)}
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <button
          className="nf-button nf-button-secondary w-fit gap-2"
          onClick={() => setAllowedHosts((current) => [...current, ""])}
          type="button"
        >
          <Plus size={16} />
          Add host
        </button>
      </section>

      <section className="grid gap-3">
        <div>
          <h3 className="text-sm font-black">Stylesheets</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">
            Only HTTPS stylesheet URLs that pass the current provider allow rules are injected.
          </p>
        </div>
        {stylesheets.map((row, index) => (
          <div className="grid gap-3 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3" key={index}>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                ID
                <input className="nf-field" onChange={(event) => updateStylesheet(index, { id: event.target.value })} value={row.id} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Href
                <input className="nf-field" onChange={(event) => updateStylesheet(index, { href: event.target.value })} placeholder="https://..." value={row.href} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Integrity
                <input className="nf-field" onChange={(event) => updateStylesheet(index, { integrity: event.target.value })} placeholder="sha384-..." value={row.integrity} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Media
                <input className="nf-field" onChange={(event) => updateStylesheet(index, { media: event.target.value })} placeholder="all" value={row.media} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Cross origin
                <select className="nf-field" onChange={(event) => updateStylesheet(index, { crossOrigin: event.target.value as StylesheetRow["crossOrigin"] })} value={row.crossOrigin}>
                  <option value="">Auto</option>
                  <option value="anonymous">anonymous</option>
                  <option value="use-credentials">use-credentials</option>
                </select>
              </label>
            </div>
            <button className="nf-button nf-button-secondary w-fit gap-2" onClick={() => removeStylesheet(index)} type="button">
              <Trash2 size={16} />
              Remove stylesheet
            </button>
          </div>
        ))}
        <button className="nf-button nf-button-secondary w-fit gap-2" onClick={() => setStylesheets((current) => [...current, blankStylesheet()])} type="button">
          <Plus size={16} />
          Add stylesheet
        </button>
      </section>

      <section className="grid gap-3">
        <div>
          <h3 className="text-sm font-black">Scripts</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">
            Scripts use Next loading strategies and are skipped when URL, host, or SRI validation fails.
          </p>
        </div>
        {scripts.map((row, index) => (
          <div className="grid gap-3 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3" key={index}>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                ID
                <input className="nf-field" onChange={(event) => updateScript(index, { id: event.target.value })} value={row.id} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Src
                <input className="nf-field" onChange={(event) => updateScript(index, { src: event.target.value })} placeholder="https://..." value={row.src} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Integrity
                <input className="nf-field" onChange={(event) => updateScript(index, { integrity: event.target.value })} placeholder="sha384-..." value={row.integrity} />
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Strategy
                <select className="nf-field" onChange={(event) => updateScript(index, { strategy: event.target.value as CdnScriptStrategy })} value={row.strategy}>
                  <option value="afterInteractive">afterInteractive</option>
                  <option value="lazyOnload">lazyOnload</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Cross origin
                <select className="nf-field" onChange={(event) => updateScript(index, { crossOrigin: event.target.value as ScriptRow["crossOrigin"] })} value={row.crossOrigin}>
                  <option value="">Auto</option>
                  <option value="anonymous">anonymous</option>
                  <option value="use-credentials">use-credentials</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                Data attributes JSON
                <textarea
                  className="nf-field min-h-20 font-mono text-xs"
                  onChange={(event) => updateScript(index, { dataJson: event.target.value })}
                  placeholder={'{"domain":"example.com"}'}
                  value={row.dataJson}
                />
              </label>
            </div>
            <button className="nf-button nf-button-secondary w-fit gap-2" onClick={() => removeScript(index)} type="button">
              <Trash2 size={16} />
              Remove script
            </button>
          </div>
        ))}
        <button className="nf-button nf-button-secondary w-fit gap-2" onClick={() => setScripts((current) => [...current, blankScript()])} type="button">
          <Plus size={16} />
          Add script
        </button>
      </section>

      <details className="rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3">
        <summary className="cursor-pointer text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
          Serialized asset map
        </summary>
        <pre className="mt-3 overflow-x-auto text-xs leading-5 text-[var(--nf-text-muted)]">{serialized}</pre>
      </details>
    </div>
  );
}

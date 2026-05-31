import { CheckCircle2, Code2, Globe2, Save, SearchCheck, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { updatePluginAction } from "@/lib/admin/actions";
import { getAdminPluginStates, type AdminPluginState } from "@/lib/admin/repository";

const codeThemes = [
  { value: "github-light", label: "GitHub Light" },
  { value: "github-dark", label: "GitHub Dark" },
  { value: "min-light", label: "Minimal Light" },
  { value: "min-dark", label: "Minimal Dark" },
  { value: "vitesse-light", label: "Vitesse Light" },
  { value: "vitesse-dark", label: "Vitesse Dark" }
];

function booleanConfig(plugin: AdminPluginState, key: string, fallback: boolean) {
  const value = plugin.configJson[key];
  return typeof value === "boolean" ? value : fallback;
}

function stringConfig(plugin: AdminPluginState, key: string, fallback: string) {
  const value = plugin.configJson[key];
  return typeof value === "string" && value.trim() ? value : fallback;
}

function ConfigKey({ name }: { name: string }) {
  return <input name="configKeys" type="hidden" value={name} />;
}

function PluginToggle({ name, description, checked }: { name: string; description: string; checked: boolean }) {
  return (
    <label className="flex items-start gap-3 rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3">
      <input className="mt-1" defaultChecked={checked} name={name} type="checkbox" />
      <span>
        <span className="block text-sm font-black text-[var(--nf-text)]">{description}</span>
        <span className="mt-1 block text-xs leading-5 text-[var(--nf-text-muted)]">
          Stored as a typed plugin option, then filtered by the builtin schema before runtime use.
        </span>
      </span>
    </label>
  );
}

function SeoPluginFields({ plugin }: { plugin: AdminPluginState }) {
  return (
    <div className="grid gap-3">
      <ConfigKey name="openGraph" />
      <ConfigKey name="twitterCard" />
      <ConfigKey name="jsonLdArticle" />
      <ConfigKey name="completenessHints" />
      <PluginToggle
        checked={booleanConfig(plugin, "openGraph", true)}
        description="OpenGraph metadata"
        name="config.openGraph"
      />
      <PluginToggle
        checked={booleanConfig(plugin, "twitterCard", true)}
        description="Twitter Card metadata"
        name="config.twitterCard"
      />
      <PluginToggle
        checked={booleanConfig(plugin, "jsonLdArticle", true)}
        description="Article JSON-LD"
        name="config.jsonLdArticle"
      />
      <PluginToggle
        checked={booleanConfig(plugin, "completenessHints", true)}
        description="Editor completeness hints"
        name="config.completenessHints"
      />
    </div>
  );
}

function CodeHighlightPluginFields({ plugin }: { plugin: AdminPluginState }) {
  const currentTheme = stringConfig(plugin, "theme", "github-light");

  return (
    <div className="grid gap-3">
      <ConfigKey name="theme" />
      <ConfigKey name="lineNumbers" />
      <ConfigKey name="copyButton" />
      <label className="grid gap-2 text-sm font-bold">
        Highlight theme
        <select className="nf-field" defaultValue={currentTheme} name="config.theme">
          {codeThemes.map((theme) => (
            <option key={theme.value} value={theme.value}>
              {theme.label}
            </option>
          ))}
        </select>
      </label>
      <PluginToggle
        checked={booleanConfig(plugin, "lineNumbers", false)}
        description="Show line numbers"
        name="config.lineNumbers"
      />
      <PluginToggle
        checked={booleanConfig(plugin, "copyButton", true)}
        description="Show copy button"
        name="config.copyButton"
      />
    </div>
  );
}

function PluginFields({ plugin }: { plugin: AdminPluginState }) {
  if (plugin.id === "noteflare-seo") {
    return <SeoPluginFields plugin={plugin} />;
  }

  if (plugin.id === "noteflare-code-highlight") {
    return <CodeHighlightPluginFields plugin={plugin} />;
  }

  return (
    <label className="grid gap-2 text-sm font-bold">
      Config JSON
      <textarea
        className="nf-field min-h-28 font-mono text-xs"
        defaultValue={JSON.stringify(plugin.configJson, null, 2)}
        name="configJson"
      />
    </label>
  );
}

function PluginImpact({ plugin }: { plugin: AdminPluginState }) {
  const items =
    plugin.id === "noteflare-seo"
      ? [
          "Public metadata follows plugin toggles",
          "Article JSON-LD can be disabled without changing content",
          "Editor hints surface missing SEO fields"
        ]
      : [
          "Markdown preview and public posts share the same highlighter",
          "Unknown languages safely fall back to sanitized code blocks",
          "Copy buttons are injected only when enabled"
        ];

  return (
    <div className="rounded-[var(--nf-radius-md)] bg-[var(--nf-surface-muted)] p-4">
      <div className="flex items-center gap-2 text-sm font-black">
        <ShieldCheck size={16} />
        Runtime impact
      </div>
      <ul className="mt-3 grid gap-2 text-sm leading-6 text-[var(--nf-text-muted)]">
        {items.map((item) => (
          <li className="flex gap-2" key={item}>
            <CheckCircle2 className="mt-1 shrink-0 text-emerald-600" size={15} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function AdminPluginsPage() {
  const plugins = await getAdminPluginStates();

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Plugins</p>
        <h1 className="mt-1 text-3xl font-black">Controlled extensions</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--nf-text-muted)]">
          Builtin plugins are configured with typed controls, saved through the admin action, and exposed to public
          runtime only when their permissions allow it.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {plugins.map((plugin) => (
          <article className="nf-card p-5" key={plugin.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--nf-radius-sm)] bg-[var(--nf-primary-soft)] text-[var(--nf-primary)]">
                  {plugin.id === "noteflare-seo" ? <SearchCheck size={20} /> : <Code2 size={20} />}
                </span>
                <div>
                  <h2 className="text-xl font-black">{plugin.name}</h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--nf-text-muted)]">{plugin.description}</p>
                </div>
              </div>
              <Badge tone={plugin.enabled ? "success" : "neutral"}>
                {plugin.enabled ? "Enabled" : "Off"}
              </Badge>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {plugin.permissions.map((permission) => (
                <Badge key={permission}>{permission}</Badge>
              ))}
              <Badge tone={plugin.source === "database" ? "primary" : "neutral"}>{plugin.source}</Badge>
            </div>
            <PluginImpact plugin={plugin} />
            <form action={updatePluginAction} className="mt-5 grid gap-4">
              <input name="pluginId" type="hidden" value={plugin.id} />
              <input name="returnTo" type="hidden" value="/admin/plugins" />
              <label className="flex items-center gap-2 text-sm font-bold">
                <input defaultChecked={plugin.enabled} name="enabled" type="checkbox" />
                Enabled
              </label>
              <PluginFields plugin={plugin} />
              <details className="rounded-[var(--nf-radius-sm)] border border-[var(--nf-border)] bg-white p-3">
                <summary className="flex cursor-pointer items-center gap-2 text-xs font-black uppercase tracking-wide text-[var(--nf-text-muted)]">
                  <Globe2 size={14} />
                  Normalized JSON
                </summary>
                <pre className="mt-3 overflow-x-auto text-xs leading-5 text-[var(--nf-text-muted)]">
                  {JSON.stringify(plugin.configJson, null, 2)}
                </pre>
              </details>
              <button className="nf-button nf-button-primary w-fit gap-2" type="submit">
                <Save size={16} />
                Save plugin
              </button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}

import { AlertTriangle, CheckCircle2, Save, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CdnAssetMapSettingForm } from "@/components/admin/CdnAssetMapSettingForm";
import { LinkListSettingForm } from "@/components/admin/LinkListSettingForm";
import { updateSettingAction } from "@/lib/admin/actions";
import { getAdminSiteSettings } from "@/lib/admin/repository";
import type { CdnAssetMap, SiteSettings } from "@/lib/types";

type Section =
  | "site"
  | "theme"
  | "comments"
  | "contact"
  | "security"
  | "cdn"
  | "navigation"
  | "announcement"
  | "maintenance";

type FieldKind = "text" | "textarea" | "boolean" | "number" | "select" | "json" | "links" | "cdnAssetMap";

export type SettingsSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

type FieldConfig = {
  key: string;
  label: string;
  help: string;
  kind: FieldKind;
  valueType: "string" | "boolean" | "number" | "json";
  value: string | number | boolean | unknown;
  cdnContext?: {
    externalAssetsEnabled: boolean;
    provider: SiteSettings["cdnProvider"];
  };
  options?: Array<{ label: string; value: string }>;
};

type SettingsFeedback = {
  tone: "success" | "danger";
  badge: string;
  title: string;
  message: string;
  detail: string;
};

type SettingFeedbackCopy = Omit<SettingsFeedback, "tone" | "badge">;

const settingCopy: Record<
  Section,
  {
    title: string;
    description: string;
    fields: string[];
  }
> = {
  site: {
    title: "Site settings",
    description: "Title, description, logo, social links, footer links, and public identity.",
    fields: ["site.title", "site.description", "site.logo_url", "footer.links"]
  },
  theme: {
    title: "Theme settings",
    description: "Portal or reading mode, density, and future dark-token preferences.",
    fields: ["theme.mode", "theme.density"]
  },
  comments: {
    title: "Comment settings",
    description: "Guest comment policy, default status, old-post close window, and moderation defaults.",
    fields: ["comments.enabled", "comments.default_status", "comments.close_after_days"]
  },
  contact: {
    title: "Contact settings",
    description: "Contact form availability and default review behavior.",
    fields: ["contact.enabled", "contact.default_status"]
  },
  security: {
    title: "Security and Turnstile",
    description: "Optional Turnstile protection for login, comments, and contact forms.",
    fields: [
      "security.turnstile_enabled",
      "security.turnstile_protect_login",
      "security.turnstile_protect_comments",
      "security.turnstile_protect_contact"
    ]
  },
  cdn: {
    title: "CDN and external assets",
    description: "Optional jsDelivr/custom scripts and styles with host allowlists, SRI hints, and local fallback behavior.",
    fields: ["cdn.external_assets_enabled", "cdn.provider", "cdn.asset_map"]
  },
  navigation: {
    title: "Navigation",
    description: "Primary menu and friendly links that are rendered by the public theme.",
    fields: ["navigation.items", "footer.links"]
  },
  announcement: {
    title: "Announcement",
    description: "A lightweight built-in announcement block for the public portal sidebar.",
    fields: ["announcement.enabled", "announcement.content"]
  },
  maintenance: {
    title: "Maintenance mode",
    description: "Temporarily replace public pages with a quiet notice while admin remains available.",
    fields: ["maintenance.enabled", "maintenance.message"]
  }
};

const settingErrorCopy: Record<string, SettingFeedbackCopy> = {
  "supabase-service-env": {
    title: "Settings cannot be saved yet",
    message: "The Supabase service role environment variable is not configured.",
    detail: "Add SUPABASE_SERVICE_ROLE_KEY on the server before using admin settings in a production project."
  },
  "invalid-setting": {
    title: "Setting form was not accepted",
    message: "The submitted setting key, value, or value type was incomplete.",
    detail: "Use one of the tracked setting cards below, or retry from the advanced form with a selected key and value type."
  },
  "unknown-setting": {
    title: "Unknown setting key",
    message: "The server rejected this key because it is not part of the NoteFlare v1 setting registry.",
    detail: "Pick a tracked key from this settings section; unregistered keys are blocked before they can be written."
  },
  "invalid-json": {
    title: "JSON value is invalid",
    message: "The server could not parse the submitted JSON value.",
    detail: "Use valid JSON syntax, or prefer the structured controls for navigation, footer links, and CDN assets."
  },
  "invalid-boolean": {
    title: "Boolean value is invalid",
    message: "The server expected a true or false value for this setting.",
    detail: "Use the toggle card when possible; advanced values may be true, false, on, off, 1, or 0."
  },
  "invalid-number": {
    title: "Number value is invalid",
    message: "The server expected a finite number for this setting.",
    detail: "Use digits only. Comment close windows are saved as whole days between 0 and 3650."
  },
  "invalid-value": {
    title: "Setting value is outside the allowed shape",
    message: "The server normalized the input and found it did not match the allowed value set or size limit.",
    detail: "Check required text, enum choices, JSON shape, URL safety, and maximum field length before saving again."
  },
  "setting-save-failed": {
    title: "Setting was not saved",
    message: "Supabase rejected the setting upsert.",
    detail: "Check database connectivity, migrations, and admin policies, then retry the save."
  }
};

function firstParam(params: Record<string, string | string[] | undefined>, key: string) {
  const value = params[key];

  return Array.isArray(value) ? value[0] : value;
}

async function settingsFeedback(searchParams?: SettingsSearchParams): Promise<SettingsFeedback | null> {
  if (!searchParams) {
    return null;
  }

  const params = await searchParams;
  const error = firstParam(params, "error");

  if (error) {
    const copy = settingErrorCopy[error] ?? {
      title: "Settings action failed",
      message: "The server returned an unrecognized settings error.",
      detail: `Error code: ${error}`
    };

    return {
      tone: "danger",
      badge: "Needs attention",
      ...copy
    };
  }

  if (firstParam(params, "saved")) {
    return {
      tone: "success",
      badge: "Saved",
      title: "Setting saved",
      message: "The value was normalized on the server and written to site settings.",
      detail: "Public settings cache and affected public routes were revalidated after the save."
    };
  }

  return null;
}

function jsonValue(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function fieldsForSection(section: Section, settings: SiteSettings): FieldConfig[] {
  const commonSelects = {
    commentStatus: [
      { label: "Pending review", value: "pending" },
      { label: "Approved", value: "approved" },
      { label: "Spam", value: "spam" },
      { label: "Trash", value: "trash" }
    ],
    messageStatus: [
      { label: "Unread", value: "unread" },
      { label: "Read", value: "read" },
      { label: "Archived", value: "archived" },
      { label: "Spam", value: "spam" }
    ]
  };

  const groups: Record<Section, FieldConfig[]> = {
    site: [
      {
        key: "site.title",
        label: "Site title",
        help: "Shown in the header, metadata, RSS, and static exports.",
        kind: "text",
        valueType: "string",
        value: settings.title
      },
      {
        key: "site.description",
        label: "Site description",
        help: "Used as the default metadata description and public footer copy.",
        kind: "textarea",
        valueType: "string",
        value: settings.description
      },
      {
        key: "site.logo_url",
        label: "Logo URL",
        help: "Optional image URL for future branded theme surfaces.",
        kind: "text",
        valueType: "string",
        value: settings.logoUrl ?? ""
      },
      {
        key: "footer.links",
        label: "Footer links",
        help: "Links shown in the public footer.",
        kind: "links",
        valueType: "json",
        value: settings.footerLinks
      }
    ],
    theme: [
      {
        key: "theme.mode",
        label: "Theme mode",
        help: "Portal emphasizes discovery; reading keeps the public theme quieter.",
        kind: "select",
        valueType: "string",
        value: settings.themeMode,
        options: [
          { label: "Portal", value: "portal" },
          { label: "Reading", value: "reading" }
        ]
      },
      {
        key: "theme.density",
        label: "Admin density",
        help: "Comfortable spacing is calmer; compact shows more information per screen.",
        kind: "select",
        valueType: "string",
        value: settings.themeDensity,
        options: [
          { label: "Comfortable", value: "comfortable" },
          { label: "Compact", value: "compact" }
        ]
      }
    ],
    comments: [
      {
        key: "comments.enabled",
        label: "Allow guest comments",
        help: "When disabled, public posts stop rendering a comment submission form.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.commentsEnabled
      },
      {
        key: "comments.default_status",
        label: "Default comment status",
        help: "Pending review is safest for personal sites.",
        kind: "select",
        valueType: "string",
        value: settings.commentsDefaultStatus,
        options: commonSelects.commentStatus
      },
      {
        key: "comments.close_after_days",
        label: "Close comments after days",
        help: "Use 0 to keep comments open indefinitely.",
        kind: "number",
        valueType: "number",
        value: settings.commentsCloseAfterDays
      }
    ],
    contact: [
      {
        key: "contact.enabled",
        label: "Enable contact form",
        help: "When disabled, the public contact page shows a read-only notice.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.contactEnabled
      },
      {
        key: "contact.default_status",
        label: "Default message status",
        help: "Unread keeps new messages visible in the admin inbox.",
        kind: "select",
        valueType: "string",
        value: settings.contactDefaultStatus,
        options: commonSelects.messageStatus
      }
    ],
    security: [
      {
        key: "security.turnstile_enabled",
        label: "Enable Turnstile",
        help: "Requires Turnstile environment variables before protection can pass validation.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.turnstileEnabled
      },
      {
        key: "security.turnstile_protect_login",
        label: "Protect admin login",
        help: "Reserved for login protection once the public site key is configured.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.turnstileProtectLogin
      },
      {
        key: "security.turnstile_protect_comments",
        label: "Protect comment submissions",
        help: "Comment API will verify Turnstile tokens when this is enabled.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.turnstileProtectComments
      },
      {
        key: "security.turnstile_protect_contact",
        label: "Protect contact submissions",
        help: "Contact API will verify Turnstile tokens when this is enabled.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.turnstileProtectContact
      }
    ],
    cdn: [
      {
        key: "cdn.external_assets_enabled",
        label: "Enable external assets",
        help: "Disabled by default. Only validated HTTPS assets are injected.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.cdnExternalAssetsEnabled
      },
      {
        key: "cdn.provider",
        label: "CDN provider mode",
        help: "Local injects nothing; jsDelivr and custom both use strict allow rules.",
        kind: "select",
        valueType: "string",
        value: settings.cdnProvider,
        options: [
          { label: "Local only", value: "local" },
          { label: "jsDelivr", value: "jsdelivr" },
          { label: "Custom allowlist", value: "custom" }
        ]
      },
      {
        key: "cdn.asset_map",
        label: "Asset map",
        help: "Allowed hosts, stylesheets, scripts, SRI, loading strategy, and data attributes.",
        kind: "cdnAssetMap",
        valueType: "json",
        value: settings.cdnAssetMap,
        cdnContext: {
          externalAssetsEnabled: settings.cdnExternalAssetsEnabled,
          provider: settings.cdnProvider
        }
      }
    ],
    navigation: [
      {
        key: "navigation.items",
        label: "Primary navigation",
        help: "Links shown in the public header navigation.",
        kind: "links",
        valueType: "json",
        value: settings.navigation
      },
      {
        key: "footer.links",
        label: "Footer links",
        help: "Links shown in the public footer.",
        kind: "links",
        valueType: "json",
        value: settings.footerLinks
      }
    ],
    announcement: [
      {
        key: "announcement.enabled",
        label: "Show announcement",
        help: "Controls the public portal announcement block.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.announcementEnabled
      },
      {
        key: "announcement.content",
        label: "Announcement content",
        help: "Short text shown in the public sidebar announcement.",
        kind: "textarea",
        valueType: "string",
        value: settings.announcementContent
      }
    ],
    maintenance: [
      {
        key: "maintenance.enabled",
        label: "Enable maintenance mode",
        help: "Public pages show a maintenance notice while admin remains accessible.",
        kind: "boolean",
        valueType: "boolean",
        value: settings.maintenanceEnabled
      },
      {
        key: "maintenance.message",
        label: "Maintenance message",
        help: "Text shown to visitors while maintenance mode is active.",
        kind: "textarea",
        valueType: "string",
        value: settings.maintenanceMessage
      }
    ]
  };

  return groups[section];
}

function inputValue(field: FieldConfig) {
  if (field.kind === "json") {
    return jsonValue(field.value);
  }

  return typeof field.value === "string" || typeof field.value === "number" ? String(field.value) : "";
}

function linkItems(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (
      typeof item === "object" &&
      item !== null &&
      "label" in item &&
      "href" in item &&
      typeof item.label === "string" &&
      typeof item.href === "string"
    ) {
      return [{ label: item.label, href: item.href }];
    }

    return [];
  });
}

function cdnAssetMap(value: unknown): CdnAssetMap {
  if (
    typeof value === "object" &&
    value !== null &&
    "allowedHosts" in value &&
    "stylesheets" in value &&
    "scripts" in value &&
    Array.isArray(value.allowedHosts) &&
    Array.isArray(value.stylesheets) &&
    Array.isArray(value.scripts)
  ) {
    return value as CdnAssetMap;
  }

  return {
    allowedHosts: [],
    stylesheets: [],
    scripts: []
  };
}

function FieldControl({ field }: { field: FieldConfig }) {
  if (field.kind === "boolean") {
    return (
      <label className="flex items-center gap-3 text-sm font-bold">
        <input defaultChecked={Boolean(field.value)} name="value" type="checkbox" value="true" />
        <input name="value" type="hidden" value="false" />
        Enabled
      </label>
    );
  }

  if (field.kind === "select") {
    return (
      <select className="nf-field" defaultValue={String(field.value)} name="value">
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.kind === "links") {
    return <LinkListSettingForm links={linkItems(field.value)} />;
  }

  if (field.kind === "cdnAssetMap") {
    return (
      <CdnAssetMapSettingForm
        assetMap={cdnAssetMap(field.value)}
        externalAssetsEnabled={field.cdnContext?.externalAssetsEnabled ?? false}
        provider={field.cdnContext?.provider ?? "local"}
      />
    );
  }

  if (field.kind === "textarea" || field.kind === "json") {
    return (
      <textarea
        className={field.kind === "json" ? "nf-field min-h-36 font-mono text-xs" : "nf-field min-h-24"}
        defaultValue={inputValue(field)}
        name="value"
      />
    );
  }

  return (
    <input
      className="nf-field"
      defaultValue={inputValue(field)}
      min={field.kind === "number" ? 0 : undefined}
      name="value"
      type={field.kind === "number" ? "number" : "text"}
    />
  );
}

function SettingCard({ field, returnTo }: { field: FieldConfig; returnTo: string }) {
  return (
    <form action={updateSettingAction} className="nf-card grid gap-4 p-5">
      <input name="returnTo" type="hidden" value={returnTo} />
      <input name="key" type="hidden" value={field.key} />
      <input name="valueType" type="hidden" value={field.valueType} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-black">{field.label}</h2>
          <p className="mt-1 text-sm leading-6 text-[var(--nf-text-muted)]">{field.help}</p>
        </div>
        <Badge tone={field.kind === "json" ? "warning" : "primary"}>{field.key}</Badge>
      </div>
      <FieldControl field={field} />
      <button className="nf-button nf-button-primary w-fit gap-2" type="submit">
        <Save size={16} />
        Save
      </button>
    </form>
  );
}

function AdvancedSettingForm({ config, section }: { config: (typeof settingCopy)[Section]; section: Section }) {
  return (
    <details className="nf-card p-5">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-black">
        <Settings2 size={17} />
        Advanced key/value update
      </summary>
      <form action={updateSettingAction} className="mt-5 grid gap-4">
        <input name="returnTo" type="hidden" value={`/admin/settings/${section}`} />
        <label className="grid gap-2 text-sm font-bold">
          Setting key
          <select className="nf-field" name="key">
            {config.fields.map((field) => (
              <option key={field} value={field}>
                {field}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-bold">
          Value type
          <select className="nf-field" name="valueType">
            <option value="string">String</option>
            <option value="boolean">Boolean</option>
            <option value="number">Number</option>
            <option value="json">JSON</option>
          </select>
        </label>
        <label className="grid gap-2 text-sm font-bold">
          Value
          <textarea className="nf-field min-h-28 font-mono text-sm" name="value" placeholder="New value" />
        </label>
        <button className="nf-button nf-button-secondary w-fit" type="submit">
          Save advanced value
        </button>
      </form>
    </details>
  );
}

function SettingsFeedbackPanel({ feedback }: { feedback: SettingsFeedback }) {
  const isDanger = feedback.tone === "danger";
  const Icon = isDanger ? AlertTriangle : CheckCircle2;
  const toneClasses = isDanger
    ? "border-red-200 bg-red-50 text-red-800"
    : "border-emerald-100 bg-emerald-50 text-emerald-800";
  const iconClass = isDanger ? "text-red-700" : "text-emerald-700";

  return (
    <section aria-live="polite" className={`flex items-start gap-3 rounded-[var(--nf-radius-md)] border p-4 ${toneClasses}`}>
      <Icon className={`mt-0.5 shrink-0 ${iconClass}`} size={18} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-black">{feedback.title}</h2>
          <Badge tone={feedback.tone}>{feedback.badge}</Badge>
        </div>
        <p className="mt-1 text-sm font-semibold">{feedback.message}</p>
        <p className="mt-1 text-sm leading-6 text-[var(--nf-text-muted)]">{feedback.detail}</p>
      </div>
    </section>
  );
}

export async function SettingsPanel({ section, searchParams }: { section: Section; searchParams?: SettingsSearchParams }) {
  const config = settingCopy[section];
  const [settings, feedback] = await Promise.all([getAdminSiteSettings(), settingsFeedback(searchParams)]);
  const fields = fieldsForSection(section, settings);

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Settings</p>
        <h1 className="mt-1 text-3xl font-black">{config.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--nf-text-muted)]">{config.description}</p>
      </div>
      {feedback ? <SettingsFeedbackPanel feedback={feedback} /> : null}
      <div className="nf-card p-5">
        <h2 className="font-black">Tracked setting keys</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {config.fields.map((field) => (
            <Badge key={field} tone="primary">
              {field}
            </Badge>
          ))}
        </div>
        <div className="mt-5 rounded-[var(--nf-radius-md)] bg-[var(--nf-surface-muted)] p-4 text-sm leading-6 text-[var(--nf-text-muted)]">
          Each card saves one setting through the admin-only server action and revalidates affected public paths. JSON
          cards are intentionally explicit because they can change navigation, footer, or asset map structure.
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {fields.map((field) => (
          <SettingCard field={field} key={field.key} returnTo={`/admin/settings/${section}`} />
        ))}
      </div>
      <AdvancedSettingForm config={config} section={section} />
    </section>
  );
}

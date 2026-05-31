import { demoSettings } from "@/lib/data/demo-data";
import { cleanPublicLinks } from "@/lib/links/public-links";
import type {
  Category,
  CdnAssetMap,
  CdnCrossOrigin,
  CdnScriptStrategy,
  Comment,
  ContactMessage,
  MediaItem,
  Post,
  SiteSettings,
  Tag
} from "@/lib/types";

export type SettingRow = {
  key: string;
  value_json: unknown;
};

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number | null;
};

export type TagRow = {
  id: string;
  name: string;
  slug: string;
};

export type PostRow = {
  id: string;
  type: Post["type"];
  title: string;
  slug: string;
  excerpt: string | null;
  content_md: string | null;
  cover_url: string | null;
  status: Post["status"];
  visibility: Post["visibility"];
  published_at: string | null;
  created_at: string;
  updated_at: string;
  seo_title: string | null;
  seo_description: string | null;
  allow_comments: boolean | null;
  comment_count: number | null;
  view_count: number | null;
  like_count: number | null;
  categories: CategoryRow | CategoryRow[] | null;
  post_tags: Array<{ tags: TagRow | TagRow[] | null }> | null;
};

export type CommentRow = {
  id: string;
  post_id: string;
  parent_id: string | null;
  author_name: string;
  author_url: string | null;
  content: string;
  status: Comment["status"];
  moderation_reason: string | null;
  created_at: string;
};

export type MessageRow = {
  id: string;
  name: string;
  website: string | null;
  subject: string | null;
  content: string;
  status: ContactMessage["status"];
  created_at: string;
  updated_at: string;
};

export type MediaRow = {
  id: string;
  bucket: string;
  path: string;
  public_url: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  created_at: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringSetting(settings: Record<string, unknown>, key: string, fallback: string) {
  const value = settings[key];
  return typeof value === "string" ? value : fallback;
}

function booleanSetting(settings: Record<string, unknown>, key: string, fallback: boolean) {
  const value = settings[key];
  return typeof value === "boolean" ? value : fallback;
}

function numberSetting(settings: Record<string, unknown>, key: string, fallback: number) {
  const value = settings[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function commentStatusSetting(settings: Record<string, unknown>, key: string, fallback: SiteSettings["commentsDefaultStatus"]) {
  const value = settings[key];
  return value === "pending" || value === "approved" || value === "spam" || value === "trash" ? value : fallback;
}

function messageStatusSetting(settings: Record<string, unknown>, key: string, fallback: SiteSettings["contactDefaultStatus"]) {
  const value = settings[key];
  return value === "unread" || value === "read" || value === "archived" || value === "spam" ? value : fallback;
}

function linkArraySetting(
  settings: Record<string, unknown>,
  key: string,
  fallback: Array<{ label: string; href: string }>
) {
  const value = settings[key];

  if (!Array.isArray(value)) {
    return fallback;
  }

  const links = cleanPublicLinks(
    value.flatMap((item): Array<{ label: string; href: string }> => {
      if (!isRecord(item) || typeof item.label !== "string" || typeof item.href !== "string") {
        return [];
      }

      return [{ label: item.label, href: item.href }];
    })
  );

  return links.length > 0 ? links : fallback;
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function crossOriginSetting(value: unknown): CdnCrossOrigin | undefined {
  return value === "anonymous" || value === "use-credentials" ? value : undefined;
}

function scriptStrategySetting(value: unknown): CdnScriptStrategy | undefined {
  return value === "afterInteractive" || value === "lazyOnload" ? value : undefined;
}

function dataAttributeSetting(value: unknown) {
  if (!isRecord(value)) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string | number | boolean] =>
        typeof entry[1] === "string" || typeof entry[1] === "number" || typeof entry[1] === "boolean"
    )
  );
}

function cdnAssetMapSetting(settings: Record<string, unknown>, key: string, fallback: CdnAssetMap): CdnAssetMap {
  const value = settings[key];

  if (!isRecord(value)) {
    return fallback;
  }

  return {
    allowedHosts: stringArray(value.allowedHosts),
    stylesheets: Array.isArray(value.stylesheets)
      ? value.stylesheets.flatMap((item) => {
          if (!isRecord(item) || typeof item.href !== "string") {
            return [];
          }

          return [
            {
              id: optionalString(item.id),
              href: item.href,
              integrity: optionalString(item.integrity),
              media: optionalString(item.media),
              crossOrigin: crossOriginSetting(item.crossOrigin)
            }
          ];
        })
      : [],
    scripts: Array.isArray(value.scripts)
      ? value.scripts.flatMap((item) => {
          if (!isRecord(item) || typeof item.src !== "string") {
            return [];
          }

          return [
            {
              id: optionalString(item.id),
              src: item.src,
              integrity: optionalString(item.integrity),
              strategy: scriptStrategySetting(item.strategy),
              crossOrigin: crossOriginSetting(item.crossOrigin),
              data: dataAttributeSetting(item.data)
            }
          ];
        })
      : []
  };
}

export function mapSettings(rows: SettingRow[]): SiteSettings {
  const settings = Object.fromEntries(rows.map((row) => [row.key, row.value_json]));
  const themeMode = stringSetting(settings, "theme.mode", demoSettings.themeMode);
  const themeDensity = stringSetting(settings, "theme.density", demoSettings.themeDensity);
  const cdnProvider = stringSetting(settings, "cdn.provider", demoSettings.cdnProvider);

  return {
    ...demoSettings,
    title: stringSetting(settings, "site.title", demoSettings.title),
    description: stringSetting(settings, "site.description", demoSettings.description),
    logoUrl: stringSetting(settings, "site.logo_url", demoSettings.logoUrl ?? "") || null,
    themeMode: themeMode === "reading" ? "reading" : "portal",
    themeDensity: themeDensity === "compact" ? "compact" : "comfortable",
    commentsEnabled: booleanSetting(settings, "comments.enabled", demoSettings.commentsEnabled),
    commentsDefaultStatus: commentStatusSetting(
      settings,
      "comments.default_status",
      demoSettings.commentsDefaultStatus
    ),
    commentsCloseAfterDays: numberSetting(
      settings,
      "comments.close_after_days",
      demoSettings.commentsCloseAfterDays
    ),
    contactEnabled: booleanSetting(settings, "contact.enabled", demoSettings.contactEnabled),
    contactDefaultStatus: messageStatusSetting(
      settings,
      "contact.default_status",
      demoSettings.contactDefaultStatus
    ),
    turnstileEnabled: booleanSetting(
      settings,
      "security.turnstile_enabled",
      demoSettings.turnstileEnabled
    ),
    turnstileProtectLogin: booleanSetting(
      settings,
      "security.turnstile_protect_login",
      demoSettings.turnstileProtectLogin
    ),
    turnstileProtectComments: booleanSetting(
      settings,
      "security.turnstile_protect_comments",
      demoSettings.turnstileProtectComments
    ),
    turnstileProtectContact: booleanSetting(
      settings,
      "security.turnstile_protect_contact",
      demoSettings.turnstileProtectContact
    ),
    announcementEnabled: booleanSetting(
      settings,
      "announcement.enabled",
      demoSettings.announcementEnabled
    ),
    announcementContent: stringSetting(
      settings,
      "announcement.content",
      demoSettings.announcementContent
    ),
    navigation: linkArraySetting(settings, "navigation.items", demoSettings.navigation),
    footerLinks: linkArraySetting(settings, "footer.links", demoSettings.footerLinks),
    cdnExternalAssetsEnabled: booleanSetting(
      settings,
      "cdn.external_assets_enabled",
      demoSettings.cdnExternalAssetsEnabled
    ),
    cdnProvider: cdnProvider === "jsdelivr" || cdnProvider === "custom" ? cdnProvider : "local",
    cdnAssetMap: cdnAssetMapSetting(settings, "cdn.asset_map", demoSettings.cdnAssetMap),
    maintenanceEnabled: booleanSetting(
      settings,
      "maintenance.enabled",
      demoSettings.maintenanceEnabled
    ),
    maintenanceMessage: stringSetting(
      settings,
      "maintenance.message",
      demoSettings.maintenanceMessage
    )
  };
}

export function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? undefined,
    sortOrder: row.sort_order ?? 0
  };
}

export function mapTag(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug
  };
}

function firstRelation<T>(value: T | T[] | null | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

export function mapPost(row: PostRow): Post {
  const category = firstRelation(row.categories);

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? "",
    contentMd: row.content_md ?? "",
    coverUrl: row.cover_url,
    status: row.status,
    visibility: row.visibility,
    category: category ? mapCategory(category) : null,
    tags:
      row.post_tags?.flatMap((item) => {
        const tag = firstRelation(item.tags);
        return tag ? [mapTag(tag)] : [];
      }) ?? [],
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    allowComments: row.allow_comments ?? true,
    commentCount: row.comment_count ?? 0,
    viewCount: row.view_count ?? 0,
    likeCount: row.like_count ?? 0,
    featured: false
  };
}

export function mapComment(row: CommentRow): Comment {
  return {
    id: row.id,
    postId: row.post_id,
    parentId: row.parent_id,
    authorName: row.author_name,
    authorUrl: row.author_url,
    content: row.content,
    status: row.status,
    moderationReason: row.moderation_reason,
    createdAt: row.created_at
  };
}

export function mapMessage(row: MessageRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    website: row.website,
    subject: row.subject,
    content: row.content,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapMedia(row: MediaRow): MediaItem {
  return {
    id: row.id,
    bucket: row.bucket,
    path: row.path,
    publicUrl: row.public_url,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    width: row.width,
    height: row.height,
    alt: row.alt,
    createdAt: row.created_at
  };
}

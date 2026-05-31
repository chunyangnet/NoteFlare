import {
  demoCategories,
  demoComments,
  demoMediaItems,
  demoMessages,
  demoPosts,
  demoSettings,
  demoTags
} from "@/lib/data/demo-data";
import {
  mapCategory,
  mapComment,
  mapMedia,
  mapMessage,
  mapPost,
  mapSettings,
  mapTag,
  type CategoryRow,
  type CommentRow,
  type MediaRow,
  type MessageRow,
  type PostRow,
  type SettingRow,
  type TagRow
} from "@/lib/data/supabase-mappers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { Category, Comment, ContactMessage, MediaItem, Post, SiteSettings, Tag } from "@/lib/types";
import { builtinPlugins, normalizePluginConfig } from "@/plugins/registry";
import type { BuiltinPlugin } from "@/plugins/types";

const adminPostSelect = `
  id,
  type,
  title,
  slug,
  excerpt,
  content_md,
  cover_url,
  status,
  visibility,
  published_at,
  created_at,
  updated_at,
  seo_title,
  seo_description,
  allow_comments,
  comment_count,
  view_count,
  like_count,
  categories (
    id,
    name,
    slug,
    description,
    sort_order
  ),
  post_tags (
    tags (
      id,
      name,
      slug
    )
  )
`;

export type AdminPluginState = BuiltinPlugin & {
  enabled: boolean;
  configJson: Record<string, unknown>;
  source: "database" | "builtin";
};

export type AdminModerationRule = {
  id: string;
  type: "keyword" | "email_hash" | "ip_hash" | "url_domain";
  pattern: string;
  action: "pending" | "spam" | "block";
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminMaintenanceStats = {
  staleComments: number;
  staleMessages: number;
  oldAuditLogs: number;
  oldUsageSnapshots: number;
  orphanedMedia: number;
  totalMediaBytes: number;
  source: "database" | "demo";
};

type PluginSettingRow = {
  plugin_id: string;
  enabled: boolean;
  config_json: Record<string, unknown> | null;
};

type ModerationRuleRow = {
  id: string;
  type: AdminModerationRule["type"];
  pattern: string;
  action: AdminModerationRule["action"];
  enabled: boolean;
  created_at: string;
  updated_at: string;
};

function adminFallbackPosts() {
  return demoPosts
    .filter((post) => post.type !== "note")
    .toSorted((a, b) => Number(new Date(b.updatedAt)) - Number(new Date(a.updatedAt)));
}

function cutoffIso(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function getAdminPosts(): Promise<Post[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return adminFallbackPosts();
  }

  try {
    const { data, error } = await supabase
      .from("posts")
      .select(adminPostSelect)
      .neq("type", "note")
      .order("updated_at", { ascending: false });

    if (error || !data) {
      return adminFallbackPosts();
    }

    return (data as unknown as PostRow[]).map(mapPost);
  } catch {
    return adminFallbackPosts();
  }
}

export async function getAdminPostById(id: string): Promise<Post | null> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoPosts.find((post) => post.id === id) ?? null;
  }

  try {
    const { data, error } = await supabase
      .from("posts")
      .select(adminPostSelect)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) {
      return demoPosts.find((post) => post.id === id) ?? null;
    }

    return mapPost(data as unknown as PostRow);
  } catch {
    return demoPosts.find((post) => post.id === id) ?? null;
  }
}

export async function getAdminCategories(): Promise<Category[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoCategories.toSorted((a, b) => a.sortOrder - b.sortOrder);
  }

  try {
    const { data, error } = await supabase
      .from("categories")
      .select("id,name,slug,description,sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error || !data) {
      return demoCategories.toSorted((a, b) => a.sortOrder - b.sortOrder);
    }

    return (data as CategoryRow[]).map(mapCategory);
  } catch {
    return demoCategories.toSorted((a, b) => a.sortOrder - b.sortOrder);
  }
}

export async function getAdminTags(): Promise<Tag[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoTags.toSorted((a, b) => a.name.localeCompare(b.name));
  }

  try {
    const { data, error } = await supabase.from("tags").select("id,name,slug").order("name");

    if (error || !data) {
      return demoTags.toSorted((a, b) => a.name.localeCompare(b.name));
    }

    return (data as TagRow[]).map(mapTag);
  } catch {
    return demoTags.toSorted((a, b) => a.name.localeCompare(b.name));
  }
}

export async function getAdminComments(): Promise<Comment[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoComments.toSorted((a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt)));
  }

  try {
    const { data, error } = await supabase
      .from("comments")
      .select("id,post_id,parent_id,author_name,author_url,content,status,moderation_reason,created_at")
      .order("created_at", { ascending: false });

    if (error || !data) {
      return demoComments;
    }

    return (data as CommentRow[]).map(mapComment);
  } catch {
    return demoComments;
  }
}

export async function getAdminModerationRules(): Promise<AdminModerationRule[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return [
      {
        id: "demo-keyword-casino",
        type: "keyword",
        pattern: "casino",
        action: "spam",
        enabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: "demo-keyword-viagra",
        type: "keyword",
        pattern: "viagra",
        action: "spam",
        enabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];
  }

  try {
    const { data, error } = await supabase
      .from("moderation_rules")
      .select("id,type,pattern,action,enabled,created_at,updated_at")
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return (data as ModerationRuleRow[]).map((row) => ({
      id: row.id,
      type: row.type,
      pattern: row.pattern,
      action: row.action,
      enabled: row.enabled,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  } catch {
    return [];
  }
}

export async function getAdminMessages(): Promise<ContactMessage[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoMessages.toSorted((a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt)));
  }

  try {
    const { data, error } = await supabase
      .from("messages")
      .select("id,name,website,subject,content,status,created_at,updated_at")
      .order("created_at", { ascending: false });

    if (error || !data) {
      return demoMessages;
    }

    return (data as MessageRow[]).map(mapMessage);
  } catch {
    return demoMessages;
  }
}

export async function getAdminMediaItems(): Promise<MediaItem[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoMediaItems.toSorted((a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt)));
  }

  try {
    const { data, error } = await supabase
      .from("media")
      .select("id,bucket,path,public_url,mime_type,size_bytes,width,height,alt,created_at")
      .order("created_at", { ascending: false });

    if (error || !data) {
      return demoMediaItems;
    }

    return (data as MediaRow[]).map(mapMedia);
  } catch {
    return demoMediaItems;
  }
}

export async function getAdminMaintenanceStats(retentionDays = 30): Promise<AdminMaintenanceStats> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    const staleComments = demoComments.filter((comment) => comment.status === "spam" || comment.status === "trash").length;
    const staleMessages = demoMessages.filter(
      (message) => message.status === "archived" || message.status === "spam"
    ).length;
    const totalMediaBytes = demoMediaItems.reduce((sum, item) => sum + item.sizeBytes, 0);

    return {
      staleComments,
      staleMessages,
      oldAuditLogs: 0,
      oldUsageSnapshots: 0,
      orphanedMedia: 0,
      totalMediaBytes,
      source: "demo"
    };
  }

  try {
    const olderThan = cutoffIso(retentionDays);
    const [{ count: staleComments }, { count: staleMessages }, { count: oldAuditLogs }, { count: oldUsageSnapshots }, mediaResult, postsResult] =
      await Promise.all([
        supabase.from("comments").select("id", { count: "exact", head: true }).in("status", ["spam", "trash"]),
        supabase.from("messages").select("id", { count: "exact", head: true }).in("status", ["archived", "spam"]),
        supabase.from("audit_logs").select("id", { count: "exact", head: true }).lt("created_at", olderThan),
        supabase.from("usage_snapshots").select("id", { count: "exact", head: true }).lt("created_at", olderThan),
        supabase.from("media").select("id,path,public_url,size_bytes"),
        supabase.from("posts").select("cover_url,content_md")
      ]);

    const media = mediaResult.data ?? [];
    const postContent = (postsResult.data ?? [])
      .map((post) => `${post.cover_url ?? ""}\n${post.content_md ?? ""}`)
      .join("\n");
    const orphanedMedia = media.filter(
      (item) => !postContent.includes(item.public_url ?? "") && !postContent.includes(item.path ?? "")
    ).length;
    const totalMediaBytes = media.reduce((sum, item) => sum + (item.size_bytes ?? 0), 0);

    return {
      staleComments: staleComments ?? 0,
      staleMessages: staleMessages ?? 0,
      oldAuditLogs: oldAuditLogs ?? 0,
      oldUsageSnapshots: oldUsageSnapshots ?? 0,
      orphanedMedia,
      totalMediaBytes,
      source: "database"
    };
  } catch {
    return {
      staleComments: 0,
      staleMessages: 0,
      oldAuditLogs: 0,
      oldUsageSnapshots: 0,
      orphanedMedia: 0,
      totalMediaBytes: 0,
      source: "database"
    };
  }
}

export async function getAdminDashboardStats() {
  const [posts, comments, messages] = await Promise.all([
    getAdminPosts(),
    getAdminComments(),
    getAdminMessages()
  ]);

  return {
    publishedPosts: posts.filter((post) => post.status === "published" && post.type === "post"),
    drafts: posts.filter((post) => post.status === "draft"),
    pendingComments: comments.filter((comment) => comment.status === "pending"),
    unreadMessages: messages.filter((message) => message.status === "unread"),
    recentComments: comments.slice(0, 4)
  };
}

export async function getAdminSiteSettings(): Promise<SiteSettings> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return demoSettings;
  }

  try {
    const { data, error } = await supabase.from("site_settings").select("key,value_json");

    if (error || !data) {
      return demoSettings;
    }

    return mapSettings(data as SettingRow[]);
  } catch {
    return demoSettings;
  }
}

export async function getAdminPluginStates(): Promise<AdminPluginState[]> {
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return builtinPlugins.map((plugin) => ({
      ...plugin,
      enabled: plugin.enabledByDefault,
      configJson: normalizePluginConfig(plugin, plugin.configSchema),
      source: "builtin" as const
    }));
  }

  try {
    const { data, error } = await supabase
      .from("plugin_settings")
      .select("plugin_id,enabled,config_json");

    if (error || !data) {
      throw error;
    }

    const settings = new Map(
      (data as PluginSettingRow[]).map((row) => [row.plugin_id, row])
    );

    return builtinPlugins.map((plugin) => {
      const row = settings.get(plugin.id);

      return {
        ...plugin,
        enabled: row?.enabled ?? plugin.enabledByDefault,
        configJson: normalizePluginConfig(plugin, row?.config_json ?? plugin.configSchema),
        source: row ? ("database" as const) : ("builtin" as const)
      };
    });
  } catch {
    return builtinPlugins.map((plugin) => ({
      ...plugin,
      enabled: plugin.enabledByDefault,
      configJson: normalizePluginConfig(plugin, plugin.configSchema),
      source: "builtin" as const
    }));
  }
}

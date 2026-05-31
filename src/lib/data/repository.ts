import { unstable_cache } from "next/cache";
import { demoCategories, demoComments, demoPosts, demoSettings, demoTags } from "@/lib/data/demo-data";
import {
  mapCategory,
  mapComment,
  mapPost,
  mapSettings,
  mapTag,
  type CategoryRow,
  type CommentRow,
  type PostRow,
  type SettingRow,
  type TagRow
} from "@/lib/data/supabase-mappers";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import type { Category, Comment, Post, SiteSettings, Tag } from "@/lib/types";
import { builtinPlugins, normalizePluginConfig } from "@/plugins/registry";
import type { BuiltinPlugin } from "@/plugins/types";

const publishedPublic = (post: Post) =>
  post.status === "published" && post.visibility === "public" && post.type !== "note";

export type PublicPluginState = BuiltinPlugin & {
  enabled: boolean;
  configJson: Record<string, unknown>;
  source: "database" | "builtin";
};

type PublicPluginSettingRow = {
  plugin_id: string;
  enabled: boolean;
  config_json: Record<string, unknown> | null;
};

const postSelect = `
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

async function fetchSupabaseSettings() {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase.from("site_settings").select("key,value_json");

    if (error || !data) {
      return null;
    }

    return mapSettings(data as SettingRow[]);
  } catch {
    return null;
  }
}

function builtinPluginStates(): PublicPluginState[] {
  return builtinPlugins.map((plugin) => ({
    ...plugin,
    enabled: plugin.enabledByDefault,
    configJson: normalizePluginConfig(plugin, plugin.configSchema),
    source: "builtin" as const
  }));
}

async function fetchSupabasePluginStates() {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("plugin_settings")
      .select("plugin_id,enabled,config_json")
      .in(
        "plugin_id",
        builtinPlugins.map((plugin) => plugin.id)
      );

    if (error || !data) {
      return null;
    }

    const settings = new Map((data as PublicPluginSettingRow[]).map((row) => [row.plugin_id, row]));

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
    return null;
  }
}

async function fetchSupabasePublicContent() {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("posts")
      .select(postSelect)
      .eq("status", "published")
      .eq("visibility", "public")
      .neq("type", "note")
      .order("published_at", { ascending: false });

    if (error || !data) {
      return null;
    }

    return (data as unknown as PostRow[]).map(mapPost);
  } catch {
    return null;
  }
}

async function fetchSupabaseCategories() {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("categories")
      .select("id,name,slug,description,sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error || !data) {
      return null;
    }

    return (data as CategoryRow[]).map(mapCategory);
  } catch {
    return null;
  }
}

async function fetchSupabaseTags() {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase.from("tags").select("id,name,slug").order("name");

    if (error || !data) {
      return null;
    }

    return (data as TagRow[]).map(mapTag);
  } catch {
    return null;
  }
}

async function fetchSupabaseApprovedComments(postId?: string, limit?: number) {
  const supabase = createSupabasePublicClient();

  if (!supabase) {
    return null;
  }

  try {
    let query = supabase
      .from("comments")
      .select("id,post_id,parent_id,author_name,author_url,content,status,moderation_reason,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: postId ? true : false });

    if (postId) {
      query = query.eq("post_id", postId);
    }

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error || !data) {
      return null;
    }

    return (data as CommentRow[]).map(mapComment);
  } catch {
    return null;
  }
}

const getPublishedPublicContent = unstable_cache(
  async (): Promise<Post[]> =>
    (await fetchSupabasePublicContent()) ??
    demoPosts
      .filter((post) => publishedPublic(post))
      .sort((a, b) => Number(new Date(b.publishedAt ?? 0)) - Number(new Date(a.publishedAt ?? 0))),
  ["published-public-content"],
  { revalidate: 300, tags: ["posts"] }
);

export const getSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => (await fetchSupabaseSettings()) ?? demoSettings,
  ["site-settings"],
  { revalidate: 300, tags: ["settings"] }
);

export const getPublicPluginStates = unstable_cache(
  async (): Promise<PublicPluginState[]> => (await fetchSupabasePluginStates()) ?? builtinPluginStates(),
  ["public-plugin-states"],
  { revalidate: 300, tags: ["plugins"] }
);

export async function getPublicPluginState(pluginId: string) {
  return (await getPublicPluginStates()).find((plugin) => plugin.id === pluginId) ?? null;
}

export const getPublishedPosts = unstable_cache(
  async (): Promise<Post[]> =>
    (await getPublishedPublicContent()).filter((post) => post.type === "post"),
  ["published-posts"],
  { revalidate: 300, tags: ["posts"] }
);

export async function getFeaturedPosts() {
  const posts = await getPublishedPosts();
  const featured = posts.filter((post) => post.featured);

  return (featured.length > 0 ? featured : posts).slice(0, 3);
}

export async function getPostBySlug(slug: string) {
  return (await getPublishedPublicContent()).find((post) => post.slug === slug && post.type === "post") ?? null;
}

export async function getPageBySlug(slug: string) {
  return (await getPublishedPublicContent()).find((post) => post.slug === slug && post.type === "page") ?? null;
}

export async function getCategories(): Promise<Category[]> {
  return (await fetchSupabaseCategories()) ?? demoCategories.toSorted((a, b) => a.sortOrder - b.sortOrder);
}

export async function getTags(): Promise<Tag[]> {
  return (await fetchSupabaseTags()) ?? demoTags.toSorted((a, b) => a.name.localeCompare(b.name));
}

export async function getCategoryBySlug(slug: string) {
  return (await getCategories()).find((category) => category.slug === slug) ?? null;
}

export async function getTagBySlug(slug: string) {
  return (await getTags()).find((tag) => tag.slug === slug) ?? null;
}

export async function getPostsByCategory(slug: string) {
  return (await getPublishedPosts()).filter((post) => post.category?.slug === slug);
}

export async function getPostsByTag(slug: string) {
  return (await getPublishedPosts()).filter((post) => post.tags.some((tag) => tag.slug === slug));
}

export async function getApprovedComments(postId: string): Promise<Comment[]> {
  return (
    (await fetchSupabaseApprovedComments(postId)) ??
    demoComments
      .filter((comment) => comment.postId === postId && comment.status === "approved")
      .sort((a, b) => Number(new Date(a.createdAt)) - Number(new Date(b.createdAt)))
  );
}

export async function getRecentComments(limit = 5) {
  return (
    (await fetchSupabaseApprovedComments(undefined, limit)) ??
    demoComments
      .filter((comment) => comment.status === "approved")
      .sort((a, b) => Number(new Date(b.createdAt)) - Number(new Date(a.createdAt)))
      .slice(0, limit)
  );
}

export async function getPopularPosts(limit = 5) {
  return (await getPublishedPosts())
    .toSorted((a, b) => b.commentCount - a.commentCount)
    .slice(0, limit);
}

export async function getSearchIndex() {
  const posts = await getPublishedPosts();

  return posts.map((post) => ({
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    tags: post.tags.map((tag) => tag.name),
    category: post.category?.name ?? null,
    publishedAt: post.publishedAt
  }));
}

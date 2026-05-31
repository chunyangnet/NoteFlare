"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { renderMarkdown, extractPlainText } from "@/content/markdown";
import { parseJsonImport, parseMarkdownImport, type PortablePostInput } from "@/import-export/portable";
import { requireAdmin } from "@/lib/auth/require-admin";
import { normalizeSiteSettingValue } from "@/lib/settings/site-settings";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { hashPrivateValue } from "@/moderation/privacy";
import { getPluginById, normalizePluginConfig } from "@/plugins/registry";
import { getCodeHighlightRuntimeOptions } from "@/plugins/runtime";

const postSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["post", "page", "note"]).default("post"),
  title: z.string().trim().min(1).max(220),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(500).optional(),
  contentMd: z.string().default(""),
  coverUrl: z.string().trim().max(500).optional(),
  categoryId: z.string().trim().optional(),
  tagIds: z.array(z.string().trim().min(1)).default([]),
  seoTitle: z.string().trim().max(220).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  allowComments: z.boolean().default(false),
  status: z.enum(["draft", "published", "scheduled", "private", "trash"]).default("draft"),
  returnTo: z.string().default("/admin/posts")
});

const settingSchema = z.object({
  key: z.string().trim().min(1).max(120),
  value: z.string(),
  valueType: z.enum(["string", "boolean", "number", "json"]).default("string"),
  returnTo: z.string().default("/admin/settings/site")
});

const pluginSchema = z.object({
  pluginId: z.string().trim().min(1).max(120),
  enabled: z.boolean().default(false),
  configJson: z.string().default("{}"),
  returnTo: z.string().default("/admin/plugins")
});

const commentActionSchema = z.object({
  commentId: z.string().trim().min(1),
  action: z.enum(["approve", "spam", "trash", "delete"]),
  returnTo: z.string().default("/admin/comments")
});

const commentReplySchema = z.object({
  commentId: z.string().trim().min(1),
  content: z.string().trim().min(1).max(3000),
  approveParent: z.boolean().default(true),
  returnTo: z.string().default("/admin/comments")
});

const messageActionSchema = z.object({
  messageId: z.string().trim().min(1),
  action: z.enum(["read", "archive", "spam", "delete"]),
  returnTo: z.string().default("/admin/messages")
});

const mediaRecordSchema = z.object({
  bucket: z.string().trim().min(1).max(80).default("public"),
  path: z.string().trim().min(1).max(500),
  publicUrl: z.string().trim().url().max(800),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.coerce.number().int().min(0).max(2 * 1024 * 1024),
  width: z.coerce.number().int().min(1).max(12000).optional(),
  height: z.coerce.number().int().min(1).max(12000).optional(),
  alt: z.string().trim().max(240).optional(),
  returnTo: z.string().default("/admin/media")
});

const mediaUploadSchema = z.object({
  bucket: z.string().trim().min(1).max(80).default("public"),
  path: z.string().trim().max(500).optional(),
  alt: z.string().trim().max(240).optional(),
  returnTo: z.string().default("/admin/media")
});

const markdownImportSchema = z.object({
  markdown: z.string().trim().min(1),
  returnTo: z.string().default("/admin/import")
});

const jsonImportSchema = z.object({
  json: z.string().trim().min(1),
  returnTo: z.string().default("/admin/import")
});

const categorySchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  returnTo: z.string().default("/admin/taxonomy")
});

const tagSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().max(120).optional(),
  returnTo: z.string().default("/admin/taxonomy")
});

const moderationRuleSchema = z.object({
  id: z.string().trim().optional(),
  type: z.enum(["keyword", "email_hash", "ip_hash", "url_domain"]),
  pattern: z.string().trim().min(1).max(240),
  action: z.enum(["pending", "spam", "block"]),
  enabled: z.boolean().default(false),
  returnTo: z.string().default("/admin/comments")
});

const moderationRuleDeleteSchema = z.object({
  ruleId: z.string().trim().min(1),
  returnTo: z.string().default("/admin/comments")
});

const cleanupSchema = z.object({
  task: z.enum(["comments", "messages", "audit_logs", "usage_snapshots", "all"]),
  retentionDays: z.coerce.number().int().min(1).max(3650).default(30),
  returnTo: z.string().default("/admin/maintenance")
});

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

function formBool(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function formStrings(formData: FormData, key: string) {
  return formData.getAll(key).filter((value): value is string => typeof value === "string" && value.trim().length > 0);
}

function formPluginConfig(formData: FormData, plugin: NonNullable<ReturnType<typeof getPluginById>>, fallbackJson: string, returnTo: string) {
  const structuredKeys = formStrings(formData, "configKeys").filter((key) => key in plugin.configSchema);

  if (structuredKeys.length === 0) {
    return normalizePluginConfig(plugin, parseJsonSetting(fallbackJson, returnTo));
  }

  const config = Object.fromEntries(
    structuredKeys.map((key) => {
      const fallback = plugin.configSchema[key];
      const fieldName = `config.${key}`;

      if (typeof fallback === "boolean") {
        return [key, formBool(formData, fieldName)];
      }

      if (typeof fallback === "number") {
        return [key, Number(formString(formData, fieldName) ?? fallback)];
      }

      return [key, formString(formData, fieldName) ?? fallback];
    })
  );

  return normalizePluginConfig(plugin, config);
}

function withQuery(path: string, key: string, value = "1") {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

async function getAdminServiceClient(returnTo: string) {
  await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(returnTo, "error", "supabase-service-env"));
  }

  return supabase;
}

function parseJsonSetting(value: string, returnTo: string) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    redirect(withQuery(returnTo, "error", "invalid-json"));
  }
}

async function writeAuditLog(
  supabase: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  actorId: string,
  action: string,
  targetType: string,
  targetId?: string | null,
  metadata?: Record<string, unknown>
) {
  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId ?? null,
    metadata_json: metadata ?? {}
  });
}

async function refreshCommentCount(
  supabase: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  postId: string
) {
  const { count } = await supabase
    .from("comments")
    .select("id", { count: "exact", head: true })
    .eq("post_id", postId)
    .eq("status", "approved");

  await supabase.from("posts").update({ comment_count: count ?? 0 }).eq("id", postId);
}

async function revalidatePostFromId(
  supabase: NonNullable<ReturnType<typeof createSupabaseServiceClient>>,
  postId: string
) {
  const { data: post } = await supabase.from("posts").select("slug").eq("id", postId).maybeSingle();

  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath("/rss.xml");
  revalidatePath("/sitemap.xml");
  revalidatePath("/categories/[slug]", "page");
  revalidatePath("/tags/[slug]", "page");

  if (post?.slug) {
    revalidatePath(`/posts/${post.slug}`);
  }
}

export async function savePostAction(formData: FormData) {
  const parsed = postSchema.safeParse({
    id: formString(formData, "id"),
    type: formString(formData, "type") ?? "post",
    title: formString(formData, "title"),
    slug: formString(formData, "slug"),
    excerpt: formString(formData, "excerpt"),
    contentMd: formString(formData, "contentMd") ?? "",
    coverUrl: formString(formData, "coverUrl"),
    categoryId: formString(formData, "categoryId"),
    tagIds: formStrings(formData, "tagIds"),
    seoTitle: formString(formData, "seoTitle"),
    seoDescription: formString(formData, "seoDescription"),
    allowComments: formBool(formData, "allowComments"),
    status: formString(formData, "status") ?? "draft",
    returnTo: formString(formData, "returnTo") ?? "/admin/posts"
  });

  if (!parsed.success) {
    redirect(withQuery("/admin/posts", "error", "invalid-post"));
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const slug = input.slug ? slugify(input.slug) : slugify(input.title);
  const contentHtml = await renderMarkdown(input.contentMd, {
    codeHighlight: await getCodeHighlightRuntimeOptions()
  });
  const now = new Date().toISOString();
  const payload = {
    type: input.type,
    title: input.title,
    slug,
    excerpt: input.excerpt ?? "",
    content_md: input.contentMd,
    content_html: contentHtml,
    content_text: extractPlainText(input.contentMd),
    cover_url: input.coverUrl || null,
    status: input.status,
    visibility: "public" as const,
    category_id: input.categoryId || null,
    seo_title: input.seoTitle || null,
    seo_description: input.seoDescription || null,
    allow_comments: input.allowComments,
    published_at: input.status === "published" ? now : null
  };

  const query = input.id
    ? supabase.from("posts").update(payload).eq("id", input.id).select("id,slug").single()
    : supabase.from("posts").insert(payload).select("id,slug").single();

  const { data, error } = await query;

  if (error || !data) {
    redirect(withQuery(input.returnTo, "error", "post-save-failed"));
  }

  const { error: tagDeleteError } = await supabase.from("post_tags").delete().eq("post_id", data.id);

  if (tagDeleteError) {
    redirect(withQuery(input.returnTo, "error", "post-tags-save-failed"));
  }

  if (input.tagIds.length > 0) {
    const { error: tagInsertError } = await supabase.from("post_tags").insert(
      input.tagIds.map((tagId) => ({
        post_id: data.id,
        tag_id: tagId
      }))
    );

    if (tagInsertError) {
      redirect(withQuery(input.returnTo, "error", "post-tags-save-failed"));
    }
  }

  await writeAuditLog(supabase, session.id, input.id ? "posts.update" : "posts.create", "post", data.id, {
    status: input.status,
    type: input.type
  });

  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/archive");
  revalidatePath("/rss.xml");
  revalidatePath("/sitemap.xml");
  revalidatePath("/categories/[slug]", "page");
  revalidatePath("/tags/[slug]", "page");
  revalidatePath(`/posts/${data.slug}`);

  redirect(`/admin/posts/${data.id}?saved=1`);
}

async function insertImportedDraft(post: PortablePostInput, returnTo: string) {
  const supabase = await getAdminServiceClient(returnTo);
  const slug = post.slug ? slugify(post.slug) : slugify(post.title);
  const contentHtml = await renderMarkdown(post.contentMd, {
    codeHighlight: await getCodeHighlightRuntimeOptions()
  });

  const { data, error } = await supabase
    .from("posts")
    .insert({
      type: post.type ?? "post",
      title: post.title,
      slug,
      excerpt: post.excerpt ?? "",
      content_md: post.contentMd,
      content_html: contentHtml,
      content_text: extractPlainText(post.contentMd),
      cover_url: post.coverUrl || null,
      status: "draft",
      visibility: "public" as const,
      seo_title: post.seoTitle || null,
      seo_description: post.seoDescription || null,
      allow_comments: post.allowComments ?? true,
      published_at: null
    })
    .select("id")
    .single();

  if (error || !data) {
    redirect(withQuery(returnTo, "error", "import-save-failed"));
  }

  return data.id as string;
}

export async function importMarkdownAction(formData: FormData) {
  const parsed = markdownImportSchema.safeParse({
    markdown: formString(formData, "markdown"),
    returnTo: formString(formData, "returnTo") ?? "/admin/import"
  });

  if (!parsed.success) {
    redirect("/admin/import?error=invalid-markdown");
  }

  let post: PortablePostInput;

  try {
    post = parseMarkdownImport(parsed.data.markdown);
  } catch {
    redirect(withQuery(parsed.data.returnTo, "error", "invalid-markdown"));
  }

  const id = await insertImportedDraft(post, parsed.data.returnTo);

  revalidateTag("posts", "max");
  redirect(`/admin/posts/${id}?imported=1`);
}

export async function importJsonAction(formData: FormData) {
  const parsed = jsonImportSchema.safeParse({
    json: formString(formData, "json"),
    returnTo: formString(formData, "returnTo") ?? "/admin/import"
  });

  if (!parsed.success) {
    redirect("/admin/import?error=invalid-json");
  }

  let posts: PortablePostInput[];

  try {
    posts = parseJsonImport(parsed.data.json);
  } catch {
    redirect(withQuery(parsed.data.returnTo, "error", "invalid-json"));
  }

  const ids = [];

  for (const post of posts) {
    ids.push(await insertImportedDraft(post, parsed.data.returnTo));
  }

  revalidateTag("posts", "max");
  redirect(ids.length === 1 ? `/admin/posts/${ids[0]}?imported=1` : "/admin/posts?imported=1");
}

export async function updateSettingAction(formData: FormData) {
  const parsed = settingSchema.safeParse({
    key: formString(formData, "key"),
    value: formString(formData, "value") ?? "",
    valueType: formString(formData, "valueType") ?? "string",
    returnTo: formString(formData, "returnTo") ?? "/admin/settings/site"
  });

  if (!parsed.success) {
    redirect("/admin/settings/site?error=invalid-setting");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const normalized = normalizeSiteSettingValue(input.key, input.value, input.valueType);

  if (!normalized.ok) {
    redirect(withQuery(input.returnTo, "error", normalized.error));
  }

  const { error } = await supabase.from("site_settings").upsert({
    key: input.key,
    value_json: normalized.value,
    updated_by: session.id
  });

  if (error) {
    redirect(withQuery(input.returnTo, "error", "setting-save-failed"));
  }

  await writeAuditLog(supabase, session.id, "settings.update", "site_setting", input.key);

  revalidateTag("settings", "max");
  revalidatePath("/");
  revalidatePath("/contact");
  revalidatePath("/rss.xml");
  revalidatePath("/sitemap.xml");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function updatePluginAction(formData: FormData) {
  const parsed = pluginSchema.safeParse({
    pluginId: formString(formData, "pluginId"),
    enabled: formBool(formData, "enabled"),
    configJson: formString(formData, "configJson") ?? "{}",
    returnTo: formString(formData, "returnTo") ?? "/admin/plugins"
  });

  if (!parsed.success) {
    redirect("/admin/plugins?error=invalid-plugin");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();
  const plugin = getPluginById(input.pluginId);

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  if (!plugin) {
    redirect(withQuery(input.returnTo, "error", "invalid-plugin"));
  }

  const config = formPluginConfig(formData, plugin, input.configJson, input.returnTo);
  const { error } = await supabase.from("plugin_settings").upsert({
    plugin_id: input.pluginId,
    enabled: input.enabled,
    config_json: config,
    updated_by: session.id
  });

  if (error) {
    redirect(withQuery(input.returnTo, "error", "plugin-save-failed"));
  }

  await writeAuditLog(supabase, session.id, "plugins.update", "plugin", input.pluginId, {
    enabled: input.enabled
  });

  revalidateTag("settings", "max");
  revalidateTag("posts", "max");
  revalidateTag("plugins", "max");
  revalidatePath("/");
  revalidatePath("/rss.xml");
  revalidatePath("/sitemap.xml");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function moderateCommentAction(formData: FormData) {
  const parsed = commentActionSchema.safeParse({
    commentId: formString(formData, "commentId"),
    action: formString(formData, "action"),
    returnTo: formString(formData, "returnTo") ?? "/admin/comments"
  });

  if (!parsed.success) {
    redirect("/admin/comments?error=invalid-comment-action");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const { data: comment } = await supabase
    .from("comments")
    .select("id,post_id")
    .eq("id", input.commentId)
    .maybeSingle();

  if (!comment) {
    redirect(withQuery(input.returnTo, "error", "comment-not-found"));
  }

  if (input.action === "delete") {
    const { error } = await supabase.from("comments").delete().eq("id", input.commentId);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "comment-save-failed"));
    }
  } else {
    const status = input.action === "approve" ? "approved" : input.action;
    const { error } = await supabase
      .from("comments")
      .update({
        status,
        approved_by: status === "approved" ? session.id : null,
        approved_at: status === "approved" ? new Date().toISOString() : null
      })
      .eq("id", input.commentId);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "comment-save-failed"));
    }
  }

  await refreshCommentCount(supabase, comment.post_id);
  await writeAuditLog(supabase, session.id, `comments.${input.action}`, "comment", input.commentId);
  await revalidatePostFromId(supabase, comment.post_id);
  revalidatePath("/admin/comments");

  redirect(withQuery(input.returnTo, "saved"));
}

export async function replyToCommentAction(formData: FormData) {
  const parsed = commentReplySchema.safeParse({
    commentId: formString(formData, "commentId"),
    content: formString(formData, "content"),
    approveParent: formBool(formData, "approveParent"),
    returnTo: formString(formData, "returnTo") ?? "/admin/comments"
  });

  if (!parsed.success) {
    redirect("/admin/comments?error=invalid-comment-reply");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const { data: parent } = await supabase
    .from("comments")
    .select("id,post_id")
    .eq("id", input.commentId)
    .maybeSingle();

  if (!parent) {
    redirect(withQuery(input.returnTo, "error", "comment-not-found"));
  }

  const now = new Date().toISOString();

  if (input.approveParent) {
    const { error } = await supabase
      .from("comments")
      .update({
        status: "approved",
        approved_by: session.id,
        approved_at: now
      })
      .eq("id", input.commentId);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "comment-save-failed"));
    }
  }

  const { error } = await supabase.from("comments").insert({
    post_id: parent.post_id,
    parent_id: input.commentId,
    author_user_id: session.id,
    author_name: session.displayName,
    author_email_hash: hashPrivateValue(session.email ?? session.id),
    content: input.content,
    status: "approved",
    approved_by: session.id,
    approved_at: now
  });

  if (error) {
    redirect(withQuery(input.returnTo, "error", "comment-reply-failed"));
  }

  await refreshCommentCount(supabase, parent.post_id);
  await writeAuditLog(supabase, session.id, "comments.reply", "comment", input.commentId);
  await revalidatePostFromId(supabase, parent.post_id);
  revalidatePath("/admin/comments");
  redirect(withQuery(input.returnTo, "saved", "reply"));
}

export async function moderateMessageAction(formData: FormData) {
  const parsed = messageActionSchema.safeParse({
    messageId: formString(formData, "messageId"),
    action: formString(formData, "action"),
    returnTo: formString(formData, "returnTo") ?? "/admin/messages"
  });

  if (!parsed.success) {
    redirect("/admin/messages?error=invalid-message-action");
  }

  const input = parsed.data;
  const supabase = await getAdminServiceClient(input.returnTo);

  if (input.action === "delete") {
    const { error } = await supabase.from("messages").delete().eq("id", input.messageId);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "message-save-failed"));
    }
  } else {
    const status = input.action === "read" ? "read" : input.action === "archive" ? "archived" : "spam";
    const { error } = await supabase.from("messages").update({ status }).eq("id", input.messageId);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "message-save-failed"));
    }
  }

  const session = await requireAdmin();
  await writeAuditLog(supabase, session.id, `messages.${input.action}`, "message", input.messageId);
  revalidatePath("/admin/messages");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function upsertCategoryAction(formData: FormData) {
  const parsed = categorySchema.safeParse({
    id: formString(formData, "id"),
    name: formString(formData, "name"),
    slug: formString(formData, "slug"),
    description: formString(formData, "description"),
    sortOrder: formString(formData, "sortOrder") ?? "0",
    returnTo: formString(formData, "returnTo") ?? "/admin/taxonomy"
  });

  if (!parsed.success) {
    redirect("/admin/taxonomy?error=invalid-category");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const slug = input.slug ? slugify(input.slug) : slugify(input.name);
  const payload = {
    name: input.name,
    slug,
    description: input.description || null,
    sort_order: input.sortOrder
  };
  const query = input.id
    ? supabase.from("categories").update(payload).eq("id", input.id).select("id").single()
    : supabase.from("categories").insert(payload).select("id").single();
  const { data, error } = await query;

  if (error || !data) {
    redirect(withQuery(input.returnTo, "error", "category-save-failed"));
  }

  await writeAuditLog(supabase, session.id, input.id ? "categories.update" : "categories.create", "category", data.id);
  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/categories/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/taxonomy");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function deleteCategoryAction(formData: FormData) {
  const id = formString(formData, "id");
  const returnTo = formString(formData, "returnTo") ?? "/admin/taxonomy";

  if (!id) {
    redirect("/admin/taxonomy?error=invalid-category");
  }

  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(returnTo, "error", "supabase-service-env"));
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);

  if (error) {
    redirect(withQuery(returnTo, "error", "category-delete-failed"));
  }

  await writeAuditLog(supabase, session.id, "categories.delete", "category", id);
  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/categories/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/taxonomy");
  redirect(withQuery(returnTo, "saved"));
}

export async function upsertTagAction(formData: FormData) {
  const parsed = tagSchema.safeParse({
    id: formString(formData, "id"),
    name: formString(formData, "name"),
    slug: formString(formData, "slug"),
    returnTo: formString(formData, "returnTo") ?? "/admin/taxonomy"
  });

  if (!parsed.success) {
    redirect("/admin/taxonomy?error=invalid-tag");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const slug = input.slug ? slugify(input.slug) : slugify(input.name);
  const payload = {
    name: input.name,
    slug
  };
  const query = input.id
    ? supabase.from("tags").update(payload).eq("id", input.id).select("id").single()
    : supabase.from("tags").insert(payload).select("id").single();
  const { data, error } = await query;

  if (error || !data) {
    redirect(withQuery(input.returnTo, "error", "tag-save-failed"));
  }

  await writeAuditLog(supabase, session.id, input.id ? "tags.update" : "tags.create", "tag", data.id);
  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/tags/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/taxonomy");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function deleteTagAction(formData: FormData) {
  const id = formString(formData, "id");
  const returnTo = formString(formData, "returnTo") ?? "/admin/taxonomy";

  if (!id) {
    redirect("/admin/taxonomy?error=invalid-tag");
  }

  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(returnTo, "error", "supabase-service-env"));
  }

  const { error } = await supabase.from("tags").delete().eq("id", id);

  if (error) {
    redirect(withQuery(returnTo, "error", "tag-delete-failed"));
  }

  await writeAuditLog(supabase, session.id, "tags.delete", "tag", id);
  revalidateTag("posts", "max");
  revalidatePath("/");
  revalidatePath("/tags/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/taxonomy");
  redirect(withQuery(returnTo, "saved"));
}

export async function upsertModerationRuleAction(formData: FormData) {
  const parsed = moderationRuleSchema.safeParse({
    id: formString(formData, "id"),
    type: formString(formData, "type"),
    pattern: formString(formData, "pattern"),
    action: formString(formData, "action"),
    enabled: formBool(formData, "enabled"),
    returnTo: formString(formData, "returnTo") ?? "/admin/comments"
  });

  if (!parsed.success) {
    redirect("/admin/comments?error=invalid-rule");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const payload = {
    type: input.type,
    pattern: input.pattern,
    action: input.action,
    enabled: input.enabled
  };
  const query = input.id
    ? supabase.from("moderation_rules").update(payload).eq("id", input.id).select("id").single()
    : supabase.from("moderation_rules").insert(payload).select("id").single();
  const { data, error } = await query;

  if (error || !data) {
    redirect(withQuery(input.returnTo, "error", "rule-save-failed"));
  }

  await writeAuditLog(supabase, session.id, input.id ? "moderation_rules.update" : "moderation_rules.create", "moderation_rule", data.id);
  revalidatePath("/admin/comments");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function deleteModerationRuleAction(formData: FormData) {
  const parsed = moderationRuleDeleteSchema.safeParse({
    ruleId: formString(formData, "ruleId"),
    returnTo: formString(formData, "returnTo") ?? "/admin/comments"
  });

  if (!parsed.success) {
    redirect("/admin/comments?error=invalid-rule");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const { error } = await supabase.from("moderation_rules").delete().eq("id", input.ruleId);

  if (error) {
    redirect(withQuery(input.returnTo, "error", "rule-delete-failed"));
  }

  await writeAuditLog(supabase, session.id, "moderation_rules.delete", "moderation_rule", input.ruleId);
  revalidatePath("/admin/comments");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function uploadMediaAction(formData: FormData) {
  const parsed = mediaUploadSchema.safeParse({
    bucket: formString(formData, "bucket") ?? "public",
    path: formString(formData, "path"),
    alt: formString(formData, "alt"),
    returnTo: formString(formData, "returnTo") ?? "/admin/media"
  });

  if (!parsed.success) {
    redirect("/admin/media?error=invalid-media-upload");
  }

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    redirect(withQuery(parsed.data.returnTo, "error", "missing-file"));
  }

  if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
    redirect(withQuery(parsed.data.returnTo, "error", "file-policy"));
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const extension = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
  const baseName = slugify(file.name.replace(/\.[^.]+$/, "")) || "media";
  const datedFolder = new Date().toISOString().slice(0, 7);
  const storagePath = input.path || `uploads/${datedFolder}/${baseName}-${Date.now()}${extension}`;
  const { error: uploadError } = await supabase.storage.from(input.bucket).upload(storagePath, file, {
    contentType: file.type,
    upsert: false
  });

  if (uploadError) {
    redirect(withQuery(input.returnTo, "error", "media-upload-failed"));
  }

  const { data: publicUrlData } = supabase.storage.from(input.bucket).getPublicUrl(storagePath);
  const { error } = await supabase.from("media").insert({
    bucket: input.bucket,
    path: storagePath,
    public_url: publicUrlData.publicUrl,
    mime_type: file.type,
    size_bytes: file.size,
    alt: input.alt || null,
    uploaded_by: session.id
  });

  if (error) {
    redirect(withQuery(input.returnTo, "error", "media-save-failed"));
  }

  await writeAuditLog(supabase, session.id, "media.upload", "media", storagePath, {
    sizeBytes: file.size,
    mimeType: file.type
  });
  revalidatePath("/admin/media");
  redirect(withQuery(input.returnTo, "saved", "uploaded"));
}

export async function addMediaRecordAction(formData: FormData) {
  const parsed = mediaRecordSchema.safeParse({
    bucket: formString(formData, "bucket") ?? "public",
    path: formString(formData, "path"),
    publicUrl: formString(formData, "publicUrl"),
    mimeType: formString(formData, "mimeType"),
    sizeBytes: formString(formData, "sizeBytes"),
    width: formString(formData, "width") || undefined,
    height: formString(formData, "height") || undefined,
    alt: formString(formData, "alt"),
    returnTo: formString(formData, "returnTo") ?? "/admin/media"
  });

  if (!parsed.success) {
    redirect("/admin/media?error=invalid-media");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const { error } = await supabase.from("media").insert({
    bucket: input.bucket,
    path: input.path,
    public_url: input.publicUrl,
    mime_type: input.mimeType,
    size_bytes: input.sizeBytes,
    width: input.width ?? null,
    height: input.height ?? null,
    alt: input.alt || null,
    uploaded_by: session.id
  });

  if (error) {
    redirect(withQuery(input.returnTo, "error", "media-save-failed"));
  }

  await writeAuditLog(supabase, session.id, "media.create_record", "media", input.path);
  revalidatePath("/admin/media");
  redirect(withQuery(input.returnTo, "saved"));
}

export async function deleteUnusedMediaAction(formData: FormData) {
  const returnTo = formString(formData, "returnTo") ?? "/admin/media";
  const supabase = await getAdminServiceClient(returnTo);
  const [{ data: media }, { data: posts }] = await Promise.all([
    supabase.from("media").select("id,bucket,path,public_url"),
    supabase.from("posts").select("cover_url,content_md")
  ]);

  if (!media) {
    redirect(withQuery(returnTo, "error", "media-cleanup-failed"));
  }

  const content = (posts ?? [])
    .map((post) => `${post.cover_url ?? ""}\n${post.content_md ?? ""}`)
    .join("\n");
  const unused = media.filter(
    (item) => !content.includes(item.public_url ?? "") && !content.includes(item.path ?? "")
  );

  if (unused.length === 0) {
    redirect(withQuery(returnTo, "saved", "no-unused"));
  }

  for (const item of unused) {
    await supabase.storage.from(item.bucket).remove([item.path]);
  }

  const { error } = await supabase
    .from("media")
    .delete()
    .in(
      "id",
      unused.map((item) => item.id)
    );

  if (error) {
    redirect(withQuery(returnTo, "error", "media-cleanup-failed"));
  }

  const session = await requireAdmin();
  await writeAuditLog(supabase, session.id, "media.cleanup_unused", "media", null, {
    deleted: unused.length
  });
  revalidatePath("/admin/media");
  redirect(withQuery(returnTo, "saved", `deleted-${unused.length}`));
}

export async function cleanupMaintenanceAction(formData: FormData) {
  const parsed = cleanupSchema.safeParse({
    task: formString(formData, "task"),
    retentionDays: formString(formData, "retentionDays") ?? "30",
    returnTo: formString(formData, "returnTo") ?? "/admin/maintenance"
  });

  if (!parsed.success) {
    redirect("/admin/maintenance?error=invalid-cleanup");
  }

  const input = parsed.data;
  const session = await requireAdmin();
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    redirect(withQuery(input.returnTo, "error", "supabase-service-env"));
  }

  const olderThan = new Date(Date.now() - input.retentionDays * 24 * 60 * 60 * 1000).toISOString();
  let deleted = 0;

  if (input.task === "comments" || input.task === "all") {
    const { count, error } = await supabase
      .from("comments")
      .delete({ count: "exact" })
      .in("status", ["spam", "trash"]);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "cleanup-comments-failed"));
    }

    deleted += count ?? 0;
  }

  if (input.task === "messages" || input.task === "all") {
    const { count, error } = await supabase
      .from("messages")
      .delete({ count: "exact" })
      .in("status", ["archived", "spam"]);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "cleanup-messages-failed"));
    }

    deleted += count ?? 0;
  }

  if (input.task === "audit_logs" || input.task === "all") {
    const { count, error } = await supabase
      .from("audit_logs")
      .delete({ count: "exact" })
      .lt("created_at", olderThan);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "cleanup-audit-failed"));
    }

    deleted += count ?? 0;
  }

  if (input.task === "usage_snapshots" || input.task === "all") {
    const { count, error } = await supabase
      .from("usage_snapshots")
      .delete({ count: "exact" })
      .lt("created_at", olderThan);

    if (error) {
      redirect(withQuery(input.returnTo, "error", "cleanup-usage-failed"));
    }

    deleted += count ?? 0;
  }

  await writeAuditLog(supabase, session.id, "maintenance.cleanup", "maintenance", input.task, {
    deleted,
    retentionDays: input.retentionDays
  });
  revalidatePath("/admin/maintenance");
  revalidatePath("/admin/comments");
  revalidatePath("/admin/messages");
  revalidatePath("/admin/usage");
  redirect(withQuery(input.returnTo, "saved", `deleted-${deleted}`));
}

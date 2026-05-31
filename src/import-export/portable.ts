import { z } from "zod";
import type { Post } from "@/lib/types";

export type PortablePostInput = {
  title: string;
  slug?: string;
  excerpt?: string;
  contentMd: string;
  type?: "post" | "page" | "note";
  coverUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  allowComments?: boolean;
};

const portablePostSchema = z.object({
  title: z.string().trim().min(1).max(220),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(500).optional(),
  contentMd: z.string().optional(),
  content_md: z.string().optional(),
  content: z.string().optional(),
  type: z.enum(["post", "page", "note"]).optional(),
  coverUrl: z.string().trim().max(500).optional(),
  cover_url: z.string().trim().max(500).optional(),
  seoTitle: z.string().trim().max(220).optional(),
  seo_title: z.string().trim().max(220).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  seo_description: z.string().trim().max(320).optional(),
  allowComments: z.boolean().optional(),
  allow_comments: z.boolean().optional()
});

const portableCollectionSchema = z.object({
  posts: z.array(portablePostSchema).optional(),
  pages: z.array(portablePostSchema).optional()
});

const portablePayloadSchema = z.union([
  portablePostSchema,
  z.array(portablePostSchema),
  portableCollectionSchema
]);

function normalizePortablePost(value: z.infer<typeof portablePostSchema>): PortablePostInput {
  return {
    title: value.title,
    slug: value.slug,
    excerpt: value.excerpt,
    contentMd: value.contentMd ?? value.content_md ?? value.content ?? "",
    type: value.type ?? "post",
    coverUrl: value.coverUrl ?? value.cover_url,
    seoTitle: value.seoTitle ?? value.seo_title,
    seoDescription: value.seoDescription ?? value.seo_description,
    allowComments: value.allowComments ?? value.allow_comments ?? true
  };
}

function parseFrontMatter(markdown: string) {
  if (!markdown.startsWith("---\n")) {
    return {
      attributes: {} as Record<string, string>,
      body: markdown.trim()
    };
  }

  const end = markdown.indexOf("\n---", 4);

  if (end === -1) {
    return {
      attributes: {} as Record<string, string>,
      body: markdown.trim()
    };
  }

  const raw = markdown.slice(4, end).trim();
  const body = markdown.slice(end + 4).trim();
  const attributes = Object.fromEntries(
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf(":");

        if (separator === -1) {
          return [line, ""];
        }

        const key = line.slice(0, separator).trim();
        const value = line
          .slice(separator + 1)
          .trim()
          .replace(/^['"]|['"]$/g, "");

        return [key, value];
      })
  );

  return { attributes, body };
}

function firstHeading(markdown: string) {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.startsWith("# "))
    ?.replace(/^#\s+/, "")
    .trim();
}

export function parseMarkdownImport(markdown: string): PortablePostInput {
  const { attributes, body } = parseFrontMatter(markdown);
  const title = attributes.title || firstHeading(body);

  if (!title) {
    throw new Error("Markdown import requires a title in front matter or a first-level heading.");
  }

  return {
    title,
    slug: attributes.slug,
    excerpt: attributes.excerpt ?? attributes.description,
    contentMd: body,
    type: attributes.type === "page" || attributes.type === "note" ? attributes.type : "post",
    coverUrl: attributes.coverUrl ?? attributes.cover_url,
    seoTitle: attributes.seoTitle ?? attributes.seo_title,
    seoDescription: attributes.seoDescription ?? attributes.seo_description,
    allowComments: attributes.allowComments === "false" || attributes.allow_comments === "false" ? false : true
  };
}

export function parseJsonImport(json: string): PortablePostInput[] {
  const parsed = portablePayloadSchema.parse(JSON.parse(json));

  if (Array.isArray(parsed)) {
    return parsed.map(normalizePortablePost);
  }

  if ("title" in parsed) {
    return [normalizePortablePost(parsed)];
  }

  return [...(parsed.posts ?? []), ...(parsed.pages ?? [])].map(normalizePortablePost);
}

function escapeFrontMatterValue(value?: string | null) {
  return JSON.stringify(value ?? "");
}

export function postsToPortableMarkdown(posts: Post[]) {
  return posts
    .map(
      (post) => `---
title: ${escapeFrontMatterValue(post.title)}
slug: ${escapeFrontMatterValue(post.slug)}
type: ${escapeFrontMatterValue(post.type)}
status: ${escapeFrontMatterValue(post.status)}
excerpt: ${escapeFrontMatterValue(post.excerpt)}
published_at: ${escapeFrontMatterValue(post.publishedAt)}
cover_url: ${escapeFrontMatterValue(post.coverUrl)}
seo_title: ${escapeFrontMatterValue(post.seoTitle)}
seo_description: ${escapeFrontMatterValue(post.seoDescription)}
allow_comments: ${post.allowComments}
---

${post.contentMd.trim()}
`
    )
    .join("\n\n<!-- noteflare-post-boundary -->\n\n");
}

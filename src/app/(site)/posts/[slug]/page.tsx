import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleLayout } from "@/theme/components/ArticleLayout";
import { CommentList } from "@/theme/components/CommentList";
import { renderMarkdown } from "@/content/markdown";
import { getApprovedComments, getPostBySlug, getPublishedPosts, getSiteSettings } from "@/lib/data/repository";
import { absoluteUrl } from "@/lib/utils";
import { getCodeHighlightRuntimeOptions, getSeoRuntimeOptions } from "@/plugins/runtime";

type Props = {
  params: Promise<{ slug: string }>;
};

export const revalidate = 300;

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [settings, post, seo] = await Promise.all([getSiteSettings(), getPostBySlug(slug), getSeoRuntimeOptions()]);

  if (!post) {
    return {};
  }

  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt;
  const metadata: Metadata = {
    title: post.seoTitle ?? post.title,
    description
  };

  if (!seo) {
    return metadata;
  }

  metadata.alternates = {
    canonical: absoluteUrl(`/posts/${post.slug}`)
  };

  if (seo.openGraph) {
    metadata.openGraph = {
      title,
      description,
      siteName: settings.title,
      type: "article",
      publishedTime: post.publishedAt ?? undefined,
      images: post.coverUrl ? [post.coverUrl] : undefined
    };
  }

  if (seo.twitterCard) {
    metadata.twitter = {
      card: post.coverUrl ? "summary_large_image" : "summary",
      title,
      description,
      images: post.coverUrl ? [post.coverUrl] : undefined
    };
  }

  return metadata;
}

function isCommentWindowOpen(postPublishedAt: string | null | undefined, closeAfterDays: number) {
  if (!postPublishedAt || closeAfterDays <= 0) {
    return true;
  }

  return Date.now() - Number(new Date(postPublishedAt)) <= closeAfterDays * 24 * 60 * 60 * 1000;
}

function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const [post, settings, seo] = await Promise.all([getPostBySlug(slug), getSiteSettings(), getSeoRuntimeOptions()]);

  if (!post) {
    notFound();
  }

  const codeHighlight = await getCodeHighlightRuntimeOptions();
  const [html, comments] = await Promise.all([
    renderMarkdown(post.contentMd, { codeHighlight }),
    getApprovedComments(post.id)
  ]);
  const commentsOpen =
    settings.commentsEnabled && post.allowComments && isCommentWindowOpen(post.publishedAt, settings.commentsCloseAfterDays);
  const postWithCommentPolicy = {
    ...post,
    allowComments: commentsOpen
  };
  const commentTurnstileSiteKey =
    settings.turnstileEnabled && settings.turnstileProtectComments
      ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      : undefined;
  const jsonLd =
    seo?.jsonLdArticle
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.seoTitle ?? post.title,
          description: post.seoDescription ?? post.excerpt,
          datePublished: post.publishedAt ?? post.createdAt,
          dateModified: post.updatedAt,
          image: post.coverUrl ? [post.coverUrl] : undefined,
          mainEntityOfPage: absoluteUrl(`/posts/${post.slug}`),
          publisher: {
            "@type": "Organization",
            name: settings.title,
            url: absoluteUrl("/")
          }
        }
      : null;

  return (
    <>
      {jsonLd ? (
        <script
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
          type="application/ld+json"
        />
      ) : null}
      <ArticleLayout html={html} post={post}>
        <CommentList comments={comments} post={postWithCommentPolicy} turnstileSiteKey={commentTurnstileSiteKey} />
      </ArticleLayout>
    </>
  );
}

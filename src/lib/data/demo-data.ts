import type {
  Category,
  Comment,
  ContactMessage,
  MediaItem,
  Post,
  SiteSettings,
  Tag,
  UsageSnapshot
} from "@/lib/types";

export const demoCategories: Category[] = [
  {
    id: "cat-build",
    name: "Build Notes",
    slug: "build-notes",
    description: "Engineering notes about keeping a personal site small, fast, and durable.",
    sortOrder: 1
  },
  {
    id: "cat-field",
    name: "Field Journal",
    slug: "field-journal",
    description: "Short essays and practical observations from running an independent blog.",
    sortOrder: 2
  },
  {
    id: "cat-reference",
    name: "Reference",
    slug: "reference",
    description: "Reusable checklists, snippets, and operational guidance.",
    sortOrder: 3
  }
];

export const demoTags: Tag[] = [
  { id: "tag-next", name: "Next.js", slug: "nextjs" },
  { id: "tag-supabase", name: "Supabase", slug: "supabase" },
  { id: "tag-markdown", name: "Markdown", slug: "markdown" },
  { id: "tag-cost", name: "Free Tier", slug: "free-tier" },
  { id: "tag-design", name: "Theme", slug: "theme" }
];

const markdownIntro = `## Why NoteFlare exists

Personal sites deserve the calm ownership of a small blog and the practical controls of a CMS. NoteFlare keeps the expensive paths narrow: public reads stay static where possible, while comments, editing, and usage checks remain server-side.

### Free-tier posture

- Prefer ISR and cached pages for public content.
- Keep search local with a static index.
- Store private identifiers as hashes instead of plain text.
- Treat external usage APIs as optional, cached signals.

\`\`\`ts
export const revalidate = 300;

export async function publishPost(slug: string) {
  revalidatePath("/");
  revalidatePath(\`/posts/\${slug}\`);
}
\`\`\`

This first article also exercises Markdown rendering, headings, lists, and code blocks.`;

const markdownComments = `## A moderation-first comment model

The default comment path is intentionally conservative. Guest comments enter a pending queue, email addresses are hashed, links are marked with safe attributes, and Turnstile can be enabled per surface.

### Practical rules

1. A hidden honeypot catches low-effort spam.
2. Fast submissions receive additional suspicion.
3. Link-heavy comments can be held or marked as spam.
4. Approved comments are the only comments shown publicly.`;

const markdownTheme = `## Portal and reading modes

The built-in theme is a product feature, not a decorative afterthought. Portal mode emphasizes discovery and density. Reading mode gives long-form posts more breathing room.

> A personal site should feel owned, legible, and easy to maintain.

The same content model powers both modes, so the site owner can change rhythm without migrating content.`;

export const demoPosts: Post[] = [
  {
    id: "post-free-tier",
    type: "post",
    title: "Designing a blog CMS that respects free-tier limits",
    slug: "designing-a-blog-cms-that-respects-free-tier-limits",
    excerpt:
      "How NoteFlare narrows dynamic paths, caches public reads, and shows cost risks before they become outages.",
    contentMd: markdownIntro,
    coverUrl:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
    status: "published",
    visibility: "public",
    category: demoCategories[0],
    tags: [demoTags[0], demoTags[1], demoTags[3]],
    publishedAt: "2026-05-30T08:00:00.000Z",
    createdAt: "2026-05-30T06:00:00.000Z",
    updatedAt: "2026-05-30T08:00:00.000Z",
    seoTitle: "Free-tier friendly blog CMS design",
    seoDescription: "A practical architecture note for a Vercel and Supabase friendly personal CMS.",
    allowComments: true,
    commentCount: 2,
    viewCount: 0,
    likeCount: 0,
    featured: true
  },
  {
    id: "post-comments",
    type: "post",
    title: "Guest comments without turning the site into a spam magnet",
    slug: "guest-comments-without-turning-the-site-into-a-spam-magnet",
    excerpt:
      "A privacy-minded moderation flow for nickname, email, website, and content fields.",
    contentMd: markdownComments,
    coverUrl:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
    status: "published",
    visibility: "public",
    category: demoCategories[2],
    tags: [demoTags[1], demoTags[3]],
    publishedAt: "2026-05-29T10:30:00.000Z",
    createdAt: "2026-05-29T09:00:00.000Z",
    updatedAt: "2026-05-29T10:30:00.000Z",
    allowComments: true,
    commentCount: 1,
    viewCount: 0,
    likeCount: 0,
    featured: true
  },
  {
    id: "post-theme",
    type: "post",
    title: "A built-in theme should be a product decision",
    slug: "a-built-in-theme-should-be-a-product-decision",
    excerpt:
      "Portal and reading modes let one personal site shift between content hub and quiet long-form space.",
    contentMd: markdownTheme,
    coverUrl:
      "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=80",
    status: "published",
    visibility: "public",
    category: demoCategories[1],
    tags: [demoTags[2], demoTags[4]],
    publishedAt: "2026-05-28T12:00:00.000Z",
    createdAt: "2026-05-28T11:20:00.000Z",
    updatedAt: "2026-05-28T12:00:00.000Z",
    allowComments: true,
    commentCount: 0,
    viewCount: 0,
    likeCount: 0,
    featured: false
  },
  {
    id: "page-about",
    type: "page",
    title: "About NoteFlare",
    slug: "about",
    excerpt: "A small CMS for people who want ownership without operational drama.",
    contentMd:
      "NoteFlare is a lightweight WordPress-like CMS for personal site owners. It favors Markdown, static-friendly reads, visitor comments with review, and a dashboard that makes hosting limits visible.",
    status: "published",
    visibility: "public",
    category: null,
    tags: [],
    publishedAt: "2026-05-30T08:00:00.000Z",
    createdAt: "2026-05-30T08:00:00.000Z",
    updatedAt: "2026-05-30T08:00:00.000Z",
    allowComments: false,
    commentCount: 0,
    viewCount: 0,
    likeCount: 0
  }
];

export const demoComments: Comment[] = [
  {
    id: "comment-1",
    postId: "post-free-tier",
    authorName: "Mira",
    authorUrl: "https://example.com",
    content: "The static-search point is the one most small blogs overlook.",
    status: "approved",
    createdAt: "2026-05-30T09:05:00.000Z"
  },
  {
    id: "comment-2",
    postId: "post-free-tier",
    authorName: "Chen",
    content: "I like the dashboard-as-guardrail idea. It makes cost control visible.",
    status: "approved",
    createdAt: "2026-05-30T09:30:00.000Z"
  },
  {
    id: "comment-3",
    postId: "post-comments",
    authorName: "Ada",
    content: "Hashing email by default feels right for a personal site.",
    status: "approved",
    createdAt: "2026-05-29T12:10:00.000Z"
  }
];

export const demoMessages: ContactMessage[] = [
  {
    id: "message-1",
    name: "River",
    website: "https://example.com",
    subject: "Hello from a reader",
    content: "I would like to follow the project as it grows.",
    status: "unread",
    createdAt: "2026-05-30T11:00:00.000Z",
    updatedAt: "2026-05-30T11:00:00.000Z"
  }
];

export const demoMediaItems: MediaItem[] = [
  {
    id: "media-1",
    bucket: "public",
    path: "demo/noteflare-cover.jpg",
    publicUrl:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
    mimeType: "image/jpeg",
    sizeBytes: 248000,
    width: 1200,
    height: 800,
    alt: "Laptop on a desk",
    createdAt: "2026-05-30T08:00:00.000Z"
  }
];

export const demoSettings: SiteSettings = {
  title: "NoteFlare",
  description: "A free-tier friendly personal blog CMS with a real writing desk.",
  logoUrl: null,
  themeMode: "portal",
  themeDensity: "comfortable",
  commentsEnabled: true,
  commentsDefaultStatus: "pending",
  commentsCloseAfterDays: 0,
  contactEnabled: true,
  contactDefaultStatus: "unread",
  turnstileEnabled: false,
  turnstileProtectLogin: false,
  turnstileProtectComments: false,
  turnstileProtectContact: false,
  announcementEnabled: true,
  announcementContent: "MVP development is underway: content, comments, plugins, and usage health are being wired together.",
  navigation: [
    { label: "Home", href: "/" },
    { label: "Archive", href: "/archive" },
    { label: "Search", href: "/search" },
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" }
  ],
  footerLinks: [
    { label: "RSS", href: "/rss.xml" },
    { label: "Admin", href: "/admin" }
  ],
  cdnExternalAssetsEnabled: false,
  cdnProvider: "local",
  cdnAssetMap: {
    allowedHosts: [],
    stylesheets: [],
    scripts: []
  },
  maintenanceEnabled: false,
  maintenanceMessage: "The site is temporarily in maintenance mode. Please check back soon."
};

export const demoUsageSnapshots: UsageSnapshot[] = [
  {
    id: "usage-db-size",
    provider: "supabase",
    metricKey: "database_size",
    metricLabel: "Database size",
    usedValue: 78,
    limitValue: 500,
    unit: "MB",
    source: "estimate",
    createdAt: "2026-05-30T10:00:00.000Z"
  },
  {
    id: "usage-storage",
    provider: "supabase",
    metricKey: "storage_size",
    metricLabel: "Storage size",
    usedValue: 96,
    limitValue: 1024,
    unit: "MB",
    source: "estimate",
    createdAt: "2026-05-30T10:00:00.000Z"
  },
  {
    id: "usage-transfer",
    provider: "vercel",
    metricKey: "fast_data_transfer",
    metricLabel: "Fast Data Transfer",
    usedValue: 7.4,
    limitValue: 100,
    unit: "GB",
    source: "manual",
    createdAt: "2026-05-30T10:00:00.000Z"
  },
  {
    id: "usage-functions",
    provider: "vercel",
    metricKey: "function_invocations",
    metricLabel: "Function invocations",
    usedValue: 18000,
    limitValue: 1000000,
    unit: "requests",
    source: "manual",
    createdAt: "2026-05-30T10:00:00.000Z"
  }
];

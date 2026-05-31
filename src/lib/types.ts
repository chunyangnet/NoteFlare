export type PostType = "post" | "page" | "note";
export type PostStatus = "draft" | "published" | "scheduled" | "private" | "trash";
export type ThemeMode = "portal" | "reading";
export type ThemeDensity = "comfortable" | "compact";
export type CdnCrossOrigin = "anonymous" | "use-credentials";
export type CdnScriptStrategy = "afterInteractive" | "lazyOnload";

export type CdnStylesheetAsset = {
  id?: string;
  href: string;
  integrity?: string;
  media?: string;
  crossOrigin?: CdnCrossOrigin;
};

export type CdnScriptAsset = {
  id?: string;
  src: string;
  integrity?: string;
  strategy?: CdnScriptStrategy;
  crossOrigin?: CdnCrossOrigin;
  data?: Record<string, string | number | boolean>;
};

export type CdnAssetMap = {
  allowedHosts: string[];
  stylesheets: CdnStylesheetAsset[];
  scripts: CdnScriptAsset[];
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
};

export type Tag = {
  id: string;
  name: string;
  slug: string;
};

export type CommentStatus = "pending" | "approved" | "spam" | "trash";

export type Comment = {
  id: string;
  postId: string;
  parentId?: string | null;
  authorName: string;
  authorUrl?: string | null;
  content: string;
  status: CommentStatus;
  moderationReason?: string | null;
  createdAt: string;
};

export type MessageStatus = "unread" | "read" | "archived" | "spam";

export type ContactMessage = {
  id: string;
  name: string;
  website?: string | null;
  subject?: string | null;
  content: string;
  status: MessageStatus;
  createdAt: string;
  updatedAt: string;
};

export type MediaItem = {
  id: string;
  bucket: string;
  path: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  alt?: string | null;
  createdAt: string;
};

export type Post = {
  id: string;
  type: PostType;
  title: string;
  slug: string;
  excerpt: string;
  contentMd: string;
  coverUrl?: string | null;
  status: PostStatus;
  visibility: "public" | "private" | "password";
  category?: Category | null;
  tags: Tag[];
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  allowComments: boolean;
  commentCount: number;
  viewCount: number;
  likeCount: number;
  featured?: boolean;
};

export type SiteSettings = {
  title: string;
  description: string;
  logoUrl?: string | null;
  themeMode: ThemeMode;
  themeDensity: ThemeDensity;
  commentsEnabled: boolean;
  commentsDefaultStatus: CommentStatus;
  commentsCloseAfterDays: number;
  contactEnabled: boolean;
  contactDefaultStatus: MessageStatus;
  turnstileEnabled: boolean;
  turnstileProtectLogin: boolean;
  turnstileProtectComments: boolean;
  turnstileProtectContact: boolean;
  announcementEnabled: boolean;
  announcementContent: string;
  navigation: Array<{ label: string; href: string }>;
  footerLinks: Array<{ label: string; href: string }>;
  cdnExternalAssetsEnabled: boolean;
  cdnProvider: "local" | "jsdelivr" | "custom";
  cdnAssetMap: CdnAssetMap;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
};

export type UsageSource = "api" | "sql" | "estimate" | "manual";
export type UsageProvider = "vercel" | "supabase";

export type UsageSnapshot = {
  id: string;
  provider: UsageProvider;
  metricKey: string;
  metricLabel: string;
  usedValue: number;
  limitValue: number | null;
  limitSource?: "env" | "snapshot";
  limitEnvKey?: string;
  unit: string;
  source: UsageSource;
  periodStart?: string | null;
  periodEnd?: string | null;
  createdAt: string;
};

export type UsageHealth = "green" | "yellow" | "orange" | "red" | "unknown";

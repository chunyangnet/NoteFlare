# NoteFlare 数据模型与 API v1

状态：ready-for-dev
创建时间：2026-05-30
目标：在正式编码前固定 v1 的核心数据表、RLS 边界、服务端动作和缓存刷新规则。

## 1. 设计原则

- Postgres 是内容、评论、设置、插件、用量快照的唯一事实来源。
- 前台公开读只读已发布公开内容和已审核评论。
- 后台写操作统一走服务端动作或 Route Handler。
- Supabase RLS 是最后一道权限防线，不能只依赖前端隐藏按钮。
- Service Role key 只允许服务端使用，不进入浏览器、不进入日志、不进入数据库。
- v1 不做多作者平台，但保留 `author_id`，后续可扩展编辑者。

## 2. 核心表

### 2.1 profiles

```text
id uuid pk references auth.users(id)
email text
display_name text
role text admin|editor|viewer
created_at timestamptz
updated_at timestamptz
```

v1 规则：

- 只有 `role = 'admin'` 可进入后台。
- 初始管理员通过 seed 或 Supabase 控制台写入。

### 2.2 posts

```text
id uuid pk
type text post|page|note
title text
slug text unique
excerpt text
content_md text
content_html text nullable
content_text text nullable
toc_json jsonb
cover_url text nullable
status text draft|published|scheduled|private|trash
visibility text public|private|password
password_hash text nullable
author_id uuid references profiles(id)
category_id uuid nullable references categories(id)
published_at timestamptz nullable
created_at timestamptz
updated_at timestamptz
seo_title text nullable
seo_description text nullable
allow_comments boolean default true
comment_count int default 0
view_count int default 0
like_count int default 0
```

v1 规则：

- `note` 只预留，不进入完整 UI。
- `password` 可预留字段和编辑器设置，v1 不默认启用完整访问体验。
- `content_html` 可作为渲染缓存，但输出前仍需经过安全策略约束。

### 2.3 categories / tags / post_tags

```text
categories:
id uuid pk
name text
slug text unique
description text nullable
sort_order int default 0
created_at timestamptz
updated_at timestamptz

tags:
id uuid pk
name text
slug text unique
created_at timestamptz
updated_at timestamptz

post_tags:
post_id uuid references posts(id)
tag_id uuid references tags(id)
primary key(post_id, tag_id)
```

### 2.4 comments

```text
id uuid pk
post_id uuid references posts(id)
parent_id uuid nullable references comments(id)
author_user_id uuid nullable references profiles(id)
author_name text
author_email_hash text
author_email_encrypted text nullable
author_url text nullable
content text
status text pending|approved|spam|trash
ip_hash text nullable
user_agent_hash text nullable
moderation_reason text nullable
approved_by uuid nullable references profiles(id)
approved_at timestamptz nullable
created_at timestamptz
updated_at timestamptz
```

v1 规则：

- 游客评论默认 `pending`。
- 前台只展示 `approved`。
- 邮箱默认只存 hash；若后续做邮件通知，再启用加密邮箱字段。
- `author_url` 输出必须加 `rel="nofollow ugc noopener"`。

### 2.5 messages

联系表单留言。

```text
id uuid pk
name text
email_hash text
email_encrypted text nullable
website text nullable
subject text nullable
content text
status text unread|read|archived|spam
ip_hash text nullable
user_agent_hash text nullable
created_at timestamptz
updated_at timestamptz
```

v1 规则：

- 联系表单可后台关闭。
- 第一版只入库和后台查看，不默认发送邮件。
- 可选 Turnstile。

### 2.6 media

```text
id uuid pk
bucket text
path text
public_url text
mime_type text
size_bytes int
width int nullable
height int nullable
alt text nullable
uploaded_by uuid references profiles(id)
created_at timestamptz
```

v1 规则：

- 单图默认限制 1MB，后台可调到 2MB。
- 只允许管理员上传。
- 媒体清理必须只删除未引用资源。

### 2.7 site_settings

```text
key text pk
value_json jsonb
updated_at timestamptz
updated_by uuid nullable references profiles(id)
```

关键键：

```text
site.title
site.description
site.logo_url
theme.mode
theme.density
editor.password_access_enabled
comments.enabled
comments.default_status
comments.close_after_days
security.turnstile_enabled
security.turnstile_protect_login
security.turnstile_protect_comments
security.turnstile_protect_contact
contact.enabled
contact.default_status
announcement.enabled
announcement.content
navigation.items
footer.links
cdn.external_assets_enabled
cdn.provider
cdn.asset_map
```

`cdn.asset_map` JSON 结构：

```json
{
  "allowedHosts": ["static.example.com"],
  "stylesheets": [
    {
      "id": "theme-css",
      "href": "https://static.example.com/theme.css",
      "integrity": "sha384-...",
      "crossOrigin": "anonymous",
      "media": "all"
    }
  ],
  "scripts": [
    {
      "id": "analytics",
      "src": "https://static.example.com/analytics.js",
      "integrity": "sha384-...",
      "strategy": "lazyOnload",
      "crossOrigin": "anonymous",
      "data": {
        "domain": "example.com"
      }
    }
  ]
}
```

公开布局只注入启用且通过校验的资源：必须是 `https:`，不能包含 URL credentials，不能指向本机/内网主机，不能使用 `latest` 版本路径；`jsdelivr` 模式仅允许 `cdn.jsdelivr.net`，`custom` 模式仅允许 `allowedHosts` 中的主机。

### 2.8 plugin_settings

```text
plugin_id text pk
enabled boolean
config_json jsonb
created_at timestamptz
updated_at timestamptz
updated_by uuid nullable references profiles(id)
```

### 2.9 usage_snapshots

```text
id uuid pk
provider text vercel|supabase
metric_key text
metric_label text
used_value numeric
limit_value numeric nullable
unit text
period_start timestamptz nullable
period_end timestamptz nullable
raw_json jsonb nullable
source text api|sql|estimate|manual
created_at timestamptz
```

v1 规则：

- 外部 API 原始响应可裁剪后保存，禁止保存 token。
- 用量刷新仅管理员可触发。
- 用量数据按小时缓存。

### 2.10 moderation_rules

```text
id uuid pk
type text keyword|email_hash|ip_hash|url_domain
pattern text
action text pending|spam|block
enabled boolean
created_at timestamptz
updated_at timestamptz
```

### 2.11 audit_logs

```text
id uuid pk
actor_id uuid nullable references profiles(id)
action text
target_type text
target_id text
metadata_json jsonb
created_at timestamptz
```

v1 规则：

- 记录后台关键操作。
- 不记录密钥、token、邮箱明文、完整请求头。

## 3. RLS 策略草案

公开允许：

- `posts`: `status = 'published' and visibility = 'public'`
- `categories`, `tags`: 公开读。
- `comments`: `status = 'approved'`
- `site_settings`: 只暴露白名单 key，通过服务端聚合后给前台。Turnstile 场景布尔开关也在公开白名单内，用于决定公开表单是否渲染 Turnstile 小组件；密钥仍只来自环境变量。
- `plugin_settings`: 只允许公开读内置公开插件 `noteflare-seo` 和 `noteflare-code-highlight`，用于前台 SEO 和 Markdown 代码高亮运行时。

管理员允许：

- `profiles.role = 'admin'` 可读写后台管理表。
- 文章、评论、留言、媒体、设置、插件、用量、审核规则、日志由管理员管理。

写入策略：

- 游客评论和联系表单不建议浏览器直接写表，统一走 `app/api/*`。
- `comments`、`messages` 的 IP hash、UA hash、审核状态由服务端写入。
- Turnstile 服务端校验由 `security.turnstile_enabled` 加对应场景开关控制；未开启场景保护时不要求 token。

## 4. 服务端动作与 API

前台 Route Handlers：

```text
POST /api/comments
POST /api/contact
GET /rss.xml
GET /sitemap.xml
```

后台 Server Actions / Route Handlers：

```text
posts.saveDraft
posts.publish
posts.unpublish
posts.moveToTrash
posts.importMarkdown
posts.importJson
comments.approve
comments.replyAndApprove
comments.markSpam
comments.moveToTrash
comments.delete
messages.markRead
messages.archive
messages.markSpam
media.upload
media.deleteUnused
settings.update
plugins.toggle
plugins.updateConfig
usage.refresh
moderation.upsertRule
```

## 5. 缓存与刷新

发布/下架文章：

- revalidate 首页。
- revalidate 文章页。
- revalidate 分类页、标签页。
- revalidate RSS、sitemap。

审核评论：

- revalidate 对应文章页。
- 更新 `posts.comment_count`。

更新主题/导航/公告：

- revalidate 首页和全局 layout 依赖路径。

更新插件配置：

- SEO 插件：revalidate 受影响文章页和首页。
- 代码高亮插件：revalidate 文章页。
- 内置插件状态读取使用 `plugins` cache tag；后台保存插件配置后刷新该 tag 和公开内容路径。

## 6. 开发前门禁

编码前必须先有：

- `supabase/migrations/0001_initial.sql`
- RLS policy SQL。
- `src/lib/supabase/server.ts`
- `src/lib/auth/require-admin.ts`
- `src/lib/validators/*`
- 评论和联系表单的服务端校验。

## 7. 验收清单

- 匿名用户只能读已发布公开文章和已通过评论。
- 匿名评论默认待审。
- 评论邮箱不明文出现在前台和后台列表。
- 管理员可以发布文章并触发刷新。
- Turnstile 未配置时系统可工作；启用后必须服务端校验。
- Service Role key 不进入客户端 bundle。
- 用量快照不保存 token。

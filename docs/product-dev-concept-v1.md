# NoteFlare 产品与研发构思 v1

状态：ready-for-dev
创建时间：2026-05-30
最后检查：2026-05-30
部署约束：Vercel Hobby + Supabase Free 优先
目标用户：个人站长

## 1. 一句话

NoteFlare 是一个免费额度友好的轻量 WordPress-like 个人博客：前台默认有 B2Pro 式内容门户感，后台保留 Typecho 式轻快写作，评论以游客为主并内置审核，插件系统受控扩展，同时后台仪表盘能看到 Vercel 和 Supabase 的用量健康状况。

## 2. 已确认产品决策

- 站点定位：个人博客，不做开放社区和多作者平台。
- 评论模式：博客评论以游客为主，评论者可填写昵称、邮箱和个人博客网站。
- 首批插件：SEO、代码高亮。
- 公告、导航、站点信息、评论策略等基础能力做成后台内置设置，不作为插件。
- 主题方向：默认偏内容门户；后台可切换为更安静的阅读型布局。
- 后台首页：必须内置 Vercel 与 Supabase 剩余额度/用量详情面板。
- 短内容类型先预留，不进入 MVP 主实现。
- 评论邮箱默认只保存 hash；如后续需要邮件通知，再加密保存邮箱。
- 评论头像第一版不接 Gravatar 或其他外部头像服务。
- 后台登录第一版使用 Magic Link / Email OTP，后续可扩展账号密码登录。
- 登录、评论等表单可选接入 Cloudflare Turnstile。
- Markdown/JSON 导入进入规划，不做 WordPress WXR / Typecho 专用导入器。
- 后台可设置外部免费 CDN/JS 源，并保留本地 fallback。
- 外部 CDN/JS 源支持 jsDelivr 预设和自定义 URL 两种方式。
- Turnstile 可分别为后台登录、评论提交、联系表单等场景独立开启或关闭。
- 联系表单作为内置轻功能，可关闭；第一版只入库和后台查看，不默认发送邮件。
- 静态站点导出放到 v1.1，不进入 v1 MVP。
- 部分工程实现可参考 GitHub 上类似开源项目，但必须遵守许可证；NoteFlare 的核心差异化是内嵌美观主题、门户/阅读模式和后台体验。

## 3. 产品边界

### 3.1 要做

- 文章、分类、标签、归档。
- 首页门户布局、文章详情、搜索、RSS、sitemap。
- Markdown-first 后台编辑器。
- 游客评论、评论审核、管理员回复。
- SEO 插件、代码高亮插件。
- 内置公告、导航、站点设置、主题模式设置。
- 媒体上传与基础媒体库。
- 用量仪表盘，展示成本风险和剩余额度估算。
- Markdown/JSON 导入导出。
- 外部 CDN/JS 源配置。
- 可选 Turnstile 防护。
- 可选联系表单与后台留言查看。

### 3.2 不做

- WordPress 完整插件生态。
- 在线上传并执行第三方插件代码。
- 多用户注册社区、论坛、商城、会员支付。
- 实时评论、实时通知。
- 大型图床、视频站、下载站。
- AI 搜索、向量库、自动写作等高消耗功能。
- WordPress WXR / Typecho 专用导入器。
- 纯代码承诺解决国内网络、备案、CDN 节点等基础设施问题。

## 4. 技术架构

```text
Browser
  |
  | static pages / ISR / admin server actions
  v
Vercel + Next.js
  |
  | server-side Supabase client
  v
Supabase
  - Auth
  - Postgres
  - Storage
  - RLS
```

建议技术栈：

- Next.js App Router
- React + TypeScript
- pnpm
- Supabase Postgres/Auth/Storage/RLS
- Markdown 渲染：remark/rehype 生态
- 编辑器：CodeMirror 6
- 样式：Tailwind CSS v4 + design tokens
- 基础后台控件：shadcn/ui
- 部署：Vercel

安装细节以 `docs/framework-installation-v1.md` 为准。

关键原则：

- 前台读访问尽量走静态生成/ISR/CDN。
- 后台、评论提交、评论审核才走动态请求。
- Supabase Service Role key 只在服务端使用。
- 插件 registry 构建期静态导入，后台只控制开关和配置。

## 5. 信息架构

前台：

```text
/
/posts/[slug]
/categories/[slug]
/tags/[slug]
/archive
/search
/about
/links
/contact
/rss.xml
/sitemap.xml
```

后台：

```text
/admin
/admin/posts
/admin/posts/new
/admin/posts/[id]
/admin/comments
/admin/messages
/admin/media
/admin/settings/site
/admin/settings/theme
/admin/settings/comments
/admin/settings/navigation
/admin/settings/announcement
/admin/settings/security
/admin/settings/cdn
/admin/import
/admin/plugins
/admin/usage
```

## 6. 主题系统

### 6.1 主题内嵌

NoteFlare 不做主题上传和主题市场，主题直接内嵌在项目中：

```text
src/theme/
  tokens.ts
  variants.ts
  portal.css
  reading.css
  components/
    SiteHeader.tsx
    PostCard.tsx
    FeaturedGrid.tsx
    SidebarBlock.tsx
    ArticleLayout.tsx
```

后台只允许配置主题模式与展示密度：

- `portal`：门户感，信息密度高，有精选区、侧栏、热门、标签、最新评论。
- `reading`：阅读感，减少侧栏和运营位，文章列表更安静。

### 6.2 B2Pro 风格参考

参考方向：

- 首页内容聚合感。
- 文章卡片有封面、分类、摘要、作者、评论数。
- 侧栏承载热门文章、标签、公告、友链。
- 评论区有轻社区感。

明确边界：

- 不复制 B2Pro 代码、素材、截图和商业图标。
- 不做商城、圈子、问答、付费内容等重能力。
- 只吸收“内容站的组织方式”和“门户感层级”。

## 7. 后台写作体验

编辑器参考 Typecho 的轻量写作体验：

```text
顶部栏：返回 / 保存草稿 / 预览 / 发布
主编辑区：标题 + Markdown 编辑器
侧边栏：状态、slug、分类、标签、封面、摘要、SEO
底部状态：字数、保存状态、更新时间
```

MVP 能力：

- Markdown 编辑。
- 预览。
- 自动保存草稿。
- 标题生成 slug，可手动改。
- 封面上传。
- 分类/标签。
- 摘要和 SEO 字段。
- 发布、下架、草稿。

增强能力：

- 粘贴图片上传。
- 拖拽图片上传。
- 代码块语言选择。
- 目录预览。
- 文章修订历史。
- Markdown/JSON 导入器。
- 文章密码访问设置项，MVP 先预留字段和编辑器入口，不默认启用完整体验。

## 8. 评论与审核

评论者字段：

- 昵称，必填。
- 邮箱，必填但不公开。
- 个人网站，可选。
- 评论内容，必填。

评论状态：

```text
pending   待审
approved  已通过
spam      垃圾
trash     回收站
```

默认策略：

- 游客评论默认进入待审。
- 已通过邮箱 hash 可配置为后续自动通过，但第一版建议关闭。
- 邮箱默认只保存 hash；如后续要邮件通知，再使用服务端加密保存邮箱原文。
- 第一版不接 Gravatar 或其他外部头像服务。
- 评论者网站链接需要 `rel="nofollow ugc noopener"`。
- 管理员回复后可选择同时通过评论。

反垃圾：

- Honeypot 隐藏字段。
- 时间阈值：打开页面过快提交判定高风险。
- 邮箱 hash / IP hash 频率限制。
- 链接数量限制。
- 敏感词和黑名单。
- 评论长度限制。
- 旧文章自动关闭评论，可配置。
- 可选接入 Cloudflare Turnstile，保护评论提交接口。

隐私：

- 邮箱不公开，数据库建议保存 hash + 可选加密邮箱。
- IP 不明文长期保存，只保存 hash。
- 审核日志不记录完整敏感请求头。

## 9. 插件系统

### 9.1 插件定位

NoteFlare 插件不是 WordPress PHP 插件复刻，而是受控扩展点：

- 代码随仓库发布。
- 后台只控制启用、停用和配置。
- 插件权限显式声明。
- 插件不能执行数据库里的任意代码。

### 9.2 首批插件

SEO 插件：

- meta title/description。
- Open Graph。
- Twitter Card。
- canonical。
- JSON-LD Article。
- robots 和 sitemap 协同。

代码高亮插件：

- Markdown code block 高亮。
- 支持常见语言。
- 可选主题。
- 复制代码按钮。
- 行号开关。

### 9.3 内置设置而非插件

以下能力作为后台基础设置：

- 公告栏。
- 导航菜单。
- 站点标题、描述、logo。
- 社交链接。
- 评论策略。
- 联系表单开关与接收策略。
- 主题模式。
- 备案/页脚信息。

### 9.4 插件扩展点

前台：

- `site.head`
- `home.beforeFeed`
- `post.beforeContent`
- `post.afterContent`
- `post.sidebar`
- `comment.beforeSubmit`

后台：

- `admin.plugins.panel`
- `editor.toolbar`
- `editor.preview`

数据：

- `post.beforeSave`
- `post.afterPublish`
- `sitemap.collect`
- `rss.collect`

## 9.5 开源参考策略

NoteFlare 可以参考 GitHub 上类似开源博客/CMS 项目的工程实现，但不能把“参考”变成复制。

可参考：

- Next.js + Markdown 的内容渲染管线。
- Supabase Auth/RLS 的项目组织方式。
- 后台表格、表单、媒体库、评论审核的交互模式。
- RSS、sitemap、SEO、代码高亮的常见实现。
- Markdown/JSON 导入导出的数据映射方式。

约束：

- 优先参考 MIT、Apache-2.0、BSD 等宽松许可证项目。
- GPL/AGPL 项目只做思路研究，不复制代码进入 NoteFlare。
- 不复制他人主题、组件视觉、品牌素材、插图、样式文件。
- 如果引入第三方代码，必须记录来源、许可证和修改点。
- 主题视觉、门户/阅读双模式、后台体验和额度仪表盘必须作为 NoteFlare 的原创核心。

差异化：

- 类似项目常把主题当普通模板，NoteFlare 要把内嵌主题做成核心产品能力。
- 默认门户感要足够成熟，阅读模式也要可配置，而不是只有一套极简博客皮肤。
- 后台首页不是普通统计卡片，而是围绕免费额度稳定运行设计的站点健康面板。

## 10. 用量与额度仪表盘

### 10.1 目标

后台首页必须直接告诉站长：

- 当前是否还在免费额度安全区。
- 哪些项目最接近超限。
- 最近 7 天/30 天消耗趋势。
- 应该做什么来降低消耗。

### 10.2 Vercel 面板

建议展示：

- Fast Data Transfer 已用/剩余。
- Function Invocations 已用/剩余。
- Function CPU Hours 已用/剩余。
- Edge Requests 或相关请求量。
- 最近部署状态。
- 项目域名与构建状态。

数据来源策略：

- 优先：Vercel 官方 Usage/Cost/Billing API 或 Vercel CLI 输出。
- 兜底：后台配置 Vercel Dashboard 链接，无法读取时展示“需去 Vercel 查看”的明确状态。
- 本地缓存：每天或每几小时拉一次，不要每次打开后台都请求外部 API。

注意：

- Vercel API 能力会随账号、团队和计划变化。NoteFlare 不能假设所有 Hobby 用户都能拿到完整 billing 明细。
- Vercel token 只保存在服务端环境变量中。

### 10.3 Supabase 面板

建议展示：

- Database size 已用/剩余。
- Storage size 已用/剩余。
- Egress 已用/剩余。
- Auth MAU 已用/剩余。
- Edge Functions 用量，若使用。
- 项目暂停风险提示。
- 最近数据库增长趋势。

数据来源策略：

- 数据库大小：用 SQL 查询 `pg_database_size(current_database())`。
- 表大小：用 `pg_total_relation_size` 汇总 posts/comments/media/audit_logs。
- Storage 元数据：优先用 Supabase Storage API 或本地 media 表估算。
- Egress/MAU：优先使用 Supabase Management API/Analytics；不可用时显示官方 dashboard 链接和“未授权/无法读取”状态。
- 所有外部 API 数据做缓存，避免后台面板本身消耗额度。

### 10.4 健康评分

后台首页可以给一个简单评分：

```text
绿色：所有核心用量 < 60%
黄色：任一核心用量 >= 60%
橙色：任一核心用量 >= 80%
红色：任一核心用量 >= 90% 或数据库接近只读风险
```

建议动作：

- 图片过多：压缩图片、清理未引用媒体。
- 评论过多：清理 spam/trash、缩短日志保留期。
- 动态请求多：提高 ISR 缓存时间、关闭实时统计。
- 数据库增长快：清理 audit logs、归档旧评论。

### 10.5 安全

- Vercel/Supabase 管理 API token 不进入浏览器。
- 用量刷新接口只允许管理员访问。
- 用量数据缓存表不要记录 token 原文。
- 错误信息不回显完整 API 响应，避免泄露账户信息。

### 10.6 登录与 Turnstile

后台登录第一版采用 Supabase Magic Link / Email OTP：

- 管理员输入邮箱。
- Supabase 发送登录链接或验证码。
- 服务端校验用户角色，只允许管理员进入后台。
- 后续可扩展账号密码登录，但第一版不维护密码重置、密码强度和账号锁定流程。

Cloudflare Turnstile 作为可选安全增强：

- 适用位置：后台登录、评论提交、未来的联系表单。
- 后台设置保存 `turnstile.enabled`、`turnstile.site_key`、保护场景开关。
- `secret_key` 只放服务端环境变量，不进入数据库和浏览器。
- 前端只加载 Turnstile widget，服务端必须调用 Cloudflare Siteverify 校验 token。
- Turnstile 加载失败时，登录可以退回 Magic Link 频控；评论提交可提示稍后再试或改走纯规则审核。
- 本地开发使用 Cloudflare 测试 key 或关闭 Turnstile。

## 11. 数据模型草案

核心表：

```text
profiles
posts
categories
tags
post_tags
comments
media
site_settings
plugin_settings
audit_logs
usage_snapshots
moderation_rules
```

`usage_snapshots`：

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

`site_settings` 关键项：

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

## 12. RLS 与权限

公开读取：

- 已发布公开文章。
- 已通过评论。
- 公开分类、标签、站点设置中的安全字段。

管理员：

- 文章增删改。
- 评论审核。
- 媒体上传和删除。
- 设置更新。
- 插件启停。
- 用量刷新。

建议：

- 前台提交评论走 Route Handler，不让浏览器直接写复杂审核字段。
- 后台使用服务端动作统一校验管理员角色。
- Supabase RLS 作为最后一道防线。

## 13. 缓存与免费额度控制

- 首页和文章页 ISR。
- 发布文章后按需 revalidate 首页、文章页、分类页、RSS、sitemap。
- 审核评论后只 revalidate 对应文章页。
- 热门文章统计第一版不做实时 view_count，避免每次阅读写数据库。
- 后台用量数据按小时缓存。
- 媒体库限制上传大小，建议默认单图 1MB 内。
- spam/trash/audit_logs 设置保留期。

### 13.1 外部 CDN/JS 源

后台可配置外部免费 CDN/JS 源，用于降低 Vercel 带宽和本地静态资源压力。

适用资源：

- 代码高亮主题 CSS。
- 少量稳定的前端库。
- 自定义统计脚本。
- Turnstile widget 这类必须从服务商加载的脚本。

设计要求：

- 默认仍提供本地打包资源，外部源只是可选优化。
- 外部 URL 必须走白名单配置，不允许任意用户输入后直接注入。
- 尽量固定版本号，不使用 `latest`。
- 支持 SRI integrity 字段，能校验的资源必须校验。
- 外部源失败时回退本地资源。
- 管理后台显示外部源健康状态和最近失败记录。
- 评论、登录、后台核心能力不能强依赖不可控外部 CDN。

候选来源：

- jsDelivr：作为内置预设之一，适合 npm/GitHub 开源资源，官方强调多 CDN 网络和 near-China 网络，但可用性仍应以实际测试为准。
- cdnjs/unpkg：可作为候选，但不保证国内稳定。
- 自定义静态资源域名：适合站长自行接入更稳定的 CDN。

### 13.2 国内访问优化

纯代码可以做一部分国内访问优化：

- 尽量生成静态页面，减少跨境动态请求。
- 搜索使用静态索引，不直接查 Supabase。
- 图片压缩、懒加载、限制封面尺寸。
- 字体本地化或使用系统字体。
- 减少第三方脚本和首屏 JS。
- 静态资源可选外部 CDN/JS 源。
- 为静态站点导出预留能力，后续可部署到更适合国内访问的平台。

纯代码不能完全解决：

- Vercel/Supabase 在中国大陆的网络稳定性。
- 境内 CDN 节点、域名备案、DNS 解析和跨境链路。
- 某些第三方 CDN 或脚本在国内的可用性波动。

结论：

- MVP 先做代码层面的“低动态请求、低资源体积、可切 CDN 源”。
- 静态站点导出放到 v1.1，v1 只做结构预留。
- 真正的国内加速作为部署方案增强，而不是承诺纯代码完全解决。

## 14. 我建议补充的细节

### 14.1 导入与备份

个人博客长期最怕“内容被平台锁住”。建议内置：

- Markdown/JSON 导出。
- Markdown/JSON 导入。
- 文章、分类、标签、评论导出。
- Supabase SQL 备份提醒和手动备份说明。

### 14.2 站点维护模式

建议有维护模式：

- 前台展示维护页。
- 管理员仍可进入后台。
- 数据库接近只读或额度异常时可一键打开。

### 14.3 静态降级模式

当 Supabase 暂停或 API 不可用时：

- 已生成的静态页面继续可访问。
- 评论提交提示暂不可用。
- 后台提示数据库连接异常。

### 14.4 内容类型预留

除 `post` 外，可预留：

- `page`：关于、友链说明、隐私政策。
- `note`：短内容/说说。

MVP 实现 `post` 和 `page`，`note` 只预留数据结构和路由命名，不进入首版完整 UI。

### 14.5 搜索策略

第一版建议本地静态搜索索引：

- 构建/发布时生成标题、摘要、标签索引。
- 前端搜索不打数据库。
- 大站再切换到 Postgres full-text search。

这样更适合免费额度。

## 15. 第一版推荐方案

- 单管理员。
- 游客评论，默认待审。
- Markdown-first 编辑器。
- 默认门户主题，后台可切阅读模式。
- SEO 和代码高亮作为插件。
- 公告、导航、评论策略、主题模式作为后台内置设置。
- 登录使用 Magic Link / Email OTP，可选 Turnstile。
- 评论不接外部头像服务，邮箱默认 hash。
- 导入只做 Markdown/JSON。
- 外部 CDN/JS 源作为后台可选设置，并提供本地 fallback。
- 文章、分类、标签、页面、评论、媒体、设置、插件、用量面板为 MVP 主范围。
- 不做实时统计，不做在线安装插件，不做多作者。

## 16. 参考资料

- Vercel Hobby Plan: https://vercel.com/docs/plans/hobby
- Vercel Pricing: https://vercel.com/pricing
- Vercel usage/cost API changelog: https://vercel.com/changelog/access-billing-usage-cost-data-api
- Supabase Pricing: https://supabase.com/pricing
- Supabase usage/egress docs: https://supabase.com/docs/guides/platform/manage-your-usage/egress
- Supabase Management API: https://supabase.com/docs/reference/api/introduction
- Cloudflare Turnstile server-side validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- jsDelivr 官方站: https://www.jsdelivr.com/
- B2Pro 官方主题页: https://7b2.com/themes
- Typecho 官方站: https://typecho.org/

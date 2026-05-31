# NoteFlare MVP 路线 v1

状态：ready-for-dev
创建时间：2026-05-30
最后检查：2026-05-30

## Phase 0：项目骨架

目标：

- 建立可部署的 Next.js + Supabase 基础项目。
- 建好基础表和 RLS。
- 形成主题 token 和后台布局。

交付：

- Next.js App Router 项目。
- Supabase client/server client。
- `profiles`、`posts`、`categories`、`tags`、`comments`、`site_settings`。
- 基础 RLS。
- 管理员 Magic Link / Email OTP 登录校验。
- 可选 Turnstile 配置占位。

验收：

- 本地可运行。
- Vercel 可部署。
- 未登录不能进后台。
- 已发布文章可匿名访问。
- Turnstile 未配置时登录流程仍可正常使用。

## Phase 1：内容前台

目标：

- 先让 NoteFlare 成为可阅读的博客。

交付：

- 首页门户布局。
- 文章详情页。
- 分类页、标签页。
- RSS、sitemap。
- Markdown 渲染和安全净化。
- 阅读模式布局开关。
- 短内容 `note` 路由和数据结构预留。
- 静态搜索索引。

验收：

- 发布文章后前台能访问。
- 首页、文章页、分类页不高频打 Supabase。
- Markdown 恶意 HTML 不执行。
- 搜索不直接打 Supabase。

## Phase 2：后台写作

目标：

- 做出 Typecho 风格轻量后台写作体验。

交付：

- 文章列表。
- Markdown 编辑器。
- 草稿、发布、下架。
- 分类、标签、封面、摘要、SEO 字段。
- 自动保存。
- 按需 revalidate。
- 文章密码访问设置项预留。
- Markdown/JSON 导入入口。

验收：

- 管理员可完整创建并发布文章。
- 保存草稿不影响前台。
- 发布后首页、文章页、RSS、sitemap 刷新。
- Markdown/JSON 导入能生成草稿文章。

## Phase 3：评论与审核

目标：

- 支持游客评论和审核闭环。

交付：

- 评论表单：昵称、邮箱、个人网站、内容。
- 评论提交接口。
- 待审列表。
- 通过、垃圾、回收站、删除、回复。
- 黑名单/敏感词/链接数限制。
- 可选 Turnstile 评论保护。
- 邮箱 hash 存储。
- 可选联系表单与后台留言列表。

验收：

- 游客评论默认待审。
- 待审评论不公开。
- 通过后文章页展示。
- 评论链接带安全 rel 属性。
- 评论邮箱不在前台或后台列表中明文展示。
- 联系表单关闭时前台不展示提交入口。

## Phase 4：插件与内置设置

目标：

- 插件机制跑通，基础站点能力进入后台设置。

交付：

- 插件 registry。
- 插件启停和配置。
- SEO 插件。
- 代码高亮插件。
- 公告设置。
- 导航设置。
- 主题设置。
- 评论策略设置。
- 联系表单设置。
- 外部 CDN/JS 源设置。
- 编辑器设置。

验收：

- SEO 插件关闭后不注入对应 meta 扩展。
- 代码高亮插件关闭后仍能正常渲染代码块。
- 公告和导航可后台配置。
- 外部 CDN/JS 源支持 jsDelivr 预设和自定义 URL。
- 外部 CDN/JS 源关闭或加载失败后自动使用本地资源。

## Phase 5：用量仪表盘

目标：

- 后台首页能看到 Vercel/Supabase 免费额度健康情况。

交付：

- `usage_snapshots` 表。
- Supabase 数据库大小 SQL 采集。
- Supabase Storage 估算。
- Vercel 用量 API/CLI 适配层。
- Supabase Management/Analytics 适配层。
- 官方 dashboard 链接兜底。
- 健康评分和建议动作。

验收：

- 管理员能看到数据库大小、表大小、媒体大小估算。
- 外部 API token 缺失时不会报错，只展示配置提示。
- 用量数据按小时缓存。
- 用量刷新接口仅管理员可用。

## Phase 6：可维护性增强

目标：

- 让个人站长期可控、可迁移。

交付：

- Markdown/JSON 导出。
- Markdown/JSON 导入。
- 备份提醒。
- spam/trash/audit log 清理。
- 维护模式。
- 静态降级提示。
- 国内访问优化文档。
- 静态导出结构预留；完整静态站点导出已在 v1.1 落地，详见 `docs/static-export-v1-1.md`。

验收：

- 管理员可导出内容。
- 管理员可从 Markdown/JSON 导入内容。
- 可清理垃圾评论和日志。
- Supabase 异常时已生成静态页仍可访问。

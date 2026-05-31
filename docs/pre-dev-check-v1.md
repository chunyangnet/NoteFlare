# NoteFlare 开发前最终检查 v1

状态：ready-for-dev
创建时间：2026-05-30
检查范围：`README.md` 与 `docs/*.md`

## 1. 总结结论

NoteFlare 当前文档已经可以作为 v1 正式开发输入。

可以开工的部分：

- Next.js + Supabase 项目骨架。
- 主题 token 与 portal/reading 布局。
- 文章、页面、分类、标签。
- Markdown 渲染与编辑器。
- 游客评论与审核。
- 联系表单轻功能。
- SEO/代码高亮插件。
- 站点设置、评论设置、Turnstile 设置、CDN 源设置。
- Vercel/Supabase 用量仪表盘。

需要在编码前继续细化为 SQL/任务的部分：

- Supabase migration。
- RLS policy。
- 管理员初始化 seed。
- 插件 manifest 类型。
- Markdown/JSON 导入格式样例。

## 2. 已检查文档

- `README.md`
- `docs/product-dev-concept-v1.md`
- `docs/framework-installation-v1.md`
- `docs/data-model-api-v1.md`
- `docs/theme-ui-spec-v1.md`
- `docs/mvp-roadmap-v1.md`
- `docs/open-questions-v1.md`

## 3. 一致性检查

已对齐：

- 技术栈：Next.js App Router、React、TypeScript、pnpm、Tailwind v4、shadcn/ui、Supabase、CodeMirror、remark/rehype、Shiki。
- 产品定位：个人博客，不做开放多作者社区。
- 主题：内嵌主题，默认门户，可切阅读模式。
- 评论：游客为主，昵称/邮箱/网站，默认待审。
- 安全：Magic Link / Email OTP，Turnstile 可选，服务端校验。
- 插件：v1 只做 SEO 和代码高亮。
- 基础设置：公告、导航、评论策略、联系表单、CDN 源是内置能力。
- 免费额度：静态化、缓存、用量面板、外部源 fallback。
- 国内优化：纯代码只做资源与动态请求优化，不承诺解决基础设施问题。
- 静态导出：v1.1。

## 4. 风险清单

### 4.1 Supabase 免费额度

风险：

- Storage、egress、数据库大小增长可能超出免费额度。

控制：

- 图片默认 1MB。
- 文章静态/ISR。
- 垃圾评论和日志清理。
- 用量面板和建议动作。

### 4.2 Vercel/Supabase 用量 API 不完整

风险：

- 某些 Hobby 账户或 API 权限无法读取完整用量。

控制：

- API 优先。
- SQL/估算辅助。
- 官方 dashboard 链接兜底。
- 每项显示数据来源。

### 4.3 插件安全

风险：

- 插件如果允许动态执行代码，会变成安全洞。

控制：

- v1 只允许构建期内置插件。
- 后台只做启停和配置。
- 插件权限显式声明。

### 4.4 Markdown XSS

风险：

- 用户内容渲染成 HTML 可能注入脚本。

控制：

- Markdown 管线必须 sanitize。
- 评论不允许任意 HTML。
- 外部链接增加安全属性。

### 4.5 开源参考许可证

风险：

- 参考 GitHub 项目时误复制 GPL/AGPL 或商业主题资源。

控制：

- 优先 MIT/Apache-2.0/BSD。
- GPL/AGPL 只做思路参考。
- 主题视觉和组件原创。
- 引入第三方代码必须记录来源和许可证。

## 5. 开工前任务拆分建议

### Task 1：初始化项目

输入：

- `docs/framework-installation-v1.md`

输出：

- Next.js 项目骨架。
- shadcn 初始化。
- Supabase helper。
- 基础目录结构。

验证：

- `pnpm dev`
- `pnpm build`
- `pnpm lint`
- `pnpm typecheck`

### Task 2：数据库与权限

输入：

- `docs/data-model-api-v1.md`

输出：

- `supabase/migrations/0001_initial.sql`
- RLS policy。
- seed 管理员说明。

验证：

- SQL 可在 Supabase 执行。
- 匿名只能读公开内容。
- 管理员可管理后台数据。

### Task 3：主题骨架

输入：

- `docs/theme-ui-spec-v1.md`

输出：

- token。
- portal 首页骨架。
- reading 模式骨架。
- 文章页骨架。

验证：

- 桌面/移动无溢出。
- portal/reading 可切换。
- shadcn 默认视觉不污染前台。

### Task 4：内容系统

输入：

- `docs/data-model-api-v1.md`
- `docs/theme-ui-spec-v1.md`

输出：

- 文章列表、文章详情、分类、标签。
- Markdown 渲染。
- RSS/sitemap。
- 静态搜索索引。

验证：

- 已发布文章可匿名访问。
- 草稿不可访问。
- 搜索不查 Supabase。

### Task 5：后台写作

输出：

- Magic Link 登录。
- 文章管理。
- CodeMirror 编辑器。
- 草稿/发布。
- Markdown/JSON 导入草稿。

验证：

- 未登录不能进后台。
- 管理员可发布文章。
- 发布触发刷新。

### Task 6：评论、留言和审核

输出：

- 评论提交。
- 联系表单。
- 审核列表。
- Turnstile 可选。
- 黑名单/敏感词。

验证：

- 评论默认待审。
- 联系表单可关闭。
- Turnstile 未配置时可降级。

### Task 7：插件与设置

输出：

- 插件 registry。
- SEO 插件。
- 代码高亮插件。
- 站点/主题/评论/联系/安全/CDN 设置。

验证：

- 插件启停生效。
- 外部 CDN 失败回退本地。

### Task 8：用量仪表盘

输出：

- `usage_snapshots`。
- Supabase SQL 用量采集。
- Vercel/Supabase API 适配层。
- 健康评分。

验证：

- token 缺失时有配置提示。
- 数据来源清楚。
- 刷新接口只允许管理员。

## 6. 不进入 v1 的事项

- 多作者/编辑团队。
- 会员、支付、商城。
- WordPress WXR / Typecho 专用导入器。
- 在线安装第三方插件。
- 实时评论/通知。
- 复杂访问统计。
- 完整静态站点导出。
- AI 搜索/向量库。

## 7. 最终门禁

正式编码前确认：

- 开发者按 `docs/framework-installation-v1.md` 初始化。
- 数据库按 `docs/data-model-api-v1.md` 建 migration。
- UI 按 `docs/theme-ui-spec-v1.md` 实现。
- 每个任务完成后更新本检查报告或新增实现记录。

结论：

```text
READY FOR DEVELOPMENT
```

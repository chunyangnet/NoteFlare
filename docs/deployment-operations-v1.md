# NoteFlare Deployment and Operations v1

状态：implemented-for-v1
最后更新：2026-05-31

本文件是 NoteFlare v1 的部署、备份、清理和静态降级运行手册。它补齐 `mvp-roadmap-v1.md` Phase 6 的运维交付范围。

## 1. 部署目标

- 前台公开内容尽量走 Next.js 静态生成、ISR 和缓存读取。
- 后台写操作、评论、联系表单、用量刷新和清理任务走服务端动作或 Route Handler。
- Supabase 是生产事实来源；本地或未配置环境变量时使用 demo 数据兜底，保证构建和主题预览可用。
- Service Role key 只放在服务端环境变量，不进入浏览器、不写入日志、不保存到数据库。

## 2. 环境变量

Vercel 必填：

```text
NEXT_PUBLIC_SITE_URL=https://your-domain.example
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

可选：

```text
NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=...
VERCEL_API_TOKEN=...
VERCEL_TEAM_ID=...
VERCEL_PROJECT_ID=...
SUPABASE_MANAGEMENT_TOKEN=...
SUPABASE_PROJECT_REF=...
NOTEFLARE_HASH_SALT=long-random-secret
NOTEFLARE_EXPORT_PUBLIC_URL=https://your-domain.example
NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1
NOTEFLARE_STATIC_OUT_DIR=out-static
NOTEFLARE_EXPORT_PORT=3210
NOTEFLARE_EXPORT_SOURCE_URL=http://127.0.0.1:3210
NOTEFLARE_USAGE_LIMITS_JSON={"supabase":{"api_requests_rest":1000000},"vercel":{"billing_charges_30d":5}}
NOTEFLARE_USAGE_LIMIT_SUPABASE_DATABASE_SIZE=500
```

本地演示后台可临时设置：

```text
NOTEFLARE_DEMO_ADMIN=1
```

生产环境不要启用 `NOTEFLARE_DEMO_ADMIN`。

## 3. Supabase 初始化

1. 在 Supabase 新建项目。
2. 按文件名顺序执行 `supabase/migrations/` 中的 migration。
3. 创建或邀请管理员邮箱。
4. 参考 `supabase/seed.sql` 将对应 `profiles.role` 更新为 `admin`。
5. 配置 Storage bucket，默认媒体表单使用 `public` bucket。
6. 在后台登录页使用 Magic Link 登录。

## 4. 备份流程

后台路径：

- `/admin/import`
- `/admin/maintenance`

建议节奏：

- 大规模清理前先导出 JSON。
- 每周下载一次 JSON 备份。
- 重要文章发布后下载 Markdown 备份。
- Supabase 控制台或 CLI 定期做数据库级备份。

v1 导出能力：

- `/api/admin/export/json`：导出 posts、categories、tags、comments。
- `/api/admin/export/markdown`：导出文章 Markdown。

v1.1 / v1.2 静态导出能力：

- `npx --yes pnpm@10.12.1 export:static`：导出公开站点 HTML、RSS、sitemap、本地 Next.js 静态资源和 manifest。
- `npx --yes pnpm@10.12.1 verify:static`：验证静态产物没有公开 API 表单、Admin 入口、动态图片端点和开发 origin 残留。
- `npx --yes pnpm@10.12.1 check:static`：自动执行静态专用构建、导出和验证。
- 详细流程见 `docs/static-export-v1-1.md`。

v1.3 外部资源设置：

- `/admin/settings/cdn` 管理 `cdn.external_assets_enabled`、`cdn.provider`、`cdn.asset_map`。
- 默认 `cdn.provider=local` 且 `cdn.external_assets_enabled=false`，公开页面不注入第三方 CSS/JS。
- `cdn.provider=jsdelivr` 时只接受 `https://cdn.jsdelivr.net/...`，并拒绝 `latest` 版本路径。
- `cdn.provider=custom` 时只接受 `cdn.asset_map.allowedHosts` 中列出的 `https` 主机。
- 资源可配置 `integrity`、`crossOrigin`、脚本 `strategy` 和 `data` 属性；无效或不在白名单内的资源会被跳过。
- 发布前用 `check:static` 确认静态产物没有意外的脚本或链接残留。

v1.4 内置插件运行时：

- `/admin/plugins` 管理内置 `noteflare-seo` 和 `noteflare-code-highlight` 的启用状态与配置。
- 公开页面会读取这两个内置插件的公开安全设置；Supabase 项目必须执行到 `0003_public_builtin_plugin_settings.sql`，已有项目不能只停留在 `0001_initial.sql`。
- `noteflare-seo` 控制 canonical、OpenGraph、Twitter Card 和文章 JSON-LD 输出。
- `noteflare-code-highlight` 控制 Markdown 代码块的 Shiki 高亮、行号和复制按钮；未知语言会保留原始安全代码块。
- 插件配置保存时会按内置 schema 过滤，未知字段不会进入运行时配置。

v1.5 / v1.6 插件后台体验：

- `/admin/plugins` 使用结构化表单管理内置插件配置，不需要手写 JSON；页面仍显示归一化 JSON 供排查配置问题。
- SEO 插件的 `completenessHints` 开启后，文章新建/编辑侧栏会显示 SEO 完整性提示。
- v1.6 起，这些提示会在管理员编辑标题、slug、摘要、封面、SEO 字段和 Markdown 正文时实时更新。
- v1.5 / v1.6 不新增数据库 migration；只依赖 v1.4 已有的内置插件公开读取策略。

v1.7 结构化设置与 Turnstile：

- `/admin/settings/*` 页面现在按设置项显示结构化表单卡片；高级 key/value 更新入口仍保留。
- 安全设置页管理 `security.turnstile_enabled`、`security.turnstile_protect_login`、`security.turnstile_protect_comments`、`security.turnstile_protect_contact`。
- 评论、联系、后台登录只会在总开关和对应场景开关都开启时执行 Turnstile 服务端校验。
- 生产启用 Turnstile 时，需要同时配置 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 和 `TURNSTILE_SECRET_KEY`，否则前台可能无法完成对应保护场景。
- 已有 Supabase 项目需要执行到 `0004_security_turnstile_defaults.sql`，它会补齐安全默认设置并更新 public-safe settings RLS。

v1.8 导航/页脚链接编辑：

- `/admin/settings/navigation` 和 `/admin/settings/site` 中的 `navigation.items`、`footer.links` 支持逐行编辑 label/href。
- 保存时仍写入原有 JSON setting，空行会被忽略；高级 key/value 入口仍可直接编辑 JSON。
- 该版本不新增数据库 migration。

v1.9 CDN asset map 编辑：

- `/admin/settings/cdn` 中的 `cdn.asset_map` 支持结构化编辑 allowed hosts、stylesheets、scripts、SRI、media、crossOrigin、脚本 strategy 和 data 属性。
- 保存时仍写入原有 JSON setting；公开页面最终是否注入资源仍由 `src/lib/assets/external-assets.ts` 的运行时校验决定。
- 该版本不新增数据库 migration。

v1.10 CDN asset map 预保存检查：

- `/admin/settings/cdn` 的 asset map 表单会按当前已保存的 CDN 总开关和 provider 显示预保存检查。
- 检查覆盖 local/disabled 非激活状态、jsDelivr/custom 主机规则、HTTPS、凭据 URL、私有主机、`latest` 版本路径、SRI 格式、crossOrigin 自动默认值和脚本 data 属性归一化。
- 公开页面注入与后台提示共用 `src/lib/assets/cdn-rules.ts` 的规则；`src/lib/assets/external-assets.ts` 仍是最终运行时安全门。
- 该版本不新增数据库 migration。

v1.11 用量限额覆盖：

- `/admin/usage` 会继续读取 `usage_snapshots`，但可用环境变量为任意 provider/metric 覆盖 `limit_value`，让 health scoring 贴合当前套餐。
- 支持 `NOTEFLARE_USAGE_LIMITS_JSON` 总表，也支持单项变量 `NOTEFLARE_USAGE_LIMIT_<PROVIDER>_<METRIC_KEY>`；单项变量优先级更高。
- 示例：`NOTEFLARE_USAGE_LIMIT_SUPABASE_DATABASE_SIZE=500` 或 `NOTEFLARE_USAGE_LIMITS_JSON={"supabase":{"api_requests_rest":1000000}}`。
- UI 会标记 `ENV limit`、`Snapshot limit` 或 `No limit`；该版本不新增数据库 migration。

v1.12 生产就绪诊断：

- `/admin/maintenance` 侧栏会显示生产就绪诊断，不展示任何密钥值，只展示配置状态和修复提示。
- 检查项包括 Supabase public/service env、`NEXT_PUBLIC_SITE_URL` 是否是生产 HTTPS origin、`NOTEFLARE_DEMO_ADMIN` 是否关闭、`NOTEFLARE_HASH_SALT` 是否足够长、Turnstile env 与当前保护场景是否匹配、用量 provider token 和用量限额覆盖是否配置。
- 该版本不新增数据库 migration。

v1.13 导航/页脚链接保存前检查：

- `/admin/settings/navigation` 和 `/admin/settings/site` 的结构化 link editor 会在保存前检查每一行。
- 实际写入 JSON 的链接必须有 label，且 href 必须是站内路径/fragment、`http:`、`https:`、`mailto:` 或 `tel:`。
- 协议相对 URL、带用户名/密码的 URL、`javascript:` 等不支持协议、包含空格或控制字符的 href 会在保存前被过滤。
- `/admin` 链接和 `http:` 外链会显示 review warning；该版本不新增数据库 migration。

v1.14 导航/页脚链接运行时过滤：

- 公开导航/页脚链接的安全规则现在由结构化编辑器和 Supabase settings mapper 共用。
- 通过高级 key/value 入口写入的 JSON，以及旧数据库中已有的链接值，会在公开渲染前再次过滤。
- 该版本不新增数据库 migration。

v1.15 站点设置服务端归一化：

- `updateSettingAction` 写入 `site_settings` 前会拒绝未知 key，并按已知 setting 的类型和取值范围归一化。
- 高级 key/value 入口不能绕过布尔值、数字、枚举、导航/页脚链接和 CDN asset map 的服务端规则。
- 该版本不新增数据库 migration。

v1.26 站点设置保存反馈：

- `/admin/settings/*` 会读取保存后的 `saved` / `error` query state，并显示服务端归一化结果。
- 未知 key、无效 JSON、无效布尔值、无效数字、值不在允许范围、缺少 service-role env 和 Supabase 写入失败都会显示可操作说明。
- 该版本不新增数据库 migration。

v1.16 公开链接目录：

- `/links` 会渲染后台配置的导航和页脚链接，并按 href 去重。
- 静态导出模式仍会隐藏 `/admin` 链接，避免纯静态公开产物暴露后台入口。
- 该版本不新增数据库 migration。

v1.17 评论/联系 API 设置读取收口：

- `/api/comments` 和 `/api/contact` 读取 `site_settings` 后会通过同一套 `mapSettings` 映射为运行时设置。
- 评论开关、评论关闭天数、默认评论状态、联系表单开关、默认消息状态和 Turnstile 场景开关不再由 API 路由各自手写解析。
- 该版本不新增数据库 migration。

v1.18 静态 links 页验证：

- `verify:static` 会确认 manifest 包含 `/links`，且 `out-static/links/index.html` 存在。
- 验证会检查 `/links` 静态产物包含当前 links directory UI 或空状态，并拒绝旧占位文案回归。
- 该版本不新增数据库 migration。

v1.19 CDN 运行时就绪诊断：

- `/admin/maintenance` 的生产就绪诊断会使用公开运行时的 `resolveExternalAssets` 检查当前 CDN 设置。
- 启用外部资源但 asset map 为空、自定义 provider 没有 allowed hosts、或所有资源最终都会被跳过时，会在维护页显示 warning。
- 该版本不新增数据库 migration。

v1.20 静态导出公开 origin 就绪诊断：

- `/admin/maintenance` 的生产就绪诊断会检查 `NOTEFLARE_EXPORT_PUBLIC_URL`。
- 未配置该变量时仅作为可选提示；配置为无效 URL、本地地址或非 HTTPS origin 时会显示 warning。
- 发布 `out-static` 到静态主机前建议设置为最终公开域名，避免 RSS 和 sitemap 保留本地抓取 origin。
- v1.35 起，维护页还会读取默认 `out-static/noteflare-static-manifest.json`，显示最近一次静态导出的时间、manifest 文件数、public origin 和 manifest warnings；自定义输出目录继续通过命令行 `verify:static` 检查。
- 该版本不新增数据库 migration。

v1.21 静态导出公开 origin 严格验证：

- `verify:static` 默认会在 `NOTEFLARE_EXPORT_PUBLIC_URL` 缺失或不适合生产发布时显示 warning。
- 设置 `NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1` 后，缺失、无效、本地或非 HTTPS 的 `NOTEFLARE_EXPORT_PUBLIC_URL` 会让静态验证失败。
- 最终发布 `out-static` 前建议同时设置 `NOTEFLARE_EXPORT_PUBLIC_URL=https://your-domain.example` 和 `NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1`。
- 该版本不新增数据库 migration。

v1.22 / v1.23 / v1.24 / v1.25 / v1.27 / v1.28 / v1.29 / v1.30 / v1.31 / v1.32 / v1.33 / v1.34 SEO 与资源文件静态验证：

- `verify:static` 会在设置生产 HTTPS `NOTEFLARE_EXPORT_PUBLIC_URL` 时检查 `rss.xml`、`sitemap.xml` 和 `robots.txt` 是否已经改写到该 public origin。
- `/robots.txt` 会随公开站点导出，包含 `Disallow: /admin`、`Disallow: /api` 和最终 sitemap URL。
- `verify:static` 会先检查 manifest 是 JSON object，且 `pages`、`assets`、`files` 是字符串数组。
- `verify:static` 会检查 manifest metadata 是否可解释，包括导出时间、origin 字段、静态导出模式、warnings 和后处理替换计数。
- 静态专用构建模式下，`verify:static` 要求后处理替换计数为 0，避免依赖 regex 后处理删除 Admin 链接、评论表单或联系表单。
- `verify:static` 会检查 manifest 中每个页面路径都有对应的输出文件，避免 manifest 和真实静态产物不一致。
- `verify:static` 会确认 manifest 文件清单包含 `rss.xml`、`sitemap.xml` 和 `robots.txt`，并检查 `robots.txt` 的 `Sitemap:` 指向当前导出 origin 的 `/sitemap.xml`。
- `verify:static` 会检查 `sitemap.xml` 中的 `<loc>` 使用当前导出 origin、没有 query/hash、没有重复路径，并与 manifest 公开页面清单双向一致。
- `verify:static` 会检查 `rss.xml` 中的 item link/GUID 使用当前导出 origin、没有 query/hash、没有重复文章路径，并与 manifest 公开文章页面清单双向一致。
- `verify:static` 会拒绝 manifest pages/assets/files、sitemap loc、RSS item link/GUID 中出现 `/admin`、`/api` 或 `/auth` 私有/动态路径。
- `verify:static` 会检查 manifest 中每个 asset 路径都有对应输出文件，且该输出文件也列入 manifest 文件清单。
- `verify:static` 会反向检查 `out-static` 中除 manifest 自身以外的真实输出文件，确保它们全部列入 manifest 文件清单。
- 该版本不新增数据库 migration。

## 5. 清理任务

后台路径：

- `/admin/maintenance`
- `/admin/media`

可清理对象：

- `comments` 中 `spam` / `trash` 状态记录。
- `messages` 中 `archived` / `spam` 状态记录。
- 早于保留天数的 `audit_logs`。
- 早于保留天数的 `usage_snapshots`。
- 未被文章封面或 Markdown 内容引用的媒体记录和 Storage 对象。

建议策略：

- 先归类，再清理；不要直接删除待审内容。
- 审核日志默认至少保留 30 天。
- 用量快照默认至少保留 30 天。
- 媒体清理前先检查文章封面 URL 和正文图片 URL 是否完整。

## 6. 维护模式

后台路径：

- `/admin/settings/maintenance`

维护模式开启后：

- 前台公开路由显示维护提示。
- 后台仍可访问。
- RSS、sitemap 等 Route Handler 不会被维护页替换；需要完全暂停时应通过 Vercel 或 CDN 规则处理。

适用场景：

- 迁移 Supabase 项目。
- 执行大规模导入或清理。
- 临时修复主题或插件配置。

## 7. 静态降级行为

当 Supabase 环境变量缺失或 Supabase 查询失败时：

- 公开内容读取会回落到 demo 数据，保证本地构建和主题预览可用。
- 已由 Vercel 生成并缓存的公开页面仍可继续访问，直到缓存失效或重新生成需要访问 Supabase。
- 搜索索引由已发布内容生成，不在浏览器直接查询 Supabase。
- RSS 和 sitemap 使用同一套公开内容读取路径。

受影响能力：

- 新评论和联系表单无法持久保存。
- 后台写操作需要 Service Role 环境变量；缺失时会重定向并带 `error=supabase-service-env`。
- 用量刷新无法写入 `usage_snapshots`，后台会展示配置提示或 demo 指标。

恢复建议：

1. 检查 Vercel 环境变量是否完整。
2. 检查 Supabase 项目是否暂停。
3. 确认 migration 已执行到最新。
4. 使用 `/admin/usage` 刷新用量快照。
5. 如需临时展示维护状态，开启 `/admin/settings/maintenance`。

## 8. 国内访问优化边界

v1 能做的：

- 前台减少动态请求。
- 搜索不直连 Supabase。
- Markdown、RSS、sitemap 使用缓存读取。
- 媒体大小限制和未引用媒体清理。
- 外部 CDN 设置支持 local/jsDelivr/custom 切换，并通过 `cdn.asset_map` 白名单控制公开页面可注入的外部样式和脚本。
- v1.1 可导出纯静态公开站点，部署到更适合目标访问区域的静态主机。

v1 不承诺的：

- 代码层面不能保证 Vercel/Supabase 在中国大陆网络稳定。
- 不内置第三方国内云部署适配。
- 静态导出不包含后台、API、评论提交、联系表单持久化和 Supabase 数据库。

后续可选方向：

- 将公开媒体迁移到更适合目标访问区域的对象存储。
- 为前台增加 CDN 缓存层和自定义图片域名。

## 9. 发布前检查

每次发布前运行：

```text
npx --yes pnpm@10.12.1 typecheck
npx --yes pnpm@10.12.1 lint
npx --yes pnpm@10.12.1 build
```

发布静态站点时额外运行：

```text
npx --yes pnpm@10.12.1 check:static
```

人工检查：

- `/` 首页。
- `/posts/[slug]` 文章页和评论表单。
- `/search` 静态搜索。
- `/rss.xml`。
- `/sitemap.xml`。
- `/robots.txt`。
- `/admin/login`。
- `/admin/usage`。
- `/admin/maintenance`。

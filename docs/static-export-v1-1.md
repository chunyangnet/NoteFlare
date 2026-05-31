# NoteFlare Static Export v1.1+

状态：implemented-through-v1.35
最后更新：2026-05-31

本文件说明 NoteFlare v1.1 的纯静态公开站点导出能力。它解决 v1 决策记录中保留的问题：v1.1 支持可部署到任意静态主机的 HTML 产物，而不是依赖 `next.config` 的全站 `output: "export"`。

v1.2 增加静态产物质量门禁：导出时自动使用 `NOTEFLARE_STATIC_EXPORT=1` 生成只读公开站点构建，评论/联系表单在静态产物中显示只读提示；`verify:static` 会检查 manifest、关键文件、动态 API 表单、Admin 入口、开发 origin 和动态图片端点残留。

## 1. 能力范围

静态导出包含：

- 首页、文章页、分类页、标签页、归档页、搜索页、关于页、链接页、联系页等公开页面。
- `/rss.xml`。
- `/sitemap.xml`。
- `/robots.txt`。
- 页面引用的本地 Next.js 静态资源，例如 `/_next/static/...`。
- `noteflare-static-manifest.json`，记录导出的页面、资源、文件和警告。
- 静态只读提示，用于替换公开评论和联系表单。

静态导出不包含：

- `/admin` 后台。
- `/api` 接口。
- 评论提交、联系表单提交、后台写入、用量刷新等服务端能力。
- 远程图片下载。远程封面图会保留原始 URL，静态主机需要能访问这些远程图片。
- Supabase 数据库、Storage、Vercel 或 CDN 配置。

## 2. 命令

完整检查公开静态站点：

```text
npx --yes pnpm@10.12.1 check:static
```

单独导出静态站点：

```text
npx --yes pnpm@10.12.1 export:static
```

单独验证已有静态产物：

```text
npx --yes pnpm@10.12.1 verify:static
```

默认输出目录：

```text
out-static
```

`export:static` 会在没有设置 `NOTEFLARE_EXPORT_SOURCE_URL` 时自动执行 `NOTEFLARE_STATIC_EXPORT=1 next build`，再启动本地 `next start` 抓取公开页面，抓取完成后关闭该进程。

## 3. 环境变量

常用：

```text
NEXT_PUBLIC_SITE_URL=https://your-domain.example
NOTEFLARE_EXPORT_PUBLIC_URL=https://your-domain.example
```

可选：

```text
NOTEFLARE_STATIC_OUT_DIR=out-static
NOTEFLARE_EXPORT_PORT=3210
NOTEFLARE_EXPORT_SOURCE_URL=http://127.0.0.1:3210
NOTEFLARE_STATIC_EXPORT=1
NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1
```

说明：

- `NOTEFLARE_EXPORT_PUBLIC_URL` 用于把 sitemap、RSS 和 HTML 中的站点绝对 URL 改写为最终域名。
- 未设置 `NOTEFLARE_EXPORT_PUBLIC_URL` 时，HTML 中的站内绝对 URL 会改成相对 URL；RSS 和 sitemap 会保留抓取来源 origin，并在 manifest 中记录警告。
- `NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1` 会让 `verify:static` 在缺少或不合格的 `NOTEFLARE_EXPORT_PUBLIC_URL` 时失败；建议最终静态发布前启用。
- `NOTEFLARE_EXPORT_SOURCE_URL` 用于抓取已启动的生产服务；设置后脚本不会自行构建或启动 `next start`，外部来源必须自行用 `NOTEFLARE_STATIC_EXPORT=1` 构建。
- `NOTEFLARE_STATIC_EXPORT` 是内部构建开关。通常不需要手动设置，除非你使用 `NOTEFLARE_EXPORT_SOURCE_URL` 指向外部服务。
- `NOTEFLARE_STATIC_OUT_DIR` 必须解析到项目目录内部，且不能指向 `src`、`docs`、`.next`、`node_modules` 等受保护目录。

## 4. 产物结构

典型输出：

```text
out-static/
  index.html
  archive/index.html
  posts/example-post/index.html
  categories/example/index.html
  tags/example/index.html
  rss.xml
  sitemap.xml
  robots.txt
  _next/static/...
  noteflare-static-manifest.json
```

部署时将 `out-static` 目录作为静态站点根目录上传到 Cloudflare Pages、GitHub Pages、对象存储静态网站、Nginx、CDN 源站或其他静态主机即可。

`/admin/maintenance` 会读取默认 `out-static/noteflare-static-manifest.json`，在生产就绪面板中显示最近一次静态导出的时间、manifest 文件数、public origin 和 manifest warnings。自定义 `NOTEFLARE_STATIC_OUT_DIR` 仍应通过命令行 `verify:static` 检查。

## 5. 发布流程

建议顺序：

1. 在后台完成内容发布。
2. 运行 `npx --yes pnpm@10.12.1 typecheck`。
3. 运行 `npx --yes pnpm@10.12.1 lint`。
4. 运行 `npx --yes pnpm@10.12.1 build`，确认常规动态部署构建仍通过。
5. 设置 `NOTEFLARE_EXPORT_PUBLIC_URL` 为最终公开域名。
6. 设置 `NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1`。
7. 运行 `npx --yes pnpm@10.12.1 check:static`。
8. 检查 `out-static/noteflare-static-manifest.json`。
9. 上传 `out-static`。

如果文章内容来自 Supabase，导出时必须确保构建和抓取环境能访问 Supabase；否则公开内容会回落到 demo 数据。

## 6. 设计取舍

NoteFlare 没有启用 Next.js 全站静态导出模式，因为同一个应用还包含后台、认证、API、评论、联系表单和用量刷新等动态能力。v1.1 采用“生产服务抓取公开页面”的方式，只导出公开站点需要的 HTML、RSS、sitemap 和本地静态资源。

为兼容纯静态主机，`next.config.ts` 将 Next Image 设置为 `unoptimized: true`。这样公开页面里的图片直接引用原始 URL，不依赖 `/_next/image` 动态优化端点。

v1.2 的静态构建模式会隐藏公开站点中的 Admin 入口，并把评论/联系表单替换成只读提示。常规 Next/Vercel 动态部署不受影响，仍保留后台入口、评论提交和联系表单提交。

## 7. 质量门禁

`verify:static` 会检查：

- `out-static`、首页、RSS、sitemap、robots、manifest 和 `/_next/static` 是否存在。
- manifest 是否为 `noteflare-static-export-v1.2`。
- manifest 是否为 JSON object，且 `pages`、`assets`、`files` 是否是字符串数组。
- manifest metadata 是否完整可解释，包括 `exportedAt`、origin 字段、`staticExportMode`、warnings 和 post-process replacement 计数。
- 静态专用构建模式下 post-process replacement 计数是否全部为 0，避免依赖后处理删除 Admin 链接或动态提交表单。
- manifest 中列出的文件是否全部落盘且不逃逸输出目录。
- `out-static` 中除 manifest 自身以外的真实输出文件是否全部列入 manifest 文件清单。
- manifest 中每个页面路径是否能映射到预期输出文件，且该输出文件真实存在。
- manifest 中每个 asset 路径是否能映射到预期输出文件，且该输出文件真实存在并列入 manifest 文件清单。
- manifest 文件清单是否包含 `rss.xml`、`sitemap.xml` 和 `robots.txt`。
- HTML/XML 是否残留 `localhost:3000`。
- HTML/XML 是否残留 `/_next/image`。
- HTML/XML 是否残留指向 `/api` 的表单或链接。
- HTML/XML 是否残留可见 `/admin` 入口。
- 静态联系表单只读提示是否存在。
- `/links` 是否在 manifest 中并导出为当前链接目录页面。
- 启用 `NOTEFLARE_REQUIRE_EXPORT_PUBLIC_URL=1` 时，`NOTEFLARE_EXPORT_PUBLIC_URL` 是否是可用于发布的 HTTPS origin。
- 设置了生产 HTTPS `NOTEFLARE_EXPORT_PUBLIC_URL` 时，`rss.xml`、`sitemap.xml` 和 `robots.txt` 是否已经改写到该 public origin，且没有残留抓取 origin。
- `robots.txt` 是否包含 `User-agent`、`Allow`、`Disallow: /admin`、`Disallow: /api` 和 `Sitemap` 指令。
- `robots.txt` 的 `Sitemap:` 指令是否指向当前导出 origin 的 `/sitemap.xml`。
- `sitemap.xml` 中的 `<loc>` 是否使用当前导出 origin、没有 query/hash、没有重复路径，且与 manifest 中的公开 HTML 页面双向一致。
- `rss.xml` 中的 item link/GUID 是否使用当前导出 origin、没有 query/hash、没有重复文章路径，且与 manifest 中的公开文章页面双向一致。
- manifest pages/assets/files、sitemap loc、RSS item link/GUID 是否没有暴露 `/admin`、`/api` 或 `/auth` 私有/动态路径。

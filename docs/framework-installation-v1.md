# NoteFlare 框架与安装方式 v1

状态：ready-for-dev
创建时间：2026-05-30
最后检查：2026-05-30
目标：确定 v1 的技术框架、安装方式、依赖边界和初始化命令。

## 1. 结论

NoteFlare v1 采用：

- Next.js App Router + React + TypeScript
- pnpm 包管理
- Tailwind CSS v4
- shadcn/ui 作为后台和基础控件生成器
- 自研内嵌主题系统作为核心差异化
- Supabase Postgres/Auth/Storage/RLS
- `@supabase/ssr` + `@supabase/supabase-js`
- CodeMirror 6 做 Markdown 编辑器
- unified/remark/rehype 做 Markdown 渲染与净化
- Shiki 做服务端/构建期代码高亮
- Zod 做表单和接口校验
- lucide-react 做图标

不选择：

- 不用 WordPress/Typecho/PHP 作为运行底座。
- 不用 Payload/Strapi/Directus 这类完整 Headless CMS，避免免费额度和部署复杂度上升。
- 不上 Prisma 第一版，先用 Supabase SQL + typed query/helper，减少生成层和连接池复杂度。
- 不默认引入图表库，额度仪表盘第一版用 CSS bar、数字卡片和轻量 SVG sparkline。
- 不默认引入大型富文本编辑器，保持 Typecho 式 Markdown-first。

## 2. 为什么这样选

### 2.1 Next.js App Router

适合 NoteFlare 的原因：

- 同时支持静态生成、ISR、Server Components、Route Handlers 和 Server Actions。
- 前台文章页可尽量静态化，后台和评论走动态能力。
- Vercel 部署路径最顺。
- 官方 `create-next-app` 推荐默认包含 TypeScript、ESLint、Tailwind CSS、App Router、Turbopack。

### 2.2 Supabase

适合 NoteFlare 的原因：

- 免费额度内包含 Postgres、Auth、Storage、RLS。
- 评论审核、文章表、媒体表都适合关系型数据库。
- Auth + RLS 能成为后台权限的底线。
- Supabase 官方 Next.js SSR 路线使用 `@supabase/ssr`，通过 cookies 处理服务端会话。

### 2.3 Tailwind + shadcn/ui

使用方式：

- Tailwind 用作样式基础设施和设计 token 承载。
- shadcn/ui 只用于后台表单、按钮、弹窗、菜单、Tabs、Select、Switch 等基础控件。
- 前台主题组件必须自研，不直接套 shadcn 的默认视觉。

原因：

- 后台需要稳定、可维护、可组合的控件。
- 前台核心差异化是内嵌主题，不能被通用 UI kit 味道盖住。
- shadcn 是复制组件源码到项目中，方便后续按 NoteFlare 主题改造。

### 2.4 CodeMirror 6

适合 Typecho 式写作：

- Markdown-first。
- 启动轻，编辑体验成熟。
- 可以扩展快捷键、代码块语言、状态栏、预览同步。

### 2.5 unified/remark/rehype + Shiki

Markdown 管线建议：

- `remark-parse`
- `remark-gfm`
- `remark-rehype`
- `rehype-slug`
- `rehype-autolink-headings`
- `rehype-sanitize`
- `rehype-stringify`
- `shiki`

原则：

- Markdown 原文入库。
- HTML 输出必须 sanitize。
- 代码高亮尽量服务端/构建期生成，减少客户端 JS。
- 代码高亮插件控制主题、行号、复制按钮等行为。

## 3. 初始化方式

项目目录固定为：

```text
D:\VS Code\Project\NoteFlare
```

### 3.1 推荐初始化命令

在 `D:\VS Code\Project` 下执行：

```powershell
corepack enable
pnpm create next-app NoteFlare --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-pnpm
```

如果目录已经存在且包含文档，推荐先创建临时应用目录，再把生成文件合并进现有 `NoteFlare`：

```powershell
pnpm create next-app noteflare-app --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-pnpm
```

合并策略：

- 保留现有 `docs/`。
- 将 `noteflare-app` 中的 `src/`、`public/`、`package.json`、`next.config.*`、`tsconfig.json`、`postcss.config.*`、`eslint.config.*` 合并进 `NoteFlare`。
- 合并后删除临时目录。
- 不要把临时目录作为长期项目名。

### 3.2 shadcn/ui 初始化

进入 `NoteFlare` 后执行：

```powershell
pnpm dlx shadcn@latest init
```

建议选项：

```text
Style: New York
Base color: Slate 或 Neutral
CSS variables: Yes
Icon library: lucide
Components path: src/components/ui
Utils path: src/lib/utils
```

第一批添加组件：

```powershell
pnpm dlx shadcn@latest add button input textarea label select switch tabs dialog dropdown-menu sheet toast table badge separator tooltip
```

说明：

- shadcn/ui 只作为后台控件基础。
- 前台门户主题组件放在 `src/theme/components/`，不要直接堆 shadcn 卡片。

### 3.3 Supabase 依赖

```powershell
pnpm add @supabase/supabase-js @supabase/ssr
```

建议目录：

```text
src/lib/supabase/client.ts
src/lib/supabase/server.ts
src/lib/supabase/middleware.ts
```

环境变量：

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

约束：

- `SUPABASE_SERVICE_ROLE_KEY` 只允许服务端使用。
- 浏览器只使用 publishable/anon 级 key。
- 后台权限必须经过服务端角色校验 + RLS。

### 3.4 Markdown 与代码高亮依赖

```powershell
pnpm add unified remark-parse remark-gfm remark-rehype rehype-slug rehype-autolink-headings rehype-sanitize rehype-stringify shiki
```

可选增强：

```powershell
pnpm add github-slugger reading-time
```

### 3.5 编辑器依赖

```powershell
pnpm add @uiw/react-codemirror @codemirror/lang-markdown @codemirror/language @codemirror/state @codemirror/view
```

说明：

- `@uiw/react-codemirror` 用作 React 封装，减少手写桥接。
- CodeMirror 主题要跟 NoteFlare 后台主题 token 对齐。

### 3.6 表单、校验、工具

```powershell
pnpm add zod react-hook-form @hookform/resolvers clsx tailwind-merge lucide-react date-fns
```

可选：

```powershell
pnpm add sonner
```

说明：

- shadcn 新项目通常会带 `clsx`、`tailwind-merge` 或等价工具；若已存在则不要重复处理。
- 通知组件可用 `sonner`，也可用 shadcn toast，二选一即可。

### 3.7 Turnstile

第一版不强制安装 React Turnstile wrapper。

建议：

- 前端按需加载 Cloudflare Turnstile 官方脚本。
- 服务端 route handler 调用 Cloudflare Siteverify。
- 表单是否启用由后台设置控制。

环境变量：

```text
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

### 3.8 Supabase CLI

推荐使用 Supabase CLI 管理 schema 和本地开发，但不强制所有用户本地跑完整 Supabase。

安装方式二选一：

```powershell
pnpm add -D supabase
```

或使用官方/系统包管理方式安装 Supabase CLI。

项目目录：

```text
supabase/
  migrations/
  seed.sql
```

## 4. 推荐目录结构

```text
NoteFlare/
  docs/
  public/
  supabase/
    migrations/
    seed.sql
  src/
    app/
      (site)/
      admin/
      api/
    components/
      ui/
      admin/
      site/
    content/
      markdown.ts
      sanitize.ts
      search-index.ts
    lib/
      supabase/
      auth/
      usage/
      validators/
      utils.ts
    plugins/
      registry.ts
      types.ts
      builtin/
    theme/
      tokens.ts
      variants.ts
      components/
    editor/
      markdown-editor.tsx
    moderation/
    import-export/
```

## 5. package.json 脚本建议

```json
{
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "typecheck": "tsc --noEmit",
    "check": "pnpm lint && pnpm typecheck && pnpm build",
    "db:types": "supabase gen types typescript --local > src/lib/supabase/database.types.ts"
  }
}
```

注意：

- Next 当前脚手架偏向直接使用 ESLint CLI；若生成项目提供不同脚本，以实际 `package.json` 为准。
- `db:types` 可以在本地 Supabase 可用后再启用。

## 6. 版本固定策略

推荐：

- 使用 pnpm lockfile 固定依赖。
- Next、React、Tailwind、shadcn 相关初始化后不要频繁追 latest。
- Supabase 客户端和 `@supabase/ssr` 升级前先读 changelog，SSR cookie 行为可能影响登录。
- CodeMirror 扩展按需安装，不一次性引入全部语言。

## 7. v1 安装顺序

1. 用 `create-next-app` 初始化 Next.js。
2. 合并现有 `docs/`。
3. 初始化 shadcn/ui。
4. 安装 Supabase 依赖并创建 server/client helper。
5. 安装 Markdown 管线和 Shiki。
6. 安装 CodeMirror 编辑器依赖。
7. 安装 Zod、React Hook Form、lucide、date-fns 等工具。
8. 建立 `src/theme`、`src/plugins`、`src/content`、`src/moderation`、`src/import-export`。
9. 建立 Supabase migrations。
10. 接入 Vercel/Supabase 环境变量。

## 8. 官方参考

- Next.js create-next-app: https://nextjs.org/docs/app/api-reference/cli/create-next-app
- Tailwind CSS with Next.js: https://tailwindcss.com/docs/guides/nextjs
- shadcn/ui Next.js installation: https://ui.shadcn.com/docs/installation/next
- Supabase Server-Side Auth: https://supabase.com/docs/guides/auth/server-side
- Supabase Next.js guide: https://supabase.com/docs/guides/with-nextjs
- Cloudflare Turnstile server-side validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

# NoteFlare

NoteFlare 是一个面向个人站长的轻量 WordPress-like 博客/CMS 构思项目。

核心目标：

- Vercel + Supabase 免费额度内长期稳定运行。
- 前台偏内容门户，可在后台切换为更安静的阅读型布局。
- 后台写作体验参考 Typecho：Markdown-first、轻量、少干扰。
- 评论以游客为主，支持昵称、邮箱和个人网站，并内置审核系统。
- 插件系统只做受控扩展，MVP 首批插件聚焦 SEO 和代码高亮。
- 后台首页内置 Vercel / Supabase 用量与剩余额度面板，辅助控制成本。
- 可配置外部免费 CDN/JS 源，并保留本地 fallback，减少 Vercel 带宽压力。
- 登录和评论可选接入 Cloudflare Turnstile，默认使用服务端校验。

文档：

- [产品与研发构思 v1](docs/product-dev-concept-v1.md)
- [框架与安装方式 v1](docs/framework-installation-v1.md)
- [数据模型与 API v1](docs/data-model-api-v1.md)
- [主题与 UI 规格 v1](docs/theme-ui-spec-v1.md)
- [MVP 路线 v1](docs/mvp-roadmap-v1.md)
- [决策记录 v1](docs/open-questions-v1.md)
- [开发前最终检查 v1](docs/pre-dev-check-v1.md)
- [部署与运维手册 v1](docs/deployment-operations-v1.md)
- [静态站点导出 v1.1 / v1.2](docs/static-export-v1-1.md)
- [实现状态与恢复锚点](docs/implementation-status.md)

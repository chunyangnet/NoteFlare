import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSanitize, { defaultSchema, type Options as SanitizeOptions } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { bundledLanguages, bundledThemes, codeToHtml, type BundledLanguage, type BundledTheme } from "shiki";
import { unified } from "unified";
import type { CodeHighlightRuntimeOptions } from "@/plugins/runtime";

const schema: SanitizeOptions = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    a: [
      ...(defaultSchema.attributes?.a ?? []),
      ["rel", "nofollow", "ugc", "noopener", "noreferrer"],
      ["target", "_blank"]
    ],
    code: [...(defaultSchema.attributes?.code ?? []), ["className"]],
    span: [...(defaultSchema.attributes?.span ?? []), ["className"]],
    pre: [...(defaultSchema.attributes?.pre ?? []), ["className"]]
  }
};

const fallbackCodeTheme = "github-light";

function decodeHtml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeLanguage(value: string) {
  const normalized = value.toLowerCase().trim();
  return normalized in bundledLanguages ? (normalized as BundledLanguage) : null;
}

function normalizeTheme(value: string) {
  return (value in bundledThemes ? value : fallbackCodeTheme) as BundledTheme;
}

function frameHighlightedCode(html: string, language: string, options: CodeHighlightRuntimeOptions) {
  const highlighted = options.lineNumbers ? html.replace("<pre class=\"", "<pre class=\"nf-code-lines ") : html;
  const copyButton = options.copyButton
    ? `<button class="nf-code-copy" data-noteflare-copy-code type="button">Copy</button>`
    : "";

  return `<div class="nf-code-frame" data-language="${escapeAttribute(language)}">${copyButton}${highlighted}</div>`;
}

async function highlightCodeBlocks(html: string, options: CodeHighlightRuntimeOptions | null) {
  if (!options) {
    return html;
  }

  const codeBlockPattern = /<pre><code class="language-([^"]+)">([\s\S]*?)<\/code><\/pre>/g;
  const matches = Array.from(html.matchAll(codeBlockPattern));

  if (matches.length === 0) {
    return html;
  }

  let output = "";
  let cursor = 0;
  const theme = normalizeTheme(options.theme);

  for (const match of matches) {
    const [raw, languageName, encodedCode] = match;
    const index = match.index ?? 0;
    const language = normalizeLanguage(languageName);

    output += html.slice(cursor, index);

    if (!language) {
      output += raw;
      cursor = index + raw.length;
      continue;
    }

    try {
      const highlighted = await codeToHtml(decodeHtml(encodedCode), {
        lang: language,
        theme
      });
      output += frameHighlightedCode(highlighted, languageName, options);
    } catch {
      output += raw;
    }

    cursor = index + raw.length;
  }

  return output + html.slice(cursor);
}

export async function renderMarkdown(markdown: string, options?: { codeHighlight?: CodeHighlightRuntimeOptions | null }) {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeAutolinkHeadings, {
      behavior: "append",
      properties: {
        className: ["heading-anchor"],
        ariaLabel: "Link to section"
      },
      content: {
        type: "text",
        value: "#"
      }
    })
    .use(rehypeSanitize, schema)
    .use(rehypeStringify)
    .process(markdown);

  return highlightCodeBlocks(String(file), options?.codeHighlight ?? null);
}

export function extractPlainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[[^\]]+]\([^)]*\)/g, " ")
    .replace(/[#>*_\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

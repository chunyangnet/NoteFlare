import type { BuiltinPlugin } from "@/plugins/types";

export const codeHighlightPlugin: BuiltinPlugin = {
  id: "noteflare-code-highlight",
  name: "Code Highlight",
  description: "Controls Markdown code block highlighting, copy buttons, themes, and line-number behavior.",
  enabledByDefault: true,
  permissions: ["post.render", "editor.preview"],
  configSchema: {
    theme: "github-light",
    lineNumbers: false,
    copyButton: true
  }
};

"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type SeoCompletenessInput = {
  title?: string | null;
  slug?: string | null;
  excerpt?: string | null;
  contentMd?: string | null;
  coverUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

type SeoCheck = {
  label: string;
  help: string;
  passed: boolean;
};

function textLength(value?: string | null) {
  return value?.trim().length ?? 0;
}

function plainText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[[^\]]+]\([^)]*\)/g, " ")
    .replace(/[#>*_\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(markdown?: string | null) {
  const text = plainText(markdown ?? "");
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

function fieldValue(form: HTMLFormElement, name: keyof SeoCompletenessInput) {
  const field = form.elements.namedItem(name);

  if (!field) {
    return undefined;
  }

  if (field instanceof RadioNodeList) {
    return field.value;
  }

  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
    return field.value;
  }

  return undefined;
}

function formSnapshot(form: HTMLFormElement, fallback: SeoCompletenessInput): SeoCompletenessInput {
  return {
    title: fieldValue(form, "title") ?? fallback.title,
    slug: fieldValue(form, "slug") ?? fallback.slug,
    excerpt: fieldValue(form, "excerpt") ?? fallback.excerpt,
    contentMd: fieldValue(form, "contentMd") ?? fallback.contentMd,
    coverUrl: fieldValue(form, "coverUrl") ?? fallback.coverUrl,
    seoTitle: fieldValue(form, "seoTitle") ?? fallback.seoTitle,
    seoDescription: fieldValue(form, "seoDescription") ?? fallback.seoDescription
  };
}

function buildSeoChecks(post: SeoCompletenessInput): SeoCheck[] {
  const title = textLength(post.seoTitle) > 0 ? post.seoTitle : post.title;
  const description = textLength(post.seoDescription) > 0 ? post.seoDescription : post.excerpt;
  const titleLength = textLength(title);
  const descriptionLength = textLength(description);

  return [
    {
      label: "Readable title",
      help: "Use a clear title between 20 and 70 characters.",
      passed: titleLength >= 20 && titleLength <= 70
    },
    {
      label: "Search description",
      help: "Keep the SEO description or excerpt between 80 and 180 characters.",
      passed: descriptionLength >= 80 && descriptionLength <= 180
    },
    {
      label: "Stable slug",
      help: "Set a human-readable slug before publishing.",
      passed: textLength(post.slug) >= 3
    },
    {
      label: "Share image",
      help: "Add a cover URL so OpenGraph and Twitter cards have an image candidate.",
      passed: textLength(post.coverUrl) > 0
    },
    {
      label: "Useful body",
      help: "Aim for at least 250 words before treating a post as complete.",
      passed: wordCount(post.contentMd) >= 250
    }
  ];
}

export function SeoCompletenessPanel({ post }: { post: SeoCompletenessInput }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fallbackRef = useRef(post);
  const [currentPost, setCurrentPost] = useState(post);
  const checks = useMemo(() => buildSeoChecks(currentPost), [currentPost]);
  const passed = checks.filter((check) => check.passed).length;
  const score = Math.round((passed / checks.length) * 100);
  const tone = score >= 80 ? "success" : score >= 50 ? "warning" : "danger";

  useEffect(() => {
    const form = rootRef.current?.closest("form");

    if (!form) {
      return;
    }

    const refresh = () => {
      setCurrentPost(formSnapshot(form, fallbackRef.current));
    };

    refresh();
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);

    return () => {
      form.removeEventListener("input", refresh);
      form.removeEventListener("change", refresh);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="mt-4 rounded-[var(--nf-radius-md)] border border-[var(--nf-border)] bg-[var(--nf-surface-muted)] p-4"
      ref={rootRef}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black">SEO completeness</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--nf-text-muted)]">Hints from the SEO Assistant plugin.</p>
        </div>
        <Badge tone={tone}>{score}%</Badge>
      </div>
      <div className="mt-3">
        <ProgressBar tone={tone} value={score} />
      </div>
      <ul className="mt-4 grid gap-2">
        {checks.map((check) => (
          <li className="flex gap-2 text-xs leading-5" key={check.label}>
            {check.passed ? (
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={15} />
            ) : (
              <AlertCircle className="mt-0.5 shrink-0 text-amber-700" size={15} />
            )}
            <span>
              <span className={cn("font-black", check.passed ? "text-[var(--nf-text)]" : "text-amber-800")}>
                {check.label}
              </span>
              <span className="block text-[var(--nf-text-muted)]">{check.help}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";

export function MarkdownEditor({
  value,
  name,
  onChange,
  storageKey
}: {
  value: string;
  name?: string;
  onChange?: (value: string) => void;
  storageKey?: string;
}) {
  const [currentValue, setCurrentValue] = useState(value);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [hasRecoveredDraft, setHasRecoveredDraft] = useState(false);
  const [isPending, startTransition] = useTransition();
  const hiddenFieldRef = useRef<HTMLTextAreaElement | null>(null);
  const stats = useMemo(() => {
    const words = currentValue
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`[\]()!-]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    return {
      words,
      characters: currentValue.length
    };
  }, [currentValue]);

  useEffect(() => {
    hiddenFieldRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [currentValue]);

  useEffect(() => {
    if (!storageKey || hasRecoveredDraft) {
      return;
    }

    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem(storageKey);

      if (saved && saved !== value) {
        setCurrentValue(saved);
        onChange?.(saved);
      }

      setHasRecoveredDraft(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [hasRecoveredDraft, onChange, storageKey, value]);

  useEffect(() => {
    if (!storageKey || !hasRecoveredDraft) {
      return;
    }

    const timer = window.setTimeout(() => {
      window.localStorage.setItem(storageKey, currentValue);
      setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    }, 700);

    return () => window.clearTimeout(timer);
  }, [currentValue, hasRecoveredDraft, storageKey]);

  useEffect(() => {
    if (!previewOpen) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      startTransition(async () => {
        try {
          const response = await fetch("/api/admin/markdown/preview", {
            method: "POST",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify({ markdown: currentValue }),
            signal: controller.signal
          });

          if (!response.ok) {
            return;
          }

          const payload = (await response.json()) as { html?: string };
          setPreviewHtml(payload.html ?? "");
        } catch {
          if (!controller.signal.aborted) {
            setPreviewHtml("");
          }
        }
      });
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [currentValue, previewOpen]);

  function clearLocalDraft() {
    if (storageKey) {
      window.localStorage.removeItem(storageKey);
    }

    setCurrentValue(value);
    onChange?.(value);
    setSavedAt(null);
  }

  return (
    <div className="grid gap-0">
      {name ? <textarea ref={hiddenFieldRef} name={name} readOnly value={currentValue} className="hidden" /> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nf-border)] bg-[var(--nf-surface-muted)] px-4 py-2 text-xs font-bold text-[var(--nf-text-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span>{stats.words} words</span>
          <span>{stats.characters} characters</span>
          <span>{savedAt ? `Local draft saved ${savedAt}` : "Local draft ready"}</span>
          {isPending ? <span>Rendering preview...</span> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="nf-button min-h-8 px-2 py-1 text-xs"
            onClick={() => setPreviewOpen((open) => !open)}
            type="button"
          >
            {previewOpen ? "Edit" : "Preview"}
          </button>
          {storageKey ? (
            <button className="nf-button min-h-8 px-2 py-1 text-xs" onClick={clearLocalDraft} type="button">
              Reset local draft
            </button>
          ) : null}
        </div>
      </div>
      <CodeMirror
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: true
        }}
        className={previewOpen ? "hidden" : "block"}
        extensions={[markdown()]}
        height="560px"
        onChange={(nextValue) => {
          setCurrentValue(nextValue);
          onChange?.(nextValue);
        }}
        theme="light"
        value={currentValue}
      />
      {previewOpen ? (
        <div
          className="nf-prose min-h-[560px] bg-white p-5"
          dangerouslySetInnerHTML={{ __html: previewHtml || "<p>Preview is empty.</p>" }}
        />
      ) : null}
    </div>
  );
}

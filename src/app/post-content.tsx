"use client";

import { useEffect, useRef, type MouseEvent } from "react";

export default function PostContent({ html }: { html: string }) {
  const resets = useRef(new Map<HTMLButtonElement, number>());

  useEffect(() => {
    const timers = resets.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [html]);

  async function copyCode(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("button[data-copy-code]");
    if (!button || button.getAttribute("aria-disabled") === "true") return;

    const block = button.closest(".post-code-block");
    const code = block?.querySelector("pre > code");
    const status = block?.querySelector("[role=status]");
    if (!code || !status) return;

    const timers = resets.current;
    window.clearTimeout(timers.get(button));
    timers.delete(button);
    button.setAttribute("aria-disabled", "true");
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(code.textContent ?? "");
      if (!button.isConnected) return;
      button.dataset.copied = "true";
      status.className = "sr-only";
      status.textContent = "Code copied.";
    } catch {
      if (!button.isConnected) return;
      delete button.dataset.copied;
      status.className = "";
      status.textContent = "Couldn’t copy. Select the code to copy it.";
    } finally {
      button.removeAttribute("aria-disabled");
    }

    timers.set(button, window.setTimeout(() => {
      delete button.dataset.copied;
      status.textContent = "";
      timers.delete(button);
    }, 2500));
  }

  return <div className="post-content" onClick={copyCode} dangerouslySetInnerHTML={{ __html: html }} />;
}

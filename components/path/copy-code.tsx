"use client";

import { useEffect, useRef, useState } from "react";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-terminal";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function markCopied() {
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1500);
  }

  function copyWithSelection() {
    const area = document.createElement("textarea");
    area.value = code;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(code);
      markCopied();
    } catch {
      if (copyWithSelection()) markCopied();
    }
  }

  return (
    <button type="button" onClick={() => void onCopy()} className={`rounded px-2 py-1 text-xs font-medium text-terminal-muted hover:bg-white/10 hover:text-terminal-foreground ${focusRing}`}>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

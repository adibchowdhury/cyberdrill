"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = () =>
      [...root.querySelectorAll<HTMLElement>("button, [href], input, select, textarea")].filter((node) => !node.hasAttribute("disabled"));
    items()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = items();
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg overflow-hidden rounded-lg border border-[#d8d8d8] bg-white text-[#1a1a1a] shadow-[0_16px_48px_rgba(0,0,0,0.22)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="max-h-[min(640px,80vh)] overflow-auto px-6 pt-5 pb-4">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {children}
        </div>
      </div>
    </div>
  );
}

export const dialogFooter = "-mx-6 -mb-4 mt-5 flex flex-wrap justify-end gap-2 border-t border-[#e5e5e5] bg-[#f3f3f3] px-6 py-3";
export const dialogButton =
  "inline-flex h-8 items-center rounded border border-[#d1d1d1] bg-white px-4 text-sm text-[#1a1a1a] outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
export const dialogPrimary =
  "inline-flex h-8 items-center rounded bg-[#0067c0] px-4 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
export const dialogField =
  "mt-1 w-full rounded border border-[#d1d1d1] bg-white px-2 py-1 text-sm text-[#1a1a1a] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";
export const menuPanel =
  "rounded-lg border border-black/10 bg-[rgba(252,252,252,0.96)] py-1 text-sm text-[#1a1a1a] shadow-[0_8px_28px_rgba(0,0,0,0.18)] backdrop-blur-xl";
export const menuRow =
  "flex h-9 w-full items-center gap-3 px-3 text-left outline-none hover:bg-black/[0.06] focus-visible:bg-[#cce4f7] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]";

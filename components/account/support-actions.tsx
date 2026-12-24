"use client";

import { Check, ChevronRight, Copy, Flag } from "lucide-react";
import { useEffect, useState } from "react";
import { openReportForm } from "@/components/layout/report-issue";

export const supportCard =
  "flex h-full w-full items-center gap-4 rounded-2xl border border-line bg-surface p-5 text-left outline-none hover:border-edge-strong hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";

export function ReportCard() {
  return (
    <button type="button" onClick={openReportForm} className={supportCard}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-selected text-accent">
        <Flag className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">Report an issue</span>
        <span className="mt-0.5 block text-sm text-muted">Tell us about something broken or wrong.</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  const Icon = copied ? Check : Copy;
  return (
    <button type="button" onClick={() => void copy()} className="btn btn-primary inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span aria-live="polite">{copied ? "Link copied" : "Copy link to share"}</span>
    </button>
  );
}

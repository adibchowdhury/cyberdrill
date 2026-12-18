import Link from "next/link";
import { Lock } from "lucide-react";
import { PRO_PLAN } from "@/lib/pricing";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Shown in place of Pro content to a free account. Shows no lesson or project content. */
export function ProLocked({
  eyebrow,
  title,
  what,
  backHref,
  backLabel,
}: {
  eyebrow?: string;
  title: string;
  /** What is locked, for the sentence "<what> is part of CyberDrill Pro." */
  what: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <section className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-6 shadow-sm sm:p-8" aria-labelledby="pro-locked-title">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 text-accent">
        <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      {eyebrow ? <p className="mt-4 text-sm font-medium text-muted">{eyebrow}</p> : null}
      <h1 id="pro-locked-title" className="mt-2 text-[28px] leading-tight font-bold">
        {title}
      </h1>
      <p className="mt-3 text-base leading-7 text-foreground">
        {what} is part of {PRO_PLAN.name}. Your free account includes phase 1 of every learning path.
      </p>
      <p className="mt-4 text-sm font-semibold text-foreground">What Pro adds</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted">
        <li>Every later phase of every learning path, with its lessons and projects.</li>
        <li>The Interview Academy.</li>
      </ul>
      <p className="mt-2 text-sm leading-6 text-muted">
        Pro is {PRO_PLAN.monthly} a month or {PRO_PLAN.yearly} a year, plus tax where it applies. Cancel anytime.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link
          href="/pricing"
          className={`inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm hover:bg-primary-hover motion-safe:transition-colors ${focusRing}`}
        >
          See Pro pricing
        </Link>
        <Link href={backHref} className={`text-sm font-medium text-accent hover:text-accent-hover ${focusRing}`}>
          {backLabel}
        </Link>
      </div>
    </section>
  );
}

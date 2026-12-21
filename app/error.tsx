"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { Mascot } from "@/components/brand/mascot";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="max-w-lg py-16" role="alert">
      <Mascot mood="puzzled" size={96} className="mb-6" />
      <p className="font-mono text-[11px] tracking-[0.16em] text-cyan-text uppercase">Error</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        This page hit a problem and could not load. You can try again, or head back to the learning paths.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Try again
        </button>
        <Link
          href="/path"
          className="inline-flex text-sm font-medium text-accent outline-none hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Back to learning paths
        </Link>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { projectAction, getPathProgress, type ProjectState } from "@/lib/path/progress";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function ProjectStatusBox({ comingSoon, slug, href }: { comingSoon: boolean; slug: string; href: string }) {
  const [state, setState] = useState<ProjectState | null>(null);

  useEffect(() => {
    if (comingSoon) return;
    let current = true;
    void getPathProgress().then((progress) => {
      if (current) setState(progress.projects[slug] ?? "not-started");
    });
    return () => {
      current = false;
    };
  }, [comingSoon, slug]);

  return (
    <div className="mt-8 rounded-xl border border-line bg-surface p-4">
      {comingSoon ? (
        <p className="text-sm text-muted">The simulation for this project is in development.</p>
      ) : state ? (
        <Link href={href} className={`inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}>
          {projectAction(state)}
        </Link>
      ) : (
        <span className="inline-block h-10 w-36 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
      )}
    </div>
  );
}

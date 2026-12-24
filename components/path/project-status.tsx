"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { projectAction, getPathProgress, type ProjectState } from "@/lib/path/progress";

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
        <Link href={href} className="btn btn-primary inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold">
          {projectAction(state)}
        </Link>
      ) : (
        <span className="inline-block h-10 w-36 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
      )}
    </div>
  );
}

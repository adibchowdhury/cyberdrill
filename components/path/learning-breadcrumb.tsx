import Link from "next/link";
import { getCurriculum, pathHref, phasePath, type Phase } from "@/lib/path/data";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function LearningBreadcrumb({ pathSlug, phase }: { pathSlug: string; phase: Phase }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <li>
          <Link href="/path" className={`hover:text-foreground ${focusRing}`}>
            Learning paths
          </Link>
        </li>
        <li aria-hidden="true">&gt;</li>
        <li>
          <Link href={pathHref(pathSlug)} className={`hover:text-foreground ${focusRing}`}>
            {getCurriculum(pathSlug)?.title}
          </Link>
        </li>
        <li aria-hidden="true">&gt;</li>
        <li>
          <Link href={phasePath(pathSlug, phase.slug)} className={`hover:text-foreground ${focusRing}`}>
            Phase {phase.number}: {phase.title}
          </Link>
        </li>
      </ol>
    </nav>
  );
}

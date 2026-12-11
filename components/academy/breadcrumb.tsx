import Link from "next/link";
import { academy, academyHome, academyModulePath, stagePath, type AcademyModule, type AcademyStage } from "@/lib/academy/data";
import { withRole } from "@/lib/academy/role";
import type { AcademyRole } from "@/lib/academy/data";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function AcademyBreadcrumb({
  role,
  stage,
  pathModule,
}: {
  role: AcademyRole;
  stage: AcademyStage;
  pathModule?: AcademyModule;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <li>
          <Link href={withRole(academyHome(), role)} className={`hover:text-foreground ${focusRing}`}>
            {academy.title}
          </Link>
        </li>
        <li aria-hidden="true">&gt;</li>
        <li>
          <Link href={withRole(stagePath(stage.slug), role)} className={`hover:text-foreground ${focusRing}`}>
            Stage {stage.number}: {stage.title}
          </Link>
        </li>
        {pathModule ? (
          <>
            <li aria-hidden="true">&gt;</li>
            <li>
              <Link href={withRole(academyModulePath(stage.slug, pathModule.slug), role)} className={`hover:text-foreground ${focusRing}`}>
                {pathModule.title}
              </Link>
            </li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}

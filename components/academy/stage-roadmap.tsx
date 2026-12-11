import Link from "next/link";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import {
  academy,
  interviewPath,
  stageLessonCount,
  stagePath,
  visibleModules,
  type AcademyRole,
} from "@/lib/academy/data";
import { withRole } from "@/lib/academy/role";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function StepLine({ first, last }: { first: boolean; last: boolean }) {
  return (
    <span
      className={`absolute left-7 w-0.5 -translate-x-1/2 bg-line ${first ? "top-7" : "top-0"} ${last ? "bottom-7" : "bottom-0"}`}
      aria-hidden="true"
    />
  );
}

export function StageRoadmap({ role }: { role: AcademyRole }) {
  return (
    <ol aria-label={academy.title} className="m-0 mt-8 list-none p-0">
      {academy.stages.map((stage, index) => {
        const modules = visibleModules(stage, role);
        const lessons = stageLessonCount(stage, role);
        const last = index === academy.stages.length - 1;
        return (
          <li key={stage.slug} className="relative flex items-start gap-3 py-3">
            <StepLine first={index === 0} last={last} />
            <div className="relative z-10 grid w-14 shrink-0 place-items-center">
              <span className="relative z-10 grid h-14 w-14 place-items-center rounded-xl bg-primary text-sm font-semibold text-on-accent">
                {stage.number}
              </span>
            </div>
            <div className="min-w-0 flex-1 rounded-xl border border-line bg-surface p-4">
              <Link href={withRole(stagePath(stage.slug), role)} className={`text-[17px] leading-snug font-bold text-foreground hover:text-accent ${focusRing}`}>
                <span className="sr-only">Stage {stage.number}. </span>
                {stage.title}
              </Link>
              <p className="mt-2 text-sm leading-6 text-muted">{stage.summary}</p>
              <p className="mt-3 text-sm text-muted">
                {modules.length} {modules.length === 1 ? "module" : "modules"} · {lessons} {lessons === 1 ? "lesson" : "lessons"}
              </p>
              <Link
                href={withRole(interviewPath(stage.slug), role)}
                className={`mt-4 block rounded-xl bg-background p-4 ${focusRing}`}
              >
                <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Interview</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{stage.interview.interviewer.name}</p>
                <p className="mt-1 text-sm text-muted">{stage.interview.durationMinutes} minutes</p>
                <p className="mt-3">
                  <ComingSoonBadge />
                </p>
              </Link>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

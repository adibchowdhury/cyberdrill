import Link from "next/link";
import type { Lesson } from "@/lib/learn/catalog";
import { lessonIcons } from "@/lib/learn/icons";

const shell =
  "flex h-full flex-col rounded-xl border border-line bg-surface p-5 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function LessonCard({ lesson, categoryName }: { lesson: Lesson; categoryName: string }) {
  const Icon = lessonIcons[lesson.icon];
  const coming = lesson.status === "coming-soon";
  const className = coming
    ? shell
    : `${shell} motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0`;

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        {coming ? (
          <span className="inline-flex items-center rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-text">
            Coming soon
          </span>
        ) : null}
      </div>
      <p className="mt-4">
        <span className="inline-flex rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-muted">{categoryName}</span>
      </p>
      <h3 className="mt-3 line-clamp-2 min-h-14 text-base leading-7 font-semibold text-foreground">{lesson.title}</h3>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{lesson.description}</p>
      <div className="mt-auto flex items-center justify-between pt-4 text-xs text-muted">
        <span>{lesson.level}</span>
        <span>{lesson.minutes} min</span>
      </div>
    </>
  );

  if (coming) {
    return <article className={className}>{body}</article>;
  }

  return (
    <Link href={`/learn/${lesson.category}/${lesson.slug}`} className={className}>
      {body}
    </Link>
  );
}

import Link from "next/link";
import { Flame } from "lucide-react";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const cardClass = "rounded-xl bg-surface p-5";

export type ContinueCardModel = {
  eyebrow: "Continue" | "Start here";
  lessonTitle: string;
  projectName: string;
  phase: "Walkthrough" | "Do it yourself";
  href: string;
  action: "Continue" | "Start";
  comingSoon: boolean;
};

export type ProgressCardModel = {
  completedProjects: number;
  totalProjects: number;
  completedLessons: number;
  totalLessons: number;
  streakDays: number;
};

export function ContinueCard({ eyebrow, lessonTitle, projectName, phase, href, action, comingSoon }: ContinueCardModel) {
  return (
    <div className={cardClass}>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">{eyebrow}</p>
      <p className="mt-3 text-base font-semibold text-foreground">{lessonTitle}</p>
      <p className="mt-1 text-sm text-muted">{projectName}</p>
      <p className="mt-3 text-sm text-muted">{phase}</p>
      {comingSoon ? (
        <p className="mt-4 text-sm text-muted">Coming soon</p>
      ) : (
        <Link
          href={href}
          className={`mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
        >
          {action}
        </Link>
      )}
    </div>
  );
}

export function ProgressCard({
  completedProjects,
  totalProjects,
  completedLessons,
  totalLessons,
  streakDays,
}: ProgressCardModel) {
  return (
    <div className={cardClass}>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Your progress</p>
      <div className="mt-4 flex flex-col gap-2 text-sm text-foreground">
        <p>
          {completedProjects} of {totalProjects} projects completed
        </p>
        <p>
          {completedLessons} of {totalLessons} lessons completed
        </p>
      </div>
      {streakDays > 0 ? (
        <p className="mt-4 flex items-center gap-1.5 text-sm text-foreground">
          <Flame className="h-4 w-4 text-flame" aria-hidden="true" />
          {streakDays}-day streak
        </p>
      ) : null}
    </div>
  );
}

function SaveProgressCard() {
  return (
    <div className={cardClass}>
      <p className="text-sm text-muted">Sign up to save your progress</p>
      <Link
        href="/signup"
        className={`mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
      >
        Sign up
      </Link>
    </div>
  );
}

export function PathSidePanel({
  current,
  progress,
  signedIn,
}: {
  current: ContinueCardModel;
  progress: ProgressCardModel;
  signedIn: boolean;
}) {
  return (
    <aside
      aria-label="Your path"
      className="hidden w-[320px] shrink-0 flex-col gap-4 self-start min-[1280px]:sticky min-[1280px]:top-[68px] min-[1280px]:flex"
    >
      <ContinueCard {...current} />
      {signedIn ? <ProgressCard {...progress} /> : <SaveProgressCard />}
    </aside>
  );
}

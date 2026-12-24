"use client";

import { BriefcaseBusiness, CalendarDays, CircleCheck, Pencil, Target } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { AccountCard } from "@/components/account/account-area";
import { ProfileForm } from "@/components/account/settings-forms";
import { useProgress } from "@/components/dashboard/use-progress";
import { ProjectTile } from "@/components/projects/project-tile";
import type { Profile } from "@/lib/account/profile";
import { pathHref } from "@/lib/path/data";
import { curriculumLessons } from "@/lib/progress/curriculum-lessons";
import { finishedModules, finishedProjects, lessonsCompleted, pathActivityAt, percentComplete } from "@/lib/progress/summary";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-accent";
const FIRST = 5;

export type ProfilePath = { slug: string; title: string; color: string; unpublished: string[] };

type Entry = { id: string; href: string; title: string; detail: string; at: string; icon: ReactNode };

function Finished({ entries, empty }: { entries: Entry[] | null; empty: ReactNode }) {
  const [all, setAll] = useState(false);
  if (!entries) return <div className="mt-4 h-40 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />;
  if (!entries.length) return <p className="mt-3 text-sm leading-6 text-muted">{empty}</p>;
  return (
    <>
      <ul className="mt-4">
        {(all ? entries : entries.slice(0, FIRST)).map((entry) => (
          <li key={entry.id} className="border-t border-line py-1.5">
            <Link href={entry.href} className={`-mx-2 flex items-center gap-3.5 rounded-lg px-2 py-2 hover:bg-hover ${focusRing}`}>
              {entry.icon}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{entry.title}</span>
                <span className="block text-sm text-muted">{entry.detail}</span>
              </span>
              <time dateTime={entry.at} className="shrink-0 text-sm text-muted">
                {new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: new Date(entry.at).getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}
              </time>
            </Link>
          </li>
        ))}
      </ul>
      {entries.length > FIRST ? (
        <button type="button" onClick={() => setAll(!all)} className="btn btn-secondary mt-3 inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold">
          {all ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      ) : null}
    </>
  );
}

const emptyLink = `font-semibold text-accent underline underline-offset-2 rounded-sm ${focusRing}`;

export function ProfileView({ profile, name, memberSince, paths }: { profile: Profile; name: string; memberSince: string | null; paths: ProfilePath[] }) {
  const loaded = useProgress();
  const [editing, setEditing] = useState(false);
  const stopEditing = useCallback(() => setEditing(false), []);
  const lists = useMemo(() => paths.map((path) => ({ ...path, lessons: curriculumLessons(path.slug, new Set(path.unpublished)) })), [paths]);

  const view = useMemo(() => {
    if (!loaded) return null;
    const { progress } = loaded;
    const titles = new Map(paths.map((path) => [path.slug, path.title]));
    const rows = lists.map((path) => ({ ...path, done: lessonsCompleted(path.lessons, progress), at: pathActivityAt(path, progress) }));
    return {
      lessons: rows.reduce((sum, path) => sum + path.done, 0),
      started: rows.filter((path) => path.at).sort((a, b) => b.at.localeCompare(a.at)),
      modules: finishedModules(lists, progress).map((item): Entry => ({ id: item.id, href: item.href, title: item.title, detail: titles.get(item.pathSlug) ?? "", at: item.at, icon: <ProjectTile pathSlug={item.pathSlug} small /> })),
      projects: finishedProjects(progress).map(
        ({ project, at }): Entry => ({ id: project.slug, href: project.href ?? "/projects", title: project.title, detail: project.pathTitle, at, icon: <CircleCheck className="h-6 w-6 shrink-0 text-success-text" aria-hidden="true" /> }),
      ),
    };
  }, [lists, loaded, paths]);

  const facts = [
    { icon: BriefcaseBusiness, label: "Occupation", text: profile.occupation },
    { icon: CalendarDays, label: "Member since", text: memberSince ? `Member since ${memberSince}` : "" },
    { icon: Target, label: "Goal", text: profile.goal ? `Goal: ${profile.goal}` : "" },
  ].filter((fact) => fact.text);

  const totals = [
    { label: "Lessons completed", value: view?.lessons },
    { label: "Modules completed", value: view?.modules.length },
    { label: "Projects completed", value: view?.projects.length },
    { label: "Paths started", value: view?.started.length },
  ];

  return (
    <div className="space-y-5">
      <section aria-labelledby="profile-name" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-primary text-2xl font-bold text-on-accent shadow-[0_5px_0_#163e9c] sm:h-20 sm:w-20 sm:text-3xl" aria-hidden="true">
            {[...name][0]?.toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h1 id="profile-name" className="text-2xl font-bold tracking-tight break-words sm:text-3xl">
              {name}
            </h1>
            <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
              {facts.map(({ icon: Icon, label, text }) => (
                <li key={label} className="flex min-w-0 items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          {editing ? null : (
            <button type="button" onClick={() => setEditing(true)} className="btn btn-secondary inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit profile
            </button>
          )}
        </div>
        {editing ? (
          <div className="mt-6 border-t border-line pt-5">
            <ProfileForm profile={profile} onDone={stopEditing} />
          </div>
        ) : null}
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {totals.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <dt className="mt-1 text-sm text-muted">{label}</dt>
            <dd className="min-h-9 text-3xl leading-tight font-bold tabular-nums">{value ?? <span className="sr-only">Loading</span>}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <AccountCard id="modules" title="Completed modules">
          <Finished
            entries={view?.modules ?? null}
            empty={
              <>
                No modules finished yet. Finish every lesson in a module and it shows up here.{" "}
                <Link href="/path" className={emptyLink}>
                  Learning paths
                </Link>
              </>
            }
          />
        </AccountCard>
        <div className="grid gap-5">
          <AccountCard id="projects" title="Completed projects">
            <Finished
              entries={view?.projects ?? null}
              empty={
                <>
                  No projects finished yet.{" "}
                  <Link href="/projects" className={emptyLink}>
                    Pick a project
                  </Link>
                </>
              }
            />
          </AccountCard>
          {view?.started.length ? (
            <AccountCard id="paths" title="Learning paths">
              <ul className="mt-4 space-y-4">
                {view.started.map((path) => {
                  const percent = percentComplete(path.done, path.lessons.length);
                  return (
                    <li key={path.slug}>
                      <div className="flex justify-between gap-4 text-sm">
                        <Link href={pathHref(path.slug)} className={`rounded-sm font-semibold hover:underline ${focusRing}`}>
                          {path.title}
                        </Link>
                        <span className="text-muted">{percent.label}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-track" aria-hidden="true">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${percent.value}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </AccountCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}

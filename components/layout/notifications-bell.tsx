"use client";

import { Bell, CircleCheck, Clock, Layers, Megaphone } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { useProgress } from "@/components/dashboard/use-progress";
import { usePopover } from "@/components/layout/use-popover";
import { news } from "@/lib/notices/news";
import { buildNotices, isUnread, withRead, type Notice, type NoticePrefs, type NoticesRead } from "@/lib/notices/notices";
import { readNoticesRead, readPrefs, saveNoticesRead, subscribeNotices } from "@/lib/notices/store";
import { learningPaths } from "@/lib/path/paths";
import { curriculumLessons } from "@/lib/progress/curriculum-lessons";

const icons = { module: Layers, project: CircleCheck, unfinished: Clock, news: Megaphone } as const;

function dayLabel(iso: string, now: Date) {
  const at = new Date(iso);
  const start = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** What the learner finished or left open, and news about HackLynx (lib/notices/). */
export default function NotificationsBell() {
  const loaded = useProgress();
  const { open, setOpen, containerRef, buttonRef } = usePopover();
  const panelId = useId();
  const [saved, setSaved] = useState<{ prefs: NoticePrefs; read: NoticesRead | null } | null>(null);
  const paths = useMemo(() => learningPaths.filter((path) => path.status === "available").map((path) => ({ slug: path.slug, lessons: curriculumLessons(path.slug) })), []);

  // Again whenever progress is read, which includes once the account's saves have arrived.
  useEffect(() => {
    const load = () => setSaved({ prefs: readPrefs(), read: readNoticesRead() });
    load();
    return subscribeNotices(load);
  }, [loaded]);

  const notices = useMemo(() => (loaded && saved ? buildNotices({ paths, progress: loaded.progress, tasks: loaded.tasks, prefs: saved.prefs, news, now: loaded.now }) : []), [paths, loaded, saved]);
  const now = loaded?.now ?? new Date(0);
  const unread = notices.filter((notice) => isUnread(notice, saved?.read ?? null, now));

  function follow(notice: Notice) {
    saveNoticesRead(withRead(notice, saved?.read ?? null, now));
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="btn btn-secondary relative grid h-9 w-9 place-items-center rounded-lg"
      >
        <Bell className="h-4.5 w-4.5" aria-hidden="true" />
        <span className="sr-only">{unread.length ? `Notifications, ${unread.length} unread` : "Notifications"}</span>
        {unread.length ? (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] leading-5 font-bold text-on-accent" aria-hidden="true">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        ) : null}
      </button>
      <section
        id={panelId}
        hidden={!open}
        aria-label="Notifications"
        className="absolute inset-x-3 top-full z-50 mt-2 max-h-[min(34rem,calc(100svh-6rem))] overflow-y-auto rounded-2xl border border-line bg-surface shadow-md sm:inset-x-auto sm:right-0 sm:mt-3 sm:w-[25rem]"
      >
        <div className="sticky top-0 flex min-h-14 items-center justify-between gap-4 border-b border-line bg-surface px-5">
          <h2 className="font-bold">Notifications</h2>
          {unread.length ? (
            <button type="button" onClick={() => saveNoticesRead({ before: new Date().toISOString(), ids: [] })} className="rounded-md text-sm font-semibold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
              Mark all as read
            </button>
          ) : null}
        </div>
        {notices.length ? (
          <ul className="px-2 py-1">
            {notices.map((notice) => {
              const Icon = icons[notice.kind];
              return (
                <li key={notice.id} className="border-line not-last:border-b">
                  <Link href={notice.href} onClick={() => follow(notice)} className="my-1 flex gap-3.5 rounded-xl px-3 py-3 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-selected text-accent">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{notice.title}</span>
                      <span className="block text-muted">{notice.text}</span>
                      <span className="mt-0.5 block text-xs text-muted">{dayLabel(notice.at, now)}</span>
                    </span>
                    {unread.includes(notice) ? (
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary">
                        <span className="sr-only">Unread</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-muted">{saved && !saved.prefs.progress && !saved.prefs.news ? "Notifications are turned off in Settings." : "Nothing here yet. Finish a module or a project and it shows up here."}</p>
        )}
      </section>
    </div>
  );
}

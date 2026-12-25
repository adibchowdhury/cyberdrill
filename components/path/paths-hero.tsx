"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowRight, BookOpen, Cloud, FileText, Folder, Layers, Monitor, Network, Server, ShieldCheck, Terminal, Trash2, type LucideIcon } from "lucide-react";
import { PathPanel } from "@/components/path/path-panel";
import styles from "@/components/path/paths-hero.module.css";
import { heroPaths, type HeroPath } from "@/lib/path/hero";
import type { RoomPath } from "@/lib/path/room";

const icons: Record<string, LucideIcon> = {
  "linux-administration": Terminal,
  "network-engineering": Network,
  cybersecurity: ShieldCheck,
  "cloud-administration": Cloud,
};

const desktop: [string, LucideIcon][] = [
  ["This PC", Monitor],
  ["Recycle Bin", Trash2],
  ["Server Manager", Server],
  ["PowerShell", Terminal],
  ["File Explorer", Folder],
  ["Notepad", FileText],
];

function TabIcon({ slug }: { slug: string }) {
  const Icon = icons[slug];
  if (Icon) return <Icon strokeWidth={1.75} aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z" />
    </svg>
  );
}

/** What is on the monitor. */
function Screen({ slug, window: open }: { slug: string; window: HeroPath["window"] }) {
  const windows = slug === "windows-administration";
  return (
    <div className={`${styles.desktop} ${windows ? styles.windows : ""}`}>
      {windows ? (
        <div className={styles.icons}>
          {desktop.map(([name, Icon]) => (
            <span key={name}>
              <Icon strokeWidth={2} />
              {name}
            </span>
          ))}
        </div>
      ) : null}
      <div className={`${styles.window} ${styles[open.look]}`}>
        <div className={styles.titlebar}>
          {open.title}
          <span>
            <i>─</i>
            <i>□</i>
            <i>×</i>
          </span>
        </div>
        <div className={styles.lines}>
          {open.lines.map((line, index) => (
            <p key={index} className={line.ok ? styles.ok : undefined}>
              {line.prompt ? <span className={styles.prompt}>{line.prompt} </span> : null}
              {line.command ? <b>{line.command}</b> : null}
              {line.rest ? ` ${line.rest}` : null}
              {line.text ?? null}
              {line.prompt && !line.command ? <span className={styles.caret} /> : null}
              {line.prompt || line.text ? null : " "}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The first screen of /path for signed-out visitors: choose a path, and the words and the monitor on the desk change to it. */
export function PathsHero({ paths }: { paths: RoomPath[] }) {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const path = paths[index];
  const hero = heroPaths[path.slug];

  // Next keeps this page mounted but hidden after a link is followed. A modal dialog left open here
  // would make the next page ignore every click, so close it when the page is hidden.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  function move(event: KeyboardEvent) {
    const last = paths.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setIndex(next);
    tabs.current[next]?.focus();
  }

  return (
    <section data-theme="dark" aria-labelledby="paths-title" className={`${styles.hero} -mx-5 -mt-[104px] min-[760px]:-mx-8`} style={{ "--c": path.color } as CSSProperties}>
      <div className={styles.desk} aria-hidden="true">
        <Image src="/path/desk.webp" alt="" width={1900} height={1300} unoptimized loading="eager" fetchPriority="high" />
        <div className={styles.screen}>
          <Screen key={path.slug} slug={path.slug} window={hero.window} />
        </div>
      </div>

      <div className={styles.inner}>
        <h1 id="paths-title" className={`enter ${styles.label}`}>
          Learning paths
        </h1>

        <div role="tablist" aria-label="Choose a path" className={styles.tabs} onKeyDown={move}>
          {paths.map((item, i) => (
            <button
              key={item.slug}
              ref={(node) => {
                tabs.current[i] = node;
              }}
              type="button"
              role="tab"
              id={`path-tab-${item.slug}`}
              aria-selected={i === index}
              aria-controls="path-panel"
              tabIndex={i === index ? 0 : -1}
              className={styles.tab}
              style={{ "--c": item.color } as CSSProperties}
              onClick={() => setIndex(i)}
            >
              <TabIcon slug={item.slug} />
              <span className={styles.full}>{item.title}</span>
              <span className={styles.short}>{item.shortTitle}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id="path-panel" aria-labelledby={`path-tab-${path.slug}`} className={styles.panel}>
          <div key={path.slug} className="enter">
            <h2 aria-label={path.title}>
              {hero.title[0]}
              {path.title.includes(" ") ? <br /> : null}
              <span>{hero.title[1]}</span>
            </h2>
            <p className={styles.text}>{hero.text}</p>
            <ul className={styles.facts}>
              <li>
                <Layers strokeWidth={1.75} aria-hidden="true" />
                {path.phases.length} phases
              </li>
              <li>
                <BookOpen strokeWidth={1.75} aria-hidden="true" />
                {path.modules} modules
              </li>
            </ul>
          </div>
          <div className={`enter [--order:1] ${styles.actions}`}>
            <Link href={path.href} className="btn btn-primary">
              Explore path
              <ArrowRight className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <button type="button" className="btn btn-secondary" aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()}>
              View curriculum
            </button>
          </div>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="path-panel-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        <PathPanel path={path} onClose={() => dialogRef.current?.close()} />
      </dialog>
    </section>
  );
}

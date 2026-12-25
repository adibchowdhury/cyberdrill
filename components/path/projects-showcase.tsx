import { EVERYTHING_FREE } from "@/lib/access-rules";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { CSSProperties } from "react";
import { ShowcaseScreen } from "@/components/path/showcase-screen";
import { showcases } from "@/lib/path/showcase";
import type { RoomPath } from "@/lib/path/room";
import { Enter } from "@/components/layout/enter";

/**
 * Sample projects, shown on /path below the first screen: one section per path with an
 * animated sample ticket, what the learner does, a few of the path's tools and a link into it.
 */
export function ProjectsShowcase({ paths }: { paths: RoomPath[] }) {
  return (
    <div id="projects" data-theme="dark" role="region" aria-labelledby="pshow-title" className="pshow -mx-5 -mb-8 min-[760px]:-mx-8">
      <h2 id="pshow-title" className="sr-only">
        Projects
      </h2>
      {showcases.map((item, index) => {
        const path = paths.find((candidate) => candidate.slug === item.path);
        return (
          <section
            key={item.id}
            aria-labelledby={`pshow-${item.id}`}
            className="pshow-section"
            style={{ "--c": item.color, "--pos": index % 2 === 0 ? "69%" : "31%" } as CSSProperties}
          >
            <div className="pshow-inner">
              <Enter from={index % 2 === 0 ? "left" : "right"} className="pshow-copy">
                {path ? <p className="pshow-label">{path.title}</p> : null}
                <h2 id={`pshow-${item.id}`}>
                  {item.lead} <span>{item.accent}</span>
                </h2>
                <p>{item.text}</p>
                <ul className="pshow-checklist">
                  {item.checklist.map((entry) => (
                    <li key={entry}>
                      <Check className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                      {entry}
                    </li>
                  ))}
                </ul>
                {path && path.tools.length > 0 ? (
                  <ul className="pshow-tools" aria-label={`Tools in ${path.title}`}>
                    {path.tools.slice(0, 4).map((tool) => (
                      <li key={tool}>{tool}</li>
                    ))}
                  </ul>
                ) : null}
                {path ? (
                  <Link href={path.href} className="pshow-link">
                    Explore {path.title}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : null}
              </Enter>
              <Enter from={index % 2 === 0 ? "right" : "left"} order={1} className="min-w-0">
                <ShowcaseScreen item={item} />
              </Enter>
            </div>
          </section>
        );
      })}
      <Enter as="section" aria-labelledby="pshow-cta" className="pshow-cta">
        <h2 id="pshow-cta">
          {EVERYTHING_FREE ? "Every project" : "Your first project"} <span>is free.</span>
        </h2>
        <p>
          {EVERYTHING_FREE
            ? "Create a free account to open every path, with its lessons and hands-on projects."
            : "Create a free account to start phase 1 of any path, with its lessons and hands-on projects."}
        </p>
        <div className="pshow-actions">
          <Link href="/signup" className="pshow-primary btn btn-tint">
            Start free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {EVERYTHING_FREE ? null : (
            <Link href="/pricing" className="pshow-secondary btn btn-secondary">
              See pricing
            </Link>
          )}
        </div>
      </Enter>
    </div>
  );
}

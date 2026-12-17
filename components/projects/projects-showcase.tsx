"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Showcase = { id: string; color: string; lead: string; accent: string; text: string };

/** One sample project per path, each with a short animated recording in /public/projects/showcase. */
const showcases: Showcase[] = [
  {
    id: "windows",
    color: "#66aeff",
    lead: "Build a Windows",
    accent: "file server.",
    text: "Set up shared storage for a new branch. Give each team access to its own files and verify permissions with test accounts.",
  },
  {
    id: "linux",
    color: "#ffbe75",
    lead: "Keep Linux",
    accent: "services online.",
    text: "A web server fails during a busy shift. Trace the fault in the logs, restore the service and verify that traffic reaches both servers.",
  },
  {
    id: "network",
    color: "#42d8ca",
    lead: "Connect two",
    accent: "office networks.",
    text: "Configure a switch for the branch office. Separate staff and guest traffic, then test which services each network can reach.",
  },
  {
    id: "security",
    color: "#bf9aff",
    lead: "Investigate a",
    accent: "security alert.",
    text: "Follow a suspicious sign-in across identity and endpoint logs. Isolate the affected workstation and document the incident.",
  },
  {
    id: "cloud",
    color: "#62cafa",
    lead: "Deploy a private",
    accent: "cloud workspace.",
    text: "Build a virtual network, provision the team’s servers and verify that the application stays off the public internet.",
  },
];

/**
 * Sample projects, shown on /path below the server room: one full-height section per path,
 * each with a sample project recording that plays once it scrolls into view.
 */
export function ProjectsShowcase() {
  const rootRef = useRef<HTMLDivElement>(null);

  // Links and the signed-out /projects redirect point at #projects; the room above renders client-side, so scroll here once mounted.
  useEffect(() => {
    if (window.location.hash === "#projects") rootRef.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const videos = [...root.querySelectorAll<HTMLVideoElement>("video")];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const started = new WeakSet<HTMLVideoElement>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.intersectionRatio < 0.45) {
            video.pause();
          } else if (!motion.matches && !started.has(video)) {
            started.add(video);
            video.play().catch(() => {
              video.controls = true;
            });
          }
        }
      },
      { threshold: [0, 0.45, 0.8] },
    );

    // Controls stay out of the way while a recording plays, and come back on hover, focus, touch or when it ends.
    const cleanups = videos.map((video) => {
      observer.observe(video);
      const show = () => {
        video.controls = true;
      };
      const hide = () => {
        if (!video.paused) video.controls = false;
      };
      const playing = () => {
        video.controls = video.matches(":hover, :focus");
      };
      const events: [string, () => void][] = [
        ["ended", show],
        ["mouseenter", show],
        ["focus", show],
        ["touchstart", show],
        ["mouseleave", hide],
        ["blur", hide],
        ["playing", playing],
      ];
      for (const [name, handler] of events) video.addEventListener(name, handler);
      return () => {
        for (const [name, handler] of events) video.removeEventListener(name, handler);
      };
    });

    const reduce = () => {
      if (!motion.matches) return;
      for (const video of videos) {
        video.pause();
        video.controls = true;
      }
    };
    motion.addEventListener("change", reduce);

    return () => {
      observer.disconnect();
      motion.removeEventListener("change", reduce);
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  return (
    <div ref={rootRef} id="projects" aria-labelledby="pshow-title" role="region" className="pshow -mx-5 -mb-8 min-[760px]:-mx-8">
      <h2 id="pshow-title" className="sr-only">
        Projects
      </h2>
      {showcases.map((item, index) => (
        <section
          key={item.id}
          aria-labelledby={`pshow-${item.id}`}
          className="pshow-section"
          style={{ "--c": item.color, "--pos": index % 2 === 0 ? "69%" : "31%" } as CSSProperties}
        >
          <div className="pshow-inner">
            <div className="pshow-copy">
              <h2 id={`pshow-${item.id}`}>
                {item.lead} <span>{item.accent}</span>
              </h2>
              <p>{item.text}</p>
            </div>
            <figure className="pshow-screen">
              <video
                aria-label={`${item.lead} ${item.accent} Animated sample`}
                controls
                muted
                playsInline
                preload="none"
                poster={`/projects/showcase/${item.id}.jpg`}
                src={`/projects/showcase/${item.id}.mp4`}
              />
            </figure>
          </div>
        </section>
      ))}
      <section aria-labelledby="pshow-cta" className="pshow-cta">
        <h2 id="pshow-cta">
          Your first project <span>is free.</span>
        </h2>
        <p>Create a free account to start phase 1 of any path, with its lessons and hands-on projects.</p>
        <div className="pshow-actions">
          <Link href="/signup" className="pshow-primary">
            Start free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/pricing" className="pshow-secondary">
            See pricing
          </Link>
        </div>
      </section>
    </div>
  );
}

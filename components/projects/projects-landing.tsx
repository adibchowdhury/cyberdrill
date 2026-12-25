import Link from "next/link";
import type { CSSProperties } from "react";
import { Enter } from "@/components/layout/enter";
import { ShowcaseScreen } from "@/components/path/showcase-screen";
import { InterviewStory } from "@/components/projects/interview-story";
import { ProjectTile } from "@/components/projects/project-tile";
import { learningPaths } from "@/lib/path/paths";
import { showcases } from "@/lib/path/showcase";
import { catalogProjects } from "@/lib/projects/catalog";
import { landing } from "@/lib/projects/landing";

const ready = catalogProjects.filter((project) => project.status === "available");

const groups = learningPaths
  .map((path) => ({ path, projects: ready.filter((project) => project.pathSlug === path.slug) }))
  .filter((group) => group.projects.length > 0);

/** /projects for signed-out visitors: what the projects are, and how they help in a job search. */
export function ProjectsLanding() {
  const sample = showcases.find((item) => item.id === "linux") ?? showcases[0];
  return (
    <div data-theme="dark" className="pland">
      <section aria-labelledby="pland-title" className="pland-hero">
        <Enter from="left" className="pland-copy">
          <h1 id="pland-title">
            {landing.title[0]} <span>{landing.title[1]}</span>
          </h1>
          <p>{landing.description}</p>
          <div className="pland-actions">
            <Link href="/signup" className="btn btn-primary btn-pop">
              {landing.primary}
            </Link>
            <a href="#interview" className="btn btn-secondary">
              {landing.secondary}
            </a>
          </div>
        </Enter>
        <Enter from="right" order={1} className="min-w-0">
          <ShowcaseScreen item={sample} pausable={false} />
        </Enter>
      </section>

      <section id="interview" aria-labelledby="pland-interview" className="pland-band">
        <div className="pland-inner">
          <Enter>
            <h2 id="pland-interview">One ticket, two things you need.</h2>
            <p className="pland-lead">A line that helps your resume get noticed, and an answer that holds up when they ask about it.</p>
          </Enter>
          <Enter order={1}>
            <InterviewStory />
          </Enter>
          <p className="pland-note">
            Always say that it was a simulated project. It shows how you think and what you can do, but it is not work experience, and nobody can promise you an interview.
          </p>
        </div>
      </section>

      <section aria-labelledby="pland-paths" className="pland-inner pland-paths">
        <Enter>
          <h2 id="pland-paths">{ready.length} projects to choose from.</h2>
          <p className="pland-lead">Pick the job you want. Its projects start simple and get harder.</p>
        </Enter>
        <ul>
          {groups.map(({ path, projects }, index) => (
            <Enter as="li" key={path.slug} order={index}>
              <Link href="/path" style={{ "--c": path.color } as CSSProperties}>
                <ProjectTile pathSlug={path.slug} />
                <span className="pland-path">
                  <strong>{path.title}</strong>
                  <span>{projects.length} projects</span>
                </span>
                <span className="pland-names">
                  {[0.12, 0.45, 0.8].map((place) => {
                    const project = projects[Math.floor(projects.length * place)];
                    return <span key={project.id}>{project.title}</span>;
                  })}
                </span>
              </Link>
            </Enter>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pland-cta" className="pland-cta">
        <h2 id="pland-cta">Your first ticket is waiting.</h2>
        <Link href="/signup" className="btn btn-primary btn-pop">
          {landing.primary}
        </Link>
      </section>
    </div>
  );
}

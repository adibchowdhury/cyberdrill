import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";

export const metadata: Metadata = {
  title: "About",
  description:
    "CyberDrill teaches IT and cybersecurity through lessons, a simulated Windows Server, and realistic IT tickets.",
  alternates: { canonical: "/about" },
};

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const steps = [
  {
    label: "01 Learn",
    title: "Lessons",
    text: "Short lessons explain the concepts behind Windows administration and networking, with commands and examples, common mistakes and key terms.",
  },
  {
    label: "02 Practice",
    title: "Hands-on practice",
    text: "A simulated Windows Server in your browser lets you try commands in PowerShell, cmd and Explorer. Practice is still growing, and more of it is on the way.",
  },
  {
    label: "03 Projects",
    title: "Realistic IT tickets",
    text: "Each module has a project written like an IT ticket. You do the work in the simulator and the ticket panel checks it, where a simulation exists.",
  },
];

const available = [
  "Five learning paths (Windows Administration, Linux Administration, Network Engineering, Cybersecurity and Cloud Administration), with lessons organized into phases and modules. Modules are being published week by week, so some are still planned.",
  "A browser-based Windows Server 2025 desktop for hands-on projects. Working simulations exist for some Windows Administration projects; the others are still being built.",
  "An Interview Academy with stages, modules and lessons for interview preparation.",
];

const planned = [
  "Simulations for the remaining projects, and for the other paths, are still being built.",
  "A shareable project summary for your resume is planned, not available yet.",
];

export default function AboutPage() {
  return (
    <div className="space-y-12">
      <PageHeader
        title="About CyberDrill"
        description="CyberDrill teaches IT and cybersecurity through lessons, a simulated Windows Server, and realistic IT tickets."
      />

      <section aria-labelledby="how-heading" className="space-y-5">
        <h2 id="how-heading" className="text-xl font-semibold tracking-tight">
          How it works: Learn, Practice, Projects
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.label} className="rounded-lg border border-line bg-surface p-5">
              <p className="font-mono text-[11px] tracking-[0.16em] text-cyan-text uppercase">{step.label}</p>
              <h3 className="mt-2 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="status-heading" className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 id="status-heading" className="text-xl font-semibold tracking-tight">
            What you can use today
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            {available.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Still being built</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            {planned.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="expect-heading" className="max-w-2xl space-y-3">
        <h2 id="expect-heading" className="text-xl font-semibold tracking-tight">
          What CyberDrill is not
        </h2>
        <p className="text-sm leading-6 text-muted">
          CyberDrill is not a certification program and does not replace accredited degrees or industry
          certifications. It focuses on practical job skills, and it does not guarantee interviews, employment or
          specific outcomes.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-5">
        <Link
          href="/path"
          className={`inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm hover:bg-primary-hover motion-safe:transition-colors ${focusRing}`}
        >
          Explore learning paths
        </Link>
        <Link href="/path#projects" className={`text-sm font-medium text-accent hover:text-accent-hover ${focusRing}`}>
          View projects
        </Link>
      </div>
    </div>
  );
}

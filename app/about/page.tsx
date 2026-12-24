import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/journey/page-header";
import { Enter } from "@/components/layout/enter";

export const metadata: Metadata = {
  title: "About",
  description:
    "HackLynx teaches IT and cybersecurity through lessons, a simulated Windows Server, and realistic IT tickets.",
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
  "Five learning paths (Windows Administration, Linux Administration, Network Engineering, Cybersecurity and Cloud Administration), with lessons organized into phases and modules. Any module not yet published is marked Coming Soon.",
  "A browser-based Windows Server 2025 desktop, plus simulators and scenario labs for the other paths. Each module has a hands-on project that the ticket panel checks automatically.",
  "An Interview Academy with stages, modules and lessons for interview preparation.",
];

const planned = [
  "A shareable project summary for your resume is planned, not available yet.",
];

export default function AboutPage() {
  return (
    <div className="space-y-12">
      <Enter>
        <PageHeader
          title="About HackLynx"
          description="HackLynx teaches IT and cybersecurity through lessons, a simulated Windows Server, and realistic IT tickets."
        />
      </Enter>

      <section aria-labelledby="how-heading" className="space-y-5">
        <Enter as="h2" order={1} id="how-heading" className="text-xl font-semibold tracking-tight">
          How it works: Learn, Practice, Projects
        </Enter>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <Enter as="li" key={step.label} order={index + 1} className="rounded-lg border border-line bg-surface p-5">
              <p className="font-mono text-[11px] tracking-[0.16em] text-cyan-text uppercase">{step.label}</p>
              <h3 className="mt-2 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
            </Enter>
          ))}
        </ol>
      </section>

      <section aria-labelledby="status-heading" className="grid gap-8 md:grid-cols-2">
        <Enter order={4}>
          <h2 id="status-heading" className="text-xl font-semibold tracking-tight">
            What you can use today
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            {available.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Enter>
        <Enter order={5}>
          <h2 className="text-xl font-semibold tracking-tight">Still being built</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            {planned.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Enter>
      </section>

      <Enter as="section" aria-labelledby="expect-heading" className="max-w-2xl space-y-3">
        <h2 id="expect-heading" className="text-xl font-semibold tracking-tight">
          What HackLynx is not
        </h2>
        <p className="text-sm leading-6 text-muted">
          HackLynx is not a certification program and does not replace accredited degrees or industry
          certifications. It focuses on practical job skills, and it does not guarantee interviews, employment or
          specific outcomes.
        </p>
      </Enter>

      <Enter className="flex flex-wrap items-center gap-5">
        <Link
          href="/path"
          className={`inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm hover:bg-primary-hover motion-safe:transition-colors ${focusRing}`}
        >
          Explore learning paths
        </Link>
        <Link href="/projects" className={`text-sm font-medium text-accent hover:text-accent-hover ${focusRing}`}>
          View projects
        </Link>
      </Enter>
    </div>
  );
}

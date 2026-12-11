import Link from "next/link";
import { ArrowRight, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { InterviewRoom } from "@/components/academy/interview-room";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageContainer } from "@/components/layout/page-container";
import { SectionBand, SectionHeader } from "@/components/home/section";
import type { AcademyInterview } from "@/lib/academy/data";

const returnTo = "/interview-academy";
const signupHref = `/signup?next=${encodeURIComponent(returnTo)}`;
const loginHref = `/login?next=${encodeURIComponent(returnTo)}`;

const primaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const ghostButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-foreground/30 bg-transparent px-6 text-base font-semibold text-foreground outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const steps = [
  {
    title: "Learn",
    text: "Short lessons on what interviewers look for at each stage.",
    icon: GraduationCap,
  },
  {
    title: "Practise",
    text: "A simulated interview with a realistic interviewer for each stage.",
    icon: Users,
    soon: true,
  },
  {
    title: "Advance",
    text: "Pass a stage's interview to unlock the next.",
    icon: ShieldCheck,
  },
] as const;

const roles = [
  {
    title: "Windows Administrator",
    text: "Master Windows systems and enterprise infrastructure.",
    href: "/path/windows-administration",
  },
  {
    title: "Network Engineer",
    text: "Build, manage and troubleshoot enterprise networks.",
    href: "/path/network-engineering",
  },
] as const;

export function AcademyLanding({
  stages,
  preview,
}: {
  stages: { number: number; title: string; summary: string }[];
  preview: { stageTitle: string; interview: AcademyInterview; roleLabel: string };
}) {
  return (
    <div>
      <section aria-labelledby="academy-hero-title" className="relative overflow-x-clip bg-background">
        <PageContainer className="relative pt-16 pb-12">
          <div className="grid items-center gap-12 min-[1024px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[1024px]:gap-14">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Interview Academy</p>
              <h1 id="academy-hero-title" className="mt-3 font-display text-5xl leading-none tracking-wide text-foreground sm:text-6xl lg:text-7xl">
                Walk into your interview already prepared.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
                Learn what each stage of an IT interview is really testing, then practise it in a realistic simulated interview — from the first recruiter call to negotiating your offer.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={signupHref} className={primaryButton}>
                  Get Started
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link href={loginHref} className={ghostButton}>
                  Sign In
                </Link>
              </div>
            </div>
            <div className="relative min-w-0">
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 h-[calc(100%-4rem)] w-[calc(100%-4rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative">
                <InterviewRoom
                  stageTitle={preview.stageTitle}
                  interview={preview.interview}
                  roleLabel={preview.roleLabel}
                  heading="h2"
                  mode="demo"
                />
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      <SectionBand id="academy-stages" tone="white" labelledBy="academy-stages-title">
        <SectionHeader id="academy-stages-title" title="Six stages, one interview at a time" />
        <ol className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stages.map((stage) => (
            <li key={stage.number}>
              <article className="h-full rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary text-sm font-semibold text-on-accent">{stage.number}</span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{stage.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{stage.summary}</p>
              </article>
            </li>
          ))}
        </ol>
      </SectionBand>

      <SectionBand id="academy-how" tone="gray" labelledBy="academy-how-title">
        <SectionHeader id="academy-how-title" title="How it works" />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.title}>
                <article className="h-full rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                  <Icon className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
                  {"soon" in step ? (
                    <p className="mt-4">
                      <ComingSoonBadge />
                    </p>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      </SectionBand>

      <SectionBand id="academy-roles" tone="white" labelledBy="academy-roles-title">
        <SectionHeader id="academy-roles-title" title="Built for the roles we train" />
        <ul className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
          {roles.map((role) => (
            <li key={role.href}>
              <Link
                href={role.href}
                className="block h-full rounded-xl border border-line bg-surface p-6 shadow-sm outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
              >
                <h3 className="text-lg font-semibold text-foreground">{role.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{role.text}</p>
                <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent">
                  View the learning path
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </SectionBand>

      <SectionBand id="academy-cta" tone="gray" glow labelledBy="academy-cta-title">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="academy-cta-title" className="font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
            Start preparing for your next interview.
          </h2>
          <Link href={signupHref} className={`${primaryButton} mt-8`}>
            Get Started
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>
    </div>
  );
}

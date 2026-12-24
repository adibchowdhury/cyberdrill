import Link from "next/link";
import { ArrowRight, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { InterviewRoom } from "@/components/academy/interview-room";
import { Enter } from "@/components/layout/enter";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { SectionBand } from "@/components/home/section";
import { MarketingHero, marketingPrimaryButton } from "@/components/marketing/marketing-hero";
import { SectionHeading } from "@/components/marketing/section-heading";
import type { AcademyInterview } from "@/lib/academy/data";

const returnTo = "/interview-academy";
const signupHref = `/signup?next=${encodeURIComponent(returnTo)}`;
const loginHref = `/login?next=${encodeURIComponent(returnTo)}`;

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
      <MarketingHero
        titleId="academy-hero-title"
        eyebrow="Interview Academy"
        title="Walk into your interview already prepared."
        subheading="Learn what each stage of an IT interview is really testing, then practise it in a realistic simulated interview — from the first recruiter call to negotiating your offer."
        primary={{ href: signupHref, label: "Get Started" }}
        secondary={{ href: loginHref, label: "Sign In" }}
        visual={
          <InterviewRoom
            stageTitle={preview.stageTitle}
            interview={preview.interview}
            roleLabel={preview.roleLabel}
            heading="h2"
            mode="demo"
          />
        }
      />

      <SectionBand id="academy-stages" tone="white" labelledBy="academy-stages-title">
        <SectionHeading id="academy-stages-title" title="Six stages, one interview at a time" />
        <ol className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stages.map((stage, index) => (
            <Enter as="li" key={stage.number} order={index % 3}>
              <article className="h-full rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary text-sm font-semibold text-on-accent">{stage.number}</span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{stage.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{stage.summary}</p>
              </article>
            </Enter>
          ))}
        </ol>
      </SectionBand>

      <SectionBand id="academy-how" tone="gray" labelledBy="academy-how-title">
        <SectionHeading id="academy-how-title" title="How it works" />
        <ol className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Enter as="li" key={step.title} order={index}>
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
              </Enter>
            );
          })}
        </ol>
      </SectionBand>

      <SectionBand id="academy-roles" tone="white" labelledBy="academy-roles-title">
        <SectionHeading id="academy-roles-title" title="Built for the roles we train" />
        <ul className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
          {roles.map((role, index) => (
            <Enter as="li" key={role.href} order={index}>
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
            </Enter>
          ))}
        </ul>
      </SectionBand>

      <SectionBand id="academy-cta" tone="gray" labelledBy="academy-cta-title">
        <Enter className="mx-auto max-w-2xl text-center">
          <h2 id="academy-cta-title" className="font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
            Start preparing for your next interview.
          </h2>
          <Link href={signupHref} className={`${marketingPrimaryButton} mt-8`}>
            Get Started
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </Enter>
      </SectionBand>
    </div>
  );
}

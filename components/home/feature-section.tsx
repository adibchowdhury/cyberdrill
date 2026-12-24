import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { LinuxTerminal } from "@/components/home/linux-terminal";
import { NetworkTraffic } from "@/components/home/network-traffic";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageContainer } from "@/components/layout/page-container";
import { features } from "@/lib/home-content";
import { Enter } from "@/components/layout/enter";

const featureButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const practiceOptions = ["Automatic", "Automatic (Delayed Start)", "Manual", "Disabled"] as const;

function FeatureVisual({ id }: { id: (typeof features)[number]["id"] }) {
  if (id === "learn") return <LessonPreview />;
  if (id === "practice") return <PracticePreview />;
  return <ProjectPreview />;
}

function LessonPreview() {
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_60px_rgb(0_0_0/0.35)]">
      <div className="border-b border-line px-5 py-3">
        <p className="text-xs font-medium text-muted">Network Engineering · How Networks Work</p>
      </div>
      <div className="px-3 pt-3 pb-4">
        <NetworkTraffic />
      </div>
    </article>
  );
}

function PracticePreview() {
  return (
    <article className="relative rounded-xl border border-line bg-surface p-5 shadow-[0_24px_60px_rgb(0_0_0/0.35)] md:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Question 4 of 20</p>
        <span className="rounded-md bg-raised px-2 py-1 text-xs font-medium text-foreground tabular-nums">12:41</span>
      </div>
      <h3 className="mt-4 text-base font-semibold leading-6 text-foreground">
        A service should start only when another program requests it. Which startup type should you choose?
      </h3>
      <ul className="mt-4 space-y-2">
        {practiceOptions.map((option) => {
          const correct = option === "Manual";
          return (
            <li
              key={option}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                correct ? "border-success/60 bg-complete text-foreground" : "border-line bg-background text-muted"
              }`}
            >
              <span>{option}</span>
              {correct ? <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={2} /> : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm leading-6 text-success-text">Manual services start on demand or by a trigger.</p>
    </article>
  );
}

function ProjectPreview() {
  return (
    <article className="rounded-xl border border-line bg-surface p-4 shadow-[0_24px_60px_rgb(0_0_0/0.35)] md:p-5">
      <LinuxTerminal />
    </article>
  );
}

export function HomeFeatures() {
  return (
    <>
      {features.map((feature, index) => {
        const reverse = index === 1;
        return (
          <section
            key={feature.id}
            id={feature.id}
            aria-labelledby={`${feature.id}-title`}
            className={`overflow-x-clip ${index === 1 ? "bg-background" : "bg-band"}`}
          >
            <PageContainer className="py-24 md:py-32">
              <div
                className={`grid items-center gap-12 min-[1024px]:gap-16 ${
                  reverse
                    ? "min-[1024px]:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]"
                    : "min-[1024px]:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]"
                }`}
              >
                <Enter from={reverse ? "right" : "left"} className={`min-w-0 ${reverse ? "min-[1024px]:order-2" : ""}`}>
                  <p className="text-sm font-semibold tracking-wide text-accent">{feature.label}</p>
                  <h2
                    id={`${feature.id}-title`}
                    className="mt-3 font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl"
                  >
                    {feature.title}
                  </h2>
                  <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{feature.description}</p>
                  <ul className="mt-6 space-y-3">
                    {feature.points.map((point) => (
                      <li key={point} className="flex items-start gap-3 text-sm leading-6 text-foreground">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  {feature.action ? (
                    <Link href={feature.action.href} className={`${featureButton} mt-8`}>
                      {feature.action.label}
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="mt-8">
                      <ComingSoonBadge />
                    </div>
                  )}
                </Enter>
                <Enter from={reverse ? "left" : "right"} order={1} className={`relative min-w-0 ${reverse ? "order-2 min-[1024px]:order-1" : ""}`}>
                  <div className="relative" aria-hidden={feature.id === "learn" ? undefined : true}>
                    <div className="relative">
                      <FeatureVisual id={feature.id} />
                    </div>
                  </div>
                </Enter>
              </div>
            </PageContainer>
          </section>
        );
      })}
    </>
  );
}

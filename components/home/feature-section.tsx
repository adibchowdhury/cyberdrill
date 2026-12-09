import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { PageContainer } from "@/components/layout/page-container";
import { features } from "@/lib/home-content";

const featureButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const practiceOptions = ["Automatic", "Automatic (Delayed Start)", "Manual", "Disabled"] as const;
const projectTasks = [
  { title: "Rename the server", done: true },
  { title: "Configure a static IPv4 address", done: true },
  { title: "Configure DNS servers", done: true },
  { title: "Install the File Server role", done: false },
  { title: "Enable Remote Desktop", done: false },
] as const;

function FeatureVisual({ id }: { id: (typeof features)[number]["id"] }) {
  if (id === "learn") return <LessonPreview />;
  if (id === "practice") return <PracticePreview />;
  return <ProjectPreview />;
}

function LessonPreview() {
  return (
    <article className="rounded-xl border border-line bg-surface p-5 shadow-[0_24px_60px_rgb(0_0_0/0.35)] md:p-6">
      <p className="text-xs font-medium text-muted">Phase 1 · PowerShell Fundamentals</p>
      <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">Lesson 3: Filter, sort and select</h3>
      <p className="mt-3 text-sm leading-6 text-muted">Where-Object keeps the services that match a condition.</p>
      <p className="text-sm leading-6 text-muted">Sort-Object then orders the names that remain.</p>
      <pre className="mt-4 overflow-x-auto rounded-lg bg-terminal px-4 py-3 font-mono text-[13px] leading-6 text-terminal-foreground">
        <code>Get-Service | Where-Object Status -eq &apos;Running&apos; | Sort-Object Name</code>
      </pre>
      <div className="mt-4 rounded-lg border border-warning/40 border-l-4 border-l-warning bg-warning/10 px-4 py-3">
        <p className="text-xs font-semibold text-warning-text">Common mistakes</p>
        <p className="mt-1 text-sm leading-6 text-foreground">
          Using = or &gt; for comparisons. In PowerShell, &gt; redirects output to a file.
        </p>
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
    <article className="rounded-xl border border-line bg-surface p-5 text-foreground shadow-[0_24px_60px_rgb(0_0_0/0.35)] md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-muted">TICKET</p>
          <p className="text-sm font-semibold">REQ-2041</p>
        </div>
        <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-foreground">Normal</span>
      </div>
      <h3 className="mt-4 text-base font-semibold">Set up our first server</h3>
      <p className="mt-2 text-sm leading-6 text-muted">
        Finish setting up the new server so we can use it as a file server and manage it remotely.
      </p>
      <ul className="mt-4 space-y-2">
        {projectTasks.map((task) => (
          <li key={task.title} className="flex items-start gap-2 text-sm">
            <span
              className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${
                task.done ? "bg-success text-on-accent" : "border border-muted"
              }`}
            >
              {task.done ? <Check className="h-3 w-3" strokeWidth={2.5} /> : null}
            </span>
            <span>{task.title}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full w-3/5 bg-success" />
        </div>
        <p className="mt-1 text-xs text-muted">3 of 5 tasks</p>
      </div>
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
            className={`section-reveal ${index === 1 ? "bg-background" : "bg-band"}`}
          >
            <PageContainer className="py-24 md:py-32">
              <div
                className={`grid items-center gap-12 min-[1024px]:gap-16 ${
                  reverse
                    ? "min-[1024px]:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]"
                    : "min-[1024px]:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]"
                }`}
              >
                <div className={`min-w-0 ${reverse ? "min-[1024px]:order-2" : ""}`}>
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
                </div>
                <div className={`relative min-w-0 ${reverse ? "order-2 min-[1024px]:order-1" : ""}`} aria-hidden="true">
                  <div className="pointer-events-none absolute inset-8 rounded-full bg-accent/25 blur-3xl" />
                  <div className="relative">
                    <FeatureVisual id={feature.id} />
                  </div>
                </div>
              </div>
            </PageContainer>
          </section>
        );
      })}
    </>
  );
}

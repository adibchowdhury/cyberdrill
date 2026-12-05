import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Briefcase,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Check,
  ClipboardCheck,
  Cloud,
  Fingerprint,
  FolderGit2,
  GraduationCap,
  Monitor,
  MonitorCog,
  Network,
  RefreshCw,
  ScanSearch,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { FaqAccordion } from "@/components/home/faq-accordion";
import { HeroVideo } from "@/components/home/hero-video";
import { SectionBand, SectionHeader } from "@/components/home/section";
import { challenge, explore, finalCta, hero, howItWorks, journey, learning, pathways, pricing } from "@/lib/home-content";

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const outlineButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const heroPrimary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const heroGhost =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-foreground/30 bg-transparent px-6 text-base font-semibold text-foreground outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const domainIcons = [
  ["it-fundamentals", Monitor],
  ["linux", Terminal],
  ["networking", Network],
  ["identity", Users],
  ["security-operations", Shield],
] as const;

const challengeIcons = [BookOpen, Terminal, Briefcase] as const;
const learningIcons = [MonitorCog, Server, ClipboardCheck, FolderGit2] as const;
const journeyIcons = [GraduationCap, RefreshCw, BriefcaseBusiness] as const;
const upcomingIcons = [ShieldAlert, Cloud, Fingerprint] as const;
const exploreIcons = [BrainCircuit, ChartNoAxesCombined] as const;

function IconBadge({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid h-11 w-11 place-items-center rounded-lg bg-accent/10 text-accent">
      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

export function PublicHome() {
  return (
    <div>
      <section id="hero" aria-labelledby="hero-title" className="relative flex min-h-screen items-center overflow-hidden bg-background">
        <HeroVideo />
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-glow-layer" aria-hidden="true">
          <div className="hero-glow-primary" />
          <div className="hero-glow-secondary" />
        </div>
        <div className="hero-vignette" aria-hidden="true" />
        <div className="hero-noise" aria-hidden="true" />
        <div className="hero-fade" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-28 text-center sm:px-6">
          <h1 id="hero-title" className="font-display text-5xl leading-[0.95] tracking-wide uppercase md:text-7xl lg:text-8xl">
            <span className="hero-enter hero-d0 block text-[#F4F4F5]">Real problems.</span>
            <span className="hero-enter hero-d1 block text-[#F4F4F5]">Real skills.</span>
            <span className="hero-enter hero-d2 hero-headline-accent block">Real proof.</span>
          </h1>
          <div className="hero-enter hero-d3 mt-8 flex justify-center px-6" aria-hidden="true">
            {domainIcons.map(([name, Icon], index) => (
              <span
                key={name}
                className="relative grid size-20 place-items-center rounded-2xl border border-line bg-surface -ml-8 first:ml-0 md:size-28 md:-ml-[45px] lg:size-32 lg:-ml-[51px]"
                style={{ zIndex: index + 1 }}
              >
                <Icon className="h-8 w-8 text-[#F4F4F5] md:h-10 md:w-10" strokeWidth={1.5} />
              </span>
            ))}
          </div>
          <p className="hero-enter hero-d4 hero-subhead mx-auto mt-8 max-w-xl text-lg leading-8 text-[#F4F4F5] md:text-xl">
            Hands-on IT and cybersecurity projects in a simulated environment. Build real skills, then prove them with work you can show employers.
          </p>
          <div className="hero-enter hero-d5 mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/careers" className={heroPrimary}>
              {hero.primary}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link href="/how-it-works" className={heroGhost}>
              {hero.secondary}
            </Link>
          </div>
        </div>
      </section>

      <SectionBand id="challenge" tone="white" labelledBy="challenge-title">
        <SectionHeader id="challenge-title" eyebrow={challenge.eyebrow} title={challenge.title} description={challenge.description} />
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {challenge.cards.map((card, index) => {
            const Icon = challengeIcons[index];
            return (
              <li key={card.title}>
                <article className="h-full rounded-xl bg-background px-6 py-8 text-center">
                  <Icon className="mx-auto h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-semibold">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{card.text}</p>
                </article>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-center text-lg font-semibold text-foreground">{challenge.statement}</p>
      </SectionBand>

      <SectionBand id="explore" tone="white" border labelledBy="explore-title">
        <SectionHeader id="explore-title" eyebrow={explore.eyebrow} title={explore.title} description={explore.description} />
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {explore.tools.map((tool, index) => {
            const Icon = exploreIcons[index];
            return (
              <li key={tool.title}>
                <article className="flex h-full flex-col rounded-xl border border-line bg-surface p-6 shadow-sm md:p-8">
                  <IconBadge icon={Icon} />
                  <h3 className="mt-5 text-xl font-semibold tracking-tight">{tool.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{tool.description}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-foreground">{tool.badge}</span>
                    <ComingSoonBadge />
                  </div>
                  <div className="mt-auto pt-6">
                    <Link href={tool.href} className={outlineButton}>
                      {tool.action}
                    </Link>
                    <p className="mt-2 text-xs text-muted">{explore.preview}</p>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </SectionBand>

      <SectionBand id="how" tone="gray" labelledBy="how-title">
        <SectionHeader id="how-title" eyebrow={howItWorks.eyebrow} title={howItWorks.title} description={howItWorks.description} />
        <ol className="mx-auto mt-10 max-w-2xl">
          {howItWorks.steps.map((step, index) => (
            <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0">
              {index < howItWorks.steps.length - 1 ? (
                <span className="absolute top-5 left-5 h-full w-px bg-line" aria-hidden="true" />
              ) : null}
              <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-on-accent">
                {index + 1}
              </span>
              <div>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-center text-sm text-muted">{howItWorks.note}</p>
        <div className="mt-8 text-center">
          <Link href="/how-it-works" className={outlineButton}>
            {howItWorks.action}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>

      <SectionBand id="pathways" tone="white" labelledBy="pathways-title">
        <SectionHeader id="pathways-title" eyebrow={pathways.eyebrow} title={pathways.title} description={pathways.description} />
        <article className="mt-10 rounded-xl border border-line bg-surface p-6 shadow-sm md:p-8">
          <ScanSearch className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <h3 className="text-2xl font-semibold tracking-tight">{pathways.featured.title}</h3>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">{pathways.featured.badge}</span>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{pathways.featured.description}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {pathways.featured.skills.map((skill) => (
              <li key={skill} className="rounded-md bg-raised px-2 py-1 text-xs font-medium text-foreground">
                {skill}
              </li>
            ))}
          </ul>
          <Link href={pathways.featured.href} className={`${primaryButton} mt-6`}>
            {pathways.featured.action}
          </Link>
        </article>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {pathways.upcoming.map((title, index) => {
            const Icon = upcomingIcons[index];
            return (
              <li key={title}>
                <article className="rounded-xl border border-line bg-surface p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <Icon className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <ComingSoonBadge />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{title}</h3>
                </article>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 text-center">
          <Link href="/careers" className={outlineButton}>
            {pathways.action}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>

      <SectionBand id="learning" tone="white" border labelledBy="learning-title">
        <SectionHeader id="learning-title" eyebrow={learning.eyebrow} title={learning.title} description={learning.description} />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {learning.cards.map((card, index) => {
            const Icon = learningIcons[index];
            return (
              <li key={card.title}>
                <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <Icon className="h-6 w-6 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span className="rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-text">Planned</span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{card.text}</p>
                </article>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-center text-sm text-muted">{learning.note}</p>
      </SectionBand>

      <SectionBand id="journey" tone="gray" labelledBy="journey-title">
        <SectionHeader id="journey-title" eyebrow={journey.eyebrow} title={journey.title} />
        <ul className="mx-auto mt-10 max-w-3xl space-y-4">
          {journey.cards.map((card, index) => {
            const Icon = journeyIcons[index];
            return (
              <li key={card.title}>
                <article className="flex items-start gap-4 rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                  <Icon className="mt-0.5 h-6 w-6 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <h3 className="text-lg font-semibold">{card.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{card.text}</p>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </SectionBand>

      <SectionBand id="pricing" tone="white" labelledBy="pricing-title">
        <SectionHeader id="pricing-title" eyebrow={pricing.eyebrow} title={pricing.title} description={pricing.description} />
        <ul className="mx-auto mt-10 grid max-w-3xl gap-4 md:grid-cols-2">
          <li>
            <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
              <h3 className="text-lg font-semibold">{pricing.free.plan}</h3>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{pricing.free.price}</p>
              <p className="mt-1 text-sm text-muted">{pricing.free.description}</p>
              <ul className="mt-5 space-y-2">
                {pricing.free.items.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-foreground">
                    <Check className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item}</span>
                    {item === "Career catalog" ? null : <ComingSoonBadge />}
                  </li>
                ))}
              </ul>
            </article>
          </li>
          <li>
            <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
              <h3 className="text-lg font-semibold">{pricing.pro.plan}</h3>
              <p className="mt-2 text-xs font-medium tracking-wide text-muted uppercase">{pricing.pro.priceLabel}</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight">{pricing.pro.price}</p>
              <p className="mt-1 text-sm text-muted">{pricing.pro.description}</p>
              <ul className="mt-5 space-y-2">
                {pricing.pro.items.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-foreground">
                    <Check className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm leading-6 text-muted">{pricing.pro.disclaimer}</p>
            </article>
          </li>
        </ul>
        <div className="mt-8 text-center">
          <Link href="/pricing" className={outlineButton}>
            {pricing.action}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </SectionBand>

      <SectionBand id="faq" tone="white" border labelledBy="faq-title">
        <h2 id="faq-title" className="text-center font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
          Frequently asked questions
        </h2>
        <FaqAccordion />
      </SectionBand>

      <SectionBand id="final-cta" tone="gray" glow labelledBy="cta-title">
        <div className="mx-auto max-w-2xl text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <h2 id="cta-title" className="mt-4 font-display text-4xl leading-none tracking-wide sm:text-5xl lg:text-6xl">
            {finalCta.title}
          </h2>
          <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{finalCta.description}</p>
          <Link href="/signup" className={`${primaryButton} mt-8`}>
            {finalCta.action}
          </Link>
        </div>
      </SectionBand>
    </div>
  );
}

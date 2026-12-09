import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Check, GraduationCap, RefreshCw, ShieldCheck } from "lucide-react";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { FaqAccordion } from "@/components/home/faq-accordion";
import { HomeFeatures } from "@/components/home/feature-section";
import { HeroDemo } from "@/components/home/hero-demo";
import { PageContainer } from "@/components/layout/page-container";
import { SectionBand, SectionHeader } from "@/components/home/section";
import { finalCta, hero, journey, pricing } from "@/lib/home-content";

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const outlineButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const heroPrimary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const heroGhost =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-foreground/30 bg-transparent px-6 text-base font-semibold text-foreground outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const journeyIcons = [GraduationCap, RefreshCw, BriefcaseBusiness] as const;

export function PublicHome() {
  return (
    <div>
      <section id="hero" aria-labelledby="hero-title" className="relative flex min-h-screen flex-col overflow-hidden bg-background">
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-glow-layer" aria-hidden="true">
          <div className="hero-glow-primary" />
          <div className="hero-glow-secondary" />
        </div>
        <div className="hero-vignette" aria-hidden="true" />
        <div className="hero-noise" aria-hidden="true" />
        <div className="hero-fade" aria-hidden="true" />
        <PageContainer className="relative z-10 flex flex-1 items-center pt-16 pb-12">
          <div className="grid w-full items-center gap-12 min-[1024px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[1024px]:gap-14">
            <div className="min-w-0 text-center min-[1024px]:text-left">
              <h1 id="hero-title" className="hero-headline font-display leading-[0.95] tracking-wide uppercase">
                <span className="hero-enter hero-d0 block text-[#F4F4F5] min-[1024px]:whitespace-nowrap">Build real skills</span>
                <span className="hero-enter hero-d1 hero-headline-accent block min-[1024px]:whitespace-nowrap">for real jobs.</span>
              </h1>
              <p className="hero-enter hero-d2 hero-subhead mx-auto mt-8 max-w-[34rem] text-lg leading-8 text-[#F4F4F5] md:text-xl min-[1024px]:mx-0">
                {hero.subheading}
              </p>
              <div className="hero-enter hero-d4 mt-8 flex flex-wrap items-center justify-center gap-3 min-[1024px]:justify-start">
                <Link href="/path/windows-administration" className={heroPrimary}>
                  {hero.primary}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link href="/path" className={heroGhost}>
                  {hero.secondary}
                </Link>
              </div>
            </div>
            <HeroDemo />
          </div>
        </PageContainer>
      </section>

      <HomeFeatures />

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
          <Link href="/path" className={outlineButton}>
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

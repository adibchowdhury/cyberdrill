import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Check, GraduationCap, RefreshCw } from "lucide-react";
import { FaqAccordion } from "@/components/home/faq-accordion";
import { HomeFeatures } from "@/components/home/feature-section";
import { HeroDemo } from "@/components/home/hero-demo";
import { Enter } from "@/components/layout/enter";
import { MarketingHero } from "@/components/marketing/marketing-hero";
import { SectionHeading } from "@/components/marketing/section-heading";
import { SectionBand } from "@/components/home/section";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { finalCta, freeForNow, hero, journey, pricing } from "@/lib/home-content";
import { Mascot } from "@/components/brand/mascot";

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const outlineButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors";

const journeyIcons = [GraduationCap, RefreshCw, BriefcaseBusiness] as const;

export function PublicHome() {
  return (
    <div>
      <MarketingHero
        variant="home"
        sectionId="hero"
        titleId="hero-title"
        title={
          <>
            <Mascot mood="wave" size={72} className="hero-enter hero-d0 mb-4" />
            <span className="hero-enter hero-d0 block text-[#F4F4F5] min-[1024px]:whitespace-nowrap">Build real skills</span>
            <span className="hero-enter hero-d1 hero-headline-accent block min-[1024px]:whitespace-nowrap">for real jobs.</span>
          </>
        }
        titleClassName="hero-headline font-display leading-[0.95] tracking-wide uppercase"
        subheading={hero.subheading}
        subheadingClassName="hero-enter hero-d2 hero-subhead mx-auto mt-8 max-w-[34rem] text-lg leading-8 text-[#F4F4F5] md:text-xl min-[1024px]:mx-0"
        actionsClassName="hero-enter hero-d4 mt-8 flex flex-wrap items-center justify-center gap-3 min-[1024px]:justify-start"
        primary={{ href: "/path/windows-administration", label: hero.primary }}
        secondary={{ href: "/path", label: hero.secondary }}
        visual={<HeroDemo />}
      />

      <HomeFeatures />

      <SectionBand id="journey" tone="gray" labelledBy="journey-title">
        <SectionHeading id="journey-title" eyebrow={journey.eyebrow} title={journey.title} />
        <ul className="mx-auto mt-10 max-w-3xl space-y-4">
          {journey.cards.map((card, index) => {
            const Icon = journeyIcons[index];
            return (
              <Enter as="li" key={card.title} order={index}>
                <article className="flex items-start gap-4 rounded-xl border border-line bg-surface p-5 shadow-sm md:p-6">
                  <Icon className="mt-0.5 h-6 w-6 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <h3 className="text-lg font-semibold">{card.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{card.text}</p>
                  </div>
                </article>
              </Enter>
            );
          })}
        </ul>
      </SectionBand>

      {EVERYTHING_FREE ? (
        <SectionBand id="pricing" tone="white" labelledBy="pricing-title">
          <SectionHeading id="pricing-title" eyebrow={freeForNow.eyebrow} title={freeForNow.title} description={freeForNow.description} />
          <Enter order={1} className="mt-8 text-center">
            <Link href="/signup" className={outlineButton}>
              {freeForNow.action}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Enter>
        </SectionBand>
      ) : (
        <SectionBand id="pricing" tone="white" labelledBy="pricing-title">
          <SectionHeading id="pricing-title" eyebrow={pricing.eyebrow} title={pricing.title} description={pricing.description} />
          <ul className="mx-auto mt-10 grid max-w-3xl gap-4 md:grid-cols-2">
            <Enter as="li" order={0}>
              <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
                <h3 className="text-lg font-semibold">{pricing.free.plan}</h3>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{pricing.free.price}</p>
                <p className="mt-1 text-sm text-muted">{pricing.free.description}</p>
                <ul className="mt-5 space-y-2">
                  {pricing.free.items.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-foreground">
                      <Check className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </Enter>
            <Enter as="li" order={1}>
              <article className="h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
                <h3 className="text-lg font-semibold">{pricing.pro.plan}</h3>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{pricing.pro.price}</p>
                <p className="mt-1 text-sm text-muted">{pricing.pro.yearly}</p>
                <p className="mt-1 text-sm text-muted">{pricing.pro.description}</p>
                <ul className="mt-5 space-y-2">
                  {pricing.pro.items.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-sm text-foreground">
                      <Check className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-sm leading-6 text-muted">{pricing.pro.note}</p>
              </article>
            </Enter>
          </ul>
          <Enter order={1} className="mt-8 text-center">
            <Link href="/pricing" className={outlineButton}>
              {pricing.action}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Enter>
        </SectionBand>
      )}

      <SectionBand id="faq" tone="white" border labelledBy="faq-title">
        <Enter as="h2" id="faq-title" className="text-center font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl">
          Frequently asked questions
        </Enter>
        <Enter order={1}>
          <FaqAccordion />
        </Enter>
      </SectionBand>

      <SectionBand id="final-cta" tone="gray" labelledBy="cta-title">
        <Enter className="mx-auto max-w-2xl text-center">
          <Mascot size={64} className="mx-auto" />
          <h2 id="cta-title" className="mt-4 font-display text-4xl leading-none tracking-wide sm:text-5xl lg:text-6xl">
            {finalCta.title}
          </h2>
          <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{finalCta.description}</p>
          <Link href="/signup" className={`${primaryButton} mt-8`}>
            {finalCta.action}
          </Link>
        </Enter>
      </SectionBand>
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { SmoothLink } from "@/components/marketing/smooth-link";
import { PageContainer } from "@/components/layout/page-container";
import { Enter } from "@/components/layout/enter";

export const marketingPrimaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const marketingSecondaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-foreground/30 bg-transparent px-6 text-base font-semibold text-foreground outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function ActionLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  if (href.startsWith("#")) {
    return (
      <SmoothLink href={href} className={className}>
        {children}
      </SmoothLink>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function MarketingHero({
  variant = "page",
  sectionId,
  titleId,
  eyebrow,
  title,
  titleClassName,
  subheading,
  subheadingClassName,
  actionsClassName,
  primary,
  secondary,
  visual,
}: {
  variant?: "home" | "page";
  sectionId?: string;
  titleId: string;
  eyebrow?: string;
  title: ReactNode;
  titleClassName?: string;
  subheading: string;
  subheadingClassName?: string;
  actionsClassName?: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
  visual?: ReactNode;
}) {
  const home = variant === "home";

  return (
    <section
      id={sectionId}
      aria-labelledby={titleId}
      className={home ? "relative flex min-h-screen flex-col overflow-hidden bg-background" : "relative overflow-x-clip bg-background"}
    >
      {home ? (
        <>
          <div className="hero-overlay" aria-hidden="true" />
          <div className="hero-noise" aria-hidden="true" />
          <div className="hero-fade" aria-hidden="true" />
        </>
      ) : null}
      <PageContainer className={home ? "relative z-10 flex flex-1 items-center pt-16 pb-12" : "relative pt-16 pb-12"}>
        <div
          className={
            home
              ? "grid w-full items-center gap-12 min-[1024px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[1024px]:gap-14"
              : "grid items-center gap-12 min-[1024px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[1024px]:gap-14"
          }
        >
          <div className={home ? "min-w-0 text-center min-[1024px]:text-left" : "min-w-0"}>
            {eyebrow ? <p className="enter text-xs font-semibold tracking-[0.16em] text-accent uppercase">{eyebrow}</p> : null}
            <h1
              id={titleId}
              className={
                titleClassName ?? "enter mt-3 font-display text-5xl leading-none tracking-wide text-foreground sm:text-6xl lg:text-7xl"
              }
            >
              {title}
            </h1>
            <p className={subheadingClassName ?? "enter [--order:1] mt-6 max-w-xl text-lg leading-8 text-muted"}>{subheading}</p>
            <div className={actionsClassName ?? "enter [--order:2] mt-8 flex flex-wrap gap-3"}>
              <ActionLink href={primary.href} className={marketingPrimaryButton}>
                {primary.label}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </ActionLink>
              <ActionLink href={secondary.href} className={marketingSecondaryButton}>
                {secondary.label}
              </ActionLink>
            </div>
          </div>
          {home ? visual : <Enter from="right" order={3} className="min-w-0">{visual}</Enter>}
        </div>
      </PageContainer>
    </section>
  );
}

import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";

export function SectionBand({
  id,
  tone,
  border = false,
  glow = false,
  labelledBy,
  children,
}: {
  id: string;
  tone: "gray" | "white";
  border?: boolean;
  glow?: boolean;
  labelledBy: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`section-reveal relative overflow-hidden ${tone === "gray" ? "bg-background" : "bg-band"} ${border ? "border-t border-line" : ""}`}
    >
      {glow ? (
        <div className="hero-glow-layer" aria-hidden="true">
          <div className="hero-glow-primary hero-glow-quiet" />
        </div>
      ) : null}
      <PageContainer className="relative py-24 md:py-32">{children}</PageContainer>
    </section>
  );
}

export function SectionHeader({
  id,
  eyebrow,
  title,
  description,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow ? (
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">{eyebrow}</p>
      ) : null}
      <h2 id={id} className={`${eyebrow ? "mt-3" : ""} font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl`}>
        {title}
      </h2>
      {description ? <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{description}</p> : null}
    </div>
  );
}

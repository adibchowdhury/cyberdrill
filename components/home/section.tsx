import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";

export { SectionHeading as SectionHeader } from "@/components/marketing/section-heading";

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

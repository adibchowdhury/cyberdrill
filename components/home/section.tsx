import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";

export { SectionHeading as SectionHeader } from "@/components/marketing/section-heading";

export function SectionBand({
  id,
  tone,
  border = false,
  labelledBy,
  children,
}: {
  id: string;
  tone: "gray" | "white";
  border?: boolean;
  labelledBy: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`section-reveal relative overflow-hidden ${tone === "gray" ? "bg-background" : "bg-band"} ${border ? "border-t border-line" : ""}`}
    >
      <PageContainer className="relative py-24 md:py-32">{children}</PageContainer>
    </section>
  );
}

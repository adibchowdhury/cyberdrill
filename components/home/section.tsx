import type { ReactNode } from "react";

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
      className={`${tone === "gray" ? "bg-background" : "bg-surface"} ${border ? "border-t border-line" : ""}`}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 md:py-24 lg:px-8">{children}</div>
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
      <h2 id={id} className={`${eyebrow ? "mt-3" : ""} text-3xl font-semibold tracking-tight text-foreground sm:text-4xl`}>
        {title}
      </h2>
      {description ? <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{description}</p> : null}
    </div>
  );
}

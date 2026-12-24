import { Enter } from "@/components/layout/enter";

export function SectionHeading({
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
    <Enter className="mx-auto max-w-3xl text-center">
      {eyebrow ? <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">{eyebrow}</p> : null}
      <h2 id={id} className={`${eyebrow ? "mt-3" : ""} font-display text-4xl leading-none tracking-wide text-foreground sm:text-5xl lg:text-6xl`}>
        {title}
      </h2>
      {description ? <p className="mt-4 text-base leading-7 text-muted sm:text-lg">{description}</p> : null}
    </Enter>
  );
}

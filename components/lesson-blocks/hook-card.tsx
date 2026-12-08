export function HookCard({ question, subtext }: { question: string; subtext?: string }) {
  return (
    <section className="rounded-xl border border-line bg-surface px-5 py-5">
      <p className="text-lg leading-snug font-semibold text-foreground">{question}</p>
      {subtext ? <p className="mt-2 text-sm leading-6 text-muted">{subtext}</p> : null}
    </section>
  );
}

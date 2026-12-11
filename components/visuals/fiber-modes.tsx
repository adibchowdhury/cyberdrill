"use client";

import { VisualFrame } from "@/components/visuals/frame";

function CrossSection({ wide }: { wide: boolean }) {
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" aria-hidden="true">
      <circle cx="40" cy="40" r="28" fill="none" stroke="var(--color-muted)" strokeWidth="3" />
      <circle cx="40" cy="40" r={wide ? 12 : 2.5} fill="var(--color-accent)" />
    </svg>
  );
}

function SideView({ wide }: { wide: boolean }) {
  return (
    <svg viewBox="0 0 180 56" className="h-14 w-full" aria-hidden="true">
      <rect x="4" y="8" width="172" height="40" rx="20" fill="none" stroke="var(--color-muted)" strokeWidth="2" />
      {wide ? (
        <>
          <path d="M12 28 L36 16 L60 40 L84 16 L108 40 L132 16 L168 28" fill="none" stroke="var(--color-accent)" strokeWidth="2" />
          <path d="M12 28 L40 38 L72 18 L104 38 L136 18 L168 28" fill="none" stroke="var(--color-accent)" strokeWidth="2" opacity="0.7" />
        </>
      ) : (
        <path d="M12 28 H168" fill="none" stroke="var(--color-accent)" strokeWidth="2" />
      )}
    </svg>
  );
}

const modes = [
  {
    id: "mmf",
    name: "Multimode",
    wide: true,
    points: ["Wider core, light bouncing on several paths.", "Shorter distance: up to a few hundred meters.", "OM3 and OM4, often aqua jackets.", "Used between switches in a building or data hall."],
  },
  {
    id: "smf",
    name: "Single-mode",
    wide: false,
    points: ["Very thin core, one straight path.", "Long distance: many kilometers.", "Often yellow jackets.", "Used between buildings and on long links."],
  },
];

export function FiberModes() {
  return (
    <VisualFrame
      title="Multimode and single-mode"
      caption="Multimode is a wide core over a short run. Single-mode is a thin core over a long run."
      description="Two fiber cross-sections and side views. Multimode has a wide core and several light paths for shorter distances. Single-mode has a thin core and one straight path for long distances. Transceiver names are SFP, SFP+, SFP28, QSFP+ and QSFP28."
    >
      <div className="grid gap-3 min-[700px]:grid-cols-2">
        {modes.map((mode) => (
          <article key={mode.id} className="rounded-lg border border-line bg-background p-3">
            <h3 className="text-sm font-semibold text-foreground">{mode.name}</h3>
            <div className="mt-3 flex items-center gap-3">
              <CrossSection wide={mode.wide} />
              <div className="min-w-0 flex-1">
                <SideView wide={mode.wide} />
              </div>
            </div>
            <ul className="mt-3 grid gap-1 text-[13px] leading-5 text-foreground">
              {mode.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-5 text-foreground">
        Transceivers: SFP (1 Gbps), SFP+ (10 Gbps), SFP28 (25 Gbps), QSFP+ and QSFP28 (40 and 100 Gbps). Both ends need the same fiber type, wavelength and speed.
      </p>
    </VisualFrame>
  );
}

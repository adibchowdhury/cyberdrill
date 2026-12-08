"use client";

import { useEffect, useRef, useState } from "react";

export type LayerDiagramItem = { label: string };

export type LayerDiagramLayer = {
  label: string;
  description: string;
  items: LayerDiagramItem[];
  separateBoxes?: boolean;
  spaceLabel?: string;
  tone?: "accent" | "warning" | "neutral";
};

const toneClass = {
  accent: "border-l-accent",
  warning: "border-l-warning",
  neutral: "border-l-muted",
};

export function LayerDiagram({ layers }: { layers: LayerDiagramLayer[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setShown(true);
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="space-y-3">
      {layers.map((layer, index) => (
        <section
          key={layer.label}
          className={`rounded-xl border border-line border-l-4 bg-surface px-4 py-4 transition duration-500 motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${toneClass[layer.tone ?? "neutral"]} ${
            shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
          style={{ transitionDelay: shown ? `${index * 140}ms` : "0ms" }}
        >
          <h2 className="text-base font-semibold text-foreground">{layer.label}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{layer.description}</p>
          {layer.separateBoxes ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {layer.items.map((item) => (
                <li key={item.label} className="rounded-lg border border-line bg-background px-3 py-2 text-sm text-foreground">
                  {item.label}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 rounded-lg border border-dashed border-line bg-background px-3 py-3">
              <ul className="flex flex-wrap gap-2">
                {layer.items.map((item) => (
                  <li key={item.label} className="rounded-md bg-surface px-3 py-1.5 text-sm text-foreground">
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {layer.spaceLabel ? <p className="mt-3 text-xs font-medium tracking-wide text-muted uppercase">{layer.spaceLabel}</p> : null}
        </section>
      ))}
    </div>
  );
}

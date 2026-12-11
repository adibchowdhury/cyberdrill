"use client";

import { useId, useState } from "react";
import { VisualFrame } from "@/components/visuals/frame";

const categories = [
  { id: "cat5e", name: "Cat5e", speed: 1, label: "1 Gbps at 100 m", tenGigMeters: 0 },
  { id: "cat6", name: "Cat6", speed: 10, label: "1 Gbps at 100 m, and 10 Gbps to about 55 m", tenGigMeters: 55 },
  { id: "cat6a", name: "Cat6a", speed: 10, label: "10 Gbps at 100 m", tenGigMeters: 100 },
  { id: "cat8", name: "Cat8", speed: 40, label: "25 or 40 Gbps at up to 30 m", tenGigMeters: 30 },
];

export function CopperCategories() {
  const [meters, setMeters] = useState(70);
  const sliderId = useId();

  return (
    <VisualFrame
      title="Copper categories"
      caption="Grey rows cannot carry 10 Gbps at this run length. Twisted-pair Ethernet stops at 100 m."
      description="Comparison of Cat5e, Cat6, Cat6a and Cat8. Bars show top speed. A run-length slider greys out categories that cannot do 10 Gbps at that length. Cat5e is 1 Gbps at 100 m, Cat6 is 1 Gbps at 100 m and 10 Gbps to about 55 m, Cat6a is 10 Gbps at 100 m, and Cat8 is 25 or 40 Gbps at up to 30 m."
    >
      <label htmlFor={sliderId} className="text-[13px] font-medium text-foreground">
        <span className="flex items-center justify-between gap-3">
          <span>Run length</span>
          <span className="font-mono text-accent">{meters} m</span>
        </span>
        <input
          id={sliderId}
          className="mt-2 w-full accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="range"
          min={5}
          max={100}
          step={1}
          value={meters}
          onChange={(event) => setMeters(Number(event.target.value))}
        />
      </label>
      <ul className="mt-4 grid gap-3">
        {categories.map((category) => {
          const able = category.tenGigMeters > 0 && meters <= category.tenGigMeters;
          return (
            <li key={category.id} className={able ? "" : "opacity-40"}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                <span className="font-semibold text-foreground">{category.name}</span>
                <span className="text-right text-muted">{category.label}</span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-background">
                <div className={`h-3 rounded-full ${able ? "bg-accent" : "bg-muted"}`} style={{ width: `${Math.max((category.speed / 40) * 100, 4)}%` }} />
              </div>
              {able ? null : <p className="mt-1 text-[13px] text-muted">Cannot do 10 Gbps at {meters} m.</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13px] text-muted">Bar length is top speed, with Cat8 at 40 Gbps.</p>
    </VisualFrame>
  );
}

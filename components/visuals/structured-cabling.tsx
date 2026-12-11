"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";

const parts = [
  { id: "outlet", floor: "Desks", name: "Wall outlet", purpose: "Where the desk device plugs in. The permanent cabling starts here." },
  { id: "run", floor: "Walls", name: "Cable run", purpose: "Permanent cable in the walls, from the outlet to the floor wiring closet." },
  { id: "panel", floor: "IDF", name: "Patch panel", purpose: "Termination point for the permanent cabling, in the floor telecommunications room (IDF)." },
  { id: "cord", floor: "IDF", name: "Patch cord", purpose: "A short cord from the patch panel to the switch. Moving a user usually means moving this cord." },
  { id: "switch", floor: "IDF", name: "Switch", purpose: "Connects the devices on this floor to the LAN." },
  { id: "backbone", floor: "Backbone", name: "Backbone to the MDF", purpose: "Links this floor IDF back to the main distribution frame (MDF)." },
];

export function StructuredCabling() {
  const [selected, setSelected] = useState("outlet");
  const part = parts.find((item) => item.id === selected) ?? parts[0];
  const floors = ["Desks", "Walls", "IDF", "Backbone"];

  return (
    <VisualFrame
      title="Structured cabling"
      caption="Permanent cabling stays in the walls. Changes are made with patch cords in the closet."
      description="A building cross-section from desk wall outlets, through cable runs, to a patch panel in the floor IDF, then patch cords, a switch, and a backbone to the MDF. Choosing a part shows its name and purpose."
    >
      <div className="mx-auto grid w-full max-w-lg overflow-hidden rounded-lg border border-line">
        {floors.map((floor) => (
          <div key={floor} className="border-b border-line bg-background p-2 last:border-b-0">
            <p className="px-1 text-[13px] font-medium text-muted">{floor}</p>
            <div className="mt-1 grid gap-1">
              {parts
                .filter((item) => item.floor === floor)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === selected}
                    onClick={() => setSelected(item.id)}
                    className={`cursor-pointer rounded-md border px-3 py-2 text-left text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
                      item.id === selected ? "border-accent bg-selected text-foreground" : "border-line text-foreground"
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail>
          <span className="font-semibold">{part.name}. </span>
          {part.purpose}
        </Detail>
      </div>
    </VisualFrame>
  );
}

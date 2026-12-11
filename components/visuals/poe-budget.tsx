"use client";

import { useId, useState } from "react";
import { buttonClass, fieldClass, VisualFrame } from "@/components/visuals/frame";

const standards = [
  { id: "af", name: "802.3af", watts: 15.4 },
  { id: "at", name: "802.3at", watts: 30 },
  { id: "bt60", name: "802.3bt", watts: 60 },
  { id: "bt90", name: "802.3bt", watts: 90 },
] as const;

const kinds = [
  { id: "phone", name: "IP phone", watts: 7 },
  { id: "ap", name: "Access point", watts: 25 },
  { id: "camera", name: "PTZ camera", watts: 60 },
] as const;

type StandardId = (typeof standards)[number]["id"];
type Item = { id: number; name: string; watts: number; port: number; standard: StandardId };

function settle(items: Item[], budget: number) {
  let used = 0;
  return items.map((item) => {
    const limit = standards.find((standard) => standard.id === item.standard)?.watts ?? 0;
    const standardName = standards.find((standard) => standard.id === item.standard)?.name ?? "";
    if (item.watts > limit) {
      return { ...item, status: "weak" as const, limit, standardName };
    }
    if (used + item.watts > budget) {
      return { ...item, status: "budget" as const, limit, standardName };
    }
    used += item.watts;
    return { ...item, status: "powered" as const, limit, standardName };
  });
}

export function PoeBudget() {
  const budgetId = useId();
  const standardId = useId();
  const [budget, setBudget] = useState(370);
  const [standard, setStandard] = useState<StandardId>("at");
  const [items, setItems] = useState<Item[]>([]);
  const [nextId, setNextId] = useState(1);
  const placed = settle(items, budget);
  const used = placed.reduce((sum, item) => (item.status === "powered" ? sum + item.watts : sum), 0);
  const percent = budget <= 0 ? 0 : Math.min(100, (used / budget) * 100);

  function add(kind: (typeof kinds)[number]) {
    const taken = new Set(items.map((item) => item.port));
    let port = 0;
    for (let candidate = 1; candidate <= 24; candidate += 1) {
      if (!taken.has(candidate)) {
        port = candidate;
        break;
      }
    }
    if (!port) return;
    setItems((current) => [...current, { id: nextId, name: kind.name, watts: kind.watts, port, standard }]);
    setNextId((value) => value + 1);
  }

  return (
    <VisualFrame
      title="PoE budget"
      caption="The switch shares one PoE budget, and each port also has a per-port limit."
      description="A 24-port switch with a PoE budget, default 370 watts. Add an IP phone at 7 watts, an access point at 25 watts, or a PTZ camera at 60 watts. The budget bar fills. A device past the budget shows Not powered: budget exceeded. Standards shown are 802.3af at 15.4 watts, 802.3at at 30 watts, and 802.3bt at 60 or 90 watts. A device on a weaker port standard is flagged."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-2">
        <label htmlFor={budgetId} className="text-[13px] font-medium text-foreground">
          PoE budget (W)
          <input
            id={budgetId}
            className={fieldClass}
            type="number"
            min={0}
            max={1000}
            step={1}
            value={budget}
            onChange={(event) => setBudget(Math.min(1000, Math.max(0, Number(event.target.value) || 0)))}
          />
        </label>
        <label htmlFor={standardId} className="text-[13px] font-medium text-foreground">
          Port standard for the next device
          <select id={standardId} className={fieldClass} value={standard} onChange={(event) => setStandard(event.target.value as StandardId)}>
            {standards.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.watts} W
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="mt-3 grid gap-1 text-[13px] text-muted min-[640px]:grid-cols-2">
        <li>802.3af: 15.4 W per port</li>
        <li>802.3at: 30 W per port</li>
        <li>802.3bt: 60 W per port</li>
        <li>802.3bt: 90 W per port</li>
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {kinds.map((kind) => (
          <button key={kind.id} type="button" className={buttonClass} onClick={() => add(kind)} disabled={items.length >= 24}>
            Add {kind.name} ({kind.watts} W)
          </button>
        ))}
      </div>
      <div className="mt-3">
        <div className="flex items-center justify-between gap-3 text-[13px] text-foreground">
          <span>
            {used} W of {budget} W
          </span>
          <span>{items.length} of 24 ports</span>
        </div>
        <div className="mt-1 h-3 overflow-hidden rounded-full bg-background">
          <div className={`h-3 rounded-full ${placed.some((item) => item.status === "budget") ? "bg-danger" : "bg-accent"}`} style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-6 gap-1 min-[720px]:grid-cols-12">
        {Array.from({ length: 24 }, (_, index) => {
          const port = index + 1;
          const item = placed.find((entry) => entry.port === port);
          const tone = !item ? "border-line text-muted" : item.status === "powered" ? "border-success text-success-text" : "border-danger text-danger";
          return (
            <div key={port} className={`rounded-md border px-1 py-1 text-center text-[13px] ${tone}`}>
              <span className="block font-mono">{port}</span>
              <span className="block truncate">{item ? `${item.watts}W` : ""}</span>
            </div>
          );
        })}
      </div>
      <ul className="mt-3 grid gap-2">
        {placed.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-background px-3 py-2 text-[13px]">
            <div>
              <p className="font-medium text-foreground">
                Port {item.port}: {item.name} ({item.watts} W)
              </p>
              {item.status === "powered" ? <p className="text-success-text">Powered on {item.standardName}.</p> : null}
              {item.status === "budget" ? <p className="text-danger">Not powered: budget exceeded</p> : null}
              {item.status === "weak" ? (
                <p className="text-danger">
                  Not powered: port standard too weak. {item.standardName} supplies {item.limit} W and this device needs {item.watts} W.
                </p>
              ) : null}
            </div>
            <button type="button" className={buttonClass} onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </VisualFrame>
  );
}

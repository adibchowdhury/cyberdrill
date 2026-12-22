"use client";

import { useState } from "react";
import { Cloud, Database, Globe, HardDrive, Network, Server, ShieldCheck, Plug } from "lucide-react";
import { buildMap, ownerOfLayer, STACK_LAYERS, totalCost } from "@/lib/sims/cloud/map";
import type { MapNode } from "@/lib/sims/cloud/map";
import type { CloudState } from "@/lib/sims/cloud/types";

const MODEL_STYLE: Record<string, string> = {
  IaaS: "border-[#0078d4] bg-[#eff6fc] text-[#005a9e]",
  PaaS: "border-[#8764b8] bg-[#f4f0fa] text-[#5c2e91]",
  SaaS: "border-[#107c10] bg-[#dff6dd] text-[#0b5a0b]",
  other: "border-[#d83b01] bg-[#fff4ce] text-[#8a3b00]",
};

function NodeIcon({ type }: { type: string }) {
  const props = { className: "h-4 w-4 shrink-0", "aria-hidden": true } as const;
  if (type.endsWith("virtualMachines")) return <Server {...props} />;
  if (type.endsWith("virtualNetworks")) return <Network {...props} />;
  if (type.endsWith("networkSecurityGroups")) return <ShieldCheck {...props} />;
  if (type.endsWith("storageAccounts")) return <HardDrive {...props} />;
  if (type.endsWith("publicIPAddresses")) return <Globe {...props} />;
  if (type.endsWith("networkInterfaces")) return <Plug {...props} />;
  if (type.includes("Sql")) return <Database {...props} />;
  return <Cloud {...props} />;
}

function powerLabel(power: string | null) {
  if (power === "running") return { text: "Running", dot: "bg-[#107c10]" };
  if (power === "stopped") return { text: "Stopped (still billing)", dot: "bg-[#d83b01]" };
  if (power === "deallocated") return { text: "Deallocated", dot: "bg-[#8a8886]" };
  return null;
}

/**
 * The live resource map: every resource in the subscription drawn in its resource group, redrawn from the
 * simulation state each time a command or portal action changes it. Tiles are buttons; selecting one shows who
 * manages which layer, from the service model the learner tagged it with.
 */
export function CloudMap({ state, subscriptionIds }: { state: CloudState; subscriptionIds: string[] }) {
  const [subId, setSubId] = useState(subscriptionIds[0]);
  const [selected, setSelected] = useState<string | null>(null);
  const groups = buildMap(state, subId);
  const all = groups.flatMap((group) => group.nodes);
  const current = all.find((node) => node.key === selected) ?? null;
  const tagged = all.filter((node) => node.model === "IaaS" || node.model === "PaaS" || node.model === "SaaS").length;

  return (
    <section className="p-4" aria-labelledby="map-title">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h2 id="map-title" className="text-xl font-semibold">
            Resource map
          </h2>
          <p className="text-sm text-[#605e5c]">Live: this redraws as you work in the terminal or the portal.</p>
        </div>
        <div role="tablist" aria-label="Subscription" className="ml-auto flex gap-1">
          {subscriptionIds.map((id) => {
            const name = state.subscriptions.find((sub) => sub.id === id)?.name ?? id;
            return (
              <button key={id} type="button" role="tab" aria-selected={id === subId} onClick={() => { setSubId(id); setSelected(null); }} className={`h-8 rounded border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4] ${id === subId ? "border-[#0078d4] bg-[#eff6fc] font-semibold text-[#005a9e]" : "border-[#8a8886] bg-white hover:bg-[#f3f2f1]"}`}>
                {name}
              </button>
            );
          })}
        </div>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex gap-1.5"><dt className="text-[#605e5c]">Resources</dt><dd className="font-semibold">{all.length}</dd></div>
        <div className="flex gap-1.5"><dt className="text-[#605e5c]">Labelled with a service model</dt><dd className="font-semibold">{tagged} of {all.length}</dd></div>
        <div className="flex gap-1.5"><dt className="text-[#605e5c]">Monthly cost (sample units)</dt><dd className="font-semibold" data-testid="map-total">{totalCost(groups)}</dd></div>
      </dl>
      <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Legend">
        {(["IaaS", "PaaS", "SaaS"] as const).map((model) => (
          <li key={model} className={`rounded border px-2 py-0.5 font-semibold ${MODEL_STYLE[model]}`}>{model}</li>
        ))}
        <li className="rounded border border-dashed border-[#8a8886] bg-white px-2 py-0.5 text-[#605e5c]">Not labelled yet</li>
      </ul>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_17rem]">
        <div className="grid content-start gap-4 sm:grid-cols-2">
          {groups.map((group) => (
            <div key={group.name} className="rounded-md border-2 border-dashed border-[#c8c6c4] bg-white p-3" role="group" aria-label={`Resource group ${group.name}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold">{group.name}</h3>
                <span className="text-xs text-[#605e5c]">{group.location} · {group.cost} units</span>
              </div>
              {group.nodes.length === 0 ? <p className="mt-3 text-xs text-[#605e5c]">Empty resource group.</p> : null}
              <ul className="mt-2 grid grid-cols-2 gap-2">
                {group.nodes.map((node) => (
                  <li key={node.key}>
                    <NodeTile node={node} selected={node.key === selected} onSelect={() => setSelected(node.key === selected ? null : node.key)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <aside aria-label="Who manages what" className="h-fit rounded-md border border-[#d1d1d1] bg-white p-3 text-sm">
          {current ? <Inspector node={current} /> : <p className="text-[#605e5c]">Select a resource to see which layers of it you manage and which the provider does.</p>}
        </aside>
      </div>
    </section>
  );
}

function NodeTile({ node, selected, onSelect }: { node: MapNode; selected: boolean; onSelect: () => void }) {
  const power = powerLabel(node.power);
  const label = node.model === "IaaS" || node.model === "PaaS" || node.model === "SaaS" || node.model === "other" ? node.model : null;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${node.name}, ${node.shortType}${label ? `, tagged ${node.model}` : ", not labelled"}${power ? `, ${power.text}` : ""}, ${node.cost} cost units`}
      onClick={onSelect}
      className={`flex h-full w-full flex-col gap-1 rounded border-2 p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#0078d4] ${label ? MODEL_STYLE[label] : "border-dashed border-[#8a8886] bg-[#faf9f8] text-[#201f1e]"} ${selected ? "ring-2 ring-[#0078d4]" : ""}`}
    >
      <span className="flex items-center gap-1.5">
        <NodeIcon type={node.type} />
        <span className="break-all text-xs font-semibold leading-tight">{node.name}</span>
      </span>
      <span className="text-[11px] opacity-80">{node.shortType}{node.size ? ` · ${node.size}` : ""}</span>
      <span className="flex items-center justify-between gap-1 text-[11px]">
        <span className="flex items-center gap-1">
          {power ? <><span className={`h-2 w-2 rounded-full ${power.dot}`} aria-hidden="true" />{power.text}</> : <span>{label ?? "No label"}</span>}
        </span>
        <span className="font-semibold">{node.cost}</span>
      </span>
    </button>
  );
}

function Inspector({ node }: { node: MapNode }) {
  const model = node.model === "IaaS" || node.model === "PaaS" || node.model === "SaaS" ? node.model : null;
  return (
    <div>
      <h3 className="font-semibold">{node.name}</h3>
      <p className="text-xs text-[#605e5c]">{node.shortType} · {node.group}</p>
      {model ? (
        <>
          <p className="mt-2 text-xs">Labelled <strong>{model}</strong>. Who manages each layer:</p>
          <ul className="mt-2 divide-y divide-[#edebe9] border-y border-[#edebe9]">
            {STACK_LAYERS.map((layer, index) => {
              const owner = ownerOfLayer(model, index);
              return (
                <li key={layer} className="flex items-center justify-between py-1.5 text-xs">
                  <span>{layer}</span>
                  <span className={`rounded px-1.5 py-0.5 font-semibold ${owner === "You" ? "bg-[#eff6fc] text-[#005a9e]" : "bg-[#f3f2f1] text-[#323130]"}`}>{owner === "You" ? "You" : "Provider"}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-xs text-[#605e5c]">This resource has no service model label yet, so the map cannot say who manages what. Label it with a tag named model once you know.</p>
      )}
    </div>
  );
}

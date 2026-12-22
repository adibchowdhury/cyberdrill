"use client";

import { defenderStamp, setCloudProtection, setRealTimeProtection, setTamperProtection } from "@/lib/sim/defender";
import { useSim } from "./sim-context";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";

function Toggle({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (next: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#e5e5e5] py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="font-semibold">{label}</p>
        <p className="mt-0.5 text-[#3f3f46]">{detail}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`shrink-0 rounded border px-3 py-1 text-sm font-semibold ${focusRing} ${on ? "border-[#0067c0] bg-[#0067c0] text-white" : "border-[#8a8a8a] bg-white text-[#1a1a1a]"}`}
      >
        {on ? "On" : "Off"}
      </button>
    </div>
  );
}

// The Windows Security app: the one place tamper protection can be turned on in this simulation.
export function WindowsSecurityWindow() {
  const { state, dispatch } = useSim();
  const defender = state.defender;
  if (!defender) return <p className="grid h-full place-items-center bg-[#f8fafc] text-base text-[#1a1a1a]">Windows Security is not available on this machine.</p>;
  const active = defender.threats.filter((threat) => threat.active);
  const replace = (next: typeof state) => dispatch({ type: "replace", state: next });
  return (
    <div className="h-full overflow-auto bg-[#f8fafc] p-4 text-sm text-[#1a1a1a]">
      <h2 className="text-lg font-semibold">Virus &amp; threat protection</h2>
      <p className="mt-1 text-[#3f3f46]">Protection for your device against threats.</p>

      <section aria-labelledby="ws-threats" className="mt-4 rounded border border-[#d4d4d8] bg-white p-3">
        <h3 id="ws-threats" className="font-semibold">Current threats</h3>
        {active.length === 0 ? <p className="mt-1">No current threats.</p> : (
          <ul className="mt-1 list-disc pl-5">
            {active.map((threat) => <li key={threat.id}>{threat.name}: {threat.path} (needs action)</li>)}
          </ul>
        )}
        <p className="mt-2 text-[#3f3f46]">Last full scan: {defender.lastFullScan ? defenderStamp(defender.lastFullScan) : "none yet"}</p>
      </section>

      <section aria-labelledby="ws-settings" className="mt-4 rounded border border-[#d4d4d8] bg-white px-3">
        <h3 id="ws-settings" className="pt-3 font-semibold">Virus &amp; threat protection settings</h3>
        <Toggle label="Real-time protection" detail="Locates and stops malware from installing or running on your device." on={defender.realTime} onChange={(next) => replace(setRealTimeProtection(state, next))} />
        <Toggle label="Cloud-delivered protection" detail="Provides increased and faster protection with access to the latest protection data in the cloud." on={defender.cloud > 0} onChange={(next) => replace(setCloudProtection(state, next))} />
        <Toggle label="Tamper Protection" detail="Prevents others from tampering with important security features." on={defender.tamper} onChange={(next) => replace(setTamperProtection(state, next))} />
      </section>

      <section aria-labelledby="ws-history" className="mt-4 rounded border border-[#d4d4d8] bg-white p-3">
        <h3 id="ws-history" className="font-semibold">Protection history</h3>
        {defender.threats.length === 0 ? <p className="mt-1">Nothing has been detected.</p> : (
          <ul className="mt-1 space-y-1">
            {[...defender.threats].reverse().map((threat) => (
              <li key={threat.id}>{defenderStamp(threat.time)}: {threat.name} ({threat.path}), {threat.active ? "action needed" : threat.action.toLowerCase()}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import { BOOT_DEVICES, bootName } from "@/lib/sim/fleet";
import type { BootDevice, FleetPc, FleetSettings, SimWindow } from "@/lib/sim/types";
import { dialogButton, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";

type Tab = "main" | "boot" | "security";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "main", label: "Main" },
  { id: "boot", label: "Boot" },
  { id: "security", label: "Security" },
];

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";

export function FirmwareWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  const { state, dispatch } = useSim();
  if (payload.app !== "firmware") return null;
  const fleet = state.fleet ?? [];
  const pc = fleet.find((item) => item.id === payload.pc) ?? null;

  function open(id: string) {
    dispatch({ type: "pc.inspect", id });
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "firmware", pc: id, tab: "main" } });
  }

  if (!pc) {
    return (
      <div className="flex h-full flex-col bg-[#f8fafc] p-4 text-sm text-[#1a1a1a]">
        <h2 className="text-base font-semibold">Office PCs</h2>
        <p className="mt-1 text-[#3f3f46]">Pick a PC to open its firmware setup screens, as if you had pressed the firmware key while it powered on.</p>
        <ul className="mt-3 divide-y divide-[#e5e5e5] rounded border border-[#d4d4d8] bg-white">
          {fleet.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-3 py-2">
              <span className="w-16 font-semibold">{item.id}</span>
              <span className="min-w-0 flex-1 truncate text-[#3f3f46]">{item.user}</span>
              <button type="button" className={dialogButton} aria-label={`Open firmware setup for ${item.id}`} onClick={() => open(item.id)}>Open firmware setup</button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return <PcSetup key={pc.id} win={win} pc={pc} tab={payload.tab} />;
}

function PcSetup({ win, pc, tab }: { win: SimWindow; pc: FleetPc; tab: Tab }) {
  const { dispatch } = useSim();
  const [draft, setDraft] = useState<FleetSettings>({ firmwareMode: pc.firmwareMode, tpmEnabled: pc.tpmEnabled, secureBoot: pc.secureBoot, bootOrder: [...pc.bootOrder] });
  const [message, setMessage] = useState("");
  const dirty = draft.firmwareMode !== pc.firmwareMode || draft.tpmEnabled !== pc.tpmEnabled || draft.secureBoot !== pc.secureBoot || draft.bootOrder.join() !== pc.bootOrder.join();

  function go(next: Tab) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "firmware", pc: pc.id, tab: next } });
  }

  function setMode(mode: FleetPc["firmwareMode"]) {
    setDraft({ ...draft, firmwareMode: mode, secureBoot: mode === "UEFI" ? draft.secureBoot : false });
    setMessage(mode === "Legacy" ? "Secure Boot is turned off in Legacy mode." : "");
  }

  function move(device: BootDevice, by: -1 | 1) {
    const order = [...draft.bootOrder];
    const index = order.indexOf(device);
    const target = index + by;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    setDraft({ ...draft, bootOrder: order });
  }

  function save() {
    dispatch({ type: "pc.firmware", id: pc.id, settings: draft });
    setMessage(`Changes saved. ${pc.id} would restart now.`);
  }

  function back() {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "firmware", pc: null, tab: "main" } });
  }

  const secureBootBlocked = draft.firmwareMode !== "UEFI" || !pc.secureBootCapable;
  return (
    <div className="flex h-full flex-col bg-[#0b2a5b] text-sm text-white">
      <div className="flex items-center gap-2 border-b border-white/20 px-3 py-2">
        <button type="button" className={`rounded border border-white/40 px-2 py-1 hover:bg-white/10 ${focusRing}`} onClick={back}>All PCs</button>
        <h2 className="flex-1 text-base font-semibold">{pc.id} · {pc.user} · Firmware Setup</h2>
      </div>
      <div role="tablist" aria-label="Firmware setup pages" className="flex gap-1 border-b border-white/20 px-3 pt-2">
        {TABS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`rounded-t px-4 py-1 ${focusRing} ${tab === item.id ? "bg-white text-[#0b2a5b]" : "hover:bg-white/10"}`} onClick={() => go(item.id)}>{item.label}</button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto p-4">
        {tab === "main" ? (
          <dl className="grid max-w-md grid-cols-[10rem_1fr] gap-y-2">
            <dt className="text-white/70">Processor</dt><dd>{pc.cpu}</dd>
            <dt className="text-white/70">Cores</dt><dd>{pc.cores}</dd>
            <dt className="text-white/70">Memory</dt><dd>{pc.ramGb} GB</dd>
            <dt className="text-white/70">Storage</dt><dd>{pc.storageGb} GB</dd>
            <dt className="text-white/70">Firmware mode</dt><dd>{pc.firmwareMode === "UEFI" ? "UEFI" : "Legacy BIOS (CSM)"}</dd>
            <dt className="text-white/70">TPM</dt><dd>{pc.tpm === "none" ? "Not present" : `TPM ${pc.tpm}`}</dd>
          </dl>
        ) : null}
        {tab === "boot" ? (
          <div>
            <label className="block" htmlFor="fw-mode">Boot mode</label>
            <select id="fw-mode" value={draft.firmwareMode} onChange={(event) => setMode(event.target.value as FleetPc["firmwareMode"])} className="mt-1 rounded border border-white/40 bg-white px-2 py-1 text-[#1a1a1a]">
              <option value="UEFI">UEFI</option>
              <option value="Legacy">Legacy BIOS (CSM)</option>
            </select>
            <h3 className="mt-4 font-semibold">Boot order</h3>
            <ol className="mt-2 max-w-md space-y-1">
              {draft.bootOrder.map((device, index) => (
                <li key={device} className="flex items-center gap-2 rounded bg-white/10 px-3 py-1">
                  <span className="w-5 text-white/70">{index + 1}.</span>
                  <span className="flex-1">{bootName(device, draft.firmwareMode)}</span>
                  <button type="button" className={`rounded border border-white/40 px-2 hover:bg-white/10 ${focusRing}`} aria-label={`Move ${bootName(device, draft.firmwareMode)} up`} disabled={index === 0} onClick={() => move(device, -1)}>Up</button>
                  <button type="button" className={`rounded border border-white/40 px-2 hover:bg-white/10 ${focusRing}`} aria-label={`Move ${bootName(device, draft.firmwareMode)} down`} disabled={index === BOOT_DEVICES.length - 1} onClick={() => move(device, 1)}>Down</button>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        {tab === "security" ? (
          <div className="max-w-md space-y-4">
            <div>
              <label htmlFor="fw-tpm" className="block">TPM device</label>
              <select id="fw-tpm" value={draft.tpmEnabled ? "on" : "off"} disabled={pc.tpm === "none"} onChange={(event) => setDraft({ ...draft, tpmEnabled: event.target.value === "on" })} className="mt-1 rounded border border-white/40 bg-white px-2 py-1 text-[#1a1a1a] disabled:opacity-60">
                <option value="on">Enabled</option>
                <option value="off">Disabled</option>
              </select>
              <p className="mt-1 text-white/70">{pc.tpm === "none" ? "No TPM was found on this PC." : `TPM ${pc.tpm} detected.`}</p>
            </div>
            <div>
              <label htmlFor="fw-sb" className="block">Secure Boot</label>
              <select id="fw-sb" value={draft.secureBoot ? "on" : "off"} disabled={secureBootBlocked} onChange={(event) => setDraft({ ...draft, secureBoot: event.target.value === "on" })} className="mt-1 rounded border border-white/40 bg-white px-2 py-1 text-[#1a1a1a] disabled:opacity-60">
                <option value="on">Enabled</option>
                <option value="off">Disabled</option>
              </select>
              <p className="mt-1 text-white/70">{secureBootBlocked ? "Secure Boot needs UEFI boot mode. Change the mode on the Boot page first." : "Secure Boot is available."}</p>
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2 border-t border-white/20 px-3 py-2">
        <span role="status" className="flex-1 text-white/80">{message || (dirty ? "You have unsaved changes." : "")}</span>
        <button type="button" className={dialogButton} disabled={!dirty} onClick={() => { setDraft({ firmwareMode: pc.firmwareMode, tpmEnabled: pc.tpmEnabled, secureBoot: pc.secureBoot, bootOrder: [...pc.bootOrder] }); setMessage("Changes discarded."); }}>Discard</button>
        <button type="button" className={dialogPrimary} disabled={!dirty} onClick={save}>Save and exit</button>
      </div>
    </div>
  );
}

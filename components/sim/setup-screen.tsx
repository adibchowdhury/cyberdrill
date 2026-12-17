"use client";

import { useState } from "react";
import {
  BOOT_ENTRIES,
  EDITIONS,
  LANGUAGES,
  REGIONS,
  TIME_ZONES,
  bootFrom,
  chooseInstallType,
  chooseLanguage,
  deletePartition,
  describe,
  finishOobe,
  formatPartition,
  freeMb,
  installTo,
  newPartition,
  restartToBoot,
  type SetupResult,
} from "@/lib/sim/setup";
import type { SetupState } from "@/lib/sim/types";
import { dialogButton, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";

const field = "mt-1 block w-full rounded border border-[#8a8a8a] bg-white px-2 py-1 text-[#1a1a1a] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";

function gb(mb: number) {
  return `${(mb / 1024).toFixed(1)} GB`;
}

// Windows Setup and first-run setup (OOBE). It covers the desktop until the learner finishes both.
export function SetupScreen({ setup, onDone }: { setup: SetupState; onDone: () => void }) {
  const { dispatch } = useSim();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [size, setSize] = useState("");
  const [language, setLanguage] = useState(setup.language);
  const [edition, setEdition] = useState(EDITIONS[0]);
  const [region, setRegion] = useState("");
  const [keyboard, setKeyboard] = useState("US");
  const [zone, setZone] = useState("");
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");

  function apply(result: SetupResult) {
    setError(result.error ?? "");
    if (result.error && result.setup === setup) return;
    dispatch({ type: "setup.set", setup: result.setup });
    if (result.setup.done) onDone();
  }

  const oobe = setup.stage === "oobe";
  const heading = setup.stage === "boot" ? "Boot menu" : oobe ? "Let's set up this PC" : "Windows 11 Setup";
  return (
    <div className={`absolute inset-0 z-[55] overflow-auto ${oobe ? "bg-[#0b3d91]" : "bg-[#0b2a5b]"} p-6 text-white`}>
      <div className="mx-auto max-w-2xl rounded bg-white p-6 text-sm text-[#1a1a1a] shadow-lg">
        <h2 className="text-xl font-semibold">{heading}</h2>
        {setup.stage === "boot" ? (
          <div>
            <p className="mt-2">The PC has no operating system yet. Pick the device to start from.</p>
            <ul className="mt-3 space-y-2">
              {BOOT_ENTRIES.map((entry) => (
                <li key={entry.id}>
                  <button type="button" className={`${dialogButton} w-full justify-start`} onClick={() => apply(bootFrom(setup, entry.id))}>{entry.label}</button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {setup.stage === "blocked" ? (
          <div>
            <p className="mt-2" role="alert">{setup.notice}</p>
            <button type="button" className={`${dialogPrimary} mt-4`} onClick={() => apply(restartToBoot(setup))}>Restart</button>
          </div>
        ) : null}
        {setup.stage === "language" ? (
          <form className="mt-2" onSubmit={(event) => { event.preventDefault(); apply(chooseLanguage(setup, language, edition)); }}>
            <label className="block">Language to install<select className={field} value={language} onChange={(event) => setLanguage(event.target.value)}>{LANGUAGES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="mt-3 block">Select the operating system you want to install<select className={field} value={edition} onChange={(event) => setEdition(event.target.value)}>{EDITIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
            <button type="submit" className={`${dialogPrimary} mt-4`}>Next</button>
          </form>
        ) : null}
        {setup.stage === "install-type" ? (
          <div>
            <p className="mt-2">Which type of installation do you want?</p>
            <div className="mt-3 space-y-2">
              <button type="button" className={`${dialogButton} w-full justify-start`} onClick={() => apply(chooseInstallType(setup, "upgrade"))}>Upgrade: Install Windows and keep files, settings and applications</button>
              <button type="button" className={`${dialogButton} w-full justify-start`} onClick={() => apply(chooseInstallType(setup, "custom"))}>Custom: Install Windows only (advanced)</button>
            </div>
          </div>
        ) : null}
        {setup.stage === "disk" ? (
          <div>
            <p className="mt-2">Where do you want to install Windows?</p>
            <table className="mt-3 w-full border-collapse text-left">
              <caption className="sr-only">Drive 0 partitions</caption>
              <thead><tr className="border-b border-[#d4d4d8]"><th className="py-1">Name</th><th>Type</th><th>Size</th></tr></thead>
              <tbody>
                {setup.partitions.map((part, index) => (
                  <tr key={index} className={selected === index ? "bg-[#cce4f7]" : ""}>
                    <td className="py-1"><button type="button" aria-pressed={selected === index} className="text-left underline-offset-2 hover:underline" onClick={() => setSelected(index)}>Drive 0 Partition {index + 1}</button></td>
                    <td>{describe(part)}</td>
                    <td>{gb(part.sizeMb)}</td>
                  </tr>
                ))}
                {freeMb(setup) > 0 ? <tr><td className="py-1">Drive 0 Unallocated Space</td><td>Unallocated</td><td>{gb(freeMb(setup))}</td></tr> : null}
              </tbody>
            </table>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label>Size (MB)<input className={`${field} w-32`} inputMode="numeric" value={size} onChange={(event) => setSize(event.target.value)} /></label>
              <button type="button" className={dialogButton} onClick={() => { const value = Number(size || (setup.partitions.length === 0 ? freeMb(setup) - 1000 - 100 - 16 : freeMb(setup))); apply(newPartition(setup, value)); setSelected(null); }}>New</button>
              <button type="button" className={dialogButton} onClick={() => selected === null ? setError("Pick a partition first.") : (apply(formatPartition(setup, selected)))}>Format</button>
              <button type="button" className={dialogButton} onClick={() => { if (selected === null) setError("Pick a partition first."); else { apply(deletePartition(setup, selected)); setSelected(null); } }}>Delete</button>
              <button type="button" className={dialogPrimary} onClick={() => apply(installTo(setup, selected ?? -1))}>Next</button>
            </div>
            <p className="mt-2 text-[#3f3f46]">Leave Size empty to use all the free space. On a blank disk, New also creates the Recovery, System and MSR partitions.</p>
          </div>
        ) : null}
        {oobe ? (
          <form className="mt-2" onSubmit={(event) => { event.preventDefault(); apply(finishOobe(setup, { region, keyboard, timeZone: zone, accountName: account, password })); }}>
            <p>Windows 11 is installed. Finish first-run setup.</p>
            <label className="mt-3 block">Country or region<select className={field} value={region} onChange={(event) => setRegion(event.target.value)}><option value="">Select…</option>{REGIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="mt-3 block">Keyboard layout<select className={field} value={keyboard} onChange={(event) => setKeyboard(event.target.value)}><option>US</option><option>United Kingdom</option></select></label>
            <label className="mt-3 block">Time zone<select className={field} value={zone} onChange={(event) => setZone(event.target.value)}><option value="">Select…</option>{TIME_ZONES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <p className="mt-3 text-[#3f3f46]">Sign-in options &gt; Domain join instead creates a local account.</p>
            <label className="mt-2 block">Local account name<input className={field} value={account} onChange={(event) => setAccount(event.target.value)} /></label>
            <label className="mt-3 block">Password<input type="password" autoComplete="off" className={field} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <button type="submit" className={`${dialogPrimary} mt-4`}>Finish</button>
          </form>
        ) : null}
        {error ? <p role="alert" className="mt-3 rounded bg-[#fde7e9] p-2 text-[#a4262c]">{error}</p> : null}
      </div>
    </div>
  );
}

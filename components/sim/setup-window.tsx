"use client";

import { useState } from "react";
import { BOOT_CHOICES, EDITIONS, REGIONS, TIME_ZONES, diskProblem, unallocatedMb } from "@/lib/sim/install";
import type { InstallAction, InstallState } from "@/lib/sim/types";
import { dialogButton, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";

const field = "mt-1 w-full max-w-sm rounded border border-[#8a8a8a] bg-white px-2 py-1 text-[#1a1a1a]";

function size(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

export function SetupWindow() {
  const { state, dispatch } = useSim();
  const install = state.install;
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [newSize, setNewSize] = useState("");
  const [region, setRegion] = useState(REGIONS[0]);
  const [zone, setZone] = useState(TIME_ZONES[1]);
  const [adminName, setAdminName] = useState("");
  const [password, setPassword] = useState("");
  const [deviceName, setDeviceName] = useState("");
  if (!install) return null;

  const act = (action: InstallAction) => dispatch({ type: "install", action });

  function restart() {
    setMessage("The PC restarted to the boot menu.");
    setSelected(null);
    act({ op: "restart" });
  }

  return (
    <div className="flex h-full flex-col bg-[#f3f6fb] text-sm text-[#1a1a1a]">
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <Step install={install} />
        {install.step === "boot" ? (
          <div>
            <h2 className="text-base font-semibold">Boot menu</h2>
            <p className="mt-1 text-[#3f3f46]">This is the firmware boot menu. Pick the device to start the PC from.</p>
            <ul className="mt-3 max-w-lg divide-y divide-[#e5e5e5] rounded border border-[#d4d4d8] bg-white">
              {BOOT_CHOICES.map((choice) => (
                <li key={choice.device} className="flex items-center gap-3 px-3 py-2">
                  <span className="flex-1">{choice.label}</span>
                  <button type="button" className={dialogButton} aria-label={`Boot from ${choice.label}`} onClick={() => {
                    if (choice.device === "uefi-usb" || choice.device === "legacy-usb") setMessage("");
                    else setMessage(choice.device === "disk" ? "No operating system was found on the internal drive. Choose another boot device." : "PXE boot failed: no DHCP or boot server answered. Choose another boot device.");
                    act({ op: "boot", device: choice.device });
                  }}>Boot</button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {install.step === "edition" ? (
          <div>
            <h2 className="text-base font-semibold">Select the edition of Windows to install</h2>
            <p className="mt-1 text-[#3f3f46]">Setup started in {install.bootMode === "UEFI" ? "UEFI" : "legacy BIOS"} mode. No product key is typed, so Setup asks which edition to install.</p>
            <ul className="mt-3 max-w-md divide-y divide-[#e5e5e5] rounded border border-[#d4d4d8] bg-white">
              {EDITIONS.map((edition) => (
                <li key={edition} className="flex items-center gap-3 px-3 py-2">
                  <span className="flex-1">{edition}</span>
                  <button type="button" className={dialogButton} aria-label={`Install ${edition}`} onClick={() => act({ op: "edition", edition })}>Select</button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {install.step === "type" ? (
          <div>
            <h2 className="text-base font-semibold">Which type of installation do you want?</h2>
            <div className="mt-3 max-w-lg space-y-2">
              <div className="rounded border border-[#d4d4d8] bg-[#f1f1f1] p-3 text-[#6b7280]">
                <p className="font-semibold">Upgrade: Install Windows and keep files, settings, and applications</p>
                <p>Not available. Setup was started from the installation media, not from inside Windows, and this drive has no Windows to upgrade.</p>
              </div>
              <div className="rounded border border-[#d4d4d8] bg-white p-3">
                <p className="font-semibold">Custom: Install Windows only (advanced)</p>
                <p className="text-[#3f3f46]">A clean install. Choose where to install it and set up the partitions.</p>
                <button type="button" className={`${dialogPrimary} mt-2`} onClick={() => act({ op: "type", type: "clean" })}>Custom: Install Windows only</button>
              </div>
            </div>
          </div>
        ) : null}
        {install.step === "disk" ? (
          <div>
            <h2 className="text-base font-semibold">Where do you want to install Windows?</h2>
            <table className="mt-3 w-full max-w-xl border border-[#d4d4d8] bg-white text-left">
              <thead><tr className="bg-[#f1f1f1]"><th className="px-2 py-1">Name</th><th className="px-2 py-1">Total size</th><th className="px-2 py-1">Type</th><th className="px-2 py-1"><span className="sr-only">Select</span></th></tr></thead>
              <tbody>
                {install.partitions.map((part, index) => (
                  <tr key={`${part.kind}-${index}`} className={selected === index ? "bg-[#cce4f7]" : ""}>
                    <td className="px-2 py-1">Drive 0 Partition {index + 1}: {part.label}</td>
                    <td className="px-2 py-1">{size(part.sizeMb)}</td>
                    <td className="px-2 py-1">{part.label}</td>
                    <td className="px-2 py-1"><button type="button" className={dialogButton} aria-pressed={selected === index} onClick={() => setSelected(index)}>Select</button></td>
                  </tr>
                ))}
                {unallocatedMb(install) > 0 ? (
                  <tr><td className="px-2 py-1">Drive 0 Unallocated Space</td><td className="px-2 py-1">{size(unallocatedMb(install))}</td><td className="px-2 py-1">Unallocated</td><td /></tr>
                ) : null}
              </tbody>
            </table>
            <div className="mt-3 flex max-w-xl flex-wrap items-end gap-2">
              <label className="text-[#3f3f46]" htmlFor="setup-size">Size in MB
                <input id="setup-size" inputMode="numeric" value={newSize} placeholder={String(unallocatedMb(install))} onChange={(event) => setNewSize(event.target.value)} className="ml-2 w-28 rounded border border-[#8a8a8a] bg-white px-2 py-1" />
              </label>
              <button type="button" className={dialogButton} disabled={unallocatedMb(install) < 1100} onClick={() => { act({ op: "new", sizeMb: Number(newSize) || unallocatedMb(install) }); setNewSize(""); setMessage(""); }}>New</button>
              <button type="button" className={dialogButton} disabled={selected === null} onClick={() => { act({ op: "delete", index: selected! }); setSelected(null); setMessage(""); }}>Delete</button>
            </div>
            <p role="status" className="mt-3 max-w-xl text-[#9a1c1c]">{diskProblem(install) ?? ""}</p>
            <button type="button" className={`${dialogPrimary} mt-2`} onClick={() => {
              if (!install.partitions.some((part) => part.kind === "primary")) setMessage("Select a partition for Windows. Click New to create one in the unallocated space.");
              else act({ op: "install" });
            }}>Install</button>
          </div>
        ) : null}
        {install.step === "oobe" ? (
          <form onSubmit={(event) => { event.preventDefault(); if (!adminName.trim() || !password) { setMessage("Type a user name and a password for the local administrator account."); return; } act({ op: "oobe", region, timeZone: zone, adminName, password, deviceName }); setMessage(""); }}>
            <h2 className="text-base font-semibold">Windows installed. Let&apos;s finish setting up.</h2>
            <p className="mt-1 text-[#3f3f46]">The PC restarted into the out-of-box experience. Note the password you choose and keep it in your password manager.</p>
            <label className="mt-3 block" htmlFor="oobe-region">Country or region</label>
            <select id="oobe-region" value={region} onChange={(event) => setRegion(event.target.value)} className={field}>{REGIONS.map((item) => <option key={item}>{item}</option>)}</select>
            <label className="mt-3 block" htmlFor="oobe-zone">Time zone</label>
            <select id="oobe-zone" value={zone} onChange={(event) => setZone(event.target.value)} className={field}>{TIME_ZONES.map((item) => <option key={item}>{item}</option>)}</select>
            <label className="mt-3 block" htmlFor="oobe-device">Name your device (optional)</label>
            <input id="oobe-device" value={deviceName} onChange={(event) => setDeviceName(event.target.value)} className={field} />
            <label className="mt-3 block" htmlFor="oobe-user">Local administrator user name</label>
            <input id="oobe-user" value={adminName} onChange={(event) => setAdminName(event.target.value)} className={field} autoComplete="off" />
            <label className="mt-3 block" htmlFor="oobe-password">Password</label>
            <input id="oobe-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={field} autoComplete="new-password" />
            <button type="submit" className={`${dialogPrimary} mt-4`}>Finish setup</button>
          </form>
        ) : null}
        {install.step === "done" ? (
          <div>
            <h2 className="text-base font-semibold">Windows is ready</h2>
            <dl className="mt-3 grid max-w-md grid-cols-[10rem_1fr] gap-y-1">
              <dt className="text-[#3f3f46]">Edition</dt><dd>{install.installedEdition}</dd>
              <dt className="text-[#3f3f46]">Boot mode</dt><dd>{install.bootMode}</dd>
              <dt className="text-[#3f3f46]">Partition style</dt><dd>{install.diskStyle}</dd>
              <dt className="text-[#3f3f46]">Region</dt><dd>{install.region}</dd>
              <dt className="text-[#3f3f46]">Time zone</dt><dd>{install.timeZone}</dd>
              <dt className="text-[#3f3f46]">Administrator</dt><dd>{install.adminName}</dd>
              <dt className="text-[#3f3f46]">Computer name</dt><dd>{state.pendingHostname ?? state.hostname}</dd>
            </dl>
            <p className="mt-3 max-w-md text-[#3f3f46]">Open Settings or PowerShell to rename the PC to the naming standard. If the install is wrong, restart to the boot menu and install again.</p>
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2 border-t border-[#d4d4d8] px-4 py-2">
        <span role="status" className="flex-1 text-[#3f3f46]">{message}</span>
        {install.step !== "boot" && install.step !== "oobe" ? <button type="button" className={dialogButton} onClick={restart}>Restart to the boot menu</button> : null}
      </div>
    </div>
  );
}

function Step({ install }: { install: InstallState }) {
  const names = { boot: "Boot", edition: "Edition", type: "Installation type", disk: "Disk", oobe: "Out-of-box setup", done: "Done" } as const;
  return <p className="mb-3 text-xs uppercase tracking-wide text-[#52525b]">Windows Setup · {names[install.step]}</p>;
}

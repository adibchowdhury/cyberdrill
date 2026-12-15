"use client";

import { useState } from "react";
import { notepadMessage, normalizePath } from "@/lib/sim/fs";
import type { MmcPayload, SimWindow } from "@/lib/sim/types";
import {
  consoleContent,
  CRASH_KEY,
  DUMP_TYPES,
  dumpType,
  effectOn,
  MACHINE_ENV_KEY,
  MANAGED_PAGEFILE,
  MEMORY_KEY,
  MMC_SNAPINS,
  pageFileManaged,
  pathEntries,
  registryValue,
  USER_ENV_KEY,
  VISUAL_EFFECTS,
  VISUAL_KEY,
  visualSetting,
} from "@/lib/sim/workstation";
import { Dialog, dialogButton, dialogFooter, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";

const quietButton = "inline-flex h-8 items-center rounded border border-[#d1d1d1] bg-white px-3 text-sm text-[#1a1a1a] outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:text-[#8a8a8a]";
const field = "h-8 rounded border border-[#8a8a8a] px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const listClass = "h-28 overflow-auto rounded border border-[#8a8a8a] bg-white text-sm";
const rowClass = "block w-full px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]";

type Dialogs = null | "performance" | "environment" | "recovery";

export function AdvancedTab() {
  const [open, setOpen] = useState<Dialogs>(null);
  return (
    <div className="space-y-4">
      <fieldset className="rounded border border-[#d1d1d1] p-3">
        <legend className="px-1">Performance</legend>
        <p>Visual effects, processor scheduling, memory usage, and virtual memory</p>
        <button type="button" className={`${quietButton} mt-2`} onClick={() => setOpen("performance")}>Settings...</button>
      </fieldset>
      <fieldset className="rounded border border-[#d1d1d1] p-3">
        <legend className="px-1">Startup and Recovery</legend>
        <p>System startup, system failure, and debugging information</p>
        <button type="button" className={`${quietButton} mt-2`} onClick={() => setOpen("recovery")}>Settings...</button>
      </fieldset>
      <button type="button" className={quietButton} onClick={() => setOpen("environment")}>Environment Variables...</button>
      {open === "performance" ? <PerformanceOptions onClose={() => setOpen(null)} /> : null}
      {open === "environment" ? <EnvironmentVariables onClose={() => setOpen(null)} /> : null}
      {open === "recovery" ? <StartupAndRecovery onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function PerformanceOptions({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useSim();
  const [tab, setTab] = useState<"effects" | "advanced">("effects");
  const [mode, setMode] = useState(visualSetting(state));
  const [effects, setEffects] = useState<Record<string, boolean>>(() => Object.fromEntries(VISUAL_EFFECTS.map((effect) => [effect.id, effectOn(state, effect)])));
  const [virtual, setVirtual] = useState(false);

  function choose(next: number) {
    setMode(next);
    if (next === 1) setEffects(Object.fromEntries(VISUAL_EFFECTS.map((effect) => [effect.id, true])));
    if (next === 2) setEffects(Object.fromEntries(VISUAL_EFFECTS.map((effect) => [effect.id, false])));
  }

  function toggle(id: string, on: boolean) {
    setEffects({ ...effects, [id]: on });
    setMode(3);
  }

  function save() {
    dispatch({ type: "reg.set", path: VISUAL_KEY, name: "VisualFXSetting", value: mode, create: true });
    for (const effect of VISUAL_EFFECTS) dispatch({ type: "reg.set", path: effect.key, name: effect.name, value: effects[effect.id] ? effect.on : effect.off, create: true });
    onClose();
  }

  return (
    <Dialog title="Performance Options" onClose={onClose}>
      <div className="mt-3 flex border-b border-[#e5e5e5]" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "effects"} className={`px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${tab === "effects" ? "border-b-2 border-[#0067c0] font-semibold" : ""}`} onClick={() => setTab("effects")}>Visual Effects</button>
        <button type="button" role="tab" aria-selected={tab === "advanced"} className={`px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${tab === "advanced" ? "border-b-2 border-[#0067c0] font-semibold" : ""}`} onClick={() => setTab("advanced")}>Advanced</button>
      </div>
      {tab === "effects" ? (
        <div className="mt-3 text-sm">
          <p>Select the settings you want to use for the appearance and performance of Windows on this computer.</p>
          {([[0, "Let Windows choose what's best for my computer"], [1, "Adjust for best appearance"], [2, "Adjust for best performance"], [3, "Custom:"]] as const).map(([value, label]) => (
            <label key={value} className="mt-1 flex items-center gap-2"><input type="radio" name="visual-mode" checked={mode === value} onChange={() => (value === 3 ? setMode(3) : choose(value))} /> {label}</label>
          ))}
          <div className="mt-2 ml-5 space-y-1">
            {VISUAL_EFFECTS.map((effect) => (
              <label key={effect.id} className="flex items-center gap-2"><input type="checkbox" checked={effects[effect.id]} onChange={(event) => toggle(effect.id, event.target.checked)} /> {effect.label}</label>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 text-sm">
          <fieldset className="rounded border border-[#d1d1d1] p-3">
            <legend className="px-1">Virtual memory</legend>
            <p>A paging file is an area on the hard disk that Windows uses as if it were RAM.</p>
            <p className="mt-1">Total paging file size for all drives: <strong>{pageFileManaged(state) ? "Managed by system" : `${pagingSize(state)} MB`}</strong></p>
            <button type="button" className={`${quietButton} mt-2`} onClick={() => setVirtual(true)}>Change...</button>
          </fieldset>
        </div>
      )}
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={save}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
      {virtual ? <VirtualMemory onClose={() => setVirtual(false)} /> : null}
    </Dialog>
  );
}

function pagingSize(state: ReturnType<typeof useSim>["state"]) {
  const value = String(registryValue(state, MEMORY_KEY, "PagingFiles") ?? "");
  return value.split(/\s+/)[1] ?? "0";
}

function VirtualMemory({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useSim();
  const [managed, setManaged] = useState(pageFileManaged(state));
  const [initial, setInitial] = useState(pagingSize(state));
  const [maximum, setMaximum] = useState(String(registryValue(state, MEMORY_KEY, "PagingFiles") ?? "").split(/\s+/)[2] ?? "0");
  const [problem, setProblem] = useState("");

  function save() {
    if (managed) dispatch({ type: "reg.set", path: MEMORY_KEY, name: "PagingFiles", value: MANAGED_PAGEFILE, create: true });
    else {
      const low = Number(initial);
      const high = Number(maximum);
      if (!Number.isInteger(low) || !Number.isInteger(high) || low < 0 || high < low) {
        setProblem("The initial size must be a whole number no larger than the maximum size.");
        return;
      }
      dispatch({ type: "reg.set", path: MEMORY_KEY, name: "PagingFiles", value: `C:\\pagefile.sys ${low} ${high}`, create: true });
    }
    onClose();
  }

  return (
    <Dialog title="Virtual Memory" onClose={onClose}>
      <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={managed} onChange={(event) => setManaged(event.target.checked)} /> Automatically manage paging file size for all drives</label>
      <fieldset className="mt-3 text-sm" disabled={managed}>
        <legend>Custom size for drive C:</legend>
        <label className="mt-1 flex items-center gap-2">Initial size (MB): <input className={`${field} w-24`} value={initial} onChange={(event) => setInitial(event.target.value)} /></label>
        <label className="mt-1 flex items-center gap-2">Maximum size (MB): <input className={`${field} w-24`} value={maximum} onChange={(event) => setMaximum(event.target.value)} /></label>
      </fieldset>
      {problem ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{problem}</p> : null}
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={save}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

function StartupAndRecovery({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useSim();
  const [value, setValue] = useState(dumpType(state));
  return (
    <Dialog title="Startup and Recovery" onClose={onClose}>
      <fieldset className="mt-3 text-sm">
        <legend>System failure</legend>
        <label className="mt-1 flex items-center gap-2"><input type="checkbox" defaultChecked /> Automatically restart</label>
        <label className="mt-2 block" htmlFor="dump-type">Write debugging information</label>
        <select id="dump-type" className={`${field} mt-1 w-full`} value={value} onChange={(event) => setValue(Number(event.target.value))}>
          {DUMP_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </fieldset>
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={() => { dispatch({ type: "reg.set", path: CRASH_KEY, name: "CrashDumpEnabled", value, create: true }); onClose(); }}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

function EnvironmentVariables({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useSim();
  const [editing, setEditing] = useState<null | "path">(null);
  const [adding, setAdding] = useState<null | "user" | "machine">(null);
  const rows = (key: string) => Object.entries(state.registry[key] ?? {}).map(([name, value]) => [name, String(value)] as const);
  return (
    <Dialog title="Environment Variables" onClose={onClose}>
      {([["User variables for Administrator", USER_ENV_KEY, "user"], ["System variables", MACHINE_ENV_KEY, "machine"]] as const).map(([label, key, scope]) => (
        <section key={scope} className="mt-3 text-sm" aria-label={label}>
          <h3 className="font-semibold">{label}</h3>
          <table className="mt-1 w-full border border-[#8a8a8a] bg-white text-left">
            <thead><tr><th className="px-2 py-1">Variable</th><th className="px-2 py-1">Value</th></tr></thead>
            <tbody>
              {rows(key).map(([name, value]) => (
                <tr key={name}><td className="px-2 py-1">{name}</td><td className="max-w-[18rem] truncate px-2 py-1">{value}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="mt-1 flex gap-2">
            <button type="button" className={quietButton} onClick={() => setAdding(scope)}>New...</button>
            {scope === "machine" ? <button type="button" className={quietButton} onClick={() => setEditing("path")}>Edit Path...</button> : null}
          </div>
        </section>
      ))}
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={onClose}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
      {editing ? <EditPath onClose={() => setEditing(null)} /> : null}
      {adding ? (
        <NewVariable
          title={adding === "user" ? "New User Variable" : "New System Variable"}
          onClose={() => setAdding(null)}
          onSave={(name, value) => {
            dispatch({ type: "reg.set", path: adding === "user" ? USER_ENV_KEY : MACHINE_ENV_KEY, name, value, create: true });
            setAdding(null);
          }}
        />
      ) : null}
    </Dialog>
  );
}

function NewVariable({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (name: string, value: string) => void }) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  return (
    <Dialog title={title} onClose={onClose}>
      <label className="mt-3 block text-sm" htmlFor="var-name">Variable name</label>
      <input id="var-name" className={`${field} w-full`} value={name} onChange={(event) => setName(event.target.value)} />
      <label className="mt-2 block text-sm" htmlFor="var-value">Variable value</label>
      <input id="var-value" className={`${field} w-full`} value={value} onChange={(event) => setValue(event.target.value)} />
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} disabled={!name.trim()} onClick={() => onSave(name.trim(), value)}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

function EditPath({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useSim();
  const [items, setItems] = useState(() => pathEntries(String(registryValue(state, MACHINE_ENV_KEY, "Path") ?? "")));
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <Dialog title="Edit environment variable" onClose={onClose}>
      <div className={`${listClass} mt-3`} role="listbox" aria-label="Path entries">
        {items.map((item, index) => (
          <button key={`${item}-${index}`} type="button" role="option" aria-selected={selected === index} className={`${rowClass} ${selected === index ? "bg-[#cce4f7]" : "hover:bg-black/5"}`} onClick={() => { setSelected(index); setDraft(item); }}>{item}</button>
        ))}
      </div>
      <label className="mt-2 block text-sm" htmlFor="path-entry">Entry</label>
      <input id="path-entry" className={`${field} w-full`} value={draft} onChange={(event) => setDraft(event.target.value)} />
      <div className="mt-2 flex gap-2">
        <button type="button" className={quietButton} disabled={!draft.trim()} onClick={() => { setItems([...items, draft.trim()]); setDraft(""); setSelected(null); }}>New</button>
        <button type="button" className={quietButton} disabled={selected === null || !draft.trim()} onClick={() => { if (selected !== null) setItems(items.map((item, index) => (index === selected ? draft.trim() : item))); }}>Edit</button>
        <button type="button" className={quietButton} disabled={selected === null} onClick={() => { setItems(items.filter((_, index) => index !== selected)); setSelected(null); setDraft(""); }}>Delete</button>
      </div>
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={() => { dispatch({ type: "reg.set", path: MACHINE_ENV_KEY, name: "Path", value: items.join(";"), create: true }); onClose(); }}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

export function MmcConsole({ win, payload }: { win: SimWindow; payload: MmcPayload }) {
  const { dispatch } = useSim();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const dirty = JSON.stringify(payload.snapins) !== payload.saved;
  const name = payload.path ? payload.path.split("\\").pop() ?? "Console1" : "Console1";

  function patch(next: Partial<MmcPayload>) {
    const merged = { ...payload, ...next };
    dispatch({ type: "ui.patch", id: win.id, title: `${merged.path ? (merged.path.split("\\").pop() ?? "Console1") : "Console1"} - [Console Root]`, payload: merged });
  }

  return (
    <div className="flex h-full flex-col bg-white text-sm text-[#1a1a1a]">
      <div className="flex items-center gap-2 border-b border-[#e5e5e5] bg-[#f3f3f3] px-3 py-2">
        <button type="button" className={quietButton} onClick={() => setAdding(true)}>Add/Remove Snap-in...</button>
        <button type="button" className={quietButton} onClick={() => setSaving(true)}>Save As...</button>
        <span className="ml-auto text-[#555]">{dirty ? `${name} (unsaved changes)` : name}</span>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="w-60 shrink-0 overflow-auto border-r border-[#e5e5e5] p-2" aria-label="Console tree">
          <p className="px-2 py-1 font-semibold">Console Root</p>
          {payload.snapins.length === 0 ? <p className="px-4 py-1 text-[#555]">No snap-ins added.</p> : null}
          {payload.snapins.map((snapin) => (
            <button key={snapin} type="button" className={`${rowClass} pl-5 ${selected === snapin ? "bg-[#cce4f7]" : "hover:bg-black/5"}`} onClick={() => setSelected(snapin)}>{snapin}</button>
          ))}
        </nav>
        <div className="min-w-0 flex-1 overflow-auto p-4">
          {selected && payload.snapins.includes(selected) ? <p>{selected} is loaded in this console.</p> : <p className="text-[#555]">Select a snap-in in the console tree. Use Add/Remove Snap-in to build the console, then save it with Save As.</p>}
        </div>
      </div>
      {adding ? (
        <AddSnapins current={payload.snapins} onClose={() => setAdding(false)} onSave={(snapins) => { patch({ snapins }); setAdding(false); }} />
      ) : null}
      {saving ? (
        <SaveConsole
          initial={payload.path ?? "C:\\Users\\Administrator\\Documents\\Console1.msc"}
          onClose={() => setSaving(false)}
          onSave={(path) => {
            const absolute = normalizePath(path, "C:\\");
            const error = dispatch({ type: "fs.write", path: absolute, cwd: "C:\\", content: consoleContent(payload.snapins), channel: "explorer" });
            if (error) return notepadMessage(error);
            patch({ path: absolute, saved: JSON.stringify(payload.snapins) });
            setSaving(false);
            return "";
          }}
        />
      ) : null}
    </div>
  );
}

function AddSnapins({ current, onClose, onSave }: { current: string[]; onClose: () => void; onSave: (snapins: string[]) => void }) {
  const [chosen, setChosen] = useState(current);
  const [pick, setPick] = useState<string | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  return (
    <Dialog title="Add or Remove Snap-ins" onClose={onClose}>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p>Available snap-ins</p>
          <div className={listClass} role="listbox" aria-label="Available snap-ins">
            {MMC_SNAPINS.map((snapin) => (
              <button key={snapin} type="button" role="option" aria-selected={pick === snapin} className={`${rowClass} ${pick === snapin ? "bg-[#cce4f7]" : "hover:bg-black/5"}`} onClick={() => setPick(snapin)}>{snapin}</button>
            ))}
          </div>
          <button type="button" className={`${quietButton} mt-2`} disabled={!pick || chosen.includes(pick)} onClick={() => { if (pick) setChosen([...chosen, pick]); }}>Add &gt;</button>
        </div>
        <div>
          <p>Selected snap-ins</p>
          <div className={listClass} role="listbox" aria-label="Selected snap-ins">
            {chosen.map((snapin) => (
              <button key={snapin} type="button" role="option" aria-selected={remove === snapin} className={`${rowClass} ${remove === snapin ? "bg-[#cce4f7]" : "hover:bg-black/5"}`} onClick={() => setRemove(snapin)}>{snapin}</button>
            ))}
          </div>
          <button type="button" className={`${quietButton} mt-2`} disabled={!remove} onClick={() => { setChosen(chosen.filter((item) => item !== remove)); setRemove(null); }}>Remove</button>
        </div>
      </div>
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={() => onSave(chosen)}>OK</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

function SaveConsole({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (path: string) => string }) {
  const [path, setPath] = useState(initial);
  const [problem, setProblem] = useState("");
  return (
    <Dialog title="Save As" onClose={onClose}>
      <label className="mt-3 block text-sm" htmlFor="console-path">File name</label>
      <input id="console-path" className={`${field} w-full`} value={path} onChange={(event) => setPath(event.target.value)} />
      {problem ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{problem}</p> : null}
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={() => { const text = /\.msc$/i.test(path.trim()) ? path.trim() : `${path.trim()}.msc`; setProblem(onSave(text)); }}>Save</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

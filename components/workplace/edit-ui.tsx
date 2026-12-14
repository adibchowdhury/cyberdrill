"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { Box, Cable, Monitor, Plug, Search, Server, Shield } from "lucide-react";
import { useWorkplace } from "@/components/workplace/context";
import { getThumbVersion, subscribeThumbnails, ThumbnailBaker, thumbnailUrl } from "@/components/workplace/thumbnails";
import { editToast, getEdit, importEditEnvironment } from "@/components/workplace/edit-session";
import { CATALOG, CATALOG_CATEGORIES, type CatalogCategory, type CatalogItem } from "@/lib/workplace/catalog";
import { isRackPlacement, windowsDesk, type Device, type Rack } from "@/lib/workplace/types";

const COLLAPSE_KEY = "cyberdrill:workplace-catalog-collapsed";
const HINT_KEY = "cyberdrill:workplace-edit-hint";

const control = "pointer-events-auto h-8 rounded-lg border border-line bg-surface px-2 text-xs font-semibold text-foreground shadow-sm outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent";

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function readHint() {
  try {
    return localStorage.getItem(HINT_KEY) !== "1";
  } catch {
    return false;
  }
}

function badge(item: CatalogItem) {
  if (item.rackUnits) return `${item.rackUnits}U`;
  if (item.uHeight) return `${item.uHeight}U`;
  return `${item.cells[0]}×${item.cells[1]}`;
}

function Icon({ category }: { category: CatalogCategory }) {
  const common = "h-8 w-8 text-muted";
  if (category === "Workstations") return <Monitor className={common} />;
  if (category === "Servers") return <Server className={common} />;
  if (category === "Networking") return <Cable className={common} />;
  if (category === "Racks and Power") return <Plug className={common} />;
  if (category === "Security") return <Shield className={common} />;
  return <Box className={common} />;
}

export function EditChrome() {
  const state = useWorkplace();
  const collapsed = useSyncExternalStore(subscribeStorage, readCollapsed, () => false);
  const hint = useSyncExternalStore(subscribeStorage, readHint, () => false);
  const thumbs = useSyncExternalStore(subscribeThumbnails, getThumbVersion, () => 0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CatalogCategory>("Workstations");
  const [bake, setBake] = useState(state.editing);
  if (state.editing && !bake) setBake(true);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const current = state.toasts[0];
    if (!current) return;
    const timer = window.setTimeout(() => state.dismissToast(current.id), 5000);
    return () => window.clearTimeout(timer);
  }, [state]);
  if (!state.editing) return null;
  const items = CATALOG.filter((item) => item.category === category && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  function toggleCollapsed() {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    } catch {
      return;
    }
    window.dispatchEvent(new Event("storage"));
  }
  function dismissHint() {
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      return;
    }
    window.dispatchEvent(new Event("storage"));
  }
  function onImport(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    void picked.text().then((text) => {
      try {
        importEditEnvironment(JSON.parse(text) as never);
      } catch {
        editToast("That file is not valid JSON.");
      }
    });
  }
  function onExport() {
    const blob = new Blob([JSON.stringify(getEdit().config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "harborline-environment.json";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      {bake ? <ThumbnailBaker /> : null}
      <div className="pointer-events-auto absolute top-12 left-1/2 z-30 flex max-w-full -translate-x-1/2 flex-wrap justify-center gap-1" role="toolbar" aria-label="Edit tools">
        <Tool label="Select (V)" pressed={state.editTool === "select"} onClick={() => state.setEditTool("select")} />
        <Tool label="Cable (C)" pressed={state.editTool === "cable"} onClick={() => state.setEditTool("cable")} />
        <Tool label="Delete (X)" pressed={state.editTool === "delete"} onClick={() => state.setEditTool("delete")} />
        <button type="button" className={control} disabled={!state.canUndo} onClick={state.undoEdit}>Undo</button>
        <button type="button" className={control} disabled={!state.canRedo} onClick={state.redoEdit}>Redo</button>
        <Tool label="Grid" pressed={state.gridOn} onClick={state.toggleEditGrid} />
        <button type="button" className={control} onClick={state.resetEditEnvironment}>Reset</button>
        <button type="button" className={control} onClick={onExport}>Export</button>
        <button type="button" className={control} onClick={() => file.current?.click()}>Import</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={onImport} />
      </div>
      <aside className={`pointer-events-auto absolute top-16 bottom-2 left-0 z-20 overflow-hidden rounded-xl border border-line bg-surface shadow-sm ${collapsed ? "w-11" : "w-80"}`}>
        <button type="button" className="grid h-11 w-11 place-items-center text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent" aria-label={collapsed ? "Expand hardware" : "Collapse hardware"} onClick={toggleCollapsed}>
          <Box className="h-4 w-4" />
        </button>
        {collapsed ? null : (
          <div className="flex h-[calc(100%-2.75rem)] flex-col px-3 pb-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-2 left-2 h-4 w-4 text-muted" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search hardware" className="h-8 w-full rounded-lg border border-line bg-raised pr-2 pl-8 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent" />
            </label>
            <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label="Hardware categories">
              {CATALOG_CATEGORIES.map((entry) => (
                <button key={entry} type="button" role="tab" aria-selected={category === entry} className={`h-7 rounded-lg px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent ${category === entry ? "bg-selected font-semibold text-accent" : "text-muted hover:bg-raised"}`} onClick={() => setCategory(entry)}>
                  {entry}
                </button>
              ))}
            </div>
            <div className="mt-2 grid flex-1 grid-cols-2 content-start gap-2 overflow-auto">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  draggable
                  onDragStart={() => state.beginPlace(item.id)}
                  onClick={() => state.beginPlace(item.id)}
                  className={`rounded-lg border p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.placing?.itemId === item.id ? "border-accent bg-selected" : "border-line hover:bg-raised"}`}
                >
                  <Thumb id={item.id} category={item.category} revision={thumbs} />
                  <span className="mt-1 block text-xs font-semibold text-foreground">{item.name}</span>
                  <span className="mt-1 inline-flex rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">{badge(item)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
      {state.editSelection ? <Properties /> : null}
      {state.picker ? (
        <div className="pointer-events-auto absolute top-24 left-1/2 z-40 w-64 -translate-x-1/2 rounded-xl border border-line bg-surface p-3 shadow-sm">
          <p className="text-sm font-semibold text-foreground">Choose a port</p>
          <ul className="mt-2 space-y-1">
            {state.picker.choices.map((choice, index) => (
              <li key={`${choice.port.id}-${choice.other.id}`}>
                <button type="button" className="w-full rounded-md px-2 py-1 text-left text-sm text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" onClick={() => state.chooseCable(index)}>
                  {choice.port.label} to {choice.other.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {hint ? (
        <div className="pointer-events-auto absolute bottom-3 left-[21rem] z-30 max-w-[280px] rounded-xl border border-line bg-surface p-3 text-sm leading-6 text-muted shadow-sm">
          <p>Pick hardware on the left and place it on the grid. Click anything to select it, press Delete to remove it. R rotate · C cable · Ctrl+Z undo.</p>
          <button type="button" className="mt-2 text-sm font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={dismissHint}>Dismiss</button>
        </div>
      ) : null}
      <div className="pointer-events-none absolute right-3 bottom-24 z-40 flex w-72 flex-col gap-2">
        {state.toasts.map((toast) => (
          <button key={toast.id} type="button" className="pointer-events-auto rounded-lg border border-line bg-surface px-3 py-2 text-left text-sm text-foreground shadow-sm" onClick={() => state.dismissToast(toast.id)}>
            {toast.message}
          </button>
        ))}
      </div>
      {state.dialog ? (
        <div className="pointer-events-auto absolute inset-0 z-50 grid place-items-center bg-black/35">
          <div role="dialog" aria-modal="true" className="w-[min(24rem,calc(100%-2rem))] rounded-xl border border-line bg-surface p-5 shadow-sm">
            <p className="text-sm leading-6 text-foreground">{state.dialog.message}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={control} onClick={state.closeEditDialog}>Cancel</button>
              <button type="button" className={control} onClick={state.confirmEditDialog}>{state.dialog.confirm}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Tool({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`${control} ${pressed ? "bg-selected text-accent" : ""}`} aria-pressed={pressed} onClick={onClick}>
      {label}
    </button>
  );
}

function Thumb({ id, category, revision }: { id: string; category: CatalogCategory; revision: number }) {
  const url = thumbnailUrl(id);
  void revision;
  if (!url) {
    return (
      <span className="grid h-16 place-items-center rounded-md bg-raised">
        <Icon category={category} />
      </span>
    );
  }
  return <span role="img" aria-label="" className="block h-16 w-full rounded-md bg-cover bg-center" style={{ backgroundImage: `url("${url}")` }} />;
}

function Properties() {
  const { env, editSelection, startMove, rotatePlacement, duplicateSelection, deleteSelection, openComputer } = useWorkplace();
  if (!editSelection) return null;
  if (editSelection.kind === "link") {
    const link = env.config.links.find((item) => item.id === editSelection.id);
    if (!link) return null;
    const from = env.devices.get(link.from.deviceId);
    const to = env.devices.get(link.to.deviceId);
    return (
      <aside className="pointer-events-auto absolute top-16 right-0 z-20 max-h-[calc(100%-5rem)] w-[min(22rem,100%)] overflow-auto rounded-xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Cable</h2>
        <p className="mt-2 text-sm text-foreground">{from?.hostname ?? link.from.deviceId} {link.from.portId}</p>
        <p className="text-sm text-foreground">{to?.hostname ?? link.to.deviceId} {link.to.portId}</p>
        <p className="mt-2 text-sm text-muted">{link.medium}</p>
        <button type="button" className={`${control} mt-4`} onClick={deleteSelection}>Delete</button>
      </aside>
    );
  }
  if (editSelection.kind === "rack") {
    const rack = env.racks.get(editSelection.id);
    if (!rack) return null;
    return <RackProperties rack={rack} />;
  }
  const device = env.devices.get(editSelection.id);
  if (!device) return null;
  return (
    <aside className="pointer-events-auto absolute top-16 right-0 z-20 max-h-[calc(100%-5rem)] w-[min(22rem,100%)] overflow-auto rounded-xl border border-line bg-surface p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">{device.model}</h2>
      <Fields device={device} />
      <ul className="mt-4 space-y-1 text-sm">
        {device.ports.map((port) => {
          const peer = env.config.links.find((link) => link.from.portId === port.id || link.to.portId === port.id);
          return (
            <li key={port.id} className="flex justify-between gap-2 text-foreground">
              <span>{port.label}</span>
              <span className="text-muted">{peer ? "Connected" : "Open"}</span>
            </li>
          );
        })}
      </ul>
      {isRackPlacement(device.placement) ? <p className="mt-3 text-sm text-muted">U{device.placement.uPosition} · {device.placement.uHeight}U</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={control} onClick={startMove}>Move</button>
        <button type="button" className={control} onClick={rotatePlacement}>Rotate</button>
        <button type="button" className={control} onClick={duplicateSelection}>Duplicate</button>
        <button type="button" className={control} onClick={deleteSelection}>Delete</button>
      </div>
      {windowsDesk(device) ? (
        <button type="button" className={`${control} mt-3`} onClick={() => openComputer(device.id)}>Use this computer</button>
      ) : null}
    </aside>
  );
}

function Fields({ device }: { device: Device }) {
  const { updateDevice } = useWorkplace();
  const [hostname, setHostname] = useState(device.hostname);
  const [role, setRole] = useState(device.role);
  const [notes, setNotes] = useState(device.notes ?? "");
  const [seen, setSeen] = useState(device.id);
  if (seen !== device.id) {
    setSeen(device.id);
    setHostname(device.hostname);
    setRole(device.role);
    setNotes(device.notes ?? "");
  }
  return (
    <div className="mt-3 space-y-2 text-sm">
      <label className="block text-muted">
        Hostname
        <input value={hostname} onChange={(event) => setHostname(event.target.value)} onBlur={() => updateDevice(device.id, { hostname })} className="mt-1 h-8 w-full rounded-lg border border-line bg-raised px-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent" />
      </label>
      <label className="block text-muted">
        Role
        <input value={role} onChange={(event) => setRole(event.target.value)} onBlur={() => updateDevice(device.id, { role })} className="mt-1 h-8 w-full rounded-lg border border-line bg-raised px-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent" />
      </label>
      <label className="block text-muted">
        Notes
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} onBlur={() => updateDevice(device.id, { notes })} className="mt-1 h-20 w-full rounded-lg border border-line bg-raised px-2 py-1 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent" />
      </label>
    </div>
  );
}

function RackProperties({ rack }: { rack: Rack }) {
  const { env, startMove, rotatePlacement, duplicateSelection, deleteSelection, relocateUnit } = useWorkplace();
  const mounted = env.config.devices.filter((device) => isRackPlacement(device.placement) && device.placement.rackId === rack.id);
  return (
    <aside className="pointer-events-auto absolute top-16 right-0 z-20 max-h-[calc(100%-5rem)] w-[min(22rem,100%)] overflow-auto rounded-xl border border-line bg-surface p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">{rack.name}</h2>
      <p className="text-sm text-muted">{rack.units}U {rack.kind}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={control} onClick={startMove}>Move</button>
        <button type="button" className={control} onClick={rotatePlacement}>Rotate</button>
        <button type="button" className={control} onClick={duplicateSelection}>Duplicate</button>
        <button type="button" className={control} onClick={deleteSelection}>Delete</button>
      </div>
      <ol className="mt-4 max-h-80 space-y-1 overflow-auto text-sm">
        {Array.from({ length: rack.units }, (_, index) => rack.units - index).map((unit) => {
          const device = mounted.find((item) => isRackPlacement(item.placement) && item.placement.uPosition === unit);
          return (
            <li
              key={unit}
              className="flex items-center justify-between gap-2 rounded-md border border-line px-2 py-1"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const id = event.dataTransfer.getData("text/plain");
                if (id) relocateUnit(id, unit);
              }}
            >
              <span className="text-muted">U{unit}</span>
              {device ? (
                <span draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", device.id)} className="cursor-grab text-foreground">
                  {device.hostname}
                </span>
              ) : (
                <span className="text-muted">Empty</span>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

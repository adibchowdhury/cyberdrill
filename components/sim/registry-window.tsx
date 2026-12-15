"use client";

import { useState } from "react";
import { lookup, normalizePath } from "@/lib/sim/fs";
import { dword, exportText, fullKeyName, keyOf, parseRegFile, subkeysOf } from "@/lib/sim/registry";
import type { SimWindow } from "@/lib/sim/types";
import { Dialog, dialogButton, dialogField, dialogFooter, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";

const ROOT = "HKLM:";

export function RegistryWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app !== "registry") return null;
  return <RegistryBody win={win} selected={payload.selected} />;
}

type DialogState = null | { kind: "edit"; name: string } | { kind: "export" } | { kind: "import" };

function RegistryBody({ win, selected }: { win: SimWindow; selected: string }) {
  const { state, dispatch } = useSim();
  const [open, setOpen] = useState<Record<string, boolean>>({ "hklm:": true });
  const [dialog, setDialog] = useState<DialogState>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const keyName = keyOf(state, selected);
  const values = keyName ? state.registry[keyName] : {};
  const rows = Object.entries(values);

  function select(path: string) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "registry", selected: path } });
    setMessage("");
  }

  function closeDialog() {
    setDialog(null);
    setProblem("");
  }

  function startEdit(name: string) {
    setText(String(values[name]));
    setProblem("");
    setDialog({ kind: "edit", name });
  }

  function saveEdit(name: string) {
    const current = values[name];
    if (typeof current === "number") {
      const base = text.trim();
      const parsed = /^0x[0-9a-f]+$/i.test(base) ? parseInt(base, 16) : /^\d+$/.test(base) ? Number(base) : Number.NaN;
      if (!Number.isFinite(parsed) || parsed > 0xffffffff) {
        setProblem("The value is not valid. Enter a whole number from 0 to 4294967295.");
        return;
      }
      dispatch({ type: "reg.set", path: selected, name, value: parsed });
    } else dispatch({ type: "reg.set", path: selected, name, value: text });
    closeDialog();
  }

  function doExport() {
    const path = normalizePath(text.trim(), "C:\\");
    const content = exportText(state, selected);
    const exists = Boolean(lookup(state.fs, path).node);
    const error = dispatch(exists ? { type: "fs.write", path, cwd: "C:\\", content, channel: "explorer" } : { type: "fs.create", path, cwd: "C:\\", item: "file", content, channel: "explorer" });
    if (error) {
      setProblem(error.code === "not-found" ? "The folder does not exist. Create it first, then export again." : "The file could not be saved.");
      return;
    }
    setMessage(`Exported ${fullKeyName(selected)} to ${path}.`);
    closeDialog();
  }

  function doImport() {
    const path = normalizePath(text.trim(), "C:\\");
    const found = lookup(state.fs, path);
    if (!found.node || found.node.type !== "file") {
      setProblem("The file could not be found.");
      return;
    }
    const keys = parseRegFile(found.node.content ?? "");
    if (!keys) {
      setProblem("Cannot import the file: it is not a registry script.");
      return;
    }
    for (const item of keys) for (const [name, value] of Object.entries(item.values)) dispatch({ type: "reg.set", path: item.key, name, value });
    setMessage(`The keys and values contained in ${path} have been successfully added to the registry.`);
    closeDialog();
  }

  return (
    <div className="flex h-full flex-col bg-white text-sm text-[#1a1a1a]">
      <div className="flex items-center gap-2 border-b border-[#d4d4d8] px-2 py-1">
        <button type="button" className={dialogButton} onClick={() => { setText(""); setProblem(""); setDialog({ kind: "import" }); }}>Import…</button>
        <button type="button" className={dialogButton} disabled={!keyName} onClick={() => { setText(""); setProblem(""); setDialog({ kind: "export" }); }}>Export…</button>
        <span className="min-w-0 flex-1 truncate rounded border border-[#d4d4d8] bg-[#f6f6f6] px-2 py-1" aria-label="Address">Computer\{fullKeyName(selected).replace("HKLM:", "HKEY_LOCAL_MACHINE")}</span>
      </div>
      <div className="flex min-h-0 flex-1">
        <div role="tree" aria-label="Registry keys" className="w-64 shrink-0 overflow-auto border-r border-[#d4d4d8] p-1">
          <Node state={state} path={ROOT} label="HKEY_LOCAL_MACHINE" depth={0} open={open} setOpen={setOpen} selected={selected} onSelect={select} />
        </div>
        <div className="min-w-0 flex-1 overflow-auto">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-[#f6f6f6]">
              <tr>
                <th className="px-2 py-1 font-semibold">Name</th>
                <th className="px-2 py-1 font-semibold">Type</th>
                <th className="px-2 py-1 font-semibold">Data</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-2 py-1 text-[#555]" colSpan={3}>{keyName ? "(value not set)" : "This key has no values."}</td>
                </tr>
              ) : null}
              {rows.map(([name, value]) => (
                <tr key={name} className="hover:bg-black/[0.04]">
                  <td className="px-2 py-1">
                    <button type="button" className="text-left underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => startEdit(name)} aria-label={`Modify ${name}`}>{name}</button>
                  </td>
                  <td className="px-2 py-1">{typeof value === "number" ? "REG_DWORD" : "REG_SZ"}</td>
                  <td className="px-2 py-1">{typeof value === "number" ? `0x${dword(value).slice(6)} (${value})` : value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="h-6 truncate border-t border-[#e5e5e5] bg-[#f6f6f6] px-3 py-0.5 text-xs" role="status">{message || `Computer\\${fullKeyName(selected).replace("HKLM:", "HKEY_LOCAL_MACHINE")}`}</div>
      {dialog?.kind === "edit" ? (
        <Dialog title={typeof values[dialog.name] === "number" ? "Edit DWORD (32-bit) Value" : "Edit String"} onClose={closeDialog}>
          <label className="block text-sm font-semibold" htmlFor="reg-name">Value name</label>
          <input id="reg-name" readOnly value={dialog.name} className={dialogField} />
          <label className="mt-3 block text-sm font-semibold" htmlFor="reg-data">Value data</label>
          <input id="reg-data" value={text} onChange={(event) => setText(event.target.value)} className={dialogField} />
          {problem ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{problem}</p> : null}
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => saveEdit(dialog.name)}>OK</button>
            <button type="button" className={dialogButton} onClick={closeDialog}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
      {dialog?.kind === "export" || dialog?.kind === "import" ? (
        <Dialog title={dialog.kind === "export" ? "Export Registry File" : "Import Registry File"} onClose={closeDialog}>
          <label className="block text-sm font-semibold" htmlFor="reg-file">{dialog.kind === "export" ? "Save the selected branch to this file" : "File to import"}</label>
          <input id="reg-file" value={text} onChange={(event) => setText(event.target.value)} placeholder="C:\Backup\example.reg" className={dialogField} />
          {problem ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{problem}</p> : null}
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={dialog.kind === "export" ? doExport : doImport}>{dialog.kind === "export" ? "Save" : "Open"}</button>
            <button type="button" className={dialogButton} onClick={closeDialog}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

function Node({
  state,
  path,
  label,
  depth,
  open,
  setOpen,
  selected,
  onSelect,
}: {
  state: ReturnType<typeof useSim>["state"];
  path: string;
  label: string;
  depth: number;
  open: Record<string, boolean>;
  setOpen: (next: Record<string, boolean>) => void;
  selected: string;
  onSelect: (path: string) => void;
}) {
  const children = subkeysOf(state, path);
  const expanded = Boolean(open[path.toLowerCase()] ?? open[path]);
  const active = selected.toLowerCase() === path.toLowerCase();
  return (
    <div role="none">
      <div role="treeitem" aria-selected={active} aria-expanded={children.length ? expanded : undefined} className="flex items-center" style={{ paddingLeft: depth * 14 }}>
        <button
          type="button"
          className="w-5 shrink-0 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
          aria-label={children.length ? `${expanded ? "Collapse" : "Expand"} ${label}` : undefined}
          disabled={!children.length}
          onClick={() => setOpen({ ...open, [path.toLowerCase()]: !expanded })}
        >
          {children.length ? (expanded ? "▾" : "▸") : ""}
        </button>
        <button
          type="button"
          className={`min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${active ? "bg-[#cce4f7]" : "hover:bg-black/[0.05]"}`}
          onClick={() => onSelect(path)}
        >
          {label}
        </button>
      </div>
      {expanded ? (
        <div role="group">
          {children.map((name) => (
            <Node key={name} state={state} path={`${path}\\${name}`} label={name} depth={depth + 1} open={open} setOpen={setOpen} selected={selected} onSelect={onSelect} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

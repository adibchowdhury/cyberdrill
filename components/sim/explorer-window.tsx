"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent } from "react";
import { ArrowUp, ChevronLeft, ChevronRight, ClipboardPaste, Copy, FolderPlus, HardDrive, Home, MoreHorizontal, Scissors, Search, Share2, Trash2 } from "lucide-react";
import { formatCmdDate, formatNumber } from "@/lib/sim/format";
import { copyName, driveOf, explorerMessage, fileTypeName, folderBytes, lookup, normalizePath, sizeOnDisk, uniqueName, visibleInExplorer } from "@/lib/sim/fs";
import { allows } from "@/lib/sim/security";
import type { Ace, ExplorerPayload, FsNode, Right, SimWindow } from "@/lib/sim/types";
import { Dialog, dialogButton, dialogField, dialogFooter, dialogPrimary, menuPanel, menuRow } from "./dialog";
import { useSim } from "./sim-context";
import { menuPoint } from "./sim-stage";

/** Room the longest right-click menu needs. */
const MENU_SIZE = { width: 212, height: 264 };

const QUICK = [
  ["Desktop", "C:\\Users\\Administrator\\Desktop"],
  ["Documents", "C:\\Users\\Administrator\\Documents"],
  ["Downloads", "C:\\Users\\Administrator\\Downloads"],
] as const;

export function ExplorerWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app !== "explorer") return null;
  return <ExplorerBody win={win} payload={payload} />;
}

function ExplorerBody({ win, payload }: { win: SimWindow; payload: ExplorerPayload }) {
  const { state, dispatch, openLaunch } = useSim();
  const [addressPath, setAddressPath] = useState(payload.path);
  const [address, setAddress] = useState(payload.path);
  if (addressPath !== payload.path) {
    setAddressPath(payload.path);
    setAddress(payload.path);
  }
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState<{ x: number; y: number; name: string | null } | null>(null);
  const [rename, setRename] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [properties, setProperties] = useState<string | null>(null);
  const [alertText, setAlertText] = useState("");
  const [permanent, setPermanent] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [editingAddress, setEditingAddress] = useState(false);
  const [barMenu, setBarMenu] = useState<null | "new" | "sort" | "view" | "more">(null);
  const [clip, setClip] = useState<null | { mode: "copy" | "cut"; path: string; name: string }>(null);

  useEffect(() => {
    if (!menu) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  function navigate(path: string, mode: "push" | "back" | "forward") {
    let history = payload.history;
    let index = payload.index;
    if (mode === "push") {
      history = [...history.slice(0, index + 1), path];
      index = history.length - 1;
    } else if (mode === "back" && index > 0) index -= 1;
    else if (mode === "forward" && index < history.length - 1) index += 1;
    else return;
    const title = history[index] === "This PC" ? "This PC" : history[index].split("\\").filter(Boolean).pop() || "File Explorer";
    dispatch({
      type: "ui.patch",
      id: win.id,
      title,
      payload: { ...payload, path: history[index], history, index },
    });
    setError("");
    setSelected(null);
    setFilter("");
    setEditingAddress(false);
  }

  function pasteItem() {
    if (!clip || payload.path === "This PC") return;
    const parent = lookup(state.fs, payload.path).node;
    if (!parent || parent.type === "file") return;
    const name = clip.mode === "copy" ? copyName(state.fs, parent, clip.name) : clip.name;
    const error = dispatch({ type: clip.mode === "copy" ? "fs.copy" : "fs.move", from: clip.path, to: `${payload.path}\\${name}`, cwd: payload.path, recurse: true, force: false, channel: "explorer" });
    if (error) setAlertText(explorerMessage(error));
    if (clip.mode === "cut" && !error) setClip(null);
  }

  function openPath(input: string) {
    const trimmed = input.trim();
    if (trimmed.toLowerCase() === "this pc") {
      navigate("This PC", "push");
      return;
    }
    const absolute = normalizePath(trimmed, "C:\\");
    if (!lookup(state.fs, absolute).node) {
      setError(`Windows can't find '${trimmed}'. Check the spelling and try again.`);
      return;
    }
    navigate(absolute, "push");
  }

  function createItem(item: "directory" | "file") {
    if (payload.path === "This PC") return;
    const found = lookup(state.fs, payload.path);
    if (!found.node || found.node.type === "file") return;
    const name = item === "directory" ? uniqueName(state.fs, found.node, "New folder") : uniqueName(state.fs, found.node, "New Text Document", ".txt");
    const error = dispatch({ type: "fs.create", path: `${payload.path}\\${name}`, cwd: payload.path, item, content: "", channel: "explorer" });
    if (error) setAlertText(explorerMessage(error));
    setSelected(name);
    setMenu(null);
  }

  const nodes = visibleNodes(state, payload);
  const listed = sortNodes(nodes, payload).filter((node) => !filter || node.name.toLowerCase().includes(filter.toLowerCase()));
  const selectedNode = nodes.find((node) => node.name === selected) ?? null;
  const crumbs = payload.path === "This PC" ? ["This PC"] : payload.path.replace(/\\$/, "").split("\\");

  function removeItem(name: string, forever: boolean) {
    const path = `${payload.path}\\${name}`;
    const error = forever
      ? dispatch({ type: "fs.remove", path, cwd: payload.path, recurse: true, force: true, channel: "explorer" })
      : dispatch({ type: "fs.recycle", path, cwd: payload.path });
    if (error) setAlertText(explorerMessage(error));
    setPermanent(null);
    setMenu(null);
  }

  function onKey(event: ReactKeyboardEvent) {
    if (event.key !== "Delete" || !selected || payload.path === "This PC") return;
    event.preventDefault();
    if (event.shiftKey) setPermanent(selected);
    else removeItem(selected, false);
  }

  function openNode(node: FsNode) {
    if (payload.path === "This PC") {
      navigate("C:\\", "push");
      return;
    }
    const path = `${payload.path.replace(/\\$/, "")}\\${node.name}`;
    if (node.type !== "file") {
      if (!allows(state.fs, node, state.currentUser, "ListDirectory")) {
        setAlertText("You need permission to perform this action.");
        return;
      }
      navigate(path, "push");
      return;
    }
    if (!allows(state.fs, node, state.currentUser, "Read") || node.lockedBy) {
      setAlertText(node.lockedBy ? "The process cannot access the file because it is being used by another process." : "You need permission to perform this action.");
      return;
    }
    if (node.name.toLowerCase().endsWith(".txt") || node.type === "file") openLaunch({ kind: "notepad", path });
  }

  return (
    <div className="flex h-full flex-col bg-white text-[#1a1a1a]" onMouseDown={() => { setMenu(null); setBarMenu(null); }} onKeyDown={onKey}>
      <div className="flex h-9 items-center gap-1 border-b border-[#e5e5e5] px-2 text-sm">
        <div className="relative">
          <button type="button" aria-label="New" className={toolClass} onClick={() => setBarMenu(barMenu === "new" ? null : "new")}><FolderPlus className="h-4 w-4" aria-hidden="true" />New</button>
          {barMenu === "new" ? (
            <div className={`absolute top-8 left-0 z-20 min-w-44 ${menuPanel}`}>
              <button type="button" className={menuRow} onClick={() => { createItem("directory"); setBarMenu(null); }}>Folder</button>
              <button type="button" className={menuRow} onClick={() => { createItem("file"); setBarMenu(null); }}>Text Document</button>
            </div>
          ) : null}
        </div>
        <button type="button" aria-label="Cut" className={toolClass} disabled={!selectedNode} onClick={() => selected && setClip({ mode: "cut", path: `${payload.path}\\${selected}`, name: selected })}><Scissors className="h-4 w-4" aria-hidden="true" /></button>
        <button type="button" aria-label="Copy" className={toolClass} disabled={!selectedNode} onClick={() => selected && setClip({ mode: "copy", path: `${payload.path}\\${selected}`, name: selected })}><Copy className="h-4 w-4" aria-hidden="true" /></button>
        <button type="button" aria-label="Paste" className={toolClass} disabled={!clip} onClick={pasteItem}><ClipboardPaste className="h-4 w-4" aria-hidden="true" /></button>
        <button type="button" aria-label="Rename" className={toolClass} disabled={!selected || payload.path === "This PC"} onClick={() => { if (selected) { setRename(selected); setRenameValue(selected); } }}><span className="text-xs">Rename</span></button>
        <button type="button" aria-label="Share" className={toolClass} onClick={() => setAlertText("Sharing isn't available on this server.")}><Share2 className="h-4 w-4" aria-hidden="true" /></button>
        <button type="button" aria-label="Delete" className={toolClass} disabled={!selected || payload.path === "This PC"} onClick={() => selected && removeItem(selected, false)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
        <span className="ml-auto flex gap-1">
          <button type="button" className={toolClass} onClick={() => setBarMenu(barMenu === "sort" ? null : "sort")}>Sort</button>
          <button type="button" className={toolClass} onClick={() => setBarMenu(barMenu === "view" ? null : "view")}>View</button>
          <div className="relative">
            <button type="button" aria-label="More" className={toolClass} onClick={() => setBarMenu(barMenu === "more" ? null : "more")}><MoreHorizontal className="h-4 w-4" aria-hidden="true" /></button>
            {barMenu === "more" ? (
              <div className={`absolute top-8 right-0 z-20 min-w-64 ${menuPanel}`}>
                <button type="button" className={menuRow} aria-pressed={payload.showHidden} onClick={() => dispatch({ type: "ui.patch", id: win.id, payload: { ...payload, showHidden: !payload.showHidden } })}>Hidden items</button>
                <button type="button" className={menuRow} aria-pressed={payload.showSystem} onClick={() => dispatch({ type: "ui.patch", id: win.id, payload: { ...payload, showSystem: !payload.showSystem } })}>Protected operating system files</button>
              </div>
            ) : null}
            {barMenu === "sort" ? (
              <div className={`absolute top-8 right-16 z-20 min-w-40 ${menuPanel}`}>
                {(["name", "modified", "type", "size"] as const).map((key) => (
                  <button key={key} type="button" className={menuRow} onClick={() => { dispatch({ type: "ui.patch", id: win.id, payload: { ...payload, sortKey: key, sortAsc: payload.sortKey === key ? !payload.sortAsc : true } }); setBarMenu(null); }}>
                    {key === "name" ? "Name" : key === "modified" ? "Date modified" : key === "type" ? "Type" : "Size"}
                  </button>
                ))}
              </div>
            ) : null}
            {barMenu === "view" ? <div className={`absolute top-8 right-8 z-20 min-w-32 ${menuPanel}`}><span className={`${menuRow} text-[#3f3f46]`}>Details</span></div> : null}
          </div>
        </span>
      </div>
      <div className="flex min-h-0 flex-1">
      <nav aria-label="Folders" className="w-48 shrink-0 overflow-auto border-r border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
        <button type="button" className={navClass} onClick={() => navigate("C:\\Users\\Administrator", "push")}><Home className="h-4 w-4" aria-hidden="true" />Home</button>
        {QUICK.map(([label, path]) => (
          <button key={label} type="button" className={navClass} onClick={() => navigate(path, "push")}>{label}</button>
        ))}
        <button type="button" className={`${navClass} mt-2`} onClick={() => navigate("This PC", "push")}><HardDrive className="h-4 w-4" aria-hidden="true" />This PC</button>
        <button type="button" className={`${navClass} pl-8`} onClick={() => navigate("C:\\", "push")}>Local Disk (C:)</button>
        <button type="button" className={navClass} onClick={() => openLaunch({ kind: "recycle" })}><Trash2 className="h-4 w-4" aria-hidden="true" />Recycle Bin</button>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1 border-b border-[#e5e5e5] px-2 py-1.5">
          <button type="button" className={iconButton} aria-label="Back" disabled={payload.index <= 0} onClick={() => navigate(payload.path, "back")}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" className={iconButton} aria-label="Forward" disabled={payload.index >= payload.history.length - 1} onClick={() => navigate(payload.path, "forward")}><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" className={iconButton} aria-label="Up" disabled={payload.path === "This PC"} onClick={() => openPath(payload.path === "C:\\" ? "This PC" : parentOf(payload.path))}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
          {editingAddress ? (
            <form className="min-w-0 flex-1" onSubmit={(event) => { event.preventDefault(); openPath(address); setEditingAddress(false); }}>
              <input aria-label="Address" value={address} autoFocus onChange={(event) => setAddress(event.target.value)} onBlur={() => setEditingAddress(false)} className="w-full rounded border border-[#c4c4cc] bg-white px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" />
            </form>
          ) : (
            <button type="button" className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden rounded bg-[#f5f5f5] px-2 py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => setEditingAddress(true)}>
              {crumbs.map((crumb, index) => (
                <span key={`${crumb}-${index}`} className="inline-flex min-w-0 items-center gap-1">
                  {index > 0 ? <ChevronRight className="h-3 w-3 shrink-0 text-[#5d5d5d]" aria-hidden="true" /> : null}
                  <span className="truncate">{index === 0 && crumb.endsWith(":") ? `Local Disk (${crumb})` : crumb}</span>
                </span>
              ))}
              <span className="sr-only">Address</span>
            </button>
          )}
          <label className="flex h-8 w-40 items-center gap-1 rounded bg-[#f5f5f5] px-2 text-sm">
            <Search className="h-3.5 w-3.5 text-[#5d5d5d]" aria-hidden="true" />
            <input value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Search this folder" placeholder="Search" className="min-w-0 flex-1 bg-transparent outline-none" />
          </label>
        </div>
        {error ? (
          <p role="alert" className="px-3 py-2 text-sm text-[#991b1b]">
            {error}
          </p>
        ) : null}
        <div className="min-h-0 flex-1 overflow-auto" onContextMenu={onBackgroundMenu}>
          {payload.path === "This PC" ? (
            <DriveRow
              used={driveOf(state)?.used ?? 0}
              total={driveOf(state)?.total ?? 0}
              selected={selected === "C:"}
              onSelect={() => setSelected("C:")}
              onOpen={() => navigate("C:\\", "push")}
            />
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-[#e4e4e7] text-xs">
                <tr>
                  {(["name", "modified", "type", "size"] as const).map((key) => (
                    <th key={key} scope="col" aria-sort={payload.sortKey === key ? (payload.sortAsc ? "ascending" : "descending") : "none"}>
                      <button
                        type="button"
                        className="w-full px-3 py-2 text-left font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                        onClick={() =>
                          dispatch({
                            type: "ui.patch",
                            id: win.id,
                            payload: { ...payload, sortKey: key, sortAsc: payload.sortKey === key ? !payload.sortAsc : true },
                          })
                        }
                      >
                        {key === "name" ? "Name" : key === "modified" ? "Date modified" : key === "type" ? "Type" : "Size"}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {listed.map((node) => (
                  <tr key={node.name} className={selected === node.name ? "bg-[#dbeafe]" : "hover:bg-[#e4e4e7]"}>
                    <td>
                      <button
                        type="button"
                        className="w-full px-3 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
                        onClick={() => setSelected(node.name)}
                        onDoubleClick={() => openNode(node)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") openNode(node);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          setSelected(node.name);
                          setMenu({ ...menuPoint(event, MENU_SIZE), name: node.name });
                        }}
                      >
                        {node.name}
                      </button>
                    </td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{formatCmdDate(node.modified)}</td>
                    <td className="px-3 py-1.5">{fileTypeName(node)}</td>
                    <td className="px-3 py-1.5">{node.type === "file" ? displaySize(node.size) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="flex h-6 items-center border-t border-[#e5e5e5] bg-[#f6f6f6] px-3 text-xs text-[#1a1a1a]">{payload.path === "This PC" ? "1 item" : `${listed.length} item${listed.length === 1 ? "" : "s"}`}</div>
      </div>
      </div>
      {menu ? (
        <div
          role="menu"
          className={`fixed z-[70] min-w-52 ${menuPanel}`}
          style={{ left: menu.x, top: menu.y }}
        >
          {menu.name ? (
            <MenuButton
              label="Open"
              onClick={() => {
                const node = nodes.find((item) => item.name === menu.name);
                if (node) openNode(node);
                setMenu(null);
              }}
            />
          ) : null}
          {menu.name && payload.path !== "This PC" ? (
            <MenuButton
              label="Rename"
              onClick={() => {
                setRename(menu.name);
                setRenameValue(menu.name ?? "");
                setMenu(null);
              }}
            />
          ) : null}
          {menu.name && payload.path !== "This PC" ? (
            <MenuButton
              label="Copy"
              onClick={() => {
                const source = `${payload.path}\\${menu.name}`;
                const parent = lookup(state.fs, payload.path).node;
                if (parent && parent.type !== "file") {
                  const error = dispatch({ type: "fs.copy", from: source, to: `${payload.path}\\${copyName(state.fs, parent, menu.name ?? "")}`, cwd: payload.path, recurse: true, force: false, channel: "explorer" });
                  if (error) setAlertText(explorerMessage(error));
                }
                setMenu(null);
              }}
            />
          ) : null}
          {menu.name && payload.path !== "This PC" ? (
            <MenuButton
              label="Delete"
              onClick={() => {
                if (menu.name) removeItem(menu.name, false);
                setMenu(null);
              }}
            />
          ) : null}
          {payload.path !== "This PC" ? <MenuButton label="New Folder" onClick={() => createItem("directory")} /> : null}
          {payload.path !== "This PC" ? <MenuButton label="New Text Document" onClick={() => createItem("file")} /> : null}
          <MenuButton
            label="Properties"
            onClick={() => {
              setProperties(menu.name);
              setMenu(null);
            }}
          />
        </div>
      ) : null}
      {rename ? (
        <Dialog title="Rename" onClose={() => setRename(null)}>
          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              const error = dispatch({ type: "fs.rename", path: `${payload.path}\\${rename}`, cwd: payload.path, newName: renameValue, channel: "explorer" });
              if (error) setAlertText(explorerMessage(error));
              setSelected(renameValue);
              setRename(null);
            }}
          >
            <label className="text-sm" htmlFor={`rename-${win.id}`}>
              Name
            </label>
            <input
              id={`rename-${win.id}`}
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              className={dialogField}
            />
            <div className={dialogFooter}>
              <button type="button" className={dialogButton} onClick={() => setRename(null)}>
                Cancel
              </button>
              <button type="submit" className={dialogPrimary}>
                Rename
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}
      {alertText ? (
        <Dialog title="File Explorer" onClose={() => setAlertText("")}>
          <p className="mt-3 text-sm text-[#1a1a1a]">{alertText}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => setAlertText("")}>
              OK
            </button>
          </div>
        </Dialog>
      ) : null}
      {permanent ? (
        <Dialog title="Delete File" onClose={() => setPermanent(null)}>
          <p className="mt-3 text-sm text-[#1a1a1a]">{`Are you sure you want to permanently delete '${permanent}'?`}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogButton} onClick={() => setPermanent(null)}>
              Cancel
            </button>
            <button type="button" className={dialogPrimary} onClick={() => removeItem(permanent, true)}>
              Delete
            </button>
          </div>
        </Dialog>
      ) : null}
      {properties !== null ? (
        <Dialog title="Properties" onClose={() => setProperties(null)}>
          <Properties path={payload.path} name={properties} node={selectedNode} onError={setAlertText} />
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => setProperties(null)}>
              Close
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );

  function onBackgroundMenu(event: MouseEvent) {
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    event.stopPropagation();
    setMenu({ ...menuPoint(event, MENU_SIZE), name: null });
  }
}

function visibleNodes(state: ReturnType<typeof useSim>["state"], payload: ExplorerPayload) {
  if (payload.path === "This PC") return [];
  const found = lookup(state.fs, payload.path);
  if (!found.node || found.node.type === "file") return [];
  return state.fs && children(state, found.node).filter((node) => visibleInExplorer(node, payload.showHidden, payload.showSystem));
}

function children(state: ReturnType<typeof useSim>["state"], node: FsNode) {
  return Object.values(state.fs.nodes)
    .filter((child) => child.parentId === node.id)
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
}

function sortNodes(nodes: FsNode[], payload: ExplorerPayload) {
  const direction = payload.sortAsc ? 1 : -1;
  return nodes.slice().sort((left, right) => {
    if ((left.type === "file") !== (right.type === "file")) return left.type === "file" ? 1 : -1;
    if (payload.sortKey === "modified") return left.modified.localeCompare(right.modified) * direction;
    if (payload.sortKey === "size") return ((left.type === "file" ? left.size : 0) - (right.type === "file" ? right.size : 0)) * direction;
    if (payload.sortKey === "type") return fileTypeName(left).localeCompare(fileTypeName(right)) * direction;
    return left.name.localeCompare(right.name, undefined, { sensitivity: "base" }) * direction;
  });
}

function displaySize(bytes: number) {
  if (bytes < 1024) return `${formatNumber(bytes)} bytes`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(bytes >= 10 * 1024 ** 2 ? 0 : 1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function parentOf(path: string) {
  if (path === "C:\\") return "This PC";
  const index = path.lastIndexOf("\\");
  const parent = path.slice(0, index);
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent;
}

function DriveRow({
  used,
  total,
  selected,
  onSelect,
  onOpen,
}: {
  used: number;
  total: number;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const free = Math.max(0, total - used);
  const percent = Math.min(100, (used / total) * 100);
  return (
    <button
      type="button"
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen();
      }}
      className={`m-3 flex w-[calc(100%-1.5rem)] items-center gap-4 rounded-lg border border-[#d4d4d8] p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${selected ? "bg-[#dbeafe]" : "bg-white"}`}
    >
      <span>
        <span className="block font-semibold">Local Disk (C:)</span>
        <span className="mt-2 block h-2 w-48 overflow-hidden rounded bg-[#e4e4e7]">
          <span className="block h-full bg-[#2563eb]" style={{ width: `${percent}%` }} />
        </span>
        <span className="mt-1 block text-xs text-[#3f3f46]">
          {gb(free)} free of {gb(total)}
        </span>
      </span>
    </button>
  );
}

function Properties({ path, name, node, onError }: { path: string; name: string | null; node: FsNode | null; onError: (message: string) => void }) {
  const { state, dispatch } = useSim();
  const [tab, setTab] = useState<"general" | "security">("general");
  const volume = driveOf(state);
  if (path === "This PC" || name === "C:") {
    return (
      <dl className="mt-3 space-y-1 text-sm text-[#1a1a1a]">
        <div>Local Disk (C:)</div>
        <div>Capacity: {formatNumber(volume?.total ?? 0)} bytes</div>
        <div>Free: {formatNumber(Math.max(0, (volume?.total ?? 0) - (volume?.used ?? 0)))} bytes</div>
        <div>Used: {formatNumber(volume?.used ?? 0)} bytes</div>
      </dl>
    );
  }
  if (!node) return <p className="mt-3 text-sm text-[#1a1a1a]">Select an item to see its properties.</p>;
  const bytes = node.type === "file" ? node.size : folderBytes(state.fs, node);
  const onDisk = node.type === "file" ? sizeOnDisk(node.size) : bytes;
  return (
    <div className="mt-3 text-sm text-[#1a1a1a]">
      <div className="flex gap-2" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "general"} className={tab === "general" ? dialogPrimary : dialogButton} onClick={() => setTab("general")}>
          General
        </button>
        <button type="button" role="tab" aria-selected={tab === "security"} className={tab === "security" ? dialogPrimary : dialogButton} onClick={() => setTab("security")}>
          Security
        </button>
      </div>
      {tab === "general" ? (
        <dl className="mt-3 space-y-1">
          <div>Name: {node.name}</div>
          <div>Type: {fileTypeName(node)}</div>
          <div>Size: {displaySize(bytes)} ({formatNumber(bytes)} bytes)</div>
          <div>Size on disk: {displaySize(onDisk)} ({formatNumber(onDisk)} bytes)</div>
          <div>Created: {formatCmdDate(node.created)}</div>
          <div>Modified: {formatCmdDate(node.modified)}</div>
          <div>Accessed: {formatCmdDate(node.accessed)}</div>
          <div className="mt-2 flex flex-wrap gap-3">
            {(["readOnly", "hidden", "archive", "compressed"] as const).map((flag) => (
              <label key={flag} className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={Boolean(node.attributes[flag])}
                  onChange={(event) => {
                    const error = dispatch({ type: "fs.attributes", path: `${path}\\${node.name}`, cwd: path, [flag]: event.target.checked, recurse: flag === "compressed", channel: "explorer" });
                    if (error) onError(explorerMessage(error));
                  }}
                />
                {flag === "readOnly" ? "Read-only" : flag === "hidden" ? "Hidden" : flag === "compressed" ? "Compress contents to save disk space" : "Archive"}
              </label>
            ))}
          </div>
        </dl>
      ) : (
        <SecurityTab path={path} node={node} onError={onError} />
      )}
    </div>
  );
}

const RIGHTS: Right[] = ["FullControl", "Modify", "ReadAndExecute", "ListDirectory", "Read", "Write"];

function SecurityTab({ path, node, onError }: { path: string; node: FsNode; onError: (message: string) => void }) {
  const { state, dispatch } = useSim();
  const [principal, setPrincipal] = useState(node.acl.find((ace) => !ace.inheritOnly)?.principal ?? node.acl[0]?.principal ?? "");
  const [editing, setEditing] = useState(false);
  const entries = node.acl.filter((ace) => ace.principal === principal && !ace.inheritOnly);
  const canEdit = allows(state.fs, node, state.currentUser, "ChangePermissions");
  function apply(next: { grant?: string; deny?: string; removePrincipal?: string; inheritance?: "e" | "d" | "r" }) {
    const error = dispatch({ type: "fs.acl", path: `${path}\\${node.name}`, cwd: path, channel: "explorer", ...next });
    if (error) onError(explorerMessage(error));
  }
  return (
    <div className="mt-3 space-y-2">
      <div>Owner: {node.owner}</div>
      <div>Inheritance: {node.inherit ? "Enabled" : "Disabled"}</div>
      <label className="block" htmlFor={`principal-${node.id}`}>
        Principal
        <select id={`principal-${node.id}`} value={principal} onChange={(event) => setPrincipal(event.target.value)} className={dialogField}>
          {[...new Set(node.acl.map((ace) => ace.principal))].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <ul className="max-h-28 space-y-1 overflow-auto">
        {node.acl.filter((ace) => ace.principal === principal).map((ace, index) => (
          <li key={`${ace.principal}-${index}`}>{ace.inherited ? "Inherited" : "Explicit"} {ace.access} {ace.rights.join(", ")}</li>
        ))}
      </ul>
      {editing ? (
        <div className="grid grid-cols-3 gap-2">
          {RIGHTS.map((right) => (
            <label key={right} className="col-span-3 grid grid-cols-3 items-center">
              <span>{right}</span>
              <span><input aria-label={`${right} Allow`} type="checkbox" checked={hasRight(entries, "Allow", right)} onChange={(event) => apply({ grant: event.target.checked ? `${principal}:${letter(right)}` : undefined, removePrincipal: event.target.checked ? undefined : principal })} /></span>
              <span><input aria-label={`${right} Deny`} type="checkbox" checked={hasRight(node.acl.filter((ace) => ace.principal === principal), "Deny", right)} onChange={(event) => apply(event.target.checked ? { deny: `${principal}:${letter(right)}` } : { removePrincipal: principal })} /></span>
            </label>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={dialogButton} onClick={() => (canEdit ? setEditing(true) : onError("You need permission to perform this action."))}>
          Edit
        </button>
        <button type="button" className={dialogButton} onClick={() => apply({ inheritance: "r" })}>
          Disable inheritance
        </button>
        <button type="button" className={dialogButton} onClick={() => apply({ inheritance: "e" })}>
          Enable inheritance
        </button>
      </div>
      <EffectiveAccess node={node} />
      <label className="block">
        Add a principal
        <select className={dialogField} defaultValue="" onChange={(event) => event.target.value && apply({ grant: `${event.target.value}:R` })}>
          <option value="">Choose</option>
          {state.fs.principals.map((item) => (
            <option key={item.name} value={item.name}>{item.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

function EffectiveAccess({ node }: { node: FsNode }) {
  const { state } = useSim();
  const people = state.fs.principals.filter((item) => item.kind === "user" && !item.name.includes("\\"));
  const [who, setWho] = useState("");
  if (people.length < 2) return null;
  const chosen = who || people[0].name;
  const rows: { label: string; right: Right }[] = [
    { label: "Read", right: "Read" },
    { label: "Write", right: "Write" },
    { label: "Modify", right: "Modify" },
    { label: "Full control", right: "FullControl" },
  ];
  return (
    <div>
      <label className="block" htmlFor={`effective-${node.id}`}>
        Effective access for
        <select id={`effective-${node.id}`} value={chosen} onChange={(event) => setWho(event.target.value)} className={dialogField}>
          {people.map((item) => (
            <option key={item.name}>{item.name}</option>
          ))}
        </select>
      </label>
      <ul className="mt-1 grid grid-cols-2 gap-x-3" aria-live="polite">
        {rows.map((row) => (
          <li key={row.label}>
            {row.label}: {allows(state.fs, node, chosen, row.right) ? "Yes" : "No"}
          </li>
        ))}
      </ul>
    </div>
  );
}

function hasRight(entries: Ace[], access: Ace["access"], right: Right) {
  return entries.some((ace) => ace.access === access && (ace.rights.includes(right) || ace.rights.includes("FullControl") || (right !== "FullControl" && ace.rights.includes("Modify") && right !== "ChangePermissions")));
}

function letter(right: Right) {
  if (right === "FullControl") return "F";
  if (right === "Modify") return "M";
  if (right === "ReadAndExecute") return "RX";
  if (right === "Write") return "W";
  if (right === "Read" || right === "ListDirectory") return "R";
  return "R";
}

export function RecycleWindow() {
  const { state, dispatch } = useSim();
  const [message, setMessage] = useState("");
  return (
    <div className="flex h-full flex-col bg-[#f8fafc] text-sm text-[#1a1a1a]">
      <div className="flex gap-2 border-b border-[#d4d4d8] p-2">
        <button type="button" className={toolClass} onClick={() => dispatch({ type: "fs.purge" })}>
          Empty Recycle Bin
        </button>
      </div>
      {message ? <p role="alert" className="px-3 py-2 text-[#991b1b]">{message}</p> : null}
      {state.fs.recycle.length === 0 ? <p className="grid flex-1 place-items-center">This folder is empty.</p> : (
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs">
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Original location</th>
              <th className="px-3 py-2">Date deleted</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.fs.recycle.map((entry) => {
              const node = state.fs.nodes[entry.nodeId];
              return (
                <tr key={entry.nodeId}>
                  <td className="px-3 py-1.5">{node?.name}</td>
                  <td className="px-3 py-1.5">{entry.originalPath}</td>
                  <td className="px-3 py-1.5">{formatCmdDate(entry.deleted)}</td>
                  <td className="px-3 py-1.5">
                    <button type="button" className={toolClass} onClick={() => { const error = dispatch({ type: "fs.restore", id: entry.nodeId }); if (error) setMessage(explorerMessage(error)); }}>
                      Restore
                    </button>
                    <button type="button" className={`${toolClass} ml-2`} onClick={() => dispatch({ type: "fs.purge", id: entry.nodeId })}>
                      Delete permanently
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function MenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" className={menuRow} onClick={onClick}>
      {label}
    </button>
  );
}

function gb(bytes: number) {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

const navClass = "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const toolClass = "inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-[#1a1a1a] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:opacity-40";
const iconButton = "grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:opacity-40";

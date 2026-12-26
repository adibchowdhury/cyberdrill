"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { childrenOf, lookup, normalizePath, notepadMessage, saveAsTarget } from "@/lib/sim/fs";
import type { FsNode, NotepadPayload, SimWindow } from "@/lib/sim/types";
import { Dialog, dialogButton, dialogField, dialogFooter, dialogPrimary, menuPanel, menuRow } from "./dialog";
import { useSim } from "./sim-context";

export function NotepadWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app !== "notepad") return null;
  return <NotepadBody win={win} payload={payload} />;
}

function NotepadBody({ win, payload }: { win: SimWindow; payload: NotepadPayload }) {
  const { state, dispatch, registerCloser, requestClose } = useSim();
  const area = useRef<HTMLTextAreaElement>(null);
  const [menu, setMenu] = useState<"file" | "edit" | "view" | null>(null);
  const [wrap, setWrap] = useState(false);
  const [caret, setCaret] = useState({ line: 1, column: 1 });
  const [dialog, setDialog] = useState<null | "open" | "save" | "confirm-close" | "confirm-new">(null);
  const [folder, setFolder] = useState("C:\\Users\\Administrator\\Desktop");
  const [fileName, setFileName] = useState("Untitled.txt");
  const [afterSave, setAfterSave] = useState<null | "close" | "new">(null);
  const [problem, setProblem] = useState("");
  const dirty = payload.content !== payload.saved;

  useEffect(() => {
    const title = `${dirty ? "*" : ""}${payload.name} - Notepad`;
    if (win.title !== title) dispatch({ type: "ui.patch", id: win.id, title });
  }, [dirty, dispatch, payload.name, win.id, win.title]);

  useEffect(() => registerCloser(win.id, () => (dirty ? setDialog("confirm-close") : dispatch({ type: "ui.close", id: win.id }))), [dirty, dispatch, registerCloser, win.id]);

  function patch(next: Partial<NotepadPayload>, title?: string) {
    dispatch({ type: "ui.patch", id: win.id, title, payload: { ...payload, ...next } });
  }

  function saveTo(path: string) {
    const absolute = normalizePath(path, folder);
    const parent = absolute.slice(0, absolute.lastIndexOf("\\"));
    const parentPath = /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent;
    if (!lookup(state.fs, parentPath).node) {
      setProblem("The system cannot find the path specified.");
      return;
    }
    const name = absolute.split("\\").pop() || payload.name;
    const error = dispatch({ type: "fs.write", path: absolute, cwd: "C:\\", content: payload.content, channel: "explorer" });
    if (error) {
      setProblem(notepadMessage(error));
      return;
    }
    patch({ path: absolute, name, saved: payload.content }, `${name} - Notepad`);
    setDialog(null);
    if (afterSave === "close") dispatch({ type: "ui.close", id: win.id });
    if (afterSave === "new") patch({ path: null, name: "Untitled", content: "", saved: "" }, "Untitled - Notepad");
    setAfterSave(null);
  }

  function save() {
    if (payload.path) saveTo(payload.path);
    else {
      setAfterSave(null);
      setDialog("save");
    }
  }

  const found = lookup(state.fs, folder);
  const entries = found.node && found.node.type !== "file" ? childrenOf(state.fs, found.node) : [];

  return (
    <div
      className="flex h-full flex-col bg-white text-black"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s" && !dialog) {
          event.preventDefault();
          save();
        }
      }}
    >
      <div className="flex gap-1 border-b border-[#d4d4d8] px-2 py-1 text-sm">
        <MenuButton label="File" open={menu === "file"} onOpen={() => setMenu(menu === "file" ? null : "file")} onClose={() => setMenu(null)}>
          <MenuItem label="New" onClick={() => (dirty ? setDialog("confirm-new") : patch({ path: null, name: "Untitled", content: "", saved: "" }, "Untitled - Notepad"))} />
          <MenuItem label="Open" onClick={() => setDialog("open")} />
          <MenuItem label="Save" onClick={save} />
          <MenuItem
            label="Save As"
            onClick={() => {
              setAfterSave(null);
              setFileName(payload.path ? payload.name : "Untitled.txt");
              setDialog("save");
            }}
          />
          <MenuItem label="Exit" onClick={() => requestClose(win.id)} />
        </MenuButton>
        <MenuButton label="Edit" open={menu === "edit"} onOpen={() => setMenu(menu === "edit" ? null : "edit")} onClose={() => setMenu(null)}>
          <MenuItem label="Select all" onClick={() => area.current?.select()} />
        </MenuButton>
        <MenuButton label="View" open={menu === "view"} onOpen={() => setMenu(menu === "view" ? null : "view")} onClose={() => setMenu(null)}>
          <MenuItem label={wrap ? "Word wrap (on)" : "Word wrap"} onClick={() => setWrap((value) => !value)} />
        </MenuButton>
      </div>
      <textarea
        ref={area}
        aria-label="Notepad text"
        value={payload.content}
        onChange={(event) => patch({ content: event.target.value })}
        onSelect={(event) => setCaret(caretOf(event.currentTarget.value, event.currentTarget.selectionStart))}
        spellCheck={false}
        wrap={wrap ? "soft" : "off"}
        className="min-h-0 flex-1 resize-none p-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
      />
      <div className="flex h-6 items-center gap-4 border-t border-[#e5e5e5] bg-[#f6f6f6] px-3 text-xs text-[#1a1a1a]">
        <span>Ln {caret.line}, Col {caret.column}</span>
        <span className="ml-auto">100%</span>
        <span>Windows (CRLF)</span>
        <span>UTF-8</span>
      </div>
      {dialog === "confirm-close" || dialog === "confirm-new" ? (
        <Dialog title="Notepad" onClose={() => setDialog(null)}>
          <p className="mt-3 text-sm">Do you want to save changes to {payload.name}?</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogButton} onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={dialogButton}
              onClick={() => {
                if (dialog === "confirm-close") dispatch({ type: "ui.close", id: win.id });
                else patch({ path: null, name: "Untitled", content: "", saved: "" }, "Untitled - Notepad");
                setDialog(null);
              }}
            >
              {"Don't save"}
            </button>
            <button
              type="button"
              className={dialogPrimary}
              onClick={() => {
                setAfterSave(dialog === "confirm-close" ? "close" : "new");
                if (payload.path) saveTo(payload.path);
                else setDialog("save");
              }}
            >
              Save
            </button>
          </div>
        </Dialog>
      ) : null}
      {dialog === "open" || dialog === "save" ? (
        <Dialog title={dialog === "open" ? "Open" : "Save As"} onClose={() => setDialog(null)}>
          <p className="mt-2 text-xs text-[#3f3f46]">{folder}</p>
          <div className="mt-2 max-h-52 overflow-auto rounded border border-[#d1d1d1]">
            <button type="button" className={rowClass} onClick={() => setFolder(parentFolder(folder))}>
              ..
            </button>
            {entries.map((entry) => (
              <FolderRow key={entry.name} entry={entry} folder={folder} mode={dialog} onOpenFolder={setFolder} onOpenFile={(path) => loadFile(path)} />
            ))}
          </div>
          {dialog === "save" ? (
            <form
              className="mt-3"
              onSubmit={(event) => {
                event.preventDefault();
                const target = saveAsTarget(fileName, folder);
                if (target) saveTo(target);
                else setProblem("Type a file name to save to.");
              }}
            >
              <label className="text-sm" htmlFor={`save-${win.id}`}>
                File name
              </label>
              <input
                id={`save-${win.id}`}
                value={fileName}
                onChange={(event) => setFileName(event.target.value)}
                className={dialogField}
              />
              <div className={dialogFooter}>
                <button type="button" className={dialogButton} onClick={() => setDialog(null)}>
                  Cancel
                </button>
                <button type="submit" className={dialogPrimary}>
                  Save
                </button>
              </div>
            </form>
          ) : (
            <div className={dialogFooter}>
              <button type="button" className={dialogButton} onClick={() => setDialog(null)}>
                Cancel
              </button>
            </div>
          )}
        </Dialog>
      ) : null}
      {problem ? (
        <Dialog title="Notepad" onClose={() => setProblem("")}>
          <p className="mt-3 text-sm text-[#1a1a1a]">{problem}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => setProblem("")}>
              OK
            </button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );

  function loadFile(path: string) {
    const node = lookup(state.fs, path).node;
    if (!node || node.type !== "file") return;
    const name = node.name;
    const text = node.content ?? "";
    patch({ path, name, content: text, saved: text }, `${name} - Notepad`);
    setDialog(null);
  }
}

function FolderRow({
  entry,
  folder,
  mode,
  onOpenFolder,
  onOpenFile,
}: {
  entry: FsNode;
  folder: string;
  mode: "open" | "save";
  onOpenFolder: (path: string) => void;
  onOpenFile: (path: string) => void;
}) {
  const path = `${folder.replace(/\\$/, "")}\\${entry.name}`;
  return (
    <button
      type="button"
      className={rowClass}
      onDoubleClick={() => (entry.type !== "file" ? onOpenFolder(path) : mode === "open" ? onOpenFile(path) : undefined)}
      onClick={() => {
        if (entry.type !== "file") onOpenFolder(path);
        else if (mode === "open") onOpenFile(path);
      }}
    >
      {entry.name}
    </button>
  );
}

function parentFolder(path: string) {
  if (/^[A-Za-z]:\\$/.test(path)) return path;
  const index = path.lastIndexOf("\\");
  const parent = path.slice(0, index);
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent;
}

function MenuButton({
  label,
  open,
  onOpen,
  onClose,
  children,
}: {
  label: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        className="rounded px-2 py-1 outline-none hover:bg-[#e4e4e7] focus-visible:ring-2 focus-visible:ring-[#2563eb]"
        onClick={onOpen}
      >
        {label}
      </button>
      {open ? (
        <div role="menu" className={`absolute top-full left-0 z-20 min-w-40 ${menuPanel}`}>
          <div onClick={onClose}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

function MenuItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" className={menuRow} onClick={onClick}>
      {label}
    </button>
  );
}

function caretOf(value: string, offset: number) {
  const before = value.slice(0, offset);
  const line = before.split("\n").length;
  const column = before.length - before.lastIndexOf("\n");
  return { line, column };
}

const rowClass = "block w-full px-2 py-1 text-left text-sm text-[#1a1a1a] outline-none hover:bg-[#e8f3fc] focus-visible:bg-[#e8f3fc]";

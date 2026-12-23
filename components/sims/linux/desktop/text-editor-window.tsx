"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";
import { Save } from "lucide-react";

const READ_ONLY = new Set(["note-from-priya.txt"]);

/** The workstation's text editor: opens the files in Documents. Saving writes the file into the lab's state. */
export function TextEditorWindow({ docs, onSave }: { docs: Record<string, string>; onSave: (name: string, text: string) => void }) {
  const names = Object.keys(docs);
  const [open, setOpen] = useState(names.includes("recommendation.txt") ? "recommendation.txt" : names[0]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const readOnly = READ_ONLY.has(open);
  const text = drafts[open] ?? docs[open] ?? "";
  const dirty = !readOnly && drafts[open] !== undefined && drafts[open] !== docs[open];

  function save() {
    if (readOnly) return;
    onSave(open, text);
    setDrafts((previous) => {
      const next = { ...previous };
      delete next[open];
      return next;
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      save();
    }
  }

  return (
    <div className="flex min-h-0 flex-1 bg-[#fbfbfc] text-[#1b1b1b]">
      <nav aria-label="Documents" className="w-40 shrink-0 border-r border-[#d8dbe2] bg-[#eef0f4] p-2 text-xs">
        <p className="px-1 pb-1 font-semibold uppercase tracking-wide text-[#5f5f5f]">Documents</p>
        <ul className="space-y-0.5">
          {names.map((name) => (
            <li key={name}>
              <button type="button" onClick={() => setOpen(name)} aria-current={open === name ? "true" : undefined} className={`w-full break-all rounded px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${open === name ? "bg-[#dbe6f7] font-semibold" : "hover:bg-black/10"}`}>
                {name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-[#d8dbe2] bg-[#f6f7f9] px-3 py-1.5 text-xs">
          <span className="min-w-0 flex-1 truncate font-semibold">
            {open}
            {dirty ? " (unsaved)" : ""}
            {readOnly ? " (read only)" : ""}
          </span>
          {readOnly ? null : dirty ? (
            <button type="button" onClick={save} className="inline-flex h-7 items-center gap-1 rounded bg-[#0067c0] px-2 font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-1">
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save
            </button>
          ) : (
            <span role="status" className="text-[#3f3f46]">
              {docs[open] ? "Saved" : "Type, then Save (Ctrl+S)"}
            </span>
          )}
        </div>
        <label htmlFor="lab-editor" className="sr-only">
          Contents of {open}
        </label>
        <textarea
          id="lab-editor"
          value={text}
          readOnly={readOnly}
          onKeyDown={onKeyDown}
          onChange={(event) => setDrafts((previous) => ({ ...previous, [open]: event.target.value }))}
          spellCheck={false}
          placeholder={readOnly ? undefined : "I recommend … (the release), with … (its package manager), supported until … (month and year)"}
          className="min-h-0 flex-1 resize-none placeholder:text-[#8a8a8a] bg-transparent p-3 font-mono text-[13px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]"
        />
      </div>
    </div>
  );
}

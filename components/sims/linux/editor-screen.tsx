"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { renderEditor } from "@/lib/sims/linux/editor";
import type { EditorSession } from "@/lib/sims/linux/types";

const NAMED = ["Enter", "Escape", "Backspace", "Delete", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Tab"];
const FUNCTION_KEYS: Record<string, string> = { F1: "C-g", F2: "C-x", F3: "C-o", F6: "C-w" };

/** Turns a browser key event into the key names the editor engine takes, or null when it is not an editor key. */
export function editorKeyOf(event: KeyboardEvent): string | null {
  if (event.metaKey || event.altKey) return null;
  if (FUNCTION_KEYS[event.key]) return FUNCTION_KEYS[event.key];
  if (event.ctrlKey) return event.key.length === 1 ? `C-${event.key.toLowerCase()}` : null;
  if (event.key.length === 1) return event.key;
  return NAMED.includes(event.key) ? event.key : null;
}

/** The full-screen editor (nano or vim) drawn as a terminal grid. Keys go to `onKey`. */
export function EditorScreen({ editor, onKey }: { editor: EditorSession; onKey: (key: string) => void }) {
  const screen = renderEditor(editor);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    grid.current?.focus();
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const key = editorKeyOf(event);
    if (!key) return;
    event.preventDefault();
    onKey(key);
  }

  const cell = (text: string, column: number) => {
    const before = text.slice(0, column);
    const at = text[column] ?? " ";
    return (
      <>
        {before}
        <span className="bg-[#e6e6e6] text-[#0f1115]">{at}</span>
        {text.slice(column + 1)}
      </>
    );
  };

  const label = editor.kind === "nano" ? "nano text editor" : "vim text editor";
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <div
        ref={grid}
        role="application"
        aria-label={`${label}. Type to edit; the editor reads every key.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-snug outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff]"
      >
        {editor.kind === "nano" ? <pre className="whitespace-pre bg-[#e6e6e6] text-[#0f1115]">{screen.title}</pre> : null}
        <pre aria-hidden="true" className="whitespace-pre">
          {screen.body.map((text, row) => (
            <div key={row} className="min-h-[1.375em]">
              {row === screen.cursor.row ? cell(text, screen.cursor.col) : text}
            </div>
          ))}
        </pre>
        <pre aria-hidden="true" className="whitespace-pre">
          {screen.cursor.row === -1 ? cell(screen.status, screen.cursor.col) : screen.status || " "}
        </pre>
        <p role="status" className="sr-only">
          {screen.summary}
        </p>
        {screen.help.length ? (
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {screen.help.map((item) => (
              <button
                key={item.key}
                type="button"
                tabIndex={-1}
                onClick={() => {
                  onKey(item.key);
                  grid.current?.focus();
                }}
                className="whitespace-pre text-left text-xs outline-none hover:underline"
              >
                <span className="bg-[#e6e6e6] px-1 text-[#0f1115]">{item.shortcut}</span> {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <p className="border-t border-white/15 px-4 py-1 text-xs text-[#b4bac6]">
        {editor.kind === "nano" ? "Your browser may keep Ctrl+W: use F6 or click Where Is. F3 writes out, F2 exits." : "Press Esc, then :q! to leave without saving, or :wq to save and leave."}
      </p>
    </div>
  );
}

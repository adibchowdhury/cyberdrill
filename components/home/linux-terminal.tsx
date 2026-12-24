"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type Line = {
  prompt?: string;
  text: string;
  kind: "command" | "output" | "error" | "success";
};

type Cursor = { line: number; chars: number };

const lines: Line[] = [
  { kind: "command", prompt: "admin@web01:~$", text: "systemctl status nginx" },
  { kind: "output", text: "● nginx.service - A high performance web server and a reverse proxy server" },
  { kind: "error", text: "     Active: failed (Result: exit-code)" },
  { kind: "command", prompt: "admin@web01:~$", text: "sudo nginx -t" },
  { kind: "error", text: 'nginx: [emerg] unexpected "}" in /etc/nginx/sites-enabled/intranet:14' },
  { kind: "error", text: "nginx: configuration file /etc/nginx/nginx.conf test failed" },
  { kind: "command", prompt: "admin@web01:~$", text: "sudo nano /etc/nginx/sites-enabled/intranet" },
  { kind: "command", prompt: "admin@web01:~$", text: "sudo nginx -t" },
  { kind: "success", text: "nginx: configuration file /etc/nginx/nginx.conf test is successful" },
  { kind: "command", prompt: "admin@web01:~$", text: "sudo systemctl restart nginx" },
  { kind: "command", prompt: "admin@web01:~$", text: "curl -I http://localhost" },
  { kind: "success", text: "HTTP/1.1 200 OK" },
];

const start: Cursor = { line: 0, chars: 0 };
const done: Cursor = { line: lines.length, chars: 0 };

function subscribeReduced(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function reducedNow() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Script({ cursor, caret }: { cursor: Cursor; caret: boolean }) {
  return (
    <div className="font-mono text-[12px] leading-5">
      {lines.map((line, index) => {
        if (index > cursor.line) return null;
        const command = line.kind === "command";
        const text = command && index === cursor.line ? line.text.slice(0, cursor.chars) : line.text;
        const tone = line.kind === "error" ? "text-danger" : line.kind === "success" ? "text-success" : "text-terminal-foreground";
        return (
          <p key={`${index}-${line.text}`} className={`break-words whitespace-pre-wrap ${tone}`}>
            {line.prompt ? <span className="text-terminal-prompt">{line.prompt} </span> : null}
            {text}
            {caret && command && index === cursor.line ? <span className="home-caret" /> : null}
          </p>
        );
      })}
    </div>
  );
}

export function LinuxTerminal() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, reducedNow, () => false);
  const [cursor, setCursor] = useState<Cursor>(start);
  const [seenReduced, setSeenReduced] = useState(false);

  if (reduced !== seenReduced) {
    setSeenReduced(reduced);
    setCursor(reduced ? done : start);
  }

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active || reduced) return;
    if (cursor.line >= lines.length) {
      const id = window.setTimeout(() => setCursor(start), 3200);
      return () => window.clearTimeout(id);
    }
    const line = lines[cursor.line];
    const typing = line.kind === "command" && cursor.chars < line.text.length;
    const id = window.setTimeout(() => {
      setCursor((current) => {
        const item = lines[current.line];
        if (!item) return start;
        if (item.kind === "command" && current.chars < item.text.length) return { line: current.line, chars: current.chars + 1 };
        return { line: current.line + 1, chars: 0 };
      });
    }, typing ? 18 : 200);
    return () => window.clearTimeout(id);
  }, [active, reduced, cursor]);

  const shown = reduced ? done : cursor;
  const caret = !reduced && shown.line < lines.length && lines[shown.line]?.kind === "command";

  return (
    <div ref={ref} data-theme="dark" className={`overflow-hidden rounded-lg border border-terminal-border bg-terminal ${active ? "" : "home-paused"}`}>
      <div className="flex items-center gap-1.5 border-b border-terminal-border px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-terminal-muted" />
        <span className="h-2.5 w-2.5 rounded-full bg-terminal-muted" />
        <span className="h-2.5 w-2.5 rounded-full bg-terminal-muted" />
        <span className="ml-2 font-mono text-xs text-terminal-muted">admin@web01: ~</span>
      </div>
      <div className="relative">
        <div className="invisible p-3" aria-hidden="true">
          <Script cursor={done} caret={false} />
        </div>
        <div className="absolute inset-0 overflow-hidden p-3" aria-hidden="true">
          <Script cursor={shown} caret={caret} />
        </div>
      </div>
    </div>
  );
}

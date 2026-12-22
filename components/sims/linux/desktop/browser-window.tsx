"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { PAGES, pageById } from "@/lib/sims/linux/desktop/pages";

/** A small web browser that only knows the lab's vendor pages. Nothing here reaches the network. */
export function BrowserWindow({ page, visited, onOpen }: { page: string; visited: string[]; onOpen: (id: string) => void }) {
  const current = pageById(page);
  const [typed, setTyped] = useState<string | null>(null);
  const [missing, setMissing] = useState("");
  const shown = typed ?? (current ? current.url : page === "start" ? "about:home" : missing);

  function go(event: FormEvent) {
    event.preventDefault();
    const text = (typed ?? "").trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
    setTyped(null);
    const hit = PAGES.find((item) => item.url === text);
    if (hit) {
      setMissing("");
      onOpen(hit.id);
    } else if (text === "" || text === "about:home") onOpen("start");
    else {
      setMissing(text);
      onOpen("missing");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white text-[#1b1b1b]">
      <form onSubmit={go} className="flex items-center gap-2 border-b border-[#d8dbe2] bg-[#eef0f4] px-2 py-1.5">
        <button type="button" onClick={() => onOpen("start")} className="h-7 rounded px-2 text-xs font-semibold text-[#2a3140] outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
          Home
        </button>
        <label className="sr-only" htmlFor="lab-address">
          Address
        </label>
        <input
          id="lab-address"
          value={shown}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={() => setTyped(null)}
          autoComplete="off"
          spellCheck={false}
          className="h-7 min-w-0 flex-1 rounded-full border border-[#c5c9d3] bg-white px-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
        />
      </form>
      <nav aria-label="Bookmarks" className="flex flex-wrap gap-1 border-b border-[#d8dbe2] bg-[#f6f7f9] px-2 py-1">
        {PAGES.map((item) => (
          <button key={item.id} type="button" onClick={() => onOpen(item.id)} aria-current={page === item.id ? "page" : undefined} className={`rounded px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${page === item.id ? "bg-[#dbe6f7] font-semibold" : "hover:bg-black/10"}`}>
            {item.title}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-auto p-4 text-sm">
        {current ? (
          <article>
            <p className="text-xs text-[#5f5f5f]">{current.url} · simulated page for this lab</p>
            <h2 className="mt-1 text-xl font-semibold">{current.title}</h2>
            <p className="mt-1 text-[#3f3f46]">{current.lead}</p>
            <table className="mt-4 w-full border-collapse text-left">
              <tbody>
                {current.rows.map(([key, value]) => (
                  <tr key={key} className="border-t border-[#e5e5e5]">
                    <th scope="row" className="w-2/5 py-2 pr-3 align-top text-xs font-semibold uppercase tracking-wide text-[#5f5f5f]">
                      {key}
                    </th>
                    <td className="py-2">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {current.notes.map((note) => (
              <p key={note} className="mt-3 rounded border-l-4 border-[#0067c0] bg-[#eef4fc] px-3 py-2 text-xs text-[#1f3b63]">
                {note}
              </p>
            ))}
          </article>
        ) : page === "missing" ? (
          <article>
            <h2 className="text-lg font-semibold">This page is not part of the lab</h2>
            <p className="mt-2 text-[#3f3f46]">The lab browser only opens the three vendor life cycle pages in the bookmarks bar. It never connects to the internet.</p>
          </article>
        ) : (
          <article>
            <h2 className="text-xl font-semibold">Vendor life cycle pages</h2>
            <p className="mt-1 text-[#3f3f46]">Support dates decide how long a server can run safely. Open each candidate&apos;s page.</p>
            <ul className="mt-4 space-y-2">
              {PAGES.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => onOpen(item.id)} className="w-full rounded border border-[#d8dbe2] px-3 py-2 text-left outline-none hover:bg-[#f6f7f9] focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                    <span className="block font-semibold">{item.title}</span>
                    <span className="block text-xs text-[#5f5f5f]">
                      {item.url}
                      {visited.includes(item.id) ? " · opened" : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </div>
  );
}

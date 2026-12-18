"use client";

import { useState } from "react";
import { Bell, Boxes, Download, FileText, FolderOpen, Home, KeyRound, List, Search, X } from "lucide-react";
import type { CloudAction, CloudResource, CloudState } from "@/lib/sims/cloud/types";

export type PortalView = "home" | "groups" | "resources" | "subscriptions" | "notes";

const MENU: { view: PortalView; label: string; icon: typeof Home }[] = [
  { view: "home", label: "Home", icon: Home },
  { view: "groups", label: "Resource groups", icon: FolderOpen },
  { view: "resources", label: "All resources", icon: Boxes },
  { view: "subscriptions", label: "Subscriptions", icon: KeyRound },
  { view: "notes", label: "Notes", icon: FileText },
];

const th = "border-b border-[#d1d1d1] bg-[#f3f2f1] px-3 py-2 text-left text-xs font-semibold text-[#323130]";
const td = "border-b border-[#edebe9] px-3 py-2 text-sm";
const button = "inline-flex h-8 items-center gap-1.5 rounded border border-[#8a8886] bg-white px-3 text-sm text-[#201f1e] outline-none hover:bg-[#f3f2f1] focus-visible:ring-2 focus-visible:ring-[#0078d4]";

function subName(state: CloudState, id: string) {
  return state.subscriptions.find((sub) => sub.id === id)?.name ?? id;
}

export function CloudPortal({
  state,
  dispatch,
  notesFile,
  view,
  setView,
}: {
  state: CloudState;
  dispatch: (action: CloudAction) => void;
  notesFile: string;
  view: PortalView;
  setView: (view: PortalView) => void;
}) {
  const [blade, setBlade] = useState<CloudResource | null>(null);
  const [search, setSearch] = useState("");
  const [bellOpen, setBellOpen] = useState(false);
  const [filterGroup, setFilterGroup] = useState<string | null>(null);
  const matches = search.trim() ? state.resources.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 6) : [];

  function open(next: PortalView) {
    setBlade(null);
    setView(next);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#faf9f8] text-[#201f1e]">
      <div className="flex h-11 shrink-0 items-center gap-3 bg-[#1b2a3a] px-3 text-white">
        <span className="whitespace-nowrap text-sm font-semibold">Cloud Portal</span>
        <div className="relative min-w-0 max-w-xl flex-1">
          <Search className="pointer-events-none absolute left-2 top-1.5 h-4 w-4 text-[#605e5c]" aria-hidden="true" />
          <label className="sr-only" htmlFor="portal-search">
            Search resources
          </label>
          <input
            id="portal-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search resources, services, and docs"
            autoComplete="off"
            className="h-7 w-full rounded bg-white pl-8 pr-2 text-sm text-[#201f1e] outline-none focus-visible:ring-2 focus-visible:ring-[#60cdff]"
          />
          {matches.length ? (
            <ul aria-label="Search results" className="absolute left-0 right-0 top-8 z-20 rounded border border-[#d1d1d1] bg-white text-[#201f1e] shadow-lg">
              {matches.map((item) => (
                <li key={`${item.subscriptionId}/${item.name}`}>
                  <button
                    type="button"
                    className="flex w-full flex-col px-3 py-1.5 text-left text-sm outline-none hover:bg-[#f3f2f1] focus-visible:bg-[#f3f2f1]"
                    onClick={() => {
                      setBlade(item);
                      setSearch("");
                    }}
                  >
                    <span>{item.name}</span>
                    <span className="text-xs text-[#605e5c]">{item.type}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="relative ml-auto flex items-center gap-3">
          <button type="button" aria-label={`Notifications, ${state.notifications.length} new`} aria-expanded={bellOpen} className="relative rounded p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#60cdff]" onClick={() => setBellOpen(!bellOpen)}>
            <Bell className="h-4 w-4" aria-hidden="true" />
            {state.notifications.length ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#f7630c]" aria-hidden="true" /> : null}
          </button>
          <span className="hidden text-xs sm:inline">alex.morgan@contoso.example</span>
          {bellOpen ? (
            <div role="region" aria-label="Notifications" className="absolute right-0 top-9 z-20 w-72 rounded border border-[#d1d1d1] bg-white p-3 text-sm text-[#201f1e] shadow-lg">
              {state.notifications.length ? (
                <>
                  <ul className="space-y-2">
                    {state.notifications.map((note, index) => (
                      <li key={index}>{note}</li>
                    ))}
                  </ul>
                  <button type="button" className={`${button} mt-3`} onClick={() => dispatch({ type: "notifications.clear" })}>
                    Dismiss all
                  </button>
                </>
              ) : (
                <p>No new notifications.</p>
              )}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Portal menu" className="hidden w-48 shrink-0 border-r border-[#d1d1d1] bg-white py-2 sm:block">
          {MENU.map((item) => (
            <button
              key={item.view}
              type="button"
              aria-current={view === item.view && !blade ? "page" : undefined}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0078d4] ${view === item.view && !blade ? "bg-[#eff6fc] font-semibold text-[#005a9e]" : "hover:bg-[#f3f2f1]"}`}
              onClick={() => open(item.view)}
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-auto">
          <div className="border-b border-[#edebe9] px-3 py-2 sm:hidden">
            <label className="text-xs font-semibold" htmlFor="portal-menu-select">
              Go to
            </label>
            <select id="portal-menu-select" className="ml-2 h-8 rounded border border-[#8a8886] bg-white px-2 text-sm" value={view} onChange={(event) => open(event.target.value as PortalView)}>
              {MENU.map((item) => (
                <option key={item.view} value={item.view}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          {blade ? <ResourceBlade resource={blade} state={state} onClose={() => setBlade(null)} /> : null}
          {!blade && view === "home" ? <HomeView state={state} open={open} /> : null}
          {!blade && view === "groups" ? (
            <section className="p-4" aria-labelledby="portal-groups">
              <h2 id="portal-groups" className="text-xl font-semibold">
                Resource groups
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[32rem] border-collapse bg-white">
                  <thead>
                    <tr>
                      <th className={th}>Name</th>
                      <th className={th}>Subscription</th>
                      <th className={th}>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.resourceGroups.map((group) => (
                      <tr key={`${group.subscriptionId}/${group.name}`}>
                        <td className={td}>
                          <button
                            type="button"
                            className="text-[#005a9e] underline outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4]"
                            onClick={() => {
                              setFilterGroup(group.name);
                              open("resources");
                            }}
                          >
                            {group.name}
                          </button>
                        </td>
                        <td className={td}>{subName(state, group.subscriptionId)}</td>
                        <td className={td}>{group.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {!blade && view === "resources" ? (
            <section className="p-4" aria-labelledby="portal-resources">
              <h2 id="portal-resources" className="text-xl font-semibold">
                All resources
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={button} onClick={() => dispatch({ type: "portal.export" })}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export to CSV
                </button>
                {filterGroup ? (
                  <button type="button" className={button} onClick={() => setFilterGroup(null)}>
                    Resource group: {filterGroup}
                    <X className="h-3.5 w-3.5" aria-label="Clear filter" />
                  </button>
                ) : null}
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[40rem] border-collapse bg-white">
                  <thead>
                    <tr>
                      <th className={th}>Name</th>
                      <th className={th}>Type</th>
                      <th className={th}>Resource group</th>
                      <th className={th}>Location</th>
                      <th className={th}>Subscription</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.resources
                      .filter((item) => !filterGroup || item.resourceGroup === filterGroup)
                      .map((item) => (
                        <tr key={`${item.subscriptionId}/${item.name}`}>
                          <td className={td}>
                            <button type="button" className="text-[#005a9e] underline outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4]" onClick={() => setBlade(item)}>
                              {item.name}
                            </button>
                          </td>
                          <td className={td}>{item.type}</td>
                          <td className={td}>{item.resourceGroup}</td>
                          <td className={td}>{item.location}</td>
                          <td className={td}>{subName(state, item.subscriptionId)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {!blade && view === "subscriptions" ? (
            <section className="p-4" aria-labelledby="portal-subs">
              <h2 id="portal-subs" className="text-xl font-semibold">
                Subscriptions
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[32rem] border-collapse bg-white">
                  <thead>
                    <tr>
                      <th className={th}>Subscription name</th>
                      <th className={th}>Subscription ID</th>
                      <th className={th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.subscriptions.map((sub) => (
                      <tr key={sub.id}>
                        <td className={td}>{sub.name}</td>
                        <td className={td}>{sub.id}</td>
                        <td className={td}>{sub.state}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {!blade && view === "notes" ? <NotesView key={notesFile} state={state} dispatch={dispatch} file={notesFile} /> : null}
        </main>
      </div>
    </div>
  );
}

function HomeView({ state, open }: { state: CloudState; open: (view: PortalView) => void }) {
  return (
    <section className="p-4" aria-labelledby="portal-home">
      <h2 id="portal-home" className="text-xl font-semibold">
        Welcome to the Cloud Portal
      </h2>
      <p className="mt-2 max-w-prose text-sm text-[#323130]">
        You can look around here, but the weekly inventory has to be repeatable. Use the terminal at the bottom to build it, and write down what you ran on the Notes page.
      </p>
      <ul className="mt-4 grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
        {MENU.filter((item) => item.view !== "home").map((item) => (
          <li key={item.view}>
            <button type="button" className={`${button} w-full justify-start`} onClick={() => open(item.view)}>
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-[#605e5c]">
        <List className="h-3.5 w-3.5" aria-hidden="true" />
        {state.subscriptions.length} subscriptions · {state.resources.length} resources visible to you
      </p>
    </section>
  );
}

function ResourceBlade({ resource, state, onClose }: { resource: CloudResource; state: CloudState; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Resource group", resource.resourceGroup],
    ["Location", resource.location],
    ["Subscription", subName(state, resource.subscriptionId)],
    ["Subscription ID", resource.subscriptionId],
    ["Type", resource.type],
    ["Tags", resource.tags ? Object.entries(resource.tags).map(([key, value]) => `${key}: ${value}`).join(", ") : "No tags"],
  ];
  return (
    <section className="p-4" aria-label={`${resource.name} overview`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{resource.name}</h2>
          <p className="text-xs text-[#605e5c]">{resource.type} · Overview</p>
        </div>
        <button type="button" className={button} onClick={onClose}>
          <X className="h-4 w-4" aria-hidden="true" />
          Close
        </button>
      </div>
      <h3 className="mt-4 text-sm font-semibold">Essentials</h3>
      <dl className="mt-2 grid max-w-2xl grid-cols-[10rem_1fr] gap-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-[#605e5c]">{label}</dt>
            <dd className="break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-[#605e5c]">Activity log and Access control (IAM) are not part of this project yet.</p>
    </section>
  );
}

function NotesView({ state, dispatch, file }: { state: CloudState; dispatch: (action: CloudAction) => void; file: string }) {
  const saved = state.files[file] ?? "";
  const [text, setText] = useState(saved);
  return (
    <section className="flex h-full flex-col p-4" aria-labelledby="portal-notes">
      <h2 id="portal-notes" className="text-xl font-semibold">
        Notes: {file}
      </h2>
      <p className="mt-1 text-sm text-[#323130]">A runbook note for whoever runs this next Monday: what the command does, the exact command, the subscription, and what the output means.</p>
      <label className="sr-only" htmlFor="notes-text">
        Contents of {file}
      </label>
      <textarea id="notes-text" value={text} onChange={(event) => setText(event.target.value)} rows={12} spellCheck className="mt-3 min-h-40 w-full flex-1 rounded border border-[#8a8886] bg-white p-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4]" />
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className={button} onClick={() => dispatch({ type: "file.save", name: file, content: text })}>
          Save
        </button>
        <span role="status" className="text-xs text-[#605e5c]">
          {text === saved ? (saved ? "Saved" : "Nothing saved yet") : "Unsaved changes"}
        </span>
      </div>
    </section>
  );
}

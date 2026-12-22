"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { applyAction } from "@/lib/sims/cloud/engine";
import { clearCloudState, loadCloudState, saveCloudState } from "@/lib/sims/cloud/persistence";
import { findCloudProject } from "@/lib/sims/cloud/projects";
import type { CloudAction, CloudState } from "@/lib/sims/cloud/types";
import type { SimulatorProps } from "@/lib/sims/registry";
import { CloudPortal } from "./cloud-portal";
import type { PortalView } from "./cloud-portal";
import { CloudTerminal } from "./cloud-terminal";
import { CloudTicket } from "./cloud-ticket";
import { whenProgressReady } from "@/lib/progress/account";

const chromeButton = "inline-flex h-8 items-center rounded border border-[#2e2e33] bg-[#27272a] px-3 text-xs font-semibold text-[#e4e4e7] outline-none hover:bg-[#3f3f46] focus-visible:ring-2 focus-visible:ring-[#60a5fa]";

export function CloudSimulator({ path, phase, module, project, title, eyebrow, backHref }: SimulatorProps) {
  const definition = useMemo(() => findCloudProject(path, phase, module, project), [path, phase, module, project]);
  const [state, setState] = useState<CloudState | null>(null);
  const [view, setView] = useState<PortalView>(definition?.map ? "map" : "home");
  const [ticketOpen, setTicketOpen] = useState(true);
  const [saved, setSaved] = useState<"saved" | "not-saved">("saved");

  useEffect(() => {
    if (!definition) return;
    let cancelled = false;
    // Saved progress lives in the browser, so it can only be read after mount,
    // and after account sync has brought in the latest copy.
    void whenProgressReady().then(() => {
      if (!cancelled) setState(loadCloudState(path, project) ?? definition.create());
    });
    return () => {
      cancelled = true;
    };
  }, [definition, path, project]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state) setSaved(saveCloudState(path, project, state) ? "saved" : "not-saved");
  }, [state, path, project]);

  const dispatch = useCallback((action: CloudAction) => setState((current) => (current ? applyAction(current, action) : current)), []);

  function reset() {
    if (!definition || !window.confirm("Reset this project? Your progress will be erased and the subscription will start fresh.")) return;
    clearCloudState(path, project);
    setState(definition.create());
    setView(definition.map ? "map" : "home");
  }

  if (!definition) return <p className="p-6 text-sm">This project is not available.</p>;
  if (!state) return <div className="fixed inset-0 bg-[#111318]" aria-busy="true" />;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#111318] text-white">
      <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#2a3140] px-4 py-1">
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-5 w-5 text-[#60a5fa]" aria-hidden="true" />
          HackLynx
        </span>
        <h1 className="text-sm font-semibold">{title}</h1>
        <p className="hidden text-sm text-[#a1a1aa] min-[1100px]:block">{eyebrow}</p>
        <span className="ml-auto rounded-full border border-[#2e2e33] bg-[#27272a] px-2.5 py-1 text-xs text-[#d4d4d8]" role="status">
          {saved === "saved" ? "Progress saved in this browser" : "Could not save progress in this browser"}
        </span>
        <button type="button" className={chromeButton} aria-pressed={ticketOpen} onClick={() => setTicketOpen(!ticketOpen)}>
          Ticket
        </button>
        <button type="button" className={chromeButton} onClick={reset}>
          Reset
        </button>
        <Link href={backHref} className={chromeButton}>
          Exit
        </Link>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-[3]">
            <CloudPortal state={state} dispatch={dispatch} notesFile={definition.notesFile} notesHint={definition.notesHint} mapSubs={definition.map?.subscriptions ?? null} view={view} setView={setView} />
          </div>
          <div className="h-[38%] min-h-[11rem] shrink-0 border-t border-[#2a3140]">
            <CloudTerminal state={state} dispatch={dispatch} />
          </div>
        </div>
        {ticketOpen ? (
          <div className="max-h-[40%] w-full shrink-0 border-t border-[#2a3140] md:max-h-none md:w-80 md:border-l md:border-t-0">
            <CloudTicket project={definition} state={state} path={path} />
          </div>
        ) : null}
      </div>
      <p className="shrink-0 border-t border-[#2a3140] px-4 py-1 text-center text-[11px] text-[#a1a1aa]">
        HackLynx simulation. This is not a real cloud account and is not affiliated with Microsoft or Amazon.
      </p>
    </div>
  );
}

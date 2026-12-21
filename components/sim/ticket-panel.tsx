"use client";

import { useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { Check, Copy, Minus } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import type { SimProject } from "@/lib/sim/projects/types";
import { Dialog, dialogButton, dialogFooter, dialogPrimary } from "./dialog";
import { useSim } from "./sim-context";
import { Mascot } from "@/components/brand/mascot";

const WIDTH = 320;

export function TicketPanel({ project, backHref }: { project: SimProject; backHref: string }) {
  const { state, dispatch, bounds } = useSim();
  const ticket = state.workspace.ticket;
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const done = project.tasks.filter((task) => task.check(state)).length;
  const ready = done === project.tasks.length;
  const left = drag?.x ?? ticket.x ?? Math.max(8, bounds.width - WIDTH - 16);
  const top = drag?.y ?? ticket.y ?? 16;
  const maxHeight = Math.max(180, bounds.height - 48 - 32);

  if (ticket.hidden) return null;

  function place(nextX: number, nextY: number, width: number, height: number) {
    return {
      x: Math.min(Math.max(0, nextX), Math.max(0, bounds.width - width)),
      y: Math.min(Math.max(0, nextY), Math.max(0, bounds.height - 48 - height)),
    };
  }

  function onDrag(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    const card = (event.currentTarget as HTMLElement).parentElement;
    const width = card?.offsetWidth ?? WIDTH;
    const height = card?.offsetHeight ?? 48;
    const originX = left;
    const originY = top;
    const startX = event.clientX;
    const startY = event.clientY;
    function move(next: PointerEvent) {
      setDrag(place(originX + next.clientX - startX, originY + next.clientY - startY, width, height));
    }
    function up(next: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const settled = place(originX + next.clientX - startX, originY + next.clientY - startY, width, height);
      setDrag(null);
      dispatch({ type: "workspace.ticket", patch: settled });
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(project.ticket.access.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function submit() {
    if (!ready) return;
    if (!ticket.completedAt) dispatch({ type: "workspace.ticket", patch: { completedAt: new Date().toISOString() } });
    setCompleteOpen(true);
  }

  return (
    <>
      <aside
        className="absolute z-[65] text-[#1b1b1b]"
        style={{ left, top, width: ticket.collapsed ? undefined : WIDTH, maxHeight }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        {ticket.collapsed ? (
          <button
            type="button"
            className="w-56 rounded-full bg-white px-4 py-2 text-left text-sm shadow-[0_12px_32px_rgba(0,0,0,0.28)] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
            onClick={() => dispatch({ type: "workspace.ticket", patch: { collapsed: false } })}
          >
            <span className="font-semibold">{project.ticket.id} · {done} of {project.tasks.length} tasks</span>
            <span className="mt-1 block h-1 overflow-hidden rounded-full bg-[#e5e5e5]">
              <span className="block h-full bg-[#107c10]" style={{ width: `${(done / project.tasks.length) * 100}%` }} />
            </span>
          </button>
        ) : (
          <div className="flex max-h-[inherit] flex-col overflow-hidden rounded-xl bg-white shadow-[0_16px_48px_rgba(0,0,0,0.28)]">
            <header className="flex cursor-default items-center gap-2 border-b border-[#e5e5e5] px-3 py-2" onPointerDown={onDrag}>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
                <p className="text-sm font-semibold">{project.ticket.id}</p>
              </div>
              <span className="rounded-full bg-[#f3f3f3] px-2 py-0.5 text-xs">{project.ticket.priority}</span>
              <button type="button" aria-label="Minimize ticket" className="grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => dispatch({ type: "workspace.ticket", patch: { collapsed: true } })}>
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>
            <div data-ticket-body="" className="min-h-0 flex-1 overflow-auto px-3 py-3 text-sm">
              <h2 className="text-base font-semibold">{project.ticket.title}</h2>
              <blockquote className="mt-2 text-[#1b1b1b]">{project.ticket.request}</blockquote>
              <p className="mt-1 text-xs text-[#3f3f46]">{project.ticket.from}</p>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">ACCESS</h3>
              <p className="mt-1">Sign in as: {project.ticket.access.username}</p>
              <p className="mt-1 flex items-center gap-2">
                <span>Password: {project.ticket.access.password}</span>
                <button type="button" className="inline-flex h-7 items-center gap-1 rounded border border-[#d1d1d1] px-2 text-xs outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => void copyPassword()}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {copied ? "Copied" : "Copy"}
                </button>
              </p>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
              <ul className="mt-1 space-y-1">
                {project.ticket.requirements.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h3 data-ticket-tasks="" className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">TASKS</h3>
              <ul className="mt-1 space-y-2">
                {project.tasks.map((task) => {
                  const complete = task.check(state);
                  return (
                    <li key={task.id} className="flex items-start gap-2">
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${complete ? "bg-[#107c10] text-white" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                        {complete ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span>
                        <span className="sr-only">{complete ? "Complete. " : "Not complete. "}</span>
                        {task.title}
                        <a className="mt-0.5 block text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]" href={lessonHref(project.path, project.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                          Review lesson
                        </a>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={project.tasks.length} aria-valuenow={done} aria-label={`${done} of ${project.tasks.length} tasks`}>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e5]">
                  <div className="h-full bg-[#107c10]" style={{ width: `${(done / project.tasks.length) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-[#3f3f46]">{done} of {project.tasks.length} tasks</p>
              </div>
              <button type="button" disabled={!ready} className="mt-3 h-8 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:cursor-default disabled:bg-[#c4c4c4]" onClick={submit}>
                Submit project
              </button>
            </div>
          </div>
        )}
      </aside>
      {completeOpen ? (
        <Dialog title="Project complete" onClose={() => setCompleteOpen(false)}>
          <Mascot mood="celebrate" size={72} className="mt-2" />
          <ul className="mt-3 space-y-1 text-sm">
            {project.tasks.map((task) => (
              <li key={task.id}>{task.title}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm">Your project document will be generated here</p>
          <div className={dialogFooter}>
            <Link href={backHref} className={dialogButton}>Back to path</Link>
            <button type="button" className={dialogPrimary} onClick={() => setCompleteOpen(false)}>Keep exploring</button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

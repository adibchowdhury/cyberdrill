"use client";

import { useState } from "react";
import type { Process, SimWindow, TaskManagerPayload } from "@/lib/sim/types";
import { useSim } from "./sim-context";

type Sort = TaskManagerPayload["sort"];

const SORTS: Array<{ key: Sort; label: string }> = [
  { key: "name", label: "Name" },
  { key: "cpu", label: "CPU" },
  { key: "memory", label: "Memory" },
  { key: "disk", label: "Disk" },
];

function sorted(list: Process[], sort: Sort) {
  const copy = [...list];
  if (sort === "name") return copy.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.pid - b.pid);
  const value = (item: Process) => (sort === "cpu" ? item.cpuPercent : sort === "memory" ? item.ws : item.diskMBps);
  return copy.sort((a, b) => value(b) - value(a) || a.pid - b.pid);
}

function megabytes(kilobytes: number) {
  return `${(kilobytes / 1024).toLocaleString("en-US", { maximumFractionDigits: 1 })} MB`;
}

export function TaskManagerWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app !== "task-manager") return null;
  return <TaskManagerBody win={win} sort={payload.sort} selected={payload.selected} />;
}

function TaskManagerBody({ win, sort, selected }: { win: SimWindow; sort: Sort; selected: number | null }) {
  const { state, dispatch } = useSim();
  const [message, setMessage] = useState("");
  const list = state.processes ?? [];
  const rows = sorted(list, sort);
  const chosen = list.find((item) => item.pid === selected) ?? null;
  const cpu = Math.min(100, list.reduce((sum, item) => sum + item.cpuPercent, 0));
  const memory = list.reduce((sum, item) => sum + item.ws, 0);
  const disk = list.reduce((sum, item) => sum + item.diskMBps, 0);

  function patch(next: Partial<TaskManagerPayload>) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "task-manager", sort, selected, ...next } });
  }

  function endTask() {
    if (!chosen) return;
    if (chosen.protected) {
      setMessage(`Task Manager cannot end ${chosen.name} (${chosen.pid}). Access is denied.`);
      return;
    }
    dispatch({ type: "proc.stop", pid: chosen.pid });
    patch({ selected: null });
    setMessage(`Ended ${chosen.name} (${chosen.pid}).`);
  }

  if (list.length === 0) {
    return <p className="grid h-full place-items-center bg-white text-sm text-[#1a1a1a]">Task Manager has no process data on this machine.</p>;
  }

  return (
    <div className="flex h-full flex-col bg-white text-sm text-[#1a1a1a]">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-[#e5e5e5] bg-[#f6f6f6] px-3 py-2" role="status" aria-label="Resource totals">
        <span>CPU {cpu}%</span>
        <span>Memory {megabytes(memory)} in use</span>
        <span>Disk {disk.toFixed(1)} MB/s</span>
        <span className="ml-auto flex items-center gap-2">
          <label htmlFor={`${win.id}-sort`} className="text-xs">Sort by</label>
          <select id={`${win.id}-sort`} className="rounded border border-[#8a8a8a] bg-white px-1 py-0.5" value={sort} onChange={(event) => patch({ sort: event.target.value as Sort })}>
            {SORTS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <button type="button" className="rounded border border-[#8a8a8a] bg-white px-3 py-0.5 outline-none hover:bg-[#f0f0f0] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:opacity-50" disabled={!chosen} onClick={endTask}>End task</button>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-[#f6f6f6]">
            <tr>
              <th className="px-2 py-1 font-semibold">Name</th>
              <th className="px-2 py-1 font-semibold">PID</th>
              <th className="px-2 py-1 font-semibold">User name</th>
              <th className="px-2 py-1 font-semibold">Type</th>
              <th className="px-2 py-1 text-right font-semibold">CPU</th>
              <th className="px-2 py-1 text-right font-semibold">Memory</th>
              <th className="px-2 py-1 text-right font-semibold">Disk</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.pid} aria-selected={item.pid === selected} className={item.pid === selected ? "bg-[#cce4f7]" : "hover:bg-black/[0.04]"}>
                <td className="px-2 py-1">
                  <button type="button" className="text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => patch({ selected: item.pid })} aria-label={`Select ${item.name} (${item.pid})`}>{item.name}</button>
                </td>
                <td className="px-2 py-1">{item.pid}</td>
                <td className="px-2 py-1">{item.user}</td>
                <td className="px-2 py-1">{item.services.length ? `Service: ${item.services.join(", ")}` : item.session === 0 ? "Background process" : "App"}</td>
                <td className="px-2 py-1 text-right">{item.cpuPercent}%</td>
                <td className="px-2 py-1 text-right">{megabytes(item.ws)}</td>
                <td className="px-2 py-1 text-right">{item.diskMBps.toFixed(1)} MB/s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="h-6 truncate border-t border-[#e5e5e5] bg-[#f6f6f6] px-3 py-0.5 text-xs" role="status">{message || `${list.length} processes`}</div>
    </div>
  );
}

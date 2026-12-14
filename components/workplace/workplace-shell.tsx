"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { House, Minus, Plus, RotateCcw, RotateCw, X } from "lucide-react";
import { EditChrome } from "@/components/workplace/edit-ui";
import { WorkplaceProvider, useWorkplace, type Hover } from "@/components/workplace/context";
import { WorkplaceLoading } from "@/components/workplace/loading";
import { peerOf } from "@/lib/workplace/environment";
import { FLOW_COLOR, FLOW_LABEL, FLOW_TYPES } from "@/lib/workplace/traffic";
import type { NetworkMode } from "@/components/workplace/context";
import { interfaceKind, isRackPlacement, windowsDesk, type Device, type InterfaceKind } from "@/lib/workplace/types";

const HINT_KEY = "cyberdrill:workplace-hint:v1";

const WindowsServer = dynamic(() => import("@/components/sim/windows-server").then((mod) => mod.WindowsServer), { ssr: false });

const WorkplaceCanvas = dynamic(() => import("@/components/workplace/workplace-canvas").then((mod) => mod.WorkplaceCanvas), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <WorkplaceLoading progress={18} />
    </div>
  ),
});

const controlButton =
  "pointer-events-auto grid h-11 w-11 place-items-center rounded-lg border border-line bg-surface text-foreground shadow-sm outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent";

function subscribeNothing() {
  return () => undefined;
}

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

let webglSnapshot: "ready" | "missing" | null = null;

function readWebgl() {
  if (webglSnapshot) return webglSnapshot;
  webglSnapshot = webglAvailable() ? "ready" : "missing";
  return webglSnapshot;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function readVisible() {
  return document.visibilityState === "visible";
}

function subscribeHint(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readHint() {
  try {
    return localStorage.getItem(HINT_KEY) !== "1";
  } catch {
    return false;
  }
}

function tabCopy(device: Device, tab: InterfaceKind) {
  if (tab === "os") {
    if (device.os === "Windows Server 2022") return "Remote desktop into Windows Server 2022 (simulated).";
    if (device.os === "Windows 11") return "Remote desktop into Windows 11 (simulated).";
    if (device.kind === "server") return "Hypervisor console (simulated).";
    return "Operating system session (simulated).";
  }
  if (tab === "terminal") return "PowerShell / Bash console.";
  if (device.kind === "switch") return "Web management UI for the switch.";
  if (device.kind === "router") return "Web management UI for the router.";
  if (device.kind === "firewall") return "Web management UI for the firewall.";
  return "Web management UI (simulated).";
}

export function WorkplaceShell() {
  return (
    <WorkplaceProvider>
      <WorkplaceView />
    </WorkplaceProvider>
  );
}

function WorkplaceView() {
  const state = useWorkplace();
  const goBack = state.goBack;
  const webgl = useSyncExternalStore(subscribeNothing, readWebgl, () => "unknown" as const);
  const visible = useSyncExternalStore(subscribeVisibility, readVisible, () => true);
  const storedHint = useSyncExternalStore(subscribeHint, readHint, () => false);
  const [dismissed, setDismissed] = useState(false);
  const hint = storedHint && !dismissed;
  const panelDevice = state.using || state.editing ? null : state.level === "equipment" ? state.device : state.hover?.kind === "device" ? state.env.devices.get(state.hover.id) ?? null : null;
  const shown = state.device ?? state.simDevice;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (state.using) return;
      if (state.editing && (state.placing || state.moving || state.dialog)) return;
      if (event.key === "Escape") goBack();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goBack, state]);

  function dismissHint() {
    setDismissed(true);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      return;
    }
  }

  return (
    <div className="fixed inset-x-0 top-16 bottom-0 z-30" style={{ background: "linear-gradient(to bottom, #7ea0c4 0%, #c5d4e0 45%, #e7d2bc 100%)" }}>
      {webgl === "unknown" ? (
        <div className="grid h-full place-items-center">
          <WorkplaceLoading progress={8} />
        </div>
      ) : webgl === "ready" ? (
        <WorkplaceCanvas visible={visible} />
      ) : (
        <div className="grid h-full place-items-center px-6 text-center">
          <p className="max-w-md text-sm leading-6 text-muted">This preview needs WebGL, which isn&apos;t available in this browser.</p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(12,11,14,0.32) 100%)" }} />
      <div className="pointer-events-none absolute inset-4" inert={state.using || undefined}>
        <div className="pointer-events-none absolute top-0 left-1/2 z-20 flex max-w-full -translate-x-1/2 items-center gap-2">
          <p className="rounded-full border border-line bg-surface/90 px-3 py-1 text-xs text-muted">Experimental: Virtual Workplace preview</p>
          <div className="pointer-events-auto flex overflow-hidden rounded-full border border-line bg-surface/90 text-xs font-semibold shadow-sm" role="group" aria-label="Workplace mode">
            <button type="button" className={`h-7 px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.editing ? "text-foreground" : "bg-selected text-accent"}`} aria-pressed={!state.editing} onClick={() => state.setEditing(false)}>
              Explore
            </button>
            <button type="button" className={`h-7 px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.editing ? "bg-selected text-accent" : "text-foreground"}`} aria-pressed={state.editing} onClick={() => state.setEditing(true)}>
              Edit
            </button>
          </div>
        </div>
        <div className="pointer-events-none absolute top-0 left-0 z-10 flex min-w-0 max-w-full flex-col items-start gap-2" style={panelDevice ? { maxWidth: "calc(100% - 23rem)" } : undefined}>
          <nav aria-label="Workplace location" className="pointer-events-auto flex max-w-full min-w-0 flex-wrap items-center gap-1 rounded-lg border border-line bg-surface/90 px-2 py-1 text-sm text-foreground shadow-sm">
            <button type="button" className="rounded px-1 outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent" onClick={state.enterWorkplace}>
              Workplace
            </button>
            {state.room ? (
              <>
                <span className="text-muted">/</span>
                <button type="button" className="rounded px-1 outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent" onClick={() => state.enterRoom(state.room?.id ?? "")}>
                  {state.room.name}
                </button>
              </>
            ) : null}
            {shown ? (
              <>
                <span className="text-muted">/</span>
                <span className="px-1">{shown.hostname}</span>
              </>
            ) : null}
            {state.level !== "workplace" ? (
              <button type="button" className="ml-2 rounded px-1 font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={state.goBack}>
                Back
              </button>
            ) : null}
          </nav>
          <div className="pointer-events-auto flex h-9 items-center overflow-hidden rounded-lg border border-line bg-surface/90 text-sm shadow-sm" role="group" aria-label="Network">
            <span className="px-2 text-xs font-semibold tracking-wide text-muted uppercase">Network</span>
            {(["off", "topology", "traffic"] as const satisfies readonly NetworkMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`h-9 px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.network === mode ? "bg-selected font-semibold text-accent" : "text-foreground hover:bg-raised"}`}
                aria-pressed={state.network === mode}
                onClick={() => state.setNetwork(mode)}
              >
                {mode === "off" ? "Off" : mode === "topology" ? "Topology" : "Traffic"}
              </button>
            ))}
          </div>
          {state.network === "traffic" ? (
            <div className="pointer-events-auto mt-2 w-fit rounded-xl border border-line bg-surface p-2 text-sm text-foreground shadow-sm">
              <div className="mb-1 flex gap-2">
                <button type="button" className="rounded px-1 font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={() => state.setFlowTypes(true)}>
                  All
                </button>
                <button type="button" className="rounded px-1 font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={() => state.setFlowTypes(false)}>
                  None
                </button>
                {state.selectedFlowId ? (
                  <button type="button" className="rounded px-1 font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={() => state.selectFlow(null)}>
                    Clear
                  </button>
                ) : null}
              </div>
              {FLOW_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2 py-0.5">
                  <input type="checkbox" checked={state.flowTypes[type]} onChange={() => state.toggleFlowType(type)} />
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: FLOW_COLOR[type] }} />
                  {FLOW_LABEL[type]}
                </label>
              ))}
            </div>
          ) : null}
        </div>
        {hint ? (
          <div className="pointer-events-auto absolute bottom-0 left-0 max-w-[280px] rounded-xl border border-line bg-surface p-3 text-sm leading-6 text-muted shadow-sm">
            <p>Drag to pan. Scroll to zoom. Q and E rotate the view by 90 degrees. Orbit is available on a selected device.</p>
            <button type="button" className="mt-3 text-sm font-semibold text-accent outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={dismissHint}>
              Dismiss
            </button>
          </div>
        ) : null}
        <div className="pointer-events-none absolute right-0 bottom-0 z-10 flex flex-col gap-2">
          <button type="button" className={controlButton} aria-label="Rotate left" onClick={() => state.issue({ type: "rotate", dir: -1 })}>
            <RotateCcw className="h-4 w-4" />
          </button>
          <button type="button" className={controlButton} aria-label="Rotate right" onClick={() => state.issue({ type: "rotate", dir: 1 })}>
            <RotateCw className="h-4 w-4" />
          </button>
          <button type="button" className={controlButton} aria-label="Zoom in" onClick={() => state.issue({ type: "zoom", dir: 1 })}>
            <Plus className="h-4 w-4" />
          </button>
          <button type="button" className={controlButton} aria-label="Zoom out" onClick={() => state.issue({ type: "zoom", dir: -1 })}>
            <Minus className="h-4 w-4" />
          </button>
          <button type="button" className={controlButton} aria-label="Reset view" onClick={() => state.issue({ type: "reset" })}>
            <House className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="pointer-events-auto h-9 rounded-lg border border-line bg-surface px-3 text-xs font-semibold tracking-wide text-foreground uppercase shadow-sm outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => state.setQuality(state.quality === "high" ? "low" : "high")}
          >
            Quality: {state.quality === "high" ? "High" : "Low"}
          </button>
        </div>
        {panelDevice ? <DetailPanel device={panelDevice} /> : null}
        <EditChrome />
      </div>
      <SelectorList />
      {state.using && state.simDevice ? <DeskSession key={state.simDevice.id} device={state.simDevice} reduced={state.reduced} onReady={state.setSuspended} /> : null}
    </div>
  );
}

function DeskSession({ device, reduced, onReady }: { device: Device; reduced: boolean; onReady: (ready: boolean) => void }) {
  const [show, setShow] = useState(false);
  const leaveRef = useRef<HTMLButtonElement>(null);
  const { enterRoom } = useWorkplace();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShow(true);
      onReady(true);
    }, reduced ? 0 : 600);
    return () => window.clearTimeout(timer);
  }, [device.id, onReady, reduced]);
  useEffect(() => {
    if (show) leaveRef.current?.focus();
  }, [show]);
  if (!show) return <div className="absolute inset-0 z-40" />;
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#111318]" role="region" aria-label={`${device.hostname} computer`} style={reduced ? undefined : { animation: "cyberdrill-desk-fade 180ms ease" }}>
      <style>{`@keyframes cyberdrill-desk-fade{from{opacity:0}to{opacity:1}}`}</style>
      <div className="flex h-12 shrink-0 items-center justify-end px-3">
        <button
          ref={leaveRef}
          type="button"
          className="h-9 rounded-lg border border-white/20 bg-[#1c1c1f] px-3 text-sm font-semibold text-white outline-none hover:bg-[#2a2a2e] focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Leave desk"
          onClick={() => enterRoom(device.roomId)}
        >
          Leave desk
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <WindowsServer
          path="windows-administration"
          phase="windows-server-infrastructure"
          module="windows-server-deployment"
          project="build-a-windows-server"
          title={device.hostname}
          eyebrow="IT Operations"
          backHref={`/workplace?room=${device.roomId}`}
          storeId={`workplace:${device.hostname}`}
          hostname={device.hostname}
          freePlay
        />
      </div>
    </div>
  );
}

function SelectorList() {
  const { env, level, room, device, using, enterRoom, activateRack, activateDevice, setHover, highlightPort } = useWorkplace();
  const inRoom = env.config.devices.filter((item) => item.roomId === room?.id);
  const racks = env.config.racks.filter((item) => item.roomId === room?.id);
  return (
    <ul className="sr-only" inert={using || undefined}>
      {level === "workplace"
        ? env.config.rooms.filter((item) => item.kind !== "break").map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => enterRoom(item.id)}>
                {item.name}
              </button>
            </li>
          ))
        : null}
      {level === "room"
        ? racks.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => activateRack(item.id)}>
                {item.name}
              </button>
            </li>
          ))
        : null}
      {level === "room"
        ? inRoom.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => activateDevice(item.id)}>
                {item.hostname}
              </button>
            </li>
          ))
        : null}
      {level === "equipment" && device
        ? device.components.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setHover({ kind: "component", deviceId: device.id, id: item.id })}>
                {item.label}
              </button>
            </li>
          ))
        : null}
      {level === "equipment" && device
        ? device.ports.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => highlightPort(device.id, item.id)}>
                {item.label}
              </button>
            </li>
          ))
        : null}
    </ul>
  );
}

function DetailPanel({ device }: { device: Device }) {
  const { env, hover, setHover, highlightPort, coverOn, facing, toggleCover, toggleFacing, level, enterRoom, openComputer } = useWorkplace();
  const [tabState, setTabState] = useState<{ deviceId: string; tab: InterfaceKind } | null>(null);
  const kinds = device.interfaces.map(interfaceKind);
  const tab = tabState?.deviceId === device.id && kinds.includes(tabState.tab) ? tabState.tab : kinds[0] ?? "physical";
  const reversible = isRackPlacement(device.placement);
  const hasCover = device.components.length > 0;
  return (
    <aside className="pointer-events-auto absolute top-0 right-0 z-20 max-h-[calc(100%-5.5rem)] w-[min(22rem,100%)] overflow-auto rounded-xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{device.hostname}</h2>
          <p className="text-sm text-muted">{device.model}</p>
        </div>
        <button type="button" className={controlButton} aria-label="Close details" onClick={() => enterRoom(device.roomId)}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        <div>
          <dt className="text-muted">Hostname (simulated)</dt>
          <dd className="text-foreground">{device.hostname}</dd>
        </div>
        <div>
          <dt className="text-muted">Role (simulated)</dt>
          <dd className="text-foreground">{device.role}</dd>
        </div>
        <div>
          <dt className="text-muted">IP (simulated)</dt>
          <dd className="text-foreground">{device.ip ?? "None"}</dd>
        </div>
        <div>
          <dt className="text-muted">Network segment (simulated)</dt>
          <dd className="text-foreground">
            {device.role.toLowerCase().includes("guest") ? (env.config.rooms.find((item) => item.id === device.roomId)?.guestSegment ?? "None") : (env.config.rooms.find((item) => item.id === device.roomId)?.segment ?? "None")}
          </dd>
        </div>
        <div>
          <dt className="text-muted">OS (simulated)</dt>
          <dd className="text-foreground">{device.os ?? "None"}</dd>
        </div>
      </dl>
      {level === "equipment" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {reversible ? (
            <button type="button" className="h-9 rounded-lg border border-line px-3 text-sm text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" aria-pressed={facing === "rear"} onClick={toggleFacing}>
              {facing === "front" ? "Front" : "Rear"}
            </button>
          ) : null}
          {hasCover ? (
            <button type="button" className="h-9 rounded-lg border border-line px-3 text-sm text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" aria-pressed={!coverOn} onClick={toggleCover}>
              {coverOn ? "Cover on" : "Cover off"}
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-1" role="tablist" aria-label="Device interfaces">
        {kinds.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={`h-8 rounded-lg px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${tab === item ? "bg-selected font-semibold text-accent" : "text-muted hover:bg-raised"}`}
            onClick={() => setTabState({ deviceId: device.id, tab: item })}
          >
            {item === "os" ? "Operating System" : item === "physical" ? "Physical" : item[0]?.toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>
      {tab === "physical" ? (
        <PhysicalList device={device} hover={hover} onHover={setHover} onPort={(portId) => highlightPort(device.id, portId)} env={env} />
      ) : tab === "os" && windowsDesk(device) ? (
        <div className="mt-4">
          <button type="button" className="h-9 rounded-lg border border-line px-3 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" onClick={() => openComputer(device.id)}>
            Use this computer
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <span className="inline-flex rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">Coming soon</span>
          <p className="text-sm leading-6 text-muted">{tabCopy(device, tab)}</p>
        </div>
      )}
    </aside>
  );
}

function PhysicalList({
  device,
  hover,
  onHover,
  onPort,
  env,
}: {
  device: Device;
  hover: Hover;
  onHover: (hover: Hover) => void;
  onPort: (portId: string) => void;
  env: ReturnType<typeof useWorkplace>["env"];
}) {
  return (
    <div className="mt-4 space-y-3 text-sm">
      {device.components.length > 0 ? (
        <ul className="space-y-1">
          {device.components.map((part) => {
            const lit = hover?.kind === "component" && hover.id === part.id;
            return (
              <li key={part.id}>
                <button
                  type="button"
                  className={`w-full rounded-md px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent ${lit ? "bg-selected text-accent" : "text-foreground hover:bg-raised"}`}
                  onMouseEnter={() => onHover({ kind: "component", deviceId: device.id, id: part.id })}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover({ kind: "component", deviceId: device.id, id: part.id })}
                >
                  {part.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">No field-replaceable components.</p>
      )}
      {device.ports.length > 0 ? (
        <ul className="space-y-1">
          {device.ports.map((port) => {
            const peer = peerOf(env, device.id, port.id);
            const lit = hover?.kind === "port" && hover.id === port.id;
            return (
              <li key={port.id}>
                <button
                  type="button"
                  className={`w-full rounded-md px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent ${lit ? "bg-selected text-accent" : "text-foreground hover:bg-raised"}`}
                  onMouseEnter={() => onHover({ kind: "port", deviceId: device.id, id: port.id })}
                  onMouseLeave={() => onHover(null)}
                  onClick={() => onPort(port.id)}
                >
                  {port.label}
                  <span className="mt-0.5 block text-xs text-muted">{peer ? `${peer.device.hostname} ${peer.port.label}` : "Unlinked"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

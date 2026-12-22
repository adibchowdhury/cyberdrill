import { cableFault, linkUp, send } from "../sim";
import { parseIp } from "../../addressing";
import { shortPort } from "../catalog";
import type { BuilderState } from "../types";
import type { BuilderProject } from "../projects/types";

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The cables and devices as a small SVG diagram. `before` and `after` are two states of the same network. */
function diagram(state: BuilderState, title: string) {
  const byId = new Map(state.devices.map((device) => [device.id, device]));
  const lines = state.cables
    .map((cable) => {
      const a = byId.get(cable.a.device);
      const b = byId.get(cable.b.device);
      if (!a || !b) return "";
      const up = linkUp(state, cable.a);
      return `<line x1="${a.x * 6}" y1="${a.y * 2.4}" x2="${b.x * 6}" y2="${b.y * 2.4}" stroke="${up ? "#107c10" : "#c42b1c"}" stroke-width="2"${up ? "" : ' stroke-dasharray="6 4"'}/>`;
    })
    .join("");
  const boxes = state.devices
    .map((device) => `<g><rect x="${device.x * 6 - 34}" y="${device.y * 2.4 - 14}" width="68" height="28" rx="5" fill="#fff" stroke="#3f3f46"/><text x="${device.x * 6}" y="${device.y * 2.4 + 4}" font-size="12" text-anchor="middle" font-family="sans-serif">${esc(device.name)}</text></g>`)
    .join("");
  return `<figure><svg viewBox="0 0 600 240" role="img" aria-label="${esc(title)}" width="100%">${lines}${boxes}</svg><figcaption>${esc(title)}</figcaption></figure>`;
}

/** The one-page report of the project, built only from the simulation state and the project's starting network. */
export function buildReport(project: BuilderProject, state: BuilderState, before: BuilderState): string {
  const added = state.devices.filter((device) => !device.fixed);
  const rows = added
    .map((device) => {
      const nic = device.ifaces.Ethernet0;
      const address = device.kind === "pc" && nic?.ip ? `${esc(nic.ip)} / ${esc(nic.mask)}, gateway ${esc(device.gateway ?? "none")}` : "no address (a switch passes frames along and needs none here)";
      return `<tr><td>${esc(device.name)}</td><td>${esc(device.kind)}</td><td>${address}</td></tr>`;
    })
    .join("");
  const cables = state.cables
    .filter((cable) => !(state.devices.find((d) => d.id === cable.a.device)?.fixed && state.devices.find((d) => d.id === cable.b.device)?.fixed))
    .map((cable) => {
      const a = state.devices.find((item) => item.id === cable.a.device)!;
      const b = state.devices.find((item) => item.id === cable.b.device)!;
      return `<li>${esc(a.name)} ${esc(shortPort(cable.a.port))} to ${esc(b.name)} ${esc(shortPort(cable.b.port))}: ${esc(cable.type)} cable, link ${linkUp(state, cable.a) ? "up" : `down (${esc(cableFault(state, cable) ?? "check both ends")})`}</li>`;
    })
    .join("");
  const proof = project.pathTarget ? state.tests.find((item) => item.to === project.pathTarget && item.ok) : undefined;
  const from = proof ? state.devices.find((item) => item.id === proof.from) : undefined;
  const dst = project.pathTarget ? parseIp(project.pathTarget) : null;
  const outcome = from && dst !== null ? send(state, from.id, dst) : null;
  const path = outcome && outcome.kind === "reply" ? [from!.name, ...outcome.hops.map((hop) => hop.name)] : [];
  const pings = state.tests.filter((item) => item.ok).map((item) => `<li>${esc(state.devices.find((d) => d.id === item.from)?.name ?? item.from)} pinged ${esc(item.to)}: reply received</li>`).join("");
  const done = project.tasks.filter((task) => task.check(state));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(project.ticket.id)} report</title>
<style>body{font:14px/1.45 system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#1b1b1b}h1{font-size:20px;margin:0}h2{font-size:14px;letter-spacing:.06em;color:#5f5f5f;margin:18px 0 6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}figure{margin:8px 0;border:1px solid #ddd;padding:8px}figcaption{font-size:12px;color:#5f5f5f}.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media print{body{margin:0}}</style></head><body>
<p>HackLynx simulation report</p>
<h1>${esc(project.ticket.id)}: ${esc(project.ticket.title)}</h1>
<p>Requested by ${esc(project.ticket.from)}. Tasks complete: ${done.length} of ${project.tasks.length}.</p>
<blockquote>${esc(project.ticket.request)}</blockquote>
<h2>WHAT WAS ADDED</h2>
<table><thead><tr><th>Device</th><th>Kind</th><th>Address</th></tr></thead><tbody>${rows}</tbody></table>
<h2>CABLES</h2><ul>${cables}</ul>
<h2>PROOF</h2><ul>${pings}</ul>
<p>Path a packet took: ${path.length ? esc(path.join(" → ")) : "not proved yet"}. Switches pass frames along inside the LAN; each router is one hop.</p>
<h2>BEFORE AND AFTER</h2>
<div class="cols">${diagram(before, "Before: the network as the ticket opened")}${diagram(state, "After: the network as you left it")}</div>
</body></html>`;
}

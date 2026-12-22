/** The one-page report for L-P1, built only from the lab state: nothing in it is typed in for the learner. */
import type { MachineState } from "../types";
import type { LabState, VmId } from "./lab";
import { VM_LABELS } from "./lab";
import { rpmInstalled } from "./rocky";

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const typed = (state: MachineState) => state.log.filter((entry, index) => state.log[index + 1]?.line !== `sudo ${entry.line}`);

const PAGE_NAMES: Record<string, string> = { ubuntu: "Ubuntu release cycle", rocky: "Rocky Linux release and support dates", fedora: "Fedora release life cycle" };

export function reportHtml(lab: LabState, ticket: { id: string; title: string; from: string }, webServerOnUbuntu: boolean): string {
  const rocky = rpmInstalled(lab.machines.rocky, "httpd");
  const commands = (vm: VmId) => {
    const list = typed(lab.machines[vm]).filter((entry) => entry.code === 0);
    return list.length ? `<ol>${list.map((entry) => `<li><code>${esc(entry.line)}</code></li>`).join("")}</ol>` : "<p>No commands run.</p>";
  };
  const state = (installed: boolean, tool: string) => (installed ? `<span class="ok">Installed with ${tool}</span>` : `<span class="no">Not installed</span>`);
  const pages = lab.visited.length ? lab.visited.map((id) => PAGE_NAMES[id] ?? id).map(esc).join("; ") : "none";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(ticket.id)} report</title>
<style>
body{font:14px/1.45 system-ui,sans-serif;color:#1b1b1b;max-width:760px;margin:24px auto;padding:0 20px}
h1{font-size:20px;margin:0}h2{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#555;border-bottom:1px solid #ddd;padding-bottom:3px;margin:20px 0 8px}
.meta{color:#555;margin:2px 0 0}.cols{display:flex;gap:16px}.cols>div{flex:1;min-width:0}
code,pre{font:12px ui-monospace,monospace}ol{margin:0;padding-left:20px}pre{background:#f3f4f6;padding:10px;white-space:pre-wrap;border-radius:4px}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f6f6f6}
.ok{color:#0b6a0b;font-weight:600}.no{color:#a4262c;font-weight:600}.tag{font-size:11px;color:#777}
@media print{body{margin:0}}
</style></head><body>
<p class="tag">HackLynx simulation report</p>
<h1>${esc(ticket.id)}: ${esc(ticket.title)}</h1>
<p class="meta">Requested by ${esc(ticket.from)}</p>
<h2>Before and after</h2>
<table><tr><th>Machine</th><th>Web server package</th><th>Before</th><th>After</th></tr>
<tr><td>ubuntu-lab (Ubuntu 24.04)</td><td>apache2</td><td><span class="no">Not installed</span></td><td>${state(webServerOnUbuntu, "apt")}</td></tr>
<tr><td>rocky-lab (Rocky Linux 9)</td><td>httpd</td><td><span class="no">Not installed</span></td><td>${state(rocky, "dnf")}</td></tr></table>
<h2>What you ran on each machine</h2>
<div class="cols"><div><strong>${VM_LABELS.ubuntu}</strong>${commands("ubuntu")}</div><div><strong>${VM_LABELS.rocky}</strong>${commands("rocky")}</div></div>
<h2>Support dates read</h2><p>${pages}</p>
<h2>Your recommendation (recommendation.txt)</h2>
<pre>${esc((lab.docs["recommendation.txt"] ?? "").trim() || "(empty)")}</pre>
</body></html>
`;
}

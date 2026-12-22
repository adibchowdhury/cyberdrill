import { ASSET_IDS, COMPANY, INSPECT, OFFICE_SCENE, controlInfo, itemInfo } from "./scenario";
import { tagOn } from "./engine";
import type { OfficeProject, OfficeState } from "./types";

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The one-page report, as a standalone HTML document. Everything in it comes from the simulation state.
 * `beforeSvg` and `afterSvg` are the scene drawn with no controls and with the learner's controls.
 */
export function buildReport(definition: OfficeProject, state: OfficeState, views: { beforeSvg: string; afterSvg: string }, when: string) {
  const asset = (id: string) => {
    const tag = tagOn(state, id);
    return `<li><b>${esc(INSPECT[id].title.split(" (")[0])}</b>: ${tag ? esc(tag) : "not tagged"}</li>`;
  };
  const findings = Object.entries(state.logged)
    .map(([id, kind]) => `<li><b>${esc(INSPECT[id].title)}</b> logged as a ${esc(kind)}</li>`)
    .join("");
  const controls = Object.entries(state.placements)
    .filter(([item]) => controlInfo(item))
    .map(([item, slot]) => {
      const info = controlInfo(item)!;
      return `<li><b>${esc(info.name)}</b> at ${esc((OFFICE_SCENE.slots.find((entry) => entry.id === slot)?.label ?? slot).toLowerCase())}: ${esc(info.layer)}, ${esc(info.role)}</li>`;
    })
    .join("");
  const date = esc(when.slice(0, 10));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(definition.ticket.id)} report</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:780px;margin:24px auto;padding:0 16px;color:#0f172a}h1{font-size:20px;margin:0}h2{font-size:15px;margin:18px 0 4px}.row{display:flex;gap:12px}.row figure{flex:1;margin:0;border:1px solid #cbd5e1;border-radius:6px;padding:6px}figcaption{font-size:12px;color:#475569}svg{width:100%;height:auto}small{color:#64748b}</style></head><body>
<h1>${esc(definition.ticket.id)}: ${esc(definition.ticket.title)}</h1>
<small>${esc(COMPANY)} · requested by ${esc(definition.ticket.from)} · ${date} · produced in a HackLynx simulation</small>
<p>${esc(definition.ticket.request)}</p>
<h2>What we protect, and what matters most</h2><ul>${ASSET_IDS.map(asset).join("")}</ul>
<h2>What I found in the office</h2><ul>${findings || "<li>Nothing logged.</li>"}</ul>
<h2>What I put in place</h2><ul>${controls || "<li>Nothing placed.</li>"}</ul>
<h2>Before and after</h2><div class="row"><figure>${views.beforeSvg}<figcaption>Before: no controls</figcaption></figure><figure>${views.afterSvg}<figcaption>After: the controls you placed</figcaption></figure></div>
<p><small>${esc(String(definition.tasks.length - 1))} tasks completed in the simulation. ${esc(String(Object.keys(state.placements).length))} items placed. The tags are ${esc(ASSET_IDS.map((id) => itemInfo(`tag-${tagOn(state, id) ?? ""}`)?.label ?? "none").join(", "))}.</small></p>
</body></html>`;
}

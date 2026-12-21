import { applyFs } from "./fs";
import { bootServices } from "./services";
import { restartIscsi } from "./iscsi";
import { normalizeKey } from "./registry";
import { applyFirmware } from "./fleet";
import { applyInstall } from "./setup";
import type { Action, Feature, MachineState } from "./types";
import { defaultWorkspace } from "./types";

export function commit(state: MachineState, action: Action, now = "2026-12-05T12:00:00.000Z") {
  if (action.type === "replace") return { state: action.state, error: null };
  if (action.type.startsWith("fs.")) return applyFs(state, action, now);
  return { state: reduce(state, action, now), error: null };
}

export function reduce(state: MachineState, action: Action, now = "2026-12-05T12:00:00.000Z"): MachineState {
  if (action.type === "replace") return action.state;
  if (action.type.startsWith("fs.")) return applyFs(state, action, now).state;
  const next = structuredClone(state);
  switch (action.type) {
    case "net.configure": {
      const adapter = next.adapters.find((item) => {
        const aliasOk = action.alias ? item.alias.toLowerCase() === action.alias.toLowerCase() : true;
        const indexOk = action.ifIndex === undefined ? true : item.ifIndex === action.ifIndex;
        return aliasOk && indexOk && (action.alias !== undefined || action.ifIndex !== undefined || next.adapters.length === 1);
      });
      if (!adapter) return next;
      if (action.dhcp === true) {
        adapter.dhcp = true;
        adapter.ipv4 = adapter.lease.ipv4;
        adapter.prefix = adapter.lease.prefix;
        adapter.gateway = adapter.lease.gateway;
        adapter.dns = [...adapter.lease.dns];
        adapter.dnsFromDhcp = true;
      }
      if (action.dhcp === false) adapter.dhcp = false;
      if (action.address !== undefined) {
        adapter.ipv4 = action.address;
        adapter.dhcp = false;
      }
      if (action.prefix !== undefined) adapter.prefix = action.prefix;
      if (action.gateway !== undefined) adapter.gateway = action.gateway;
      if (action.clearAddress) adapter.ipv4 = "";
      if (action.clearGateway) adapter.gateway = "";
      if (action.ipv6 !== undefined) adapter.ipv6 = action.ipv6;
      if (action.dns === "reset") {
        adapter.dns = [...adapter.lease.dns];
        adapter.dnsFromDhcp = true;
      } else if (action.dns) {
        adapter.dns = [...action.dns];
        adapter.dnsFromDhcp = false;
      }
      return next;
    }
    case "computer.pending":
      next.pendingHostname = action.name;
      return next;
    case "proc.stop":
      if (next.processes) next.processes = next.processes.filter((item) => item.pid !== action.pid);
      return next;
    case "computer.restart":
      next.restarts = (next.restarts ?? 0) + 1;
      if (next.pendingHostname) {
        next.hostname = next.pendingHostname;
        next.env.COMPUTERNAME = next.pendingHostname;
        next.pendingHostname = null;
      }
      next.desktop.windows = [];
      next.desktop.cascade = 0;
      bootServices(next);
      restartIscsi(next);
      return next;
    case "feature.install": {
      const installed = installFeature(next.features, action.name, action.tools);
      if (installed) next.features = installed;
      return next;
    }
    case "feature.uninstall": {
      const removed = uninstallFeature(next.features, action.name);
      if (removed) next.features = removed;
      return next;
    }
    case "reg.set": {
      const key = registryPath(next, action.path) ?? normalizeKey(action.path);
      if (!key) return next;
      const values = (next.registry[key] ??= {});
      const existing = Object.keys(values).find((item) => item.toLowerCase() === action.name.toLowerCase()) ?? action.name;
      values[existing] = action.value;
      return next;
    }
    case "fw.set": {
      const group = next.firewall.find((item) => item.displayGroup.toLowerCase() === action.group.toLowerCase());
      if (group) group.enabled = action.enabled;
      return next;
    }
    case "pc.inspect": {
      const pc = next.fleet?.find((item) => item.id === action.id);
      if (pc) pc.inspected = true;
      return next;
    }
    case "pc.firmware": {
      const pc = next.fleet?.find((item) => item.id === action.id);
      if (pc) Object.assign(pc, applyFirmware(pc, action.settings));
      return next;
    }
    case "setup.set": {
      if (!next.setup || next.setup.done) return next;
      next.setup = action.setup;
      applyInstall(next);
      return next;
    }
    case "svc.set": {
      const service = next.services.find((item) => item.name.toLowerCase() === action.name.toLowerCase());
      if (!service) return next;
      if (action.status) service.status = action.status;
      if (action.startup) service.startup = action.startup;
      if (action.account !== undefined) service.account = action.account;
      if (action.passwordOk !== undefined) service.passwordOk = action.passwordOk;
      if (action.dependsOn) service.dependsOn = [...action.dependsOn];
      if (action.recovery) service.recovery = structuredClone(action.recovery);
      if (action.exitCode !== undefined) service.exitCode = action.exitCode;
      if (action.bootStarted !== undefined) service.bootStarted = action.bootStarted;
      return next;
    }
    case "ui.open": {
      const window = {
        id: `w${next.desktop.nextId}`,
        title: action.title,
        x: action.x,
        y: action.y,
        width: action.width,
        height: action.height,
        z: next.desktop.nextZ,
        minimized: false,
        maximized: false,
        payload: action.payload,
      };
      next.desktop.nextId += 1;
      next.desktop.nextZ += 1;
      next.desktop.cascade += 1;
      next.desktop.windows.push(window);
      return next;
    }
    case "ui.close":
      next.desktop.windows = next.desktop.windows.filter((window) => window.id !== action.id);
      return next;
    case "ui.focus": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (!window) return next;
      window.z = next.desktop.nextZ;
      next.desktop.nextZ += 1;
      window.minimized = false;
      return next;
    }
    case "ui.bounds": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (!window || window.maximized) return next;
      window.x = action.x;
      window.y = action.y;
      window.width = action.width;
      window.height = action.height;
      return next;
    }
    case "ui.minimize": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (window) window.minimized = true;
      return next;
    }
    case "ui.maximize": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (window) window.maximized = true;
      return next;
    }
    case "ui.restore": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (window) window.maximized = false;
      return next;
    }
    case "ui.patch": {
      const window = next.desktop.windows.find((item) => item.id === action.id);
      if (!window) return next;
      if (action.title !== undefined) window.title = action.title;
      if (action.payload) window.payload = action.payload;
      return next;
    }
    case "workspace.ticket": {
      if (!next.workspace) next.workspace = defaultWorkspace();
      next.workspace.ticket = { ...next.workspace.ticket, ...action.patch };
      return next;
    }
    default:
      return next;
  }
}

export function findFeature(features: Feature[], name: string) {
  const needle = name.toLowerCase();
  return features.find((feature) => feature.name.toLowerCase() === needle || feature.displayName.toLowerCase() === needle) ?? null;
}

// Installing a role also installs the sub-features Windows selects by default.
const DEFAULT_CHILDREN: Record<string, string[]> = {
  "web-server": ["Web-WebServer", "Web-Common-Http", "Web-Default-Doc", "Web-Static-Content"],
};
// The management tools Windows adds when the install includes management tools.
const MANAGEMENT_TOOLS: Record<string, string[]> = {
  "web-server": ["Web-Mgmt-Tools", "Web-Mgmt-Console"],
  "hyper-v": ["Hyper-V-Tools", "Hyper-V-PowerShell"],
  "failover-clustering": ["RSAT-Clustering-Mgmt", "RSAT-Clustering-PowerShell"],
};

export function installFeature(features: Feature[], name: string, tools = false) {
  const index = features.findIndex((feature) => feature.name.toLowerCase() === name.toLowerCase() || feature.displayName.toLowerCase() === name.toLowerCase());
  if (index < 0) return null;
  const next = features.map((feature) => ({ ...feature }));
  const mark = (at: number) => {
    next[at].installed = true;
    let depth = next[at].depth;
    for (let cursor = at - 1; cursor >= 0 && depth > 0; cursor -= 1) {
      if (next[cursor].depth < depth) {
        next[cursor].installed = true;
        depth = next[cursor].depth;
      }
    }
  };
  mark(index);
  const extra = [...(DEFAULT_CHILDREN[next[index].name.toLowerCase()] ?? []), ...(tools ? MANAGEMENT_TOOLS[next[index].name.toLowerCase()] ?? [] : [])];
  for (const child of extra) {
    const at = next.findIndex((feature) => feature.name === child);
    if (at >= 0) mark(at);
  }
  return next;
}

// Removing a role or feature removes everything under it, then any parent left with nothing installed beneath it.
export function uninstallFeature(features: Feature[], name: string) {
  const index = features.findIndex((feature) => feature.name.toLowerCase() === name.toLowerCase() || feature.displayName.toLowerCase() === name.toLowerCase());
  if (index < 0) return null;
  const next = features.map((feature) => ({ ...feature }));
  const depth = next[index].depth;
  next[index].installed = false;
  for (let cursor = index + 1; cursor < next.length && next[cursor].depth > depth; cursor += 1) next[cursor].installed = false;
  let level = depth;
  for (let cursor = index - 1; cursor >= 0 && level > 0; cursor -= 1) {
    if (next[cursor].depth >= level) continue;
    level = next[cursor].depth;
    let end = cursor + 1;
    let any = false;
    while (end < next.length && next[end].depth > level) {
      if (next[end].installed) any = true;
      end += 1;
    }
    if (any) break;
    next[cursor].installed = false;
  }
  return next;
}

export function registryPath(state: MachineState, path: string) {
  const normalized = path.replace(/\//g, "\\").replace(/\\+$/, "");
  return Object.keys(state.registry).find((key) => key.toLowerCase() === normalized.toLowerCase()) ?? null;
}

export function findAdapter(state: MachineState, alias?: string, ifIndex?: number) {
  if (!alias && ifIndex === undefined) return state.adapters.length === 1 ? state.adapters[0] : undefined;
  return state.adapters.find((adapter) => {
    const aliasOk = alias ? adapter.alias.toLowerCase() === alias.toLowerCase() : true;
    const indexOk = ifIndex === undefined ? true : adapter.ifIndex === ifIndex;
    return aliasOk && indexOk;
  });
}

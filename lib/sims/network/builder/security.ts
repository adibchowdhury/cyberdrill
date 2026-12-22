import { portsOf, shortPort } from "./catalog";
import { cableAt, getDevice, l2Peers, linkUp, linkUpRaw, otherEnd } from "./sim";
import { macOf } from "./stp";
import type { BDevice, BuilderState, Iface, SwitchSecurity } from "./types";

/**
 * Layer 2 security on an access switch: port security, DHCP snooping, Dynamic ARP Inspection and
 * storm control. Everything is worked out from the learner's cabling and configuration, the way
 * `stp.ts` works out BPDU Guard, so there is nothing to keep in step by hand. The one thing kept in
 * the state is the err-disabled latch (`psecErr`) and the sticky addresses a port has learned: a
 * port that tripped stays down until `shutdown` and `no shutdown`, as on a real switch.
 */

type End = { device: string; port: string };

const cfgOf = (device: BDevice, port: string): Iface => device.ifaces[port] ?? { ip: "", mask: "", shutdown: false, mode: "access", vlan: 1 };
const managed = (device: BDevice) => device.kind === "switch" && !device.unmanaged;

export const emptySecurity = (): SwitchSecurity => ({ snooping: false, snoopVlans: [], daiVlans: [], arpAcls: {}, arpFilters: {} });
export const secOf = (device: BDevice): SwitchSecurity => device.sec ?? emptySecurity();

/** A MAC address as the switch accepts it, `0050.7966.6801`, in lower case; or null. */
export function normaliseMac(text: string): string | null {
  const mac = text.toLowerCase();
  return /^[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}$/.test(mac) ? mac : null;
}

const windowsMac = (mac: string) => mac.replace(/\./g, "").toUpperCase().match(/.{2}/g)!.join("-");
const colonMac = (mac: string) => mac.replace(/\./g, "").match(/.{2}/g)!.join(":");

/** The addresses of the devices behind a switch port: the host on the cable, or everything behind an unmanaged switch. */
export function macsBehind(state: BuilderState, end: End): { device: BDevice; mac: string }[] {
  const out: { device: BDevice; mac: string }[] = [];
  const seen = new Set<string>([`${end.device}|${end.port}`]);
  const walk = (from: End) => {
    const cable = cableAt(state, from);
    if (!cable) return;
    const far = otherEnd(cable, from);
    const device = getDevice(state, far.device);
    if (!device) return;
    if (device.kind === "switch") {
      if (!device.unmanaged || seen.has(`${device.id}|${far.port}`)) return;
      seen.add(`${device.id}|${far.port}`);
      for (const port of portsOf("switch")) if (port !== far.port) walk({ device: device.id, port });
      return;
    }
    if (!out.some((item) => item.device.id === device.id)) out.push({ device, mac: macOf(state, device) });
  };
  walk(end);
  return out;
}

/** The managed switch port a device's cable leads to, going through any unmanaged switch on the way. */
export function ingressOf(state: BuilderState, end: End): { sw: BDevice; port: string } | null {
  const seen = new Set<string>();
  const walk = (from: End): { sw: BDevice; port: string } | null => {
    const cable = cableAt(state, from);
    if (!cable) return null;
    const far = otherEnd(cable, from);
    const device = getDevice(state, far.device);
    if (!device || device.kind !== "switch") return null;
    if (managed(device)) return { sw: device, port: far.port };
    if (seen.has(device.id)) return null;
    seen.add(device.id);
    for (const port of portsOf("switch")) {
      if (port === far.port) continue;
      const hit = walk({ device: device.id, port });
      if (hit) return hit;
    }
    return null;
  };
  return walk(end);
}

const vlanOfPort = (device: BDevice, port: string) => {
  const cfg = cfgOf(device, port);
  return cfg.mode === "trunk" ? cfg.native ?? 1 : cfg.vlan;
};

// ---------------------------------------------------------------- port security

export type PsecView = { device: BDevice; port: string; behind: { device: BDevice; mac: string }[]; unknown: string[]; allowed: string[]; violators: string[] };

const viewCache = new WeakMap<BuilderState, PsecView[]>();

/** Every port with port security and a cable: who is behind it, who is allowed and who breaks the rules. */
export function psecViews(state: BuilderState): PsecView[] {
  const cached = viewCache.get(state);
  if (cached) return cached;
  const views: PsecView[] = [];
  for (const device of state.devices) {
    if (!managed(device)) continue;
    for (const port of portsOf("switch")) {
      const cfg = cfgOf(device, port);
      if (!cfg.psec || cfg.mode !== "access" || !linkUpRaw(state, { device: device.id, port })) continue;
      const behind = macsBehind(state, { device: device.id, port });
      const secured = cfg.psec.macs.map((item) => item.mac);
      const unknown = behind.map((item) => item.mac).filter((mac) => !secured.includes(mac));
      const room = Math.max(0, cfg.psec.max - secured.length);
      // Without sticky learning, the first new addresses take the free places; the rest break the rule.
      const learned = cfg.psec.sticky ? [] : unknown.slice(0, room);
      const violators = unknown.filter((mac) => !learned.includes(mac));
      views.push({ device, port, behind, unknown, allowed: [...behind.map((item) => item.mac).filter((mac) => secured.includes(mac)), ...learned], violators });
    }
  }
  viewCache.set(state, views);
  return views;
}

/** Devices whose frames a `protect` or `restrict` port drops. A `shutdown` port is down, so it needs no entry. */
export function deniedDevices(state: BuilderState): Set<string> {
  const denied = new Set<string>();
  for (const view of psecViews(state)) {
    if (!view.violators.length || view.device.ifaces[view.port].psecErr || view.device.ifaces[view.port].psec!.violation === "shutdown") continue;
    for (const item of view.behind) if (view.violators.includes(item.mac)) denied.add(item.device.id);
  }
  return denied;
}

/**
 * Applies what a switch does by itself after a change: sticky ports learn the addresses behind them
 * (up to the maximum), and a port that sees too many addresses in `shutdown` mode goes err-disabled.
 * While someone is typing configuration (`trip` is false) a port is given the chance to finish being set
 * up: it trips as soon as the session leaves configuration mode or any other command runs.
 */
export function refreshSecurity(state: BuilderState, trip = true): BuilderState {
  let next = state;
  for (const device of state.devices) {
    if (!managed(device)) continue;
    for (const port of portsOf("switch")) {
      const cfg = cfgOf(device, port);
      if (!cfg.psec || cfg.mode !== "access" || cfg.psecErr || !linkUpRaw(state, { device: device.id, port })) continue;
      const current = getDevice(next, device.id)!;
      const now = cfgOf(current, port);
      let psec = now.psec!;
      if (psec.sticky) {
        const have = psec.macs.map((item) => item.mac);
        const fresh = macsBehind(next, { device: device.id, port }).map((item) => item.mac).filter((mac) => !have.includes(mac));
        const room = Math.max(0, psec.max - psec.macs.length);
        if (fresh.length && room) psec = { ...psec, macs: [...psec.macs, ...fresh.slice(0, room).map((mac) => ({ mac, sticky: true }))] };
      }
      const behind = macsBehind(next, { device: device.id, port }).map((item) => item.mac);
      const secured = psec.macs.map((item) => item.mac);
      const unknown = behind.filter((mac) => !secured.includes(mac));
      const tripped = trip && psec.violation === "shutdown" && unknown.length > Math.max(0, psec.max - secured.length);
      if (psec !== now.psec || tripped) {
        next = { ...next, devices: next.devices.map((item) => (item.id === device.id ? { ...current, ifaces: { ...current.ifaces, [port]: { ...now, psec, ...(tripped ? { psecErr: true } : {}) } } } : item)) };
      }
    }
  }
  return next;
}

export const portSecurityOn = (device: BDevice, port: string) => Boolean(cfgOf(device, port).psec);

// ---------------------------------------------------------------- DHCP snooping and ARP inspection

const snoopOn = (sw: BDevice, vlan: number) => Boolean(sw.sec?.snooping && sw.sec.snoopVlans.includes(vlan));
const daiOn = (sw: BDevice, vlan: number) => Boolean(sw.sec?.daiVlans.includes(vlan));

export type Offer = { server: BDevice; allowed: boolean };

/** The DHCP servers that hear a host's request, and whether the switch lets their answer through. */
export function dhcpOffers(state: BuilderState, host: BDevice): Offer[] {
  if (!linkUp(state, { device: host.id, port: "Ethernet0" })) return [];
  const own = ingressOf(state, { device: host.id, port: "Ethernet0" });
  const vlan = own ? vlanOfPort(own.sw, own.port) : 1;
  const offers: Offer[] = [];
  for (const end of l2Peers(state, { device: host.id, port: "Ethernet0" })) {
    const server = getDevice(state, end.device);
    if (!server?.dhcpServer || offers.some((item) => item.server.id === server.id)) continue;
    if (server.kind !== "server" && server.kind !== "pc" && !server.ifaces[end.port]?.ip) continue;
    const at = ingressOf(state, end);
    // Snooping drops server messages that arrive on an untrusted port of a protected VLAN.
    const allowed = !at || !snoopOn(at.sw, vlan) || Boolean(cfgOf(at.sw, at.port).dhcpTrust);
    offers.push({ server, allowed });
  }
  // A rogue server answers first: it is the one the client takes when nothing stops it.
  return offers.sort((a, b) => Number(Boolean(b.server.dhcpServer?.rogue)) - Number(Boolean(a.server.dhcpServer?.rogue)));
}

function replaceDevice(state: BuilderState, device: BDevice): BuilderState {
  return { ...state, devices: state.devices.map((item) => (item.id === device.id ? device : item)) };
}

const nicOf = (host: BDevice) => host.ifaces.Ethernet0;

/** Windows `ipconfig /renew`: ask for a lease, take the first offer the switch lets through. */
export function renewLease(state: BuilderState, host: BDevice): { state: BuilderState; output: string; code: number } {
  if (!linkUp(state, { device: host.id, port: "Ethernet0" })) return { state, output: "\nNo operation can be performed on Ethernet0 while it has its media disconnected.\n", code: 1 };
  if (!host.dhcpClient) return { state, output: "\nThe operation failed as no adapter is in the state permissible for this operation.\n", code: 1 };
  const offer = dhcpOffers(state, host).find((item) => item.allowed);
  if (!offer) return { state, output: "\nAn error occurred while renewing interface Ethernet0 : unable to contact your DHCP server. Request has timed out.\n", code: 1 };
  const server = offer.server.dhcpServer!;
  const clients = state.devices.filter((item) => item.dhcpClient);
  const index = Math.max(0, clients.findIndex((item) => item.id === host.id));
  const address = server.pool[Math.min(index, server.pool.length - 1)];
  const own = ingressOf(state, { device: host.id, port: "Ethernet0" });
  const bound = Boolean(own && snoopOn(own.sw, vlanOfPort(own.sw, own.port)));
  const updated: BDevice = { ...host, gateway: server.gateway, lease: { server: offer.server.id, bound }, ifaces: { ...host.ifaces, Ethernet0: { ...nicOf(host), ip: address, mask: server.mask } } };
  const output = ["", "Windows IP Configuration", "", "", "Ethernet adapter Ethernet0:", "", "   Connection-specific DNS Suffix  . :", `   IPv4 Address. . . . . . . . . . . : ${address}`, `   Subnet Mask . . . . . . . . . . . : ${server.mask}`, `   Default Gateway . . . . . . . . . : ${server.gateway}`, ""].join("\n");
  return { state: replaceDevice(state, updated), output: `${output}\n`, code: 0 };
}

export function releaseLease(state: BuilderState, host: BDevice): { state: BuilderState; output: string; code: number } {
  if (!linkUp(state, { device: host.id, port: "Ethernet0" })) return { state, output: "\nNo operation can be performed on Ethernet0 while it has its media disconnected.\n", code: 1 };
  if (!host.dhcpClient) return { state, output: "\nThe operation failed as no adapter is in the state permissible for this operation.\n", code: 1 };
  const { lease: _lease, ...rest } = host;
  void _lease;
  const updated: BDevice = { ...rest, gateway: "", ifaces: { ...host.ifaces, Ethernet0: { ...nicOf(host), ip: "", mask: "" } } };
  return { state: replaceDevice(state, updated), output: "\nWindows IP Configuration\n\nEthernet adapter Ethernet0:\n\n   Connection-specific DNS Suffix  . :\n   Default Gateway . . . . . . . . . :\n", code: 0 };
}

/** The snooping binding table of a switch: leases it saw, while snooping is still on for the VLAN. */
export function snoopBindings(state: BuilderState, sw: BDevice) {
  const rows: { mac: string; ip: string; vlan: number; port: string }[] = [];
  for (const host of state.devices) {
    if (!host.lease?.bound) continue;
    const at = ingressOf(state, { device: host.id, port: "Ethernet0" });
    if (!at || at.sw.id !== sw.id) continue;
    const vlan = vlanOfPort(sw, at.port);
    if (!snoopOn(sw, vlan) || !linkUp(state, { device: host.id, port: "Ethernet0" })) continue;
    rows.push({ mac: macOf(state, host), ip: nicOf(host).ip, vlan, port: at.port });
  }
  return rows;
}

/** Does an ARP packet from this end, claiming `ip` for `mac`, get through Dynamic ARP Inspection? */
export function arpPasses(state: BuilderState, end: End, ip: string, mac: string): boolean {
  const at = ingressOf(state, end);
  if (!at) return true;
  const vlan = vlanOfPort(at.sw, at.port);
  if (!daiOn(at.sw, vlan)) return true;
  if (cfgOf(at.sw, at.port).arpTrust) return true;
  const sec = secOf(at.sw);
  const acl = sec.arpFilters[String(vlan)];
  if (acl && (sec.arpAcls[acl] ?? []).some((entry) => entry.ip === ip && entry.mac === mac)) return true;
  return snoopBindings(state, at.sw).some((row) => row.ip === ip && row.mac === mac && row.port === at.port);
}

// ---------------------------------------------------------------- show commands

const portLabel = shortPort;

export function showPortSecurity(state: BuilderState, device: BDevice): string {
  const rows = ["Secure Port  MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action", "                (Count)       (Count)          (Count)", "---------------------------------------------------------------------------"];
  for (const port of portsOf("switch")) {
    const cfg = cfgOf(device, port);
    if (!cfg.psec) continue;
    const view = psecViews(state).find((item) => item.device.id === device.id && item.port === port);
    const count = cfg.psec.macs.length + (view ? view.allowed.filter((mac) => !cfg.psec!.macs.some((item) => item.mac === mac)).length : 0);
    const violations = cfg.psecErr ? 1 : view?.violators.length ?? 0;
    rows.push(`${portLabel(port).padStart(10)} ${String(cfg.psec.max).padStart(14)} ${String(count).padStart(12)} ${String(violations).padStart(18)} ${cfg.psec.violation[0].toUpperCase()}${cfg.psec.violation.slice(1).padStart(14)}`);
  }
  rows.push("---------------------------------------------------------------------------");
  return `${rows.join("\n")}\n`;
}

export function showPortSecurityInterface(state: BuilderState, device: BDevice, port: string): string {
  const cfg = cfgOf(device, port);
  if (!cfg.psec) return "Port Security              : Disabled\nPort Status                : Secure-down\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 0\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 0\nLast Source Address:Vlan   : 0000.0000.0000:0\nSecurity Violation Count   : 0\n";
  const view = psecViews(state).find((item) => item.device.id === device.id && item.port === port);
  const status = cfg.psecErr ? "Secure-shutdown" : linkUp(state, { device: device.id, port }) ? "Secure-up" : "Secure-down";
  const sticky = cfg.psec.macs.filter((item) => item.sticky).length;
  const fixed = cfg.psec.macs.length - sticky;
  const dynamic = view ? view.allowed.filter((mac) => !cfg.psec!.macs.some((item) => item.mac === mac)).length : 0;
  const last = view?.behind.length ? view.behind[view.behind.length - 1].mac : cfg.psec.macs.length ? cfg.psec.macs[cfg.psec.macs.length - 1].mac : "0000.0000.0000";
  const lines = [
    "Port Security              : Enabled",
    `Port Status                : ${status}`,
    `Violation Mode             : ${cfg.psec.violation[0].toUpperCase()}${cfg.psec.violation.slice(1)}`,
    "Aging Time                 : 0 mins",
    "Aging Type                 : Absolute",
    "SecureStatic Address Aging : Disabled",
    `Maximum MAC Addresses      : ${cfg.psec.max}`,
    `Total MAC Addresses        : ${cfg.psec.macs.length + dynamic}`,
    `Configured MAC Addresses   : ${fixed}`,
    `Sticky MAC Addresses       : ${sticky}`,
    `Last Source Address:Vlan   : ${last}:${cfg.vlan}`,
    `Security Violation Count   : ${cfg.psecErr ? 1 : view?.violators.length ?? 0}`,
  ];
  return `${lines.join("\n")}\n`;
}

export function showPortSecurityAddress(device: BDevice): string {
  const rows = ["          Secure Mac Address Table", "-------------------------------------------------------------------", "Vlan    Mac Address       Type                          Ports   Remaining Age", "                                                                   (mins)", "----    -----------       ----                          -----   -------------"];
  let total = 0;
  for (const port of portsOf("switch")) {
    const cfg = cfgOf(device, port);
    for (const item of cfg.psec?.macs ?? []) {
      total += 1;
      rows.push(`${String(cfg.vlan).padStart(4)}    ${item.mac}    ${(item.sticky ? "SecureSticky" : "SecureConfigured").padEnd(29)} ${portLabel(port).padEnd(7)} -`);
    }
  }
  rows.push("-------------------------------------------------------------------", `Total Addresses in System (excluding one mac per port)     : ${total}`, "Max Addresses limit in System (excluding one mac per port) : 4096");
  return `${rows.join("\n")}\n`;
}

export function showMacAddressTable(state: BuilderState, device: BDevice): string {
  const rows = ["          Mac Address Table", "-------------------------------------------", "", "Vlan    Mac Address       Type        Ports", "----    -----------       --------    -----"];
  let total = 0;
  const denied = deniedDevices(state);
  for (const port of portsOf("switch")) {
    if (!linkUp(state, { device: device.id, port })) continue;
    const cfg = cfgOf(device, port);
    for (const item of macsBehind(state, { device: device.id, port })) {
      if (denied.has(item.device.id)) continue;
      total += 1;
      const type = cfg.psec?.macs.some((entry) => entry.mac === item.mac) ? "STATIC" : "DYNAMIC";
      rows.push(`${String(vlanOfPort(device, port)).padStart(4)}    ${item.mac}    ${type.padEnd(11)} ${portLabel(port)}`);
    }
  }
  rows.push(`Total Mac Addresses for this criterion: ${total}`);
  return `${rows.join("\n")}\n`;
}

export function showSnooping(device: BDevice): string {
  const sec = secOf(device);
  const lines = [`Switch DHCP snooping is ${sec.snooping ? "enabled" : "disabled"}`, "DHCP snooping is configured on following VLANs:", sec.snoopVlans.length ? sec.snoopVlans.join(",") : "none", "Insertion of option 82 is enabled", "Verification of hwaddr field is enabled", "", "Interface                  Trusted    Allow option    Rate limit (pps)", "-----------------------    -------    ------------    ----------------"];
  for (const port of portsOf("switch")) {
    const cfg = cfgOf(device, port);
    if (cfg.dhcpTrust || cfg.dhcpRate) lines.push(`${port.padEnd(26)} ${(cfg.dhcpTrust ? "yes" : "no").padEnd(10)} ${"yes".padEnd(15)} ${cfg.dhcpRate ? cfg.dhcpRate : "unlimited"}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showSnoopingBinding(state: BuilderState, device: BDevice): string {
  const rows = snoopBindings(state, device);
  const lines = ["MacAddress          IpAddress        Lease(sec)  Type           VLAN  Interface", "------------------  ---------------  ----------  -------------  ----  -----------------"];
  for (const row of rows) lines.push(`${colonMac(row.mac).toUpperCase().padEnd(18)}  ${row.ip.padEnd(15)}  ${"86400".padEnd(10)}  ${"dhcp-snooping".padEnd(13)}  ${String(row.vlan).padEnd(4)}  ${row.port}`);
  lines.push(`Total number of bindings: ${rows.length}`);
  return `${lines.join("\n")}\n`;
}

export function showArpInspection(device: BDevice): string {
  const sec = secOf(device);
  const lines = ["Source Mac Validation      : " + (sec.validate?.includes("src-mac") ? "Enabled" : "Disabled"), "Destination Mac Validation : " + (sec.validate?.includes("dst-mac") ? "Enabled" : "Disabled"), "IP Address Validation      : " + (sec.validate?.includes("ip") ? "Enabled" : "Disabled"), "", " Vlan     Configuration    Operation   ACL Match          Static ACL", " ----     -------------    ---------   ---------          ----------"];
  for (const vlan of sec.daiVlans) {
    const acl = sec.arpFilters[String(vlan)];
    lines.push(`${String(vlan).padStart(5)}     ${"Enabled".padEnd(16)} ${"Active".padEnd(11)} ${(acl ?? "").padEnd(18)} No`);
  }
  if (!sec.daiVlans.length) lines.push("  (no VLAN has ARP inspection enabled)");
  return `${lines.join("\n")}\n`;
}

export function showStormControl(device: BDevice): string {
  const rows = ["Interface  Filter State   Upper        Lower        Current", "---------  -------------  -----------  -----------  -------"];
  for (const port of portsOf("switch")) {
    const storm = cfgOf(device, port).storm;
    if (storm?.broadcast === undefined) continue;
    const level = `${storm.broadcast.toFixed(2)}%`;
    rows.push(`${portLabel(port).padEnd(10)} ${"Forwarding".padEnd(14)} ${level.padEnd(12)} ${level.padEnd(12)} 0.00%`);
  }
  return `${rows.join("\n")}\n`;
}

export function showArpAcl(device: BDevice, name: string | null): string {
  const sec = secOf(device);
  const lines: string[] = [];
  for (const [id, entries] of Object.entries(sec.arpAcls)) {
    if (name && id !== name) continue;
    lines.push(`ARP access list ${id}`, ...entries.map((entry) => `    permit ip host ${entry.ip} mac host ${entry.mac}`));
  }
  return lines.length ? `${lines.join("\n")}\n` : "";
}

/** Log lines this switch would print about the security features. */
export function securityLogLines(state: BuilderState, device: BDevice): string[] {
  const lines: string[] = [];
  for (const port of portsOf("switch")) {
    const cfg = cfgOf(device, port);
    if (cfg.psecErr) {
      const view = psecViews(state).find((item) => item.device.id === device.id && item.port === port);
      lines.push(`%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address ${view?.violators[0] ?? view?.behind[0]?.mac ?? "0000.0000.0000"} on port ${port}.`, `%PM-4-ERR_DISABLE: psecure-violation error detected on ${portLabel(port)}, putting ${portLabel(port)} in err-disable state`);
    }
  }
  for (const view of psecViews(state)) {
    if (view.device.id !== device.id || view.device.ifaces[view.port].psec!.violation !== "restrict" || !view.violators.length) continue;
    lines.push(`%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address ${view.violators[0]} on port ${view.port}.`);
  }
  for (const host of state.devices) {
    const spoofIp = host.spoofs;
    const at = ingressOf(state, { device: host.id, port: "Ethernet0" });
    if (!at || at.sw.id !== device.id || !linkUp(state, { device: host.id, port: "Ethernet0" })) continue;
    const vlan = vlanOfPort(device, at.port);
    if (host.dhcpServer?.rogue && snoopOn(device, vlan) && !cfgOf(device, at.port).dhcpTrust) lines.push(`%DHCP_SNOOPING-5-DHCP_SNOOPING_UNTRUSTED_PORT: DHCP_SNOOPING drop message on untrusted port, message type: DHCPOFFER, MAC sa: ${macOf(state, host)}`);
    if (spoofIp && daiOn(device, vlan) && !arpPasses(state, { device: host.id, port: "Ethernet0" }, spoofIp, macOf(state, host))) lines.push(`%SW_DAI-4-DHCP_SNOOPING_DENY: 1 Invalid ARPs (Res) on ${portLabel(at.port)}, vlan ${vlan}.([${macOf(state, host)}/${spoofIp}/0000.0000.0000/0.0.0.0/])`);
  }
  return lines;
}

// ---------------------------------------------------------------- configuration text

export function globalSecurityLines(device: BDevice): string[] {
  const sec = secOf(device);
  const lines: string[] = [];
  if (sec.snooping) lines.push("ip dhcp snooping");
  if (sec.snoopVlans.length) lines.push(`ip dhcp snooping vlan ${sec.snoopVlans.join(",")}`);
  if (sec.daiVlans.length) lines.push(`ip arp inspection vlan ${sec.daiVlans.join(",")}`);
  if (sec.validate?.length) lines.push(`ip arp inspection validate ${sec.validate.join(" ")}`);
  for (const [vlan, acl] of Object.entries(sec.arpFilters)) lines.push(`ip arp inspection filter ${acl} vlan ${vlan}`);
  for (const [name, entries] of Object.entries(sec.arpAcls)) {
    lines.push(`arp access-list ${name}`);
    for (const entry of entries) lines.push(` permit ip host ${entry.ip} mac host ${entry.mac}`);
  }
  if (lines.length) lines.push("!");
  return lines;
}

export function portSecurityLines(cfg: Iface | undefined): string[] {
  const lines: string[] = [];
  if (cfg?.psec) {
    lines.push(" switchport port-security");
    if (cfg.psec.max !== 1) lines.push(` switchport port-security maximum ${cfg.psec.max}`);
    if (cfg.psec.violation !== "shutdown") lines.push(` switchport port-security violation ${cfg.psec.violation}`);
    if (cfg.psec.sticky) lines.push(" switchport port-security mac-address sticky");
    for (const item of cfg.psec.macs) lines.push(item.sticky ? ` switchport port-security mac-address sticky ${item.mac}` : ` switchport port-security mac-address ${item.mac}`);
  }
  if (cfg?.storm?.broadcast !== undefined) lines.push(` storm-control broadcast level ${cfg.storm.broadcast.toFixed(2)}`);
  if (cfg?.storm?.multicast !== undefined) lines.push(` storm-control multicast level ${cfg.storm.multicast.toFixed(2)}`);
  if (cfg?.storm?.action) lines.push(` storm-control action ${cfg.storm.action}`);
  if (cfg?.dhcpTrust) lines.push(" ip dhcp snooping trust");
  if (cfg?.dhcpRate) lines.push(` ip dhcp snooping limit rate ${cfg.dhcpRate}`);
  if (cfg?.arpTrust) lines.push(" ip arp inspection trust");
  return lines;
}

export { windowsMac };

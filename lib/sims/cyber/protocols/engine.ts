import { DNS_CLIENTS, FINDINGS, QUESTIONS } from "./scenario";
import { PROTOCOLS_STATE_VERSION, PROTOCOLS_TABS } from "./types";
import type { ProtocolsAction, ProtocolsProject, ProtocolsState, Snmp, Verdict } from "./types";

export const PROJECT_SLUG = "retire-insecure-protocols";

export type Probe = { id: string; label: string; ok: boolean; text: string };

/** What a re-scan and a user test of each host show with the settings as they are now. Nothing is hidden: outages are shown too. */
export function probes(state: ProtocolsState): Probe[] {
  const { opsgw, files01, fsold, web, snmp, dns } = state;
  const out: Probe[] = [];
  const sshUsable = opsgw.ssh;
  out.push({ id: "telnet", label: "ops-gw: admin login", ok: opsgw.telnet ? false : sshUsable, text: opsgw.telnet ? "23/tcp open: Telnet sends the password in cleartext" : sshUsable ? "22/tcp open: SSH. Telnet is closed." : "Nothing is listening: both admins are locked out of the jump box" });
  out.push({ id: "ssh", label: "ops-gw: SSH settings", ok: !sshUsable || (opsgw.keyOnly && !opsgw.rootLogin), text: !sshUsable ? "SSH is not running" : `${opsgw.keyOnly ? "Public key login only" : "Password login still allowed"}; ${opsgw.rootLogin ? "root may log in directly" : "root login refused"}` });
  out.push({ id: "ftp", label: "files01: supplier upload at 02:00", ok: !files01.ftp && files01.sftp, text: files01.ftp ? "21/tcp open: the upload still sends its password and files in cleartext" : files01.sftp ? "FTP closed. The supplier's client uploads over SFTP on 22/tcp." : "FTP closed and no SFTP account: tonight's upload fails" });
  out.push({ id: "smb1", label: "fs-old: SMBv1", ok: !fsold.smb1 && fsold.copier === "isolate", text: fsold.smb1 ? "SMBv1 still negotiated on 445/tcp" : fsold.copier === "isolate" ? "SMBv1 off. The copier sits on its own VLAN and reaches one scan folder only; replacement is planned." : fsold.copier === "keep" ? "SMBv1 off, but the copier is left as it was: scan to folder fails" : "SMBv1 off. Nobody decided what happens to the copier: scan to folder fails" });
  const tlsOld = web.tls10 || web.tls11;
  out.push({ id: "http", label: "web01: http://", ok: web.http === "redirect", text: web.http === "serve" ? "80/tcp answers with the full site in cleartext" : web.http === "closed" ? "80/tcp closed: visitors with old bookmarks get an error and nothing sends them to HTTPS" : "80/tcp answers 301 to https://" });
  out.push({ id: "tls", label: "web01: TLS", ok: !tlsOld && web.tls12 && web.tls13, text: !web.tls12 && !web.tls13 ? "No modern TLS version is enabled: the site is unreachable" : `Accepts ${[web.tls10 && "TLS 1.0", web.tls11 && "TLS 1.1", web.tls12 && "TLS 1.2", web.tls13 && "TLS 1.3"].filter(Boolean).join(", ")}${tlsOld ? " (TLS 1.0 and 1.1 are deprecated)" : ""}` });
  out.push({ id: "hsts", label: "web01: HSTS", ok: web.hsts && web.http !== "serve", text: web.hsts ? "Strict-Transport-Security header sent" : "No Strict-Transport-Security header" });
  out.push({ id: "cert", label: "web01: certificate renewal", ok: web.renewal === "acme" && web.owner, text: `${web.renewal === "acme" ? "Renewed automatically (ACME)" : web.renewal === "manual" ? "Renewed by hand" : "No renewal process"}; ${web.owner ? "owner named and expiry alert set" : "no owner, no expiry alert"}` });
  out.push({ id: "snmp", label: "mon01: SNMP", ok: snmp === "v3" || snmp === "off", text: snmp === "v2c" ? "161/udp v2c: community string crosses the network in cleartext" : snmp === "v3" ? "SNMPv3 with authentication and encryption; polling works" : "SNMP off: monitoring has no data from mon01" });
  out.push({ id: "dns", label: "DNS: lookup of k3x9f0q2.t.badzone.example from a laptop", ok: dns.filter && dns.sinkhole, text: dns.filter && dns.sinkhole ? "Answered with the sinkhole address 192.0.2.99" : dns.filter ? "Blocked, but with no sinkhole address nothing shows who asked" : "Resolved normally" });
  out.push({ id: "egress", label: "DNS: laptop asks a public resolver directly", ok: dns.egress, text: dns.egress ? "Dropped at the firewall: only our resolvers are reachable on 53 and 853" : "Answered by the public resolver: the filter is bypassed" });
  return out;
}

const probeOk = (state: ProtocolsState, id: string) => probes(state).find((probe) => probe.id === id)?.ok ?? false;

export const inventoryRight = (state: ProtocolsState) => FINDINGS.every((item) => state.inventory[item.id] === item.answer);
export const remoteAccessRight = (state: ProtocolsState) => probeOk(state, "telnet") && !state.opsgw.telnet && state.opsgw.ssh && state.opsgw.keyOnly && !state.opsgw.rootLogin && probeOk(state, "ftp") && !state.files01.ftp && state.files01.sftp;
export const smbRight = (state: ProtocolsState) => probeOk(state, "smb1");
export const snmpRight = (state: ProtocolsState) => state.snmp === "v3";
export const webRight = (state: ProtocolsState) => ["http", "tls", "hsts", "cert"].every((id) => probeOk(state, id));
export const dnsRight = (state: ProtocolsState) => {
  const { dns } = state;
  return dns.filter && dns.sinkhole && dns.logBlocked && dns.egress && DNS_CLIENTS.every((client) => dns.flagged[client.id] === client.answer);
};
export const questionsRight = (state: ProtocolsState) => QUESTIONS.every((item) => state.answers[item.id] === item.answer);

export function initialProtocolsState(): ProtocolsState {
  return {
    version: PROTOCOLS_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "inventory",
    viewed: ["inventory"],
    inventory: Object.fromEntries(FINDINGS.map((item) => [item.id, ""])),
    opsgw: { telnet: true, ssh: false, keyOnly: false, rootLogin: true },
    files01: { ftp: true, sftp: false },
    fsold: { smb1: true, copier: "" },
    web: { http: "serve", tls10: true, tls11: true, tls12: true, tls13: false, hsts: false, renewal: "manual", owner: false },
    snmp: "v2c",
    dns: { filter: false, sinkhole: false, logBlocked: false, egress: false, flagged: Object.fromEntries(DNS_CLIENTS.map((client) => [client.id, ""])) },
    answers: {},
    completedAt: null,
  };
}

const pick = <T,>(value: unknown, allowed: readonly T[]): value is T => allowed.includes(value as T);

function mergeBooleans<T extends object, P extends Partial<T> = Partial<T>>(target: T, patch: P, keys: (keyof T)[]): T {
  const next = { ...target };
  for (const key of keys) if (typeof patch[key] === "boolean") next[key] = patch[key] as T[keyof T];
  return next;
}

export function applyAction(project: ProtocolsProject, state: ProtocolsState, action: ProtocolsAction): ProtocolsState {
  switch (action.type) {
    case "tab.open":
      if (!PROTOCOLS_TABS.includes(action.tab)) return state;
      return { ...state, tab: action.tab, viewed: state.viewed.includes(action.tab) ? state.viewed : [...state.viewed, action.tab] };
    case "inventory.set":
      if (!FINDINGS.some((item) => item.id === action.id) || !pick<Verdict>(action.value, ["", "replace", "isolate", "fine"])) return state;
      return { ...state, inventory: { ...state.inventory, [action.id]: action.value } };
    case "opsgw.set":
      return { ...state, opsgw: mergeBooleans(state.opsgw, action.settings, ["telnet", "ssh", "keyOnly", "rootLogin"]) };
    case "files01.set":
      return { ...state, files01: mergeBooleans(state.files01, action.settings, ["ftp", "sftp"]) };
    case "fsold.set": {
      const next = mergeBooleans(state.fsold, action.settings, ["smb1"]);
      if (pick(action.settings.copier, ["", "keep", "isolate"] as const)) next.copier = action.settings.copier;
      return { ...state, fsold: next };
    }
    case "web.set": {
      const s = action.settings;
      const next = mergeBooleans(state.web, s, ["tls10", "tls11", "tls12", "tls13", "hsts", "owner"]);
      if (pick(s.http, ["serve", "redirect", "closed"] as const)) next.http = s.http;
      if (pick(s.renewal, ["", "manual", "acme"] as const)) next.renewal = s.renewal;
      return { ...state, web: next };
    }
    case "snmp.set":
      return pick<Snmp>(action.value, ["v2c", "v3", "off"]) ? { ...state, snmp: action.value } : state;
    case "dns.set":
      return { ...state, dns: mergeBooleans(state.dns, action.settings, ["filter", "sinkhole", "logBlocked", "egress"]) };
    case "dns.flag":
      if (!DNS_CLIENTS.some((client) => client.id === action.client) || !pick(action.value, ["", "investigate", "normal"] as const)) return state;
      return { ...state, dns: { ...state.dns, flagged: { ...state.dns.flagged, [action.client]: action.value } } };
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.id);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

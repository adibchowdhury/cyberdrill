import { child } from "./machines/file-server";
import { padRight } from "./format";
import { lookup } from "./fs";
import { tokenize } from "./parse";
import type { FsNode, FwRule, FwState, MachineState } from "./types";

// Windows Defender Firewall with Advanced Security, driven from PowerShell: profiles, rules, scope, a Group Policy object
// that carries rules to the server, the active store, and netsh export and import. The rules the server really enforces
// are its local rules plus whatever the last gpupdate pulled from a saved GPO. Only machines with state.fw use it.

export type FwResult = { state: MachineState; lines: string[] };

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const PROFILE_NAMES = ["Domain", "Private", "Public"] as const;

const CMDLETS = new Set([
  "get-netfirewallprofile",
  "set-netfirewallprofile",
  "get-netconnectionprofile",
  "get-netfirewallrule",
  "new-netfirewallrule",
  "set-netfirewallrule",
  "enable-netfirewallrule",
  "disable-netfirewallrule",
  "remove-netfirewallrule",
  "get-netfirewalladdressfilter",
  "get-netfirewallportfilter",
  "save-netgpo",
  "open-netgpo",
]);

function splitPipe(text: string) {
  const parts: string[] = [];
  let quote = "";
  let current = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === "|") {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  parts.push(current.trim());
  return parts;
}

const firstWord = (statement: string) => (tokenize(statement.trim())[0] ?? "").toLowerCase();

export function isFwStatement(state: MachineState, statement: string) {
  if (!state.fw) return false;
  const text = statement.trim();
  const word = firstWord(text);
  if (CMDLETS.has(word)) return true;
  if (/^\$\w+\s*=\s*open-netgpo\b/i.test(text)) return true;
  if (word === "gpupdate") return true;
  return /^netsh\s+advfirewall\s+(export|import)\b/i.test(text);
}

function option(text: string, name: string) {
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+("[^"]*"|'[^']*'|[^\\s]+)`, "i"));
  return match ? match[1].replace(/^["']|["']$/g, "") : undefined;
}

function boolOption(text: string, name: string): boolean | undefined {
  const value = option(text, name);
  if (value === undefined) return undefined;
  if (/^(\$?true|1)$/i.test(value)) return true;
  if (/^(\$?false|0)$/i.test(value)) return false;
  return undefined;
}

function profileText(value: string | undefined) {
  if (!value) return "Any";
  const picked = PROFILE_NAMES.filter((name) => value.split(",").some((part) => eq(part.trim(), name)));
  if (value.split(",").some((part) => eq(part.trim(), "Any")) || picked.length === 3) return "Any";
  return picked.length ? picked.join(", ") : "Any";
}

export function profileList(rule: FwRule): string[] {
  return rule.profile === "Any" ? [...PROFILE_NAMES] : rule.profile.split(",").map((part) => part.trim());
}

const guid = (n: number) => `{4b1c9a2e-7d30-4c5a-9e11-${String(n).padStart(12, "0")}}`;

function table(rows: Record<string, string>[], columns: string[]) {
  if (rows.length === 0) return [];
  const widths = columns.map((column) => Math.max(column.length, ...rows.map((row) => (row[column] ?? "").length)) + 1);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell, widths[index])).join("").trimEnd();
  return ["", line(columns), line(columns.map((column) => "-".repeat(column.length))), ...rows.map((row) => line(columns.map((column) => row[column] ?? ""))), ""];
}

function list(rows: Record<string, string>[], columns: string[]) {
  const width = Math.max(...columns.map((column) => column.length));
  const out: string[] = [""];
  for (const row of rows) {
    for (const column of columns) out.push(`${padRight(column, width)} : ${row[column] ?? ""}`);
    out.push("");
  }
  return out;
}

const RULE_COLUMNS = ["Name", "DisplayName", "DisplayGroup", "Enabled", "Direction", "Action", "Profile", "Protocol", "LocalPort", "RemoteAddress"];

function ruleRow(rule: FwRule) {
  return {
    Name: rule.name,
    DisplayName: rule.displayName,
    DisplayGroup: rule.group,
    Enabled: rule.enabled ? "True" : "False",
    Direction: rule.direction,
    Action: rule.action,
    Profile: rule.profile,
    Protocol: rule.protocol,
    LocalPort: rule.localPort,
    RemoteAddress: rule.remoteAddress,
  } as Record<string, string>;
}

function columnsFrom(stage: string, all: string[]) {
  const parts = tokenize(stage.trim());
  if (!/^(select-object|select|format-table|ft|format-list|fl)$/i.test(parts[0] ?? "")) return null;
  const wanted = parts.slice(1).filter((part) => !part.startsWith("-")).join(" ").split(",").map((item) => item.trim()).filter(Boolean);
  if (wanted.length === 0 || wanted.includes("*")) return { columns: all, asList: /^(format-list|fl)$/i.test(parts[0]) };
  return { columns: wanted.map((name) => all.find((column) => eq(column, name)) ?? name), asList: /^(format-list|fl)$/i.test(parts[0]) };
}

function wildcard(pattern: string, value: string) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`, "i").test(value);
}

function snapshot(fw: FwState) {
  return { rules: structuredClone(fw.gpo.rules), logBlocked: fw.gpo.logBlocked };
}

// The rules the computer enforces: its local rules and the ones its last policy refresh delivered.
export function activeRules(fw: FwState): FwRule[] {
  return [...fw.rules, ...(fw.applied?.rules ?? [])];
}

function exportContent(fw: FwState) {
  return `HackLynx simulated firewall export (.wfw)\n${JSON.stringify({ profiles: fw.profiles, rules: fw.rules })}`;
}

function ensureFolder(state: MachineState, path: string): FsNode | null {
  const parts = path.split("\\").filter(Boolean);
  let current = `${parts[0]}\\`;
  let node = lookup(state.fs, current).node;
  if (!node) return null;
  for (const part of parts.slice(1)) {
    current = current.endsWith("\\") ? current + part : `${current}\\${part}`;
    const found = lookup(state.fs, current).node;
    if (!found) return null;
    node = found;
  }
  return node;
}

export function fwStatement(state: MachineState, statement: string): FwResult | null {
  if (!isFwStatement(state, statement)) return null;
  const text = statement.trim();
  const next = structuredClone(state);
  const fw = next.fw!;
  const fail = (message: string): FwResult => ({ state, lines: [message] });
  const ok = (lines: string[] = []): FwResult => ({ state: next, lines });

  const assign = text.match(/^\$(\w+)\s*=\s*(open-netgpo\b.*)$/i);
  if (assign) {
    const store = option(assign[2], "PolicyStore");
    if (!store) return fail("Open-NetGPO : Cannot process command because of one or more missing mandatory parameters: PolicyStore.");
    if (!/^[^\\]+\\.+$/.test(store)) return fail(`Open-NetGPO : The policy store '${store}' is not valid. Use the form domain\\GPO name, for example corp.example.com\\Server Firewall Policy.`);
    fw.sessions[assign[1].toLowerCase()] = store;
    fw.gpo.name = store;
    return ok();
  }
  if (firstWord(text) === "open-netgpo") return ok();

  if (firstWord(text) === "gpupdate") {
    if (!/\/force/i.test(text) && !/^gpupdate\s*$/i.test(text)) return null;
    if (fw.gpo.saved) fw.applied = snapshot(fw);
    return ok(["Updating policy...", "", "Computer Policy update has completed successfully.", "User Policy update has completed successfully.", ""]);
  }

  const netsh = text.match(/^netsh\s+advfirewall\s+(export|import)\s+(.+)$/i);
  if (netsh) {
    const path = netsh[2].trim().replace(/^["']|["']$/g, "");
    const slash = path.lastIndexOf("\\");
    const folder = slash > 2 ? path.slice(0, slash) : path.slice(0, 3);
    const parent = ensureFolder(next, folder);
    if (netsh[1].toLowerCase() === "export") {
      if (!parent || !/\.wfw$/i.test(path)) return fail(!parent ? "The system cannot find the path specified." : "The file name must end in .wfw.");
      const existing = lookup(next.fs, path).node;
      if (existing) {
        existing.content = exportContent(fw);
        existing.size = existing.content.length;
      } else child(next, parent, path, "file", { content: exportContent(fw) });
      fw.exports.push({ path, atChange: fw.changes });
      return ok(["Ok.", ""]);
    }
    const node = lookup(next.fs, path).node;
    if (!node || node.type !== "file" || !node.content?.startsWith("HackLynx simulated firewall export")) return fail("The system cannot find the file specified.");
    const saved = JSON.parse(node.content.split("\n")[1]) as { profiles: FwState["profiles"]; rules: FwRule[] };
    fw.profiles = saved.profiles;
    fw.rules = saved.rules;
    fw.changes += 1;
    return ok(["Ok.", ""]);
  }

  const [headText, ...stages] = splitPipe(text);
  const word = firstWord(headText);
  const rest = headText.replace(/^\S+\s*/, "");

  // The store a cmdlet works on: the local rules, a GPO opened with Open-NetGPO, or (to read) the active store.
  const sessionName = option(rest, "GPOSession");
  let gpoMode = false;
  if (sessionName !== undefined) {
    if (!fw.sessions[sessionName.replace(/^\$/, "").toLowerCase()]) return fail(`${word.replace(/^./, (c) => c.toUpperCase())} : Cannot validate argument on parameter 'GPOSession'. The session is not open. Run Open-NetGPO first.`);
    gpoMode = true;
  }
  const label = headText.split(/\s+/)[0];
  const policyStore = option(rest, "PolicyStore");
  const rulesOfWrite = () => (gpoMode ? fw.gpo.rules : fw.rules);
  const touched = () => {
    if (gpoMode) fw.gpo.saved = false;
    else fw.changes += 1;
  };

  if (word === "save-netgpo") {
    if (!gpoMode) return fail("Save-NetGPO : Cannot process command because of one or more missing mandatory parameters: GPOSession.");
    fw.gpo.saved = true;
    return ok();
  }

  if (word === "get-netconnectionprofile") {
    return ok(list([{ Name: "corp.example.com", InterfaceAlias: "Ethernet", InterfaceIndex: "6", NetworkCategory: "DomainAuthenticated", IPv4Connectivity: "Internet", IPv6Connectivity: "NoTraffic" }], ["Name", "InterfaceAlias", "InterfaceIndex", "NetworkCategory", "IPv4Connectivity", "IPv6Connectivity"]));
  }

  if (word === "get-netfirewallprofile") {
    const wanted = option(rest, "Name");
    const picked = fw.profiles.filter((profile) => !wanted || eq(profile.name, wanted));
    const active = policyStore && eq(policyStore, "ActiveStore");
    const rows = picked.map((profile) => ({
      Name: profile.name,
      Enabled: profile.enabled ? "True" : "False",
      DefaultInboundAction: profile.defaultInbound,
      DefaultOutboundAction: profile.defaultOutbound,
      LogAllowed: profile.logAllowed ? "True" : "False",
      LogBlocked: profile.logBlocked || (active && profile.name === "Domain" && fw.applied?.logBlocked) ? "True" : "False",
      LogMaxSizeKilobytes: String(profile.logMaxKb),
      LogFileName: "%systemroot%\\system32\\LogFiles\\Firewall\\pfirewall.log",
    }));
    const all = ["Name", "Enabled", "DefaultInboundAction", "DefaultOutboundAction", "LogAllowed", "LogBlocked", "LogMaxSizeKilobytes", "LogFileName"];
    const shaped = stages[0] ? columnsFrom(stages[0], all) : null;
    if (shaped) return ok(shaped.asList ? list(rows, shaped.columns) : table(rows, shaped.columns));
    return ok(list(rows, all));
  }

  if (word === "set-netfirewallprofile") {
    const named = option(rest, "Profile");
    const picked = named ? PROFILE_NAMES.filter((name) => named.split(",").some((part) => eq(part.trim(), name)) || eq(named, "All")) : [];
    if (picked.length === 0) return fail("Set-NetFirewallProfile : Cannot process command because of one or more missing mandatory parameters: Profile.");
    const enabled = boolOption(rest, "Enabled");
    const blocked = boolOption(rest, "LogBlocked");
    const allowed = boolOption(rest, "LogAllowed");
    const size = option(rest, "LogMaxSizeKilobytes");
    const inbound = option(rest, "DefaultInboundAction");
    if (gpoMode) {
      if (blocked !== undefined) fw.gpo.logBlocked = blocked;
      fw.gpo.saved = false;
      return ok();
    }
    if (inbound && !/^(block|allow|notconfigured)$/i.test(inbound)) return fail(`Set-NetFirewallProfile : Cannot process argument transformation on parameter 'DefaultInboundAction'. Cannot convert value "${inbound}" to type "GpoBoolean".`);
    for (const profile of fw.profiles.filter((item) => picked.includes(item.name as (typeof PROFILE_NAMES)[number]))) {
      if (enabled !== undefined) profile.enabled = enabled;
      if (blocked !== undefined) profile.logBlocked = blocked;
      if (allowed !== undefined) profile.logAllowed = allowed;
      if (size && /^\d+$/.test(size)) profile.logMaxKb = Math.min(32767, Math.max(1, Number(size)));
      if (inbound) profile.defaultInbound = inbound[0].toUpperCase() + inbound.slice(1).toLowerCase();
    }
    fw.changes += 1;
    return ok();
  }

  if (word === "new-netfirewallrule") {
    const displayName = option(rest, "DisplayName");
    if (!displayName) return fail("New-NetFirewallRule : Cannot process command because of one or more missing mandatory parameters: DisplayName.");
    const direction = option(rest, "Direction") ?? "Inbound";
    const action = option(rest, "Action") ?? "Allow";
    if (!/^(inbound|outbound)$/i.test(direction)) return fail(`New-NetFirewallRule : Cannot validate argument on parameter 'Direction'. The argument "${direction}" does not belong to the set "Inbound,Outbound".`);
    if (!/^(allow|block)$/i.test(action)) return fail(`New-NetFirewallRule : Cannot validate argument on parameter 'Action'. The argument "${action}" does not belong to the set "NotConfigured,Allow,Block".`);
    const protocol = option(rest, "Protocol") ?? "Any";
    const port = option(rest, "LocalPort") ?? "Any";
    if (port !== "Any" && !/^(TCP|UDP)$/i.test(protocol)) return fail("New-NetFirewallRule : A local port can only be set when the protocol is TCP or UDP.");
    const rule: FwRule = {
      name: guid(fw.nextRule),
      displayName,
      group: "",
      direction: /^in/i.test(direction) ? "Inbound" : "Outbound",
      action: /^allow/i.test(action) ? "Allow" : "Block",
      enabled: boolOption(rest, "Enabled") ?? true,
      profile: profileText(option(rest, "Profile")),
      protocol: /^(tcp|udp)$/i.test(protocol) ? protocol.toUpperCase() : protocol,
      localPort: port,
      remoteAddress: option(rest, "RemoteAddress") ?? "Any",
    };
    fw.nextRule += 1;
    rulesOfWrite().push(rule);
    touched();
    if (gpoMode) return ok();
    return ok(list([{ Name: rule.name, DisplayName: rule.displayName, Description: "", DisplayGroup: "", Enabled: "True", Profile: rule.profile, Direction: rule.direction, Action: rule.action, PrimaryStatus: "OK", Status: "The rule was parsed successfully from the store. (65536)", PolicyStoreSource: "PersistentStore" }], ["Name", "DisplayName", "Description", "DisplayGroup", "Enabled", "Profile", "Direction", "Action", "PrimaryStatus", "Status", "PolicyStoreSource"]));
  }

  // Cmdlets that find rules: filter the chosen store by name, group, direction, state and action.
  const source = (): FwRule[] => {
    if (gpoMode) return fw.gpo.rules;
    if (policyStore && eq(policyStore, "ActiveStore")) return activeRules(fw);
    if (policyStore && eq(policyStore, fw.gpo.name)) return fw.gpo.rules;
    return fw.rules;
  };
  const finder = (): FwRule[] => {
    const name = option(rest, "DisplayName");
    const internal = option(rest, "Name");
    const group = option(rest, "DisplayGroup");
    const direction = option(rest, "Direction");
    const enabled = option(rest, "Enabled");
    const action = option(rest, "Action");
    return source().filter(
      (rule) =>
        (!name || wildcard(name, rule.displayName)) &&
        (!internal || wildcard(internal, rule.name)) &&
        (!group || wildcard(group, rule.group)) &&
        (!direction || eq(direction, rule.direction)) &&
        (!enabled || (/true/i.test(enabled) === rule.enabled)) &&
        (!action || eq(action, rule.action)),
    );
  };
  const notFound = (): FwResult => {
    const name = option(rest, "DisplayName");
    const group = option(rest, "DisplayGroup");
    const property = name ? `'DisplayName' equal to '${name}'` : group ? `'DisplayGroup' equal to '${group}'` : "the requested values";
    return fail(`${label} : No MSFT_NetFirewallRule objects found with property ${property}.  Verify the value of the property and retry.`);
  };

  // A rule piped in from Get-NetFirewallRule: the stage names a cmdlet that acts on those rules.
  const act = (cmdlet: string, targets: FwRule[], args: string): FwResult => {
    const live = new Set(targets.map((rule) => rule.name));
    const store = rulesOfWrite();
    if (cmdlet === "remove-netfirewallrule") {
      const keep = store.filter((rule) => !live.has(rule.name));
      if (gpoMode) fw.gpo.rules = keep;
      else fw.rules = keep;
    } else {
      for (const rule of store.filter((item) => live.has(item.name))) {
        if (cmdlet === "enable-netfirewallrule") rule.enabled = true;
        if (cmdlet === "disable-netfirewallrule") rule.enabled = false;
        if (cmdlet === "set-netfirewallrule") {
          const enabled = boolOption(args, "Enabled");
          if (enabled !== undefined) rule.enabled = enabled;
          const remote = option(args, "RemoteAddress");
          if (remote) rule.remoteAddress = remote;
          const profile = option(args, "Profile");
          if (profile) rule.profile = profileText(profile);
          const port = option(args, "LocalPort");
          if (port) rule.localPort = port;
          const actionValue = option(args, "Action");
          if (actionValue && /^(allow|block)$/i.test(actionValue)) rule.action = /^allow/i.test(actionValue) ? "Allow" : "Block";
        }
      }
    }
    touched();
    return ok();
  };

  if (word === "enable-netfirewallrule" || word === "disable-netfirewallrule" || word === "remove-netfirewallrule" || word === "set-netfirewallrule") {
    const found = finder();
    if (found.length === 0) return notFound();
    return act(word, found, rest);
  }

  if (word === "get-netfirewallrule") {
    let found = finder();
    if (found.length === 0 && (option(rest, "DisplayName") || option(rest, "DisplayGroup") || option(rest, "Name"))) return notFound();
    if (policyStore && eq(policyStore, "ActiveStore") && fw.applied) fw.checkedActive = true;
    for (const stage of stages) {
      const parts = tokenize(stage);
      const cmd = (parts[0] ?? "").toLowerCase();
      const args = stage.replace(/^\S+\s*/, "");
      if (cmd === "where-object" || cmd === "where" || cmd === "?") {
        const clause = args.match(/^(\w+)\s+-(eq|ne|like|notlike)\s+(.+)$/i);
        if (!clause) return fail(`${parts[0]} : This simulation understands Where-Object property -eq value, for example: Where-Object Enabled -eq True.`);
        const wantedValue = clause[3].replace(/^["']|["']$/g, "");
        const op = clause[2].toLowerCase();
        found = found.filter((rule) => {
          const cell = ruleRow(rule)[RULE_COLUMNS.find((column) => eq(column, clause[1])) ?? clause[1]] ?? "";
          const hit = op === "like" || op === "notlike" ? wildcard(wantedValue, cell) : eq(cell, wantedValue);
          return op === "ne" || op === "notlike" ? !hit : hit;
        });
        continue;
      }
      if (cmd === "enable-netfirewallrule" || cmd === "disable-netfirewallrule" || cmd === "remove-netfirewallrule" || cmd === "set-netfirewallrule") {
        if (found.length === 0) return ok();
        return act(cmd, found, args);
      }
      if (cmd === "get-netfirewalladdressfilter") {
        return ok(list(found.map((rule) => ({ LocalAddress: "Any", RemoteAddress: rule.remoteAddress })), ["LocalAddress", "RemoteAddress"]));
      }
      if (cmd === "get-netfirewallportfilter") {
        return ok(list(found.map((rule) => ({ Protocol: rule.protocol, LocalPort: rule.localPort, RemotePort: "Any", IcmpType: "Any" })), ["Protocol", "LocalPort", "RemotePort", "IcmpType"]));
      }
      const shaped = columnsFrom(stage, RULE_COLUMNS);
      if (shaped) return ok(shaped.asList ? list(found.map(ruleRow), shaped.columns) : table(found.map(ruleRow), shaped.columns));
      return fail(`${parts[0]} : This simulation does not understand '${parts[0]}' after Get-NetFirewallRule.`);
    }
    return ok(list(found.map(ruleRow), ["Name", "DisplayName", "DisplayGroup", "Enabled", "Profile", "Direction", "Action"]));
  }

  if (word === "get-netfirewalladdressfilter" || word === "get-netfirewallportfilter") return ok();
  return null;
}

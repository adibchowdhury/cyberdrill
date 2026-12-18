import { formatTable } from "../engine";
import { BLOCK_KINDS, DNS_MX, DNS_TXT, SEARCHES } from "./scenario";
import type { BlockKind, PhishAction, PhishProject, PhishState, PhishTool } from "./types";

const MAX_NOTE = 4000;
const MAX_CONSOLE = 200;
const MAX_BLOCKS = 30;
export const PHISH_TOOLS: PhishTool[] = ["mail", "header", "dns", "logs", "gateway", "note"];
const RESULTS = ["", "pass", "fail", "softfail", "none"];

export function isPhishTool(value: string): value is PhishTool {
  return (PHISH_TOOLS as string[]).includes(value);
}

/** Split a command line on spaces, keeping quoted text together. */
export function tokenize(text: string) {
  const tokens: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) tokens.push(match[1] ?? match[2] ?? match[3]);
  return tokens;
}

export function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

/** Reduce a typed block value to what the gateway stores: no scheme, no path, lower case. */
export function normalizeBlockValue(kind: BlockKind, value: string) {
  let text = value.trim().toLowerCase();
  if (kind === "url" || kind === "domain") text = text.replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0];
  if (kind === "sender") text = text.replace(/^<|>$/g, "");
  return text.replace(/\.$/, "").slice(0, 120);
}

type ConsoleResult = { lines: string[]; error?: boolean; ran?: string };

const HELP = [
  "Analysis workstation (isolated). Commands:",
  "  dig [+short] [TXT|MX] <name>",
  "  nslookup -type=TXT <name>",
  "  Resolve-DnsName -Name <name> -Type TXT",
  "  clear",
];

function txtAnswer(name: string) {
  return DNS_TXT[name];
}

function digOutput(type: "TXT" | "MX", name: string, short: boolean): ConsoleResult {
  const exists = type === "TXT" ? name in DNS_TXT || name in DNS_MX : name in DNS_MX || name in DNS_TXT;
  const answers = type === "TXT" ? txtAnswer(name) ?? [] : DNS_MX[name] ? [DNS_MX[name]] : [];
  const ran = type === "TXT" ? `txt:${name}` : `mx:${name}`;
  if (short) return { lines: type === "TXT" ? answers.map((text) => `"${text}"`) : answers, ran };
  const status = exists ? "NOERROR" : "NXDOMAIN";
  return {
    lines: [
      `;; ->>HEADER<<- opcode: QUERY, status: ${status}`,
      `;; flags: qr rd ra; QUERY: 1, ANSWER: ${answers.length}, AUTHORITY: 0, ADDITIONAL: 1`,
      "",
      ";; QUESTION SECTION:",
      `;${name}.\t\tIN\t${type}`,
      ...(answers.length ? ["", ";; ANSWER SECTION:", ...answers.map((text) => `${name}.\t300\tIN\t${type}\t${type === "TXT" ? `"${text}"` : text}`)] : []),
    ],
    ran,
  };
}

export function runConsole(input: string): ConsoleResult {
  const text = input.trim();
  if (!text) return { lines: [] };
  const tokens = tokenize(text);
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  if (command === "help") return { lines: HELP };
  if (command === "clear" || command === "cls") return { lines: [], ran: "clear" };

  if (command === "dig") {
    let short = false;
    let type: "TXT" | "MX" | "" = "";
    let name = "";
    for (const arg of args) {
      if (arg === "+short") short = true;
      else if (["txt", "mx"].includes(arg.toLowerCase())) type = arg.toUpperCase() as "TXT" | "MX";
      else if (arg.startsWith("+") || arg.startsWith("-") || arg.startsWith("@")) return { lines: [`dig: this simulation supports +short, TXT and MX only (not '${arg}').`], error: true };
      else if (!name) name = normalizeName(arg);
      else return { lines: [`dig: Invalid option: ${arg}`], error: true };
    }
    if (!name) return { lines: ["dig: supply a name, for example: dig +short TXT example.com"], error: true };
    if (!type) return { lines: ["dig: this simulation answers TXT and MX queries. Add TXT or MX, for example: dig +short TXT " + name], error: true };
    return digOutput(type, name, short);
  }

  if (command === "nslookup") {
    let type = "";
    let name = "";
    for (const arg of args) {
      const option = /^-(?:type|q|querytype)=(.+)$/i.exec(arg);
      if (option) type = option[1].toUpperCase();
      else if (arg.startsWith("-")) return { lines: [`*** Invalid option: ${arg}`], error: true };
      else if (!name) name = normalizeName(arg);
    }
    if (!name) return { lines: ["Supply a name, for example: nslookup -type=TXT example.com"], error: true };
    if (type !== "TXT") return { lines: ["This simulation answers nslookup -type=TXT only."], error: true };
    const answers = txtAnswer(name);
    if (!answers) return { lines: ["Server:  resolver.example.com", "Address: 192.0.2.53", "", `*** resolver.example.com can't find ${name}: Non-existent domain`], error: true, ran: `txt:${name}` };
    return {
      lines: ["Server:  resolver.example.com", "Address: 192.0.2.53", "", "Non-authoritative answer:", ...(answers.length ? answers.map((record) => `${name}\ttext =\n\n\t"${record}"`) : [`${name}\t(no TXT record)`])],
      ran: `txt:${name}`,
    };
  }

  if (command === "resolve-dnsname") {
    let name = "";
    let type = "";
    for (let index = 0; index < args.length; index += 1) {
      const arg = args[index].toLowerCase();
      if (arg === "-name") {
        name = normalizeName(args[index + 1] ?? "");
        index += 1;
      } else if (arg === "-type") {
        type = (args[index + 1] ?? "").toUpperCase();
        index += 1;
      } else if (!arg.startsWith("-") && !name) name = normalizeName(args[index]);
      else return { lines: [`Resolve-DnsName : A parameter cannot be found that matches parameter name '${args[index].replace(/^-/, "")}'. This simulation supports -Name and -Type.`], error: true };
    }
    if (!name) return { lines: ["Resolve-DnsName : Supply -Name, for example Resolve-DnsName -Name _dmarc.example.com -Type TXT"], error: true };
    if (type !== "TXT") return { lines: ["Resolve-DnsName : This simulation answers -Type TXT only."], error: true };
    const answers = txtAnswer(name);
    if (!answers) return { lines: [`Resolve-DnsName : ${name} : DNS name does not exist`], error: true, ran: `txt:${name}` };
    if (!answers.length) return { lines: [`Resolve-DnsName : ${name} : DNS record does not exist`], error: true, ran: `txt:${name}` };
    return {
      lines: formatTable(
        [
          { name: "Name", numeric: false },
          { name: "Type", numeric: false },
          { name: "TTL", numeric: true },
          { name: "Section", numeric: false },
          { name: "Strings", numeric: false },
        ],
        answers.map((record) => [name, "TXT", "300", "Answer", `{${record}}`]),
      ),
      ran: `txt:${name}`,
    };
  }

  return { lines: [`${tokens[0]}: command not found in this isolated workstation. Type help to see what it supports.`], error: true };
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

const HEADER_FIELDS = ["connectingIp", "envelopeDomain", "replyDomain", "linkDomain"] as const;
const AUTH_FIELDS = ["spf", "dkim", "dmarc", "aligned", "policy"] as const;

export function applyAction(project: PhishProject, state: PhishState, action: PhishAction): PhishState {
  switch (action.type) {
    case "tool.open":
      return isPhishTool(action.tool) ? { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] } : state;
    case "sign.toggle":
      return project.signs.some((option) => option.id === action.id) ? { ...state, signs: toggle(state.signs, action.id) } : state;
    case "header.set":
      return (HEADER_FIELDS as readonly string[]).includes(action.field) ? { ...state, header: { ...state.header, [action.field]: action.value.slice(0, 120) } } : state;
    case "auth.set": {
      if (!(AUTH_FIELDS as readonly string[]).includes(action.field)) return state;
      const allowed = action.field === "aligned" ? ["", "yes", "no"] : action.field === "policy" ? ["", "none", "quarantine", "reject"] : RESULTS;
      return allowed.includes(action.value) ? { ...state, auth: { ...state.auth, [action.field]: action.value } } : state;
    }
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      const result = runConsole(input);
      if (result.ran === "clear") return { ...state, console: [] };
      const added = [{ kind: "input" as const, text: input }, ...result.lines.map((line) => ({ kind: result.error ? ("error" as const) : ("output" as const), text: line }))];
      const ran = result.ran && !state.ran.includes(result.ran) ? [...state.ran, result.ran] : state.ran;
      return { ...state, console: [...state.console, ...added].slice(-MAX_CONSOLE), ran };
    }
    case "console.clear":
      return { ...state, console: [] };
    case "handling.set": {
      if (!(action.user in state.handling) || !["", "reported", "clicked", "submitted"].includes(action.value)) return state;
      return { ...state, handling: { ...state.handling, [action.user]: action.value as PhishState["handling"][string] } };
    }
    case "account.toggle":
      return project.accountActions.some((option) => option.id === action.id) ? { ...state, accountActions: toggle(state.accountActions, action.id) } : state;
    case "search.run": {
      const search = SEARCHES.find((item) => item.id === action.id);
      return search && !state.searched.includes(search.id) ? { ...state, searched: [...state.searched, search.id] } : state;
    }
    case "purge.run": {
      const search = SEARCHES.find((item) => item.id === action.id);
      // A purge needs a search first, so the learner sees the count before deleting.
      if (!search || !state.searched.includes(search.id) || state.purged.includes(search.id)) return state;
      return { ...state, purged: [...state.purged, search.id] };
    }
    case "block.add": {
      if (!(BLOCK_KINDS as readonly string[]).includes(action.kind)) return state;
      const kind = action.kind as BlockKind;
      const value = normalizeBlockValue(kind, action.value);
      if (!value || state.blocks.length >= MAX_BLOCKS || state.blocks.some((entry) => entry.kind === kind && entry.value === value)) return state;
      return { ...state, blocks: [...state.blocks, { kind, value }] };
    }
    case "block.remove":
      return Number.isInteger(action.index) && action.index >= 0 && action.index < state.blocks.length ? { ...state, blocks: state.blocks.filter((_, index) => index !== action.index) } : state;
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

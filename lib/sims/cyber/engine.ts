import type { Answers, CyberAction, CyberProject, CyberState, Scenario, ToolId } from "./types";

const MAX_NOTE = 4000;
const MAX_CONSOLE = 200;

export function normalizeQuery(value: string) {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

export function formatTable(columns: { name: string; numeric: boolean }[], rows: string[][]) {
  const widths = columns.map((column, index) => Math.max(column.name.length, ...rows.map((row) => row[index].length)));
  const line = (cells: string[]) =>
    cells
      .map((cell, index) => (columns[index].numeric ? cell.padStart(widths[index]) : cell.padEnd(widths[index])))
      .join(" ")
      .trimEnd();
  return ["", line(columns.map((column) => column.name)), line(widths.map((width) => "-".repeat(width))), ...rows.map(line), ""];
}

type ConsoleResult = { lines: string[]; error?: boolean; ran?: string };

function selectProperties(segment: string | undefined) {
  if (segment === undefined) return { props: null as string[] | null };
  const match = /^select-object\s+(.+)$/i.exec(segment.trim());
  if (!match) return { error: `${segment.trim().split(/\s+/)[0]} : The term '${segment.trim().split(/\s+/)[0]}' is not recognized as a command in this simulation. Only Select-Object is supported after a pipe.` };
  return { props: match[1].split(",").map((prop) => prop.trim()).filter(Boolean) };
}

const CONNECTION_FIELDS: Record<string, { name: string; numeric: boolean; value: (c: Scenario["connections"][number]) => string }> = {
  localaddress: { name: "LocalAddress", numeric: false, value: (c) => c.localAddress },
  localport: { name: "LocalPort", numeric: true, value: (c) => String(c.localPort) },
  remoteaddress: { name: "RemoteAddress", numeric: false, value: (c) => c.remoteAddress },
  remoteport: { name: "RemotePort", numeric: true, value: (c) => String(c.remotePort) },
  state: { name: "State", numeric: false, value: (c) => c.state },
  owningprocess: { name: "OwningProcess", numeric: true, value: (c) => String(c.owningProcess) },
};

const PROCESS_FIELDS: Record<string, { name: string; numeric: boolean; value: (p: Scenario["processes"][number]) => string }> = {
  handles: { name: "Handles", numeric: true, value: (p) => String(p.handles) },
  "npm(k)": { name: "NPM(K)", numeric: true, value: (p) => String(p.npm) },
  "pm(k)": { name: "PM(K)", numeric: true, value: (p) => String(p.pm) },
  "ws(k)": { name: "WS(K)", numeric: true, value: (p) => String(p.ws) },
  "cpu(s)": { name: "CPU(s)", numeric: true, value: (p) => p.cpu.toFixed(2) },
  id: { name: "Id", numeric: true, value: (p) => String(p.id) },
  si: { name: "SI", numeric: true, value: (p) => String(p.session) },
  processname: { name: "ProcessName", numeric: false, value: (p) => p.name },
  path: { name: "Path", numeric: false, value: (p) => p.path },
  company: { name: "Company", numeric: false, value: (p) => p.company },
  starttime: { name: "StartTime", numeric: false, value: (p) => p.startTime },
};
const PROCESS_DEFAULT = ["handles", "npm(k)", "pm(k)", "ws(k)", "cpu(s)", "id", "si", "processname"];
const CONNECTION_DEFAULT = ["localaddress", "localport", "remoteaddress", "remoteport", "state", "owningprocess"];

/** The commands the analyst can run in the live response session on the laptop. */
export function runConsole(scenario: Scenario, input: string): ConsoleResult {
  const text = input.trim();
  if (!text) return { lines: [] };
  const [left, ...pipe] = text.split("|");
  const tokens = left.trim().split(/\s+/);
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  if (command === "help") {
    return {
      lines: [
        "Live response session on " + scenario.hostName + " (" + scenario.host + ")",
        "  Get-NetTCPConnection -State Established [| Select-Object LocalPort, RemoteAddress, RemotePort, OwningProcess]",
        "  Get-Process -Id <id> [| Select-Object Id, ProcessName, Path, Company, StartTime]",
        "  nslookup <name>",
        "  clear",
      ],
    };
  }

  if (command === "get-nettcpconnection") {
    let state = "";
    for (let index = 0; index < args.length; index += 1) {
      if (args[index].toLowerCase() === "-state") {
        state = args[index + 1] ?? "";
        index += 1;
      } else {
        return { lines: [`Get-NetTCPConnection : A parameter cannot be found that matches parameter name '${args[index].replace(/^-/, "")}'. This simulation supports -State only.`], error: true };
      }
    }
    if (pipe.length > 1) return { lines: ["Only one pipe to Select-Object is supported in this simulation."], error: true };
    if (state && state.toLowerCase() !== "established") return { lines: ["No connections match that state."], error: false, ran: "conns" };
    const picked = selectProperties(pipe[0]);
    if (picked.error) return { lines: [picked.error], error: true };
    const keys = (picked.props ?? CONNECTION_DEFAULT.map((key) => key)).map((prop) => prop.toLowerCase());
    const columns = keys.map((key) => CONNECTION_FIELDS[key] ?? { name: key, numeric: false, value: () => "" });
    const rows = scenario.connections.map((connection) => columns.map((column) => column.value(connection)));
    return { lines: formatTable(columns, rows), ran: "conns" };
  }

  if (command === "get-process") {
    if (args[0]?.toLowerCase() !== "-id" || !/^\d+$/.test(args[1] ?? "") || args.length > 2) {
      return { lines: ["Get-Process : This simulation supports Get-Process -Id <id> only."], error: true };
    }
    const id = Number(args[1]);
    const found = scenario.processes.find((process) => process.id === id);
    if (!found) return { lines: [`Get-Process : Cannot find a process with the process identifier ${id}.`], error: true };
    const picked = selectProperties(pipe[0]);
    if (picked.error) return { lines: [picked.error], error: true };
    const keys = (picked.props ?? PROCESS_DEFAULT).map((prop) => prop.toLowerCase());
    const columns = keys.map((key) => PROCESS_FIELDS[key] ?? { name: key, numeric: false, value: () => "" });
    return { lines: formatTable(columns, [columns.map((column) => column.value(found))]), ran: `proc:${id}` };
  }

  if (command === "nslookup") {
    const name = normalizeQuery(args[0] ?? "");
    if (!name || args.length > 1) return { lines: ["Usage: nslookup <name>"], error: true };
    const header = [`Server:  ${scenario.resolverName}`, `Address:  ${scenario.resolverAddress}`, ""];
    const record = scenario.records[name];
    if (!record?.address || /^\d/.test(name)) return { lines: [...header, `*** ${scenario.resolverName} can't find ${name}: Non-existent domain`], ran: `nslookup:${name}` };
    return { lines: [...header, "Non-authoritative answer:", `Name:    ${name}`, `Address:  ${record.address}`], ran: `nslookup:${name}` };
  }

  if (command === "clear" || command === "cls") return { lines: [], ran: "clear" };
  return { lines: [`${tokens[0]} : The term '${tokens[0]}' is not recognized as the name of a cmdlet, function, script file, or operable program. Type help to see what this session supports.`], error: true };
}

function remember(state: CyberState, key: string) {
  return state.ran.includes(key) ? state.ran : [...state.ran, key];
}

export function applyAction(project: CyberProject, state: CyberState, action: CyberAction): CyberState {
  const scenario = project.scenario;
  switch (action.type) {
    case "tool.open":
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "row.flag": {
      if (action.id !== null && !scenario.firewall.some((row) => row.id === action.id)) return state;
      return { ...state, flaggedRow: action.id };
    }
    case "answer.set": {
      const field = action.field;
      const allowed: Record<keyof Answers, string[] | null> = {
        protocol: ["", "TCP", "UDP", "ICMP"],
        direction: ["", "outbound", "inbound"],
        service: ["", ...project.services],
        port: null,
      };
      const choices = allowed[field];
      if (choices && !choices.includes(action.value)) return state;
      const value = choices ? action.value : action.value.replace(/\D/g, "").slice(0, 5);
      return { ...state, answers: { ...state.answers, [field]: value } };
    }
    case "dns.name":
      return { ...state, dnsName: action.value.slice(0, 120) };
    case "expected.set":
      return { ...state, expected: action.value };
    case "lookup.run": {
      const query = normalizeQuery(action.query);
      if (!query) return state;
      const record = scenario.records[query];
      const lines = record ? record.lines : [`No record found for ${query}.`];
      const kept = state.lookups.filter((entry) => entry.query !== query);
      return { ...state, lookups: [...kept, { query, lines }], ran: record ? remember(state, `lookup:${query}`) : state.ran };
    }
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      const result = runConsole(scenario, input);
      if (result.ran === "clear") return { ...state, console: [] };
      const added = [
        { kind: "input" as const, text: input },
        ...result.lines.map((text) => ({ kind: result.error ? ("error" as const) : ("output" as const), text })),
      ];
      return {
        ...state,
        console: [...state.console, ...added].slice(-MAX_CONSOLE),
        ran: result.ran ? remember(state, result.ran) : state.ran,
      };
    }
    case "console.clear":
      return { ...state, console: [] };
    case "evidence.toggle": {
      if (!project.evidence.some((option) => option.id === action.id)) return state;
      const evidence = state.evidence.includes(action.id) ? state.evidence.filter((id) => id !== action.id) : [...state.evidence, action.id];
      return { ...state, evidence };
    }
    case "decision.set":
      return { ...state, decision: action.value };
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

export function isToolId(value: string): value is ToolId {
  return ["firewall", "dns", "liveresponse", "lookup", "note"].includes(value);
}

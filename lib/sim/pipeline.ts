import { authSource, isAuthSource } from "./auth";
import { iisSource, isIisSource } from "./iis";
import { applyFs, lookup, normalizePath, psFsError, readContent } from "./fs";
import { padLeft, padRight, psTermError } from "./format";
import { pnpDeviceRows, pnpEntityRows, signedDriverRows, windowsDriverRows } from "./drivers";
import { packageRows, productRows } from "./software";
import type { MachineState, PsObject, PsScalar, PsVariable, ShellContext } from "./types";

// A small object pipeline for the PowerShell window: sources (Get-HotFix, Get-Volume, Get-CimInstance ...),
// stages (Where-Object, Select-Object, Sort-Object ...), variables and CSV import/export.

type Row = PsObject;
type Flow = { type: string; rows: Row[]; scalars?: PsScalar[] };
type Outcome = { state: MachineState; lines: string[] };

const GB = 1024 ** 3;
const STAGES = new Set(["where-object", "where", "?", "select-object", "select", "sort-object", "sort", "export-csv", "convertto-csv", "format-table", "ft", "format-list", "fl", "measure-object", "measure", "foreach-object", "foreach", "%", "out-null", "out-file", "import-csv"]);
const SOURCES = new Set(["get-hotfix", "get-volume", "get-ciminstance", "gcim", "get-wmiobject", "gwmi", "get-computerinfo", "get-service", "get-package", "get-pnpdevice", "get-windowsdriver", "import-csv"]);
// Get-WindowsFeature only starts a pipeline when something follows it; a lone call is answered by powershell.ts.
const PIPE_ONLY_SOURCES = new Set(["get-windowsfeature"]);
const FEATURE_TYPE = "Microsoft.Windows.ServerManager.Commands.Feature";
const PIPE_LABELS: Record<string, string> = {
  "get-hotfix": "Get-HotFix",
  "get-volume": "Get-Volume",
  "get-ciminstance": "Get-CimInstance",
  "get-wmiobject": "Get-WmiObject",
  "get-computerinfo": "Get-ComputerInfo",
  "get-service": "Get-Service",
  "get-windowsfeature": "Get-WindowsFeature",
  "get-package": "Get-Package",
  "get-pnpdevice": "Get-PnpDevice",
  "get-windowsdriver": "Get-WindowsDriver",
  "import-csv": "Import-Csv",
  "export-csv": "Export-Csv",
  "out-file": "Out-File",
  "select-object": "Select-Object",
  "where-object": "Where-Object",
  "sort-object": "Sort-Object",
  "measure-object": "Measure-Object",
  "convertto-csv": "ConvertTo-Csv",
  "format-table": "Format-Table",
  "format-list": "Format-List",
};
const ALIAS: Record<string, string> = {
  where: "where-object",
  "?": "where-object",
  select: "select-object",
  sort: "sort-object",
  ft: "format-table",
  fl: "format-list",
  measure: "measure-object",
  gcim: "get-ciminstance",
  gwmi: "get-wmiobject",
  foreach: "foreach-object",
  "%": "foreach-object",
};

// ---------------------------------------------------------------- splitting

function splitTop(input: string, separator: string) {
  const parts: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of input) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if ("({[".includes(char)) depth += 1;
    if (")}]".includes(char) && depth > 0) depth -= 1;
    if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current.trim());
  return parts;
}

export function hasPipe(statement: string) {
  return splitTop(statement, "|").length > 1;
}

function words(input: string) {
  const out: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  const push = () => {
    if (current) out.push(current);
    current = "";
  };
  for (const char of input) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if ("({[".includes(char)) depth += 1;
    if (")}]".includes(char) && depth > 0) depth -= 1;
    if (depth === 0 && (char === " " || char === "\t")) {
      push();
      continue;
    }
    if (depth === 0 && char === ",") {
      push();
      out.push(",");
      continue;
    }
    current += char;
  }
  push();
  return out;
}

function unquote(value: string) {
  if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.endsWith(value[0])) return value.slice(1, -1);
  return value;
}

type Args = { params: Record<string, string[]>; positional: string[][] };

function readArgs(tokens: string[], valued: string[], switches: string[]): Args {
  const params: Record<string, string[]> = {};
  const positional: string[][] = [];
  let index = 0;
  const gather = () => {
    const values: string[] = [];
    while (index < tokens.length) {
      values.push(tokens[index]);
      index += 1;
      if (tokens[index] !== ",") break;
      index += 1;
    }
    return values;
  };
  while (index < tokens.length) {
    const token = tokens[index];
    if (token === ",") {
      index += 1;
      continue;
    }
    const match = token.match(/^-([A-Za-z]+)$/);
    if (match) {
      const name = match[1].toLowerCase();
      index += 1;
      if (switches.includes(name)) {
        params[name] = ["true"];
        continue;
      }
      if (valued.includes(name)) {
        params[name] = gather();
        continue;
      }
      params[name] = [];
      continue;
    }
    const values = gather();
    if (values.length) positional.push(values);
  }
  return { params, positional };
}

function paramOf(args: Args, names: string[], position?: number) {
  for (const name of names) if (args.params[name]) return args.params[name];
  if (position !== undefined && args.positional[position]) return args.positional[position];
  return undefined;
}

// ---------------------------------------------------------------- expressions

type Scope = { state: MachineState; item: Row | PsScalar | undefined; ctx: ShellContext };

type Tok = { kind: "num" | "str" | "var" | "op" | "word" | "punct"; text: string; value?: number; raw?: string };

function lexExpr(input: string): Tok[] {
  const tokens: Tok[] = [];
  let index = 0;
  while (index < input.length) {
    const char = input[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === "'" || char === '"') {
      let value = "";
      let cursor = index + 1;
      while (cursor < input.length) {
        if (input[cursor] === char) {
          if (input[cursor + 1] === char) {
            value += char;
            cursor += 2;
            continue;
          }
          break;
        }
        value += input[cursor];
        cursor += 1;
      }
      tokens.push({ kind: "str", text: value, raw: char });
      index = cursor + 1;
      continue;
    }
    const number = input.slice(index).match(/^(\d+(?:\.\d+)?)(kb|mb|gb|tb)?(?![A-Za-z0-9_])/i);
    if (number) {
      const unit = number[2]?.toLowerCase();
      const factor = unit === "kb" ? 1024 : unit === "mb" ? 1024 ** 2 : unit === "gb" ? 1024 ** 3 : unit === "tb" ? 1024 ** 4 : 1;
      tokens.push({ kind: "num", text: number[0], value: Number(number[1]) * factor });
      index += number[0].length;
      continue;
    }
    const variable = input.slice(index).match(/^\$(env:[A-Za-z_]\w*|[A-Za-z_]\w*|_)/);
    if (variable) {
      tokens.push({ kind: "var", text: variable[1] });
      index += variable[0].length;
      continue;
    }
    if (char === "$" && input[index + 1] === "(") {
      tokens.push({ kind: "punct", text: "$(" });
      index += 2;
      continue;
    }
    const cast = input.slice(index).match(/^\[([A-Za-z.]+)\]/);
    if (cast) {
      tokens.push({ kind: "word", text: `[${cast[1].toLowerCase()}]` });
      index += cast[0].length;
      continue;
    }
    const operator = input.slice(index).match(/^-(eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|and|or|not|contains|notcontains|in|notin|f|ceq|cne|ieq)(?![A-Za-z0-9_])/i);
    if (operator) {
      tokens.push({ kind: "op", text: `-${operator[1].toLowerCase()}` });
      index += operator[0].length;
      continue;
    }
    if ("+-*/%".includes(char) || char === "!") {
      tokens.push({ kind: "op", text: char });
      index += 1;
      continue;
    }
    if ("(),.:{}@=;".includes(char)) {
      tokens.push({ kind: "punct", text: char });
      index += 1;
      continue;
    }
    const word = input.slice(index).match(/^[A-Za-z_][\w-]*/);
    if (word) {
      tokens.push({ kind: "word", text: word[0] });
      index += word[0].length;
      continue;
    }
    throw new Error(`Unexpected token '${char}' in expression.`);
  }
  return tokens;
}

function bankersRound(value: number, digits: number) {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  let result: number;
  if (Math.abs(diff - 0.5) < 1e-9) result = floor % 2 === 0 ? floor : floor + 1;
  else result = Math.round(scaled);
  return result / factor;
}

function propertyOf(value: unknown, name: string): PsScalar | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const key = Object.keys(value).find((item) => item.toLowerCase() === name.toLowerCase());
    return key ? ((value as Row)[key] as PsScalar) : null;
  }
  if (typeof value === "string" && name.toLowerCase() === "length") return value.length;
  // A certificate's DnsNameList is a list of names with a Unicode form; rows hold the single name as text, so it is its own Unicode form.
  if (typeof value === "string" && name.toLowerCase() === "unicode") return value;
  return null;
}

function asNumber(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === null || value === undefined || value === "") return 0;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) throw new Error(`Cannot convert value "${String(value)}" to type "System.Double". Error: "Input string was not in a correct format."`);
  return parsed;
}

function truthy(value: unknown) {
  if (typeof value === "string") return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return Boolean(value);
}

function likePattern(pattern: string) {
  const escaped = pattern.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`, "i");
}

function lookupVariable(scope: Scope, name: string): unknown {
  if (name === "_") return scope.item;
  if (/^env:/i.test(name)) {
    const key = Object.keys(scope.state.env).find((item) => item.toLowerCase() === name.slice(4).toLowerCase());
    return key ? scope.state.env[key] : "";
  }
  const lower = name.toLowerCase();
  if (lower === "true") return true;
  if (lower === "false") return false;
  if (lower === "null") return null;
  const key = Object.keys(scope.state.psVars ?? {}).find((item) => item.toLowerCase() === lower);
  if (!key) return null;
  const variable = scope.state.psVars![key];
  return variable.items.length === 1 ? variable.items[0] : variable.items;
}

function interpolate(text: string, scope: Scope) {
  return text.replace(/\$\(([^)]*)\)|\$(env:[A-Za-z_]\w*|[A-Za-z_]\w*|_)((?:\.[A-Za-z_]\w*)*)/g, (_, inner: string | undefined, name: string | undefined, path: string | undefined) => {
    if (inner !== undefined) return display(evaluate(inner, scope));
    let value = lookupVariable(scope, name ?? "");
    for (const part of (path ?? "").split(".").filter(Boolean)) value = propertyOf(value, part);
    return display(value);
  });
}

function display(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(display).join(" ");
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value);
}

function evaluate(source: string, scope: Scope): PsScalar | PsScalar[] | Row {
  const tokens = lexExpr(source);
  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];
  const isOp = (...names: string[]) => peek()?.kind === "op" && names.includes(peek().text);

  const primary = (): unknown => {
    const token = next();
    if (!token) throw new Error("Missing expression after operator.");
    if (token.kind === "num") return token.value;
    if (token.kind === "str") return token.raw === '"' ? interpolate(token.text, scope) : token.text;
    if (token.kind === "var") return lookupVariable(scope, token.text);
    if (token.kind === "punct" && (token.text === "(" || token.text === "$(")) {
      const value = or();
      if (!(peek()?.kind === "punct" && peek().text === ")")) throw new Error("Missing closing ')' in expression.");
      next();
      return value;
    }
    if (token.kind === "op" && token.text === "-") return -asNumber(unary());
    if (token.kind === "word" && token.text.startsWith("[")) {
      const type = token.text;
      if (type === "[math]" && peek()?.text === ":") {
        next();
        next();
        const method = next()?.text.toLowerCase();
        next();
        const args: unknown[] = [];
        while (peek() && !(peek().kind === "punct" && peek().text === ")")) {
          args.push(or());
          if (peek()?.text === ",") next();
        }
        next();
        const first = asNumber(args[0]);
        if (method === "round") return bankersRound(first, args[1] === undefined ? 0 : asNumber(args[1]));
        if (method === "floor") return Math.floor(first);
        if (method === "ceiling") return Math.ceil(first);
        if (method === "abs") return Math.abs(first);
        if (method === "max") return Math.max(first, asNumber(args[1]));
        if (method === "min") return Math.min(first, asNumber(args[1]));
        if (method === "pow") return first ** asNumber(args[1]);
        throw new Error(`Method invocation failed because [System.Math] does not contain a method named '${method}'.`);
      }
      const operand = unary();
      if (type === "[int]" || type === "[int32]" || type === "[long]") return Math.round(asNumber(operand));
      if (type === "[double]" || type === "[decimal]" || type === "[single]") return asNumber(operand);
      if (type === "[string]") return display(operand);
      if (type === "[bool]") return truthy(operand);
      return operand;
    }
    if (token.kind === "word") return token.text;
    throw new Error(`Unexpected token '${token.text}' in expression or statement.`);
  };

  const postfix = (): unknown => {
    let value = primary();
    while (peek()?.kind === "punct" && peek().text === ".") {
      next();
      const name = next();
      if (!name) throw new Error("Missing property name after reference operator.");
      if (peek()?.kind === "punct" && peek().text === "(") {
        next();
        const args: unknown[] = [];
        while (peek() && !(peek().kind === "punct" && peek().text === ")")) {
          args.push(or());
          if (peek()?.text === ",") next();
        }
        next();
        const method = name.text.toLowerCase();
        const text = display(value);
        if (method === "tostring") value = text;
        else if (method === "toupper") value = text.toUpperCase();
        else if (method === "tolower") value = text.toLowerCase();
        else if (method === "trim") value = text.trim();
        else if (method === "substring") value = text.slice(asNumber(args[0]), args[1] === undefined ? undefined : asNumber(args[0]) + asNumber(args[1]));
        else if (method === "replace") value = text.split(display(args[0])).join(display(args[1]));
        else if (method === "contains") value = text.toLowerCase().includes(display(args[0]).toLowerCase());
        else throw new Error(`Method invocation failed: method '${name.text}' is not supported here.`);
        continue;
      }
      value = Array.isArray(value) ? value.map((item) => propertyOf(item, name.text)) : propertyOf(value, name.text);
    }
    return value;
  };

  const unary = (): unknown => {
    if (isOp("-not", "!")) {
      next();
      return !truthy(unary());
    }
    if (isOp("-")) {
      next();
      return -asNumber(unary());
    }
    return postfix();
  };

  const multiplicative = (): unknown => {
    let left = unary();
    while (isOp("*", "/", "%")) {
      const op = next().text;
      const right = unary();
      if (op === "*") left = typeof left === "string" && typeof right === "number" ? left.repeat(right) : asNumber(left) * asNumber(right);
      else if (op === "/") {
        const divisor = asNumber(right);
        if (divisor === 0) throw new Error("Attempted to divide by zero.");
        left = asNumber(left) / divisor;
      } else left = asNumber(left) % asNumber(right);
    }
    return left;
  };

  const additive = (): unknown => {
    let left = multiplicative();
    while (isOp("+", "-")) {
      const op = next().text;
      const right = multiplicative();
      if (op === "+") left = typeof left === "string" || typeof right === "string" ? display(left) + display(right) : asNumber(left) + asNumber(right);
      else left = asNumber(left) - asNumber(right);
    }
    return left;
  };

  const comparison = (): unknown => {
    let left = additive();
    while (peek()?.kind === "op" && /^-(eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|f|ceq|cne|ieq)$/.test(peek().text)) {
      const op = next().text;
      const right = additive();
      if (op === "-f") {
        left = display(left).replace(/\{(\d+)(?::([A-Za-z])(\d*))?\}/g, (_, index: string, kind?: string, digits?: string) => {
          const arg = Array.isArray(right) ? right[Number(index)] : Number(index) === 0 ? right : "";
          if (kind && /^[nNfF]$/.test(kind)) return asNumber(arg).toLocaleString("en-US", { minimumFractionDigits: Number(digits || 2), maximumFractionDigits: Number(digits || 2), useGrouping: kind.toLowerCase() === "n" });
          return display(arg);
        });
        continue;
      }
      const one = (value: unknown) => {
        const numeric = typeof value === "number" || typeof right === "number";
        const a = numeric ? asNumber(value) : display(value).toLowerCase();
        const b = numeric ? asNumber(right) : display(right).toLowerCase();
        if (op === "-eq" || op === "-ieq" || op === "-ceq") return a === b;
        if (op === "-ne" || op === "-cne") return a !== b;
        if (op === "-gt") return a > b;
        if (op === "-ge") return a >= b;
        if (op === "-lt") return a < b;
        if (op === "-le") return a <= b;
        if (op === "-like") return likePattern(display(right)).test(display(value));
        if (op === "-notlike") return !likePattern(display(right)).test(display(value));
        if (op === "-match") return new RegExp(display(right), "i").test(display(value));
        if (op === "-notmatch") return !new RegExp(display(right), "i").test(display(value));
        return false;
      };
      if (op === "-contains" || op === "-in" || op === "-notcontains" || op === "-notin") {
        const list = (op === "-contains" || op === "-notcontains" ? left : right) as unknown[];
        const needle = op === "-contains" || op === "-notcontains" ? right : left;
        const found = (Array.isArray(list) ? list : [list]).some((item) => display(item).toLowerCase() === display(needle).toLowerCase());
        left = op.startsWith("-not") ? !found : found;
        continue;
      }
      left = Array.isArray(left) ? left.filter(one) : one(left);
    }
    return left;
  };

  const and = (): unknown => {
    let left = comparison();
    while (isOp("-and")) {
      next();
      const right = comparison();
      left = truthy(left) && truthy(right);
    }
    return left;
  };

  const or = (): unknown => {
    let left = and();
    while (isOp("-or")) {
      next();
      const right = and();
      left = truthy(left) || truthy(right);
    }
    return left;
  };

  const result = or();
  if (position < tokens.length) throw new Error(`Unexpected token '${tokens[position].text}' in expression or statement.`);
  return result as PsScalar | PsScalar[] | Row;
}

// ---------------------------------------------------------------- sources

const MONTH_DAY = (iso: string) => {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return iso;
  let hour = Number(match[4]);
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${Number(match[2])}/${Number(match[3])}/${match[1]} ${hour}:${match[5]}:${match[6]} ${suffix}`;
};

function isDate(value: PsScalar) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value);
}

function text(value: PsScalar | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (isDate(value)) return MONTH_DAY(value as string);
  return String(value);
}

const HOTFIX_VIEW = ["Source", "Description", "HotFixID", "InstalledBy", "InstalledOn"];
const VOLUME_VIEW = ["DriveLetter", "FriendlyName", "FileSystemType", "DriveType", "HealthStatus", "OperationalStatus", "SizeRemaining", "Size"];

// Output that comes back through Invoke-Command carries the name of the PC it came from.
function withComputer(state: MachineState, rows: Row[]): Row[] {
  const remote = state.software?.remote;
  return remote ? rows.map((row) => ({ ...row, PSComputerName: remote })) : rows;
}

function sourceRows(state: MachineState, name: string, args: Args): { type: string; rows: Row[] } | string {
  if (name === "get-hotfix") {
    const wanted = paramOf(args, ["id"], 0)?.map(unquote);
    const rows = (state.hotfixes ?? [])
      .filter((item) => !wanted || wanted.some((id) => id.toLowerCase() === item.id.toLowerCase()))
      .map((item): Row => ({ Source: state.hostname, Description: item.description, HotFixID: item.id, InstalledBy: item.installedBy, InstalledOn: item.installedOn }));
    if (wanted && rows.length === 0) return `Get-HotFix : Cannot find the requested hotfix on the '${state.hostname}' computer. Verify the input and run the command again.`;
    return { type: "System.Management.ManagementObject#root\\cimv2\\Win32_QuickFixEngineering", rows };
  }
  if (name === "get-volume") {
    const wanted = paramOf(args, ["driveletter"], 0)?.map((item) => unquote(item).replace(/:$/, "").toUpperCase());
    const rows = state.fs.volumes
      .filter((volume) => !wanted || wanted.includes(volume.letter.toUpperCase()))
      .map((volume): Row => ({
        DriveLetter: volume.letter,
        FriendlyName: volume.label,
        FileSystemType: volume.fileSystem,
        DriveType: "Fixed",
        HealthStatus: "Healthy",
        OperationalStatus: "OK",
        SizeRemaining: volume.total - volume.used,
        Size: volume.total,
        FileSystem: volume.fileSystem,
        FileSystemLabel: volume.label,
      }));
    if (wanted && rows.length === 0) return `Get-Volume : No MSFT_Volume objects found with property 'DriveLetter' equal to '${wanted[0]}'.  Verify the value of the property and retry.`;
    return { type: "Microsoft.Management.Infrastructure.CimInstance#ROOT/Microsoft/Windows/Storage/MSFT_Volume", rows };
  }
  if (name === "get-ciminstance" || name === "get-wmiobject") {
    const label = name === "get-ciminstance" ? "Get-CimInstance" : "Get-WmiObject";
    const cls = unquote(paramOf(args, ["classname", "class"], 0)?.[0] ?? "");
    if (!cls) return `${label} : Cannot process command because of one or more missing mandatory parameters: ClassName.`;
    const lower = cls.toLowerCase();
    if (lower === "win32_operatingsystem") {
      return {
        type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_OperatingSystem",
        rows: [{ CSName: state.hostname, Caption: `Microsoft ${state.osEdition}`, Version: "10.0.26100", BuildNumber: "26100", OSArchitecture: "64-bit", RegisteredUser: "Windows User", SystemDrive: "C:" }],
      };
    }
    if (lower === "win32_computersystem") {
      return {
        type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_ComputerSystem",
        rows: [{ Name: state.hostname, Domain: state.domain, Manufacturer: "Microsoft Corporation", Model: "Virtual Machine", TotalPhysicalMemory: 8 * GB }],
      };
    }
    if (lower === "win32_logicaldisk") {
      return {
        type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_LogicalDisk",
        rows: state.fs.volumes.map((volume): Row => ({ DeviceID: `${volume.letter}:`, DriveType: 3, FileSystem: volume.fileSystem, FreeSpace: volume.total - volume.used, Size: volume.total, VolumeName: volume.label })),
      };
    }
    if (lower === "win32_product" && state.software) return { type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_Product", rows: withComputer(state, productRows(state)) };
    if (lower === "win32_pnpentity" && state.drivers) return { type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_PnPEntity", rows: pnpEntityRows(state) };
    if (lower === "win32_pnpsigneddriver" && state.drivers) return { type: "Microsoft.Management.Infrastructure.CimInstance#root/cimv2/Win32_PnPSignedDriver", rows: signedDriverRows(state) };
    if (lower === "win32_quickfixengineering") return sourceRows(state, "get-hotfix", { params: {}, positional: [] });
    return `${label} : Invalid class `;
  }
  if (name === "get-computerinfo") {
    return {
      type: "Microsoft.PowerShell.Commands.ComputerInfo",
      rows: [{ CsName: state.hostname, WindowsProductName: state.osEdition, OsName: `Microsoft ${state.osEdition}`, OsVersion: "10.0.26100", WindowsVersion: "2009", OsBuildNumber: "26100", OsArchitecture: "64-bit", CsDomain: state.domain }],
    };
  }
  if (name === "get-package") {
    if (!state.software) return "Get-Package : The term 'Get-Package' is not recognized as a name of a cmdlet, function, script file, or executable program.";
    const wanted = paramOf(args, ["name"], 0)?.map(unquote);
    const rows = packageRows(state, wanted);
    if (wanted && rows.length === 0) return `Get-Package : No package found for '${wanted[0]}'.`;
    return { type: "Microsoft.PackageManagement.Packaging.SoftwareIdentity", rows: withComputer(state, rows) };
  }
  if (name === "get-pnpdevice") {
    if (!state.drivers) return "Get-PnpDevice : The term 'Get-PnpDevice' is not recognized as a name of a cmdlet, function, script file, or executable program.";
    const list = (names: string[]) => paramOf(args, names)?.map(unquote);
    const rows = pnpDeviceRows(state, { classes: list(["class"]), names: list(["friendlyname"]), status: list(["status"]) });
    if (rows.length === 0 && (args.params.class || args.params.friendlyname)) return `Get-PnpDevice : No matching Win32_PnPEntity objects found by Class '${args.params.class?.[0] ?? ""}'.`;
    return { type: "Microsoft.Management.Infrastructure.CimInstance#ROOT/cimv2/Win32_PnPEntity", rows };
  }
  if (name === "get-windowsdriver") {
    if (!state.drivers) return "Get-WindowsDriver : The term 'Get-WindowsDriver' is not recognized as a name of a cmdlet, function, script file, or executable program.";
    if (!args.params.online) return "Get-WindowsDriver : Cannot process command because of one or more missing mandatory parameters: Online.";
    return { type: "Microsoft.Dism.Commands.BasicDriverObject", rows: windowsDriverRows(state) };
  }
  if (name === "get-windowsfeature") {
    const wanted = paramOf(args, ["name"], 0)?.map(unquote);
    return {
      type: FEATURE_TYPE,
      rows: state.features
        .filter((item) => !wanted || wanted.some((pattern) => likePattern(pattern).test(item.name) || likePattern(pattern).test(item.displayName)))
        .map((item): Row => ({ Name: item.name, DisplayName: item.displayName, Installed: item.installed, InstallState: item.installed ? "Installed" : "Available", Depth: item.depth })),
    };
  }
  if (name === "get-service") {
    const wanted = paramOf(args, ["name"], 0)?.map(unquote);
    return {
      type: "System.ServiceProcess.ServiceController",
      rows: state.services.filter((item) => !wanted || wanted.some((pattern) => likePattern(pattern).test(item.name))).map((item): Row => ({ Status: item.status, Name: item.name, DisplayName: item.displayName, StartType: item.startup })),
    };
  }
  return `${name} : The term '${name}' is not recognized as a name of a cmdlet, function, script file, or executable program.`;
}

// ---------------------------------------------------------------- csv

function csvCell(value: PsScalar | undefined) {
  return `"${text(value).replace(/"/g, '""')}"`;
}

function csvLines(rows: Row[], type: string, typeInfo: boolean) {
  const columns = rows.length ? Object.keys(rows[0]) : [];
  const lines: string[] = [];
  if (typeInfo) lines.push(`#TYPE ${type}`);
  lines.push(columns.map((name) => csvCell(name)).join(","));
  for (const row of rows) lines.push(columns.map((name) => csvCell(row[name])).join(","));
  return lines;
}

function parseCsvLine(line: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else current += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      cells.push(current);
      current = "";
    } else current += char;
  }
  cells.push(current);
  return cells;
}

// ---------------------------------------------------------------- display

function formatSize(value: number) {
  if (value >= 1024 ** 4) return `${(value / 1024 ** 4).toFixed(2)} TB`;
  if (value >= GB) return `${(value / GB).toFixed(2)} GB`;
  if (value >= 1024 ** 2) return `${(value / 1024 ** 2).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(2)} KB`;
  return `${value} B`;
}

function cellText(column: string, value: PsScalar | undefined, view: boolean) {
  if (view && typeof value === "number" && /^(Size|SizeRemaining)$/.test(column)) return formatSize(value);
  return text(value);
}

const EVENT_VIEW = ["TimeCreated", "Id", "LevelDisplayName", "Message"];

function defaultView(rows: Row[]) {
  const keys = Object.keys(rows[0]);
  if (EVENT_VIEW.every((item) => keys.includes(item)) && keys.includes("ProviderName")) return EVENT_VIEW;
  if (HOTFIX_VIEW.every((item) => keys.includes(item))) return HOTFIX_VIEW;
  if (VOLUME_VIEW.every((item) => keys.includes(item))) return VOLUME_VIEW;
  if (keys.includes("Status") && keys.includes("Name") && keys.includes("DisplayName")) return ["Status", "Name", "DisplayName"];
  if (keys.includes("Status") && keys.includes("Class") && keys.includes("FriendlyName") && keys.includes("InstanceId")) return ["Status", "Class", "FriendlyName", "InstanceId"];
  return null;
}

function table(rows: Row[], columns: string[], view: boolean) {
  const cells = rows.map((row) => columns.map((column) => cellText(column, row[column], view)));
  const numeric = columns.map((column) => rows.length > 0 && rows.every((row) => typeof row[column] === "number"));
  const widths = columns.map((column, index) => Math.max(column.length, ...cells.map((row) => row[index].length)));
  const pad = (value: string, index: number) => (numeric[index] ? padLeft(value, widths[index]) : padRight(value, widths[index]));
  const trimEnd = (value: string) => value.replace(/\s+$/, "");
  return ["", trimEnd(columns.map((name, index) => pad(name, index)).join(" ")), trimEnd(widths.map((width) => "-".repeat(width)).join(" ")), ...cells.map((row) => trimEnd(row.map((value, index) => pad(value, index)).join(" "))), ""];
}

function list(rows: Row[], columns: string[], view: boolean) {
  const width = Math.max(...columns.map((name) => name.length));
  const lines: string[] = [""];
  for (const row of rows) {
    for (const column of columns) lines.push(`${padRight(column, width)}: ${cellText(column, row[column], view)}`.replace(/\s+$/, ""));
    lines.push("");
  }
  return lines;
}

function featureTable(rows: Row[]) {
  const lines = ["", padRight("Display Name", 60) + padRight("Name", 28) + "Install State", padRight("------------", 60) + padRight("----", 28) + "-------------"];
  for (const row of rows) {
    const mark = `${" ".repeat(Number(row.Depth) * 4)}${row.Installed ? "[X]" : "[ ]"} ${text(row.DisplayName)}`;
    lines.push((padRight(mark, 60) + padRight(text(row.Name), 28) + text(row.InstallState)).replace(/\s+$/, ""));
  }
  return lines;
}

function render(flow: Flow, as?: "table" | "list", columns?: string[]) {
  if (flow.scalars) return flow.scalars.map((item) => text(item));
  if (flow.rows.length === 0) return [];
  if (flow.type === FEATURE_TYPE && !as && !columns) return featureTable(flow.rows);
  const view = defaultView(flow.rows);
  const chosen = columns ?? view ?? Object.keys(flow.rows[0]);
  const useTable = as ? as === "table" : view !== null || chosen.length <= 4;
  return useTable ? table(flow.rows, chosen, view !== null && !columns) : list(flow.rows, chosen, view !== null && !columns);
}

// ---------------------------------------------------------------- stages

type StageResult = { flow: Flow; state?: MachineState; lines?: string[]; done?: boolean };

function scriptBlock(token: string | undefined) {
  if (!token) return null;
  const trimmed = token.trim();
  return trimmed.startsWith("{") && trimmed.endsWith("}") ? trimmed.slice(1, -1).trim() : null;
}

function hashtable(token: string) {
  const body = token.trim().replace(/^@\{/, "").replace(/\}$/, "");
  const entries: Record<string, string> = {};
  for (const part of splitTop(body.replace(/\n/g, ";"), ";")) {
    if (!part) continue;
    const place = part.indexOf("=");
    if (place < 0) continue;
    entries[part.slice(0, place).trim().toLowerCase()] = part.slice(place + 1).trim();
  }
  return entries;
}

function runStage(name: string, argText: string, flow: Flow, state: MachineState, ctx: ShellContext): StageResult | string {
  const label = PIPE_LABELS[name] ?? name;
  const tokens = words(argText);
  const scopeFor = (item: Row | PsScalar | undefined): Scope => ({ state, item, ctx });
  const rows = flow.rows;
  const items: Array<Row | PsScalar> = flow.scalars ?? rows;

  if (name === "where-object") {
    const block = scriptBlock(tokens[0]);
    let predicate: (item: Row | PsScalar) => boolean;
    if (block !== null) {
      predicate = (item) => truthy(evaluate(block, scopeFor(item)));
    } else {
      const args = readArgs(tokens, ["property", "value", "eq", "ne", "gt", "ge", "lt", "le", "like", "match"], ["not"]);
      const property = args.positional[0]?.[0] ?? args.params.property?.[0];
      const opToken = tokens.find((token) => /^-(eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains)$/i.test(token));
      if (property && !opToken && tokens.length === 1) {
        const key = property.toLowerCase();
        predicate = (item) => typeof item === "object" && item !== null && Object.entries(item).some(([name, value]) => name.toLowerCase() === key && truthy(value));
        const kept = items.filter((item) => predicate(item));
        return { flow: flow.scalars ? { ...flow, scalars: kept as PsScalar[] } : { ...flow, rows: kept as Row[] } };
      }
      if (!property || !opToken) return `Where-Object : Cannot bind parameter 'FilterScript'. A script block or Property, operator and Value are required.`;
      const valueToken = tokens[tokens.indexOf(opToken) + 1] ?? "";
      predicate = (item) => truthy(evaluate(`$_.${property} ${opToken.toLowerCase()} ${valueToken}`, scopeFor(item)));
    }
    const kept = items.filter((item) => predicate(item));
    return { flow: flow.scalars ? { ...flow, scalars: kept as PsScalar[] } : { ...flow, rows: kept as Row[] } };
  }

  if (name === "foreach-object") {
    const block = scriptBlock(tokens[0] === "-Process" ? tokens[1] : tokens[0]);
    if (block === null) return "ForEach-Object : Cannot bind parameter. A script block is required.";
    const results = items.map((item) => evaluate(block, scopeFor(item)) as PsScalar);
    return { flow: { type: "scalar", rows: [], scalars: results } };
  }

  if (name === "select-object") {
    const args = readArgs(tokens, ["property", "first", "last", "expandproperty", "skip"], ["unique"]);
    const first = args.params.first ? Number(args.params.first[0]) : undefined;
    const last = args.params.last ? Number(args.params.last[0]) : undefined;
    const skip = args.params.skip ? Number(args.params.skip[0]) : 0;
    const props = [...(args.params.property ?? []), ...args.positional.flat()];
    const expand = args.params.expandproperty?.[0];
    let chosen = flow.scalars ? [] : rows.slice(skip);
    if (first !== undefined) chosen = chosen.slice(0, first);
    if (last !== undefined) chosen = chosen.slice(-last);
    if (expand) {
      return { flow: { type: "scalar", rows: [], scalars: chosen.map((row) => propertyOf(row, unquote(expand)) as PsScalar) } };
    }
    if (props.length === 0) return { flow: { ...flow, rows: chosen } };
    const next = chosen.map((row): Row => {
      const out: Row = {};
      for (const prop of props) {
        if (prop.startsWith("@{")) {
          const entry = hashtable(prop);
          const label2 = entry.name ?? entry.n ?? entry.label ?? entry.l;
          const expression = entry.expression ?? entry.e;
          const block = scriptBlock(expression);
          if (!label2 || block === null) throw new Error("Select-Object : Key 'Expression' or 'Name' is missing in the hashtable.");
          const value = evaluate(block, scopeFor(row));
          out[unquote(label2)] = Array.isArray(value) ? value.join(" ") : (value as PsScalar);
          continue;
        }
        const wanted = unquote(prop);
        if (wanted.includes("*")) {
          for (const key of Object.keys(row)) if (likePattern(wanted).test(key) && !(key in out)) out[key] = row[key];
          continue;
        }
        const key = Object.keys(row).find((item) => item.toLowerCase() === wanted.toLowerCase());
        out[key ?? wanted] = key ? row[key] : null;
      }
      return out;
    });
    return { flow: { type: `Selected.${flow.type}`, rows: next } };
  }

  if (name === "sort-object") {
    const args = readArgs(tokens, ["property"], ["descending", "unique"]);
    const props = [...(args.params.property ?? []), ...args.positional.flat()].map(unquote);
    const direction = args.params.descending ? -1 : 1;
    const pick = (item: Row | PsScalar, prop?: string) => (prop ? propertyOf(item, prop) : (item as PsScalar));
    const sorted = [...items].sort((left, right) => {
      for (const prop of props.length ? props : [undefined]) {
        const a = pick(left, prop);
        const b = pick(right, prop);
        if (a === b) continue;
        if (a === null || a === undefined) return -1 * direction;
        if (b === null || b === undefined) return 1 * direction;
        if (typeof a === "number" && typeof b === "number") return (a - b) * direction;
        return String(a).localeCompare(String(b), undefined, { sensitivity: "base" }) * direction;
      }
      return 0;
    });
    return { flow: flow.scalars ? { ...flow, scalars: sorted as PsScalar[] } : { ...flow, rows: sorted as Row[] } };
  }

  if (name === "measure-object") {
    const args = readArgs(tokens, ["property"], ["sum", "average", "maximum", "minimum"]);
    const property = unquote(args.params.property?.[0] ?? args.positional[0]?.[0] ?? "");
    const numbers = property ? items.map((item) => Number(propertyOf(item, property))).filter((value) => !Number.isNaN(value)) : items.map((item) => Number(item)).filter((value) => !Number.isNaN(value));
    const out: Row = { Count: items.length };
    if (args.params.average) out.Average = numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null;
    if (args.params.sum) out.Sum = numbers.reduce((a, b) => a + b, 0);
    if (args.params.maximum) out.Maximum = numbers.length ? Math.max(...numbers) : null;
    if (args.params.minimum) out.Minimum = numbers.length ? Math.min(...numbers) : null;
    out.Property = property || null;
    return { flow: { type: "Microsoft.PowerShell.Commands.GenericMeasureInfo", rows: [out] } };
  }

  if (name === "format-table" || name === "format-list") {
    const args = readArgs(tokens, ["property"], ["autosize", "wrap", "hidetableheaders"]);
    const props = [...(args.params.property ?? []), ...args.positional.flat()].map(unquote);
    const columns = props.length ? props : undefined;
    return { flow, lines: render(flow, name === "format-table" ? "table" : "list", columns), done: true };
  }

  if (name === "convertto-csv") {
    const args = readArgs(tokens, [], ["notypeinformation"]);
    return { flow, lines: csvLines(rows, flow.type, !args.params.notypeinformation), done: true };
  }

  if (name === "export-csv") {
    const args = readArgs(tokens, ["path", "literalpath", "delimiter", "encoding"], ["notypeinformation", "force", "append", "noclobber"]);
    const target = paramOf(args, ["path", "literalpath"], 0)?.[0];
    if (!target) return "Export-Csv : Cannot bind argument to parameter 'Path' because it is null.";
    const path = unquote(target);
    if (rows.length === 0 && !flow.scalars) return { flow, state, lines: [], done: true };
    const absolute = normalizePath(path, ctx.cwd);
    const exists = lookup(state.fs, absolute).node;
    if (args.params.noclobber && exists) return `Export-Csv : The file '${absolute}' already exists.`;
    const content = csvLines(rows, flow.type, !args.params.notypeinformation).join("\n");
    const result = applyFs(state, { type: "fs.write", path, cwd: ctx.cwd, content, append: Boolean(args.params.append) }, ctx.now.toISOString());
    if (result.error) {
      if (result.error.code === "not-found") return `Export-Csv : Could not find a part of the path '${absolute}'.`;
      return psFsError("Export-Csv", result.error);
    }
    return { flow, state: result.state, lines: [], done: true };
  }

  if (name === "out-file") {
    const args = readArgs(tokens, ["filepath", "path", "literalpath", "encoding", "width"], ["append", "force", "noclobber"]);
    const target = paramOf(args, ["filepath", "path", "literalpath"], 0)?.[0];
    if (!target) return "Out-File : Cannot bind argument to parameter 'FilePath' because it is null.";
    const path = unquote(target);
    const absolute = normalizePath(path, ctx.cwd);
    if (args.params.noclobber && lookup(state.fs, absolute).node) return `Out-File : The file '${absolute}' already exists.`;
    // The file holds what the console would have shown, without the blank line before and after a table.
    const shown = render(flow);
    const content = shown.filter((line, index) => line !== "" || (index > 0 && index < shown.length - 1)).join("\n");
    const result = applyFs(state, { type: "fs.write", path, cwd: ctx.cwd, content, append: Boolean(args.params.append) }, ctx.now.toISOString());
    if (result.error) {
      if (result.error.code === "not-found") return `Out-File : Could not find a part of the path '${absolute}'.`;
      return psFsError("Out-File", result.error);
    }
    return { flow, state: result.state, lines: [], done: true };
  }

  if (name === "out-null") return { flow, lines: [], done: true };
  return `${label} : The term '${label}' is not supported in a pipeline here.`;
}

// ---------------------------------------------------------------- entry points

function splitCommand(stage: string) {
  const match = stage.match(/^(\S+)\s*([\s\S]*)$/);
  return match ? { name: match[1].toLowerCase(), raw: match[1], rest: match[2] } : { name: "", raw: "", rest: "" };
}

function importCsv(state: MachineState, ctx: ShellContext, rest: string): { flow: Flow } | string {
  const args = readArgs(words(rest), ["path", "literalpath", "delimiter", "header"], []);
  const target = paramOf(args, ["path", "literalpath"], 0)?.[0];
  if (!target) return "Import-Csv : Cannot bind argument to parameter 'Path' because it is null.";
  const absolute = normalizePath(unquote(target), ctx.cwd);
  const found = lookup(state.fs, absolute);
  if (!found.node) return `Import-Csv : Cannot find path '${absolute}' because it does not exist.`;
  const lines = (readContent(found.node) ?? []).filter((line) => line && !line.startsWith("#TYPE"));
  if (lines.length === 0) return { flow: { type: "System.Management.Automation.PSCustomObject", rows: [] } };
  const header = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((line): Row => {
    const cells = parseCsvLine(line);
    return Object.fromEntries(header.map((column, index) => [column, cells[index] ?? null]));
  });
  return { flow: { type: "System.Management.Automation.PSCustomObject", rows } };
}

function runFlow(state: MachineState, ctx: ShellContext, pipeline: string): { state: MachineState; flow: Flow | null; lines: string[]; printed: boolean } | string {
  const stages = splitTop(pipeline, "|");
  const first = splitCommand(stages[0]);
  let current = state;
  let flow: Flow;
  let index = 1;
  const name = ALIAS[first.name] ?? first.name;
  const variable = stages[0].match(/^\$([A-Za-z_]\w*)((?:\.[A-Za-z_]\w*)*)$/);
  if (variable) {
    const found = lookupVariable({ state, item: undefined, ctx }, variable[1]);
    const items = (Array.isArray(found) ? found : found === null ? [] : [found]) as Array<Row | PsScalar>;
    const objects = items.length > 0 && items.every((item) => typeof item === "object" && item !== null);
    flow = objects ? { type: state.psVars?.[Object.keys(state.psVars ?? {}).find((key) => key.toLowerCase() === variable[1].toLowerCase()) ?? ""]?.type ?? "System.Management.Automation.PSCustomObject", rows: items as Row[] } : { type: "scalar", rows: [], scalars: items as PsScalar[] };
  } else if (name === "import-csv") {
    const imported = importCsv(state, ctx, first.rest);
    if (typeof imported === "string") return imported;
    flow = imported.flow;
  } else if (state.auth && isAuthSource(state, stages[0])) {
    const source = authSource(state, stages[0], ctx.now.toISOString());
    if (typeof source === "string") return source;
    if (!source) return psTermError(first.raw);
    current = source.state;
    flow = { type: source.type, rows: source.rows };
  } else if (state.iis && isIisSource(state, stages[0])) {
    const source = iisSource(state, stages[0]);
    if (typeof source === "string") return source;
    flow = { type: source?.type ?? "System.Object", rows: source?.rows ?? [] };
  } else if (SOURCES.has(name) || PIPE_ONLY_SOURCES.has(name)) {
    const source = sourceRows(state, name, readArgs(words(first.rest), ["id", "driveletter", "classname", "class", "name", "property", "friendlyname", "status"], ["online", "all", "presentonly"]));
    if (typeof source === "string") return source;
    flow = { type: source.type, rows: source.rows };
  } else if (name.startsWith("$") || name.startsWith("[") || name.startsWith("'") || name.startsWith('"') || /^\d/.test(name)) {
    try {
      const value = evaluate(stages[0], { state, item: undefined, ctx });
      const list2 = (Array.isArray(value) ? value : [value]) as PsScalar[];
      flow = { type: "scalar", rows: [], scalars: list2 };
    } catch (error) {
      return (error as Error).message;
    }
  } else return psTermError(first.raw);
  let lines: string[] = [];
  let printed = false;
  for (; index < stages.length; index += 1) {
    const stage = splitCommand(stages[index]);
    const stageName = ALIAS[stage.name] ?? stage.name;
    if (!STAGES.has(stage.name) && !STAGES.has(stageName)) return psTermError(stage.raw);
    let result: StageResult | string;
    try {
      result = runStage(stageName, stage.rest, flow, current, ctx);
    } catch (error) {
      return (error as Error).message.startsWith(PIPE_LABELS[stageName] ?? "~") ? (error as Error).message : `${PIPE_LABELS[stageName] ?? stageName} : ${(error as Error).message}`;
    }
    if (typeof result === "string") return result;
    flow = result.flow;
    if (result.state) current = result.state;
    if (result.done) {
      lines = result.lines ?? [];
      printed = true;
      if (index < stages.length - 1) return psTermError(stages[index + 1].split(/\s/)[0]);
    }
  }
  return { state: current, flow, lines, printed };
}

export function isPipelineStatement(statement: string) {
  if (/^\$[A-Za-z_]\w*(\.\w+)*\s*=(?!=)/.test(statement)) return true;
  if (/^\$[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/.test(statement) && !/^\$env:/i.test(statement)) return true;
  if (/^\[math\]::/i.test(statement)) return true;
  if (hasPipe(statement)) return true;
  const first = statement.trim().split(/\s+/)[0].toLowerCase();
  return SOURCES.has(first) || first === "gcim" || first === "gwmi" || first === "export-csv";
}

export function runPipeline(state: MachineState, ctx: ShellContext, statement: string): Outcome {
  const failure = (message: string): Outcome => ({ state, lines: message.split("\n") });
  const assignment = statement.match(/^\$([A-Za-z_]\w*)\s*=(?!=)\s*([\s\S]*)$/);
  if (assignment) {
    const result = runFlow(state, ctx, assignment[2]);
    if (typeof result === "string") return failure(result);
    if (!result.flow) return { state: result.state, lines: result.lines };
    const next = structuredClone(result.state);
    const store: PsVariable = result.flow.scalars ? { type: "scalar", items: result.flow.scalars } : { type: result.flow.type, items: result.flow.rows };
    next.psVars = { ...(next.psVars ?? {}) };
    for (const key of Object.keys(next.psVars)) if (key.toLowerCase() === assignment[1].toLowerCase()) delete next.psVars[key];
    next.psVars[assignment[1]] = store;
    return { state: next, lines: result.printed ? result.lines : [] };
  }
  const member = statement.match(/^\$([A-Za-z_]\w*)((?:\.[A-Za-z_]\w*)+)$/);
  if (member) {
    try {
      const value = evaluate(statement, { state, item: undefined, ctx });
      return { state, lines: (Array.isArray(value) ? value : [value]).map((item) => text(item as PsScalar)) };
    } catch (error) {
      return failure((error as Error).message);
    }
  }
  const result = runFlow(state, ctx, statement);
  if (typeof result === "string") return failure(result);
  if (result.printed) return { state: result.state, lines: result.lines };
  if (!result.flow) return { state: result.state, lines: [] };
  return { state: result.state, lines: render(result.flow) };
}

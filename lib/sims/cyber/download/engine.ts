import { formatTable } from "../engine";
import { DOWNLOADED_HASHES, DOWNLOADED_SIZE, DOWNLOADS, FILE_NAME, FILE_PATH, SIGNING_CHAIN } from "./scenario";
import type { HashAlgorithm } from "./scenario";
import type { ChainAnswer, DownloadAction, DownloadProject, DownloadState, DownloadTool } from "./types";

const MAX_NOTE = 4000;
const MAX_CONSOLE = 200;
export const DOWNLOAD_TOOLS: DownloadTool[] = ["vendor", "console", "certificate", "site", "note"];
const ALGORITHMS: HashAlgorithm[] = ["MD5", "SHA1", "SHA256", "SHA384", "SHA512"];

export function isDownloadTool(value: string): value is DownloadTool {
  return (DOWNLOAD_TOOLS as string[]).includes(value);
}

type ConsoleResult = { lines: string[]; error?: boolean; ran?: string };

/** Split a command line on spaces, keeping quoted text together. */
export function tokenize(text: string) {
  const tokens: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) tokens.push(match[1] ?? match[2] ?? match[3]);
  return tokens;
}

/** The installer is the only file the simulation can hash or check. */
function resolvePath(value: string) {
  const text = value.trim().replace(/\//g, "\\").toLowerCase();
  const name = FILE_NAME.toLowerCase();
  return [name, `.\\${name}`, FILE_PATH.toLowerCase()].includes(text);
}

export function formatSignerCertificate() {
  const signer = SIGNING_CHAIN[0];
  return [
    "[Subject]",
    `  ${signer.subject}`,
    "",
    "[Issuer]",
    `  ${signer.issuer}`,
    "",
    "[Serial Number]",
    `  ${signer.serial.replace(/ /g, "")}`,
    "",
    "[Not Before]",
    `  ${signer.notBefore}`,
    "",
    "[Not After]",
    `  ${signer.notAfter}`,
    "",
    "[Thumbprint]",
    `  ${signer.thumbprint}`,
  ];
}

const STATUS_MESSAGE = `The contents of file ${FILE_PATH} might have been changed by an unauthorized user or process, because the hash of the file does not match the hash stored in the digital signature. The file cannot run on the specified system.`;

export function runConsole(input: string): ConsoleResult {
  const text = input.trim();
  if (!text) return { lines: [] };
  const [left, ...pipe] = text.split("|");
  const tokens = tokenize(left);
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  if (command === "help") {
    return {
      lines: [
        "Session on PROC-LBARNES, folder " + DOWNLOADS,
        "  Get-ChildItem",
        "  Get-FileHash <file> [-Algorithm SHA256]",
        "  Get-AuthenticodeSignature <file> [| Format-List Status, StatusMessage, SignerCertificate]",
        "  clear",
      ],
    };
  }
  if (command === "clear" || command === "cls") return { lines: [], ran: "clear" };

  if (["get-childitem", "dir", "ls", "gci"].includes(command)) {
    if (args.length > 0) return { lines: ["Get-ChildItem : This simulation lists the current folder only."], error: true };
    return {
      lines: [
        "",
        `    Directory: ${DOWNLOADS}`,
        "",
        ...formatTable(
          [
            { name: "Mode", numeric: false },
            { name: "LastWriteTime", numeric: false },
            { name: "Length", numeric: true },
            { name: "Name", numeric: false },
          ],
          [["-a----", "16/12/2026 09:12", String(DOWNLOADED_SIZE), FILE_NAME]],
        ).slice(1),
      ],
      ran: "dir",
    };
  }

  if (command === "get-filehash") {
    let file = "";
    let algorithm = "SHA256";
    for (let index = 0; index < args.length; index += 1) {
      const arg = args[index];
      if (arg.toLowerCase() === "-algorithm") {
        algorithm = (args[index + 1] ?? "").toUpperCase();
        index += 1;
      } else if (arg.toLowerCase() === "-path" || arg.toLowerCase() === "-literalpath") {
        file = args[index + 1] ?? "";
        index += 1;
      } else if (!arg.startsWith("-") && !file) {
        file = arg;
      } else {
        return { lines: [`Get-FileHash : A parameter cannot be found that matches parameter name '${arg.replace(/^-/, "")}'. This simulation supports -Path and -Algorithm.`], error: true };
      }
    }
    if (pipe.length) return { lines: ["Get-FileHash : Pipes are not supported after this command in the simulation."], error: true };
    if (!file) return { lines: ["Get-FileHash : Supply the file to hash, for example Get-FileHash .\\" + FILE_NAME], error: true };
    if (!ALGORITHMS.includes(algorithm as HashAlgorithm)) {
      return { lines: [`Get-FileHash : Cannot validate argument on parameter 'Algorithm'. The argument "${algorithm}" does not belong to the set "SHA1,SHA256,SHA384,SHA512,MD5" specified by the ValidateSet attribute.`], error: true };
    }
    if (!resolvePath(file)) return { lines: [`Get-FileHash : Cannot find path '${file}' because it does not exist.`], error: true };
    const hash = DOWNLOADED_HASHES[algorithm as HashAlgorithm];
    return {
      lines: formatTable(
        [
          { name: "Algorithm", numeric: false },
          { name: "Hash", numeric: false },
          { name: "Path", numeric: false },
        ],
        [[algorithm, hash, FILE_PATH]],
      ),
      ran: `hash:${algorithm}`,
    };
  }

  if (command === "get-authenticodesignature") {
    let file = "";
    for (let index = 0; index < args.length; index += 1) {
      const arg = args[index];
      if (arg.toLowerCase() === "-filepath") {
        file = args[index + 1] ?? "";
        index += 1;
      } else if (!arg.startsWith("-") && !file) {
        file = arg;
      } else {
        return { lines: [`Get-AuthenticodeSignature : A parameter cannot be found that matches parameter name '${arg.replace(/^-/, "")}'. This simulation supports -FilePath.`], error: true };
      }
    }
    if (!file) return { lines: ["Get-AuthenticodeSignature : Supply the file to check, for example Get-AuthenticodeSignature .\\" + FILE_NAME], error: true };
    if (!resolvePath(file)) return { lines: [`Get-AuthenticodeSignature : Cannot find path '${file}' because it does not exist.`], error: true };
    if (pipe.length > 1) return { lines: ["Only one pipe to Format-List is supported in this simulation."], error: true };
    if (pipe.length === 0) {
      return {
        lines: [
          "",
          `    Directory: ${DOWNLOADS}`,
          "",
          ...formatTable(
            [
              { name: "SignerCertificate", numeric: false },
              { name: "Status", numeric: false },
              { name: "Path", numeric: false },
            ],
            [[SIGNING_CHAIN[0].thumbprint, "HashMismatch", FILE_NAME]],
          ).slice(1),
        ],
        ran: "sig",
      };
    }
    const match = /^format-list\s*(.*)$/i.exec(pipe[0].trim());
    if (!match) return { lines: [`${pipe[0].trim().split(/\s+/)[0]} : The term is not supported after a pipe here. Use Format-List.`], error: true };
    const requested = match[1].trim() ? match[1].split(",").map((name) => name.trim().toLowerCase()) : ["status", "statusmessage", "signercertificate", "path"];
    const known: Record<string, { name: string; lines: string[] }> = {
      status: { name: "Status", lines: ["HashMismatch"] },
      statusmessage: { name: "StatusMessage", lines: [STATUS_MESSAGE] },
      signercertificate: { name: "SignerCertificate", lines: formatSignerCertificate() },
      path: { name: "Path", lines: [FILE_PATH] },
    };
    const unknown = requested.find((name) => !known[name]);
    if (unknown) return { lines: [`Format-List : this simulation shows Status, StatusMessage, SignerCertificate and Path, not '${unknown}'.`], error: true };
    const width = Math.max(...requested.map((name) => known[name].name.length));
    const lines: string[] = [];
    for (const name of requested) {
      const entry = known[name];
      entry.lines.forEach((line, index) => {
        lines.push(`${index === 0 ? entry.name.padEnd(width) + " : " : " ".repeat(width + 3)}${line}`.trimEnd());
      });
    }
    return { lines: ["", ...lines, ""], ran: "sig" };
  }

  return { lines: [`${tokens[0]} : The term '${tokens[0]}' is not recognized as the name of a cmdlet, function, script file, or operable program. Type help to see what this session supports.`], error: true };
}

function remember(state: DownloadState, key: string) {
  return state.ran.includes(key) ? state.ran : [...state.ran, key];
}

const CHAIN_FIELDS: Record<keyof ChainAnswer, string[] | null> = { leaf: null, intermediate: null, root: null, inDate: ["", "yes", "no"], trusted: ["", "yes", "no"] };

export function applyAction(project: DownloadProject, state: DownloadState, action: DownloadAction): DownloadState {
  switch (action.type) {
    case "tool.open":
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "console.run": {
      const input = action.input.slice(0, 300);
      if (!input.trim()) return state;
      const result = runConsole(input);
      if (result.ran === "clear") return { ...state, console: [] };
      const added = [
        { kind: "input" as const, text: input },
        ...result.lines.map((text) => ({ kind: result.error ? ("error" as const) : ("output" as const), text })),
      ];
      return { ...state, console: [...state.console, ...added].slice(-MAX_CONSOLE), ran: result.ran ? remember(state, result.ran) : state.ran };
    }
    case "console.clear":
      return { ...state, console: [] };
    case "hash.set":
      return { ...state, computedHash: action.value.slice(0, 200) };
    case "hash.verdict":
      return ["", "match", "mismatch"].includes(action.value) ? { ...state, hashVerdict: action.value } : state;
    case "sig.status":
      return ["", "Valid", "HashMismatch", "NotSigned", "UnknownError"].includes(action.value) ? { ...state, sigStatus: action.value } : state;
    case "sig.meaning":
      return ["", "safe", "changed", "unsigned", "untrusted"].includes(action.value) ? { ...state, sigMeaning: action.value } : state;
    case "chain.set": {
      const choices = CHAIN_FIELDS[action.field];
      if (choices === undefined) return state;
      if (choices && !choices.includes(action.value)) return state;
      return { ...state, chain: { ...state.chain, [action.field]: action.value.slice(0, 80) } };
    }
    case "risk.toggle": {
      if (!project.risks.some((option) => option.id === action.id)) return state;
      const tlsRisks = state.tlsRisks.includes(action.id) ? state.tlsRisks.filter((id) => id !== action.id) : [...state.tlsRisks, action.id];
      return { ...state, tlsRisks };
    }
    case "decision.set":
      return ["", "approve", "reject"].includes(action.value) ? { ...state, decision: action.value } : state;
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

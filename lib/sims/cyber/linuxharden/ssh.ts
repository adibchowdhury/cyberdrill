import type { FileId } from "./types";

/** The keywords the simulated sshd accepts. Anything else is a "Bad configuration option", as on a real server. */
const KEYWORDS: Record<string, "yesno" | "int" | "text" | "list" | "permitroot"> = {
  include: "text",
  port: "int",
  permitrootlogin: "permitroot",
  passwordauthentication: "yesno",
  pubkeyauthentication: "yesno",
  kbdinteractiveauthentication: "yesno",
  usepam: "yesno",
  x11forwarding: "yesno",
  permitemptypasswords: "yesno",
  printmotd: "yesno",
  maxauthtries: "int",
  logingracetime: "text",
  clientaliveinterval: "int",
  clientalivecountmax: "int",
  loglevel: "text",
  allowusers: "list",
  allowgroups: "list",
  acceptenv: "list",
  subsystem: "text",
  authorizedkeysfile: "list",
};

export const SSH_FILE_ORDER: { id: FileId; path: string }[] = [
  { id: "sshd_config", path: "/etc/ssh/sshd_config" },
  { id: "cloud-init", path: "/etc/ssh/sshd_config.d/50-cloud-init.conf" },
];

export type SshParse = { settings: Record<string, string>; errors: string[] };

function splitLine(raw: string) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) return null;
  const match = line.match(/^(\S+?)(?:\s*=\s*|\s+)(.*)$/);
  if (!match) return { key: line.toLowerCase(), value: "", original: line };
  return { key: match[1].toLowerCase(), value: match[2].trim(), original: match[1] };
}

/**
 * The effective configuration, as `sshd -T` computes it: the first value for a keyword wins, and an
 * Include line pulls in the drop-in files at that point in the file. Match blocks are not simulated.
 */
export function parseSsh(files: Record<FileId, string>): SshParse {
  const settings: Record<string, string> = {};
  const errors: string[] = [];
  function readFile(text: string, path: string, depth: number) {
    text.split("\n").forEach((raw, index) => {
      const parsed = splitLine(raw);
      if (!parsed) return;
      const kind = KEYWORDS[parsed.key];
      const where = `${path} line ${index + 1}`;
      if (!kind) {
        errors.push(`${where}: Bad configuration option: ${parsed.original}`);
        return;
      }
      if (parsed.key === "include") {
        if (depth < 1) readFile(files["cloud-init"], "/etc/ssh/sshd_config.d/50-cloud-init.conf", depth + 1);
        return;
      }
      if (kind === "yesno" && !/^(yes|no)$/i.test(parsed.value)) {
        errors.push(`${where}: Bad yes/no argument: ${parsed.value}`);
        return;
      }
      if (kind === "int" && !/^\d+$/.test(parsed.value)) {
        errors.push(`${where}: Bad number: ${parsed.value}`);
        return;
      }
      if (kind === "permitroot" && !/^(yes|no|prohibit-password|without-password|forced-commands-only)$/i.test(parsed.value)) {
        errors.push(`${where}: Bad PermitRootLogin argument: ${parsed.value}`);
        return;
      }
      if (kind === "list" && !parsed.value) {
        errors.push(`${where}: ${parsed.original} missing argument.`);
        return;
      }
      if (parsed.key === "acceptenv" || parsed.key === "subsystem") return;
      if (!(parsed.key in settings)) settings[parsed.key] = kind === "yesno" || kind === "permitroot" ? parsed.value.toLowerCase() : parsed.value;
    });
  }
  readFile(files.sshd_config, "/etc/ssh/sshd_config", 0);
  return { settings, errors };
}

/** Defaults of OpenSSH on Ubuntu for keywords the files leave out. */
const DEFAULTS: Record<string, string> = {
  port: "22",
  permitrootlogin: "prohibit-password",
  passwordauthentication: "yes",
  pubkeyauthentication: "yes",
  kbdinteractiveauthentication: "no",
  usepam: "yes",
  x11forwarding: "no",
  permitemptypasswords: "no",
  maxauthtries: "6",
  loglevel: "INFO",
};

export function effectiveSsh(files: Record<FileId, string>): Record<string, string> {
  return { ...DEFAULTS, ...parseSsh(files).settings };
}

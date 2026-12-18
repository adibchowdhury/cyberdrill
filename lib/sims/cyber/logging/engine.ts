import { AUDIT_CHOICES, AUDIT_SUBCATEGORIES, CHANGE_DATE, COLLECTOR, COLLECTOR_ADDRESS, EXCLUSION_CHOICES, LINUX_HOST, LINUX_RULES, LOG_SIZE_CHOICES, SYSMON_CHOICES, SYSMON_EVENTS, WINDOWS_HOST, CATEGORIES } from "./scenario";
import type { LoggingAction, LoggingProject, LoggingState, LoggingTool } from "./types";

const MAX_NOTE = 4000;
export const LOGGING_TOOLS: LoggingTool[] = ["events", "windows", "sysmon", "linux", "forward", "report"];

export function isLoggingTool(value: string): value is LoggingTool {
  return (LOGGING_TOOLS as string[]).includes(value);
}

const has = <T,>(list: { value: T }[], value: T) => list.some((item) => item.value === value);

/** Changing how a host forwards makes any earlier test result stale. */
function clearTest(state: LoggingState, host: "windows" | "linux"): LoggingState {
  if (!(host in state.tests)) return state;
  const tests = { ...state.tests };
  delete tests[host];
  return { ...state, tests };
}

export function applyAction(project: LoggingProject, state: LoggingState, action: LoggingAction): LoggingState {
  switch (action.type) {
    case "tool.open":
      if (!isLoggingTool(action.tool)) return state;
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "category.set": {
      if (!CATEGORIES.some((item) => item.id === action.category)) return state;
      const others = state.categories.filter((id) => id !== action.category);
      return { ...state, categories: action.value === true ? [...others, action.category] : others };
    }
    case "audit.set":
      if (!AUDIT_SUBCATEGORIES.some((item) => item.id === action.subcategory) || !has(AUDIT_CHOICES, action.value)) return state;
      return clearTest({ ...state, audit: { ...state.audit, [action.subcategory]: action.value } }, "windows");
    case "cmdline.set":
      return { ...state, cmdLine: action.value === true };
    case "logsize.set":
      if (!has(LOG_SIZE_CHOICES, action.bytes)) return state;
      return { ...state, securityLogBytes: action.bytes };
    case "sysmon.install":
      return { ...state, sysmonInstalled: true };
    case "sysmon.event":
      if (!SYSMON_EVENTS.some((item) => item.id === action.event) || !has(SYSMON_CHOICES, action.value)) return state;
      return { ...state, sysmon: { ...state.sysmon, [action.event]: action.value } };
    case "sysmon.exclusion":
      if (!has(EXCLUSION_CHOICES, action.value)) return state;
      return { ...state, sysmonExclusion: action.value };
    case "rule.set":
      if (!LINUX_RULES.some((item) => item.id === action.rule) || (action.value !== "on" && action.value !== "off")) return state;
      return { ...state, rules: { ...state.rules, [action.rule]: action.value } };
    case "linux.persistence":
      if (action.value !== "auditctl" && action.value !== "rules-d") return state;
      return { ...state, linuxPersistence: action.value };
    case "journal.set":
      if (action.value !== "volatile" && action.value !== "persistent") return state;
      return { ...state, journal: action.value };
    case "forward.windows":
      if (action.value !== "none" && action.value !== "agent" && action.value !== "wef") return state;
      return clearTest({ ...state, windowsForward: action.value }, "windows");
    case "forward.syslog":
      if (action.value !== "udp" && action.value !== "tcp" && action.value !== "tls") return state;
      return clearTest({ ...state, syslog: action.value }, "linux");
    case "collector.admin":
      if (action.value !== "shared" && action.value !== "separate") return state;
      return { ...state, collectorAdmin: action.value };
    case "alert.silence":
      return { ...state, silenceAlert: action.value === true };
    case "ntp.set":
      return { ...state, ntp: action.value === true };
    case "test.send":
      return { ...state, tests: { ...state.tests, [action.host]: testResult(state, action.host) } };
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/**
 * What happens when the learner sends a test event from a host. The Windows
 * test is a logon, so it only produces an event if Logon success auditing is on.
 * The Linux test is a logger message. Syslog over UDP loses datagrams during
 * the test burst in this lab, so the message does not arrive.
 */
export function testResult(state: LoggingState, host: "windows" | "linux"): "arrived" | "lost" | "no-event" {
  if (host === "windows") {
    if (state.windowsForward === "none" || state.windowsForward === "") return "lost";
    const logon = state.audit.logon;
    return logon === "success" || logon === "both" ? "arrived" : "no-event";
  }
  if (state.syslog === "") return "lost";
  return state.syslog === "udp" ? "lost" : "arrived";
}

/** The rules still loaded after the Linux host restarts. */
export function rulesAfterReboot(state: LoggingState) {
  return state.linuxPersistence === "rules-d" ? LINUX_RULES.filter((rule) => state.rules[rule.id] === "on") : [];
}

/** The Sysmon configuration XML the learner's choices would produce. */
export function sysmonConfig(state: LoggingState) {
  const tags: Record<string, string> = { process: "ProcessCreate", network: "NetworkConnect", "file-create": "FileCreate", dns: "DnsQuery", registry: "RegistryEvent", "image-load": "ImageLoad" };
  const lines = ['<Sysmon schemaversion="4.90">', "  <EventFiltering>"];
  for (const event of SYSMON_EVENTS) {
    const setting = state.sysmon[event.id];
    if (setting === "all") lines.push(`    <${tags[event.id]} onmatch="exclude" />`);
    if (setting === "filtered") lines.push(`    <${tags[event.id]} onmatch="include">`, "      <!-- narrow conditions chosen by you -->", `    </${tags[event.id]}>`);
  }
  if (state.sysmonExclusion === "update-agent") lines.push('    <!-- exclude: Image is C:\\Program Files\\NFS Updater\\nfsupd.exe -->');
  if (state.sysmonExclusion === "windows-folder") lines.push('    <!-- exclude: Image begins with C:\\Windows\\ -->');
  if (state.sysmonExclusion === "powershell") lines.push('    <!-- exclude: Image ends with powershell.exe -->');
  lines.push("  </EventFiltering>", "</Sysmon>");
  return lines.join("\n");
}

/** Sample events the configuration would record, for the learner's summary. */
export function sampleEvents(state: LoggingState) {
  const events: { source: string; text: string }[] = [];
  const on = (value: string | undefined) => value === "success" || value === "both";
  if (on(state.audit.logon)) events.push({ source: `${WINDOWS_HOST} Security`, text: `4624 ${CHANGE_DATE}T09:12:40Z An account was successfully logged on. Account: j.okafor. Logon type: 10. Source address: 10.20.8.34.` });
  if (state.audit.logon === "both") events.push({ source: `${WINDOWS_HOST} Security`, text: `4625 ${CHANGE_DATE}T09:12:31Z An account failed to log on. Account: j.okafor. Logon type: 10. Source address: 10.20.8.34.` });
  if (on(state.audit["process-creation"])) {
    events.push({ source: `${WINDOWS_HOST} Security`, text: state.cmdLine ? `4688 ${CHANGE_DATE}T09:14:02Z A new process was created. New process: C:\\Windows\\System32\\cmd.exe. Command line: cmd.exe /c whoami /groups` : `4688 ${CHANGE_DATE}T09:14:02Z A new process was created. New process: C:\\Windows\\System32\\cmd.exe. (no command line field)` });
  }
  if (state.sysmonInstalled && state.sysmon.process === "all") events.push({ source: `${WINDOWS_HOST} Sysmon`, text: `Sysmon 1 ${CHANGE_DATE}T09:14:02Z Process created. Image: cmd.exe. Parent: C:\\Windows\\Explorer.EXE. User: NFS\\j.okafor. SHA256 hash recorded.` });
  if (state.sysmonInstalled && state.sysmon.network && state.sysmon.network !== "off") events.push({ source: `${WINDOWS_HOST} Sysmon`, text: `Sysmon 3 ${CHANGE_DATE}T09:14:09Z Network connection. Image: powershell.exe. Destination: 192.0.2.44:443.` });
  if (state.linuxPersistence === "rules-d" && state.rules.passwd === "on") events.push({ source: `${LINUX_HOST} auditd`, text: `type=SYSCALL msg=audit(1797499211.482:2041): arch=c000003e syscall=257 success=yes auid=1001 uid=0 comm="vim" exe="/usr/bin/vim.basic" key="identity" (09:20:11Z on ${CHANGE_DATE}, a write to /etc/passwd)` });
  return events;
}

export const COLLECTOR_LABEL = `${COLLECTOR} (${COLLECTOR_ADDRESS})`;

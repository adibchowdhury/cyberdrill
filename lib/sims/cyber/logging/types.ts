export const LOGGING_STATE_VERSION = 1;

export type LoggingTool = "events" | "windows" | "sysmon" | "linux" | "forward" | "report";

export type AuditSetting = "" | "none" | "success" | "failure" | "both";
export type SysmonEventSetting = "" | "off" | "all" | "filtered";
export type SysmonExclusion = "none" | "windows-folder" | "powershell" | "update-agent";
export type RuleSetting = "off" | "on";
export type LinuxPersistence = "" | "auditctl" | "rules-d";
export type JournalStorage = "" | "volatile" | "persistent";
export type ForwardMethod = "" | "none" | "agent" | "wef";
export type SyslogProtocol = "" | "udp" | "tcp" | "tls";
export type CollectorAdmin = "" | "shared" | "separate";

export type LoggingState = {
  version: number;
  project: string;
  tool: LoggingTool;
  viewed: LoggingTool[];
  /** The event categories the learner chose to capture. */
  categories: string[];
  /** Advanced Audit Policy setting per subcategory on the Windows server. */
  audit: Record<string, AuditSetting>;
  /** Whether event 4688 includes the command line. */
  cmdLine: boolean;
  /** Maximum size of the Security log, in bytes. */
  securityLogBytes: number;
  /** Whether Sysmon has been installed with the learner's configuration. */
  sysmonInstalled: boolean;
  /** Setting per Sysmon event type. */
  sysmon: Record<string, SysmonEventSetting>;
  sysmonExclusion: SysmonExclusion;
  /** auditd rules the learner has added. */
  rules: Record<string, RuleSetting>;
  linuxPersistence: LinuxPersistence;
  journal: JournalStorage;
  /** Windows to collector. */
  windowsForward: ForwardMethod;
  /** Linux to collector. */
  syslog: SyslogProtocol;
  collectorAdmin: CollectorAdmin;
  silenceAlert: boolean;
  ntp: boolean;
  /** Test events the learner has sent from each host, and whether they arrived. */
  tests: Record<string, "arrived" | "lost" | "no-event">;
  note: string;
  completedAt: string | null;
};

export type LoggingAction =
  | { type: "tool.open"; tool: LoggingTool }
  | { type: "category.set"; category: string; value: boolean }
  | { type: "audit.set"; subcategory: string; value: AuditSetting }
  | { type: "cmdline.set"; value: boolean }
  | { type: "logsize.set"; bytes: number }
  | { type: "sysmon.install" }
  | { type: "sysmon.event"; event: string; value: SysmonEventSetting }
  | { type: "sysmon.exclusion"; value: SysmonExclusion }
  | { type: "rule.set"; rule: string; value: RuleSetting }
  | { type: "linux.persistence"; value: LinuxPersistence }
  | { type: "journal.set"; value: JournalStorage }
  | { type: "forward.windows"; value: ForwardMethod }
  | { type: "forward.syslog"; value: SyslogProtocol }
  | { type: "collector.admin"; value: CollectorAdmin }
  | { type: "alert.silence"; value: boolean }
  | { type: "ntp.set"; value: boolean }
  | { type: "test.send"; host: "windows" | "linux" }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type LoggingTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: LoggingState) => boolean;
};

export type LoggingProject = {
  kind: "logging";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: LoggingTask[];
  initial: () => LoggingState;
};

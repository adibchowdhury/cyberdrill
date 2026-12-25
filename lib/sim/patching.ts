import { eq, failure, firstWord, list, missingParameter, option, table, unquote } from "./cloudcmd";
import type { MachineState, PatchServer, PatchState } from "./types";

// Modern update management as an admin drives it: Windows Update for Business update rings and a feature update policy in
// Intune, the legacy WSUS policy on laptops, Azure Update Manager maintenance configurations for servers, and the update failure
// report. Connect-AzConnectedMachine is the real Azure Arc cmdlet name; everything else here stands in for an admin center
// page (none of them are Microsoft cmdlets). Only machines with state.patching use it.

export type PatchResult = { state: MachineState; lines: string[] };

export const TESTED_VERSION = "24H2";
export const PILOT = "Laptops-Pilot";
export const BROAD = "Laptops-Broad";
export const ALL_LAPTOPS = "All-Laptops";
export const LEGACY_WSUS = 31;
export const NEEDED_WINDOW_HOURS = 3;

const COMMANDS = [
  "get-updatering", "new-updatering", "remove-updatering", "get-updateringstatus", "new-featureupdatepolicy", "get-updatesourcereport",
  "remove-wsuspolicy", "get-updatemanagermachine", "connect-azconnectedmachine", "set-machinetag", "start-updateassessment",
  "get-updateassessment", "new-maintenanceconfiguration", "get-maintenanceconfiguration", "get-updatefailure", "invoke-updatefix",
];

const server = (name: string, location: PatchServer["location"], tag: string | null, patchHours: number): PatchServer => ({ name, location, arc: location === "Azure", tags: tag ? { PatchGroup: tag } : {}, patchHours });

export function defaultPatching(): PatchState {
  const failure = (device: string, code: string, cause: "disk" | "corruption" | "window", detail: string) => ({ device, code, cause, detail, fixed: false });
  return {
    groups: { [PILOT]: 10, [BROAD]: 200, [ALL_LAPTOPS]: 210 },
    rings: [],
    featurePolicies: [],
    wsusDevices: LEGACY_WSUS,
    servers: [
      server("AZ-TEST01", "Azure", "Wave1", 1), server("AZ-TEST02", "Azure", "Wave1", 1),
      ...Array.from({ length: 10 }, (_, index) => server(`AZ-APP${String(index + 1).padStart(2, "0")}`, "Azure", "Wave2", 2)),
      server("DC01", "On-premises", null, 1), server("DC02", "On-premises", null, 1), server("SRV-APP03", "On-premises", null, NEEDED_WINDOW_HOURS),
      server("SRV-FS01", "On-premises", null, 2), server("SRV-SQL01", "On-premises", null, 2), server("SRV-PRINT01", "On-premises", null, 1),
    ],
    configs: [],
    assessed: false,
    failures: [
      failure("LT-0041", "0x80070002", "disk", "Disk free 1.2 GB, pending restart from the earlier update"),
      failure("LT-0077", "0x800f0922", "corruption", "Servicing stack error, component store corruption"),
      failure("LT-0112", "0x80070002", "disk", "Disk free 0.9 GB"),
      ...Array.from({ length: 7 }, (_, index) => failure(`LT-01${20 + index}`, "0x80070002", "disk", "Disk free under 2 GB")),
      ...Array.from({ length: 3 }, (_, index) => failure(`LT-01${27 + index}`, "0x800f0922", "corruption", "Servicing stack error, component store corruption")),
      failure("SRV-APP03", "(none)", "window", "Maintenance window ended before the install finished"),
    ],
  };
}

export function isPatchingStatement(state: MachineState, statement: string) {
  return Boolean(state.patching) && COMMANDS.includes(firstWord(statement).toLowerCase());
}

const parseTag = (text: string | undefined) => {
  const [key, value] = unquote(text ?? "").split("=");
  return key && value ? { key: key.trim(), value: value.trim() } : null;
};

// The one maintenance configuration (if any) whose dynamic scope picks this server.
export function configsFor(patching: PatchState, machine: PatchServer) {
  if (!machine.arc) return [];
  return patching.configs.filter((config) => {
    const tag = parseTag(config.tag);
    return tag ? machine.tags[tag.key] === tag.value : false;
  });
}

// SRV-APP03 failed because its window ended early: it is fixed once a configuration that covers it is long enough.
export function windowFixed(patching: PatchState) {
  const machine = patching.servers.find((item) => item.name === "SRV-APP03")!;
  const configs = configsFor(patching, machine);
  return configs.length === 1 && configs[0].durationHours >= NEEDED_WINDOW_HOURS;
}

export function openFailures(patching: PatchState) {
  return patching.failures.filter((item) => (item.cause === "window" ? !windowFixed(patching) : !item.fixed));
}

export function ringStatus(patching: PatchState, group: string) {
  const total = patching.groups[group] ?? 0;
  const onWsus = Math.min(patching.wsusDevices, group === ALL_LAPTOPS ? LEGACY_WSUS : group === BROAD ? LEGACY_WSUS : 0);
  return { total, applied: total - onWsus, ignored: onWsus };
}

export function patchingStatement(state: MachineState, statement: string): PatchResult | null {
  if (!isPatchingStatement(state, statement)) return null;
  const patching = state.patching!;
  const text = statement.trim();
  const label = firstWord(text);
  const command = label.toLowerCase();
  if (/\|/.test(text)) return { state, lines: ["This pipeline is not supported here. Run the cmdlet on its own."] };
  const out = (lines: string[]): PatchResult => ({ state, lines });
  const changed = (mutate: (next: MachineState) => string[] | void): PatchResult => {
    const next = structuredClone(state);
    return { state: next, lines: mutate(next) ?? [] };
  };
  const name = unquote(option(text, "Name") ?? "");
  const group = unquote(option(text, "AssignTo") ?? "");
  const number = (key: string, fallback: number) => {
    const raw = option(text, key);
    return raw === undefined ? fallback : Number(unquote(raw));
  };

  if (command === "get-updatering") {
    if (patching.rings.length === 0) return out(["No update rings."]);
    return out(table(["Name", "AssignedTo", "QualityDeferralDays", "DeadlineDays", "GracePeriodDays"], patching.rings.map((ring) => [ring.name, ring.group, String(ring.deferralDays), String(ring.deadlineDays), String(ring.graceDays)])));
  }

  if (command === "new-updatering") {
    if (!name) return out(missingParameter("New-UpdateRing", "Name"));
    if (!group) return out(missingParameter("New-UpdateRing", "AssignTo"));
    if (!(group in patching.groups)) return out(failure("New-UpdateRing", `The group '${group}' was not found. Groups: ${Object.keys(patching.groups).join(", ")}.`));
    const deferral = number("QualityDeferralDays", 0);
    const deadline = number("DeadlineDays", 7);
    const grace = number("GracePeriodDays", 2);
    if ([deferral, deadline, grace].some((value) => !Number.isInteger(value) || value < 0)) return out(failure("New-UpdateRing", "Cannot validate argument: days must be whole numbers of 0 or more."));
    if (deferral > 30) return out(failure("New-UpdateRing", "Cannot validate argument on parameter 'QualityDeferralDays'. Quality updates can be deferred by at most 30 days."));
    if (patching.rings.some((ring) => eq(ring.name, name))) return out(failure("New-UpdateRing", `An update ring named '${name}' already exists.`));
    return changed((next) => {
      next.patching!.rings.push({ name, group: group, deferralDays: deferral, deadlineDays: deadline, graceDays: grace });
      const lines = [`Update ring '${name}' created for ${group} (${patching.groups[group]} devices): quality updates deferred ${deferral} day(s), installed and restarted by the deadline ${deadline} day(s) after they are offered, grace period ${grace} day(s).`];
      if (deadline === 0 && grace === 0) lines.push("Warning: a deadline of 0 days with no grace period restarts devices with no warning.");
      if (patching.wsusDevices > 0) lines.push(`Note: ${patching.wsusDevices} laptops still have the old WSUS policy. Run Get-UpdateSourceReport.`);
      return lines;
    });
  }

  if (command === "remove-updatering") {
    if (!patching.rings.some((ring) => eq(ring.name, name))) return out(failure("Remove-UpdateRing", `The update ring '${name}' was not found.`));
    return changed((next) => {
      next.patching!.rings = next.patching!.rings.filter((ring) => !eq(ring.name, name));
      return [`Update ring '${name}' removed.`];
    });
  }

  if (command === "get-updateringstatus") {
    if (patching.rings.length === 0) return out(["No update rings."]);
    return out(table(["Ring", "Devices", "Applied", "IgnoredBecauseOfWsusPolicy"], patching.rings.map((ring) => {
      const status = ringStatus(patching, ring.group);
      return [ring.name, String(status.total), String(status.applied), String(status.ignored)];
    })));
  }

  if (command === "new-featureupdatepolicy") {
    const version = unquote(option(text, "TargetVersion") ?? "");
    const groups = list(option(text, "AssignTo"));
    if (!name || !version || groups.length === 0) return out(missingParameter("New-FeatureUpdatePolicy", !name ? "Name" : !version ? "TargetVersion" : "AssignTo"));
    if (!/^(23H2|24H2|25H2)$/i.test(version)) return out(failure("New-FeatureUpdatePolicy", `Cannot validate argument on parameter 'TargetVersion'. The argument "${version}" does not belong to the set "23H2,24H2,25H2".`));
    const unknown = groups.find((item) => !(item in patching.groups));
    if (unknown) return out(failure("New-FeatureUpdatePolicy", `The group '${unknown}' was not found.`));
    return changed((next) => {
      next.patching!.featurePolicies.push({ name, version: version.toUpperCase(), groups });
      return [`Feature update policy '${name}' created: devices in ${groups.join(", ")} stay on Windows 11 ${version.toUpperCase()} until you change the policy.`];
    });
  }

  if (command === "get-updatesourcereport") {
    const rows = [["Windows Update for Business (cloud rings)", String(210 - patching.wsusDevices)], ["Old WSUS policy", String(patching.wsusDevices)]];
    return out([...table(["UpdateSource", "Laptops"], rows), patching.wsusDevices > 0 ? "Laptops with a WSUS server configured can ignore parts of the cloud policy. Decide one source per device." : "Every laptop takes its updates from the cloud policy."]);
  }

  if (command === "remove-wsuspolicy") {
    if (patching.wsusDevices === 0) return out(["No laptops have the old WSUS policy."]);
    return changed((next) => {
      const count = next.patching!.wsusDevices;
      next.patching!.wsusDevices = 0;
      return [`Removed the WSUS update policy from ${count} laptops. They will take the Windows Update for Business policy at their next check-in.`];
    });
  }

  if (command === "get-updatemanagermachine") {
    return out(table(["Machine", "Location", "Arc", "PatchGroup", "Configuration"], patching.servers.map((machine) => {
      const configs = configsFor(patching, machine);
      return [machine.name, machine.location, machine.arc ? "Connected" : "Not enabled", machine.tags.PatchGroup ?? "-", machine.arc ? (configs.map((config) => `${config.name} (${config.day} ${config.start})`).join("; ") || "none") : "cannot be managed"];
    })));
  }

  if (command === "connect-azconnectedmachine") {
    const names = list(option(text, "Name"));
    if (names.length === 0) return out(missingParameter("Connect-AzConnectedMachine", "Name"));
    const tagText = option(text, "Tag");
    const tag = parseTag(tagText);
    if (tagText !== undefined && !tag) return out(failure("Connect-AzConnectedMachine", "The tag must look like Key=Value, for example PatchGroup=Wave2."));
    const unknown = names.find((item) => !patching.servers.some((machine) => eq(machine.name, item)));
    if (unknown) return out(failure("Connect-AzConnectedMachine", `The server '${unknown}' was not found.`));
    const azure = names.find((item) => patching.servers.find((machine) => eq(machine.name, item))!.location === "Azure");
    if (azure) return out(failure("Connect-AzConnectedMachine", `${azure} is an Azure virtual machine. Azure Arc is for servers outside Azure.`));
    return changed((next) => {
      for (const item of names) {
        const machine = next.patching!.servers.find((entry) => eq(entry.name, item))!;
        machine.arc = true;
        if (tag) machine.tags[tag.key] = tag.value;
      }
      return names.map((item) => `${item} connected to Azure Arc${tag ? ` with tag ${tag.key}=${tag.value}` : " (no PatchGroup tag, so no maintenance configuration will pick it up)"}.`);
    });
  }

  if (command === "set-machinetag") {
    const tag = parseTag(option(text, "Tag"));
    if (!name || !tag) return out(missingParameter("Set-MachineTag", !name ? "Name" : "Tag"));
    const machine = patching.servers.find((entry) => eq(entry.name, name));
    if (!machine) return out(failure("Set-MachineTag", `The server '${name}' was not found.`));
    return changed((next) => {
      next.patching!.servers.find((entry) => eq(entry.name, name))!.tags[tag.key] = tag.value;
      return [`${machine.name}: tag ${tag.key}=${tag.value} set.`];
    });
  }

  if (command === "start-updateassessment") {
    const unmanaged = patching.servers.filter((machine) => !machine.arc);
    return changed((next) => {
      next.patching!.assessed = true;
      return [`Assessment started for ${patching.servers.length - unmanaged.length} servers.`, ...(unmanaged.length ? [`Skipped ${unmanaged.length} servers that are not connected to Azure Arc: ${unmanaged.map((machine) => machine.name).join(", ")}.`] : [])];
    });
  }

  if (command === "get-updateassessment") {
    if (!patching.assessed) return out(["No assessment has run yet. Run Start-UpdateAssessment first."]);
    return out(table(["Machine", "CriticalAndSecurityMissing", "EstimatedInstallHours"], patching.servers.filter((machine) => machine.arc).map((machine) => [machine.name, String(2 + (machine.patchHours % 3)), String(machine.patchHours)])));
  }

  if (command === "new-maintenanceconfiguration") {
    const tagText = option(text, "Tag");
    const tag = parseTag(tagText);
    const day = unquote(option(text, "StartDay") ?? "");
    const start = unquote(option(text, "StartTime") ?? "");
    const hours = number("DurationHours", Number.NaN);
    if (!name || !tag || !day || !start || Number.isNaN(hours)) return out(missingParameter("New-MaintenanceConfiguration", !name ? "Name" : !tag ? "Tag" : !day ? "StartDay" : !start ? "StartTime" : "DurationHours"));
    if (!/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(day)) return out(failure("New-MaintenanceConfiguration", `Cannot validate argument on parameter 'StartDay'. "${day}" is not a day of the week.`));
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(start)) return out(failure("New-MaintenanceConfiguration", "Cannot validate argument on parameter 'StartTime'. Use 24-hour HH:mm."));
    if (hours < 1 || hours > 6) return out(failure("New-MaintenanceConfiguration", "Cannot validate argument on parameter 'DurationHours'. A maintenance window is 1 to 6 hours here."));
    if (!patching.assessed) return out(failure("New-MaintenanceConfiguration", "Run Start-UpdateAssessment and read Get-UpdateAssessment before scheduling installs: assessment first, installation second."));
    const classifications = list(option(text, "Classification"));
    const reboot = unquote(option(text, "RebootSetting") ?? "IfRequired");
    if (patching.configs.some((config) => eq(config.name, name))) return out(failure("New-MaintenanceConfiguration", `A maintenance configuration named '${name}' already exists.`));
    return changed((next) => {
      const dayName = day[0].toUpperCase() + day.slice(1).toLowerCase();
      next.patching!.configs.push({ name, tag: `${tag.key}=${tag.value}`, day: dayName, start, durationHours: hours, classifications: classifications.length ? classifications : ["Critical", "Security"], reboot });
      const picked = next.patching!.servers.filter((machine) => machine.arc && machine.tags[tag.key] === tag.value).map((machine) => machine.name);
      return [`Maintenance configuration '${name}' created: ${dayName} ${start}, ${hours} hour window, dynamic scope ${tag.key}=${tag.value}.`, picked.length ? `Servers picked up: ${picked.join(", ")}.` : "No servers match that scope yet."];
    });
  }

  if (command === "get-maintenanceconfiguration") {
    if (patching.configs.length === 0) return out(["No maintenance configurations."]);
    return out(table(["Name", "Scope", "Window", "Hours", "Reboot"], patching.configs.map((config) => [config.name, config.tag, `${config.day} ${config.start}`, String(config.durationHours), config.reboot])));
  }

  if (command === "get-updatefailure") {
    const open = openFailures(patching);
    return out(open.length === 0 ? ["No failed updates. Every device that failed last month has been fixed."] : table(["Device", "Error", "Detail"], open.map((item) => [item.device, item.code, item.detail])));
  }

  // Invoke-UpdateFix
  const fix = unquote(option(text, "Fix") ?? "");
  const device = unquote(option(text, "Device") ?? "");
  const code = unquote(option(text, "ErrorCode") ?? "");
  if (!fix || (!device && !code)) return out(missingParameter("Invoke-UpdateFix", !fix ? "Fix" : "Device or ErrorCode"));
  if (!/^(freediskspace|restart|dism|sfc|retry)$/i.test(fix)) return out(failure("Invoke-UpdateFix", `Cannot validate argument on parameter 'Fix'. The argument "${fix}" does not belong to the set "FreeDiskSpace,Restart,DISM,SFC,Retry".`));
  const targets = patching.failures.filter((item) => item.cause !== "window" && !item.fixed && (device ? eq(item.device, device) : item.code.toLowerCase() === code.toLowerCase()));
  if (targets.length === 0) {
    const server = patching.failures.find((item) => item.cause === "window" && eq(item.device, device));
    if (server) return out(failure("Invoke-UpdateFix", `${server.device} is a server: its install ran out of maintenance window. Check the maintenance configuration, not the device.`));
    return out(failure("Invoke-UpdateFix", "No failed device matched, or it is already fixed."));
  }
  const kind = fix.toLowerCase();
  return changed((next) => {
    const lines: string[] = [];
    for (const target of targets) {
      const entry = next.patching!.failures.find((item) => item.device === target.device)!;
      const works = (entry.cause === "disk" && kind === "freediskspace") || (entry.cause === "corruption" && kind === "dism");
      if (works) {
        entry.fixed = true;
        lines.push(`${entry.device}: ${kind === "dism" ? "DISM /RestoreHealth repaired the component store" : "disk space freed and the pending restart cleared"}. The update installed.`);
      } else {
        lines.push(`${entry.device}: ${kind === "retry" ? "retried" : "applied " + fix}, but the update failed again with ${entry.code}. ${entry.cause === "disk" ? "Disk space is still low." : "The component store is still damaged."}`);
      }
    }
    return lines;
  });
}

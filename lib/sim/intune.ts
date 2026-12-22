import { child } from "./machines/file-server";
import { lookup } from "./fs";
import { eq, failure, firstWord, hasSwitch, list, missingParameter, notRecognized, option, table, unquote } from "./cloudcmd";
import type { IntuneDevice, IntuneState, MachineState } from "./types";

// Microsoft Intune, as the admin center and Entra ID would show it, driven from PowerShell. None of the cmdlets below are
// Microsoft cmdlets: they stand in for the Intune admin center pages and the Entra admin center (the real tools are
// web consoles and Microsoft Graph). IntuneWinAppUtil.exe is the real Win32 Content Prep Tool name and switches.
// Only machines with state.intune use it.

export type IntuneResult = { state: MachineState; lines: string[] };

export const PILOT_GROUP = "Pilot-IT";
export const ROLLOUT_GROUP = "Sales-Finance-Laptops";
export const ALL_DEVICES = "All-Devices";
export const EMERGENCY_GROUP = "Emergency-Access";
export const LOST_DEVICE = "TARA-LT01";
export const LOST_USER = "tara.lee@harborline.com";
export const VPN_PRODUCT_CODE = "{8A3F5C21-7B4E-4D19-9C60-2E5A1B7F3D84}";
export const HASH_FILE = "C:\\Rollout\\hardware-hashes.csv";
export const NEW_LAPTOPS = 40;

const COMMANDS = [
  "get-intunegroup", "set-intuneautoenrollment", "import-autopilotdevice", "new-autopilotprofile", "get-intunedevice",
  "new-intuneconfigprofile", "get-intuneprofilestatus", "new-intunecompliancepolicy", "get-intunecompliancestate",
  "new-conditionalaccesspolicy", "set-conditionalaccesspolicy", "get-conditionalaccesspolicy", "get-conditionalaccessreport",
  "intunewinapputil.exe", ".\\intunewinapputil.exe", "new-intunewin32app", "get-intuneappstatus", "invoke-intunedeviceaction",
  "remove-intunedevice", "remove-intuneconfigprofile", "disable-entrauser", "revoke-entrausersession", "get-entrauser",
];

export function defaultIntune(): IntuneState {
  const pilot: IntuneDevice[] = [1, 2, 3, 4, 5].map((index) => ({ name: `IT-LT0${index}`, user: `it.staff${index}@harborline.com`, encrypted: true, secureBoot: true, build: 26100, lastCheckIn: "today", actions: [] }));
  const lost: IntuneDevice = { name: LOST_DEVICE, user: LOST_USER, encrypted: true, secureBoot: true, build: 26100, lastCheckIn: "2 days ago", actions: [] };
  return {
    groups: [
      { name: PILOT_GROUP, kind: "Device", members: pilot.map((device) => device.name) },
      { name: ROLLOUT_GROUP, kind: "Device", members: [LOST_DEVICE] },
      { name: ALL_DEVICES, kind: "Device", members: [...pilot.map((device) => device.name), LOST_DEVICE] },
      { name: "Sales-Users", kind: "User", members: [LOST_USER] },
      { name: EMERGENCY_GROUP, kind: "User", members: ["breakglass1@harborline.onmicrosoft.com"] },
    ],
    autoEnroll: "None",
    autopilotImported: 0,
    autopilotProfiles: [],
    devices: [...pilot, lost],
    deletedDevices: [],
    profiles: [],
    compliance: [],
    access: [],
    apps: [],
    users: [{ upn: LOST_USER, name: "Tara Lee", enabled: true, sessionsRevoked: false }],
  };
}

export function isIntuneStatement(state: MachineState, statement: string) {
  return Boolean(state.intune) && COMMANDS.includes(firstWord(statement).toLowerCase());
}

const SETTINGS: Record<string, { label: string; allowed: (value: string) => boolean }> = {
  bitlocker: { label: "BitLocker", allowed: (value) => /^(on|off)$/i.test(value) },
  firewall: { label: "Firewall", allowed: (value) => /^(on|off)$/i.test(value) },
  screenlockminutes: { label: "ScreenLockMinutes", allowed: (value) => /^\d{1,3}$/.test(value) },
};

const groupOf = (intune: IntuneState, name: string) => intune.groups.find((group) => eq(group.name, name));
const membersOf = (intune: IntuneState, names: string[]) => new Set(names.flatMap((name) => groupOf(intune, name)?.members ?? []));

// What a device really has: the original hardware state, plus BitLocker once a profile that turns it on reaches it.
function effective(intune: IntuneState, device: IntuneDevice) {
  const turnedOn = intune.profiles.some((profile) => /^on$/i.test(profile.settings.BitLocker ?? "") && membersOf(intune, profile.assignedTo).has(device.name));
  return { ...device, encrypted: device.encrypted || turnedOn };
}

// Settings two profiles set differently for the same device.
export function conflictsOn(intune: IntuneState, device: string) {
  const reaching = intune.profiles.filter((profile) => membersOf(intune, profile.assignedTo).has(device));
  const found: string[] = [];
  for (const profile of reaching) {
    for (const [key, value] of Object.entries(profile.settings)) {
      if (reaching.some((other) => other !== profile && other.settings[key] !== undefined && other.settings[key].toLowerCase() !== value.toLowerCase())) found.push(key);
    }
  }
  return [...new Set(found)];
}

export function complianceOf(intune: IntuneState, device: IntuneDevice) {
  const real = effective(intune, device);
  const policies = intune.compliance.filter((policy) => membersOf(intune, policy.assignedTo).has(device.name));
  if (policies.length === 0) return { state: "Not evaluated", failed: [] as string[], grace: false };
  const failed: string[] = [];
  for (const policy of policies) {
    if (policy.bitlocker && !real.encrypted) failed.push("BitLocker");
    if (policy.secureBoot && !real.secureBoot) failed.push("SecureBoot");
    if (real.build < policy.minBuild) failed.push("MinimumOSBuild");
  }
  if (failed.length === 0) return { state: "Compliant", failed, grace: false };
  const grace = policies.every((policy) => policy.graceDays > 0);
  return { state: grace ? "InGracePeriod" : "Noncompliant", failed: [...new Set(failed)], grace };
}

function enrollNewLaptops(next: MachineState) {
  const intune = next.intune!;
  const group = groupOf(intune, ROLLOUT_GROUP)!;
  const profile = intune.autopilotProfiles.some((item) => eq(item.group, ROLLOUT_GROUP));
  if (!profile || intune.autopilotImported < NEW_LAPTOPS) return;
  for (let index = 1; index <= NEW_LAPTOPS; index += 1) {
    const name = `SF-LT${String(index).padStart(2, "0")}`;
    if (intune.devices.some((device) => device.name === name) || intune.deletedDevices.includes(name)) continue;
    intune.devices.push({ name, user: `user${index}@harborline.com`, encrypted: false, secureBoot: true, build: 26100, lastCheckIn: "today", actions: [] });
    group.members.push(name);
    groupOf(intune, ALL_DEVICES)!.members.push(name);
  }
}

export function appStatus(intune: IntuneState, appName: string) {
  const app = intune.apps.find((item) => eq(item.name, appName));
  if (!app) return [];
  const targets = [...membersOf(intune, app.assignedTo)];
  const installOk = /^msiexec(\.exe)?\s+\/i\s+"?setup\.msi"?(\s+\S+)*?\s+\/(qn|quiet)\b/i.test(app.install.trim());
  const detects = app.detection === "MsiProductCode" && app.productCode.toUpperCase() === VPN_PRODUCT_CODE;
  return targets.map((device) => ({ device, status: !installOk ? "Failed" : !detects ? "Failed" : "Installed", reason: !installOk ? "The install command did not run the installer silently as System. Use msiexec with /i and /qn." : !detects ? "The installer ran, but the detection rule did not find the product, so Intune reports the install as failed." : "" }));
}

const NOT_FOUND = (label: string, kind: string, name: string) => failure(label, `${kind} '${name}' was not found.`);

export function intuneStatement(state: MachineState, statement: string): IntuneResult | null {
  if (!isIntuneStatement(state, statement)) return null;
  const text = statement.trim();
  const label = firstWord(text);
  const command = label.toLowerCase().replace(/^\.\\/, "");
  if (/\|/.test(text)) return { state, lines: ["This pipeline is not supported here. Run the cmdlet on its own."] };
  const intune = state.intune!;
  const out = (lines: string[]): IntuneResult => ({ state, lines });
  const changed = (mutate: (next: MachineState) => string[] | void): IntuneResult => {
    const next = structuredClone(state);
    const lines = mutate(next) ?? [];
    return { state: next, lines };
  };
  const name = unquote(option(text, "Name") ?? "");
  const assignedTo = list(option(text, "AssignTo"));

  const knownGroups = (names: string[], cmd: string): string[] | null => {
    const unknown = names.find((group) => !groupOf(intune, group));
    return unknown ? NOT_FOUND(cmd, "The group", unknown) : null;
  };

  if (command === "get-intunegroup") {
    return out(table(["Group", "Type", "Members"], intune.groups.map((group) => [group.name, group.kind, String(group.members.length)])));
  }

  if (command === "get-intunedevice") {
    const only = option(text, "Name");
    const rows = intune.devices.filter((device) => !only || eq(device.name, unquote(only)));
    if (rows.length === 0) return out(only ? NOT_FOUND("Get-IntuneDevice", "The device", unquote(only)) : ["No managed devices."]);
    return out(table(["Device", "User", "Compliance", "LastCheckIn", "PendingAction"], rows.map((device) => {
      const pending = device.actions.filter((item) => item.status === "Pending").map((item) => item.action).join(",");
      return [device.name, device.user, complianceOf(intune, device).state, device.lastCheckIn, pending || "-"];
    })));
  }

  if (command === "set-intuneautoenrollment") {
    const scope = option(text, "Scope");
    if (!scope || !/^(none|pilot|all)$/i.test(unquote(scope))) return out(failure("Set-IntuneAutoEnrollment", "Cannot validate argument on parameter 'Scope'. The argument does not belong to the set \"None,Pilot,All\"."));
    return changed((next) => {
      const value = unquote(scope).toLowerCase();
      next.intune!.autoEnroll = value === "none" ? "None" : value === "pilot" ? "Pilot" : "All";
      return [`Automatic MDM enrollment scope: ${next.intune!.autoEnroll}${value === "pilot" ? ` (${PILOT_GROUP})` : ""}.`];
    });
  }

  if (command === "import-autopilotdevice") {
    const path = unquote(option(text, "CsvPath") ?? "");
    if (!path) return out(missingParameter("Import-AutopilotDevice", "CsvPath"));
    const found = lookup(state.fs, path).node;
    if (!found || found.type !== "file") return out(failure("Import-AutopilotDevice", `Cannot find path '${path}' because it does not exist.`));
    if (intune.autopilotImported >= NEW_LAPTOPS) return out(["All hardware hashes in this file are already registered."]);
    return changed((next) => {
      next.intune!.autopilotImported = NEW_LAPTOPS;
      enrollNewLaptops(next);
      return [`Registered ${NEW_LAPTOPS} devices with Windows Autopilot from ${path}.`, "Devices need a deployment profile assigned to their group before first start."];
    });
  }

  if (command === "new-autopilotprofile") {
    const group = unquote(option(text, "GroupName") ?? "");
    if (!name) return out(missingParameter("New-AutopilotProfile", "Name"));
    if (!group) return out(missingParameter("New-AutopilotProfile", "GroupName"));
    const bad = knownGroups([group], "New-AutopilotProfile");
    if (bad) return out(bad);
    return changed((next) => {
      next.intune!.autopilotProfiles.push({ name, group: groupOf(next.intune!, group)!.name });
      enrollNewLaptops(next);
      const count = next.intune!.devices.filter((device) => device.name.startsWith("SF-LT")).length;
      return [`Autopilot deployment profile '${name}' (user-driven, Microsoft Entra join) assigned to ${group}.`, count > 0 ? `${count} registered devices will be ready after the user signs in with the work account.` : "No registered devices are in that group yet."];
    });
  }

  if (command === "new-intuneconfigprofile") {
    if (!name) return out(missingParameter("New-IntuneConfigProfile", "Name"));
    const settingTexts = list(option(text, "Setting"));
    if (settingTexts.length === 0 || assignedTo.length === 0) return out(missingParameter("New-IntuneConfigProfile", settingTexts.length === 0 ? "Setting" : "AssignTo"));
    const settings: Record<string, string> = {};
    for (const entry of settingTexts) {
      const [key, value = ""] = entry.split("=");
      const known = SETTINGS[key.toLowerCase().trim()];
      if (!known) return out(failure("New-IntuneConfigProfile", `The setting '${key}' is not in the settings catalog. Available here: BitLocker, Firewall, ScreenLockMinutes.`));
      if (!known.allowed(value.trim())) return out(failure("New-IntuneConfigProfile", `The value '${value}' is not valid for ${known.label}.`));
      settings[known.label] = value.trim();
    }
    const bad = knownGroups(assignedTo, "New-IntuneConfigProfile");
    if (bad) return out(bad);
    return changed((next) => {
      next.intune!.profiles.push({ name, settings, assignedTo: assignedTo.map((group) => groupOf(next.intune!, group)!.name), statusRead: false });
      const members = membersOf(next.intune!, assignedTo).size;
      const users = assignedTo.some((group) => groupOf(next.intune!, group)?.kind === "User");
      return [`Configuration profile '${name}' created (settings catalog) and assigned to ${assignedTo.join(", ")}.`, users ? "Note: this group holds users, so these device settings follow each user to every device they sign in to." : `${members} devices will receive it at their next check-in. Run Get-IntuneProfileStatus -Name '${name}' to see what applied.`];
    });
  }

  if (command === "remove-intuneconfigprofile") {
    if (!name) return out(missingParameter("Remove-IntuneConfigProfile", "Name"));
    if (!intune.profiles.some((item) => eq(item.name, name))) return out(NOT_FOUND("Remove-IntuneConfigProfile", "The profile", name));
    return changed((next) => {
      next.intune!.profiles = next.intune!.profiles.filter((item) => !eq(item.name, name));
      return [`Configuration profile '${name}' removed. Its settings are no longer enforced on the devices it was assigned to.`];
    });
  }

  if (command === "get-intuneprofilestatus") {
    const profile = intune.profiles.find((item) => eq(item.name, name));
    if (!name) return out(missingParameter("Get-IntuneProfileStatus", "Name"));
    if (!profile) return out(NOT_FOUND("Get-IntuneProfileStatus", "The profile", name));
    const members = [...membersOf(intune, profile.assignedTo)];
    const rows = members.map((device) => {
      const clash = conflictsOn(intune, device);
      return [device, clash.length ? "Conflict" : "Succeeded", clash.length ? clash.join(",") : "-"];
    });
    const next = structuredClone(state);
    next.intune!.profiles.find((item) => eq(item.name, name))!.statusRead = true;
    return { state: next, lines: rows.length === 0 ? ["The profile is not assigned to any device."] : table(["Device", "Status", "ConflictingSettings"], rows) };
  }

  if (command === "new-intunecompliancepolicy") {
    if (!name) return out(missingParameter("New-IntuneCompliancePolicy", "Name"));
    if (assignedTo.length === 0) return out(missingParameter("New-IntuneCompliancePolicy", "AssignTo"));
    const bad = knownGroups(assignedTo, "New-IntuneCompliancePolicy");
    if (bad) return out(bad);
    const minBuild = Number(unquote(option(text, "MinimumOSBuild") ?? "0")) || 0;
    const graceDays = Number(unquote(option(text, "GraceDays") ?? "0")) || 0;
    return changed((next) => {
      next.intune!.compliance.push({ name, bitlocker: hasSwitch(text, "RequireBitLocker"), secureBoot: hasSwitch(text, "RequireSecureBoot"), minBuild, graceDays, assignedTo: assignedTo.map((group) => groupOf(next.intune!, group)!.name) });
      return [`Compliance policy '${name}' created and assigned to ${assignedTo.join(", ")}.`, graceDays > 0 ? `Noncompliant devices get ${graceDays} day(s) to fix the problem and an email.` : "Noncompliant devices are marked noncompliant immediately: there is no grace period.", "Devices report their state at the next check-in. Run Get-IntuneComplianceState to read it."];
    });
  }

  if (command === "get-intunecompliancestate") {
    const rows = intune.devices.map((device) => {
      const result = complianceOf(intune, device);
      return [device.name, result.state, result.failed.join(",") || "-"];
    });
    return out(table(["Device", "State", "FailedSettings"], rows));
  }

  if (command === "new-conditionalaccesspolicy") {
    if (!name) return out(missingParameter("New-ConditionalAccessPolicy", "Name"));
    const stateText = unquote(option(text, "State") ?? "Off");
    if (!/^(off|reportonly|on)$/i.test(stateText)) return out(failure("New-ConditionalAccessPolicy", `Cannot validate argument on parameter 'State'. The argument "${stateText}" does not belong to the set "Off,ReportOnly,On".`));
    const exclude = list(option(text, "ExcludeGroup"));
    const bad = knownGroups(exclude, "New-ConditionalAccessPolicy");
    if (bad) return out(bad);
    return changed((next) => {
      const value = /^on$/i.test(stateText) ? "On" : /^reportonly$/i.test(stateText) ? "ReportOnly" : "Off";
      next.intune!.access.push({ name, requireCompliant: hasSwitch(text, "RequireCompliantDevice"), state: value, exclude: exclude.map((group) => groupOf(next.intune!, group)!.name), wasReportOnly: value === "ReportOnly", hadCompliance: next.intune!.compliance.length > 0 });
      return [`Conditional Access policy '${name}' created. State: ${value}. Grant control: ${hasSwitch(text, "RequireCompliantDevice") ? "require device to be marked compliant" : "none"}. Excluded: ${exclude.join(", ") || "none"}.`];
    });
  }

  if (command === "set-conditionalaccesspolicy") {
    const policy = intune.access.find((item) => eq(item.name, name));
    if (!name) return out(missingParameter("Set-ConditionalAccessPolicy", "Name"));
    if (!policy) return out(NOT_FOUND("Set-ConditionalAccessPolicy", "The policy", name));
    const stateText = unquote(option(text, "State") ?? "");
    if (!/^(off|reportonly|on)$/i.test(stateText)) return out(failure("Set-ConditionalAccessPolicy", "Cannot validate argument on parameter 'State'. The argument does not belong to the set \"Off,ReportOnly,On\"."));
    return changed((next) => {
      const target = next.intune!.access.find((item) => eq(item.name, name))!;
      const value = /^on$/i.test(stateText) ? "On" : /^reportonly$/i.test(stateText) ? "ReportOnly" : "Off";
      if (value === "On") target.hadCompliance = next.intune!.compliance.length > 0;
      if (value === "ReportOnly") target.wasReportOnly = true;
      target.state = value;
      return [`Conditional Access policy '${name}' state changed to ${value}.`];
    });
  }

  if (command === "get-conditionalaccesspolicy") {
    return out(intune.access.length === 0 ? ["No Conditional Access policies."] : table(["Name", "State", "RequireCompliantDevice", "Excluded"], intune.access.map((item) => [item.name, item.state, String(item.requireCompliant), item.exclude.join(",") || "-"])));
  }

  if (command === "get-conditionalaccessreport") {
    const policy = intune.access.find((item) => eq(item.name, name));
    if (!policy) return out(name ? NOT_FOUND("Get-ConditionalAccessReport", "The policy", name) : missingParameter("Get-ConditionalAccessReport", "Name"));
    const results = intune.devices.map((device) => ({ device, result: complianceOf(intune, device) }));
    const blocked = results.filter((item) => item.result.state === "Noncompliant");
    const grace = results.filter((item) => item.result.state === "InGracePeriod");
    return out(["", `Policy: ${policy.name} (${policy.state})`, `Devices that would be blocked: ${blocked.length}${blocked.length ? ` (${blocked.slice(0, 5).map((item) => item.device.name).join(", ")}${blocked.length > 5 ? ", ..." : ""})` : ""}`, `Devices in the grace period (still allowed): ${grace.length}`, `Compliant devices: ${results.filter((item) => item.result.state === "Compliant").length}`, ""]);
  }

  if (command === "intunewinapputil.exe") {
    const source = unquote(option(text, "c") ?? "");
    const setup = unquote(option(text, "s") ?? "");
    const output = unquote(option(text, "o") ?? "");
    if (!source || !setup || !output) return out(["Usage: IntuneWinAppUtil.exe -c <source_folder> -s <setup_file> -o <output_folder>"]);
    const folder = lookup(state.fs, source).node;
    if (!folder || folder.type !== "directory") return out([`Error: the source folder '${source}' was not found.`]);
    if (!lookup(state.fs, `${source}\\${setup}`).node) return out([`Error: the setup file '${setup}' was not found in '${source}'.`]);
    const outFolder = lookup(state.fs, output).node;
    if (!outFolder || outFolder.type !== "directory") return out([`Error: the output folder '${output}' was not found.`]);
    return changed((next) => {
      const parent = lookup(next.fs, output).node!;
      const target = `${output.replace(/\\$/, "")}\\${setup.replace(/\.[^.]+$/, "")}.intunewin`;
      if (!lookup(next.fs, target).node) child(next, parent, target, "file", { content: `INTUNEWIN package of ${setup}` });
      return ["INFO   Validating parameters", "INFO   Compressing the source folder to the package", "INFO   Encrypting the package", `INFO   The package was created: ${target}`];
    });
  }

  if (command === "new-intunewin32app") {
    const pkg = unquote(option(text, "PackagePath") ?? "");
    if (!name) return out(missingParameter("New-IntuneWin32App", "Name"));
    if (!pkg) return out(missingParameter("New-IntuneWin32App", "PackagePath"));
    if (!/\.intunewin$/i.test(pkg) || !lookup(state.fs, pkg).node) return out(failure("New-IntuneWin32App", `The package '${pkg}' was not found. Package the installer with IntuneWinAppUtil.exe first.`));
    const install = unquote(option(text, "InstallCommand") ?? "");
    if (!install) return out(missingParameter("New-IntuneWin32App", "InstallCommand"));
    const detection = unquote(option(text, "DetectionRule") ?? "");
    if (detection && !/^(msiproductcode|file|registry)$/i.test(detection)) return out(failure("New-IntuneWin32App", "Cannot validate argument on parameter 'DetectionRule'. The argument does not belong to the set \"MsiProductCode,File,Registry\"."));
    const intent = unquote(option(text, "Intent") ?? "Required");
    if (!/^(required|available|uninstall)$/i.test(intent)) return out(failure("New-IntuneWin32App", "Cannot validate argument on parameter 'Intent'. The argument does not belong to the set \"Required,Available,Uninstall\"."));
    const bad = knownGroups(assignedTo, "New-IntuneWin32App");
    if (bad) return out(bad);
    return changed((next) => {
      next.intune!.apps.push({
        name,
        package: pkg,
        install,
        uninstall: unquote(option(text, "UninstallCommand") ?? ""),
        detection: /^msiproductcode$/i.test(detection) ? "MsiProductCode" : detection || "None",
        productCode: unquote(option(text, "ProductCode") ?? ""),
        intent: intent[0].toUpperCase() + intent.slice(1).toLowerCase(),
        assignedTo: assignedTo.map((group) => groupOf(next.intune!, group)!.name),
      });
      const lines = [`Win32 app '${name}' added. Install command: ${install}`];
      if (!detection) lines.push("Warning: no detection rule. Intune cannot tell whether the app is installed.");
      if (assignedTo.length === 0) lines.push("The app is not assigned yet.");
      else lines.push(`Assigned as ${intent} to ${assignedTo.join(", ")}. Run Get-IntuneAppStatus -Name '${name}' to see the installs.`);
      return lines;
    });
  }

  if (command === "get-intuneappstatus") {
    if (!name) return out(missingParameter("Get-IntuneAppStatus", "Name"));
    if (!intune.apps.some((item) => eq(item.name, name))) return out(NOT_FOUND("Get-IntuneAppStatus", "The app", name));
    const rows = appStatus(intune, name);
    if (rows.length === 0) return out(["The app is not assigned to any device."]);
    const lines = table(["Device", "InstallState"], rows.map((row) => [row.device, row.status]));
    const reason = rows.find((row) => row.reason)?.reason;
    return out(reason ? [...lines, `Reason: ${reason}`, ""] : lines);
  }

  if (command === "invoke-intunedeviceaction") {
    const deviceName = unquote(option(text, "DeviceName") ?? "");
    const action = unquote(option(text, "Action") ?? "");
    if (!deviceName) return out(missingParameter("Invoke-IntuneDeviceAction", "DeviceName"));
    if (!/^(sync|remotelock|wipe|retire|rotatebitlockerkeys)$/i.test(action)) return out(failure("Invoke-IntuneDeviceAction", "Cannot validate argument on parameter 'Action'. The argument does not belong to the set \"Sync,RemoteLock,Wipe,Retire,RotateBitLockerKeys\"."));
    const device = intune.devices.find((item) => eq(item.name, deviceName));
    if (!device) return out(NOT_FOUND("Invoke-IntuneDeviceAction", "The device", deviceName));
    const canonical = ["Sync", "RemoteLock", "Wipe", "Retire", "RotateBitLockerKeys"].find((item) => eq(item, action))!;
    return changed((next) => {
      const target = next.intune!.devices.find((item) => item.name === device.name)!;
      const offline = target.lastCheckIn !== "today";
      target.actions.push({ action: canonical, status: offline ? "Pending" : "Complete" });
      return [offline ? `${canonical} sent to ${target.name}. Status: Pending. It runs the next time the device connects to the internet.` : `${canonical} completed on ${target.name}.`, ...(canonical === "Wipe" ? ["A wipe deletes everything on the device. Disable the user's sign-in and revoke their sessions too, in case it never reconnects."] : canonical === "Retire" ? ["A retire removes company data, apps and policies and leaves personal data."] : [])];
    });
  }

  if (command === "remove-intunedevice") {
    const deviceName = unquote(option(text, "DeviceName") ?? "");
    if (!deviceName) return out(missingParameter("Remove-IntuneDevice", "DeviceName"));
    if (!intune.devices.some((item) => eq(item.name, deviceName))) return out(NOT_FOUND("Remove-IntuneDevice", "The device", deviceName));
    return changed((next) => {
      const gone = next.intune!.devices.find((item) => eq(item.name, deviceName))!;
      next.intune!.devices = next.intune!.devices.filter((item) => item !== gone);
      next.intune!.deletedDevices.push(gone.name);
      for (const group of next.intune!.groups) group.members = group.members.filter((member) => member !== gone.name);
      return [`Device ${gone.name} deleted from Intune. Any command that was waiting for it can no longer be sent.`];
    });
  }

  if (command === "get-entrauser") {
    return out(table(["User", "Name", "AccountEnabled", "SessionsRevoked"], intune.users.map((user) => [user.upn, user.name, String(user.enabled), String(user.sessionsRevoked)])));
  }

  if (command === "disable-entrauser" || command === "revoke-entrausersession") {
    const upn = unquote(option(text, "UserPrincipalName") ?? "");
    const cmd = command === "disable-entrauser" ? "Disable-EntraUser" : "Revoke-EntraUserSession";
    if (!upn) return out(missingParameter(cmd, "UserPrincipalName"));
    if (!intune.users.some((user) => eq(user.upn, upn))) return out(NOT_FOUND(cmd, "The user", upn));
    return changed((next) => {
      const user = next.intune!.users.find((item) => eq(item.upn, upn))!;
      if (command === "disable-entrauser") user.enabled = false;
      else user.sessionsRevoked = true;
      return [command === "disable-entrauser" ? `${user.upn} can no longer sign in.` : `All refresh tokens and sessions for ${user.upn} were revoked.`];
    });
  }

  return out([notRecognized(label)]);
}

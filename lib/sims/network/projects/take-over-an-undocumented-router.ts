import { MODEL, BACKUP_HOST, configText, initialRunning, recordCorrect, sshReady } from "../router";
import type { MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, pattern: RegExp) => state.log.some((entry) => entry.device === "r1" && entry.code === 0 && pattern.test(entry.line));

/** An encrypted copy of the router's configuration as it was found, before anyone changed it. */
const originalBacked = (state: MachineState) =>
  Boolean(state.router?.backups.some((backup) => backup.protocol === "scp" && backup.host === BACKUP_HOST && backup.text === configText(initialRunning())));

const secured = (state: MachineState) => Boolean(state.router?.running.enableSecret) && state.router?.running.enablePassword === null;
const remoteLogin = (state: MachineState) => {
  const config = state.router?.running;
  return Boolean(config && config.users.length > 0 && config.vty.login === "local" && config.vty.transport === "ssh" && config.console.login === "local");
};
const sshOn = (state: MachineState) => Boolean(state.router && sshReady(state.router));
const named = (state: MachineState) => Boolean(state.router && state.router.running.hostname === "R1");
const bannered = (state: MachineState) => Boolean(state.router?.running.banner);
const baseline = (state: MachineState) => secured(state) && remoteLogin(state) && sshOn(state) && named(state) && bannered(state);
const saved = (state: MachineState) => {
  const router = state.router;
  return Boolean(router && router.startup && configText(router.startup) === configText(router.running));
};

export const takeOverAnUndocumentedRouter: NetworkProject = {
  path: "network-engineering",
  module: "network-device-fundamentals",
  slug: "take-over-an-undocumented-router",
  lab: "router",
  ticket: {
    id: "NET-14001",
    title: "Take Over an Undocumented Router",
    priority: "Normal",
    from: "Dana Whitfield, IT Manager",
    request: `We inherited a router from the previous contractor and nobody wrote anything down. It is a ${MODEL} in the wiring closet, and you are at its console. Find out what it is and how it is set up, take a backup of it exactly as you found it, bring it up to our baseline, save the result and write down what you learned. Backups go to the backup server at ${BACKUP_HOST} with the account backup. Do not upgrade the software today.`,
    requirements: [
      "Read the router before changing it: its version, its interfaces and both its running and its saved configuration",
      `Back up the configuration as found to ${BACKUP_HOST} with an encrypted method, before the first change`,
      "Baseline: hostname R1, an enable secret in place of the old enable password, a local account, SSH only on the VTY lines, local login on the console and VTY lines, and a warning banner",
      "Save the finished configuration so it survives a reload",
      "Fill in the device record with the model, software version and free flash space",
    ],
  },
  tasks: [
    { id: "read", title: "At the console, reach privileged mode and run show version, show ip interface brief and show running-config", lesson: 1, check: (s) => ran(s, /^show version$/) && ran(s, /^show ip interface brief$/) && ran(s, /^show running-config$/) },
    { id: "compare", title: "Read the saved configuration with show startup-config, and see how it differs from the running one", lesson: 2, check: (s) => ran(s, /^show startup-config$/) && ran(s, /^show running-config$/) },
    { id: "backup", title: `Copy the configuration as found to ${BACKUP_HOST} over SCP, before changing anything`, lesson: 4, check: originalBacked },
    { id: "secret", title: "Protect privileged mode with an enable secret and remove the old clear-text enable password", lesson: 3, check: secured },
    { id: "hostname", title: "Name the router R1", lesson: 3, check: named },
    { id: "ssh", title: "Make SSH work: a domain name, an RSA key pair and SSH version 2", lesson: 3, check: sshOn },
    { id: "login", title: "Create a local user, require local login on the console and VTY lines, and allow only SSH on the VTY lines", lesson: 3, check: remoteLogin },
    { id: "banner", title: "Add a login banner that warns unauthorized users", lesson: 3, check: bannered },
    { id: "save", title: "With the baseline in place, save it so the startup configuration matches the running one", lesson: 2, check: (s) => baseline(s) && saved(s) },
    { id: "firmware", title: `Run dir flash: and fill in the device record: model, software version and free flash (in bytes)`, lesson: 5, check: (s) => Boolean(s.router) && recordCorrect(s.router!) && ran(s, /^dir flash:$|^show flash:$/) && ran(s, /^show version$/) },
  ],
};


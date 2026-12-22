import { cleanRestore, restored } from "../forest";
import { lookup } from "../fs";
import { forestRestore } from "../machines/forest-restore";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const RUNBOOK = "C:\\Recovery\\runbook.txt";
const DEAD = ["DC01", "DC03", "EMEA-DC01", "EMEA-DC03"];

function runbook(state: MachineState) {
  const found = lookup(state.fs, RUNBOOK).node;
  return found && found.type === "file" ? (found.content ?? "") : "";
}

export function isolatedRestore(state: MachineState) {
  const forest = state.forest;
  return Boolean(forest && forest.domains.every((domain) => cleanRestore(forest, domain)));
}

export function rolesSeized(state: MachineState) {
  const forest = state.forest;
  if (!forest) return false;
  return forest.domains.every((domain) => {
    const names = Object.keys(domain.roles) as (keyof typeof domain.roles)[];
    return restored(domain) && names.every((role) => domain.roles[role]?.toLowerCase() === domain.host.toLowerCase());
  });
}

export function metadataClean(state: MachineState) {
  const forest = state.forest;
  if (!forest) return false;
  const left = forest.domains.flatMap((domain) => domain.dcs.map((dc) => dc.name));
  return DEAD.every((name) => !left.includes(name)) && forest.domains.every((domain) => domain.dcs.some((dc) => dc.name === domain.host));
}

export function krbtgtReset(state: MachineState) {
  const forest = state.forest;
  return Boolean(forest && forest.domains.every((domain) => restored(domain) && domain.krbtgtResets >= 2 && !domain.rushed));
}

export function runbookWritten(state: MachineState) {
  const text = runbook(state).toLowerCase();
  return /isolat/.test(text) && /restor/.test(text) && /seiz/.test(text) && /krbtgt/.test(text) && /\d+\s*(minutes?|mins?|hours?|hrs?|h)\b/.test(text);
}

export const recoverTheForestAfterRansomware: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "active-directory-forest-recovery",
  slug: "recover-the-forest-after-ransomware",
  machine: forestRestore,
  ticket: {
    id: "INC-4417",
    priority: "Critical",
    from: "Priya Raman, IT Director",
    title: "Recover the Forest After Ransomware",
    request: `Ransomware has encrypted all six domain controllers of contoso.com and its child domain emea.contoso.com, so nobody can sign in. The security team says the attacker was first seen on the network 9 days ago. You are signed in to DC02, the recovery host; its network adapter is still connected. The system state backups are in the offline vault (wbadmin get versions lists them). Restore DC02 for contoso.com and EMEA-DC02 for emea.contoso.com from a backup taken before the attacker arrived, without letting either one reach the production network. Then seize every role the dead holders (DC01 and EMEA-DC01) held, remove the records of the four encrypted domain controllers (DC01, DC03, EMEA-DC01, EMEA-DC03), and reset krbtgt twice in each domain with the ticket-lifetime wait in between (Start-Sleep fast-forwards the clock in this simulation). Last, write what you did in C:\\Recovery\\runbook.txt with how long each stage took. Do the work in PowerShell and cmd. This simulation has no DSRM boot: a restore simply brings the directory up.`,
    access: { username: "Administrator", password: forestRestore.administratorPassword },
    requirements: [
      "DC02 and EMEA-DC02 restored from a clean backup while isolated",
      "Every FSMO role seized onto the restored domain controllers",
      "Records of the four encrypted domain controllers removed",
      "krbtgt reset twice in each domain, with the wait between resets",
      "Recovery runbook with stage times saved",
    ],
  },
  tasks: [
    {
      id: "restore",
      title: "Restore both domains from a backup taken before the attacker arrived, with the adapter disabled",
      lessonSlug: "lesson-5",
      check: (state) => isolatedRestore(state),
    },
    {
      id: "roles",
      title: "Seize the FSMO roles onto the restored domain controllers",
      lessonSlug: "lesson-3",
      check: (state) => rolesSeized(state),
    },
    {
      id: "metadata",
      title: "Remove the records of the four encrypted domain controllers",
      lessonSlug: "lesson-3",
      check: (state) => metadataClean(state),
    },
    {
      id: "krbtgt",
      title: "Reset krbtgt twice in each domain, waiting out the ticket lifetime between resets",
      lessonSlug: "lesson-4",
      check: (state) => krbtgtReset(state),
    },
    {
      id: "runbook",
      title: "Write the recovery runbook with the stage times",
      lessonSlug: "lesson-5",
      check: (state) => runbookWritten(state),
    },
  ],
};

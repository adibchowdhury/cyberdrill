import { LAPTOPS_OU, FVE_KEY } from "../bitlocker";
import { childrenOf, lookup, readContent } from "../fs";
import { settingValue } from "../grouppolicy";
import { BASE, COMPANY_OU, CURRENT_ID, DANA, laptopFleet, SERVERS_OU } from "../machines/laptop-fleet";
import type { BlLaptop, MachineState } from "../types";
import type { SimProject } from "./types";

const NAMES = ["LAPTOP-017", "LAPTOP-021", "LAPTOP-030", "LAPTOP-044", "LAPTOP-052", DANA];
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const laptop = (state: MachineState, name: string) => state.bitlocker?.laptops.find((item) => item.name === name);
const escrowed = (state: MachineState, id: string, password?: string) => Boolean(state.bitlocker?.escrow.some((entry) => entry.id === id && (!password || entry.password === password)));

// A GPO with the BitLocker settings the rollout needs, linked to the Laptops OU and nowhere that holds servers.
export function policyBuilt(state: MachineState) {
  const gpo = state.gpo;
  if (!gpo) return false;
  return gpo.gpos.some((item) => {
    const value = (name: string) => String(settingValue(item.settings.filter((entry) => entry.side === "computer"), FVE_KEY, name) ?? "");
    if (value("EncryptionMethodWithXtsOs") !== "7" || value("OSRecovery") !== "1" || value("OSActiveDirectoryBackup") !== "1" || value("OSRequireActiveDirectoryBackup") !== "1") return false;
    const links = gpo.links.filter((link) => eq(link.gpo, item.name) && link.enabled);
    const onLaptops = links.some((link) => eq(link.target, LAPTOPS_OU));
    const wider = links.some((link) => [BASE, COMPANY_OU, SERVERS_OU].some((target) => eq(link.target, target)));
    return onLaptops && !wider;
  });
}

function hasRecovery(lap: BlLaptop) {
  return lap.protectors.some((item) => item.type === "RecoveryPassword");
}

// 017, 021 and 030 are encrypted with the policy's method, a TPM-based protector and a recovery password, and 017 with the whole disk.
export function laptopsEncrypted(state: MachineState) {
  return ["LAPTOP-017", "LAPTOP-021", "LAPTOP-030"].every((name) => {
    const lap = laptop(state, name);
    if (!lap || lap.status !== "FullyEncrypted" || lap.protection !== "On" || lap.method !== "XtsAes256") return false;
    if (!hasRecovery(lap) || !lap.protectors.some((item) => item.type === "Tpm" || item.type === "TpmPin")) return false;
    return name !== "LAPTOP-017" || !lap.usedSpaceOnly;
  });
}

export function executivePin(state: MachineState) {
  const lap = laptop(state, "LAPTOP-030");
  return Boolean(lap && lap.status === "FullyEncrypted" && lap.protection === "On" && lap.protectors.some((item) => item.type === "TpmPin") && !lap.protectors.some((item) => item.type === "Tpm") && hasRecovery(lap));
}

// Every encrypted laptop's recovery passwords are in Active Directory, including the one encrypted by hand.
export function keysEscrowed(state: MachineState) {
  const lap52 = laptop(state, "LAPTOP-052");
  if (!lap52 || lap52.status !== "FullyEncrypted") return false;
  const encrypted = (state.bitlocker?.laptops ?? []).filter((item) => item.status === "FullyEncrypted" && item.name !== DANA);
  if (encrypted.length < 4) return false;
  return encrypted.every((item) => hasRecovery(item) && item.protectors.filter((entry) => entry.type === "RecoveryPassword").every((entry) => escrowed(state, entry.id, entry.password)));
}

// Dana is back in and the recovery password that was read out is gone, with a new one saved in AD.
export function keyReplaced(state: MachineState) {
  const lap = laptop(state, DANA);
  if (!lap || lap.recoveryId !== null) return false;
  if (lap.protectors.some((item) => item.id === CURRENT_ID)) return false;
  const fresh = lap.protectors.filter((item) => item.type === "RecoveryPassword");
  return lap.status === "FullyEncrypted" && fresh.length > 0 && fresh.every((item) => escrowed(state, item.id, item.password));
}

// A saved report in C:\Reports from the laptops themselves: each laptop's block shows its real protection status.
export function reportSaved(state: MachineState) {
  const folder = lookup(state.fs, "C:\\Reports").node;
  if (!folder || folder.type !== "directory") return false;
  return childrenOf(state.fs, folder).some((node) => {
    if (node.type !== "file" || /^(bitlocker-requirements|bitlocker-policy-values|laptop-register)/i.test(node.name)) return false;
    const text = (readContent(node) ?? []).join("\n").toUpperCase();
    const marks = NAMES.map((name) => ({ name, at: text.indexOf(name) })).filter((item) => item.at >= 0).sort((a, b) => a.at - b.at);
    if (marks.length < NAMES.length) return false;
    const raw = (readContent(node) ?? []).join("\n");
    return marks.every((mark, index) => {
      const end = index + 1 < marks.length ? marks[index + 1].at : raw.length;
      const block = raw.slice(mark.at, end);
      const lap = laptop(state, mark.name);
      if (!lap) return false;
      return lap.protection === "On" ? /\bOn\b/.test(block) && !/\bOff\b/.test(block) : /\bOff\b/.test(block);
    });
  });
}

export const encryptCompanyLaptops: SimProject = {
  path: "windows-administration",
  phase: "enterprise-infrastructure",
  module: "disk-encryption",
  slug: "encrypt-company-laptops",
  machine: laptopFleet,
  ticket: {
    id: "REQ-2050",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Encrypt Company Laptops",
    request: `A salesperson left a laptop on a train and nobody can say whether its disk was protected. Encrypt the company laptops and keep the recovery keys safe. You are on HQ-DC01; the six laptops are in OU=Laptops and answer Invoke-Command. Build the BitLocker policy first (the registry values are in C:\\Reports\\bitlocker-policy-values.txt), then encrypt LAPTOP-017, LAPTOP-021 and LAPTOP-030, put the executive's laptop on a startup PIN, get every recovery key into Active Directory (LAPTOP-052 was encrypted by hand and nothing was saved), and send the auditors a report that comes from the laptops themselves. Dana Whitfield's laptop (LAPTOP-061) is also stuck on the recovery screen: the help desk call is in C:\\HelpDesk. My requirements are in C:\\Reports.`,
    access: { username: "Administrator", password: laptopFleet.administratorPassword },
    requirements: [
      "A BitLocker GPO (XTS-AES 256, recovery information saved to AD DS and required) linked to OU=Laptops only",
      "LAPTOP-017 (full encryption), LAPTOP-021 and LAPTOP-030 encrypted with XtsAes256, protection On, a TPM protector and a recovery password",
      "LAPTOP-030 uses TPM and a startup PIN",
      "Every encrypted laptop's recovery password stored in Active Directory, including LAPTOP-052's",
      "Dana's key found in AD by its ID (A1B2C3D4), saved as C:\\HelpDesk\\reply-to-dana.txt, then replaced on LAPTOP-061 and the new one escrowed",
      "A report in C:\\Reports that shows each laptop's real status, including the ones that are not protected",
    ],
  },
  tasks: [
    {
      id: "policy",
      title: "Build the BitLocker policy and link it to OU=Laptops only",
      lessonSlug: "lesson-4",
      check: (state) => policyBuilt(state),
    },
    {
      id: "encrypt",
      title: "Encrypt LAPTOP-017, LAPTOP-021 and LAPTOP-030 with the policy's method",
      lessonSlug: "lesson-1",
      check: (state) => laptopsEncrypted(state),
    },
    {
      id: "pin",
      title: "Put the executive laptop on TPM and a startup PIN",
      lessonSlug: "lesson-2",
      check: (state) => executivePin(state),
    },
    {
      id: "keys",
      title: "Make sure every recovery password is stored in Active Directory",
      lessonSlug: "lesson-3",
      check: (state) => keysEscrowed(state),
    },
    {
      id: "recover",
      title: "Unlock Dana's laptop with the right key, then replace the key that was read out",
      lessonSlug: "lesson-5",
      check: (state) => keyReplaced(state),
    },
    {
      id: "report",
      title: "Save an auditor report built from the laptops' real status",
      lessonSlug: "lesson-4",
      check: (state) => reportSaved(state),
    },
  ],
};

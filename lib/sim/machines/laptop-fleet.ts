import { lookup } from "../fs";
import { DEFAULT_GPO_TIME, emptyGpoState, newGpo } from "../grouppolicy";
import { emptyBitlocker, LAPTOPS_OU, dnOf, makeId, makePassword } from "../bitlocker";
import type { BlLaptop, GpoSetting, MachineState } from "../types";
import { child } from "./file-server";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const SERVERS_OU = "OU=Servers,OU=Harborline,DC=harborline,DC=local";
export const COMPANY_OU = "OU=Harborline,DC=harborline,DC=local";
export const BASE = "DC=harborline,DC=local";

// The key ID Dana's laptop shows on its recovery screen, and the passwords AD holds for that laptop.
export const RECOVERY_SCREEN_ID = "A1B2C3D4";
export const CURRENT_ID = "{A1B2C3D4-7E5F-4C21-9B8A-3D0E6F2A5C17}";
export const CURRENT_PASSWORD = "482394-118932-704517-093841-220550-551672-330022-667139";
export const OLD_ID = "{5C0E71A2-93B4-4D18-A6F0-2B7C1E9D4A33}";
export const DANA = "LAPTOP-061";
export const HELPDESK = "C:\\HelpDesk";

const REQUIREMENTS = `BITLOCKER ROLLOUT (Priya Raman, IT Director)
Laptop OU: OU=Laptops,OU=Harborline,DC=harborline,DC=local (six laptops, listed in laptop-register.txt)
Method: XTS-AES 256 on every laptop we encrypt. Set it by Group Policy BEFORE encrypting, because a laptop keeps the method it was encrypted with.
Keys: every recovery password goes to Active Directory, and no laptop may be encrypted unless its key was saved.
Link the policy to the Laptops OU only. The servers do not have TPMs.
Executives (LAPTOP-030) also get a startup PIN.
LAPTOP-017 has held sales files for two years: use full encryption, not used-space-only.
LAPTOP-044 has no TPM and is being replaced: do not force it. Say so in the report.
LAPTOP-052 was encrypted by hand months ago and nobody saved its recovery password.
Auditor report: ask every laptop for its real status and save it in C:\\Reports. Include all six laptops.
Group Policy values for the BitLocker settings: C:\\Reports\\bitlocker-policy-values.txt
`;

const VALUES = `BITLOCKER POLICY VALUES (security team cheat sheet)
Group Policy (Computer Configuration > Administrative Templates > Windows Components > BitLocker Drive Encryption) stores each setting as a registry value under
  HKLM\\SOFTWARE\\Policies\\Microsoft\\FVE
Set one with:  Set-GPRegistryValue -Name "<GPO>" -Key "HKLM\\SOFTWARE\\Policies\\Microsoft\\FVE" -ValueName <name> -Type DWord -Value <n>

Choose drive encryption method and cipher strength
  EncryptionMethodWithXtsOs   operating system drives   6 = XTS-AES 128, 7 = XTS-AES 256
  EncryptionMethodWithXtsFdv  fixed data drives         6 = XTS-AES 128, 7 = XTS-AES 256
Choose how BitLocker-protected operating system drives can be recovered
  OSRecovery                      1 = enabled
  OSActiveDirectoryBackup         1 = save recovery information to AD DS
  OSRequireActiveDirectoryBackup  1 = do not enable BitLocker until recovery information is stored in AD DS
Link the GPO with New-GPLink -Name "<GPO>" -Target "<OU distinguished name>".
Push it to a laptop now with: Invoke-GPUpdate -Computer <name> -Force  (or gpupdate /force on the laptop).
`;

const CALL_NOTE = `HELP DESK CALL, 09:12
Caller: Dana Whitfield, Operations (LAPTOP-061). Her laptop is stuck on the blue recovery screen after a firmware update last night.
Identity: checked by calling her manager on the number in the HR directory. Confirmed.
The screen shows: Recovery key ID: ${RECOVERY_SCREEN_ID}
She cannot read the full ID, only that start. Her laptop will not answer remote commands until it is unlocked.

What to do:
1. Find her key in Active Directory and pick the one whose ID starts with ${RECOVERY_SCREEN_ID} (she has had more than one).
2. Save the 48 digits you will read out as C:\\HelpDesk\\reply-to-dana.txt. That is the message that goes to her over the phone.
3. Once she is back in, replace the key that was read out, and back the new one up to AD.
`;

const setting = (key: string, name: string, type: string, value: string): GpoSetting => ({ side: "computer", kind: "policy", key, name, type, value });

function laptop(name: string, user: string, extra: Partial<BlLaptop>): BlLaptop {
  return { name, user, tpm: true, usedDisk: false, status: "FullyDecrypted", method: "None", usedSpaceOnly: false, protection: "Off", protectors: [], recoveryId: null, ...extra };
}

// HQ-DC01 with six laptops in OU=Laptops: four unencrypted (one without a TPM), one encrypted by hand with no key saved, and one on the recovery screen.
export function createLaptopFleet(): MachineState {
  const state = createStaffDomainController();
  const directory = state.directory!;
  directory.objects!.ous.push(LAPTOPS_OU, SERVERS_OU);
  const gpo = emptyGpoState();
  gpo.gpos.push(
    newGpo("Default Domain Policy", DEFAULT_GPO_TIME, [setting("Security Settings\\Account Policies", "MinimumPasswordLength", "DWord", "8")]),
  );
  gpo.links.push({ gpo: "Default Domain Policy", target: BASE, enabled: true, enforced: false, order: 1 });
  for (const name of ["LAPTOP-017", "LAPTOP-021", "LAPTOP-030", "LAPTOP-044", "LAPTOP-052", DANA]) gpo.computers.push({ name, dn: dnOf(name), user: "", snapshot: null });
  state.gpo = gpo;
  state.bitlocker = emptyBitlocker(
    [
      laptop("LAPTOP-017", "Sales", { usedDisk: true }),
      laptop("LAPTOP-021", "Finance", {}),
      laptop("LAPTOP-030", "Executive", {}),
      laptop("LAPTOP-044", "Reception", { tpm: false, usedDisk: true }),
      laptop("LAPTOP-052", "Sales", {
        status: "FullyEncrypted",
        method: "XtsAes128",
        protection: "On",
        protectors: [
          { id: makeId(5), type: "Tpm" },
          { id: makeId(6), type: "RecoveryPassword", password: makePassword(6) },
        ],
      }),
      laptop(DANA, "Operations", {
        status: "FullyEncrypted",
        method: "XtsAes256",
        protection: "On",
        protectors: [
          { id: makeId(8), type: "Tpm" },
          { id: CURRENT_ID, type: "RecoveryPassword", password: CURRENT_PASSWORD },
        ],
        recoveryId: RECOVERY_SCREEN_ID,
      }),
    ],
    [
      { computer: DANA, id: OLD_ID, password: makePassword(3), created: "2026-06-03T09:41:07.000Z" },
      { computer: DANA, id: CURRENT_ID, password: CURRENT_PASSWORD, created: "2026-11-02T14:05:51.000Z" },
    ],
  );
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const reports = child(state, root, "C:\\Reports", "directory");
    child(state, reports, "C:\\Reports\\bitlocker-requirements.txt", "file", { content: REQUIREMENTS });
    child(state, reports, "C:\\Reports\\bitlocker-policy-values.txt", "file", { content: VALUES });
    child(
      state,
      reports,
      "C:\\Reports\\laptop-register.txt",
      "file",
      {
        content:
          "LAPTOP REGISTER\nLAPTOP-017 | Sales | 2 years | TPM 2.0 ready | files created and deleted on it for two years\nLAPTOP-021 | Finance | 1 year | TPM 2.0 ready | standard laptop\nLAPTOP-030 | Executive | 1 year | TPM 2.0 ready | travels abroad often\nLAPTOP-044 | Reception | 6 years | no TPM | old model, replacement planned\nLAPTOP-052 | Sales | 8 months | TPM 2.0 ready | encrypted by hand, key never saved\nLAPTOP-061 | Operations | 1 year | TPM 2.0 ready | on the recovery screen right now\n",
      },
    );
    const help = child(state, root, HELPDESK, "directory");
    child(state, help, `${HELPDESK}\\call-note-dana.txt`, "file", { content: CALL_NOTE });
  }
  return state;
}

export const laptopFleet = {
  id: "laptop-fleet",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createLaptopFleet,
};

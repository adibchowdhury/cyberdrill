import { PROD_ID, createContosoCloud } from "../data";
import { rid } from "../ops";
import { readScript, workloadOf } from "../workload";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const SCRIPT = "deploy-nightly.ps1";
const EXPOSED = "Winter2026!Exports";
const ACCOUNT = "svc-exports@contoso.example";
const VM = "vm-export01";
const STORAGE = "stexports01";
const STORAGE_SCOPE = rid(PROD_ID, "rg-exports", "Microsoft.Storage/storageAccounts", STORAGE);
const READ_ROLE = "Storage Blob Data Reader";

const NOTE = `From: Nina Haas, Security Analyst
Subject: Password in ${SCRIPT}

While checking a shared drive I found ${SCRIPT}. It signs in to the
storage account that holds the nightly exports with a password written in
the file. The script runs on the virtual machine ${VM} in Azure, and
around 40 people can read that drive. The account is a normal service
account (${ACCOUNT}) that two other jobs use as well.

Please make the script safe and deal with the password. Do not paste any
secret into a ticket or a chat message.
Nina
`;

const SCRIPT_TEXT = `$user = "${ACCOUNT}"
$password = "${EXPOSED}"
$secure = ConvertTo-SecureString $password -AsPlainText -Force
$cred = New-Object PSCredential($user, $secure)
Connect-AzAccount -Credential $cred

$ctx = New-AzStorageContext -StorageAccountName "${STORAGE}" -UseConnectedAccount
Get-AzStorageBlob -Container "nightly" -Context $ctx
`;

/** Contoso with the exports server, its storage account and the script that holds a password. */
export function createExportScriptCloud(): CloudState {
  const base = createContosoCloud();
  return {
    ...base,
    resourceGroups: [...base.resourceGroups, { name: "rg-exports", location: "westeurope", subscriptionId: PROD_ID, tags: null }],
    resources: [
      ...base.resources,
      { name: VM, type: "Microsoft.Compute/virtualMachines", location: "westeurope", resourceGroup: "rg-exports", subscriptionId: PROD_ID, tags: null },
      { name: STORAGE, type: "Microsoft.Storage/storageAccounts", location: "westeurope", resourceGroup: "rg-exports", subscriptionId: PROD_ID, tags: null },
    ],
    vms: [...base.vms, { name: VM, resourceGroup: "rg-exports", subscriptionId: PROD_ID, location: "westeurope", size: "Standard_B2s", os: "Windows", adminUser: "azureadmin", vnet: null, subnet: null, powerState: "running" }],
    storage: [...base.storage, { name: STORAGE, resourceGroup: "rg-exports", subscriptionId: PROD_ID, location: "westeurope", sku: "Standard_LRS", accessTier: "Hot", containers: [{ name: "nightly", publicAccess: "none" }] }],
    workload: { identities: [], vaults: [], account: { upn: ACCOUNT, password: EXPOSED, exposed: EXPOSED }, lastRun: null },
    files: { "nina-note.txt": NOTE, [SCRIPT]: SCRIPT_TEXT },
  };
}

function ran(state: CloudState, pattern: RegExp) {
  return state.history.some((entry) => entry.ok && pattern.test(entry.input.replace(/\s+/g, " ").trim()));
}

function identityId(state: CloudState) {
  return workloadOf(state).identities.find((item) => item.vm === VM)?.principalId;
}

export const removeAPasswordFromAScript: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "service-principals-and-managed-identities",
  slug: "remove-a-password-from-a-script",
  notesFile: SCRIPT,
  notesHint: `This is ${SCRIPT}. Edit it so it signs in with the server's managed identity and holds no password, then Save and run it from the PowerShell terminal with .\\${SCRIPT}.`,
  create: createExportScriptCloud,
  ticket: {
    id: "INC-3014",
    priority: "High",
    from: "Nina Haas, Security Analyst",
    title: "Remove a Password from a Script",
    request:
      `A password is written in ${SCRIPT}, which runs on ${VM}. Nina's note is in nina-note.txt. Find the password, give the server its own identity with only the access the job needs, rewrite the script to use it, prove it runs, then deal with the exposed password. Use az in the Bash terminal and PowerShell for the script; the script is in the Notes view.`,
    requirements: [
      "Search the script for the credential before you change anything",
      `Turn on the system-assigned managed identity of ${VM}`,
      `Give that identity ${READ_ROLE} on the ${STORAGE} storage account only`,
      "Rewrite the script to sign in with the identity and leave no password anywhere in it, even in a comment",
      "Run the script on the server and see it list the blobs",
      "Rotate the exposed password of the service account and store the new value in a Key Vault",
    ],
  },
  tasks: [
    {
      id: "find",
      title: "Search the script for the password before changing anything",
      lessonSlug: "lesson-1",
      check: (state) => state.history.some((entry) => entry.ok && /(Select-String|Get-Content|cat|type)\b.*deploy-nightly\.ps1/i.test(entry.input) && entry.output.includes(EXPOSED)),
    },
    {
      id: "identity",
      title: `Turn on the system-assigned managed identity of ${VM}`,
      lessonSlug: "lesson-3",
      check: (state) => Boolean(identityId(state)),
    },
    {
      id: "role",
      title: `Give the identity ${READ_ROLE} on ${STORAGE}, and no wider role anywhere`,
      lessonSlug: "lesson-3",
      check: (state) => {
        const id = identityId(state);
        if (!id) return false;
        const mine = state.roleAssignments.filter((item) => item.principal === id);
        return mine.length === 1 && mine[0].role === READ_ROLE && mine[0].scope.toLowerCase() === STORAGE_SCOPE.toLowerCase();
      },
    },
    {
      id: "script",
      title: "Rewrite the script: sign in with the identity, no password, no credential object",
      lessonSlug: "lesson-3",
      check: (state) => {
        const text = state.files[SCRIPT] ?? "";
        const account = workloadOf(state).account;
        const leaked = [EXPOSED, account.password].filter(Boolean).some((secret) => text.includes(secret));
        const reading = readScript(text);
        return reading.identity && !reading.credential && !leaked && !/ConvertTo-SecureString|-AsPlainText|PSCredential|\$password/i.test(text) && /Get-AzStorageBlob/i.test(text) && text.toLowerCase().includes(STORAGE);
      },
    },
    {
      id: "run",
      title: "Run the script on the server and see it list the blobs",
      lessonSlug: "lesson-3",
      check: (state) => {
        const last = workloadOf(state).lastRun;
        return Boolean(last && last.ok && last.signIn === "identity");
      },
    },
    {
      id: "vault",
      title: "Create a Key Vault and store the new service-account password in it",
      lessonSlug: "lesson-4",
      check: (state) => {
        const { vaults, account } = workloadOf(state);
        return account.password !== EXPOSED && vaults.some((vault) => Object.values(vault.secrets).includes(account.password));
      },
    },
    {
      id: "rotate",
      title: "Rotate the exposed password of the service account",
      lessonSlug: "lesson-4",
      check: (state) => workloadOf(state).account.password !== EXPOSED && ran(state, /^az ad user update\b/),
    },
  ],
};

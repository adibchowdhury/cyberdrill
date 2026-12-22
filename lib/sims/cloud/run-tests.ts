import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { canDo } from "./ops";
import { acceptSavedCloud } from "./persistence";
import { lockedOutBy, signInRows } from "./entra-ca";
import { findCloudProject } from "./projects";
import { runQuery } from "./query";
import type { Json } from "./query";
import type { CloudState, ShellKind } from "./types";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

const project = findCloudProject("cloud-administration", "cloud-foundations", "portal-cli-and-powershell", "list-resources-without-the-portal");
assert.ok(project, "project registered");

function fresh() {
  return project!.create();
}
function run(state: CloudState, shell: ShellKind, ...lines: string[]) {
  return lines.reduce((current, line) => applyAction(current, { type: "shell.run", shell, line }), state);
}
function last(state: CloudState) {
  return state.history[state.history.length - 1];
}
function done(state: CloudState) {
  return project!.tasks.map((task) => task.check(state));
}

const INVENTORY = "az resource list --query \"[].{Name:name, Type:type, Location:location}\" --output tsv";
const NOTES = `Weekly resource inventory for Finance.\nThis lists every resource in the Contoso-Prod subscription with its name, type and location.\nRun it each Monday after az login and az account set.\nCommand: ${INVENTORY}\n`;

test("signed-out commands ask for az login", () => {
  const state = run(fresh(), "bash", "az group list");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /Please run 'az login'/);
});

test("az login signs in and defaults to Contoso-Dev", () => {
  const state = run(fresh(), "bash", "az login");
  assert.equal(state.cli.signedIn, true);
  assert.match(last(state).output, /web browser/);
  const shown = run(state, "bash", "az account show --query name --output tsv");
  assert.equal(last(shown).output, "Contoso-Dev");
});

test("az account set switches subscriptions and rejects unknown names", () => {
  let state = run(fresh(), "bash", "az login", "az account set --subscription Contoso-Prod");
  assert.equal(last(state).ok, true);
  assert.equal(run(state, "bash", "az account show -o tsv --query name").history.at(-1)?.output, "Contoso-Prod");
  state = run(state, "bash", "az account set --subscription Nope");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /doesn't exist/);
});

test("group list and resource list follow the current subscription", () => {
  let state = run(fresh(), "bash", "az login", "az group list --output table");
  assert.match(last(state).output, /rg-dev-sandbox/);
  assert.doesNotMatch(last(state).output, /rg-web/);
  state = run(state, "bash", "az account set -s Contoso-Prod", "az group list -o table", "az resource list -o table");
  const groups = state.history.at(-2)!.output;
  assert.match(groups, /^Name\s+Location\s+Status/);
  assert.match(groups, /rg-web\s+westeurope\s+Succeeded/);
  assert.match(last(state).output, /Name\s+ResourceGroup\s+Location\s+Type/);
  assert.match(last(state).output, /vm-web-01\s+rg-web\s+westeurope\s+Microsoft.Compute\/virtualMachines/);
});

test("--query projections, filters and output formats", () => {
  const state = run(fresh(), "bash", "az login", "az account set -s Contoso-Prod");
  const json = JSON.parse(run(state, "bash", "az resource list --query \"[?location=='uksouth'].name\"").history.at(-1)!.output) as string[];
  assert.deepEqual(json, ["sql-contoso-prod", "sql-contoso-prod/orders", "stbackupprod01"]);
  const tsv = run(state, "bash", INVENTORY).history.at(-1)!.output.split("\n");
  assert.equal(tsv.length, 11);
  assert.equal(tsv[0], "vm-web-01\tMicrosoft.Compute/virtualMachines\twesteurope");
  const yaml = run(state, "bash", "az group list --query \"[].name\" -o yaml").history.at(-1)!.output;
  assert.equal(yaml, "- rg-web\n- rg-data\n- rg-network");
  assert.equal(run(state, "bash", "az group list -o none").history.at(-1)!.output, "");
  const bad = run(state, "bash", "az group list -o xml");
  assert.equal(last(bad).ok, false);
});

test("unquoted --query with spaces fails like a shell would", () => {
  const state = run(fresh(), "bash", "az login", "az resource list --query [].{Name:name, Type:type} -o table");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /unrecognized arguments/);
});

test("resource group filter and not-found error", () => {
  const state = run(fresh(), "bash", "az login", "az account set -s Contoso-Prod", "az resource list -g rg-data -o tsv --query [].name", "az resource list -g rg-missing");
  assert.equal(state.history.at(-2)!.output, "sql-contoso-prod\nsql-contoso-prod/orders\nstbackupprod01");
  assert.match(last(state).output, /ResourceGroupNotFound/);
  const vms = run(state, "bash", "az vm list -g rg-web -o table");
  assert.match(last(vms).output, /vm-web-02/);
  assert.doesNotMatch(last(vms).output, /nic-web/);
});

test("redirecting az output writes a file that cat can read", () => {
  let state = run(fresh(), "bash", "az login", "az account set -s Contoso-Prod", `${INVENTORY} > inventory.tsv`);
  assert.equal(last(state).output, "");
  assert.ok(state.files["inventory.tsv"].startsWith("vm-web-01\t"));
  state = run(state, "bash", "cat inventory.tsv", "ls");
  assert.match(state.history.at(-2)!.output, /vnet-prod/);
  assert.equal(last(state).output, "inventory.tsv");
});

test("az --help and unknown commands", () => {
  const state = run(fresh(), "bash", "az resource list --help", "az nonsense", "rm -rf /");
  assert.match(state.history[0].output, /az resource list : List resources/);
  assert.equal(state.history[1].ok, false);
  assert.match(state.history[2].output, /command not found/);
});

test("PowerShell has its own sign-in, separate from the CLI", () => {
  let state = run(fresh(), "bash", "az login");
  state = run(state, "powershell", "Get-AzResource");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /Connect-AzAccount/);
  state = run(state, "powershell", "Connect-AzAccount", "Set-AzContext -Subscription Contoso-Prod", "Get-AzResourceGroup | Select-Object ResourceGroupName, Location");
  assert.equal(state.powershell.signedIn, true);
  assert.match(last(state).output, /ResourceGroupName\s+Location/);
  assert.match(last(state).output, /rg-web\s+westeurope/);
  assert.doesNotMatch(last(state).output, /rg-dev-sandbox/);
});

test("PowerShell inventory: Export-Csv writes the selected properties", () => {
  const state = run(fresh(), "powershell", "Connect-AzAccount", "Set-AzContext -Subscription 'Contoso-Prod'", "Get-AzResource | Select-Object Name, ResourceType, Location, ResourceGroupName | Export-Csv -Path .\\inventory.csv -NoTypeInformation", "Get-Content .\\inventory.csv");
  const csv = state.files["inventory.csv"];
  assert.ok(csv.startsWith('"Name","ResourceType","Location","ResourceGroupName"\n'));
  assert.equal(csv.trim().split("\n").length, 12);
  assert.equal(state.exports.at(-1)?.format, "csv");
  assert.deepEqual(state.exports.at(-1)?.columns, ["name", "type", "location", "resourcegroup"]);
  assert.match(last(state).output, /vm-web-01/);
});

test("Format-Table before Export-Csv writes formatting data, not the properties", () => {
  const state = run(fresh(), "powershell", "Connect-AzAccount", "Set-AzContext -Subscription Contoso-Prod", "Get-AzResource | Format-Table Name, Location | Export-Csv -Path inventory.csv");
  assert.match(state.files["inventory.csv"], /ClassId2e4f51ef/);
  assert.deepEqual(state.exports.at(-1)?.columns, []);
});

test("PowerShell Where-Object and Sort-Object", () => {
  const state = run(fresh(), "powershell", "Connect-AzAccount", "Set-AzContext -Subscription Contoso-Prod", "Get-AzResource | Where-Object { $_.Location -eq 'uksouth' } | Sort-Object Name -Descending | Select-Object Name");
  const lines = last(state).output.trim().split("\n");
  assert.equal(lines[2], "stbackupprod01");
  assert.equal(lines.length, 5);
  const unknown = run(state, "powershell", "Get-Nothing");
  assert.equal(last(unknown).ok, false);
});

test("query helper", () => {
  const data: Json = [{ a: "x", b: 1 }, { a: "y", b: 2 }];
  assert.deepEqual(runQuery("[].a", data), ["x", "y"]);
  assert.deepEqual(runQuery("[?a=='y'].b", data), [2]);
  assert.deepEqual(runQuery("[].[a, b]", data), [["x", 1], ["y", 2]]);
  assert.equal(runQuery("a", { a: "z" }), "z");
});

test("portal Export to CSV saves a download but does not finish the project", () => {
  const state = applyAction(fresh(), { type: "portal.export" });
  assert.ok(state.files["Downloads/resources.csv"].includes("vm-web-01"));
  assert.equal(state.notifications.length, 1);
  assert.deepEqual(done(state), [false, false, false, false]);
});

test("learner completes the project", () => {
  let state = run(fresh(), "bash", "az login", "az account show --output table", "az account set --subscription Contoso-Prod", "az group list --output table");
  assert.deepEqual(done(state), [true, false, false, false]);
  state = run(state, "bash", INVENTORY);
  assert.deepEqual(done(state), [true, true, true, false]);
  state = applyAction(state, { type: "file.save", name: "runbook.txt", content: NOTES });
  assert.deepEqual(done(state), [true, true, true, true]);
});

test("PowerShell-only learner can also complete the project", () => {
  let state = run(fresh(), "powershell", "Connect-AzAccount", "Set-AzContext -Subscription Contoso-Prod", "Get-AzResourceGroup", "Get-AzResource | Select-Object Name, ResourceType, Location | Export-Csv -Path inventory.csv");
  const command = "Get-AzResource | Select-Object Name, ResourceType, Location | Export-Csv -Path inventory.csv";
  state = applyAction(state, { type: "file.save", name: "runbook.txt", content: `Weekly inventory for Finance. This command exports every resource in Contoso-Prod with its name, type and location to a CSV file.\n${command}\n` });
  assert.deepEqual(done(state), [true, true, true, true]);
});

test("common mistakes do not pass the checks", () => {
  // Listing the Dev subscription (the default after sign-in) is the wrong inventory.
  let state = run(fresh(), "bash", "az login", "az group list", "az resource list -o table");
  assert.equal(done(state)[2], false);
  // JSON output is not a table or CSV.
  state = run(state, "bash", "az account set -s Contoso-Prod", "az resource list");
  assert.equal(done(state)[2], false);
  // Only one resource group is not the whole inventory.
  state = run(state, "bash", "az resource list -g rg-web -o table");
  assert.equal(done(state)[2], false);
  // Missing the location column.
  state = run(state, "bash", "az resource list --query \"[].{Name:name, Type:type}\" -o table");
  assert.equal(done(state)[2], false);
  // Notes that do not contain the command that worked, or too short, do not count.
  state = run(state, "bash", INVENTORY);
  assert.equal(done(state)[2], true);
  const short = applyAction(state, { type: "file.save", name: "runbook.txt", content: INVENTORY });
  assert.equal(done(short)[3], false);
  const wrong = applyAction(state, { type: "file.save", name: "runbook.txt", content: "This lists every resource in Contoso-Prod with its name, type and location each Monday for the finance team to open." });
  assert.equal(done(wrong)[3], false);
});

test("state survives a reload and old shapes are rejected", () => {
  const state = run(fresh(), "bash", "az login", "az account set -s Contoso-Prod", INVENTORY);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(done(reloaded!), done(state));
  assert.equal(reloaded!.cli.subscriptionId, state.cli.subscriptionId);
  assert.equal(acceptSavedCloud({ version: 0 }), null);
  assert.equal(acceptSavedCloud(null), null);
});

test("applyAction does not mutate its input", () => {
  const before = fresh();
  const snapshot = JSON.stringify(before);
  run(before, "bash", "az login", "az account set -s Contoso-Prod", INVENTORY);
  assert.equal(JSON.stringify(before), snapshot);
});


// ---- Module 7: Tidy an Untagged Subscription ----
const tidy = findCloudProject("cloud-administration", "cloud-foundations", "resource-groups-and-tagging", "tidy-an-untagged-subscription");
assert.ok(tidy, "module 7 project registered");
const tidyFresh = () => tidy!.create();
const tidyDone = (state: CloudState) => tidy!.tasks.map((task) => task.check(state));
const STANDARD = `Naming convention: <type>-<workload>-<environment>-<region>-<instance>, for example vm-shop-prod-weu-001.\nEnvironment values: dev, test, prod.\nRequired tags: owner, environment, cost-centre.\n`;
const IDS = {
  vm1: "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-web/providers/Microsoft.Compute/virtualMachines/vm-web-01",
};
const TEAMS: Record<string, [string, string]> = { "rg-web": ["web-team", "CC1042"], "rg-data": ["data-team", "CC2210"], "rg-network": ["infra-team", "CC3005"] };
function tagAll(state: CloudState) {
  let current = state;
  for (const item of current.resources.filter((resource) => resource.subscriptionId === "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10")) {
    const [owner, centre] = TEAMS[item.resourceGroup];
    const id = `/subscriptions/${item.subscriptionId}/resourceGroups/${item.resourceGroup}/providers/${item.type.split("/")[0]}/${item.type.split("/").slice(1).map((kind, index) => `${kind}/${item.name.split("/")[index] ?? item.name}`).join("/")}`;
    current = run(current, "bash", `az tag update --resource-id ${id} --operation Merge --tags owner=${owner} environment=prod cost-centre=${centre}`);
    assert.equal(last(current).ok, true, last(current).output);
  }
  return run(current, "bash", "az tag update --resource-id " + IDS.vm1.replace("vm-web-01", "vm-web-02") + " --operation Delete --tags owned-by", "az tag update --resource-id " + "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-data/providers/Microsoft.Storage/storageAccounts/stbackupprod01 --operation Delete --tags owned-by");
}

test("module 7 starts with untagged resources and an owners file", () => {
  const state = run(tidyFresh(), "bash", "az login", "az account set -s Contoso-Prod", "cat owners.txt", "az resource list --query \"[?tags.owner==null].{Name:name, Group:resourceGroup}\" --output tsv");
  assert.match(state.history.at(-2)!.output, /rg-web\s+owner: web-team\s+cost-centre: CC1042/);
  const lines = last(state).output.split("\n");
  assert.equal(lines.length, 10);
  assert.ok(!lines.some((line) => line.startsWith("pip-web-01")));
  assert.deepEqual(tidyDone(tidyFresh()), [false, false, false, false, false]);
});

test("az tag update merges, replaces and deletes, and checks the ID", () => {
  let state = run(tidyFresh(), "bash", "az login", "az account set -s Contoso-Prod", `az tag update --resource-id ${IDS.vm1} --operation Merge --tags owner=web-team cost-centre=CC1042`);
  assert.equal(last(state).ok, true);
  assert.deepEqual(JSON.parse(last(state).output).properties.tags, { environment: "prod", app: "webshop", owner: "web-team", "cost-centre": "CC1042" });
  // The default operation is Merge, and tag names are not case sensitive.
  state = run(state, "bash", `az tag update --resource-id ${IDS.vm1} --tags Owner=other-team`);
  assert.equal(state.resources.find((item) => item.name === "vm-web-01")!.tags!.Owner, "other-team");
  assert.equal(state.resources.find((item) => item.name === "vm-web-01")!.tags!.owner, undefined);
  // Replace throws away the tags that were there: the mistake the lesson warns about.
  state = run(state, "bash", `az tag update --resource-id ${IDS.vm1} --operation Replace --tags owner=web-team`);
  assert.deepEqual(state.resources.find((item) => item.name === "vm-web-01")!.tags, { owner: "web-team" });
  state = run(state, "bash", `az tag update --resource-id ${IDS.vm1} --operation Delete --tags owner`);
  assert.equal(state.resources.find((item) => item.name === "vm-web-01")!.tags, null);
  const missing = run(state, "bash", "az tag update --resource-id /subscriptions/x/resourceGroups/rg-web/providers/Microsoft.Compute/virtualMachines/nope --tags a=b");
  assert.equal(last(missing).ok, false);
  assert.match(last(missing).output, /ResourceNotFound/);
  assert.equal(last(run(state, "bash", `az tag update --resource-id ${IDS.vm1} --operation Bogus --tags a=b`)).ok, false);
  assert.equal(last(run(state, "bash", `az tag update --resource-id ${IDS.vm1}`)).ok, false);
  assert.match(last(run(fresh(), "bash", `az tag update --resource-id ${IDS.vm1} --tags a=b`)).output, /az login/);
});

test("locks: create, list, block deletion, remove", () => {
  let state = run(tidyFresh(), "bash", "az login", "az account set -s Contoso-Prod", "az lock create --name lock-no-delete --lock-type CanNotDelete --resource-group rg-web");
  assert.equal(last(state).ok, true);
  assert.equal(JSON.parse(last(state).output).level, "CanNotDelete");
  state = run(state, "bash", "az lock list --resource-group rg-web --output table");
  assert.match(last(state).output, /^Level\s+Name\s+Notes\s+ResourceGroup/);
  assert.match(last(state).output, /CanNotDelete\s+lock-no-delete\s+rg-web/);
  assert.equal(last(run(state, "bash", "az lock list -g rg-data -o table")).output, "");
  const blocked = run(state, "bash", "az group delete --name rg-web --yes");
  assert.equal(last(blocked).ok, false);
  assert.match(last(blocked).output, /ScopeLocked/);
  assert.ok(blocked.resourceGroups.some((item) => item.name === "rg-web"));
  assert.equal(last(run(state, "bash", "az group delete --name rg-web")).ok, false);
  state = run(state, "bash", "az lock delete --name lock-no-delete --resource-group rg-web");
  assert.equal(state.locks.length, 0);
  state = run(state, "bash", "az group delete -n rg-network -y");
  assert.equal(last(state).ok, true);
  assert.ok(!state.resources.some((item) => item.resourceGroup === "rg-network" && item.subscriptionId === "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10"));
  assert.equal(last(run(state, "bash", "az lock create --name x --lock-type Sometimes -g rg-web")).ok, false);
  assert.equal(last(run(state, "bash", "az lock create --name x --lock-type ReadOnly -g rg-missing")).ok, false);
});

test("PowerShell tags and locks work on the same state", () => {
  let state = run(tidyFresh(), "powershell", "Connect-AzAccount", "Set-AzContext -Subscription Contoso-Prod", `Update-AzTag -ResourceId '${IDS.vm1}' -Operation Merge -Tag @{ owner = 'web-team'; 'cost-centre' = 'CC1042' }`);
  assert.equal(last(state).ok, true, last(state).output);
  assert.deepEqual(state.resources.find((item) => item.name === "vm-web-01")!.tags, { environment: "prod", app: "webshop", owner: "web-team", "cost-centre": "CC1042" });
  assert.equal(last(run(state, "powershell", `Update-AzTag -ResourceId '${IDS.vm1}' -Operation Merge`)).ok, false);
  state = run(state, "powershell", "New-AzResourceLock -LockName lock-no-delete -LockLevel CanNotDelete -ResourceGroupName rg-web", "New-AzResourceLock -LockName lock-no-delete -LockLevel CanNotDelete -ResourceGroupName rg-web -Force", "Get-AzResourceLock");
  assert.equal(state.history.at(-2)!.ok, true);
  assert.match(last(state).output, /lock-no-delete\s+rg-web\s+CanNotDelete/);
  const cli = run(state, "bash", "az login", "az account set -s Contoso-Prod", "az lock list -o tsv --query [].name");
  assert.equal(last(cli).output, "lock-no-delete");
  state = run(state, "powershell", "Remove-AzResourceLock -LockName lock-no-delete -ResourceGroupName rg-web -Force");
  assert.equal(state.locks.length, 0);
});

test("--query null filters find untagged resources", () => {
  const data: Json = [{ n: "a", tags: null }, { n: "b", tags: { owner: "x" } }, { n: "c", tags: { env: "y" } }];
  assert.deepEqual(runQuery("[?tags.owner==null].n", data), ["a", "c"]);
  assert.deepEqual(runQuery("[?tags.owner==`null`].n", data), ["a", "c"]);
  assert.deepEqual(runQuery("[?tags.owner=='x'].n", data), ["b"]);
  assert.deepEqual(runQuery("[?tags.owner!=null].n", data), ["b"]);
  assert.deepEqual(runQuery("[?tags.\"cost-centre\"==null].n", data), ["a", "b", "c"]);
});

test("learner completes module 7", () => {
  let state = run(tidyFresh(), "bash", "az login", "az account set -s Contoso-Prod", "cat owners.txt");
  state = run(state, "bash", "az resource list --query \"[?tags.owner==null].{Name:name, Group:resourceGroup, Type:type}\" --output table");
  assert.deepEqual(tidyDone(state), [false, false, true, false, false]);
  state = applyAction(state, { type: "file.save", name: "tagging-standard.txt", content: STANDARD });
  assert.deepEqual(tidyDone(state), [true, true, true, false, false]);
  state = tagAll(state);
  assert.deepEqual(tidyDone(state), [true, true, true, true, false]);
  state = run(state, "bash", "az lock create --name lock-no-delete --lock-type CanNotDelete --resource-group rg-web");
  assert.deepEqual(tidyDone(state), [true, true, true, true, true]);
  assert.equal(run(state, "bash", "az resource list --query \"[?tags.owner==null].name\" -o tsv").history.at(-1)!.output, "");
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(tidyDone(reloaded!), [true, true, true, true, true]);
});

test("module 7 common mistakes do not pass", () => {
  const state = run(tidyFresh(), "bash", "az login", "az account set -s Contoso-Prod");
  // Replace wipes the app tag, so the resources are not fixed properly.
  const replaced = run(state, "bash", `az tag update --resource-id ${IDS.vm1} --operation Replace --tags owner=web-team environment=prod cost-centre=CC1042`);
  assert.equal(tidyDone(tagAll(replaced))[3], false);
  // Guessing the owner is wrong: the team leads' file says who owns each group.
  let guessed = state;
  for (const item of guessed.resources.filter((resource) => resource.subscriptionId === "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10")) {
    guessed = { ...guessed, resources: guessed.resources.map((resource) => (resource === item ? { ...resource, tags: { owner: "it-team", environment: "prod", "cost-centre": "CC0001" } } : resource)) };
  }
  assert.equal(tidyDone(guessed)[3], false);
  // A leftover owned-by tag next to owner is inconsistent naming.
  const tagged = tagAll(state);
  assert.equal(tidyDone(tagged)[3], true);
  const leftover = run(tagged, "bash", `az tag update --resource-id ${IDS.vm1.replace("vm-web-01", "vm-web-02")} --operation Merge --tags owned-by=web-team`);
  assert.equal(tidyDone(leftover)[3], false);
  // A ReadOnly lock, or a lock on another group, is not the lock the ticket asks for.
  assert.equal(tidyDone(run(state, "bash", "az lock create -n l -t ReadOnly -g rg-web"))[4], false);
  assert.equal(tidyDone(run(state, "bash", "az lock create -n l -t CanNotDelete -g rg-data"))[4], false);
  // Deleting the group is not locking it.
  assert.equal(tidyDone(run(state, "bash", "az group delete -n rg-web -y"))[4], false);
  // Notes without a pattern, an example or all three tags do not count.
  assert.equal(tidyDone(applyAction(state, { type: "file.save", name: "tagging-standard.txt", content: "Tags: owner and environment." }))[1], false);
  assert.equal(tidyDone(applyAction(state, { type: "file.save", name: "tagging-standard.txt", content: "Name things sensibly." }))[0], false);
  // A query that does not look at tags does not count as finding untagged resources.
  assert.equal(tidyDone(run(state, "bash", "az resource list --query \"[].name\""))[2], false);
});

test("saved states from before locks existed still load", () => {
  const old = JSON.parse(JSON.stringify(fresh())) as Partial<CloudState>;
  delete old.locks;
  const accepted = acceptSavedCloud(old);
  assert.ok(accepted);
  assert.deepEqual(accepted!.locks, []);
});

// ---------- Foundation: networking, compute, storage, access, policy, monitoring, cost ----------

const boardProject = findCloudProject("cloud-administration", "cloud-foundations", "what-is-cloud-computing", "explain-the-cloud-to-the-board");
assert.ok(boardProject, "A-H1 project registered");
const board = () => boardProject!.create();
const boardDone = (state: CloudState) => boardProject!.tasks.map((task) => task.check(state));
const IN = (state: CloudState, ...lines: string[]) => run(state, "bash", ...lines);
const signedIn = () => IN(fresh(), "az login", "az account set -s Contoso-Prod");

test("a resource group, network and subnet made in the shell appear in inventory and activity log", () => {
  let state = IN(signedIn(), "az group create -n rg-lab -l westeurope --tags owner=alex", "az network vnet create -g rg-lab -n vnet-lab --address-prefixes 10.30.0.0/16 --subnet-name snet-a --subnet-prefixes 10.30.1.0/24");
  assert.equal(state.history.at(-2)!.ok, true);
  assert.equal(last(state).ok, true);
  state = IN(state, "az resource list -g rg-lab -o tsv --query [].name", "az network vnet subnet create -g rg-lab --vnet-name vnet-lab -n snet-b --address-prefixes 10.30.2.0/24", "az network vnet subnet list -g rg-lab --vnet-name vnet-lab -o tsv --query [].name", "az monitor activity-log list -g rg-lab -o tsv --query [].operationName");
  assert.equal(state.history.at(-4)!.output, "vnet-lab");
  assert.equal(state.history.at(-2)!.output, "snet-a\nsnet-b");
  assert.match(last(state).output, /Create subnet/);
});

test("subnets must fit the address space, not overlap and not be tiny", () => {
  const base = IN(signedIn(), "az group create -n rg-lab -l westeurope", "az network vnet create -g rg-lab -n vnet-lab --address-prefixes 10.30.0.0/16 --subnet-name snet-a --subnet-prefixes 10.30.1.0/24");
  assert.match(last(IN(base, "az network vnet subnet create -g rg-lab --vnet-name vnet-lab -n bad --address-prefixes 192.168.0.0/24")).output, /NetcfgSubnetRangeOutsideVnet/);
  assert.match(last(IN(base, "az network vnet subnet create -g rg-lab --vnet-name vnet-lab -n bad --address-prefixes 10.30.1.128/25")).output, /overlaps subnet 'snet-a'/);
  assert.match(last(IN(base, "az network vnet subnet create -g rg-lab --vnet-name vnet-lab -n bad --address-prefixes 10.30.9.0/30")).output, /too small/);
  assert.match(last(IN(base, "az network vnet create -g rg-lab -n vnet-two --address-prefixes 10.30.0.0/33")).output, /InvalidAddressPrefixFormat/);
});

test("peering needs non-overlapping networks and connects once both directions exist", () => {
  let state = IN(signedIn(), "az network vnet create -g rg-network -n vnet-hub --address-prefixes 10.40.0.0/16", "az network vnet create -g rg-network -n vnet-clash --address-prefixes 10.10.0.0/20");
  state = IN(state, "az network vnet peering create -g rg-network -n hub-to-clash --vnet-name vnet-hub --remote-vnet vnet-clash");
  assert.equal(last(state).ok, true);
  state = IN(state, "az network vnet peering create -g rg-network -n prod-to-clash --vnet-name vnet-prod --remote-vnet vnet-clash");
  assert.match(last(state).output, /VnetAddressSpacesOverlap/);
  state = IN(state, "az network vnet peering create -g rg-network -n prod-to-hub --vnet-name vnet-prod --remote-vnet vnet-hub", "az network vnet peering list -g rg-network --vnet-name vnet-prod -o tsv --query [].peeringState");
  assert.equal(last(state).output, "Initiated");
  state = IN(state, "az network vnet peering create -g rg-network -n hub-to-prod --vnet-name vnet-hub --remote-vnet vnet-prod", "az network vnet peering list -g rg-network --vnet-name vnet-prod -o tsv --query [].peeringState");
  assert.equal(last(state).output, "Connected");
});

test("NSG rules need unique names and priorities per direction, and show in the NSG", () => {
  let state = IN(signedIn(), "az network nsg rule create -g rg-network --nsg-name nsg-prod -n allow-ssh --priority 110 --access Allow --protocol Tcp --destination-port-ranges 22 --source-address-prefixes 10.10.0.0/16");
  assert.equal(last(state).ok, true);
  assert.match(last(IN(state, "az network nsg rule create -g rg-network --nsg-name nsg-prod -n other --priority 110 --protocol Tcp --destination-port-ranges 80")).output, /SecurityRuleConflict/);
  assert.match(last(IN(state, "az network nsg rule create -g rg-network --nsg-name nsg-prod -n allow-ssh --priority 120")).output, /SecurityRuleExists/);
  assert.match(last(IN(state, "az network nsg rule create -g rg-network --nsg-name nsg-prod -n low --priority 50")).output, /SecurityRuleInvalidPriority/);
  state = IN(state, "az network nsg rule list -g rg-network --nsg-name nsg-prod -o tsv --query [].name", "az network nsg rule delete -g rg-network --nsg-name nsg-prod -n allow-ssh", "az network nsg rule list -g rg-network --nsg-name nsg-prod -o tsv --query [].name");
  assert.equal(state.history.at(-3)!.output, "allow-https\nallow-ssh");
  assert.equal(last(state).output, "allow-https");
});

test("VMs need a network in the same region with the subnet, and the Windows name limit applies", () => {
  const base = IN(signedIn(), "az group create -n rg-vm -l westeurope");
  assert.match(last(IN(base, "az vm create -g rg-vm -n vm-a --image Ubuntu2204 --admin-username azureuser")).output, /needs --generate-ssh-keys/);
  assert.match(last(IN(base, "az vm create -g rg-vm -n vm-a --image Ubuntu2204 --admin-username azureuser --generate-ssh-keys --vnet-name vnet-prod --subnet nope --vnet-resource-group rg-network")).output, /Subnet 'nope' was not found/);
  assert.match(last(IN(base, "az vm create -g rg-vm -n vm-a -l northeurope --image Ubuntu2204 --admin-username azureuser --generate-ssh-keys --vnet-name vnet-prod --subnet snet-web")).output, /same region/);
  assert.match(last(IN(base, "az vm create -g rg-vm -n a-very-long-windows-name --image Win2022Datacenter --admin-username azureadmin --admin-password Pa55w0rd-Sim!")).output, /15 characters or fewer/);
  const made = IN(base, "az vm create -g rg-vm -n vm-a --image Ubuntu2204 --admin-username azureuser --generate-ssh-keys --vnet-name vnet-prod --subnet snet-web --size Standard_B1s", "az vm list -g rg-vm -o tsv --query [].name", "az vm show -g rg-vm -n vm-a --query powerState -o tsv");
  assert.equal(made.history.at(-3)!.ok, true);
  assert.equal(made.history.at(-2)!.output, "vm-a");
  assert.equal(last(made).output, "VM running");
});

test("storage accounts: global names, access tier, containers", () => {
  let state = IN(signedIn(), "az storage account create -g rg-web -n Bad_Name");
  assert.match(last(state).output, /AccountNameInvalid/);
  state = IN(state, "az storage account create -g rg-web -n stwebprod01");
  assert.match(last(state).output, /StorageAccountAlreadyTaken/);
  state = IN(state, "az storage account create -g rg-web -n stlogs2026 --sku Standard_LRS --access-tier Cool", "az storage container create --account-name stlogs2026 -n app-logs", "az storage container create --account-name stlogs2026 -n app-logs", "az storage account update -g rg-web -n stlogs2026 --access-tier Hot", "az storage account show -g rg-web -n stlogs2026 --query accessTier -o tsv");
  assert.equal(state.history.at(-3)!.ok, false);
  assert.match(state.history.at(-3)!.output, /ContainerAlreadyExists/);
  assert.equal(last(state).output, "Hot");
  assert.equal(state.storage.find((item) => item.name === "stlogs2026")!.containers.length, 1);
});

test("role assignments change what a person may do at each scope", () => {
  const rgWeb = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-web";
  const rgData = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-data";
  const priya = "priya.shah@contoso.example";
  let state = signedIn();
  assert.equal(canDo(state, priya, "Microsoft.Compute/virtualMachines/write", rgWeb), false);
  assert.equal(canDo(state, priya, "Microsoft.Compute/virtualMachines/read", rgWeb), true);
  state = IN(state, `az role assignment create --assignee ${priya} --role "Virtual Machine Contributor" --scope ${rgWeb}`);
  assert.equal(last(state).ok, true);
  assert.equal(canDo(state, priya, "Microsoft.Compute/virtualMachines/write", rgWeb), true);
  assert.equal(canDo(state, priya, "Microsoft.Compute/virtualMachines/write", rgData), false);
  assert.equal(canDo(state, priya, "Microsoft.Network/virtualNetworks/write", rgWeb), false);
  assert.match(last(IN(state, `az role assignment create --assignee ${priya} --role Wizard`)).output, /RoleDefinitionDoesNotExist/);
  assert.match(last(IN(state, "az role assignment create --assignee nobody@contoso.example --role Reader")).output, /Cannot find user/);
  state = IN(state, `az role assignment list --assignee ${priya} --all -o tsv --query [].roleDefinitionName`, `az role assignment delete --assignee ${priya} --role "Virtual Machine Contributor" --scope ${rgWeb}`);
  assert.equal(state.history.at(-2)!.output, "Reader\nVirtual Machine Contributor");
  assert.equal(canDo(state, priya, "Microsoft.Compute/virtualMachines/write", rgWeb), false);
});

test("policy denies resources outside the allowed locations and without the required tag", () => {
  let state = IN(signedIn(), "az policy assignment create --name locs --policy allowed-locations --params \"westeurope uksouth\"", "az group create -n rg-us -l eastus");
  assert.match(last(state).output, /RequestDisallowedByPolicy/);
  state = IN(state, "az policy assignment create --name need-owner --policy require-tag --params owner", "az storage account create -g rg-web -n stnotag2026");
  assert.match(last(state).output, /tag 'owner' is missing/);
  state = IN(state, "az storage account create -g rg-web -n sttagged2026 --tags owner=alex", "az policy assignment list -o tsv --query [].name");
  assert.equal(state.history.at(-2)!.ok, true);
  assert.equal(last(state).output, "locs\nneed-owner");
});

test("metric alerts, metrics and the activity log", () => {
  const vmId = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-web/providers/Microsoft.Compute/virtualMachines/vm-web-01";
  let state = IN(signedIn(), `az monitor metrics alert create -g rg-web -n cpu-high --scopes ${vmId} --condition "avg Percentage CPU > 80" --severity 2`);
  assert.equal(last(state).ok, true);
  assert.match(last(IN(state, `az monitor metrics alert create -g rg-web -n bad --scopes ${vmId} --condition "avg Nonsense > 5"`)).output, /InvalidCondition/);
  state = IN(state, "az monitor metrics alert list -g rg-web -o tsv --query [].name", `az monitor metrics list --resource ${vmId} --metric "Percentage CPU"`, "az vm deallocate -g rg-web -n vm-web-01", `az monitor metrics list --resource ${vmId} --metric "Percentage CPU" --query value`);
  assert.equal(state.history.at(-4)!.output, "cpu-high");
  assert.match(state.history.at(-3)!.output, /"average"/);
  assert.match(last(state).output, /"timeseries": \[\]/);
});

test("the portal form runs the same operation as the shell, and the shell sees it", () => {
  let state = signedIn();
  state = applyAction(state, { type: "portal.op", op: "group.create", params: { name: "rg-portal", location: "uksouth", subscription: "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10" } });
  state = applyAction(state, { type: "portal.op", op: "storage.create", params: { name: "stportal2026", "resource-group": "rg-portal", sku: "Standard_LRS" } });
  state = IN(state, "az storage account list -g rg-portal -o tsv --query [].name");
  assert.equal(last(state).output, "stportal2026");
  const failed = applyAction(state, { type: "portal.op", op: "storage.create", params: { name: "stportal2026", "resource-group": "rg-portal" } });
  assert.match(failed.notifications.at(-1)!, /^Failed: .*StorageAccountAlreadyTaken/);
});

test("cost view: deallocating stops compute, stopping does not", () => {
  const stopped = IN(board(), "az login", "az vm stop -g rg-dev-sandbox -n vm-test-01", "az consumption usage list -o tsv --query [].meterName");
  assert.match(last(stopped).output, /Compute \(Standard_D4s_v5\)/);
  const deallocated = IN(board(), "az login", "az vm deallocate -g rg-dev-sandbox -n vm-test-01", "az consumption usage list -o tsv --query [].meterName");
  assert.doesNotMatch(last(deallocated).output, /Compute/);
  assert.match(last(deallocated).output, /Managed disk/);
});

test("A-H1 board project: the whole job, step by step", () => {
  let state = board();
  assert.deepEqual(boardDone(state), [false, false, false, false, false, false]);
  state = IN(state, "az login", "az account set -s Contoso-Prod");
  assert.deepEqual(boardDone(state).slice(0, 2), [true, false]);
  state = IN(state, "az resource list -o table");
  assert.equal(boardDone(state)[1], true);
  const notes = [
    "| Resource type | Model | Who manages what |",
    "| Virtual machine (Microsoft.Compute/virtualMachines) | IaaS | We patch and secure the operating system; Azure runs the hardware |",
    "| SQL database (Microsoft.Sql) | PaaS | Azure manages the operating system, patching and platform; we manage the data and access |",
    "| Storage account (Microsoft.Storage) | IaaS | |",
    "| Virtual network (Microsoft.Network/virtualNetworks) | IaaS | |",
  ].join("\n");
  state = applyAction(state, { type: "file.save", name: "board-notes.md", content: notes });
  assert.deepEqual(boardDone(state).slice(2, 4), [true, true]);
  state = IN(state, "az account set -s Contoso-Dev", "az vm deallocate -g rg-dev-sandbox -n vm-test-01");
  assert.equal(boardDone(state)[4], true);
  assert.equal(boardDone(state)[5], false);
  state = IN(state, "az consumption usage list -o table");
  assert.deepEqual(boardDone(state), [true, true, true, true, true, true]);
});

test("A-H1 board project: the mistakes the lessons warn about do not pass", () => {
  const base = IN(board(), "az login");
  // Listing the dev subscription is not the production inventory.
  assert.equal(boardDone(IN(base, "az resource list"))[1], false);
  // Stopping the VM (or shutting it down inside Windows) is still billed.
  const stopped = IN(base, "az vm stop -g rg-dev-sandbox -n vm-test-01", "az consumption usage list");
  assert.equal(boardDone(stopped)[4], false);
  assert.equal(boardDone(stopped)[5], false);
  // The cost view before deallocating still shows the compute charge.
  const before = IN(base, "az consumption usage list", "az vm deallocate -g rg-dev-sandbox -n vm-test-01");
  assert.equal(boardDone(before)[5], false);
  const save = (content: string) => boardDone(applyAction(base, { type: "file.save", name: "board-notes.md", content }));
  // SQL as IaaS, VM as PaaS, or two models on one line, do not count.
  assert.equal(save("Virtual machine: PaaS\nSQL database: IaaS\nStorage account: IaaS\nVirtual network: IaaS")[2], false);
  assert.equal(save("Virtual machine and SQL database: IaaS or PaaS\nStorage account: IaaS\nVirtual network: IaaS")[2], false);
  // A responsibility line that blames the wrong party does not count.
  assert.equal(save("Virtual machine: IaaS, Azure patches the operating system\nSQL database: PaaS, we patch it")[3], false);
});

test("A-H1 board project: state survives a reload", () => {
  const state = IN(board(), "az login", "az account set -s Contoso-Prod", "az resource list", "az vm deallocate -g rg-dev-sandbox -n vm-test-01 --subscription Contoso-Dev");
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(boardDone(reloaded!), boardDone(state));
  assert.equal(reloaded!.vms.find((vm) => vm.name === "vm-test-01")!.powerState, "stopped");
});

test("saved states from before the foundation still load with empty services", () => {
  const old = JSON.parse(JSON.stringify(fresh())) as Record<string, unknown>;
  for (const key of ["vnets", "nsgs", "vms", "storage", "roleAssignments", "policies", "alerts", "activity"]) delete old[key];
  const accepted = acceptSavedCloud(old);
  assert.ok(accepted);
  assert.deepEqual(accepted!.vms, []);
  assert.deepEqual(accepted!.activity, []);
});

// ---- Module 2: Map Who Secures What ----
const who = findCloudProject("cloud-administration", "cloud-foundations", "shared-responsibility-and-cloud-security-basics", "map-who-secures-what");
assert.ok(who, "module 2 project registered");
const whoFresh = () => who!.create();
const whoDone = (state: CloudState) => who!.tasks.map((task) => task.check(state));
const RG_DATA = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-data";
const WHO_NOTES = `SQL server sql-contoso-prod (PaaS)\nSQL server: Microsoft secures the data centre, the hardware and patches the operating system and database engine.\nSQL server: Contoso secures the data, who has access and the firewall rules.\nDuties that always stay with the customer in every model: data, identities and accounts, and devices.\n`;
const whoSetup = (state: CloudState) => run(state, "bash", "az login", "az account set --subscription Contoso-Prod");

test("module 2 starts with a leaver's access on rg-data and nothing done", () => {
  assert.deepEqual(whoDone(whoFresh()), [false, false, false, false, false, false]);
  const state = run(whoSetup(whoFresh()), "bash", `az role assignment list --scope ${RG_DATA} --output table`);
  assert.match(last(state).output, /sam\.okafor@contoso\.example\s+Contributor/);
  assert.match(last(state).output, /priya\.shah@contoso\.example\s+Reader/);
  assert.match(whoFresh().files["staff-changes.txt"], /left Contoso/);
});

test("module 2 completes when the learner does the work", () => {
  let state = run(whoSetup(whoFresh()), "bash", "az resource list --resource-group rg-data --output table");
  assert.match(last(state).output, /sql-contoso-prod/);
  state = run(state, "bash", `az role assignment list --scope ${RG_DATA} --output table`, `az role assignment delete --assignee sam.okafor@contoso.example --role Contributor --scope ${RG_DATA}`, "az lock create --name lock-data --lock-type CanNotDelete --resource-group rg-data");
  assert.equal(last(state).ok, true);
  state = applyAction(state, { type: "file.save", name: "responsibility-map.txt", content: WHO_NOTES });
  assert.deepEqual(whoDone(state), [true, true, true, true, true, true]);
  // The work survives a reload.
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(whoDone(reloaded!), [true, true, true, true, true, true]);
});

test("module 2 mistakes do not pass", () => {
  const base = whoSetup(whoFresh());
  // Listing the wrong group, or before choosing Contoso-Prod, is not the inventory.
  assert.equal(whoDone(run(base, "bash", "az resource list --resource-group rg-web"))[0], false);
  assert.equal(whoDone(run(whoFresh(), "bash", "az login", "az resource list -g rg-data"))[0], false);
  // Removing the auditor's Reader role instead of the leaver's access.
  let wrong = run(base, "bash", `az role assignment delete --assignee priya.shah@contoso.example --role Reader --scope ${RG_DATA}`);
  assert.equal(whoDone(wrong)[2], false);
  // A ReadOnly lock, or a lock on the wrong group, is not the protection asked for.
  wrong = run(base, "bash", "az lock create --name l1 --lock-type ReadOnly -g rg-data", "az lock create --name l2 --lock-type CanNotDelete -g rg-web");
  assert.equal(whoDone(wrong)[3], false);
  // Notes that give the customer the provider's duties, or leave out the always-yours duties.
  const bad = applyAction(base, { type: "file.save", name: "responsibility-map.txt", content: "SQL server: we patch the operating system and the database engine.\nSQL server: Microsoft secures the building.\n" });
  assert.equal(whoDone(bad)[4], false);
  assert.equal(whoDone(bad)[5], false);
});

// ---------- A-H5: Connect to a New Server ----------

const srvProject = findCloudProject("cloud-administration", "cloud-foundations", "networking-and-linux-essentials-for-cloud", "connect-to-a-new-server")!;
const srvDone = (state: CloudState) => srvProject.tasks.map((task) => task.check(state));
const SRV_GUIDE = `Connection guide for vm-web-03 (Jamal)
vm-web-03 runs Ubuntu Linux, so use SSH, not RDP. SSH uses TCP port 22.
The private address 10.10.1.6 only works inside the virtual network, so from home it times out. Use the public address 203.0.113.25.
Port 22 is allowed in nsg-prod from 198.51.100.7/32 only.
ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25
`;
const SRV_RULE = "az network nsg rule create -g rg-network --nsg-name nsg-prod -n allow-ssh-jamal --priority 110 --access Allow --protocol Tcp --direction Inbound --source-address-prefixes 198.51.100.7/32 --destination-port-ranges 22";
function srvStart() {
  return run(srvProject.create(), "bash", "az login", "az account set --subscription Contoso-Prod");
}

test("module 5 starts with Jamal's server, a request file and nothing done", () => {
  const state = srvProject.create();
  assert.deepEqual(srvDone(state), [false, false, false, false, false, false, false]);
  assert.match(state.files["jamal-request.txt"], /198\.51\.100\.7/);
  const shown = run(srvStart(), "bash", "az vm show -d -g rg-web -n vm-web-03");
  assert.match(last(shown).output, /"privateIps": "10\.10\.1\.6"/);
  assert.match(last(shown).output, /"publicIps": "203\.0\.113\.25"/);
  assert.match(last(shown).output, /"osType": "Linux"/);
  assert.match(last(run(srvStart(), "bash", "az vm show -g rg-web -n vm-web-03")).output, /^((?!publicIps)[\s\S])*$/);
});

test("module 5: the port is closed until the rule exists, then ssh works", () => {
  let state = run(srvStart(), "bash", "ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab");
  assert.ok(".ssh/cloud-lab" in state.files && ".ssh/cloud-lab.pub" in state.files);
  state = run(state, "powershell", "Test-NetConnection -ComputerName 203.0.113.25 -Port 22");
  assert.match(last(state).output, /TcpTestSucceeded : False/);
  state = run(state, "bash", "ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /Connection timed out/);
  state = run(state, "bash", SRV_RULE);
  assert.equal(last(state).ok, true);
  state = run(state, "powershell", "Test-NetConnection -ComputerName 203.0.113.25 -Port 22");
  assert.match(last(state).output, /TcpTestSucceeded : True/);
  state = run(state, "bash", "ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25");
  assert.equal(last(state).ok, true);
  assert.match(last(state).output, /azureuser@vm-web-03/);
});

test("module 5: the mistakes in the lessons fail the way the real tools fail", () => {
  let state = run(srvStart(), "bash", "ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab", SRV_RULE);
  // The private address does not answer from the internet.
  state = run(state, "bash", "ssh -i ~/.ssh/cloud-lab azureuser@10.10.1.6");
  assert.match(last(state).output, /timed out/);
  // Wrong user name, then a missing key.
  state = run(state, "bash", "ssh -i ~/.ssh/cloud-lab ubuntu@203.0.113.25");
  assert.match(last(state).output, /Permission denied \(publickey\)/);
  state = run(state, "bash", "ssh -i ~/.ssh/nope azureuser@203.0.113.25");
  assert.match(last(state).output, /not accessible/);
  // SSH to the Windows server: the port is not allowed there either way, and RDP port 3389 is still closed.
  state = run(state, "powershell", "Test-NetConnection -ComputerName 203.0.113.30 -Port 3389");
  assert.match(last(state).output, /TcpTestSucceeded : False/);
  assert.equal(srvDone(state)[5], false);
  // A stopped server does not answer.
  state = run(state, "bash", "az vm deallocate -g rg-web -n vm-web-03");
  state = run(state, "powershell", "Test-NetConnection -ComputerName 203.0.113.25 -Port 22");
  assert.match(last(state).output, /TcpTestSucceeded : False/);
});

test("module 5: wrong firewall rules do not pass the checks", () => {
  const base = run(srvStart(), "bash", "ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab");
  const rule = (extra: string) => `az network nsg rule create -g rg-network --nsg-name nsg-prod -n r1 --priority 120 --access Allow --protocol Tcp --direction Inbound ${extra}`;
  assert.equal(srvDone(run(base, "bash", rule("--source-address-prefixes * --destination-port-ranges 22")))[3], false);
  assert.equal(srvDone(run(base, "bash", rule("--source-address-prefixes 0.0.0.0/0 --destination-port-ranges 22")))[3], false);
  assert.equal(srvDone(run(base, "bash", rule("--source-address-prefixes 198.51.100.7/32 --destination-port-ranges 3389")))[3], false);
  // Narrow rule plus a wide one is not least privilege.
  assert.equal(srvDone(run(base, "bash", SRV_RULE, rule("--source-address-prefixes * --destination-port-ranges 22")))[3], false);
  assert.equal(srvDone(run(base, "bash", SRV_RULE))[3], true);
  // The wrong server or the wrong subscription is not the work.
  assert.equal(srvDone(run(srvProject.create(), "bash", "az login", "az vm list -g rg-web"))[0], false);
  assert.equal(srvDone(run(srvStart(), "bash", "az vm show -d -g rg-web -n vm-web-01"))[1], false);
});

test("module 5: the guide must name the server, tool, port, addresses and the command", () => {
  const base = srvStart();
  assert.equal(srvDone(applyAction(base, { type: "file.save", name: "connection-guide.txt", content: SRV_GUIDE }))[6], true);
  const rdp = SRV_GUIDE.replace("ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25", "mstsc /v:203.0.113.25");
  assert.equal(srvDone(applyAction(base, { type: "file.save", name: "connection-guide.txt", content: rdp }))[6], false);
  const privateAddr = SRV_GUIDE.replace("azureuser@203.0.113.25", "azureuser@10.10.1.6");
  assert.equal(srvDone(applyAction(base, { type: "file.save", name: "connection-guide.txt", content: privateAddr }))[6], false);
});

test("module 5: a learner completing it, and state surviving a reload", () => {
  let state = run(
    srvStart(),
    "bash",
    "az vm list -g rg-web --output table",
    "az vm show -d -g rg-web -n vm-web-03",
    "ssh-keygen -t ed25519 -f ~/.ssh/cloud-lab",
    SRV_RULE,
    "ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25",
  );
  state = run(state, "powershell", "Test-NetConnection -ComputerName 203.0.113.25 -Port 22");
  state = applyAction(state, { type: "file.save", name: "connection-guide.txt", content: SRV_GUIDE });
  assert.deepEqual(srvDone(state), [true, true, true, true, true, true, true]);
  assert.deepEqual(srvDone(acceptSavedCloud(JSON.parse(JSON.stringify(state)))!), [true, true, true, true, true, true, true]);
});

// ---- Module 4: Choose a Region for a New App ----
const region = findCloudProject("cloud-administration", "cloud-foundations", "regions-and-availability-zones", "choose-a-region-for-a-new-app");
assert.ok(region, "module 4 project registered");
const regionFresh = () => region!.create();
const regionDone = (state: CloudState) => region!.tasks.map((task) => task.check(state));
const REGION_NOTES = `Region choice: the shop runs in uksouth (London) because most customers are in the UK, so latency is lowest, and it keeps customer data in the UK, which meets the residency rule.\nRecovery: ukwest is the paired region. Zones are only inside one region, so losing a whole region needs a second region.\nRTO is a few hours of downtime. RPO is a few minutes of orders, so the database must replicate often.\n`;
const regionBuild = (state: CloudState) =>
  run(
    state,
    "bash",
    "az login",
    "az account set --subscription Contoso-Prod",
    "az account list-locations --output table",
    "az group list --output table",
    "az policy assignment create --name uk-eu-only --policy allowed-locations --params \"uksouth ukwest northeurope westeurope\"",
    "az group create --name rg-shop --location uksouth",
    "az vm create --resource-group rg-shop --name vm-shop-1 --image Ubuntu2204 --zone 1 --admin-username azureuser --generate-ssh-keys",
    "az vm create --resource-group rg-shop --name vm-shop-2 --image Ubuntu2204 --zone 2 --admin-username azureuser --generate-ssh-keys",
    "az storage account create --name stshopphotos01 --resource-group rg-shop --sku Standard_GRS",
  );

test("module 4 starts with the agency's draft and nothing done", () => {
  assert.deepEqual(regionDone(regionFresh()), [false, false, false, false, false, false, false, false]);
  assert.match(regionFresh().files["first-draft-layout.txt"], /eastus/);
});

test("module 4 completes when the learner builds the shop and writes the decision", () => {
  let state = regionBuild(regionFresh());
  state.history.forEach((entry) => assert.equal(entry.ok, true, entry.input + " -> " + entry.output));
  assert.deepEqual(regionDone(state).slice(0, 5), [true, true, true, true, true]);
  state = applyAction(state, { type: "file.save", name: "region-decision.txt", content: REGION_NOTES });
  assert.deepEqual(regionDone(state), [true, true, true, true, true, true, true, true]);
  assert.match(run(state, "bash", "az vm list --resource-group rg-shop --output table").history.at(-1)!.output, /vm-shop-2\s.*2/);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(regionDone(reloaded!), [true, true, true, true, true, true, true, true]);
});

test("module 4 mistakes do not pass", () => {
  const base = run(regionFresh(), "bash", "az login", "az account set --subscription Contoso-Prod");
  // A policy that allows the United States, or a policy without uksouth, is not the UK and EU rule.
  assert.equal(regionDone(run(base, "bash", "az policy assignment create --name p --policy allowed-locations --params \"uksouth eastus\""))[1], false);
  assert.equal(regionDone(run(base, "bash", "az policy assignment create --name p --policy allowed-locations --params \"northeurope westeurope\""))[1], false);
  // With the policy in place the portal default region is refused.
  let state = run(base, "bash", "az policy assignment create --name p --policy allowed-locations --params \"uksouth ukwest\"", "az group create --name rg-shop --location eastus");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /RequestDisallowedByPolicy/);
  // Both web servers in zone 1 is not high availability. A zone cannot be used in ukwest, and a zone must be 1, 2 or 3.
  state = run(base, "bash", "az group create --name rg-shop --location uksouth", "az vm create -g rg-shop -n vm-shop-1 --zone 1 --admin-username a --generate-ssh-keys", "az vm create -g rg-shop -n vm-shop-2 --zone 1 --admin-username a --generate-ssh-keys");
  assert.equal(regionDone(state)[3], false);
  state = run(state, "bash", "az vm create -g rg-shop -n vm-x --location ukwest --zone 1 --admin-username a --generate-ssh-keys");
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /does not support availability zones/);
  assert.equal(run(state, "bash", "az vm create -g rg-shop -n vm-y --zone 4 --admin-username a --generate-ssh-keys").history.at(-1)!.ok, false);
  // Locally redundant photo storage is not copied to the pair.
  state = run(base, "bash", "az group create --name rg-shop --location uksouth", "az storage account create --name stshopphotos01 --resource-group rg-shop");
  assert.equal(regionDone(state)[4], false);
  // Notes that treat zones as disaster recovery, or leave out the objectives.
  const bad = applyAction(base, { type: "file.save", name: "region-decision.txt", content: "We picked eastus because it is the default.\nZones are our disaster recovery.\n" });
  assert.deepEqual(regionDone(bad).slice(5), [false, false, false]);
});

// ---------- A-H8: Estimate the Monthly Cost ----------

const costProject = findCloudProject("cloud-administration", "cloud-foundations", "cloud-pricing-and-billing-basics", "estimate-the-monthly-cost")!;
const costDone = (state: CloudState) => costProject.tasks.map((task) => task.check(state));
const COST_NOTES = `VM compute: 2 x vm-web (Standard_B2s) = 60
Disks: 2 x 5 = 10
Public IP: pip-web-01 = 3
Storage: stwebprod01 Hot = 2
Total: 75 a month for rg-web
Assumptions: West Europe, Linux, 730 hours a month, pay-as-you-go with no commitment.
Risk: traffic doubles after launch, so outbound data costs more.
Risk: a server or disk left running after the project ends.
Risk: resources with no owner tag, so nobody notices the charge.
`;
const costStart = () => run(costProject.create(), "bash", "az login", "az account set --subscription Contoso-Prod");

test("module 8 starts with the price sheet, an idle dev server and nothing done", () => {
  const state = costProject.create();
  assert.deepEqual(costDone(state), [false, false, false, false, false, false]);
  assert.match(state.files["prices.txt"], /Standard_B2s/);
  assert.match(state.files["tom-request.txt"], /idle/);
  assert.equal(state.vms.find((vm) => vm.name === "vm-test-01")!.powerState, "running");
  const usage = run(costStart(), "bash", "az consumption usage list --output table");
  assert.match(last(usage).output, /Compute \(Standard_B2s\)/);
});

test("module 8 completes when the learner does the work, and survives a reload", () => {
  let state = run(costStart(), "bash", "az resource list --resource-group rg-web --output table", "az consumption usage list --output table");
  assert.match(last(state).output, /pip-web-01/);
  state = run(state, "bash", "az account set --subscription Contoso-Dev", "az vm deallocate -g rg-dev-sandbox -n vm-test-01");
  assert.equal(last(state).ok, true);
  state = applyAction(state, { type: "file.save", name: "estimate.txt", content: COST_NOTES });
  assert.deepEqual(costDone(state), [true, true, true, true, true, true]);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(costDone(reloaded!), [true, true, true, true, true, true]);
});

test("module 8 mistakes from the lessons do not pass", () => {
  const base = costStart();
  // Listing another group, or before choosing Contoso-Prod, is not the inventory.
  assert.equal(costDone(run(base, "bash", "az resource list -g rg-data"))[0], false);
  assert.equal(costDone(run(costProject.create(), "bash", "az login", "az resource list -g rg-web"))[0], false);
  // Stopping a VM is not deallocating it: compute keeps billing. Deleting is not what was asked.
  const stopped = run(base, "bash", "az account set --subscription Contoso-Dev", "az vm stop -g rg-dev-sandbox -n vm-test-01");
  assert.equal(costDone(stopped)[3], false);
  // Adding the dev server's cost to the web total is wrong, and so is leaving out the disks, IP or storage.
  const wrongTotal = COST_NOTES.replace("Total: 75", "Total: 215");
  assert.equal(costDone(applyAction(base, { type: "file.save", name: "estimate.txt", content: wrongTotal }))[2], false);
  const noDisks = COST_NOTES.replace("Total: 75", "Total: 63").replace(/Disks:.*\n/, "");
  assert.equal(costDone(applyAction(base, { type: "file.save", name: "estimate.txt", content: noDisks }))[2], false);
  // Assumptions that leave out the hours or the pricing option, and risks that repeat one idea.
  const thin = "Assumptions: West Europe, Linux.\nRisk: traffic doubles.\nRisk: more downloads and egress.\nRisk: bandwidth grows.\n";
  const thinState = applyAction(base, { type: "file.save", name: "estimate.txt", content: thin });
  assert.equal(costDone(thinState)[4], false);
  assert.equal(costDone(thinState)[5], false);
});

// ---- Module 9: Explain the Access Model ----
const access = findCloudProject("cloud-administration", "identity-and-access", "identity-and-access-fundamentals", "explain-the-access-model");
assert.ok(access, "module 9 project registered");
const accessDone = (state: CloudState) => access!.tasks.map((task) => task.check(state));
const A_SUB = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10";
const MODEL = `Access model for Contoso-Prod
Authentication proves who you are: the sign-in with a password and a second factor at our identity provider.
Authorization decides what you may do once you are in: your role and its scope.
Least privilege: Jordan Lee restarts web servers, so Jordan holds Virtual Machine Contributor on rg-web only, not Contributor on the subscription.
Least privilege: the shared platform-admin account is retired; each platform engineer is a named person, so the log shows who acted.
Single sign-on: staff sign in once to the directory (Microsoft Entra ID, our identity provider) and every app trusts it.
`;
function accessFix(state: CloudState) {
  return run(
    state,
    "bash",
    "az login",
    "az account set --subscription Contoso-Prod",
    `az role assignment list --scope ${A_SUB} --output table`,
    `az role assignment create --assignee jordan.lee@contoso.example --role "Virtual Machine Contributor" --resource-group rg-web`,
    `az role assignment delete --assignee jordan.lee@contoso.example --role Contributor --scope ${A_SUB}`,
    `az role assignment create --assignee sam.okafor@contoso.example --role Contributor --resource-group rg-network`,
    `az role assignment delete --assignee platform-admin@contoso.example --role Owner --scope ${A_SUB}`,
    `az role assignment delete --assignee leo.brandt@contoso.example --role Contributor --scope ${A_SUB}/resourceGroups/rg-data`,
  );
}

test("module 9 starts with the access problems and Priya's request", () => {
  const state = run(access!.create(), "bash", "az login", "az account set --subscription Contoso-Prod", `az role assignment list --scope ${A_SUB} --output table`);
  assert.match(last(state).output, /jordan\.lee@contoso\.example\s+Contributor/);
  assert.match(last(state).output, /platform-admin@contoso\.example\s+Owner/);
  assert.match(access!.create().files["priya-request.txt"], /shared admin account/);
  assert.deepEqual(accessDone(access!.create()), [false, false, false, false, false]);
});

test("module 9 completes when the learner fixes the access and writes the model", () => {
  let state = accessFix(access!.create());
  state.history.forEach((entry) => assert.equal(entry.ok, true, entry.input + " -> " + entry.output));
  assert.deepEqual(accessDone(state), [true, true, true, true, false]);
  state = applyAction(state, { type: "file.save", name: "access-model.txt", content: MODEL });
  assert.deepEqual(accessDone(state), [true, true, true, true, true]);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(accessDone(reloaded!), [true, true, true, true, true]);
  // The role limited to rg-web can restart VMs there but cannot grant roles.
  const jordan = "jordan.lee@contoso.example";
  assert.equal(canDo(state, jordan, "Microsoft.Compute/virtualMachines/restart/action", `${A_SUB}/resourceGroups/rg-web`), true);
  assert.equal(canDo(state, jordan, "Microsoft.Compute/virtualMachines/restart/action", `${A_SUB}/resourceGroups/rg-data`), false);
});

test("module 9 mistakes do not pass", () => {
  const base = run(access!.create(), "bash", "az login", "az account set --subscription Contoso-Prod");
  // Removing Jordan's access without a replacement, or adding the narrow role and keeping Contributor.
  let state = run(base, "bash", `az role assignment delete --assignee jordan.lee@contoso.example --role Contributor --scope ${A_SUB}`);
  assert.equal(accessDone(state)[1], false);
  state = run(base, "bash", `az role assignment create --assignee jordan.lee@contoso.example --role "Virtual Machine Contributor" --resource-group rg-web`);
  assert.equal(accessDone(state)[1], false);
  // Granting Owner or subscription-wide rights to a named person just moves the shared account.
  state = run(base, "bash", `az role assignment delete --assignee platform-admin@contoso.example --role Owner --scope ${A_SUB}`, `az role assignment create --assignee sam.okafor@contoso.example --role Owner`);
  assert.equal(accessDone(state)[2], false);
  state = run(base, "bash", `az role assignment delete --assignee platform-admin@contoso.example --role Owner --scope ${A_SUB}`);
  assert.equal(accessDone(state)[2], false);
  // Deleting Leo's access with the wrong scope fails, and deleting someone else's access is not allowed to pass.
  state = run(base, "bash", `az role assignment delete --assignee leo.brandt@contoso.example --role Contributor --scope ${A_SUB}`);
  assert.equal(last(state).ok, false);
  assert.equal(accessDone(state)[3], false);
  state = accessFix(access!.create());
  state = run(state, "bash", `az role assignment delete --assignee finance.analyst@contoso.example --role Reader --scope ${A_SUB}`);
  assert.deepEqual(accessDone(state).slice(1, 4), [false, false, false]);
  // The role assignment commands accept --resource-group, and refuse a group that does not exist.
  assert.equal(last(run(base, "bash", `az role assignment create --assignee jordan.lee@contoso.example --role Reader --resource-group rg-nope`)).ok, false);
  // Notes that confuse authentication with authorization, or skip the examples, do not pass.
  const bad = applyAction(accessFix(access!.create()), { type: "file.save", name: "access-model.txt", content: "Authentication is what you may do.\nSSO is one password.\n" });
  assert.equal(accessDone(bad)[4], false);
});

// ---- Module 10: Onboard the New Starters ----
const starters = findCloudProject("cloud-administration", "identity-and-access", "microsoft-entra-id-tenants-users-and-groups", "onboard-the-new-starters");
assert.ok(starters, "module 10 project registered");
const startersDone = (state: CloudState) => starters!.tasks.map((task) => task.check(state));
const NAMES: [string, string][] = [["Ana Silva", "ana.silva"], ["Ben Okoye", "ben.okoye"], ["Chen Wei", "chen.wei"], ["Dara Cole", "dara.cole"], ["Eli Park", "eli.park"]];
const createCmd = (name: string, upn: string) => `az ad user create --display-name "${name}" --user-principal-name ${upn}@contoso.com --password "Temp#2026pass" --force-change-password-next-sign-in true`;
const startersBase = () => run(starters!.create(), "bash", "az login", "az account show");
function addStarters(state: CloudState) {
  let next = run(state, "bash", ...NAMES.map(([name, upn]) => createCmd(name, upn)));
  next = run(next, "powershell", 'Connect-MgGraph -Scopes "User.ReadWrite.All"', ...NAMES.map(([, upn]) => `Update-MgUser -UserId ${upn}@contoso.com -Department Finance -UsageLocation GB`));
  return next;
}
function memberOps(state: CloudState) {
  let next = state;
  for (const [, upn] of NAMES) next = run(next, "bash", `az ad group member add --group SG-Finance-Users --member-id ${upn}@contoso.com`);
  return run(next, "bash", "az ad group owner add --group SG-Finance-Users --owner-object-id grace.liu@contoso.com");
}
const freeLeavers = (state: CloudState) => run(state, "bash", "az ad group member remove --group SG-M365-Staff --member-id mia.torres@contoso.com", "az ad group member remove --group SG-M365-Staff --member-id owen.clarke@contoso.com", "az ad group member remove --group SG-M365-Staff --member-id yusuf.demir@contoso.com");
function completeStarters() {
  let state = addStarters(startersBase());
  state = memberOps(state);
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "User.Invite.All"', 'New-MgInvitation -InvitedUserEmailAddress "sam.reyes@fabrikam.example" -InviteRedirectUrl "https://myapps.microsoft.com" -SendInvitationMessage');
  const sam = state.directory!.users.find((user) => user.userType === "Guest")!;
  state = run(state, "bash", `az ad group member add --group SG-Finance-Reporting --member-id ${sam.id}`);
  state = freeLeavers(state);
  state = applyAction(state, { type: "portal.op", op: "entra.group.license.add", params: { group: "SG-Finance-Users", sku: "Microsoft 365 E3", subscription: "" } });
  return applyAction(state, { type: "file.save", name: "onboarding-record.txt", content: "Created five Finance starters; added to SG-Finance-Users, owner Grace Liu.\nSam Reyes is a Fabrikam contractor guest in SG-Finance-Reporting only; access ends on 2027-01-21 after a review.\nMicrosoft 365 license: freed three seats from leavers, then assigned the license to the group.\n" });
}

test("module 10 starts with nothing done and the tenant seeded", () => {
  const state = starters!.create();
  assert.deepEqual(startersDone(state), [false, false, false, false, false, false, false]);
  assert.equal(state.directory!.users.length, 18);
  assert.match(state.files["grace-message.txt"], /Monday starters/);
});

test("module 10 az ad user create validates domain, password and duplicates", () => {
  let state = startersBase();
  state = run(state, "bash", `az ad user create --display-name "Ana Silva" --user-principal-name ana.silva@contoso.co --password "Temp#2026pass"`);
  assert.equal(last(state).ok, false);
  assert.match(last(state).output, /verified domain names/);
  state = run(state, "bash", `az ad user create --display-name "Ana Silva" --user-principal-name ana.silva@contoso-finance.com --password "Temp#2026pass"`);
  assert.match(last(state).output, /verified domain names/);
  state = run(state, "bash", `az ad user create --display-name "Ana Silva" --user-principal-name ana.silva@contoso.com --password "short"`);
  assert.match(last(state).output, /password complexity/);
  state = run(state, "bash", createCmd("Ana Silva", "ana.silva"));
  assert.equal(last(state).ok, true);
  assert.match(last(state).output, /"userPrincipalName": "ana.silva@contoso.com"/);
  state = run(state, "bash", createCmd("Ana Silva", "ana.silva"));
  assert.match(last(state).output, /already exists/);
  state = run(state, "bash", "az ad user show --id ana.silva@contoso.com --query \"{name:displayName, id:id}\" --output table");
  assert.match(last(state).output, /Ana Silva/);
});

test("module 10 signed-out az ad commands ask for az login", () => {
  const state = run(starters!.create(), "bash", "az ad user list");
  assert.match(last(state).output, /Please run 'az login'/);
});

test("module 10 Graph PowerShell needs a connection and the right scope", () => {
  let state = run(startersBase(), "powershell", "Get-MgUser");
  assert.match(last(state).output, /Connect-MgGraph/);
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "Domain.Read.All"', "Get-MgUser");
  assert.match(last(state).output, /Insufficient privileges/);
  state = run(state, "powershell", "Get-MgDomain");
  assert.match(last(state).output, /contoso-finance.com\s+False/);
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "User.ReadWrite.All"', "Get-MgUser -Filter \"department eq 'Finance'\"");
  assert.equal(last(state).ok, true);
  state = run(state, "powershell", 'New-MgInvitation -InvitedUserEmailAddress "sam.reyes@fabrikam.example" -InviteRedirectUrl "https://myapps.microsoft.com"');
  assert.match(last(state).output, /Insufficient privileges/);
});

test("module 10 invitations create a guest with a #EXT# name", () => {
  let state = run(startersBase(), "powershell", 'Connect-MgGraph -Scopes "User.Invite.All"', 'New-MgInvitation -InvitedUserEmailAddress "sam.reyes@fabrikam.example" -InviteRedirectUrl "https://myapps.microsoft.com" -SendInvitationMessage');
  assert.match(last(state).output, /PendingAcceptance/);
  const guest = state.directory!.users.find((user) => user.userType === "Guest")!;
  assert.match(guest.upn, /#EXT#@contoso.onmicrosoft.com$/);
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "User.Read.All"', "Get-MgUser -Filter \"userType eq 'Guest'\" -ConsistencyLevel eventual | Select-Object DisplayName, Mail");
  assert.match(last(state).output, /sam.reyes@fabrikam.example/);
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "User.Invite.All"', 'New-MgInvitation -InvitedUserEmailAddress "someone@contoso.com" -InviteRedirectUrl "https://myapps.microsoft.com"');
  assert.match(last(state).output, /belongs to this tenant/);
});

test("module 10 group commands add, list, own and refuse duplicates", () => {
  let state = addStarters(startersBase());
  state = run(state, "bash", "az ad group member add --group SG-Finance-Users --member-id ana.silva@contoso.com");
  assert.equal(last(state).ok, true);
  state = run(state, "bash", "az ad group member add --group SG-Finance-Users --member-id ana.silva@contoso.com");
  assert.match(last(state).output, /already exist/);
  state = run(state, "bash", 'az ad group member list --group SG-Finance-Users --query "[].displayName" --output table');
  assert.match(last(state).output, /Ana Silva/);
  state = run(state, "bash", "az ad group member add --group SG-Nope --member-id ana.silva@contoso.com");
  assert.equal(last(state).ok, false);
  state = run(state, "bash", 'az ad group create --display-name "SG-Finance-Users" --mail-nickname "sg-finance-users"');
  assert.match(last(state).output, /already exists/);
});

test("module 10 group-based licensing runs out of seats until leavers are removed", () => {
  const state = memberOps(addStarters(startersBase()));
  const licensed = applyAction(state, { type: "portal.op", op: "entra.group.license.add", params: { group: "SG-Finance-Users", sku: "Microsoft 365 E3", subscription: "" } });
  assert.equal(startersDone(licensed)[5], false, "three starters have a count violation");
  const freed = freeLeavers(licensed);
  assert.equal(startersDone(freed)[5], true);
  assert.equal(startersDone(freed)[4], true);
});

test("module 10 a starter without a usage location gets a license error", () => {
  const base = freeLeavers(startersBase());
  let state = run(base, "bash", createCmd("Ana Silva", "ana.silva"), "az ad group member add --group SG-Finance-Users --member-id ana.silva@contoso.com");
  state = applyAction(state, { type: "portal.op", op: "entra.group.license.add", params: { group: "SG-Finance-Users", sku: "Microsoft 365 E3", subscription: "" } });
  assert.equal(startersDone(state)[5], false);
  state = applyAction(state, { type: "portal.op", op: "entra.user.update", params: { id: "ana.silva@contoso.com", usageLocation: "GB", department: "Finance", subscription: "" } });
  assert.equal(state.directory!.users.find((user) => user.upn === "ana.silva@contoso.com")!.usageLocation, "GB");
});

test("module 10 a learner completing the project passes every task", () => {
  const state = completeStarters();
  assert.deepEqual(startersDone(state), [true, true, true, true, true, true, true]);
});

test("module 10 state survives a reload", () => {
  const state = completeStarters();
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(startersDone(reloaded!), [true, true, true, true, true, true, true]);
});

test("module 10 mistakes do not pass", () => {
  // No forced password change, or the wrong department, fails the users task.
  let state = run(startersBase(), "bash", ...NAMES.map(([name, upn]) => `az ad user create --display-name "${name}" --user-principal-name ${upn}@contoso.com --password "Temp#2026pass"`));
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "User.ReadWrite.All"', ...NAMES.map(([, upn]) => `Update-MgUser -UserId ${upn}@contoso.com -Department Finance -UsageLocation GB`));
  assert.equal(startersDone(state)[1], false);
  // The guest in the Finance group (all Finance apps) or the licensed staff group does not pass.
  const done = completeStarters();
  const sam = done.directory!.users.find((user) => user.userType === "Guest")!;
  const wide = run(done, "bash", `az ad group member add --group SG-Finance-Users --member-id ${sam.id}`);
  assert.equal(startersDone(wide)[2], false);
  assert.equal(startersDone(wide)[3], false);
  // Deleting the wrong people to make room frees seats but loses a working colleague's license.
  const wrong = run(addStarters(startersBase()), "bash", "az ad user delete --id grace.liu@contoso.com");
  assert.equal(startersDone(wrong)[4], false);
  // A starter missing from SG-Finance-Users, or a group with no owner, fails the group task.
  const noOwner = run(done, "bash", "az ad group member remove --group SG-Finance-Users --member-id eli.park@contoso.com");
  assert.equal(startersDone(noOwner)[2], false);
  // Notes without the contractor's end date do not pass.
  const bad = applyAction(done, { type: "file.save", name: "onboarding-record.txt", content: "Created users in SG-Finance-Users and SG-Finance-Reporting.\nLicense seats freed.\n" });
  assert.equal(startersDone(bad)[6], false);
  // The portal edit form refuses an invalid usage location.
  const invalid = applyAction(done, { type: "portal.op", op: "entra.user.update", params: { id: "ana.silva@contoso.com", usageLocation: "United Kingdom", subscription: "" } });
  assert.equal(invalid.directory!.users.find((user) => user.upn === "ana.silva@contoso.com")!.usageLocation, "GB");
  assert.match(invalid.notifications.at(-1) ?? "", /usageLocation/);
});

test("module 10 the other projects have no directory", () => {
  assert.equal(fresh().directory, undefined);
  assert.equal(last(run(fresh(), "powershell", "Connect-MgGraph")).ok, true);
});

const excess = findCloudProject("cloud-administration", "identity-and-access", "azure-rbac-roles-and-scopes", "fix-excess-permissions");
assert.ok(excess, "module 11 project registered");
const excessDone = (state: CloudState) => excess!.tasks.map((task) => task.check(state));
const XPROD = "5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10";
const XWEB = "/subscriptions/" + XPROD + "/resourceGroups/rg-web";
const X_ADD_ANA = "az role assignment create --assignee sg-web-deployers@contoso.example --role Contributor --resource-group rg-web";
const X_ADD_BEN = "az role assignment create --assignee sg-helpdesk@contoso.example --role \"Virtual Machine Contributor\" --scope " + XWEB;
const X_ADD_CHEN = "az role assignment create --assignee sg-finance-managers@contoso.example --role Reader --scope /subscriptions/" + XPROD;
const X_DEL_ANA = "az role assignment delete --assignee ana.silva@contoso.example --role Owner --scope /subscriptions/" + XPROD;
const X_DEL_BEN = "az role assignment delete --assignee ben.okoye@contoso.example --role Owner --scope /subscriptions/" + XPROD;
const X_DEL_CHEN = "az role assignment delete --assignee chen.wei@contoso.example --role Owner --scope /subscriptions/" + XPROD;
const X_NOTES = "Change CHG-3011, access changes in Contoso-Prod\nAna: sg-web-deployers now has Contributor on rg-web, not Owner on the subscription.\nBen: sg-helpdesk now has Virtual Machine Contributor on rg-web.\nChen: sg-finance-managers now has Reader on the subscription so spending can be reviewed without changes.\nEach is the narrowest role and scope that does the job (least privilege).\n";
const xRun = (...lines: string[]) => run(excess!.create(), "bash", "az login", "az account set -s Contoso-Prod", ...lines);
const xFull = () => applyAction(xRun("az role assignment list --output table", X_ADD_ANA, X_ADD_BEN, X_ADD_CHEN, X_DEL_ANA, X_DEL_BEN, X_DEL_CHEN), { type: "file.save", name: "access-changes.txt", content: X_NOTES });

test("A-H11 starts with three Owners on the subscription and nothing done", () => {
  const state = excess!.create();
  assert.deepEqual(excessDone(state), [false, false, false, false, false]);
  assert.equal(state.roleAssignments.filter((item) => item.role === "Owner" && /ana|ben|chen/.test(item.principal)).length, 3);
  assert.match(state.files["marcus-request.txt"], /CHG-3011/);
});

test("A-H11 a learner doing the whole project passes every task", () => {
  assert.deepEqual(excessDone(xFull()), [true, true, true, true, true]);
});

test("A-H11 role commands accept the lesson's scopes and the read-only role", () => {
  const state = xRun(X_ADD_ANA, "az role assignment list --assignee sg-web-deployers@contoso.example --output table");
  assert.match(last(state).output, /Contributor/);
  const cost = xRun("az role assignment create --assignee sg-finance-managers@contoso.example --role \"Cost Management Reader\" --scope /subscriptions/" + XPROD);
  assert.equal(last(cost).ok, true);
  assert.equal(canDo(cost, "sg-finance-managers@contoso.example", "Microsoft.Compute/virtualMachines/write", "/subscriptions/" + XPROD + "/resourceGroups/rg-web"), false);
  assert.equal(canDo(cost, "sg-finance-managers@contoso.example", "Microsoft.Compute/virtualMachines/read", "/subscriptions/" + XPROD + "/resourceGroups/rg-web"), true);
});

test("A-H11 removing Owner before adding the group access does not pass", () => {
  const state = applyAction(xRun("az role assignment list", X_DEL_ANA, X_DEL_BEN, X_DEL_CHEN, X_ADD_ANA, X_ADD_BEN, X_ADD_CHEN), { type: "file.save", name: "access-changes.txt", content: X_NOTES });
  assert.deepEqual(excessDone(state).slice(1, 4), [false, false, false]);
});

test("A-H11 the common mistakes do not pass", () => {
  // Owner or Contributor on the whole subscription is too wide, and an individual is not a group.
  const wide = xRun("az role assignment create --assignee sg-web-deployers@contoso.example --role Contributor --scope /subscriptions/" + XPROD, X_DEL_ANA);
  assert.equal(excessDone(wide)[1], false);
  const person = xRun("az role assignment create --assignee ana.silva@contoso.example --role Contributor --resource-group rg-web", X_DEL_ANA);
  assert.equal(excessDone(person)[1], false);
  // Contributor cannot do Ben's job any narrower and gives Chen the power to change things.
  const chen = xRun("az role assignment create --assignee sg-finance-managers@contoso.example --role Contributor --scope /subscriptions/" + XPROD, X_DEL_CHEN);
  assert.equal(excessDone(chen)[3], false);
  // Removing the administrator's own Owner is not allowed by the task either.
  const admin = xRun(X_ADD_ANA, X_ADD_BEN, X_ADD_CHEN, X_DEL_ANA, X_DEL_BEN, X_DEL_CHEN, "az role assignment delete --assignee priya.shah@contoso.example --role Reader --scope " + XWEB);
  assert.deepEqual(excessDone(admin).slice(1, 4), [false, false, false]);
  // Unknown principals and roles are refused like az does.
  assert.equal(last(xRun("az role assignment create --assignee nobody@contoso.example --role Reader --scope /subscriptions/" + XPROD)).ok, false);
  assert.equal(last(xRun("az role assignment delete --assignee ana.silva@contoso.example --role Reader --scope /subscriptions/" + XPROD)).ok, false);
  // Notes without the ticket reference or the changes do not pass.
  const thin = applyAction(xRun(), { type: "file.save", name: "access-changes.txt", content: "Fixed the permissions.\n" });
  assert.equal(excessDone(thin)[4], false);
});

test("A-H11 state survives a reload", () => {
  const state = xFull();
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(excessDone(reloaded!), excessDone(state));
});

// ---- Module 13: Require MFA for Administrators ----
const mfa = findCloudProject("cloud-administration", "identity-and-access", "multi-factor-authentication-and-conditional-access", "require-mfa-for-admins");
assert.ok(mfa, "module 13 project registered");
const mfaDone = (state: CloudState) => mfa!.tasks.map((task) => task.check(state));
const mCreate = (nick: string) => `az ad user create --display-name "${nick}" --user-principal-name ${nick}@contoso.com --password "LongRandom#Pass2026x" `;
const mOp = (state: CloudState, op: string, params: Record<string, string>) => applyAction(state, { type: "portal.op", op, params: { ...params, subscription: "" } });
const M_PLAN = "Rollout plan CHG-3013, Friday.\nEmergency accounts breakglass1 and breakglass2 are cloud-only, excluded from the policy, kept offline and an alert fires on any sign-in.\nsvc-backup is a service account that cannot answer an MFA prompt, so it is excluded until it moves to a managed identity.\nLegacy authentication (the scanner uses SMTP) is blocked in report-only mode first, then we check and move it.\nRollback: turn the policy off from an emergency account.\n";
const mBase = () => run(mfa!.create(), "bash", "az login");
const mAccounts = (state: CloudState) => run(state, "bash", mCreate("breakglass1"), mCreate("breakglass2"));
const mLook = (state: CloudState) =>
  run(state, "powershell", 'Connect-MgGraph -Scopes "UserAuthenticationMethod.Read.All","AuditLog.Read.All"', "Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com", "Get-MgUserAuthenticationMethod -UserId kofi.mensah@contoso.com", "Get-MgUserAuthenticationMethod -UserId leila.haddad@contoso.com", "Get-MgAuditLogSignIn");
const mPolicy = (state: CloudState, exclude = "breakglass1@contoso.com, breakglass2@contoso.com", extra: Record<string, string> = {}) =>
  mOp(state, "entra.ca.create", { displayName: "CA01-Admins-RequireMFA", scope: "Directory roles", roles: "Global Administrator, User Administrator, Helpdesk Administrator, Exchange Administrator", exclude, clientApps: "All client apps", grant: "Require multifactor authentication", state: "Report-only", ...extra });
const mLegacy = (state: CloudState) => mOp(state, "entra.ca.create", { displayName: "CA02-Block-Legacy", scope: "All users", exclude: "breakglass1@contoso.com, breakglass2@contoso.com", clientApps: "Legacy authentication clients only", grant: "Block access", state: "Report-only" });
function mComplete() {
  let state = mLook(mAccounts(mBase()));
  state = mPolicy(state);
  state = mLegacy(state);
  state = mOp(state, "entra.ca.exclude", { policy: "CA01-Admins-RequireMFA", user: "svc-backup@contoso.com" });
  state = run(state, "powershell", 'Connect-MgGraph -Scopes "UserAuthenticationMethod.ReadWrite.All","Policy.ReadWrite.ConditionalAccess"', "New-MgUserAuthenticationTemporaryAccessPassMethod -UserId leila.haddad@contoso.com");
  state = run(state, "powershell", "Update-MgIdentityConditionalAccessPolicy -ConditionalAccessPolicyId CA01-Admins-RequireMFA -State enabled");
  return applyAction(state, { type: "file.save", name: "mfa-rollout-plan.txt", content: M_PLAN });
}

test("A-H13 starts with three admins on a password and no policy", () => {
  const state = mfa!.create();
  assert.deepEqual(mfaDone(state), [false, false, false, false, false, false, false, false]);
  assert.equal(state.directory!.caPolicies!.length, 0);
  assert.match(state.files["hannah-note.txt"], /phishing/);
});

test("A-H13 a learner doing the whole project passes every task", () => {
  assert.deepEqual(mfaDone(mComplete()), [true, true, true, true, true, true, true, true]);
});

test("A-H13 state survives a reload", () => {
  const state = mComplete();
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(state)));
  assert.ok(reloaded);
  assert.deepEqual(mfaDone(reloaded!), mfaDone(state));
});

test("A-H13 the Graph cmdlets list methods, policies and the sign-in log", () => {
  const state = mLook(mAccounts(mBase()));
  const methods = run(state, "powershell", "Get-MgUserAuthenticationMethod -UserId ana.silva@contoso.com");
  assert.match(last(methods).output, /fido2AuthenticationMethod/);
  assert.match(last(run(state, "powershell", "Get-MgUserAuthenticationMethod -UserId leila.haddad@contoso.com")).output, /passwordAuthenticationMethod/);
  assert.doesNotMatch(last(run(state, "powershell", "Get-MgUserAuthenticationMethod -UserId leila.haddad@contoso.com")).output, /fido2|microsoftAuthenticator/);
  const withPolicy = mPolicy(state);
  const log = run(withPolicy, "powershell", "Get-MgAuditLogSignIn");
  assert.match(last(log).output, /CA01-Admins-RequireMFA: reportOnlyInterrupted/);
  assert.match(last(log).output, /CA01-Admins-RequireMFA: reportOnlyFailure/);
  const listed = run(withPolicy, "powershell", 'Connect-MgGraph -Scopes "Policy.Read.All"', "Get-MgIdentityConditionalAccessPolicy");
  assert.match(last(listed).output, /enabledForReportingButNotEnforced/);
  const unconnected = run(mBase(), "powershell", "Get-MgAuditLogSignIn");
  assert.equal(last(unconnected).ok, false);
  assert.match(last(unconnected).output, /Connect-MgGraph/);
  const noScope = run(mBase(), "powershell", 'Connect-MgGraph -Scopes "User.Read.All"', "Get-MgAuditLogSignIn");
  assert.equal(last(noScope).ok, false);
  assert.match(last(noScope).output, /AuditLog.Read.All/);
});

test("A-H13 report-only results show who would fail: Leila, the service account and the legacy sign-ins", () => {
  const state = mPolicy(mAccounts(mBase()));
  const dir = state.directory!;
  const policy = dir.caPolicies![0];
  assert.equal(policy.state, "enabledForReportingButNotEnforced");
  const out = lockedOutBy(dir, policy).map((user) => user.upn).sort();
  assert.deepEqual(out, ["leila.haddad@contoso.com", "svc-backup@contoso.com"]);
  const fixed = mOp(mOp(state, "entra.method.pass", { user: "leila.haddad@contoso.com" }), "entra.ca.exclude", { policy: "CA01-Admins-RequireMFA", user: "svc-backup@contoso.com" });
  assert.deepEqual(lockedOutBy(fixed.directory!, fixed.directory!.caPolicies![0]), []);
});

test("A-H13 an enforced policy shows the real result and a disabled one shows nothing", () => {
  const state = mPolicy(mAccounts(mBase()));
  const on = mOp(state, "entra.ca.state", { policy: "CA01-Admins-RequireMFA", state: "On" });
  const log = signInRows(on.directory!).find((row) => row.signIn.upn === "leila.haddad@contoso.com")!;
  assert.equal(log.applied[0].text, "failure");
  const off = mOp(state, "entra.ca.state", { policy: "CA01-Admins-RequireMFA", state: "Off" });
  assert.equal(signInRows(off.directory!).every((row) => row.applied.length === 0), true);
});

test("A-H13 mistakes do not pass", () => {
  const done = mComplete();
  // No emergency accounts excluded: the policy exists but the exclusion task fails.
  const noExclusion = mPolicy(mLook(mAccounts(mBase())), "");
  assert.equal(mfaDone(noExclusion)[2], true);
  assert.equal(mfaDone(noExclusion)[3], false);
  // Excluding a human admin as a shortcut fails the exclusion task.
  const shortcut = mOp(done, "entra.ca.exclude", { policy: "CA01-Admins-RequireMFA", user: "leila.haddad@contoso.com" });
  assert.equal(mfaDone(shortcut)[3], false);
  // A policy for all users instead of the admin roles is not the admin policy.
  const everyone = mPolicy(mLook(mAccounts(mBase())), undefined, { scope: "All users", roles: "" });
  assert.equal(mfaDone(everyone)[2], false);
  // Turning the policy on straight away skips report-only and fails the enforce task.
  let skipped = mLook(mAccounts(mBase()));
  skipped = mPolicy(skipped, undefined, { state: "On" });
  skipped = mOp(skipped, "entra.ca.exclude", { policy: "CA01-Admins-RequireMFA", user: "svc-backup@contoso.com" });
  skipped = mOp(skipped, "entra.method.pass", { user: "leila.haddad@contoso.com" });
  assert.equal(mfaDone(skipped)[6], false);
  // Enforcing before the service account is handled would lock it out.
  let early = mPolicy(mLook(mAccounts(mBase())));
  early = mOp(early, "entra.method.pass", { user: "leila.haddad@contoso.com" });
  early = mOp(early, "entra.ca.state", { policy: "CA01-Admins-RequireMFA", state: "On" });
  assert.equal(mfaDone(early)[6], false);
  // Requiring phishing-resistant MFA before Kofi and Leila have keys leaves them stranded.
  const strict = mPolicy(mLook(mAccounts(mBase())), undefined, { grant: "Require authentication strength: Phishing-resistant MFA" });
  assert.equal(mfaDone(strict)[5], false);
  // Enforcing the legacy block now instead of report-only fails the legacy task.
  const legacyOn = mOp(mLegacy(mAccounts(mBase())), "entra.ca.state", { policy: "CA02-Block-Legacy", state: "On" });
  assert.equal(mfaDone(legacyOn)[4], false);
  // A plan with no rollback does not pass.
  const noRollback = applyAction(done, { type: "file.save", name: "mfa-rollout-plan.txt", content: M_PLAN.replace(/Rollback.*\n/, "") });
  assert.equal(mfaDone(noRollback)[7], false);
  // Skipping the log and the methods leaves the look task open.
  assert.equal(mfaDone(mAccounts(mBase()))[1], false);
});

test("A-H13 policy operations validate their input", () => {
  const base = mAccounts(mBase());
  const unknownRole = mPolicy(base, undefined, { roles: "Wizard" });
  assert.match(unknownRole.notifications.at(-1) ?? "", /Unknown directory role/);
  const nobody = mPolicy(base, "nobody@contoso.com");
  assert.match(nobody.notifications.at(-1) ?? "", /was not found/);
  const twice = mPolicy(mPolicy(base));
  assert.match(twice.notifications.at(-1) ?? "", /already exists/);
  const lockEveryone = mOp(base, "entra.ca.create", { displayName: "Bad", scope: "All users", clientApps: "All client apps", grant: "Block access", state: "On" });
  assert.match(lockEveryone.notifications.at(-1) ?? "", /lock everyone out/);
  const passTwice = mOp(mOp(base, "entra.method.pass", { user: "leila.haddad@contoso.com" }), "entra.method.pass", { user: "leila.haddad@contoso.com" });
  assert.match(passTwice.notifications.at(-1) ?? "", /already has a Temporary Access Pass/);
});

test("A-H13 the other projects have no policies", () => {
  assert.equal(starters!.create().directory!.caPolicies, undefined);
});

// ---------- A-H15 Replace Standing Admin Rights ----------
const pimProject = findCloudProject("cloud-administration", "identity-and-access", "privileged-access-and-just-in-time-access", "replace-standing-admin-rights");
assert.ok(pimProject, "module 15 project registered");
const pimDone = (state: CloudState) => pimProject!.tasks.map((task) => task.check(state));
const pOp = (state: CloudState, op: string, params: Record<string, string>) => applyAction(state, { type: "portal.op", op, params: { ...params, subscription: "" } });
const pAddr = (nick: string) => `${nick}@contoso.com`;
const PBG2 = "bg-admin-02@contoso.onmicrosoft.com";
const PBG1 = "bg-admin-01@contoso.onmicrosoft.com";
const P_RECORD = "Change record CHG-3015.\nGlobal Administrator rules: old 24 hours with no approval, new 2 hours with justification, ticket, MFA and approval by Dana Cole and Priya Shah.\nMarcus and Leah are eligible and activate when needed (just-in-time); Anita and Sam are eligible for Helpdesk Administrator.\nEmergency accounts bg-admin-01 and bg-admin-02 use security keys kept in a safe, an alert fires on any sign-in and we test them every quarter.\nQuarterly access review of Global Administrator by Dana Cole with auto apply.\n";
const pBase = () => run(pimProject!.create(), "powershell", 'Connect-MgGraph -Scopes "RoleManagement.ReadWrite.Directory","User.Read.All"');
function pEmergency(state: CloudState) {
  let next = run(state, "bash", "az login", `az ad user create --display-name "Emergency Admin 02" --user-principal-name ${PBG2} --password "LongRandom#Pass2026x"`);
  next = pOp(next, "entra.pim.assign", { user: PBG2, role: "Global Administrator", type: "Active (permanent)" });
  for (const address of [PBG1, PBG2]) next = pOp(next, "entra.method.add", { user: address, method: "FIDO2 security key" });
  return pOp(next, "entra.method.remove", { user: PBG1 });
}
function pEligible(state: CloudState) {
  let next = state;
  for (const nick of ["marcus.webb", "leah.kim"]) next = pOp(next, "entra.pim.assign", { user: pAddr(nick), role: "Global Administrator", type: "Eligible" });
  for (const nick of ["anita.rao", "sam.ortiz"]) next = pOp(next, "entra.pim.assign", { user: pAddr(nick), role: "Helpdesk Administrator", type: "Eligible" });
  return next;
}
function pStanding(state: CloudState) {
  let next = state;
  for (const nick of ["marcus.webb", "anita.rao", "leah.kim", "sam.ortiz"]) next = pOp(next, "entra.pim.remove", { user: pAddr(nick), role: "Global Administrator", type: "active" });
  return next;
}
function pTom(state: CloudState) {
  const removed = pOp(state, "entra.pim.remove", { user: pAddr("tom.eze"), role: "Global Administrator", type: "active" });
  return pOp(removed, "entra.user.update", { id: pAddr("tom.eze"), accountEnabled: "false" });
}
const pRules = (state: CloudState, extra: Record<string, string> = {}) => pOp(state, "entra.pim.settings", { role: "Global Administrator", maxHours: "2", justification: "On", ticket: "On", mfa: "On", approval: "On", approvers: `${pAddr("dana.cole")}, ${pAddr("priya.shah")}`, ...extra });
function pTest(state: CloudState) {
  let next = pOp(state, "entra.pim.activate", { user: pAddr("marcus.webb"), role: "Global Administrator", justification: "INC-4812 reset password for finance admin", ticket: "INC-4812", hours: "1" });
  const request = next.directory!.pim!.activations.at(-1)!.id;
  next = pOp(next, "entra.pim.approve", { request, approver: pAddr("dana.cole") });
  return next;
}
const pReview = (state: CloudState, extra: Record<string, string> = {}) => pOp(state, "entra.review.create", { name: "Quarterly admin review", role: "Global Administrator", reviewers: pAddr("dana.cole"), recurrence: "Quarterly", autoApply: "On", noResponse: "Remove access", ...extra });
function pComplete() {
  let state = pEmergency(pBase());
  state = pEligible(state);
  state = pStanding(state);
  state = pTom(state);
  state = pRules(state);
  state = pTest(state);
  state = pReview(state);
  return applyAction(state, { type: "file.save", name: "pim-change-record.txt", content: P_RECORD });
}

test("A-H15 starts with five permanent Global Administrators and one emergency account", () => {
  const state = pimProject!.create();
  assert.deepEqual(pimDone(state), [false, false, false, false, false, false, false, false, false]);
  const dir = state.directory!;
  const holders = dir.users.filter((user) => dir.roles![user.id].includes("Global Administrator")).map((user) => user.upn);
  assert.equal(holders.length, 6);
  assert.ok(state.files["marcus-note.txt"]);
});

test("A-H15 a learner completing the project passes every task", () => {
  assert.deepEqual(pimDone(pComplete()), [true, true, true, true, true, true, true, true, true]);
});

test("A-H15 state survives a reload", () => {
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(pComplete())));
  assert.ok(reloaded);
  assert.deepEqual(pimDone(reloaded!), [true, true, true, true, true, true, true, true, true]);
});

test("A-H15 the last Global Administrator cannot be removed", () => {
  const base = pBase();
  const dropped = pStanding(pTom(base));
  assert.equal(dropped.directory!.users.filter((user) => dropped.directory!.roles![user.id].includes("Global Administrator")).length, 1);
  const last = pOp(dropped, "entra.pim.remove", { user: PBG1, role: "Global Administrator", type: "active" });
  assert.match(last.notifications.at(-1) ?? "", /without a permanent Global Administrator/);
  assert.equal(last.directory!.roles![last.directory!.users.find((user) => user.upn === PBG1)!.id].length, 1);
});

test("A-H15 mistakes do not pass", () => {
  // Making people eligible but leaving the permanent assignment keeps standing access.
  const stillStanding = pTom(pEligible(pEmergency(pBase())));
  assert.equal(pimDone(stillStanding)[2], true);
  assert.equal(pimDone(stillStanding)[3], false);
  // Removing access without making Marcus and Leah eligible leaves them unable to work.
  assert.equal(pimDone(pStanding(pEmergency(pBase())))[2], false);
  // The contractor still enabled fails, even with no role.
  const enabled = pOp(pimProject!.create(), "entra.pim.remove", { user: pAddr("tom.eze"), role: "Global Administrator", type: "active" });
  assert.equal(pimDone(enabled)[4], false);
  // Giving Anita and Sam an eligible Global Administrator is not least privilege.
  const wide = pOp(pOp(pBase(), "entra.pim.assign", { user: pAddr("anita.rao"), role: "Global Administrator", type: "Eligible" }), "entra.pim.assign", { user: pAddr("sam.ortiz"), role: "Global Administrator", type: "Eligible" });
  assert.equal(pimDone(wide)[2], false);
  // The longest duration, no ticket, or an eligible approver fails the rules.
  assert.equal(pimDone(pRules(pBase(), { maxHours: "24" }))[5], false);
  assert.equal(pimDone(pRules(pBase(), { ticket: "Off" }))[5], false);
  assert.equal(pimDone(pRules(pBase(), { justification: "Off" }))[5], false);
  assert.equal(pimDone(pRules(pBase(), { approvers: `${pAddr("dana.cole")}, ${pAddr("marcus.webb")}` }))[5], false);
  assert.equal(pimDone(pRules(pBase(), { approvers: pAddr("dana.cole") }))[5], false);
  // Requiring approval for Helpdesk Administrator as well pushes admins to work around PIM.
  const everywhere = pOp(pRules(pBase()), "entra.pim.settings", { role: "Helpdesk Administrator", approval: "On", approvers: pAddr("dana.cole") });
  assert.equal(pimDone(everywhere)[5], false);
  // Reviewing yourself, auto apply off or keeping access on no response fail the review task.
  assert.equal(pimDone(pReview(pBase(), { reviewers: pAddr("marcus.webb") }))[7], false);
  assert.equal(pimDone(pReview(pBase(), { autoApply: "Off" }))[7], false);
  assert.equal(pimDone(pReview(pBase(), { noResponse: "Keep access" }))[7], false);
  assert.equal(pimDone(pReview(pBase(), { recurrence: "Annual" }))[7], false);
  // Emergency accounts left on a phone number fail.
  const phone = run(pBase(), "bash", "az login", `az ad user create --display-name "Emergency Admin 02" --user-principal-name ${PBG2} --password "LongRandom#Pass2026x"`);
  assert.equal(pimDone(pOp(phone, "entra.pim.assign", { user: PBG2, role: "Global Administrator", type: "Active (permanent)" }))[1], false);
  // A record with no emergency account line or review line does not pass.
  const thin = applyAction(pComplete(), { type: "file.save", name: "pim-change-record.txt", content: "Moved everyone to eligible and activate when needed. Approval is required, 2 hours.\n" });
  assert.equal(pimDone(thin)[8], false);
});

test("A-H15 activation follows the role settings", () => {
  let state = pRules(pEligible(pEmergency(pBase())));
  const noReason = pOp(state, "entra.pim.activate", { user: pAddr("marcus.webb"), role: "Global Administrator", ticket: "INC-1" });
  assert.match(noReason.notifications.at(-1) ?? "", /justification/);
  const noTicket = pOp(state, "entra.pim.activate", { user: pAddr("marcus.webb"), role: "Global Administrator", justification: "fix" });
  assert.match(noTicket.notifications.at(-1) ?? "", /ticket/);
  const tooLong = pOp(state, "entra.pim.activate", { user: pAddr("marcus.webb"), role: "Global Administrator", justification: "fix", ticket: "INC-1", hours: "8" });
  assert.match(tooLong.notifications.at(-1) ?? "", /longer than the 2 hours/);
  const notEligible = pOp(state, "entra.pim.activate", { user: pAddr("sam.ortiz"), role: "Global Administrator", justification: "fix", ticket: "INC-1" });
  assert.match(notEligible.notifications.at(-1) ?? "", /not eligible/);
  state = pOp(state, "entra.pim.activate", { user: pAddr("marcus.webb"), role: "Global Administrator", justification: "fix", ticket: "INC-1", hours: "1" });
  assert.equal(state.directory!.pim!.activations[0].status, "pendingApproval");
  const self = pOp(state, "entra.pim.approve", { request: "act-1", approver: pAddr("marcus.webb") });
  assert.match(self.notifications.at(-1) ?? "", /not an approver/);
  const wrong = pOp(state, "entra.pim.approve", { request: "act-1", approver: pAddr("sam.ortiz") });
  assert.match(wrong.notifications.at(-1) ?? "", /not an approver/);
  const approved = pOp(state, "entra.pim.approve", { request: "act-1", approver: pAddr("priya.shah") });
  assert.equal(approved.directory!.pim!.activations[0].status, "active");
  const ended = pOp(approved, "entra.pim.end", { request: "act-1" });
  assert.equal(ended.directory!.pim!.activations.length, 0);
  const nobody = pOp(pBase(), "entra.pim.settings", { role: "Global Administrator", approval: "On" });
  assert.match(nobody.notifications.at(-1) ?? "", /at least one approver/);
  const range = pOp(pBase(), "entra.pim.settings", { role: "Global Administrator", maxHours: "30" });
  assert.match(range.notifications.at(-1) ?? "", /between 0.5 and 24/);
});

test("A-H15 the Graph cmdlets list, assign and activate roles", () => {
  const scoped = run(pimProject!.create(), "powershell", "Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance -All");
  assert.equal(last(scoped).ok, false);
  assert.match(last(scoped).output, /Authentication needed/);
  let state = run(pimProject!.create(), "powershell", 'Connect-MgGraph -Scopes "User.Read.All"', "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance -All");
  assert.match(last(state).output, /RoleManagement/);
  state = pBase();
  state = run(state, "powershell", "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance -All");
  assert.equal(last(state).ok, true);
  assert.match(last(state).output, /marcus.webb@contoso.com/);
  assert.match(last(state).output, /Assigned/);
  state = run(state, "powershell", `Get-MgRoleManagementDirectoryRoleDefinition -Filter "displayName eq 'Global Administrator'"`);
  assert.match(last(state).output, /62e90394-69f5-4237-9190-012177145e10/);
  state = run(state, "powershell", `New-MgRoleManagementDirectoryRoleEligibilityScheduleRequest -Action adminAssign -PrincipalId ${pAddr("marcus.webb")} -RoleDefinitionId 62e90394-69f5-4237-9190-012177145e10 -DirectoryScopeId "/"`);
  assert.equal(last(state).ok, true);
  state = run(state, "powershell", "Get-MgRoleManagementDirectoryRoleEligibilityScheduleInstance -All");
  assert.match(last(state).output, /marcus.webb@contoso.com/);
  state = run(state, "powershell", `New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest -Action selfActivate -PrincipalId ${pAddr("marcus.webb")} -RoleDefinitionId 62e90394-69f5-4237-9190-012177145e10 -Justification "INC-1 fix"`);
  assert.equal(last(state).ok, true);
  assert.match(last(run(state, "powershell", "Get-MgRoleManagementDirectoryRoleAssignmentScheduleInstance -All")).output, /Activated/);
  state = run(state, "powershell", `New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest -Action adminRemove -PrincipalId ${pAddr("tom.eze")} -RoleDefinitionId 62e90394-69f5-4237-9190-012177145e10`);
  assert.equal(last(state).ok, true);
  state = run(state, "powershell", `New-MgRoleManagementDirectoryRoleAssignmentScheduleRequest -Action wrong -PrincipalId ${pAddr("tom.eze")} -RoleDefinitionId 62e90394-69f5-4237-9190-012177145e10`);
  assert.equal(last(state).ok, false);
});

test("A-H15 the other projects have no PIM state", () => {
  assert.equal(mfa!.create().directory!.pim, undefined);
});

// ---------- A-H14 Remove a Password from a Script ----------
const w14 = findCloudProject("cloud-administration", "identity-and-access", "service-principals-and-managed-identities", "remove-a-password-from-a-script");
assert.ok(w14, "A-H14 registered");
const wRun = (state: CloudState, shell: ShellKind, ...lines: string[]) => lines.reduce((current, line) => applyAction(current, { type: "shell.run", shell, line }), state);
const wDone = (state: CloudState) => w14!.tasks.map((task) => task.check(state));
const W_SCOPE = "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10/resourceGroups/rg-exports/providers/Microsoft.Storage/storageAccounts/stexports01";
const W_SCRIPT = `Connect-AzAccount -Identity\n$ctx = New-AzStorageContext -StorageAccountName "stexports01" -UseConnectedAccount\nGet-AzStorageBlob -Container "nightly" -Context $ctx\n`;
function wId(state: CloudState) {
  return state.workload!.identities[0].principalId;
}
function wStart() {
  return wRun(w14!.create(), "bash", "az login", "az account set --subscription Contoso-Prod");
}
function wIdentity(state: CloudState) {
  return wRun(state, "bash", "az vm identity assign --resource-group rg-exports --name vm-export01");
}
function wRole(state: CloudState, role = "Storage Blob Data Reader", scope = W_SCOPE) {
  return wRun(state, "bash", `az role assignment create --assignee-object-id ${wId(state)} --assignee-principal-type ServicePrincipal --role "${role}" --scope ${scope}`);
}
function wComplete() {
  let s = wRun(wStart(), "powershell", "Select-String -Path .\\deploy-nightly.ps1 -Pattern 'password|secret' -CaseSensitive:$false");
  s = wRole(wIdentity(s));
  s = applyAction(s, { type: "file.save", name: "deploy-nightly.ps1", content: W_SCRIPT });
  s = wRun(s, "powershell", ".\\deploy-nightly.ps1");
  s = wRun(s, "bash", "az keyvault create --name kv-exports-prod --resource-group rg-exports --location westeurope", "az ad user update --id svc-exports@contoso.example --password 'Rotated-2026-xK9mQ2'", "az keyvault secret set --vault-name kv-exports-prod --name svc-exports-password --value 'Rotated-2026-xK9mQ2'");
  return s;
}

test("A-H14 starts with nothing done and the script holds the password", () => {
  assert.deepEqual(wDone(w14!.create()), [false, false, false, false, false, false, false]);
  assert.match(w14!.create().files["deploy-nightly.ps1"], /Winter2026/);
});

test("A-H14 Select-String shows the password line", () => {
  const s = wRun(wStart(), "powershell", "Select-String -Path .\\deploy-nightly.ps1 -Pattern 'password'");
  assert.match(last(s).output, /deploy-nightly\.ps1:2:\$password = "Winter2026!Exports"/);
  assert.equal(wDone(s)[0], true);
  assert.equal(wDone(wRun(wStart(), "powershell", "Select-String -Path .\\deploy-nightly.ps1 -Pattern 'nomatch'"))[0], false);
  assert.equal(last(wRun(wStart(), "powershell", "Select-String -Path .\\nope.ps1 -Pattern 'x'")).ok, false);
});

test("A-H14 the old script still runs with the password, and a rotated password breaks it", () => {
  const s = wRun(wStart(), "powershell", ".\\deploy-nightly.ps1");
  assert.equal(last(s).ok, true);
  assert.match(last(s).output, /with a password written in the script/);
  const rotated = wRun(s, "bash", "az ad user update --id svc-exports@contoso.example --password 'Rotated-2026-xK9mQ2'");
  const again = wRun(rotated, "powershell", ".\\deploy-nightly.ps1");
  assert.equal(last(again).ok, false);
  assert.match(last(again).output, /AADSTS50126/);
});

test("A-H14 identity: assign, show, remove, and the script needs it", () => {
  const noId = applyAction(wStart(), { type: "file.save", name: "deploy-nightly.ps1", content: W_SCRIPT });
  const failed = wRun(noId, "powershell", ".\\deploy-nightly.ps1");
  assert.match(last(failed).output, /No Managed Identity endpoint/);
  const withId = wIdentity(noId);
  assert.match(last(withId).output, /systemAssignedIdentity/);
  assert.match(last(wRun(withId, "bash", "az vm identity show --resource-group rg-exports --name vm-export01")).output, /SystemAssigned/);
  assert.equal(wDone(withId)[1], true);
  const removed = wRun(withId, "bash", "az vm identity remove --resource-group rg-exports --name vm-export01");
  assert.equal(wDone(removed)[1], false);
  assert.equal(last(wRun(wStart(), "bash", "az vm identity assign --resource-group rg-exports --name vm-nope")).ok, false);
});

test("A-H14 an identity with no role is refused by storage", () => {
  const s = wRun(applyAction(wIdentity(wStart()), { type: "file.save", name: "deploy-nightly.ps1", content: W_SCRIPT }), "powershell", ".\\deploy-nightly.ps1");
  assert.equal(last(s).ok, false);
  assert.match(last(s).output, /AuthorizationPermissionMismatch/);
  assert.equal(wDone(s)[4], false);
});

test("A-H14 a reader role at the storage account passes, wide roles do not", () => {
  assert.equal(wDone(wRole(wIdentity(wStart())))[2], true);
  const owner = wRole(wIdentity(wStart()), "Owner", "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10");
  assert.equal(last(owner).ok, true);
  assert.equal(wDone(owner)[2], false);
  const subscriptionReader = wRole(wIdentity(wStart()), "Storage Blob Data Reader", "/subscriptions/5f1c2a7e-0c3b-4d52-9a61-3b8e2f7d4c10");
  assert.equal(wDone(subscriptionReader)[2], false);
  const twice = wRole(wRole(wIdentity(wStart())));
  assert.match(last(twice).output, /RoleAssignmentExists/);
  assert.equal(last(wRun(wIdentity(wStart()), "bash", "az role assignment create --assignee-object-id 00000000-0000-0000-0000-000000000000 --role Reader")).ok, false);
  assert.equal(last(wRole(wIdentity(wStart()), "Wizard")).ok, false);
});

test("A-H14 the script check rejects a password left in a comment or a credential object", () => {
  const base = wRole(wIdentity(wStart()));
  const comment = applyAction(base, { type: "file.save", name: "deploy-nightly.ps1", content: `# old: Winter2026!Exports\n${W_SCRIPT}` });
  assert.equal(wDone(comment)[3], false);
  const credential = applyAction(base, { type: "file.save", name: "deploy-nightly.ps1", content: `$password = "x"\nConnect-AzAccount -Credential $cred\nGet-AzStorageBlob -Container "nightly" # stexports01\n` });
  assert.equal(wDone(credential)[3], false);
  const commentedIdentity = applyAction(base, { type: "file.save", name: "deploy-nightly.ps1", content: `# Connect-AzAccount -Identity\nGet-AzStorageBlob -Container "nightly" -Context stexports01\n` });
  assert.equal(wDone(commentedIdentity)[3], false);
  assert.equal(last(wRun(commentedIdentity, "powershell", ".\\deploy-nightly.ps1")).ok, false);
});

test("A-H14 key vault commands and rotation rules", () => {
  let s = wRun(wStart(), "bash", "az keyvault create --name kv-exports-prod --resource-group rg-exports --location westeurope");
  assert.equal(last(s).ok, true);
  assert.equal(s.resources.some((item) => item.name === "kv-exports-prod"), true);
  assert.match(last(wRun(s, "bash", "az keyvault create --name kv-exports-prod --resource-group rg-exports")).output, /VaultAlreadyExists/);
  assert.match(last(wRun(s, "bash", "az keyvault create --name x --resource-group rg-exports")).output, /VaultNameNotValid/);
  assert.match(last(wRun(s, "bash", "az keyvault secret set --vault-name nope --name a --value b")).output, /VaultNotFound/);
  s = wRun(s, "bash", "az keyvault secret set --vault-name kv-exports-prod --name svc-exports-password --value 'Winter2026!Exports'");
  assert.equal(wDone(s)[5], false);
  assert.match(last(wRun(s, "bash", "az keyvault secret show --vault-name kv-exports-prod --name svc-exports-password --query value -o tsv")).output, /Winter2026/);
  assert.match(last(wRun(s, "bash", "az keyvault secret list --vault-name kv-exports-prod --query [].name -o tsv")).output, /svc-exports-password/);
  assert.match(last(wRun(s, "bash", "az ad user update --id svc-exports@contoso.example --password short")).output, /at least 12/);
  assert.match(last(wRun(s, "bash", "az ad user update --id svc-exports@contoso.example --password 'Winter2026!Exports'")).output, /different/);
  const storedOnly = wRun(s, "bash", "az keyvault secret set --vault-name kv-exports-prod --name other --value 'Rotated-2026-xK9mQ2'");
  assert.equal(wDone(storedOnly)[5], false);
  const rotatedOnly = wRun(wStart(), "bash", "az ad user update --id svc-exports@contoso.example --password 'Rotated-2026-xK9mQ2'");
  assert.equal(wDone(rotatedOnly)[6], true);
  assert.equal(wDone(rotatedOnly)[5], false);
});

test("A-H14 a learner completes the project and it survives a reload", () => {
  const s = wComplete();
  assert.deepEqual(wDone(s), [true, true, true, true, true, true, true]);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(wDone(reloaded!), [true, true, true, true, true, true, true]);
});

test("A-H14 the other projects have no workload state", () => {
  assert.equal(project!.create().workload, undefined);
  assert.match(last(wRun(fresh(), "powershell", ".\\deploy-nightly.ps1")).output, /not recognized/);
});

// ---------- A-H16 fix a user who cannot sign in ----------

const hProject = findCloudProject("cloud-administration", "identity-and-access", "hybrid-identity-and-directory-sync", "fix-a-user-who-cannot-sign-in");
assert.ok(hProject, "A-H16 project registered");
const hStart = () => hProject!.create();
const hRun = (state: CloudState, ...lines: string[]) => run(state, "powershell", ...lines);
const hDone = (state: CloudState) => hProject!.tasks.map((task) => task.check(state));
const H_FIX = [
  "Set-ADUser chris -Department Finance",
  'Move-ADObject -Identity "CN=Chris Okoye,OU=Sales,OU=Staff,DC=contoso,DC=com" -TargetPath "OU=Finance,OU=Staff,DC=contoso,DC=com"',
  "Add-ADGroupMember -Identity Finance-Apps -Members chris",
  "Remove-ADGroupMember -Identity Sales-Apps -Members chris -Confirm:$false",
];
const H_LOOK = ["Get-ADUser chris -Properties Department,MemberOf | Select-Object Department,DistinguishedName", "Get-ADPrincipalGroupMembership chris | Select-Object Name", "Get-ADSyncScheduler"];
const H_CONFIRM = ['Connect-MgGraph -Scopes "User.Read.All"', "Get-MgUser -UserId chris@contoso.com -Property DisplayName,Department,OnPremisesLastSyncDateTime | Select-Object DisplayName,Department,OnPremisesLastSyncDateTime", "Get-MgUserMemberOf -UserId chris@contoso.com"];
const H_NOTE = "Cause: Chris's Active Directory account was never updated, so the cloud copy still showed Sales. Fix: set his department, OU and group to Finance in Active Directory and ran a delta sync. The cloud now shows Finance. Please ask Chris to sign out and in again; group access can take a few minutes.";
const hComplete = () => applyAction(hRun(hStart(), ...H_LOOK, ...H_FIX, "Start-ADSyncSyncCycle -PolicyType Delta", ...H_CONFIRM), { type: "file.save", name: "resolution-note.txt", content: H_NOTE });

test("A-H16 the starting state shows Chris still in Sales on-premises and in the cloud", () => {
  const s = hRun(hStart(), "Get-ADUser chris -Properties Department,MemberOf | Select-Object Department,DistinguishedName");
  assert.match(last(s).output, /Sales\s+CN=Chris Okoye,OU=Sales,OU=Staff,DC=contoso,DC=com/);
  assert.deepEqual(hDone(hStart()), [false, false, false, false, false, false, false]);
  const sched = hRun(hStart(), "Get-ADSyncScheduler");
  assert.match(last(sched).output, /StagingModeEnabled\s+: False/);
  assert.match(last(sched).output, /NextSyncCycleStartTimeInUTC\s+: 12\/21\/2026 9:42:00 AM/);
  assert.match(last(hRun(hStart(), "Get-ADUser nobody")).output, /Cannot find an object with identity: 'nobody'/);
});

test("A-H16 the cloud reads need Connect-MgGraph and the right scope", () => {
  assert.match(last(hRun(hStart(), "Get-MgUser -UserId chris@contoso.com")).output, /Connect-MgGraph/);
  const narrow = hRun(hStart(), "Connect-MgGraph -Scopes Domain.Read.All", "Get-MgUser -UserId chris@contoso.com");
  assert.match(last(narrow).output, /Insufficient privileges/);
  const ok = hRun(hStart(), ...H_CONFIRM.slice(0, 1), "Get-MgUser -UserId chris@contoso.com -Property Department");
  assert.match(last(ok).output, /Chris Okoye/);
  assert.match(last(hRun(hStart(), "Connect-MgGraph -Scopes User.Read.All", "Get-MgDomain")).output, /Insufficient/);
});

test("A-H16 the cloud copy does not change until a sync runs, and a cloud edit is refused", () => {
  const s = hRun(hStart(), ...H_CONFIRM.slice(0, 1), ...H_FIX);
  assert.equal(s.hybrid!.cloud[0].department, "Sales");
  const refused = hRun(s, "Connect-MgGraph -Scopes User.ReadWrite.All", "Update-MgUser -UserId chris@contoso.com -Department Finance");
  assert.equal(last(refused).ok, false);
  assert.match(last(refused).output, /on-premises mastered/);
  assert.equal(refused.hybrid!.cloud[0].department, "Sales");
  assert.equal(hDone(s)[2], true);
  assert.equal(hDone(s)[3], false);
});

test("A-H16 a delta sync carries the fix up and keeps the same account", () => {
  const s = hRun(hStart(), ...H_FIX, "Start-ADSyncSyncCycle -PolicyType Delta");
  assert.match(last(s).output, /Success/);
  const copy = s.hybrid!.cloud[0];
  assert.equal(copy.department, "Finance");
  assert.deepEqual(copy.groups, ["Finance-Apps"]);
  assert.equal(copy.immutableId, "k9QpX2mR7ehDfA1ZtC0o3w==");
  assert.equal(hDone(s)[3], true);
  assert.equal(hDone(s)[4], true);
});

test("A-H16 waiting for the next scheduled cycle also works", () => {
  let s = hRun(hStart(), ...H_FIX);
  assert.equal(s.hybrid!.cloud[0].department, "Sales");
  s = hRun(s, ...Array.from({ length: 10 }, () => "Get-ADSyncScheduler"));
  assert.equal(s.hybrid!.cloud[0].department, "Finance");
  assert.equal(s.hybrid!.runs.at(-1)?.source, "scheduled");
  assert.equal(hDone(s)[3], true);
});

test("A-H16 a full sync does not pass the delta task", () => {
  const s = hRun(hStart(), ...H_FIX, "Start-ADSyncSyncCycle -PolicyType Initial");
  assert.equal(s.hybrid!.cloud[0].department, "Finance");
  assert.equal(hDone(s)[3], false);
  assert.match(last(hRun(hStart(), "Start-ADSyncSyncCycle -PolicyType Wrong")).output, /ValidateSet/);
  assert.match(last(hRun(hStart(), "Start-ADSyncSyncCycle")).output, /PolicyType/);
});

test("A-H16 moving Chris to an OU outside the sync scope deletes the cloud account", () => {
  const s = hRun(hStart(), 'Move-ADObject -Identity "CN=Chris Okoye,OU=Sales,OU=Staff,DC=contoso,DC=com" -TargetPath "OU=Contractors,OU=Staff,DC=contoso,DC=com"', "Start-ADSyncSyncCycle -PolicyType Delta");
  assert.equal(s.hybrid!.cloud[0].deleted, true);
  assert.equal(s.hybrid!.everDeleted, true);
  const back = hRun(s, ...H_FIX.map((line) => line.replace("OU=Sales,OU=Staff", "OU=Contractors,OU=Staff")).slice(0, 3), "Start-ADSyncSyncCycle -PolicyType Delta");
  assert.equal(back.hybrid!.cloud[0].deleted, false);
  assert.equal(hDone(back)[4], false);
  assert.match(last(hRun(hStart(), 'Move-ADObject -Identity chris -TargetPath "OU=Nowhere,DC=contoso,DC=com"')).output, /not found/);
});

test("A-H16 the AD cmdlets reject mistakes", () => {
  assert.match(last(hRun(hStart(), "Add-ADGroupMember -Identity Sales-Apps -Members chris")).output, /already a member/);
  assert.match(last(hRun(hStart(), "Remove-ADGroupMember -Identity Finance-Apps -Members chris")).output, /not a member/);
  assert.match(last(hRun(hStart(), "Add-ADGroupMember -Identity Nope -Members chris")).output, /Cannot find/);
  assert.match(last(hRun(hStart(), "Set-ADUser chris")).output, /Nothing to change/);
  assert.match(last(hRun(hStart(), "New-ADUser chris")).output, /not recognized/);
});

test("A-H16 a half fix does not pass: department only, or groups only", () => {
  const deptOnly = hRun(hStart(), H_FIX[0], "Start-ADSyncSyncCycle -PolicyType Delta");
  assert.equal(hDone(deptOnly)[2], false);
  const groupOnly = hRun(hStart(), H_FIX[1], H_FIX[2], H_FIX[3]);
  assert.equal(hDone(groupOnly)[2], false);
});

test("A-H16 the confirm task needs the cloud to show the fix, and the note needs the real cause", () => {
  const before = hRun(hStart(), ...H_CONFIRM);
  assert.equal(hDone(before)[5], false);
  const s = hComplete();
  assert.equal(hDone(s)[5], true);
  const empty = applyAction(s, { type: "file.save", name: "resolution-note.txt", content: "Fixed. Please close the ticket." });
  assert.equal(hDone(empty)[6], false);
  const recreated = applyAction(s, { type: "file.save", name: "resolution-note.txt", content: `${H_NOTE} I recreated the account too.` });
  assert.equal(hDone(recreated)[6], false);
});

test("A-H16 a learner completes the project and it survives a reload", () => {
  const s = hComplete();
  assert.deepEqual(hDone(s), [true, true, true, true, true, true, true]);
  const reloaded = acceptSavedCloud(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(hDone(reloaded!), [true, true, true, true, true, true, true]);
});

test("A-H16 other projects have no hybrid state", () => {
  assert.equal(project!.create().hybrid, undefined);
  assert.match(last(run(fresh(), "powershell", "Get-ADUser chris")).output, /not recognized/);
});

console.log(`cloud simulator: ${passed} tests passed`);

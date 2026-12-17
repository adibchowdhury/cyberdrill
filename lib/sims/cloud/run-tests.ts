import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { acceptSavedCloud } from "./persistence";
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

console.log(`cloud simulator: ${passed} tests passed`);

import { PROD_ID, createContosoCloud } from "../data";
import { HOME_ADDRESS } from "../net";
import type { CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "connection-guide.txt";
const REQUEST_FILE = "jamal-request.txt";
const SERVER = "vm-web-03";
const SERVER_PUBLIC = "203.0.113.25";
const SERVER_PRIVATE = "10.10.1.6";

const REQUEST_TEXT = `From: Jamal Okafor, Developer
Subject: Cannot get on my new server

I built a server in rg-web this morning from the Ubuntu image and tagged it
owner=jamal.okafor. The portal shows me an address, 10.10.1.6, so I tried to
connect to that from my home laptop and it just times out. I only know it is
one of the web servers.

My home connection has the fixed public address ${HOME_ADDRESS}.
(The terminal in this simulation connects from that address.)
`;

/** Contoso-Prod with Jamal's new server in rg-web, a firewall that only allows HTTPS, and his request. */
export function createNewServerCloud(): CloudState {
  const base = createContosoCloud();
  const tags = { environment: "prod" };
  const vmIps: Record<string, { privateIp: string; publicIp: string | null }> = {
    "vm-web-01": { privateIp: "10.10.1.4", publicIp: "203.0.113.10" },
    "vm-web-02": { privateIp: "10.10.1.5", publicIp: null },
  };
  const vms = base.vms.map((vm) => (vm.name in vmIps ? { ...vm, ...vmIps[vm.name] } : vm));
  const resource = (type: string, name: string, owner: string) => ({ name, type, location: "westeurope", resourceGroup: "rg-web", subscriptionId: PROD_ID, tags: { ...tags, owner } });
  return {
    ...base,
    resources: [
      ...base.resources,
      resource("Microsoft.Compute/virtualMachines", SERVER, "jamal.okafor"),
      resource("Microsoft.Compute/virtualMachines", "vm-web-win-01", "daniel.reyes"),
    ],
    vms: [
      ...vms,
      { name: SERVER, resourceGroup: "rg-web", subscriptionId: PROD_ID, location: "westeurope", size: "Standard_B2s", os: "Linux", adminUser: "azureuser", vnet: "vnet-prod", subnet: "snet-web", powerState: "running", privateIp: SERVER_PRIVATE, publicIp: SERVER_PUBLIC },
      { name: "vm-web-win-01", resourceGroup: "rg-web", subscriptionId: PROD_ID, location: "westeurope", size: "Standard_D2s_v5", os: "Windows", adminUser: "azureadmin", vnet: "vnet-prod", subnet: "snet-web", powerState: "running", privateIp: "10.10.1.7", publicIp: "203.0.113.30" },
    ],
    files: { [REQUEST_FILE]: REQUEST_TEXT },
  };
}

function ok(state: CloudState, pattern: RegExp) {
  let onProd = false;
  return state.history.some((entry) => {
    if (!entry.ok) return false;
    const input = entry.input.trim();
    if (/^az\s+account\s+set\b/i.test(input)) onProd = /contoso-prod/i.test(input) || input.includes(PROD_ID);
    return onProd && pattern.test(input);
  });
}

const BROAD = /^(\*|0\.0\.0\.0\/0|internet|any)$/i;

function sshRules(state: CloudState) {
  const nsg = state.nsgs.find((item) => item.subscriptionId === PROD_ID && item.name === "nsg-prod");
  return (nsg?.rules ?? []).filter((rule) => rule.direction === "Inbound" && rule.access === "Allow" && (rule.protocol === "Tcp" || rule.protocol === "*") && /^(22|\*)$/.test(rule.destinationPort.trim()) );
}

export const connectToANewServer: CloudProject = {
  path: "cloud-administration",
  phase: "cloud-foundations",
  module: "networking-and-linux-essentials-for-cloud",
  slug: "connect-to-a-new-server",
  notesFile: NOTES_FILE,
  notesHint: "A short connection guide for Jamal: which server, its operating system, the tool (SSH or RDP) and port, which address to use and why the private one fails, and the exact connection command.",
  create: createNewServerCloud,
  ticket: {
    id: "INC-3005",
    priority: "Normal",
    from: "Jamal Okafor, Developer",
    title: "Connect to a New Server",
    request:
      "I created a server in the cloud but I cannot get on it. I only know it is one of the web servers. How do I connect? His message is in jamal-request.txt. Find his server, work out the address, tool and port, open the firewall for him and only him, prove it works, and write him a guide.",
    requirements: [
      "Work in Contoso-Prod and list the virtual machines in rg-web; Jamal tagged his server with his name",
      "Show the server's details with its addresses and operating system",
      "Create a key pair, then allow only the right port, from Jamal's address only, in the network security group nsg-prod",
      "Test that the port answers, then connect",
      "Write the connection guide in the notes file",
    ],
  },
  tasks: [
    {
      id: "list",
      title: "List the virtual machines in rg-web in Contoso-Prod",
      lessonSlug: "lesson-4",
      check: (state) => ok(state, /^az\s+vm\s+list\b/i) && state.history.some((entry) => entry.ok && /^az\s+vm\s+list\b/i.test(entry.input.trim()) && /(-g|--resource-group)[\s=]+rg-web\b/i.test(entry.input)),
    },
    {
      id: "identify",
      title: "Show Jamal's server with its addresses and operating system",
      lessonSlug: "lesson-5",
      check: (state) => ok(state, new RegExp(`^az\\s+vm\\s+show\\b(?=.*(-d|--show-details)\\b)(?=.*(-n|--name)[\\s=]+${SERVER}\\b)`, "i")),
    },
    {
      id: "key",
      title: "Create an SSH key pair",
      lessonSlug: "lesson-3",
      check: (state) => Object.keys(state.files).some((name) => name.startsWith(".ssh/") && !name.endsWith(".pub") && `${name}.pub` in state.files),
    },
    {
      id: "rule",
      title: "Allow SSH (port 22) from Jamal's address only",
      lessonSlug: "lesson-3",
      check: (state) => {
        const rules = sshRules(state);
        const narrow = rules.some((rule) => rule.destinationPort === "22" && /^198\.51\.100\.7(\/32)?$/.test(rule.source));
        return narrow && !rules.some((rule) => BROAD.test(rule.source.trim()));
      },
    },
    {
      id: "test",
      title: "Test that port 22 answers on the server's public address",
      lessonSlug: "lesson-3",
      check: (state) => state.history.some((entry) => entry.ok && entry.shell === "powershell" && new RegExp(`${SERVER_PUBLIC}.*-Port\\s+22\\b|-Port\\s+22\\b.*${SERVER_PUBLIC}`, "i").test(entry.input) && /TcpTestSucceeded : True/.test(entry.output)),
    },
    {
      id: "connect",
      title: "Connect with SSH using the key and the right user name",
      lessonSlug: "lesson-3",
      check: (state) => state.history.some((entry) => entry.ok && entry.shell === "bash" && /^ssh\s/.test(entry.input.trim()) && entry.output.includes(`azureuser@${SERVER}`)),
    },
    {
      id: "guide",
      title: "Write the connection guide",
      lessonSlug: "lesson-1",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const command = lines.some((line) => /^(\$\s*)?(command:\s*)?ssh\s+-i\s+\S+\s+azureuser@203\.0\.113\.25\s*$/i.test(line));
        const why = lines.some((line) => /private/i.test(line) && /(inside|only|within|not reach|outside|virtual network|times? out)/i.test(line) && /public/i.test(text));
        return command && why && /\b22\b/.test(text) && /ssh/i.test(text) && /linux|ubuntu/i.test(text) && text.includes(SERVER);
      },
    },
  ],
};

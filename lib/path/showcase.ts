/**
 * The sample projects shown below the first screen on /path. Each one is a scripted
 * animation: commands are typed into a tool window while the ticket's tasks tick off.
 * Addresses and names are examples (RFC 5737 / 1918 addresses, contoso.com).
 */

export type ShowcaseLine = string | { text: string; tone: "ok" | "warn" | "error" | "muted" };

export type ShowcaseStep = {
  /** Prompt shown before the command, for example `PS C:\>` or `BR-SW1(config)#`. */
  prompt: string;
  command: string;
  output?: ShowcaseLine[];
  /** The ticket task (0-based) that is done once this step's output appears. */
  completes?: number;
};

export type Showcase = {
  id: string;
  /** Slug of the learning path this sample belongs to. */
  path: string;
  color: string;
  lead: string;
  accent: string;
  text: string;
  /** What the learner does, as short ticks beside the screen. */
  checklist: string[];
  /** banner: the lines a fresh window opens with, before any command. */
  window: { title: string; kind: "powershell" | "terminal" | "console" | "query" | "cloudshell"; banner: string[] };
  ticket: { id: string; title: string; summary: string[]; tasks: string[] };
  steps: ShowcaseStep[];
};

export const showcases: Showcase[] = [
  {
    id: "windows",
    path: "windows-administration",
    color: "#66aeff",
    lead: "Build a Windows",
    accent: "file server.",
    text: "Set up shared storage for a new branch. Give each team access to its own files and verify permissions with test accounts.",
    checklist: ["Install the File Server role", "Share folders with the right groups", "Prove a guest account is locked out"],
    window: { title: "Windows PowerShell", kind: "powershell", banner: ["Windows PowerShell", "Copyright (C) Microsoft Corporation. All rights reserved."] },
    ticket: {
      id: "REQ-1078",
      title: "Branch file services",
      summary: ["Provide separate shares for Finance and Operations.", "Use the existing domain groups.", "Test with a guest account."],
      tasks: ["Install the file server role", "Create department shares", "Assign group permissions", "Verify team access", "Test guest restrictions"],
    },
    steps: [
      {
        prompt: "PS C:\\>",
        command: "Install-WindowsFeature -Name FS-FileServer",
        output: [
          "Success Restart Needed Exit Code      Feature Result",
          "------- -------------- ---------      --------------",
          { text: "True    No             Success        {File Server}", tone: "ok" },
        ],
        completes: 0,
      },
      {
        prompt: "PS C:\\>",
        command: 'New-SmbShare -Name Finance -Path D:\\Teams\\Finance -ChangeAccess "BRANCH\\Finance-Team"',
        output: ["Name    ScopeName Path              Description", "----    --------- ----              -----------", "Finance *         D:\\Teams\\Finance"],
      },
      {
        prompt: "PS C:\\>",
        command: 'New-SmbShare -Name Operations -Path D:\\Teams\\Operations -ChangeAccess "BRANCH\\Ops-Team"',
        output: ["Operations *       D:\\Teams\\Operations"],
        completes: 1,
      },
      {
        prompt: "PS C:\\>",
        command: 'icacls D:\\Teams\\Finance /grant "BRANCH\\Finance-Team:(OI)(CI)M"',
        output: ["processed file: D:\\Teams\\Finance", { text: "Successfully processed 1 files; Failed processing 0 files", tone: "ok" }],
        completes: 2,
      },
      {
        prompt: "PS C:\\>",
        command: "Get-SmbShareAccess -Name Finance",
        output: ["Name    ScopeName AccountName           AccessControlType AccessRight", "Finance *         BRANCH\\Finance-Team  Allow             Change"],
        completes: 3,
      },
      {
        prompt: "PS C:\\>",
        command: "net use F: \\\\BR-FS01\\Finance /user:BRANCH\\guest01",
        output: ["System error 5 has occurred.", { text: "Access is denied.", tone: "ok" }],
        completes: 4,
      },
    ],
  },
  {
    id: "linux",
    path: "linux-administration",
    color: "#ffbe75",
    lead: "Keep Linux",
    accent: "services online.",
    text: "A web server fails during a busy shift. Trace the fault in the logs, restore the service and verify that traffic reaches both servers.",
    checklist: ["Read the service status and its logs", "Fix the broken configuration", "Check both web servers answer"],
    window: { title: "admin@web01: ~", kind: "terminal", banner: ["Welcome to Ubuntu 24.04 LTS (GNU/Linux 6.8.0-45-generic x86_64)"] },
    ticket: {
      id: "INC-2207",
      title: "Shop site is down",
      summary: ["Customers get errors from web01.", "Restore the site and find the cause.", "Confirm both servers serve traffic."],
      tasks: ["Check the service status", "Read the error in the logs", "Fix the configuration", "Restart the service", "Verify both servers"],
    },
    steps: [
      {
        prompt: "admin@web01:~$",
        command: "systemctl status nginx",
        output: ["● nginx.service - A high performance web server and a reverse proxy server", { text: "     Active: failed (Result: exit-code)", tone: "error" }],
        completes: 0,
      },
      {
        prompt: "admin@web01:~$",
        command: "journalctl -u nginx -n 2 --no-pager",
        output: [
          { text: 'nginx[1482]: nginx: [emerg] unexpected "}" in /etc/nginx/sites-enabled/shop:14', tone: "error" },
          "systemd[1]: nginx.service: Failed with result 'exit-code'.",
        ],
        completes: 1,
      },
      { prompt: "admin@web01:~$", command: "sudoedit /etc/nginx/sites-enabled/shop" },
      {
        prompt: "admin@web01:~$",
        command: "sudo nginx -t",
        output: ["nginx: the configuration file /etc/nginx/nginx.conf syntax is ok", { text: "nginx: configuration file /etc/nginx/nginx.conf test is successful", tone: "ok" }],
        completes: 2,
      },
      {
        prompt: "admin@web01:~$",
        command: "sudo systemctl restart nginx && systemctl is-active nginx",
        output: [{ text: "active", tone: "ok" }],
        completes: 3,
      },
      {
        prompt: "admin@web01:~$",
        command: "for h in web01 web02; do curl -sI http://$h | head -1; done",
        output: [
          { text: "HTTP/1.1 200 OK", tone: "ok" },
          { text: "HTTP/1.1 200 OK", tone: "ok" },
        ],
        completes: 4,
      },
    ],
  },
  {
    id: "network",
    path: "network-engineering",
    color: "#42d8ca",
    lead: "Connect two",
    accent: "office networks.",
    text: "Configure a switch for the branch office. Separate staff and guest traffic, then test which services each network can reach.",
    checklist: ["Create staff and guest VLANs", "Assign ports and the trunk uplink", "Test what each network can reach"],
    window: {
      title: "BR-SW1 - Console",
      kind: "console",
      banner: ["BR-SW1 con0 is now available", "", "BR-SW1#configure terminal", "Enter configuration commands, one per line.  End with CNTL/Z."],
    },
    ticket: {
      id: "REQ-3114",
      title: "Branch switch setup",
      summary: ["Staff and guests share one switch.", "Keep guest traffic off the staff VLAN.", "Uplink to HQ on port 48."],
      tasks: ["Create the VLANs", "Assign access ports", "Configure the trunk uplink", "Verify the VLANs", "Test guest isolation"],
    },
    steps: [
      { prompt: "BR-SW1(config)#", command: "vlan 10" },
      { prompt: "BR-SW1(config-vlan)#", command: "name STAFF" },
      { prompt: "BR-SW1(config-vlan)#", command: "vlan 20" },
      { prompt: "BR-SW1(config-vlan)#", command: "name GUEST", completes: 0 },
      { prompt: "BR-SW1(config-vlan)#", command: "interface range gi1/0/1 - 12" },
      { prompt: "BR-SW1(config-if-range)#", command: "switchport access vlan 10", completes: 1 },
      { prompt: "BR-SW1(config-if-range)#", command: "interface gi1/0/48" },
      { prompt: "BR-SW1(config-if)#", command: "switchport mode trunk", completes: 2 },
      { prompt: "BR-SW1(config-if)#", command: "end" },
      {
        prompt: "BR-SW1#",
        command: "show vlan brief",
        output: ["VLAN Name       Status    Ports", "10   STAFF      active    Gi1/0/1, Gi1/0/2, Gi1/0/3 ...", "20   GUEST      active    Gi1/0/13, Gi1/0/14 ..."],
        completes: 3,
      },
      {
        prompt: "BR-SW1#",
        command: "ping 10.0.10.20 source vlan 20",
        output: ["Sending 5, 100-byte ICMP Echos to 10.0.10.20, timeout is 2 seconds:", ".....", { text: "Success rate is 0 percent (0/5)", tone: "ok" }],
        completes: 4,
      },
    ],
  },
  {
    id: "security",
    path: "cybersecurity",
    color: "#bf9aff",
    lead: "Investigate a",
    accent: "security alert.",
    text: "Follow a suspicious sign-in across identity and endpoint logs. Isolate the affected workstation and document the incident.",
    checklist: ["Query sign-in and endpoint logs", "Isolate the affected workstation", "Write up the incident"],
    window: { title: "Logs - Advanced hunting", kind: "query", banner: ["Advanced hunting - last 24 hours"] },
    ticket: {
      id: "ALR-5521",
      title: "Impossible travel alert",
      summary: ["j.ortiz signed in from two countries", "within 17 minutes.", "Find out what happened and contain it."],
      tasks: ["Review the sign-ins", "Find the workstation", "Check what ran on it", "Isolate the workstation", "Document the incident"],
    },
    steps: [
      {
        prompt: ">",
        command: 'SigninLogs | where UserPrincipalName == "j.ortiz@contoso.com" | take 2',
        output: [
          "TimeGenerated  Location       IPAddress      Result",
          "08:02          Dallas, US     203.0.113.24   Success",
          { text: "08:19          Bucharest, RO  198.51.100.77  Success   impossible travel", tone: "warn" },
        ],
        completes: 0,
      },
      {
        prompt: ">",
        command: 'DeviceLogonEvents | where AccountName == "j.ortiz" | project Timestamp, DeviceName',
        output: ["Timestamp  DeviceName", { text: "08:21      WS-114", tone: "warn" }],
        completes: 1,
      },
      {
        prompt: ">",
        command: 'DeviceProcessEvents | where DeviceName == "WS-114" and FileName == "powershell.exe"',
        output: [{ text: "08:23  WS-114  powershell.exe -NoProfile -EncodedCommand JABjAD0A...", tone: "error" }],
        completes: 2,
      },
      {
        prompt: "action>",
        command: "Isolate device WS-114",
        output: [{ text: "Isolation: Completed - WS-114 can reach only the security service", tone: "ok" }],
        completes: 3,
      },
      {
        prompt: "action>",
        command: "Add incident note INC-2041",
        output: [{ text: "Timeline, affected account and containment steps saved", tone: "ok" }],
        completes: 4,
      },
    ],
  },
  {
    id: "cloud",
    path: "cloud-administration",
    color: "#62cafa",
    lead: "Deploy a private",
    accent: "cloud workspace.",
    text: "Build a virtual network, provision the team’s servers and verify that the application stays off the public internet.",
    checklist: ["Build the virtual network and subnet", "Deploy servers with no public IP", "Verify the app stays private"],
    window: { title: "Azure Cloud Shell", kind: "cloudshell", banner: ["Requesting a Cloud Shell.Succeeded.", "Connecting terminal..."] },
    ticket: {
      id: "REQ-4630",
      title: "Private team workspace",
      summary: ["The design team needs an internal app.", "Nothing may be reachable from the internet.", "Use the team-rg resource group."],
      tasks: ["Create the virtual network", "Add the app subnet", "Deploy the app server", "Block internet traffic", "Verify no public IP"],
    },
    steps: [
      {
        prompt: "PS /home/admin>",
        command: "az network vnet create -g team-rg -n team-vnet --address-prefixes 10.20.0.0/16",
        output: [{ text: '"provisioningState": "Succeeded"', tone: "ok" }],
        completes: 0,
      },
      {
        prompt: "PS /home/admin>",
        command: "az network vnet subnet create -g team-rg --vnet-name team-vnet -n app --address-prefixes 10.20.1.0/24",
        output: [{ text: '"provisioningState": "Succeeded"', tone: "ok" }],
        completes: 1,
      },
      {
        prompt: "PS /home/admin>",
        command: 'az vm create -g team-rg -n app01 --image Ubuntu2404 --vnet-name team-vnet --subnet app --public-ip-address ""',
        output: ['"privateIpAddress": "10.20.1.4",', { text: '"publicIpAddress": ""', tone: "ok" }],
        completes: 2,
      },
      {
        prompt: "PS /home/admin>",
        command: "az network nsg rule create -g team-rg --nsg-name app01NSG -n deny-internet --priority 100 --access Deny --source-address-prefixes Internet",
        output: [{ text: '"access": "Deny", "direction": "Inbound"', tone: "ok" }],
        completes: 3,
      },
      {
        prompt: "PS /home/admin>",
        command: 'az vm list-ip-addresses -g team-rg -n app01 --query "[].virtualMachine.network.publicIpAddresses[]"',
        output: [{ text: "[]", tone: "ok" }],
        completes: 4,
      },
    ],
  },
];

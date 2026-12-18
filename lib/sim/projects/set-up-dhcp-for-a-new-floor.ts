import { leaseDays } from "../dhcp";
import { dhcpServer, FLOOR3_PRINTERS } from "../machines/dhcp-server";
import type { DhcpScope, MachineState } from "../types";
import type { SimProject } from "./types";

const SCOPE_ID = "10.20.33.0";

function scopeOf(state: MachineState): DhcpScope | undefined {
  return state.dhcp?.scopes.find((scope) => scope.id === SCOPE_ID);
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

export const setUpDhcpForANewFloor: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "dhcp-administration",
  slug: "set-up-dhcp-for-a-new-floor",
  machine: dhcpServer,
  ticket: {
    id: "REQ-2028",
    priority: "Normal",
    from: "Dev Patel, IT Manager",
    title: "Set up DHCP for a new floor",
    request: `The new third floor needs DHCP: about 120 devices, and the printers must always get the same address. You are signed in to HQ-DC02, which has the DHCP Server role installed and is authorized in the directory. Its partner HQ-DC01 is already an authorized DHCP server. Create the scope Floor3 for 10.20.33.100 to 10.20.33.250 with mask 255.255.255.0 and make sure it is active. Staff laptops come and go, so set the lease duration to 1 day. Exclude 10.20.33.100 to 10.20.33.110 for devices with fixed addresses. Reserve an address for each printer: ${FLOOR3_PRINTERS.map((item) => `${item.name} (MAC ${item.clientId}) gets ${item.ip}`).join("; ")}. Hand out the router 10.20.33.1, the DNS servers 10.20.30.10 then 10.20.30.11 and the DNS domain harborline.local. Last, make the scope resilient with a load-balance failover relationship with HQ-DC01, and make sure the partner has the final settings (replicate if you change the scope after creating the relationship). Use the DhcpServer PowerShell cmdlets, one command per line: Add-DhcpServerv4Scope, Set-DhcpServerv4Scope, Add-DhcpServerv4ExclusionRange, Add-DhcpServerv4Reservation, Set-DhcpServerv4OptionValue, Add-DhcpServerv4Failover and Invoke-DhcpServerv4FailoverReplication, and the Get-DhcpServerv4... cmdlets to check your work. There is no DHCP console window in this simulation, and no client devices that take leases from the scope.`,
    access: { username: "Administrator", password: dhcpServer.administratorPassword },
    requirements: [
      "Scope Floor3 10.20.33.100-10.20.33.250 /24, active",
      "Lease duration 1 day",
      "Exclusions .100-.110",
      "Reservations for 3 printers",
      "Options: router 10.20.33.1, DNS 10.20.30.10/.11, domain harborline.local",
      "Failover with HQ-DC01 in load-balance mode",
    ],
  },
  tasks: [
    {
      id: "scope",
      title: "Create the active scope Floor3: 10.20.33.100 to 10.20.33.250, mask 255.255.255.0",
      lessonSlug: "lesson-1",
      check: (state) => {
        const scope = scopeOf(state);
        return Boolean(scope && scope.name.toLowerCase() === "floor3" && scope.start === "10.20.33.100" && scope.end === "10.20.33.250" && scope.mask === "255.255.255.0" && scope.state === "Active");
      },
    },
    {
      id: "lease",
      title: "Set the lease duration to 1 day",
      lessonSlug: "lesson-2",
      check: (state) => {
        const scope = scopeOf(state);
        return Boolean(scope && Math.abs(leaseDays(scope.lease) - 1) < 1e-9);
      },
    },
    {
      id: "exclusions",
      title: "Exclude 10.20.33.100 to 10.20.33.110 and reserve an address for each of the 3 printers",
      lessonSlug: "lesson-3",
      check: (state) => {
        const scope = scopeOf(state);
        if (!scope) return false;
        const excluded = scope.exclusions.some((item) => item.start === "10.20.33.100" && item.end === "10.20.33.110");
        const reserved = FLOOR3_PRINTERS.every((printer) => scope.reservations.some((item) => item.ip === printer.ip && item.clientId === printer.clientId));
        return excluded && reserved;
      },
    },
    {
      id: "options",
      title: "Set the options: router 10.20.33.1, DNS servers 10.20.30.10 and 10.20.30.11, domain harborline.local",
      lessonSlug: "lesson-4",
      check: (state) => {
        const scope = scopeOf(state);
        return Boolean(scope && same(scope.router, ["10.20.33.1"]) && same(scope.dnsServers, ["10.20.30.10", "10.20.30.11"]) && scope.dnsDomain.toLowerCase() === "harborline.local");
      },
    },
    {
      id: "failover",
      title: "Create a load-balance failover relationship with HQ-DC01 for the scope, with the final settings replicated",
      lessonSlug: "lesson-5",
      check: (state) => Boolean(state.dhcp?.failovers.some((item) => item.scopeIds.includes(SCOPE_ID) && item.partner === "HQ-DC01" && item.mode === "LoadBalance" && !item.dirty)),
    },
  ],
};

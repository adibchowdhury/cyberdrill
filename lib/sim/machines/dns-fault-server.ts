import { dnsRecord, newZone } from "../dns";
import type { MachineState } from "../types";
import { createStaffDomainController } from "./staff-domain-controller";
import { windowsServer2025 } from "./windows-server-2025";

export const HQ_APP01_ADDRESS = "10.20.30.30";
export const STALE_ADDRESS = "10.20.30.25";

// HQ-DC01 with DNS in a bad state: harborline.local still points HQ-APP01 at the address it had before the move,
// there is no intranet alias, no reverse zone for 10.20.30.0/24, no forwarders and dynamic updates are off.
export function createDnsFaultServer(): MachineState {
  const state = createStaffDomainController();
  const fqdn = "hq-dc01.harborline.local";
  const forward = newZone("harborline.local", true, fqdn);
  forward.records.push(
    dnsRecord("@", "A", "10.20.30.10"),
    dnsRecord("hq-dc01", "A", "10.20.30.10"),
    dnsRecord("hq-fs01", "A", "10.20.30.20"),
    dnsRecord("hq-app01", "A", STALE_ADDRESS),
    dnsRecord("acc-pc07", "A", "10.20.30.57"),
  );
  state.dns = { zones: [forward, newZone("_msdcs.harborline.local", true, fqdn)], forwarders: [], verified: [] };
  return state;
}

export const dnsFaultServer = {
  id: "dns-fault-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDnsFaultServer,
};

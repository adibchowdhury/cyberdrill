import { INSIDE_IF, OUTSIDE_IF, OUTSIDE_IP, WEB_IP, aclPermits, httpsPublished, type NatState } from "../nat";
import type { MachineState } from "../types";
import type { NetworkProject } from "./types";

const nat = (state: MachineState): NatState | null => state.nat ?? null;

/** Every address in 192.168.10.0/24 is translated, and nothing outside it is. */
function wholeOffice(state: NatState, acl: number) {
  for (let host = 1; host <= 254; host += 1) if (!aclPermits(state, acl, `192.168.10.${host}`)) return false;
  return !aclPermits(state, acl, "192.168.11.5") && !aclPermits(state, acl, "10.0.0.1") && !aclPermits(state, acl, "192.168.9.250");
}

const interfacesMarked = (state: MachineState) => nat(state)?.roles[INSIDE_IF] === "inside" && nat(state)?.roles[OUTSIDE_IF] === "outside";

const patConfigured = (state: MachineState) => {
  const current = nat(state);
  return Boolean(current?.rules.some((rule) => rule.kind === "pat" && rule.overload && rule.iface === OUTSIDE_IF && wholeOffice(current, rule.acl)));
};

const forwardsHttps = (state: MachineState) => Boolean(nat(state) && httpsPublished({ ...nat(state)!, roles: { ...nat(state)!.roles, [INSIDE_IF]: "inside", [OUTSIDE_IF]: "outside" } }));

/** The only thing published is HTTPS to the web server: no whole-host mapping, no other port. */
const onlyHttps = (state: MachineState) => {
  const current = nat(state);
  if (!current || !forwardsHttps(state)) return false;
  return current.rules.every((rule) => rule.kind === "pat" || (rule.kind === "port" && rule.inside === WEB_IP && rule.insidePort === 443 && rule.outside === OUTSIDE_IP && rule.outsidePort === 443));
};

const seen = (state: MachineState, check: string) => Boolean(nat(state)?.checks.includes(check));

export const publishAnInternalServerSafely: NetworkProject = {
  path: "network-engineering",
  module: "nat-and-pat",
  slug: "publish-an-internal-server-safely",
  lab: "nat",
  ticket: {
    id: "NET-11001",
    title: "Publish an Internal Server Safely",
    priority: "High",
    from: "Dana Whitfield, Operations Manager",
    request:
      "Our customers need to reach the new web server WEB1 (192.168.10.20) over HTTPS, and staff PCs need internet access, but everything else in the office must stay private. The router GW1 has the office on GigabitEthernet0/0 and the provider on GigabitEthernet0/1. The provider routes only one public address to us, 203.0.113.2, which is GW1's own outside address. Nothing is translated yet. Configure GW1, then prove it works from the staff PCs and from outside, using REMOTE-PC, a laptop on the internet.",
    requirements: [
      "Open GW1, enter privileged mode and configure terminal. Mark GigabitEthernet0/0 as the inside interface and GigabitEthernet0/1 as the outside interface.",
      "Let every host in 192.168.10.0/24 reach the internet by sharing GW1's outside address (PAT, with an access list that matches the whole office network and no other)",
      "Publish only HTTPS (TCP 443) on the public address to WEB1. WEB1 also has remote desktop (TCP 3389) open inside the office: it must not be reachable from the internet. Do not map the whole server.",
      "Test from PC-A and PC-B (ping an internet host such as 198.51.100.10) and from REMOTE-PC (Test-NetConnection 203.0.113.2 -Port 443, then -Port 3389).",
      "Finish by reading GW1's translation table and NAT statistics.",
    ],
  },
  tasks: [
    { id: "interfaces", title: "Mark GigabitEthernet0/0 ip nat inside and GigabitEthernet0/1 ip nat outside on GW1", lesson: 1, check: interfacesMarked },
    { id: "pat", title: "Translate the whole 192.168.10.0/24 office to GW1's outside interface with an access list and overload", lesson: 3, check: (s) => interfacesMarked(s) && patConfigured(s) },
    { id: "inside-works", title: "From PC-A and from PC-B, ping an internet host and get replies through the translation", lesson: 5, check: (s) => seen(s, "inside:pc-a") && seen(s, "inside:pc-b") },
    { id: "forward", title: "Forward public TCP 443 on 203.0.113.2 to WEB1 (192.168.10.20) port 443", lesson: 4, check: (s) => interfacesMarked(s) && forwardsHttps(s) },
    { id: "only-https", title: "Publish nothing else: no whole-host static mapping and no other forwarded port", lesson: 2, check: (s) => interfacesMarked(s) && onlyHttps(s) },
    { id: "outside-https", title: "From REMOTE-PC, connect to 203.0.113.2 on port 443 and see TcpTestSucceeded True", lesson: 4, check: (s) => seen(s, "outside:https") },
    { id: "outside-closed", title: "From REMOTE-PC, show that port 3389 on the public address is not reachable while HTTPS is published", lesson: 4, check: (s) => onlyHttps(s) && seen(s, "outside:rdp-closed") },
    { id: "inspect", title: "On GW1, run show ip nat translations and show ip nat statistics after the traffic", lesson: 5, check: (s) => seen(s, "show:translations") && seen(s, "show:statistics") },
  ],
};

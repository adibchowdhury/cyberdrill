import { hqFs01 } from "../machines/hq-fs01";
import { RDP_GROUP, remotingReady, scopedTo, WINRM_GROUP } from "../remoting";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const RDP_KEY = "HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server";
const NLA_KEY = `${RDP_KEY}\\WinStations\\RDP-Tcp`;
const ADMIN_SUBNET = "10.0.50.0/24";

function rdpOk(state: MachineState) {
  const group = state.firewall.find((item) => item.displayGroup === RDP_GROUP);
  return state.registry[RDP_KEY]?.fDenyTSConnections === 0 && state.registry[NLA_KEY]?.UserAuthentication === 1 && group?.enabled === true;
}

export const manageServersWithoutLeavingYourDesk: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "remote-administration",
  slug: "manage-servers-without-leaving-your-desk",
  machine: hqFs01,
  ticket: {
    id: "REQ-2019",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Make the servers manageable from my desk",
    request:
      "I'm tired of walking to the server room. Make HQ-FS01 manageable from my desk, securely. You are signed in to HQ-FS01. Turn on Remote Desktop with Network Level Authentication, set up PowerShell remoting, install the remote administration tools, and make sure both only accept connections from the admin subnet, 10.0.50.0/24. This simulation has one server (HQ-APP01, Windows Admin Center and remote MMC connections are not part of it).",
    access: { username: "Administrator", password: hqFs01.administratorPassword },
    requirements: [
      "Remote Desktop enabled with Network Level Authentication",
      "PowerShell remoting enabled (WinRM running, starts automatically)",
      "Remote Server Administration Tools installed",
      "Remote Desktop and Windows Remote Management firewall rules limited to 10.0.50.0/24",
    ],
  },
  tasks: [
    { id: "rdp", title: "Enable Remote Desktop with NLA", lessonSlug: "lesson-1", check: rdpOk },
    { id: "remoting", title: "Enable PowerShell remoting", lessonSlug: "lesson-2", check: remotingReady },
    { id: "rsat", title: "Install the remote administration tools", lessonSlug: "lesson-3", check: (state) => state.features.some((feature) => feature.name === "RSAT" && feature.installed) },
    {
      id: "scope",
      title: "Limit both firewall rule groups to 10.0.50.0/24",
      lessonSlug: "lesson-1",
      check: (state) => scopedTo(state, RDP_GROUP, ADMIN_SUBNET) && scopedTo(state, WINRM_GROUP, ADMIN_SUBNET),
    },
  ],
};

import { swChecks as sw } from "../switchcfg";
import type { NetworkProject } from "./types";

export const deployANewAccessSwitch: NetworkProject = {
  path: "network-engineering",
  module: "switch-configuration",
  slug: "deploy-a-new-access-switch",
  lab: "switch",
  ticket: {
    id: "NET-15001",
    title: "Deploy a New Access Switch",
    priority: "Normal",
    from: "Dana Whitfield, Operations Manager",
    request:
      "A new switch has been racked for the second floor and the installer has plugged in the desks. It is still on factory settings, so nobody can tell it from any other switch, it has no password and we cannot reach it from our desks. Connect to its console and bring it into service: a proper name and secure access, a management address, the desk ports in the staff VLAN, and notes on each port. The installer says one desk port shut itself off while the cables were being tidied, and the patch cable on port 5 has been replaced. Check both, then save, and test that I can log in over SSH.",
    requirements: [
      "On the console, read the version and note the model and serial number for the inventory.",
      "Set the hostname SW2-FL2-01, an enable secret (not an enable password), no ip domain-lookup, and a warning banner.",
      "Management: give interface vlan 1 the address 192.168.1.2/24 and bring it up, with the default gateway 192.168.1.1. (Dedicated management VLANs come in a later module.)",
      "SSH only: domain name, a 2048-bit RSA key pair, SSH version 2, a local user with a secret, and all VTY lines 0 to 15 set to local login and transport input ssh.",
      "Ports Gi0/1 to Gi0/20 are desks: access ports in VLAN 10. Describe Gi0/24 as the uplink to CORE-1. Gi0/21 to Gi0/23 are unused: describe them and shut them down.",
      "Gi0/9 went err-disabled. Read the log to find out why before you re-enable it. On Gi0/5, check the error counters and clear them, to see whether they are still rising.",
      "Verify the result: ping the gateway from the switch, read the port overview, and log in from ADMIN-PC over SSH. Then save the configuration.",
    ],
  },
  tasks: [
    { id: "version", title: "Run show version and read the model and serial number", lesson: 1, check: (s) => sw.seen(s, "show:version") },
    { id: "identity", title: "Hostname SW2-FL2-01, an enable secret, no ip domain-lookup and a banner", lesson: 1, check: sw.identity },
    { id: "mgmt", title: "Bring up interface vlan 1 as 192.168.1.2/24 and set the default gateway 192.168.1.1", lesson: 2, check: sw.mgmt },
    { id: "ssh", title: "Enable SSH only: domain name, 2048-bit keys, version 2, a local user with a secret, VTY 0 to 15 with local login and SSH", lesson: 2, check: sw.ssh },
    { id: "access-ports", title: "Make Gi0/1 to Gi0/20 access ports in VLAN 10 (interface range)", lesson: 3, check: sw.ports },
    { id: "descriptions", title: "Describe the uplink Gi0/24 (CORE-1) and shut down and describe the unused Gi0/21 to Gi0/23", lesson: 3, check: sw.described },
    { id: "recover", title: "Read show logging, then recover the err-disabled port Gi0/9 with shutdown and no shutdown", lesson: 4, check: sw.recovered },
    { id: "counters", title: "Look at Gi0/5 with show interfaces, run clear counters, and look again to see if the errors still rise", lesson: 4, check: (s) => sw.seen(s, "counters:confirmed") },
    { id: "ping", title: "Ping the default gateway 192.168.1.1 from the switch", lesson: 5, check: (s) => sw.seen(s, "ping:gateway") && sw.mgmt(s) },
    { id: "status", title: "Read show interfaces status once the ports are configured", lesson: 4, check: (s) => sw.seen(s, "status:verified") },
    { id: "ssh-test", title: "On ADMIN-PC, log in with ssh <your user>@192.168.1.2", lesson: 5, check: (s) => sw.seen(s, "ssh:ok") && sw.ssh(s) },
    { id: "save", title: "Save the finished configuration with copy running-config startup-config", lesson: 5, check: sw.saved },
  ],
};

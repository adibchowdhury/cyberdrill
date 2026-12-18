import { deviceChecks as cfg } from "../device";
import type { NetworkProject } from "./types";

export const takeOverAnUndocumentedRouter: NetworkProject = {
  path: "network-engineering",
  module: "network-device-fundamentals",
  slug: "take-over-an-undocumented-router",
  lab: "device",
  ticket: {
    id: "NET-14001",
    title: "Take Over an Undocumented Router",
    priority: "High",
    from: "Dana Whitfield, Operations Manager",
    request:
      "The engineer who ran our edge router has left and wrote nothing down. You are now responsible for it. Connect to its console, find out what it is and how it is set up, take a safe backup of it exactly as you found it, then bring it up to our baseline: a proper name, a secret for privileged mode, a local account, SSH instead of Telnet and a warning banner. Save your work so a power cut does not undo it, and leave notes so the next person is not in the dark.",
    requirements: [
      "On the console, enter privileged mode and read the version, the interfaces, the flash and the running configuration.",
      "Compare the running configuration with the startup configuration. Something typed on the router was never saved: do not lose it.",
      "Before you change anything, back up the running configuration to the backup server 192.0.2.10 over SCP (user backup). TFTP sends it in clear text, so it does not count.",
      "Apply the baseline: hostname R1, enable secret, a local user, domain name lab.example, RSA keys (2048 bits), SSH version 2, VTY lines with local login and SSH only, and a banner.",
      "Check SSH with show ip ssh, then save with copy running-config startup-config.",
    ],
  },
  tasks: [
    { id: "read", title: "Read show version and show running-config on the router", lesson: 1, check: (s) => cfg.seen(s, "show:version") && cfg.seen(s, "show:running") },
    { id: "document", title: "Record the interfaces and flash: run show ip interface brief and show flash:", lesson: 5, check: (s) => cfg.seen(s, "show:interfaces") && cfg.seen(s, "show:flash") },
    { id: "compare", title: "Read the startup configuration with show startup-config and see that it differs from the running one", lesson: 2, check: (s) => cfg.seen(s, "show:startup") && (cfg.differs(s) || cfg.saved(s) || cfg.backedUp(s)) },
    { id: "backup", title: "Back up the original running configuration to 192.0.2.10 over SCP before changing anything", lesson: 4, check: cfg.backedUp },
    { id: "hostname", title: "Give the router the hostname R1", lesson: 3, check: cfg.hostname },
    { id: "secrets", title: "Set an enable secret and create a local user with a secret", lesson: 3, check: cfg.secrets },
    { id: "ssh", title: "Enable SSH: domain name, RSA keys, version 2, VTY lines with local login and transport input ssh", lesson: 3, check: cfg.ssh },
    { id: "banner", title: "Set a login banner with banner motd", lesson: 3, check: cfg.banner },
    { id: "verify-ssh", title: "Run show ip ssh and see SSH Enabled", lesson: 3, check: (s) => cfg.ssh(s) && cfg.seen(s, "show:ssh-on") },
    { id: "save", title: "Save the finished configuration to the startup configuration, including the default route that was never saved", lesson: 2, check: cfg.saved },
  ],
};

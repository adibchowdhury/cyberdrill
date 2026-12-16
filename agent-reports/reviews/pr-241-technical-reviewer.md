[technical-reviewer] verdict: PASS
commit: 87847c7a86e3117a2a0e84f38c1ac13df3aecb0b

Diagram isolated-lab (Cybersecurity module 8): registered, embedded once in 08-security-lab-and-toolkit.md. NetworkMap, two zones (lab, home network), virtual switch with three VMs and a hidden edge, separate narrow layout, no controls. Technically sound: host-only network has no route out, so a packet to the home side is dropped (red cross); analyst VM captures a copy (needs promiscuous/mirror setting, a detail the lesson text covers). 192.168.56.x is the VirtualBox host-only default and is private. Checks files not changed.

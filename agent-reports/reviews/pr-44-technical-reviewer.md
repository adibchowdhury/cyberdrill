[technical-reviewer] verdict: CHANGES NEEDED
commit: d0ca8d73e35bcf914d58e961c003ec1d96478227

Linux Administration curriculum design. Structure is sound: same JSON shape as existing paths, 8 phases, 65 modules numbered 1 to 65 with no gaps, 5 lessons each, unique ticket ids, realistic briefs. Commands and tools named (sudoers.d/visudo, getfacl/setfacl, xfs_growfs, resize2fs, mdadm, chrony, netplan, nmcli, firewalld, ufw, nftables, SELinux restorecon/semanage, AppArmor, faillock, pam_pwquality, auditd, AIDE, cloud-init, Podman, libvirt) are correct.

Findings:
1. PR description: "CompTIA Linux+ (XK0-005)" is out of date. CompTIA released Linux+ XK0-006 in July 2025, and it is the current exam (source: comptia.org Linux+ page; confirm the XK0-005 retirement date there). Update the description; the module 65 certification-map lesson must use XK0-006. Coverage of XK0-006's themes (IaC, containers, Git, troubleshooting) is present in modules 43 to 62.
2. lib/path/curricula/linux-administration.json, module slugs clash with other paths (the linux-writer playbook says they must not): `firewalls` (Network Engineering), `network-troubleshooting` and `performance-monitoring` (Windows Administration). Rename, for example `linux-firewalls`, `linux-network-troubleshooting`, `linux-performance-monitoring`.

Minor, not blocking: no `tuned` profiles, IPv6 or NIC bonding, or shell startup files (/etc/profile, .bashrc); some phase 6 to 8 briefs are terse (module 65 "Combine everything.", module 57, module 64 request reads as a command, not a ticket); phase slugs stutter ("linux-linux-foundations"); briefs have 4 tasks for 5 lessons.

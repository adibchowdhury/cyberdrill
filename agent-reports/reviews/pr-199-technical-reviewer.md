[technical-reviewer] verdict: PASS
commit: 8299b874b1f6f2ab3afc6ea0e7c3207b7ffc1ff4

- File 31-dhcp-and-time-synchronisation.md; all 5 lessons present in order with exact titles; all sections present; no visuals.
- Checked: DHCP UDP 67/68, DORA, renew at about half the lease, 169.254.0.0/16, relay; dnsmasq options and /var/lib/misc/dnsmasq.leases; ISC DHCP end of life with Kea as successor; NTP UDP 123, strata, Kerberos 5 minute default; chrony makestep, chronyc tracking/sources (^* ^+ ^?), Reach 377 octal, service and config names per distro (chronyd vs chrony); timedatectl output. All correct (chrony and dnsmasq man pages, RFC 2131).

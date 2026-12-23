# Fact check: Cybersecurity module 3 (Operating System Security Basics)

Date: 2026-12-23. Checked by `cyber-writer`.

## Pages opened

- Lesson 1 (enforcement): Microsoft Learn on UAC ("how it works": two access tokens for an administrator), the Windows Firewall page (service display name Windows Defender Firewall).
- Lesson 2 (accounts): Microsoft Learn default user accounts (built-in Administrator can be disabled; it exists in every version), UAC page again, the `Get-LocalGroupMember` and `Disable-LocalUser` syntax.
- Lesson 3 (permissions): Microsoft Learn `icacls` (`/remove` takes a SID or name; `(F)`, `(M)`, `(R)`, `(OI)`, `(CI)` as used); `find -perm -o+w` run locally and it lists files with the others-write bit.
- Lesson 4 (services): Microsoft Learn `Get-NetTCPConnection` (`-State Listen`) and `Get-Service` (`-DependentServices`); the CISA Known Exploited Vulnerabilities feed for CVE-2021-34527 (Windows Print Spooler remote code execution, added 2021-11-03).
- Lesson 5 (patching): Microsoft Learn Windows 10 lifecycle (end of support 14 October 2025), the WSUS page, the `Get-HotFix` page (returns only updates supplied by Component Based Servicing), the CISA KEV feed.

## Corrections

- Lesson 5: WSUS was listed as a normal management product. Microsoft states it is deprecated (no new features) but still supported for production. The text now says so.
- Lesson 5: the CVSS bands ended at "below that Low". They now read 0.1 to 3.9 Low, with 0.0 meaning no impact.

## Confirmed without change

Two tokens for a split-token administrator; built-in Administrator can be disabled; Windows 10 end of support date; `Get-HotFix` limits; `icacls /remove`; `find -perm -o+w`; CVE-2021-34527 is the Print Spooler flaw and is in the KEV catalogue.

## Could not confirm

- Patch Tuesday as the second Tuesday, `dnf check-update` exit code 100, `/var/run/reboot-required`, `unattended-upgrades` and `dnf-automatic`, the `ss -tulpn` flags, `journalctl -u ssh` versus `sshd`, the `getent group sudo` GID 27 example, sample output values (OS build number, KB number): well known, but no official page was opened for them in this run.
- Integrity levels, SELinux versus AppArmor defaults, and the umask 022 result: general knowledge, not opened.

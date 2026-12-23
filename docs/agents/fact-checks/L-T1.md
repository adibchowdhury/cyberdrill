# Fact check: Linux Administration module 1 (L-T1)

Date: 2026-12-23. Checked by: secretary.

## Pages opened

- Lessons 1 and 5 (kernel, `uname`, `systemd-detect-virt`, support periods): freedesktop.org systemd-detect-virt manual, man7.org systemd-detect-virt manual, kernel.org releases page, Ubuntu release cycle page (ubuntu.com/about/release-cycle), Red Hat "Red Hat Enterprise Linux Life Cycle" page, Debian releases page (debian.org/releases).
- Lesson 2 (GNU, Linux, licence): gnu.org initial announcement, kernel.org licence rules (docs/process/license-rules).
- Lesson 3 and 5 (families, Rocky): Rocky Linux 9.0 release announcement (rockylinux.org/news).

## Confirmed

- Kernel release every 9 to 10 weeks; long-term kernels exist and get fixes for years.
- Linux kernel is GPL-2.0 only (copyleft).
- Ubuntu LTS every two years with five years of standard security maintenance; 24.04 released April 2024.
- RHEL major release has a ten-year life cycle (full support plus maintenance support).
- Debian stable: three years full support then two years LTS, five in all ("several years" in the lesson holds).
- Rocky Linux 9 supported until 31 May 2032, matching the RHEL 9 ten-year schedule.
- `systemd-detect-virt` identifiers `kvm`, `microsoft`, `docker`, `podman`; it detects containers by default.

## Corrections

- Lesson 2: "In 1983 Richard Stallman started the GNU Project" now says he announced it in 1983 and that work began in 1984 (gnu.org).

## Could not confirm

- That `systemd-detect-virt` prints the word `none` on physical hardware: both manual pages only document the exit status (non-zero). Widely seen in practice, not stated in the manual.
- Fedora's support period of "about a year": the Fedora documentation site refused access (Anubis block). Left unchanged.
- That Ubuntu 24.04 ships kernel 6.8 (page text did not show it).
- Android uses the Linux kernel, TOP500 all Linux, cloud provider usage: not checked against a source in this run.

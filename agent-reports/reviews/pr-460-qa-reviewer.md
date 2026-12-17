[qa-reviewer] verdict: PASS
commit: 6b918b09815d20463ccfa4131adb054633942ddc

- CI passed on this commit; merges cleanly; title, base `main`, agent branch and description sections are in order. Only `lib/sims/scenario/projects/linux-administration.ts` and the one `"status"` line in `linux-administration.json` changed.
- Read the whole lab (REQ-3001, 3 evidence items, 6 parts). Checked with a script against `linux-administration.json`: module and project slugs match, status flips to `available` for this project only, all five lessons are covered, answer ids exist. The generic scenario tests cover this lab and pass in CI. The order part is not shown already sorted.
- Content read for logic: kernel versus release number (6.8 and 24.04), GPLv2 correction, family and package manager table (Ubuntu/apt, Rocky/dnf, SLES/zypper), container versus VM with `systemd-detect-virt` printing `kvm`, and the five-year LTS choice all agree with the evidence. The explanation notes Rocky would also fit; Rocky is not among the options, so the single answer is unambiguous.
- No components or pages changed, so no accessibility review applies.
- Nit (not blocking): the correct option is the longest in all three single-choice parts; ticket id `REQ-3001` is also used by the Cloud lab in #458 (different path).

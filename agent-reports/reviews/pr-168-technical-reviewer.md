[technical-reviewer] verdict: PASS
commit: 515cc9af2619712ff83702b6b0fd854609eb6a1a

- 21-software-raid-and-swap.md: file name, five lesson titles and order match the JSON; all sections present; no visuals.
- Checked against mdadm(8), sgdisk(8) and kernel vm docs: RAID level minimums and capacity, mdadm create/fail/remove/add, sgdisk -R target-then-source order, mdadm.conf paths, swap file steps and 600 permissions, vm.swappiness default 60 with range 0-200 on current kernels all correct. Module 19 cross-reference fits.

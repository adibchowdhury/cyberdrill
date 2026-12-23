# Fact check: Cybersecurity module 8 (Security Lab and Toolkit)

Date: 2026-12-23. Checked by `cyber-writer`.

## Pages opened

- Lesson 1 (why a lab): no commands; event 4625 is covered in the C-T2 note (Microsoft Learn event 4625).
- Lesson 2 (VMs and networks): VirtualBox manual (networking details: host-only addresses allowed in 192.168.56.0/21; `VBoxManage modifyvm --nicN` with `intnet` and `--intnetN`; `VBoxManage snapshot ... take`), Microsoft Learn `New-VMSwitch` (switch types), `Checkpoint-VM` (`-SnapshotName`), and the Hyper-V overview (included in Windows 11 Pro, Enterprise and Education).
- Lesson 3 (tools): Nmap reference guide, version detection (`-sV`); `Get-NetTCPConnection` (checked in the C-T2 note); `Get-FileHash` (C-T2 note).
- Lesson 4 (capture): none opened beyond what is listed under "Could not confirm".
- Lesson 5 (rules): Cornell LII 18 U.S.C. 1030 (the US Computer Fraud and Abuse Act) and legislation.gov.uk (Computer Misuse Act 1990) exist under those names.

## Corrections

- Lesson 2: it said 192.168.56.0/24 is VirtualBox's default host-only network. The manual states the allowed range as 192.168.56.0/21, and the /24 default was not confirmed. The text now says the address sits inside the allowed range.

## Confirmed without change

`VBoxManage snapshot ... take` syntax; `modifyvm --nic1 intnet --intnet1 labnet`; `Checkpoint-VM -Name -SnapshotName`; `New-VMSwitch -SwitchType Private`; Hyper-V not in Windows Home; `nmap -sV` is version detection; the names of the US and UK computer crime laws.

## Could not confirm

- Wireshark and tcpdump items: `tcpdump -i -c -w`, `tcpdump -D`, `tshark -D`, `tshark -r -Y`, capture versus display filter examples, Follow TCP Stream, and the Statistics menu names. Not opened this run.
- `awk '{print $(NF-3)}'` position holds for the sample sshd line in the lesson (checked by counting fields), but no manual was opened.
- Type 1 versus type 2 classification of Proxmox VE and ESXi, free evaluation image terms, and the 16 GB suggestion: general knowledge.
- The legal summary is not legal advice, as the lesson says; no statute text beyond the titles was read.

[technical-reviewer] verdict: CHANGES NEEDED
commit: 521e8d9d795b33e552981c63e79a9aca5e5ff067

File: content/lessons/windows-administration/46-windows-authentication.md
Curriculum fit is fine: module 46 "Windows Authentication", five lesson titles match the JSON exactly in order; all sections present; only this file changed; no visuals.
Changes needed:
1. Lesson 1 (In practice): the text says `setspn -X` will "look for duplicates in the forest". `setspn -X` searches for duplicate SPNs at domain level; add `-F` to search the forest (`setspn -F -X`), or change the wording to "in the domain". Confidence high (setspn documentation: -X finds duplicates, -F queries at forest rather than domain level; Microsoft Learn was not reachable, so checked from knowledge). Lesson 5's "use setspn -X to find them" is fine as is.
Verified OK: TGT default 10 hours / 7 days renewal; 5-minute skew; port 88 TCP/UDP; AS/TGS/AP exchanges; events 4768, 4769, 4771, 4776, 4624 Authentication Package, 4625 sub statuses 0xC000006A/0xC0000234/0xC0000072; 4771 codes 0x18 and 0x17; 4769 code 0x7; KRB_AP_ERR_SKEW 0x25; KRB_AP_ERR_MODIFIED for duplicate SPNs; logon types 2, 3, 4, 5, 10; LDAP 389/636, global catalog 3268/3269; bind types; LDAP signing and channel binding; klist, nltest /dsgetdc and /sc_verify, Test-ComputerSecureChannel -Repair -Credential, Reset-ComputerMachinePassword, the NTLM audit policy name and NTLM operational log.
Minor, non-blocking: lesson 5 lists locked/disabled sub status codes (event 4625 values) next to the 4771 code for expired password; a short "(event 4625 sub status)" label would avoid confusion.

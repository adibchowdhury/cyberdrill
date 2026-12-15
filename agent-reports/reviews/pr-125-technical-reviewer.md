[technical-reviewer] verdict: PASS
commit: 2ef70416ed622315a59ef086a6432ac8051c329c

- Fit: 11-hardening-windows.md, 5 lessons match JSON, sections complete, no visuals. Cross-reference to module 28 (Logging Fundamentals) is correct.
- Accuracy checked: Windows LAPS built in and stored in AD or Entra ID, built-in Administrator disabled on client editions, NIST SP 800-63B password guidance, event IDs 4624/4625/4688 (command line needs separate policy), auditpol/secedit/gpresult/net accounts, Get-LocalGroupMember and related cmdlets, BitLocker TPM and recovery key behaviour, XTS-AES 128 default, Get-NetFirewallProfile, Get-MpComputerStatus properties (AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected), Policy Analyzer and LGPO in the Security Compliance Toolkit, CIS Level 1/2.
- Minor, not blocking: Enable-BitLocker -RecoveryPasswordProtector alone on an OS volume depends on TPM/policy; the lesson already says so. Not re-fetched from Microsoft Learn.

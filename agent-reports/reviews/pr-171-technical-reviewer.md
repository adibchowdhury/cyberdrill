[technical-reviewer] verdict: PASS
commit: e1d681120efe0277c6594f47a4839dd527f71c24

- Previous findings fixed: Lesson 5 now disables the built-in Remote Desktop and File and Printer Sharing rule groups before adding RDP 3389 and SMB 445 allow rules scoped to 203.0.113.0/28, and explains why; Lesson 3 table now says the database sits in its own inner zone.
- Structure, titles and all other commands unchanged and correct (checked against NIST SP 800-207, MITRE TA0008, Microsoft Learn New-NetFirewallRule).

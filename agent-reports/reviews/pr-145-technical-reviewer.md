[technical-reviewer] verdict: PASS
commit: 65e178494b3125cc1909222dc4f5fb20f94ec258

- Both earlier findings are fixed: the install command is now 'sysmon64.exe -accepteula -i sysmonconfig.xml', and the Key ideas now say Sysmon's blocking options are limited (Sysmon 14+ can block some executable file creation and file shredding) and are no substitute for endpoint protection. Nothing else changed since my last review, which found the rest correct.

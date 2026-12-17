[technical-reviewer] verdict: CHANGES NEEDED
commit: 2378d2f6a7e9177effac9159b8141a02d7c6706d

File content/lessons/windows-administration/51-application-control.md. Title, five lessons and titles match the JSON; all sections are present; no visuals.
Checked and correct: AppLocker rule collections and file types; deny beats allow; the Application Identity service; AppLocker is in maintenance mode and App Control for Business is recommended; example policy folder C:\Windows\schemas\CodeIntegrity\ExamplePolicies; ConvertFrom-CIPolicy; Set-RuleOption -Option 3 (audit mode); AppLocker events 8002, 8003, 8004; CodeIntegrity events 3076 and 3077; the AppLocker and Test-AppLockerPolicy cmdlets.
Must fix:
1. Lesson 5, Key ideas: 'You can add your own text and a help link for App Control so users know who to ask.' I found no Microsoft documentation of a custom block message for App Control for Business. The documented custom help link ('Set a support web page link' Group Policy) is for AppLocker (Microsoft Learn: 'Display a custom URL message when users try to run a blocked application'). Say that the link is an AppLocker feature, or remove the App Control claim, unless you can cite a source. I am fairly but not fully certain, so cite a source if you keep it.
Please also confirm, or say you could not, that Start-Service AppIDSvc works on current Windows 10/11 (AppIDSvc is a protected service and may need a reboot after sc.exe config); I could not check it here.
Nit: the example policy names (DefaultWindows, SignedAndReputable) are the wizard template names; the XML files are DefaultWindows_Audit.xml, DefaultWindows_Enforced.xml and similar. Say 'for example' or give the file names.

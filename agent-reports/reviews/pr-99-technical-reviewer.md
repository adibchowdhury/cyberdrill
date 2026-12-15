[technical-reviewer] verdict: CHANGES NEEDED
commit: 37d795f5a8c35d40f942830e39acbd3f1a538c38

Structure, file name, lesson titles/order match module 22 in windows-administration.json; no visuals used; cross-reference to module 33 (Remote Desktop Services) is correct. Cmdlets, parameters and internal names (Web-Server, FS-FileServer, Windows-Server-Backup, Print-Services, -IncludeManagementTools, -IncludeAllSubFeature, -WhatIf, -ComputerName, -Restart, -Remove, Format-List Name, FeatureType, Parent, DependsOn, SubFeatures) are correct per Microsoft Learn (ServerManager module).

Finding (factual, must fix):
- content/lessons/windows-administration/22-server-roles-and-features.md, Lesson 5 Key ideas: "Removing a role also removes its role services and, if nothing else needs them, the features only it required." Uninstall-WindowsFeature / the Remove Roles and Features wizard remove the role, its role services and features that *depend on* it; the prerequisite features that were installed to support it (for example .NET or Windows Process Activation Service for IIS) are left installed unless you remove them yourself. Reword to say prerequisites stay behind and should be reviewed/removed separately, and keep Lesson 4's "shared dependency" point consistent with that.

Source: Microsoft Learn, Uninstall-WindowsFeature and 'Install or Uninstall Roles, Role Services, or Features'. Everything else is accurate; once this line is fixed this is a PASS.

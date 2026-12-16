[technical-reviewer] verdict: CHANGES NEEDED
commit: f337fe758cec29ef8f62350575d935b948792a49

- content/lessons/windows-administration/34-windows-deployment.md, Lesson 4 In practice: 'dism /Image:C:\Mount /Enable-Feature /FeatureName:NetFx3 /All' will fail on a mounted install.wim. The .NET Framework 3.5 files are not in the image; Microsoft Learn ('Enable or disable Windows features using DISM' and the .NET 3.5 install guidance) says to supply the media's sources\sxs folder with /Source:<path> (and usually /LimitAccess). Fix: add /Source:E:\sources\sxs to the command, or use a feature whose files are in the image (for example TelnetClient).
- Everything else checked and correct: WDS ports (UDP 67/68, 69, 4011), wdsutil/Import-Wds* cmdlets, WDS deprecation note, audit mode Ctrl+Shift+F3, dism capture/apply/mount/unmount, Sysprep options and Panther logs, Mount-WindowsImage and Add-WindowsDriver, ppkg cmdlets. Titles, order and sections match the JSON.
- Nit: the file has no intro paragraph under the module heading (other modules vary, so not blocking).

# Fact check: W-T4 Windows Administration module 4 (Windows Configuration)

Date: 2026-12-23. Checked by accounts-ux.

## Pages opened

- Lessons 1 and 3: Microsoft Learn, "Launch the Windows Settings app" (ms-settings: URI list; windowsupdate and network-status confirmed), and "Get-WinEvent" plus "Creating Get-WinEvent queries with FilterHashtable" (log names, `Level` filter, the standard level names).
- Lesson 2: Microsoft Learn, "Remote Server Administration Tools" (RSAT is installed as an optional feature on Windows client).
- Lesson 4: Microsoft Learn, "setx" (1,024 character limit, `%PATH%` expansion).
- Lesson 5: Microsoft Learn, "Overview of memory dump file options for Windows", "Automatic Memory Dump", "Introduction to the page file", "Rename-Computer", "Naming conventions in Active Directory" (15 character limit, allowed characters) and "Allow access to your PC with Remote Desktop" (Home editions cannot host; Network Level Authentication).

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 1 | `ms-settings:network` opens the network page | `ms-settings:network-status`, the address Microsoft lists |
| 4 | Some versions of `setx` cut values over 1,024 characters | `setx` cuts any value over 1,024 characters |
| 5 | Small dump: stop code, drivers "and a little more" | Lists what the documentation says it holds, and that the size in the dialog label (256 KB) differs from the 64 KB Microsoft's documentation quotes |
| 5 | Automatic memory dump had no version or file location | Windows 8 and later; written to `C:\Windows\Memory.dmp` |
| 5 | Complete dump "needs a very large page file" | Page file on a local volume of at least physical memory plus 257 MB |

## Could not confirm

- The Microsoft Learn pages for MMC snap-in basics, the Event ID 41 / 6008 meanings and `firewall.cpl` returned no page, so those statements rest on the earlier text and common knowledge. Event ID 41 (Kernel-Power) and 6008 (unexpected shutdown) are unconfirmed.
- Whether the dialog on current Windows 11 builds still labels the small dump "256 KB": the simulator uses that label, and the documentation says 64 KB.
- `Level=2` meaning Error: the FilterHashtable page uses `Level=2` in an error example, but the page does not state the number-to-name table in text I could read.
- The Windows 11 Settings page names and the Task Manager tab names were not looked up.

## Second pass (2026-12-26, lesson-writer)

### Pages opened

- Microsoft Learn, "Advanced troubleshooting for Event ID 41: The system has rebooted without cleanly shutting down first": Event ID 41, source Microsoft-Windows-Kernel-Power, level Critical; Event ID 6008 is logged when the previous shutdown was unexpected (a dirty shutdown).
- Microsoft Learn, "EventManifestSchema LevelType" (predefined level values): Critical is 1, Error is 2, Warning is 3, Verbose is 5.
- Microsoft Learn, "Memory dump file options" (Windows Server troubleshooting): lists "Small memory dump (64 KB)", written to `%SystemRoot%\Minidump`, with a new file for each stop.
- Microsoft Learn, "Windows Firewall Tools": "Select START, type firewall.cpl, and press ENTER" opens the Windows Defender Firewall Control Panel applet.

### Confirmed, no change needed

- Lesson 3: Event ID 41 (Kernel-Power) and 6008 (unexpected shutdown), as the lesson uses them.
- Lesson 3: `Level=2` selects Error events in a `-FilterHashtable`.
- Lesson 1: `firewall.cpl` opens the firewall applet.
- Lesson 5: the lesson already says the 256 KB label is only a guide and that Microsoft documents 64 KB.

### Still could not confirm

- Whether the Startup and Recovery dialog on current Windows 11 builds still labels the small dump "256 KB". The documentation says 64 KB; the lesson tells the learner both.
- The MMC snap-in basics page returned no page.
- The exact Windows 11 Settings page names, the Task Manager tab names and the Win+X menu entries: no Learn page listing them was found.

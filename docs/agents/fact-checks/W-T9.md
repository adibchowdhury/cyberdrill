# Fact check: W-T9 Windows Administration module 9 (Processes & Threads)

Date: 2026-12-23. Checked by lesson-writer.

## Pages opened

- Lessons 1 and 4: Microsoft Learn, "Processes and Threads" (Win32), "Get-Process" (default table columns, CPU(s) is processor time in seconds, `-IncludeUserName`, alias `ps`), "Get-Counter" (counter path syntax, `-SampleInterval` in seconds, `-MaxSamples`, one-second default interval, English counter names).
- Lesson 3: Microsoft Learn, "Process Explorer" (author Mark Russinovich, top pane with owning accounts, handle mode and DLL mode in the bottom pane, search for handles and DLLs, Sysinternals Live, supported Windows versions).
- Lesson 5: "Stop-Process" (implemented with `Process.Kill`, `-Force` only suppresses the prompt for processes not owned by the current user, elevation needed for other users' processes), "taskkill" (`/F`, `/T`, `/PID`, `/IM`; remote processes always ended forcefully).
- Lesson 2 and 4: "tasklist" (opened for the related command options; the lesson does not use it).

## Corrections and additions

| Lesson | It said | It says now |
| --- | --- | --- |
| 1 | The default `Get-Process` table already includes a Handles column | Windows PowerShell 5.1 shows Handles by default; the PowerShell 7 documentation lists NPM, PM, WS, CPU, Id, SI and ProcessName, so the lesson now says the property exists either way |
| 5 | `taskkill /F` is what forces the end | Adds that a process on a remote computer (`/S`) is always ended forcefully |

## Could not confirm

- That `taskkill /IM` without `/F` sends a close request (the page does not say how a non-forced end works).
- The `\\live.sysinternals.com\tools\procexp64.exe` path and the name `procexp64.exe` inside the zip: the page gives `https://live.sysinternals.com/procexp.exe` and says "run procexp.exe".
- The Task Manager details (tab names, Ctrl+Shift+Esc, Startup impact ratings, Committed and In use wording, "End process tree", Set priority), Resource Monitor tab contents, `resmon`, and the Process Explorer menu names (Find Handle or DLL, Verify Image Signatures, VirusTotal option, Close Handle): no Microsoft Learn page covering them was found in this run.
- The handle limit per process, the priority class list as shown in Task Manager ("Idle" shown as "Low"), and the claim that Realtime can starve input.

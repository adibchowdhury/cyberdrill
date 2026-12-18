# Module 70: Digital Forensics: Windows Artefacts

Windows quietly records what people and programs do. These records were not built for investigators: they exist to speed up programs, remember recent files and keep the file system consistent. That is why they are so useful. An attacker who runs a tool, opens a folder or drops a file usually leaves traces they did not plan for. An **artefact** is one such trace. This module covers the main Windows artefacts for working out what ran, what a user did, how the file system changed, what was downloaded and opened, and how to merge everything into one timeline. It builds on forensics basics (module 69) and Windows logging (module 31). Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Work on forensic copies, never on the original evidence, and only on systems you are authorised to examine.

## Lesson 1: Execution evidence: Prefetch, Amcache and ShimCache

The first question in most incidents is "did that program actually run?" Three artefacts help answer it, and each proves something different.

### Key ideas
- **Prefetch** files live in `C:\Windows\Prefetch` and end in `.pf`. Windows creates one the first time a program runs, named after the executable plus a hash of its path (for example `TOOL.EXE-1A2B3C4D.pf`). Each file holds the **run count**, the most recent run times (up to eight on current Windows 10 and 11), and the files and folders the program touched in its first seconds. Prefetch is on by default on desktop Windows but is usually off on Windows Server, so its absence there means little.
- **Amcache** is a registry hive at `C:\Windows\appcompat\Programs\Amcache.hve`. It records programs that ran or were installed, with their path, size, publisher information and a **SHA-1 hash** of the file. The hash is its great strength: you can look the hash up in threat intelligence (module 38) even after the attacker deleted the file. An Amcache entry is strong evidence the file was present and examined by Windows, but check the details of your Windows version before treating it as proof of execution.
- **ShimCache** (also called AppCompatCache) lives in the `SYSTEM` hive under `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\AppCompatCache`. It lists file paths with the file's last-modified time. On modern Windows it shows that a file **existed and was seen** by the system, and does not prove it ran. It is also held in memory and written to the registry at shutdown, so a live system's copy can lag.
- Treat each artefact as a **witness**, not a verdict. Strong conclusions come from two or three agreeing artefacts plus an event log such as process creation (event 4688) or Sysmon event 1 (module 19).
- Timestamps in all of these are stored in **UTC**. Convert only when you write the report.

### In practice
- Collect the files from a forensic image or a triage collection (module 69), then parse them with free tools from Eric Zimmerman's suite:

```powershell
PECmd.exe -d "E:\Case01\Prefetch" --csv "E:\Case01\out" --csvf prefetch.csv
AmcacheParser.exe -f "E:\Case01\Amcache.hve" --csv "E:\Case01\out"
AppCompatCacheParser.exe -f "E:\Case01\SYSTEM" --csv "E:\Case01\out"
```

- Open the CSV files in Timeline Explorer (lesson 5). Search for odd names, programs run from `C:\Users\Public`, `\AppData\` or `\Temp\`, and tools that do not belong on that machine.
- Example finding: `RCLONE.EXE-` Prefetch with a run count of 3 and a last run at 02:14 UTC, an Amcache SHA-1 matching a known file-transfer tool, and no matching software deployment. That points to data being copied out and justifies scoping (module 66).

### Common mistakes
- Reading ShimCache as proof of execution. It is not on modern Windows.
- Forgetting that Prefetch keeps only a limited number of files (about 1,024 on current Windows), so old entries disappear on a busy machine.
- Running the suspect program "to see what it does" on the evidence machine. That overwrites the very artefacts you need.

### Key terms
- **Artefact**: a trace left on a system by normal operation that can show what happened.
- **Prefetch**: files that record program runs, counts and loaded files.
- **Amcache**: a registry hive that records programs and file hashes.
- **ShimCache**: a registry list of files the system saw, with last-modified times.

## Lesson 2: Registry hives and user activity

The registry holds both system settings and a diary of user behaviour. Knowing which hive to open saves hours.

### Key ideas
- System-wide hives sit in `C:\Windows\System32\config`: `SYSTEM`, `SOFTWARE`, `SAM` (local accounts) and `SECURITY`. Each user also has `NTUSER.DAT` in their profile folder and `UsrClass.dat` under `AppData\Local\Microsoft\Windows`. A live system keeps them locked, so collection tools copy them with a raw-disk method or from a snapshot.
- A hive on disk may be **dirty**: recent changes are still in the `.LOG1` and `.LOG2` transaction logs next to it. Copy these too and use a tool that replays them, such as Registry Explorer, or you will miss recent activity.
- Every registry key has a **last write time**. It shows when anything under that key last changed, which is a useful clue but not proof of what changed.
- Useful user-activity keys in `NTUSER.DAT` include **UserAssist** (programs launched from the desktop, with run counts, names stored ROT13-encoded), **RecentDocs** and the Office most-recently-used lists (files opened), and **ShellBags** (folders a user browsed, even on removable drives or network shares that are gone). ShellBags are stored across `NTUSER.DAT` and `UsrClass.dat`.
- In the `SYSTEM` hive, **BAM** (Background Activity Moderator, `HKLM\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings\<SID>`) records the last run time of executables per user on Windows 10 and later. **USBSTOR** lists USB storage devices that were connected.
- **Persistence** (ways an attacker survives a reboot, module 02) also lives here: `Run` and `RunOnce` keys, services under `HKLM\SYSTEM\CurrentControlSet\Services`, and scheduled-task entries.

### In practice
- Open the hive in Registry Explorer, load it with its logs, and look at the keys above. Or export from the command line with RECmd and a batch file of keys.
- For a live triage on a machine you manage, you can read the Run keys directly:

```powershell
Get-ItemProperty "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run"
Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
```

- Example: UserAssist shows `payroll_export.exe` launched 4 times by `jsmith`, ShellBags show `jsmith` browsed `\\fs01\finance\2026`, and BAM gives the last run time. Together they place the user, the program and the folder in one story.

### Common mistakes
- Ignoring the transaction logs and so missing the last minutes of activity.
- Treating a key's last write time as the time a user did something specific.
- Assuming the logged-on user is the person at the keyboard. Stolen credentials produce the same artefacts.

### Key terms
- **Hive**: a file that stores a section of the registry.
- **Transaction log**: `.LOG1`/`.LOG2` files holding changes not yet merged into the hive.
- **UserAssist**: a registry record of programs a user launched through the shell.
- **ShellBags**: a registry record of folders a user viewed.

## Lesson 3: NTFS: the MFT, USN journal and timestomping

NTFS, the Windows file system, keeps its own detailed records of every file. They can show files that no longer exist and files whose dates were faked.

### Key ideas
- The **Master File Table ($MFT)** has one record for every file and folder. Each record holds attributes, including `$STANDARD_INFORMATION` (`$SI`, what Explorer shows) and `$FILE_NAME` (`$FN`), and each carries four timestamps: **Modified, Accessed, Changed (the MFT record itself) and Born (created)**, often shortened to **MACB**.
- Deleting a file usually marks its MFT record as free rather than wiping it, so names, sizes and timestamps of deleted files can often be recovered until the record is reused.
- The **USN journal** (`$Extend\$UsnJrnl`, stream `$J`) is a running log of changes to files: created, renamed, data written, deleted, with the reason and a time. It often covers days or weeks, so it can show a file created, renamed and deleted within minutes.
- **Timestomping** is changing a file's timestamps to make a malicious file blend in with old system files. The common tools alter `$SI` values. The `$FN` values are changed by the file system itself and are harder to alter, so a mismatch is a clue, for example `$SI` born date earlier than `$FN` born date, or timestamps with all-zero fractional seconds that normal activity rarely produces. A mismatch is a lead to check, not final proof, because some normal operations such as moving files can also cause differences.
- Last-access times are not reliably updated on modern Windows (the setting is system-managed), so do not build a case on them.

### In practice
- Extract `$MFT` and `$J` from a forensic image and parse them:

```powershell
MFTECmd.exe -f 'E:\Case01\$MFT' --csv "E:\Case01\out" --csvf mft.csv
MFTECmd.exe -f 'E:\Case01\$J'  --csv "E:\Case01\out" --csvf usn.csv
```

- In the CSV, find the suspect file by name and compare `$SI` and `$FN` times. Then search the USN output for the same name to see when it was created, renamed or deleted.
- Example: `svchost32.exe` in `C:\ProgramData` shows a `$SI` created date of 2019 but a `$FN` created date of this Tuesday at 01:52 UTC. The USN journal shows it was created at 01:52 from a ZIP extraction. The old `$SI` date was faked.

### Common mistakes
- Trusting the dates in Explorer. They are the easiest to fake.
- Forgetting that copying a file to a new volume can reset or change its timestamps legitimately.
- Waiting too long. The USN journal has a size limit and old entries are overwritten.

### Key terms
- **MFT**: the NTFS table with a record for every file.
- **MACB**: Modified, Accessed, Changed (record) and Born (created) times.
- **USN journal**: an NTFS log of file changes.
- **Timestomping**: altering file timestamps to hide a file.

## Lesson 4: Browser, LNK and Jump List artefacts

People open files and visit sites all day, and Windows remembers. These artefacts link a person's actions to the files and sites involved, which is exactly what you need to find how a threat got in.

### Key ideas
- **Browser history** for Chrome and Edge is an SQLite database named `History` under `%LOCALAPPDATA%\Google\Chrome\User Data\<profile>\` or `%LOCALAPPDATA%\Microsoft\Edge\User Data\<profile>\`. The `urls` and `downloads` tables show pages visited and files downloaded, with the source URL. Firefox uses `places.sqlite` in the profile folder. Chromium timestamps count microseconds since 1 January 1601 (UTC), so use a tool that converts them.
- **Mark of the Web**: files downloaded by browsers get a hidden NTFS stream called `Zone.Identifier` with `ZoneId=3` (Internet) and often the referrer and host URL. Reading it tells you where a file came from:

```powershell
Get-Content -Path "C:\Users\jsmith\Downloads\invoice.zip" -Stream Zone.Identifier
```

- **LNK (shortcut) files** are created automatically when a user opens a file or folder, in `%APPDATA%\Microsoft\Windows\Recent`. An LNK stores the target path, the target's own timestamps and size, the volume serial number and the type of drive, which shows that the file was opened even if it has been deleted or was on a USB stick.
- **Jump Lists** (`AutomaticDestinations` and `CustomDestinations` under `...\Windows\Recent`) record files recently opened by each application, with how often and when.
- Together these answer: what did the user download, from where, did they open it, and did it come from a USB device or share?

### In practice
- Parse with free tools and look at the sequence:

```powershell
LECmd.exe  -d "E:\Case01\Users\jsmith\Recent" --csv "E:\Case01\out"
JLECmd.exe -d "E:\Case01\Users\jsmith\Recent\AutomaticDestinations" --csv "E:\Case01\out"
```

- Example chain: Edge history shows a download of `invoice.zip` from `https://files.example.com/` at 09:41 UTC; the `Zone.Identifier` stream holds that URL; an LNK for `invoice.pdf.js` appears at 09:42; Prefetch shows `WSCRIPT.EXE` ran at 09:42. Each artefact is a link in a chain a phishing investigation (module 18) can follow.

### Common mistakes
- Looking only at the visited-pages table and missing the downloads table.
- Forgetting that private browsing and cleared history remove records, so an empty history is a finding, not a clean bill of health.
- Reading an LNK's timestamps as the user's actions. They describe the target file, with the LNK's own times showing when the shortcut was created.

### Key terms
- **Mark of the Web**: a hidden stream that records where a downloaded file came from.
- **LNK file**: a shortcut Windows creates when a file is opened.
- **Jump List**: a per-application list of recently used files.
- **SQLite**: the small database format browsers use for history.

## Lesson 5: Super-timelines with Plaso and Timeline Explorer

Single artefacts answer single questions. A **timeline** puts every event in order so the story becomes visible.

### Key ideas
- A **super-timeline** merges events from many sources (file system times, event logs, registry, browser history, Prefetch and more) into one sorted list. It answers "what else happened around this moment?"
- **Plaso** (its main command is `log2timeline.py`) is the open-source tool that builds super-timelines. It extracts events from an image or folder into a `.plaso` storage file. `psort.py` then filters, sorts and exports that file, and `pinfo.py` summarises it. Command options differ between Plaso versions, so check `--help` for yours.
- Super-timelines are huge: millions of rows. The skill is **filtering**, not reading everything. Start from a known anchor, such as the time of an alert or the creation of the suspect file, and look a few minutes either side.
- **Targeted timelines** are faster. Tools such as KAPE collect a chosen set of artefacts, and the Zimmerman parsers produce CSV files that you can load together in **Timeline Explorer** (a free Windows viewer with filtering, grouping and sorting).
- Keep all times in **UTC**, note the time zone of each source, and check the system's clock for drift against a trusted time source. Wrong clocks give wrong stories.
- Document your method, tool versions and filters so another analyst can repeat the result (module 76).

### In practice
- Build a Plaso timeline from a forensic image and export a narrow slice:

```bash
log2timeline.py --storage-file case01.plaso /cases/case01/disk.E01
psort.py -o l2tcsv -w case01-slice.csv case01.plaso \
  "date > '2026-03-10 01:30:00' AND date < '2026-03-10 02:30:00'"
```

- Open the CSV in Timeline Explorer. Pivot on the anchor: the file's creation time from lesson 3, the Prefetch run from lesson 1, the download from lesson 4. Mark each row, then write a short numbered sequence: 01:41 download, 01:42 script runs, 01:52 tool dropped, 02:14 tool runs.
- The result is the first draft of your incident timeline and the evidence that backs it.

### Common mistakes
- Building the biggest timeline possible and drowning in it.
- Mixing local time and UTC rows.
- Forgetting to say what a timeline cannot show, such as activity on systems you did not collect.
- Presenting a guess as a finding. Say "consistent with" when evidence supports a theory without proving it.

### Key terms
- **Super-timeline**: one merged, time-ordered list of events from many sources.
- **Plaso**: open-source tools (`log2timeline.py`, `psort.py`) for building timelines.
- **Timeline Explorer**: a viewer for filtering CSV timelines.
- **Anchor**: a known event used as the starting point for a search.

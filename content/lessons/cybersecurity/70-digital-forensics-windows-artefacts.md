# Module 70: Digital Forensics: Windows Artefacts

Windows quietly records what people and programs do. These records were not built for investigators: they exist to speed up programs, remember recent files and keep the file system consistent. That is why they are so useful. An attacker who runs a tool, opens a folder or drops a file usually leaves traces they did not plan for. An **artefact** is one such trace. This module covers the main Windows artefacts for working out what ran, what a user did, how the file system changed, what was downloaded and opened, and how to merge everything into one timeline. It builds on forensics basics (module 69) and Windows logging (module 31). Examples use invented names, the example.com domain and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and the defensive view only. Work on forensic copies, never on the original evidence, and only on systems you are authorised to examine.

## Lesson 1: Execution evidence: Prefetch, Amcache and ShimCache

The first question in most incidents is "did that program actually run?" Suppose Brightwater Logistics, a made-up freight company, finds an unfamiliar file called `rclone.exe` on a finance server and the antivirus did not flag it. Was it only copied there, or was it used? The attacker may have deleted it afterwards. Three Windows artefacts help answer the question, and each proves something different. By the end of this lesson you should know where each lives, what it records, how strong a piece of evidence it is, and why you should never rely on just one.

### Why Windows keeps these records

None of these artefacts exists for security. Windows keeps them to make the system faster or to keep old software working, and that is why attackers forget about them. Their value to you is that a program can be deleted and the record that it was there stays behind.

This also means the artefacts are honest in a way logs sometimes are not. An attacker with administrator rights can clear the Windows event logs in seconds, but few know that Prefetch, Amcache and ShimCache exist, and fewer still clean all three. When the logs have been cleared, these artefacts are often what is left, and the clearing itself is worth recording as a finding.

### Prefetch: the record of a program starting

Windows loads programs from disk, and the first launch is slow because many files have to be read. To speed up later launches, Windows watches what a program loads in its first seconds and saves that list in a **Prefetch** file. These files live in `C:\Windows\Prefetch` and end in `.pf`. The name is the executable's name followed by a hash of the path it ran from, for example `RCLONE.EXE-1A2B3C4D.pf`. The same program run from two different folders produces two files.

That detail is useful for spotting disguises. A genuine copy of `svchost.exe` runs from `C:\Windows\System32`, so a Prefetch file whose hash matches a run from `C:\Users\Public` is the same name running from the wrong place, and worth a close look.

For an investigator a Prefetch file holds three useful things: the **run count**, the times of the most recent runs (forensic references give up to eight on Windows 8 and later) and the list of files and folders the program touched at startup. Because it exists only if the program started, Prefetch is the strongest of the three artefacts for proving execution. Two cautions apply. Prefetch is controlled by the `EnablePrefetcher` registry value, and it may be switched off, especially on servers, so its absence tells you little until you have checked that setting. And Windows keeps only a limited number of files (forensic references give 1,024 for current Windows 10 and 11), so on a busy machine old entries are pushed out.

### Amcache: what Windows saw, with a hash

**Amcache** is a registry hive stored at `C:\Windows\appcompat\Programs\Amcache.hve`. The application compatibility system uses it to record programs that ran or were installed: the path, the size, publisher information and a **SHA-1 hash** of the file. The hash is its great strength. Even if the attacker deleted `rclone.exe`, the Amcache entry still holds the fingerprint, and you can look that fingerprint up in threat intelligence (module 38) to learn what the file really was and whether the name was a disguise. An Amcache entry is strong evidence that the file was present and examined by Windows, but its details differ between Windows versions, so check how your version behaves before you describe an entry as proof that the program ran.

### ShimCache: a list of files the system saw

**ShimCache**, also called AppCompatCache, is a list kept for the same compatibility purpose. It lives in the `SYSTEM` registry hive under `HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\AppCompatCache` and lists file paths with each file's last-modified time. On modern Windows an entry shows that a file **existed and was seen** by the system, for example when someone browsed to the folder, and it does not prove the file was run. ShimCache is held in memory and written to the registry when the machine shuts down, so on a system that is still running, the version on disk can be out of date. Even so, it is valuable because it lists files that are long gone and names folders where an attacker kept tools.

### Putting the witnesses together

Treat each artefact as a **witness**, not a verdict. Prefetch says the program started and how often. Amcache says what the file was, with a hash. ShimCache says the file was at that path. A strong conclusion needs two or three that agree, plus an event log such as process creation (event 4688) or Sysmon event 1 (module 19) when auditing was on. Timestamps in all of these are stored in **UTC**; convert only when you write the report.

Say clearly in your notes which artefact each statement comes from. "The program ran" is a claim; "Prefetch shows three runs, the last at 02:14 UTC" is evidence another analyst can check.

### In practice

Collect the files from a forensic image or a triage collection (module 69), then parse them with free tools from Eric Zimmerman's suite. The three commands read the Prefetch folder, the Amcache hive and the SYSTEM hive, and write CSV files you can search:

```powershell
PECmd.exe -d "E:\Case01\Prefetch" --csv "E:\Case01\out" --csvf prefetch.csv
AmcacheParser.exe -f "E:\Case01\Amcache.hve" --csv "E:\Case01\out"
AppCompatCacheParser.exe -f "E:\Case01\SYSTEM" --csv "E:\Case01\out"
```

Open the CSV files in Timeline Explorer (Lesson 5). Search for odd names, programs run from `C:\Users\Public`, `\AppData\` or `\Temp\`, and tools that do not belong on that machine. At Brightwater, the Prefetch file `RCLONE.EXE-` shows a run count of 3 and a last run at 02:14 UTC, the Amcache SHA-1 matches a known file-transfer tool, and no software deployment explains it. That points to data being copied out and justifies scoping the incident wider (module 66).

### Common mistakes

- Reading ShimCache as proof of execution. On modern Windows it is not.
- Forgetting that Prefetch keeps only a limited number of files, so old entries disappear on a busy machine.
- Running the suspect program "to see what it does" on the evidence machine. That overwrites the very artefacts you need.

### Key ideas

- Prefetch records that a program started, how many times and when, and is the best execution evidence of the three.
- Amcache records files with a SHA-1 hash, which you can look up even after the file is deleted.
- ShimCache shows that a file existed on the system, not that it ran.
- Reach a conclusion from two or three artefacts and an event log, and work in UTC.

### Key terms

- **Artefact**: a trace left on a system by normal operation that can show what happened.
- **Prefetch**: files that record program runs, counts and loaded files.
- **Amcache**: a registry hive that records programs and file hashes.
- **ShimCache**: a registry list of files the system saw, with last-modified times.

## Lesson 2: Registry hives and user activity

The registry holds both system settings and a diary of user behaviour. Brightwater's investigators now want to know who was on the finance server at the time, what they opened and whether anything was plugged in. Knowing which part of the registry holds each answer saves hours. This lesson explains where the registry lives on disk, how to read it without missing recent changes, and which keys describe what a user did.

### Hives: the registry as files

The registry looks like one tree in a tool such as Registry Editor, but on disk it is split into files called **hives**. The system-wide hives sit in `C:\Windows\System32\config`: `SYSTEM` (hardware and services), `SOFTWARE` (installed programs and settings), `SAM` (local accounts) and `SECURITY`. Each user also has two personal hives: `NTUSER.DAT` in their profile folder, and `UsrClass.dat` under `AppData\Local\Microsoft\Windows`. The personal hives are where user activity is recorded, because they belong to one account.

Windows keeps these files locked while it runs, so a normal copy command fails on a live system. Collection tools copy them by reading the raw disk, or from a snapshot, or you take them from a forensic image.

### Transaction logs and last write times

A hive on disk can be **dirty**: recent changes may still sit in two **transaction log** files next to it, named with `.LOG1` and `.LOG2` endings, and have not yet been merged into the hive. If you copy only the hive, you can miss the last minutes of activity, which are often the ones that matter. Copy the logs too and use a tool that replays them, such as Registry Explorer, which offers to apply them when you load the hive.

Every registry key also has a **last write time**: when the key, or a value directly inside it, last changed. It is a useful clue, but be careful what it proves. It shows when something under the key changed, not what changed or who did it, and it does not tell you which of several values was the one altered.

### What the user hives record

Several keys in `NTUSER.DAT` form a diary of user behaviour. **UserAssist** records programs launched from the desktop and the Start menu, with a run count and the last run time; its program names are stored encoded with a simple letter-swapping cipher called ROT13, so a parser has to decode them. **RecentDocs** and the Microsoft Office most-recently-used lists record files that were opened. **ShellBags** record folders the user viewed in Explorer, including their view settings, and they survive even when the folder was on a USB drive or network share that is long gone. ShellBags are spread across `NTUSER.DAT` and `UsrClass.dat`.

Each tells a different part of a story. UserAssist says what was launched, RecentDocs says what was opened, and ShellBags say where the user looked. Even a folder that was only browsed, without opening any file, appears in the ShellBags.

### What the SYSTEM hive adds

In the `SYSTEM` hive, **BAM**, the Background Activity Moderator (`HKLM\SYSTEM\CurrentControlSet\Services\bam\State\UserSettings\<SID>`), records the last run time of executables for each user on Windows 10 and later. The long string of the form `S-1-5-21-...` is the user's **security identifier (SID)**, which tells you which account ran the program. **USBSTOR** lists USB storage devices that have been connected, with their make, model and serial number, which helps with questions about data copied to removable drives.

Pair it with the user's ShellBags and LNK files (Lesson 4): the device list says a drive was connected, and those artefacts say whether anyone opened files on it. The `SYSTEM` hive also records the device's first and last connection times, which can place a plugged-in drive on the day of a suspected theft.

### Persistence in the registry

Attackers use the registry to stay on the machine. **Persistence** means a way of surviving a reboot or sign-out, and the common registry places are the `Run` and `RunOnce` keys, which start programs at sign-in, services under `HKLM\SYSTEM\CurrentControlSet\Services` and entries for scheduled tasks. Checking them is part of eradication too (module 67), and it gives the investigation the name of the file the attacker wanted to keep.

Compare what you find with what the machine should have. A server with a Run key pointing at a program in a user's temporary folder, or a service whose path is in `ProgramData`, has an entry that no administrator is likely to have created. Note the key, the value and the key's last write time, because that time is often close to the day the attacker arrived.

### In practice

Open the hive in Registry Explorer, let it apply the transaction logs and look at the keys above. For a quick live check on a machine you manage, read the Run keys directly. The first line shows programs that start for every user, the second those that start for the current user:

```powershell
Get-ItemProperty "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run"
Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
```

At Brightwater, UserAssist shows `payroll_export.exe` launched 4 times by `jsmith`, ShellBags show `jsmith` browsed `\\fs01\finance\2026`, and BAM gives the last run time. Together they place the user, the program and the folder in one story. Whether `jsmith` the person was at the keyboard is a separate question, which the next lessons help with.

### Common mistakes

- Ignoring the transaction logs and so missing the last minutes of activity.
- Treating a key's last write time as the time a user did something specific.
- Assuming the logged-on user is the person at the keyboard. Stolen credentials produce the same artefacts.

### Key ideas

- The registry is stored as hives: system hives in `System32\config` and two per user, `NTUSER.DAT` and `UsrClass.dat`.
- Copy the `.LOG1` and `.LOG2` logs and replay them, or you may miss recent changes.
- UserAssist, RecentDocs and ShellBags show what a user launched, opened and browsed; BAM and USBSTOR add last run times and USB devices.
- A key's last write time is a clue, not proof of who did what.

### Key terms

- **Hive**: a file that stores a section of the registry.
- **Transaction log**: `.LOG1`/`.LOG2` files holding changes not yet merged into the hive.
- **UserAssist**: a registry record of programs a user launched through the shell.
- **ShellBags**: a registry record of folders a user viewed.

## Lesson 3: NTFS: the MFT, USN journal and timestomping

NTFS, the Windows file system, keeps its own detailed records of every file. They can show files that no longer exist and files whose dates were faked. Brightwater's investigators now hold a suspicious file called `svchost32.exe` in `C:\ProgramData`, whose date in Explorer says 2019. A real Windows file would not be there, and the date does not fit what the logs show. This lesson teaches how to read the file system's own records and why the date you see in Explorer is the least trustworthy one.

### The Master File Table

NTFS keeps a table called the **Master File Table**, or **$MFT**, with one record for every file and folder on the volume. The record holds the file's name, size, where its data sits on the disk and its timestamps. Think of it as the index card for each file. The files themselves are elsewhere; the card says where.

Each file has two main sets of attributes with timestamps. `$STANDARD_INFORMATION` (`$SI`) is what Explorer and most tools show, and programs can change it freely. `$FILE_NAME` (`$FN`) holds another set, and the file system itself maintains these, so ordinary programs cannot easily alter them. Each set has four timestamps: **Modified** (content changed), **Accessed** (read), **Changed** (the MFT record itself changed) and **Born** (created). Investigators shorten the four to **MACB**.

### Deleted files leave records behind

Deleting a file normally marks its MFT record as free and does not erase it. The name, size and timestamps stay in the table until the record is reused for a new file, which on a quiet machine can take a long time. A parser can therefore list files that were deleted, and recovering a deleted file's name and times can reveal what an attacker removed to cover their tracks.

Deleted does not mean the content is recoverable: once the disk space is reused, the file's data is overwritten even if its name still appears in the table. Even so, a list of file names in a folder where an attacker worked is often enough to show which tools they used and when they cleaned up.

### The USN journal: a log of changes

The **USN journal** (`$Extend\$UsnJrnl`, the data stream named `$J`) is a running log of changes to files: created, renamed, data written, deleted, with the reason and a time. Its purpose is to let backup and search programs find what changed. It usually covers days or weeks, depending on its size, so it can show a file that was created, renamed and deleted within minutes, even if the MFT record has since been reused. For an attacker who cleans up after themselves, the journal is often what shows the clean-up.

Each record names the file and the reason for the change, so a sequence such as "file create, data extend, close, rename, file delete" within a few minutes tells you a file was made, filled, renamed and removed. Pair the journal with the MFT: the MFT says what exists or existed, and the journal says what happened to it and in what order.

### Timestomping

**Timestomping** is changing a file's timestamps to make a malicious file look old, so that it blends in with genuine system files. Common tools change the `$SI` values, because those are easy to reach. The `$FN` values are set by the file system and are harder to alter, which gives investigators a check: compare the two. If the `$SI` born date is earlier than the `$FN` born date, the file claims to be older than the moment the file system first recorded it, which is a strong sign of tampering. Timestamps with all-zero fractional seconds, which normal activity rarely produces, are another clue.

Be careful about certainty. A mismatch is a lead to check and not final proof, because some ordinary operations, such as moving a file or extracting an archive, can cause differences.

Windows also treats some timestamps differently when a file moves between volumes or is copied from an archive, so an analyst who has not seen this before can mistake normal behaviour for tampering. The safe habit is to explain each mismatch with the other artefacts before using it as evidence: the journal, Prefetch and the browser history should tell the same story as the corrected date. Ask whether other artefacts agree. Also avoid building a case on last-access times: on modern Windows the setting that updates them is managed by the system and is usually not recording reads reliably.

### In practice

Extract `$MFT` and `$J` from a forensic image and parse them with MFTECmd. The commands read each file and write CSV output, with the `$` signs in single quotes so PowerShell does not treat them as variables:

```powershell
MFTECmd.exe -f 'E:\Case01\$MFT' --csv "E:\Case01\out" --csvf mft.csv
MFTECmd.exe -f 'E:\Case01\$J'  --csv "E:\Case01\out" --csvf usn.csv
```

In the CSV, find the suspect file by name and compare its `$SI` and `$FN` times. Then search the USN output for the same name to see when it was created, renamed or deleted. At Brightwater, `svchost32.exe` shows a `$SI` created date of 2019 but a `$FN` created date of this Tuesday at 01:52 UTC, and the USN journal shows it was created at 01:52 when a ZIP file was extracted. The old `$SI` date was faked, and the real creation time now anchors the timeline.

The same method works on other suspicious files. List everything created in the same minute in the same folder, and you often find the rest of the attacker's toolkit, because tools extracted from one archive share a creation time.

### Common mistakes

- Trusting the dates in Explorer. They are the easiest to fake.
- Forgetting that copying a file to a new volume can reset or change its timestamps legitimately.
- Waiting too long. The USN journal has a size limit and old entries are overwritten.

### Key ideas

- The MFT holds a record for every file, with `$SI` and `$FN` attributes each carrying MACB timestamps.
- Deleted files often remain in the MFT until the record is reused.
- The USN journal logs file creation, renames and deletions over days or weeks.
- Timestomping usually alters `$SI`, so a mismatch with `$FN` is a lead, to be confirmed with other artefacts.

### Key terms

- **MFT**: the NTFS table with a record for every file.
- **MACB**: Modified, Accessed, Changed (record) and Born (created) times.
- **USN journal**: an NTFS log of file changes.
- **Timestomping**: altering file timestamps to hide a file.

## Lesson 4: Browser, LNK and Jump List artefacts

People open files and visit sites all day, and Windows remembers. These artefacts link a person's actions to the files and sites involved, which is exactly what you need to find how a threat got in. At Brightwater the question is how `svchost32.exe` reached the server at 01:52 in the first place. A ZIP file was extracted, but where did the ZIP come from, and did a person open it? Browser history, the download marker and the shortcut files Windows creates give the answers.

### Browser history

Chrome and Edge store history in an SQLite database, a small single-file database format, named `History` inside the profile folder: `%LOCALAPPDATA%\Google\Chrome\User Data\<profile>\` for Chrome and `%LOCALAPPDATA%\Microsoft\Edge\User Data\<profile>\` for Edge. Two tables matter. `urls` lists pages visited, with titles, visit counts and last visit time. `downloads` lists files downloaded, with the file's name and path on disk, its size and the address it came from. Firefox uses a similar file, `places.sqlite`, in the profile folder.

Chromium-based browsers store times as the number of microseconds since 1 January 1601 (UTC), which looks like a huge meaningless number until it is converted, so use a tool that decodes it and do not convert by hand. Remember that a browser keeps history per profile, and a user may have several.

### Mark of the Web

Windows also marks the files a browser downloads. It writes a hidden NTFS **alternate data stream** called `Zone.Identifier` attached to the file. Streams are extra hidden content a file can carry without changing how it looks. The stream holds `ZoneId=3`, meaning the file came from the Internet, and often the **referrer** (the page that linked to it) and the **host URL** (the address of the file itself). This is the **Mark of the Web**, and it is the reason Windows warns you before you run a file you downloaded. For an investigator it records where a file came from, even when the browser history has been cleared. Read it with PowerShell:

```powershell
Get-Content -Path "C:\Users\jsmith\Downloads\invoice.zip" -Stream Zone.Identifier
```

The mark is not always present. Files extracted from some archives or copied through some channels lose it, which attackers sometimes exploit, so a missing mark on a file in the Downloads folder is itself worth noting.

Treat the stream as supporting evidence and not as a complete record: it shows the address at the time of download, and an attacker or a cleaning tool can remove it, so a file that has lost its mark may have been deliberately stripped.

### LNK files: proof of opening

When a user opens a file or folder, Windows creates a **shortcut** (`.lnk`) file in `%APPDATA%\Microsoft\Windows\Recent`. An LNK stores much more than a path: the target's path, the target's own timestamps and size, the volume serial number and the type of drive. That means an LNK can prove a file was opened even if the file was later deleted, and can show that it lived on a USB stick or a network share, because the drive type and serial number are recorded. The LNK's own creation time is roughly when the file was first opened, and its modified time is roughly the last time. The timestamps stored inside it describe the target file, not the shortcut.

### Jump Lists

**Jump Lists** are the lists of recent files you see when you right-click an application's icon on the taskbar. Windows stores them per application in `AutomaticDestinations` and `CustomDestinations` folders under `...\Windows\Recent`. Each entry records a file the application opened, how many times and when. The same file may appear in an LNK, a Jump List and Office's recent-files list. When all agree, the evidence is much stronger than any one.

Jump Lists are especially helpful for documents, because they are tied to one application: a list for Microsoft Excel naming a spreadsheet on a network share shows that Excel, not another program, opened it. They also keep entries after a user clears the visible recent-files menu, so something that has disappeared from the screen can still be on disk.

### Reading them together

Together these answer a chain of questions: what did the user download, from where, did they open it, and did it come from a USB device or share? No single artefact answers all of them. The download table gives the source and time, the Mark of the Web confirms the source on the file itself, the LNK and Jump List show the file was opened, and Prefetch from Lesson 1 shows what ran afterwards.

Always check that the times are consistent: a download at 09:41, an LNK at 09:42 and a program run at 09:42 form a believable sequence, but a program run before the download tells you that your reading of one of them is wrong.

### In practice

Parse LNK files and Jump Lists with free tools. The first command reads a user's Recent folder, the second the Jump Lists, and both write CSV files:

```powershell
LECmd.exe  -d "E:\Case01\Users\jsmith\Recent" --csv "E:\Case01\out"
JLECmd.exe -d "E:\Case01\Users\jsmith\Recent\AutomaticDestinations" --csv "E:\Case01\out"
```

An example chain at Brightwater: Edge history shows a download of `invoice.zip` from `https://files.example.com/` at 09:41 UTC; the `Zone.Identifier` stream holds that URL; an LNK for `invoice.pdf.js` appears at 09:42; Prefetch shows `WSCRIPT.EXE` ran at 09:42. Each artefact is a link in a chain that a phishing investigation (module 18) can follow, and the double extension `.pdf.js` shows how the file was disguised.

### Common mistakes

- Looking only at the visited-pages table and missing the downloads table.
- Forgetting that private browsing and cleared history remove records, so an empty history is a finding, not a clean bill of health.
- Reading an LNK's timestamps as the user's actions. They describe the target file, with the LNK's own times showing when the shortcut was created.

### Key ideas

- Browser history and downloads are SQLite databases per profile, with times counted from 1601.
- The `Zone.Identifier` stream records that a file came from the internet, and often its source address.
- LNK files and Jump Lists prove that files were opened, including from USB drives and shares, even after deletion.
- Chain the artefacts: download, mark, open, run.

### Key terms

- **Mark of the Web**: a hidden stream that records where a downloaded file came from.
- **LNK file**: a shortcut Windows creates when a file is opened.
- **Jump List**: a per-application list of recently used files.
- **SQLite**: the small database format browsers use for history.

## Lesson 5: Super-timelines with Plaso and Timeline Explorer

Single artefacts answer single questions. Brightwater's investigators now hold a Prefetch run, a faked file date, a download and a shortcut, each in a different tool and file. A **timeline** puts every event in order so that the story becomes visible. This lesson shows how to build one, how to avoid drowning in it, and how to turn it into the numbered sequence a report needs.

### Why a timeline helps

A single artefact tells you that something happened at a time. A timeline lets you ask "what else happened around this moment?" The download at 09:41 means little until you see the script running at 09:42 and the tool appearing at 01:52 the next night. Putting events from different sources in one ordered list is what turns separate facts into a story, and it often shows events nobody was looking for, such as a sign-in a minute before the first download.

### Super-timelines and Plaso

A **super-timeline** merges events from many sources: file system times, event logs, the registry, browser history, Prefetch and more. The open-source tool for building one is **Plaso**. Its main command, `log2timeline.py`, reads an image or a folder, extracts events from everything it recognises and saves them in a `.plaso` storage file. Then `psort.py` filters, sorts and exports the file in a chosen format, and `pinfo.py` summarises what is inside. Command options differ between Plaso versions, so run each with `--help` to check yours.

### Filtering is the skill

A super-timeline of a single laptop can hold millions of rows, because every file, log entry and registry change counts. Nobody reads that. The skill is **filtering**: start from a known **anchor**, an event you trust, such as the time of an alert or the creation of the suspect file, and look a few minutes either side. Widen the window if you need to, and add or remove sources. Searching for the file's name or the user's account also narrows the list quickly.

### Targeted timelines

A full super-timeline can take hours to build. For many cases a **targeted timeline** is faster: collect only the chosen artefacts with a tool such as KAPE, parse them with the Zimmerman parsers from earlier lessons, which produce CSV files, and load those together in **Timeline Explorer**, a free Windows viewer that lets you filter, group, sort and colour rows. Start with a targeted timeline to get answers quickly, and run a full super-timeline when the case needs it.

The trade-off is coverage: a targeted timeline contains only what you chose to collect, so anything you did not think of is missing. If the targeted view leaves a gap, such as a quiet hour you cannot explain, widen the collection and rebuild.

### Getting the times right

A timeline is only as good as its clocks. Keep every time in **UTC**, and note the time zone of each source, because some logs store local time. Check the machine's clock for drift against a trusted time source, since a clock that was five minutes slow shifts every event by five minutes and can put cause after effect. Wrong clocks give wrong stories. If the clock was wrong, record by how much, and say so in the report.

You can often measure the drift by comparing an event that two systems both recorded, such as a sign-in seen on the server and on the identity provider, and then correct for it when you merge the sources. Time zones cause similar errors. A browser that shows local time and a registry key stored in UTC can sit eight hours apart if you do not convert one of them first.

### Writing it up

Document your method, tool versions and filters so another analyst can repeat the result (module 76). Then write the findings as a short numbered sequence, each line backed by an artefact. Use careful words: "consistent with" when the evidence supports a theory without proving it, and "shows" only when it does.

A good write-up lets a reader trace each line back to its source.

Treat the write-up as part of the investigation, not an afterthought: analysts who write as they go notice gaps while there is still time to collect the missing artefact. Next to "01:52 svchost32.exe created" put the artefact that proves it, such as the MFT record and the USN entry, so that a reviewer, an auditor or opposing counsel can check the claim without asking you. State what the timeline cannot show, such as activity on systems you did not collect.

### In practice

Build a Plaso timeline from a forensic image and export a narrow slice. The first command builds the storage file from a disk image, and the second writes only events in a one-hour window as a CSV file:

```bash
log2timeline.py --storage-file case01.plaso /cases/case01/disk.E01
psort.py -o l2tcsv -w case01-slice.csv case01.plaso \
  "date > '2026-03-10 01:30:00' AND date < '2026-03-10 02:30:00'"
```

Open the CSV in Timeline Explorer. Pivot on the anchor: the file's creation time from Lesson 3, the Prefetch run from Lesson 1, the download from Lesson 4. Mark each row, then write a short numbered sequence: 01:41 download, 01:42 script runs, 01:52 tool dropped, 02:14 tool runs. The result is the first draft of your incident timeline and the evidence that backs it.

### Common mistakes

- Building the biggest timeline possible and drowning in it.
- Mixing local time and UTC rows.
- Forgetting to say what a timeline cannot show, such as activity on systems you did not collect.
- Presenting a guess as a finding. Say "consistent with" when evidence supports a theory without proving it.

### Key ideas

- A super-timeline merges events from many sources into one ordered list; Plaso builds it, psort filters and exports it.
- Filter around an anchor event instead of reading everything.
- A targeted timeline from selected artefacts in Timeline Explorer is often faster.
- Work in UTC, check clock drift, record your method and word findings carefully.

### Key terms

- **Super-timeline**: one merged, time-ordered list of events from many sources.
- **Plaso**: open-source tools (`log2timeline.py`, `psort.py`) for building timelines.
- **Timeline Explorer**: a viewer for filtering CSV timelines.
- **Anchor**: a known event used as the starting point for a search.

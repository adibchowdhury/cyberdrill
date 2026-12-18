# Module 8: Windows Registry

## Lesson 1: Hives, keys and values

The **registry** is Windows' central configuration database. The operating system, drivers, services and applications store their settings there. Many admin tasks, and many troubleshooting fixes, come down to reading or changing a registry value.

### Key ideas
- The registry is organized like a file system: **keys** are like folders, **values** are like files holding data.
- The top-level **root keys**:
  - **HKEY_LOCAL_MACHINE (HKLM)**: settings for the whole computer.
  - **HKEY_CURRENT_USER (HKCU)**: settings for the signed-in user.
  - **HKEY_USERS (HKU)**: all loaded user profiles.
  - **HKEY_CLASSES_ROOT (HKCR)**: file associations and COM registration.
  - **HKEY_CURRENT_CONFIG (HKCC)**: the current hardware profile.
- Common value types: **REG_SZ** (text), **REG_DWORD** (32-bit number), **REG_QWORD** (64-bit number), **REG_MULTI_SZ** (list of text), **REG_EXPAND_SZ** (text with variables like %SystemRoot%), **REG_BINARY**.
- **Hives** are the files on disk behind the registry, in `C:\Windows\System32\config` (SYSTEM, SOFTWARE, SAM, SECURITY) and each user's `NTUSER.DAT`.

### In practice
- Services are configured under `HKLM\SYSTEM\CurrentControlSet\Services`.
- Remote Desktop is controlled by `fDenyTSConnections` under `HKLM\System\CurrentControlSet\Control\Terminal Server`.
- Per-user settings live under HKCU, so changing them affects only the current user.

### Common mistakes
- Changing HKCU while signed in as an admin to fix another user's setting. It changes yours.
- Editing values without knowing their type, for example writing text into a DWORD.

### Key terms
- **Key / value**: folder-like container / named setting.
- **Hive**: a registry file on disk.
- **HKLM / HKCU**: machine-wide / current-user root keys.

## Lesson 2: Navigate with Registry Editor

**Registry Editor** (`regedit`) is the graphical tool for browsing and editing the registry. Because changes apply immediately and there is no undo, use it carefully and back up before editing.

### Key ideas
- The left pane shows keys; the right pane shows values (name, type, data).
- The address bar accepts a full path: paste `HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\Spooler` and press Enter.
- Edit > Find searches keys, values and data.
- File > Connect Network Registry opens another computer's registry, if the Remote Registry service and permissions allow it.
- Registry keys have **permissions** like files do (right-click a key > Permissions).

### In practice
- Create a value: right-click the key > New > DWORD (32-bit) Value > name it > double-click to set the data (choose Hexadecimal or Decimal).
- Use Favorites to bookmark keys you visit often.
- Before editing, right-click the key > Export to save a backup .reg file.

### Common mistakes
- Searching the whole registry with Find when you know the path. It is slow; paste the path instead.
- Creating a 64-bit value (QWORD) when the setting expects a DWORD.

### Key terms
- **regedit**: Registry Editor.
- **Favorites**: bookmarked registry paths.
- **Remote Registry**: service allowing remote registry access.

## Lesson 3: Read and change values with PowerShell

PowerShell treats the registry like a drive, which makes scripted changes repeatable and easy to document. This is how admins change the same setting on many machines.

### Key ideas
- PowerShell includes the drives `HKLM:` and `HKCU:`. You can `Set-Location HKLM:\Software` and use `Get-ChildItem` to list subkeys.
- **Get-ItemProperty** reads values: `Get-ItemProperty -Path 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections`.
- **Set-ItemProperty** changes an existing value: `Set-ItemProperty -Path '...' -Name fDenyTSConnections -Value 0`.
- **New-ItemProperty** creates a value with a type: `New-ItemProperty -Path 'HKLM:\Software\Contoso' -Name Mode -Value 1 -PropertyType DWord`.
- **New-Item** creates a key; **Remove-ItemProperty** deletes a value.
- The classic `reg.exe` also works: `reg query`, `reg add`, `reg delete`.

### In practice
- Check a setting before and after a change, and record both in the ticket.
- Use `Test-Path 'HKLM:\Software\Contoso'` before creating values in a key that might not exist.
- For a value with spaces in its path, quote the whole path.

### Common mistakes
- Using Set-ItemProperty on a value that does not exist. It creates the value as text (REG_SZ), which may not be the type the setting needs.
- Forgetting to run PowerShell as administrator when writing to HKLM.

### Key terms
- **Registry drive**: `HKLM:` or `HKCU:` in PowerShell.
- **PropertyType**: the registry value type when creating a value.
- **reg.exe**: the command-line registry tool.

## Lesson 4: Export and import keys

Exporting registry keys gives you a backup before a change and a way to copy settings between machines. Exports are plain-text **.reg** files that can be imported later.

### Key ideas
- A **.reg** file lists keys and values in text form. Double-clicking one merges it into the registry after a prompt.
- Export from Registry Editor (right-click a key > Export) or with `reg export "HKLM\Software\Contoso" C:\Backup\contoso.reg`.
- Import with `reg import C:\Backup\contoso.reg` or by double-clicking the file.
- Importing **adds and overwrites** values; it does not remove values that were added after the export.
- A .reg file can also delete keys (a minus sign before the key name) or values (`"Name"=-`).

### In practice
- Before any registry change: export the key, make the change, test, and keep the export with the change record as the rollback.
- Review a .reg file in Notepad before importing it, especially one you did not write.

The diagram shows the safe routine: export the key, change the value, and import the export if the change goes wrong.

{{visual:registry-export-rollback}}

### Common mistakes
- Assuming an import fully restores a key. Values created after the export remain.
- Double-clicking .reg files from emails or downloads. They can change security settings.

### Key terms
- **.reg file**: text export of registry keys.
- **Merge / import**: apply a .reg file.
- **Rollback**: the steps to undo a change.

## Lesson 5: Back up and recover the registry

If a bad registry change stops Windows from working properly or from starting, you need a way back. Windows offers several recovery options, but the most reliable protection is a backup taken before you make changes.

### Key ideas
- **Export the key** before editing: the simplest, most targeted backup.
- **System Restore** (when enabled) saves restore points that include the registry. It is common on workstations and often disabled on servers.
- **Full system backups** (Windows Server Backup or other tools) include the registry and allow system state recovery.
- Since Windows 10 version 1803, Windows **no longer automatically backs up** the registry hives to the RegBack folder by default, so do not rely on it.
- If Windows will not start, the **Windows Recovery Environment** offers System Restore and a command prompt.

### In practice
- Create a restore point before risky changes on a workstation: `Checkpoint-Computer -Description "Before registry change"` (System Restore must be enabled).
- On servers, confirm a recent system state or full backup exists before changing critical keys.
- Document every registry change with the path, the old value, the new value and the reason.

### Common mistakes
- Making several registry changes at once, so it is unclear which one caused a problem.
- Assuming restore points exist on servers.

### Key terms
- **Restore point**: a saved system snapshot for System Restore.
- **System state backup**: a backup of the registry and other critical system data.
- **WinRE**: the Windows Recovery Environment.

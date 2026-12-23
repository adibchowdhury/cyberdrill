# Fact check: W-T7 Windows Administration module 7 (Storage Management)

Date: 2026-12-23. Checked by sim-engineer.

## Pages opened

- Lesson 1: Microsoft Learn, "Troubleshooting Disk Management" (Not Initialized, Foreign), the `san` command page (SAN policy and offline disks), and the cmdlet pages `New-Partition` (`-UseMaximumSize`, `-AssignDriveLetter`), `Initialize-Disk` (`-PartitionStyle`) and `Format-Volume`.
- Lesson 2: "Windows and GPT FAQ" (four MBR entries, extended partitions, 128 partitions in Windows, primary and backup tables, CRC32, protective MBR), "Configure BIOS/MBR-based hard drive partitions" (four partitions, 2 TB), "MBR2GPT" (system disks only, `/validate`, `/convert`, `/allowFullOS`, switch the firmware to UEFI afterwards), "Boot to UEFI mode or legacy BIOS mode", "Change an MBR disk into a GPT disk", `convert gpt`.
- Lesson 3: `Get-PartitionSupportedSize` (SizeMin, SizeMax), `Resize-Partition`, `Update-HostStorageCache`, DiskPart `shrink`.
- Lesson 4: "diskpart" (select then act, focus, administrator rights), `clean`, `convert gpt`, `shrink` (desired in MB), `attributes`, `format`, "Configure UEFI/GPT-based hard drive partitions" (`DiskPart /s <file>`).
- Lesson 5: no Windows documentation applies to the general RAID descriptions; the Storage Spaces page compares them with RAID.
- Lesson 6: "Storage Spaces overview", "Fault tolerance and storage efficiency", "Deploy Storage Spaces on a stand-alone server" (minimum disks, primordial pool), "Storage Spaces Direct overview" (Datacenter), and the cmdlet pages `New-StoragePool`, `New-VirtualDisk`, `Get-PhysicalDisk` (`-CanPool`, health values Healthy, Warning, Unhealthy), `Repair-VirtualDisk`, `Remove-PhysicalDisk`, `Get-StorageJob`.

## Corrections

| Lesson | It said | It says now |
| --- | --- | --- |
| 1 | On Windows Server, newly attached disks can arrive offline by default, and Windows keeps a disk offline when it looks like a copy of another | The SAN policy decides it (`offlineAll` keeps every newly discovered disk except the startup disk offline, `onlineAll` brings them online). The default for Windows Server and the copy rule are not on any page opened, so both were removed |

## Confirmed without change

MBR: four partition entries, extended partitions with logical drives, 2 TB; GPT: 128 partitions in Windows, primary and backup tables with CRC32, protective MBR; `convert gpt` needs an empty disk (and `clean`); MBR2GPT converts system disks only, `/validate` and `/allowFullOS`, firmware must be changed to UEFI afterwards; DiskPart select-then-act, focus, administrator rights, `shrink desired=` in MB, `diskpart /s`; `Get-PartitionSupportedSize` returns SizeMin and SizeMax; Storage Spaces resiliency types simple, mirror and parity; two-way mirror needs two disks, three-way five, parity three; a pool starts as the primordial pool; `Get-PhysicalDisk -CanPool $True`; `New-StoragePool` with `"Windows Storage*"`; thin provisioning; `Repair-VirtualDisk`; Storage Spaces Direct is in the Datacenter editions of Windows Server 2016 to 2022.

## Could not confirm

- Disk Management menu wording (Online, Initialize Disk, New Simple Volume, Change Drive Letter and Paths, Convert to GPT Disk greyed out) and the 26 drive letters.
- That unmovable files such as the page file and hibernation file limit a shrink, and the workaround of turning them off.
- `diskmgmt.msc`, `msinfo32` "BIOS Mode", and Shift+F10 in Windows setup.
- That Storage Spaces Direct remains Datacenter only in Windows Server 2025 (the page lists only 2022 and earlier editions for that statement).
- The general RAID descriptions (levels, rebuild times, hot spares, hardware versus software RAID) have no Microsoft page and were left as they are.

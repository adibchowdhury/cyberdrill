# Module 50: Disk Encryption

A lost laptop is an inconvenience. A lost laptop with an unencrypted disk is a data breach, because anyone can pull the drive, plug it into another machine and read every file. **BitLocker** is the full-disk encryption built into Windows. This module covers how BitLocker works, how it uses the **TPM** chip, how to back up and use **recovery keys**, how to enforce encryption with Group Policy, and what to do when a user is locked out of their own drive.

## Lesson 1: BitLocker

**BitLocker Drive Encryption** encrypts a whole volume so that the data on it is unreadable without the right key. It protects data at rest: the files on a disk that is switched off, removed or stolen. It does not protect a machine that is running and logged in.

### Key ideas
- BitLocker encrypts at the **volume** level. The operating system drive, fixed data drives and removable drives (**BitLocker To Go**) can each be protected.
- It is a **full volume encryption** feature. Everything is encrypted, including the page file, hibernation file and temporary files, and Windows decrypts and encrypts blocks on the fly as they are read and written.
- A random **full volume encryption key (FVEK)** encrypts the data. The FVEK is itself encrypted by a **volume master key (VMK)**, and the VMK is protected by one or more **key protectors**. This layering lets you add, remove or change a protector without re-encrypting the whole disk.
- BitLocker is included in Windows Pro, Enterprise and Education, and in Windows Server, where it is an optional feature. Windows Home has a simpler **device encryption** that uses the same technology but gives fewer controls.
- **Encryption methods** are set when encryption starts. The common choices are `XtsAes128` and `XtsAes256` (the default for new drives on current Windows is XTS-AES 128). Older machines used AES-CBC.
- Encryption protects against a stolen disk or stolen powered-off device. It does not stop malware or a user who is already signed in from reading files.

### In practice
- Check the state of every volume on a machine:

```powershell
Get-BitLockerVolume
manage-bde -status
```

- On Windows Server, BitLocker is a feature you install first:

```powershell
Install-WindowsFeature BitLocker -IncludeManagementTools -Restart
```

- On a client, open **Control Panel > BitLocker Drive Encryption**, or use PowerShell so that the steps can be scripted. This turns on BitLocker for the C: drive with a TPM protector and a recovery password:

```powershell
Enable-BitLocker -MountPoint C: -EncryptionMethod XtsAes256 -UsedSpaceOnly -TpmProtector
Add-BitLockerKeyProtector -MountPoint C: -RecoveryPasswordProtector
```

- Windows runs a hardware test first and asks for a restart before it starts encrypting the operating system drive. After the restart, encryption continues in the background and the computer stays usable. `Get-BitLockerVolume` shows `EncryptionPercentage` rising to 100.
- **Used space only** encrypts just the blocks that hold data, so it finishes in seconds on a new disk. **Full** encryption also encrypts the free space, which is safer on a disk that was already used and may contain deleted data. For a drive that has held data before, choose full encryption.

### Common mistakes
- Assuming a laptop is protected because BitLocker is "available". Check `ProtectionStatus` is `On`, not just that the feature exists.
- Turning on BitLocker without a recovery password protector, then having no way in after a hardware change.
- Believing BitLocker protects data while the user is logged in. It does not.
- Choosing used-space-only encryption on a drive that previously held sensitive files that were only deleted.

### Key terms
- **BitLocker**: Windows full-disk (volume) encryption.
- **BitLocker To Go**: BitLocker for removable drives.
- **FVEK / VMK**: the key that encrypts the data, and the key that protects it.
- **Key protector**: something that unlocks the volume master key, such as a TPM, a PIN or a recovery password.

## Lesson 2: TPM and key protectors

A **Trusted Platform Module (TPM)** is a security chip on the motherboard, or a function built into the processor firmware. It stores keys in hardware and only releases them if the computer starts in a trusted state. This is what lets BitLocker unlock a laptop automatically at boot without the user typing anything, while still protecting it from theft.

### Key ideas
- Windows 11 requires **TPM 2.0**. Windows 10 machines may have TPM 1.2 or 2.0. Check with `Get-Tpm` or by running `tpm.msc`.
- At boot, the TPM measures the firmware, boot loader and boot configuration into **platform configuration registers (PCRs)**. BitLocker seals the key to those measurements. If someone changes the boot chain, for example by booting a different operating system from a USB stick, the measurements differ and the TPM refuses to release the key.
- A volume can have several **key protectors**. The common ones are:
  - **TPM**: unlocks automatically if the boot state is trusted.
  - **TPM + PIN**: also needs a PIN typed before Windows starts.
  - **TPM + startup key**: also needs a USB key present at boot.
  - **Recovery password**: a 48-digit number used when the normal protectors fail.
  - **Password**: for data drives, a passphrase the user types.
- **TPM-only** is the most convenient and protects against a stolen disk. A **startup PIN** is stronger, because it also stops an attacker who has the whole powered-off laptop and can try attacks against the machine itself. It costs the user an extra step at each boot.
- **Secure Boot** and BitLocker work together. Secure Boot checks that the boot loader is signed, and the TPM checks that nothing has changed.

### In practice
- Check the TPM:

```powershell
Get-Tpm
```

`TpmPresent`, `TpmReady` and `TpmEnabled` should all be `True` before you enable BitLocker with a TPM protector.

- List the protectors on a drive, with their ids:

```powershell
(Get-BitLockerVolume -MountPoint C:).KeyProtector
manage-bde -protectors -get C:
```

- Add a startup PIN to a drive that already uses the TPM:

```powershell
$pin = Read-Host "Startup PIN" -AsSecureString
Add-BitLockerKeyProtector -MountPoint C: -TpmAndPinProtector -Pin $pin
```

Policy must allow it first (see lesson 4). The PIN is entered before Windows loads, with the keyboard layout of the pre-boot environment.

- Before a firmware (BIOS/UEFI) update or a change to the boot configuration, suspend protection so the TPM measurements changing does not trigger recovery:

```powershell
Suspend-BitLocker -MountPoint C: -RebootCount 1
```

Protection resumes automatically after the restart count is reached. You can also resume it by hand with `Resume-BitLocker -MountPoint C:`. Suspending leaves the data encrypted but stores the key in the clear, so keep the suspension as short as possible.

### Common mistakes
- Enabling BitLocker on a machine whose TPM is off or not ready, which falls back to asking for a USB startup key or a password.
- Updating the BIOS without suspending BitLocker, and so sending the user to the recovery screen.
- Removing the recovery password protector once a TPM protector exists because "it is not needed".
- Forgetting that clearing the TPM destroys the sealed key. The drive then opens only with the recovery password.

### Key terms
- **TPM**: hardware chip that stores keys and checks boot integrity.
- **PCR**: a TPM register that holds a measurement of the boot process.
- **Startup PIN**: a PIN typed before Windows starts, as an extra protector.
- **Suspend**: temporarily turn off BitLocker protection without decrypting the drive.

## Lesson 3: Recovery keys

The **recovery key** is the way back in. When the TPM refuses to release the key, because the hardware changed, the disk was moved or a PIN was forgotten, the recovery key is the only thing that unlocks the drive. If nobody saved it, the data is gone, so storing recovery keys safely is the most important part of any BitLocker rollout.

### Key ideas
- The recovery password is **48 digits** in eight groups of six, such as `123456-234567-...`. Each one belongs to a specific volume and has a **key ID** (a GUID).
- The recovery screen shows the first characters of the key ID, so the person helping can find the right password. A password for one volume does not unlock another.
- Where to store recovery keys in a business:
  - **Active Directory Domain Services**: stored as a child object of the computer account (`msFVE-RecoveryInformation`). Set by Group Policy.
  - **Microsoft Entra ID** (for cloud-managed devices): the key is escrowed to the device object, and managed from Intune.
  - **A file or printout kept in a safe**: acceptable for one-off cases, not for a fleet.
- Never store the recovery key on the encrypted drive itself, or in the same place as the laptop.
- Read access to recovery keys is powerful. Anyone who can read them can unlock a stolen device, so limit it to the help desk and security roles, and log who looks.
- The key stored in AD must match the key on the device. After you add a new protector, make sure the new key was backed up.

### In practice
- Back up the recovery key of a computer that already has BitLocker on to Active Directory:

```powershell
$id = (Get-BitLockerVolume -MountPoint C:).KeyProtector |
    Where-Object KeyProtectorType -eq 'RecoveryPassword' |
    Select-Object -ExpandProperty KeyProtectorId
Backup-BitLockerKeyProtector -MountPoint C: -KeyProtectorId $id
```

- Look the keys up in Active Directory. Install the BitLocker tools on your admin machine (`Install-WindowsFeature RSAT-Feature-Tools-BitLocker`), after which **Active Directory Users and Computers** shows a **BitLocker Recovery** tab on computer accounts. In PowerShell:

```powershell
$computer = Get-ADComputer -Identity LAPTOP-017
Get-ADObject -Filter 'objectClass -eq "msFVE-RecoveryInformation"' `
    -SearchBase $computer.DistinguishedName -Properties msFVE-RecoveryPassword |
    Select-Object Name, msFVE-RecoveryPassword
```

The object name includes the date the key was created and the key ID.

- Test the process before you roll out: pick a test laptop, force recovery and make sure the help desk can find the right key in minutes.
- Treat a recovery password that has been read out over the phone or typed in as used. Replace it afterwards (see lesson 5).

### Common mistakes
- Enabling BitLocker on hundreds of laptops without a place where the keys are saved, and finding out at the first lockout.
- Backing up keys to AD but never testing that the help desk can read them.
- Giving broad read access to the recovery information, so that any admin can unlock any laptop.
- Keeping the recovery key in a text file on the same laptop.

### Key terms
- **Recovery password**: the 48-digit number that unlocks a BitLocker volume.
- **Key ID**: the identifier that matches a recovery password to a volume.
- **Key escrow**: storing a copy of a key in a central place, here AD DS or Entra ID.
- **msFVE-RecoveryInformation**: the Active Directory object class that holds the recovery key.

## Lesson 4: Encryption policies

Setting up one laptop by hand is easy. Setting up a company is a policy problem: every laptop should be encrypted the same way, with keys saved, and users should not be able to skip the steps. **Group Policy** (or Intune in a cloud-managed company) enforces this.

### Key ideas
- The BitLocker settings are in **Computer Configuration > Policies > Administrative Templates > Windows Components > BitLocker Drive Encryption**, with sub-nodes for **Operating System Drives**, **Fixed Data Drives** and **Removable Data Drives**.
- The important settings for a rollout are:
  - **Choose drive encryption method and cipher strength**: choose XTS-AES 256 for operating system and fixed drives. For removable drives that must be read on older Windows versions, choose AES-CBC.
  - **Choose how BitLocker-protected operating system drives can be recovered**: tick **Save BitLocker recovery information to AD DS for operating system drives** and **Do not enable BitLocker until recovery information is stored in AD DS**. The second setting stops encryption from starting if the key could not be saved. Create the same setting for fixed and removable data drives.
  - **Require additional authentication at startup**: allow or require a PIN or startup key, and decide if BitLocker may be used on a computer without a compatible TPM.
  - **Deny write access to removable drives not protected by BitLocker**: forces USB drives to be encrypted before users can save to them.
- The encryption method must be set **before** encryption starts. If you change it later, existing drives stay as they are until they are decrypted and encrypted again.
- Group Policy sets the rules and allows encryption. In many environments, you also need a script, a scheduled task or a management tool to start encryption on machines that are already deployed. Intune can do both in one policy.
- Windows can only back up the key to AD from a computer that can reach a domain controller. A laptop that is built at home and never connects to the network cannot meet the "store in AD first" rule.

### In practice
- Create a GPO named `BitLocker - Laptops`, link it to the OU that holds the laptops, and edit the settings above in the Group Policy Management Editor. Set the operating system drive settings first.
- Check that the policy has reached a laptop, and what it will do:

```powershell
gpupdate /force
gpresult /r /scope computer
```

- A report of encryption status across many machines:

```powershell
$computers = (Get-ADComputer -Filter * -SearchBase "OU=Laptops,DC=corp,DC=example,DC=com").Name
Invoke-Command -ComputerName $computers -ScriptBlock {
    Get-BitLockerVolume | Select-Object @{n='Computer';e={$env:COMPUTERNAME}},
        MountPoint, VolumeStatus, EncryptionMethod, ProtectionStatus
} -ErrorAction SilentlyContinue | Sort-Object Computer | Format-Table -AutoSize
```

Machines that did not answer are not in the report, so compare the list with the computers you expect.

- Pilot the policy on a small OU first, because a mistake in an encryption policy is hard to take back on hundreds of machines.

### Common mistakes
- Linking the policy to every computer, including servers and virtual machines that do not have a TPM, before testing.
- Skipping "Do not enable BitLocker until recovery information is stored in AD DS", so machines encrypt with keys that were never saved.
- Changing the encryption method after rollout and expecting existing drives to change.
- Reporting from the policy ("the GPO is applied") rather than from the machines (`ProtectionStatus`).

### Key terms
- **Administrative Templates**: the registry-based Group Policy settings, including BitLocker's.
- **Cipher strength**: the algorithm and key length, such as XTS-AES 256.
- **Escrow requirement**: a policy setting that blocks encryption until the key is saved.
- **BitLocker To Go**: the removable-drive version, controlled by its own policy section.

## Lesson 5: Recover a locked drive

Sooner or later a user will call to say that their laptop shows a blue screen asking for a 48-digit key. Recovery is routine if you prepared for it. The steps are: confirm who is asking, find the right key, unlock the drive, work out why it happened, and replace the key that was used.

### Key ideas
- BitLocker enters recovery when it cannot be sure the machine is the same one that was encrypted. Common causes are a firmware update, a changed boot order or Secure Boot setting, a cleared or replaced TPM, a motherboard change, moving the disk to another machine, and too many wrong PIN attempts.
- **Verify the user first.** The recovery key unlocks all the data, so a phone call from "the user" is not enough. Follow the company's identity check before reading out a key.
- Use the **key ID** shown on the recovery screen to choose the right password in AD. If a computer has had several recovery passwords, only the one with the matching ID works.
- After the drive is unlocked, find the cause. If it was a one-off event such as a firmware update, Windows can usually reseal the key to the new measurements after a restart. If it keeps happening, something in the boot chain is changing.
- A used recovery password has been shown to a person, so make a new one.

### In practice
1. Ask the user to read out the key ID shown on the screen, and verify who they are.
2. Look up the key in Active Directory (lesson 3), matching the key ID.
3. Give the user the 48 digits to type at the recovery screen. The computer then starts Windows normally.
4. Once Windows has started, check the state:

```powershell
Get-BitLockerVolume -MountPoint C:
```

5. Replace the used recovery password and back up the new one:

```powershell
manage-bde -protectors -delete C: -type RecoveryPassword
manage-bde -protectors -add C: -RecoveryPassword
$id = (Get-BitLockerVolume -MountPoint C:).KeyProtector |
    Where-Object KeyProtectorType -eq 'RecoveryPassword' |
    Select-Object -ExpandProperty KeyProtectorId
Backup-BitLockerKeyProtector -MountPoint C: -KeyProtectorId $id
```

6. If the drive is a data drive that you can reach from a working system, unlock it without a reboot:

```powershell
Unlock-BitLocker -MountPoint D: -RecoveryPassword "111111-222222-333333-444444-555555-666666-777777-888888"
```

(That key is a placeholder; never put a real key in a script or ticket.)

- If the TPM was cleared or the motherboard replaced, the old TPM protector is useless. After unlocking, remove it and add a fresh one with `Add-BitLockerKeyProtector -MountPoint C: -TpmProtector` after a suspend and resume cycle.
- If there is **no** recovery key anywhere, the data cannot be recovered. Reimage the machine and restore the user's files from backup (module 41), and treat the missing key as a failure of the rollout process to fix.

### Common mistakes
- Reading a recovery key to someone whose identity has not been checked.
- Leaving the used recovery password in place, so a key that was spoken aloud still unlocks the drive.
- Not backing up the new recovery password after creating it.
- Closing the ticket without finding out why the machine went into recovery, so the next firmware update does the same.

### Key terms
- **Recovery mode**: the pre-boot screen that asks for the recovery password.
- **Key rotation**: replacing a recovery password after it has been used.
- **Reseal**: update the TPM protector so it matches the current boot measurements.
- **Identity verification**: confirming the caller is the owner before giving out a key.

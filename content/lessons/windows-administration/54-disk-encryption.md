# Module 54: Disk Encryption

A lost laptop is an inconvenience. A lost laptop with an unencrypted disk is a data breach, because anyone can pull the drive, plug it into another machine and read every file. **BitLocker** is the full-disk encryption built into Windows. This module covers how BitLocker works, how it uses the **TPM** chip, how to back up and use **recovery keys**, how to enforce encryption with Group Policy, and what to do when a user is locked out of their own drive.

## Lesson 1: BitLocker

Imagine a sales manager leaves a work laptop on a train. The laptop has a sign-in password, so the finder cannot simply log in. But a password at the Windows sign-in screen does not protect the files on the disk. The finder can take the drive out, connect it to another computer, and read everything on it, because the data was stored as plain, readable bytes. Disk encryption closes that gap. By the end of this lesson you will be able to explain what BitLocker protects, how its keys are arranged, and how to turn it on and check it from PowerShell.

### What encryption at rest does

**Encryption** scrambles data with a mathematical recipe (an **algorithm**) and a secret number (a **key**), so the result is unreadable without the key. Data on a powered-off disk is called data **at rest**. **BitLocker Drive Encryption** encrypts a whole **volume**, which is a drive or partition with its own drive letter such as C:. Everything on the volume is encrypted: user files, the page file (the disk space Windows uses as extra memory), the hibernation file and temporary files. You do not choose which files to protect.

Once the volume is encrypted, the stolen laptop's disk is a block of meaningless data. Without the key, the finder cannot read it, even from another computer. This is the one threat BitLocker is designed for: a lost, stolen or discarded device.

It is just as important to know what BitLocker does not do. Once the owner signs in, Windows has the key and decrypts data on the fly, so malware running as that user, or a user who copies files to a USB stick, is not stopped. BitLocker protects data at rest only. It sits alongside sign-in security, antivirus and access control, and replaces none of them.

### Three keys, and why there are three

BitLocker does not encrypt the disk directly with a key you type. It uses layers. The data is encrypted with a randomly generated **full volume encryption key (FVEK)**. That key is never stored in the clear. It is itself encrypted by a second key, the **volume master key (VMK)**. The VMK is then protected by one or more **key protectors**, which are the things that can unlock it: a TPM chip, a PIN, a password or a recovery password.

Why not use one key? Because layers make changes cheap. Suppose a user changes their startup PIN. If the PIN encrypted the data directly, Windows would have to re-encrypt the whole disk, which takes hours. With layers, only the small VMK needs to be re-protected. You can add, remove or replace a protector in seconds while the data stays exactly as it is. You will see this in every later lesson: adding a recovery password, removing a used one and adding a PIN are all protector changes, not re-encryptions.

When the computer starts, BitLocker asks the protectors to release the VMK, uses the VMK to unlock the FVEK, and then uses the FVEK to decrypt and encrypt blocks as Windows reads and writes them. This happens in the background, so you notice only a small performance cost on modern hardware.

### Encryption methods and where BitLocker is available

BitLocker uses the **AES** algorithm, a widely used standard, in a mode called **XTS** (or an older mode called **CBC**) with a 128-bit or 256-bit key. The PowerShell values are `XtsAes128`, `XtsAes256`, `Aes128` and `Aes256`. Microsoft's documentation states that the default is XTS-AES 128 if you do not choose. XTS-AES 256 is stronger and is what many organizations require. A removable drive that must also work on Windows 8.1 or Windows Server 2012 R2 needs one of the plain AES methods instead, because those older systems do not support XTS.

Choose the method **before** you start encrypting. If you want to change it later, the drive has to be decrypted first and then encrypted again.

BitLocker can be enabled on Windows Pro, Enterprise and Education. On Windows Server it is an optional feature that you install first. Windows Home does not offer the full BitLocker, but it can have **device encryption**, which turns on the same encryption automatically on devices that qualify and saves the recovery key to the user's Microsoft account. Business machines joined to Active Directory or Microsoft Entra ID can save it there instead.

BitLocker works on three kinds of drive: the **operating system drive** (where Windows is installed), **fixed data drives** (other internal disks) and **removable drives**. BitLocker on removable drives such as USB sticks is called **BitLocker To Go**.

### Turning BitLocker on from PowerShell

You can use the **BitLocker Drive Encryption** page in Control Panel, but administrators prefer PowerShell because the steps can be scripted and repeated on many machines. First look at the current state of each volume:

```powershell
Get-BitLockerVolume
```

The output lists each volume's `VolumeStatus` (such as `FullyDecrypted` or `FullyEncrypted`), `EncryptionPercentage`, `EncryptionMethod` and `ProtectionStatus`, which is `On` or `Off`. The older command-line tool `manage-bde -status` shows similar information.

Now enable BitLocker on the C: drive of a laptop. Add a recovery password first, so that a way back exists before encryption starts, then enable with the TPM protector:

```powershell
Add-BitLockerKeyProtector -MountPoint C: -RecoveryPasswordProtector
Enable-BitLocker -MountPoint C: -EncryptionMethod XtsAes256 -UsedSpaceOnly -TpmProtector
```

`-MountPoint` is the drive. `-RecoveryPasswordProtector` creates a random 48-digit recovery password (lesson 3 explains what it is for). `-TpmProtector` means the TPM unlocks the drive automatically at startup (lesson 2). `-UsedSpaceOnly` encrypts only the parts of the disk that currently hold data, so a new laptop finishes in minutes rather than hours. Data written later is encrypted as it is written. Leave the switch out and BitLocker encrypts the entire volume, free space included. Use the full method on a disk that has held data before, because deleted files can still sit in the free space.

Windows first runs a hardware test that checks the computer can start with the chosen protectors, and asks you to restart. After the restart, encryption continues in the background and the laptop stays usable. Run `Get-BitLockerVolume` again and `EncryptionPercentage` climbs toward 100. The `-SkipHardwareTest` switch exists, but skipping the test removes the safety check and is rarely wise.

On Windows Server, first install the feature:

```powershell
Install-WindowsFeature BitLocker -IncludeManagementTools -Restart
```

### In practice

- Before you hand a laptop to a new employee, run `Get-BitLockerVolume` and confirm `ProtectionStatus` for C: shows `On` and `VolumeStatus` shows `FullyEncrypted`. If it shows `Off`, the feature may be available but not turned on, and the laptop is not protected.
- If a user asks whether their USB stick can be encrypted, enable BitLocker To Go on it with a password protector so it can be unlocked on any computer: `Enable-BitLocker -MountPoint E: -PasswordProtector -EncryptionMethod Aes256`. PowerShell prompts for the password.
- When `EncryptionPercentage` sits at a number for a long time, the laptop may be asleep or on battery. Encryption pauses and resumes, so leave it plugged in.

### Common mistakes

- Assuming a laptop is protected because BitLocker is "available". Check that `ProtectionStatus` is `On`.
- Turning on BitLocker without a recovery password protector, then having no way in after a hardware change.
- Believing BitLocker protects data while the user is signed in. It does not.
- Choosing used-space-only encryption on a drive that previously held sensitive files that were only deleted.

### Key ideas

- BitLocker encrypts whole volumes, protecting data at rest on lost, stolen or discarded devices.
- Data is encrypted with the FVEK, which is protected by the VMK, which is protected by key protectors, so protectors can change without re-encrypting the disk.
- The default method is XTS-AES 128; choose the method before encrypting, because changing it means decrypting first.
- `Add-BitLockerKeyProtector` and `Enable-BitLocker` set the protectors and start encryption; `Get-BitLockerVolume` shows whether protection is really `On`.
- BitLocker does not protect a machine that is running and signed in.

### Key terms

- **BitLocker**: Windows full-disk (volume) encryption.
- **BitLocker To Go**: BitLocker for removable drives.
- **FVEK**: the full volume encryption key that encrypts the data.
- **VMK**: the volume master key that protects the FVEK.
- **Key protector**: something that unlocks the volume master key, such as a TPM, a PIN or a recovery password.
- **Data at rest**: data stored on a disk that is switched off or not in use.

## Lesson 2: TPM and key protectors

If BitLocker encrypts the disk, something still has to unlock it every morning. Typing a long key at every start-up would be tedious, and users would soon find ways around it. Leaving the key on the disk would defeat the purpose. The solution is a small security chip that holds the key and gives it up only when the computer starts in a trusted state. In this lesson you will learn what that chip is, how it decides, and how to choose between the protector types that use it.

### What a TPM is and what it measures

A **Trusted Platform Module (TPM)** is a security chip on the motherboard, or a function built into the processor firmware, that stores secrets in hardware. Software cannot read the secrets out. Windows 11 requires TPM version 2.0. Windows 10 machines may have 1.2 or 2.0. BitLocker's system-integrity check works with TPM 1.2 or later.

The TPM's key trick is **measurement**. When the computer starts, each stage hashes the next one before running it: the firmware measures the boot loader, and the boot loader measures the operating system's early components. A **hash** is a short fingerprint of data that changes completely if the data changes by even one bit. The TPM records these fingerprints in its **platform configuration registers (PCRs)**. BitLocker **seals** the volume master key to those values, which means the TPM will hand the key back only if the PCRs hold the same values as when the key was sealed.

Follow what this means for a thief. If the laptop boots normally, the measurements match and the TPM releases the key, so the user never notices. If the thief boots a different operating system from a USB stick, or tampers with the boot loader, the measurements differ and the TPM keeps the key. If the thief removes the disk and puts it in another machine, that machine has a different TPM that cannot unseal anything. Either way, the drive stays locked.

### The protector types

A volume can have several key protectors at once. The ones you will use:

| Protector | What unlocks the drive | Typical use |
| --- | --- | --- |
| TPM | The TPM alone, if the boot state is trusted | Most laptops, no extra step for the user |
| TPM and PIN | TPM plus a PIN typed before Windows starts | Higher-risk users and devices |
| TPM and startup key | TPM plus a USB stick holding a key file | Rare; the stick must be present at boot |
| Recovery password | A 48-digit number | The way back when other protectors fail |
| Password | A password the user types | Data drives and removable drives |

**TPM-only** is the most convenient. It protects against a stolen disk and against a stolen laptop being started from other media, but a thief who has the whole powered-off laptop can still reach the sign-in screen and try attacks against the running machine. A **startup PIN** is typed before Windows loads, so the key is not released until the PIN is correct. Microsoft's configure page describes startup PINs as six to twenty digits under the default policy. Enhanced PINs, which allow letters and symbols, must be allowed by policy. The cost is one more thing for the user to remember at every start.

**Secure Boot** is a related UEFI firmware feature that checks that the boot loader is digitally signed. BitLocker and Secure Boot complement each other: Secure Boot checks the signature, and the TPM checks that nothing has changed.

A computer without a TPM can still use BitLocker, but only with a startup key on a USB drive or a password, and neither option provides the boot integrity check. Microsoft's documentation also says the password option is disabled by default because it can be attacked by guessing, with no lockout.

### Checking the TPM and adding a PIN

Before enabling BitLocker, check the TPM:

```powershell
Get-Tpm
```

`TpmPresent`, `TpmReady` and `TpmEnabled` should all be `True`. If `TpmPresent` is `False`, the machine has no TPM, or it is switched off in the UEFI firmware settings, and you must fix that first or choose a different protector.

List the protectors on a drive, with their IDs:

```powershell
(Get-BitLockerVolume -MountPoint C:).KeyProtector
```

Each entry shows a `KeyProtectorType` (such as `Tpm` or `RecoveryPassword`) and a `KeyProtectorId`, a GUID that identifies it. You need these IDs to remove or back up one protector without touching the others.

To add a startup PIN to a drive that already has a TPM protector:

```powershell
$pin = Read-Host "Startup PIN" -AsSecureString
Add-BitLockerKeyProtector -MountPoint C: -TpmAndPinProtector -Pin $pin
```

`Read-Host -AsSecureString` asks for the PIN without showing it on screen. The policy has to allow startup PINs first (lesson 4), or the command fails. A drive may then hold both a TPM-only and a TPM and PIN protector, and the TPM-only one would still unlock without a PIN, so remove it with `Remove-BitLockerKeyProtector -MountPoint C: -KeyProtectorId <id>` using the ID from the list above.

### Suspending protection for planned changes

Because the TPM seals the key to the boot measurements, a legitimate change to the boot chain, such as a firmware update, alters the PCRs and sends the user to the recovery screen. For planned changes you tell BitLocker in advance:

```powershell
Suspend-BitLocker -MountPoint C: -RebootCount 1
```

Suspending does not decrypt anything. It makes the key available in the clear so the computer can start without the TPM check, and new data is still encrypted. `-RebootCount` is how many restarts the suspension lasts, from 0 to 15, and the default is 1. A count of 0 suspends until you run `Resume-BitLocker -MountPoint C:` yourself. After the restart count is used up, protection resumes and the key is resealed to the new measurements. Keep the suspension as short as the change requires, because a suspended drive is only as safe as an unencrypted one against someone with the device.

### In practice

- You are about to flash a new UEFI firmware on forty laptops. Run `Suspend-BitLocker -MountPoint C: -RebootCount 1` on each first. The update restart resumes protection, and no user sees a recovery screen.
- A new laptop reports `TpmReady` as `False`. The TPM is usually switched off in the firmware settings or has not been initialized. Enable it there, then run `Get-Tpm` again.
- An executive's laptop travels abroad. Add a startup PIN so that someone who steals the whole device cannot even reach the sign-in screen.

### Common mistakes

- Enabling BitLocker on a machine whose TPM is off or not ready, which falls back to a USB startup key or a password.
- Updating the UEFI firmware without suspending BitLocker, and so sending the user to the recovery screen.
- Removing the recovery password protector because a TPM protector exists and "it is not needed".
- Forgetting that clearing the TPM destroys the sealed key. The drive then opens only with the recovery password.
- Adding a PIN but leaving the TPM-only protector in place, so the PIN is never required.

### Key ideas

- The TPM stores keys in hardware and measures the boot process into PCRs.
- BitLocker seals the key to those measurements, so the TPM releases it only for the same machine in a trusted boot state.
- A volume can hold several protectors; TPM-only is convenient, TPM and PIN is stronger.
- `Get-Tpm` checks the chip; `Get-BitLockerVolume` and its `KeyProtector` list show what is protecting a drive.
- `Suspend-BitLocker` is how you make planned boot changes without triggering recovery.

### Key terms

- **TPM**: hardware chip that stores keys and checks boot integrity.
- **PCR**: a TPM register that holds a measurement of the boot process.
- **Seal**: bind a key to the TPM so it is released only for the same measurements.
- **Startup PIN**: a PIN typed before Windows starts, as an extra protector.
- **Secure Boot**: a UEFI feature that checks the boot loader's signature.
- **Suspend**: temporarily turn off BitLocker protection without decrypting the drive.

## Lesson 3: Recovery keys

Everything in the last lesson depends on the machine looking exactly as it did when the key was sealed. Hardware gets replaced, firmware gets updated and people move disks between computers. Sooner or later the TPM refuses to release the key, and the only thing standing between the user and the data is the **recovery key**. If nobody saved it, the data is gone permanently, because there is no back door. This lesson explains what a recovery key is, where a business should keep it, and how to back it up and find it again.

### What the recovery password is

When BitLocker is enabled you can create a **recovery password**, a 48-digit number written in eight groups of six digits, such as `123456-234567-345678-456789-567890-678901-789012-890123`. (This one is only an example.) Typed in at the blue recovery screen, it unlocks the volume without the TPM. Microsoft's documentation also describes a **recovery key**, a file with the extension `.bek` that you store on a USB stick and which does the same job. In everyday speech both are called "the recovery key", and the 48-digit number is what help desks usually deal with.

Each recovery password belongs to one volume and carries an identifier, the **key ID**, which is a GUID. The recovery screen shows the start of the key ID. A computer may have many recovery passwords over time and several volumes, so the key ID is how the help desk finds the right one. A password for one volume does not unlock another.

The recovery password is as powerful as the data it protects. Anyone who holds it can read everything on the drive, so it has to be stored somewhere safe, but also somewhere reachable when the computer itself is not.

### Where businesses store recovery keys

Keeping a printout in a drawer works for one laptop. For a fleet, the key must be saved automatically in a central place. This is called **key escrow**: a trusted second location holds a copy of the key.

- **Active Directory Domain Services (AD DS)**, for computers joined to a traditional domain. The key is saved as a child object under the computer's account, and Group Policy turns this on. Active Directory keeps the history: old recovery passwords are not removed unless the computer object is deleted.
- **Microsoft Entra ID**, for cloud-managed devices. The key is saved to the device's record, and managed from the Entra or Intune admin centres. Users can also retrieve their own key from the web, which saves help desk calls.
- **A Microsoft account**, for personal devices. Device encryption uses this.

Microsoft's own recommendation is to store recovery keys in AD DS for domain-joined devices and in Entra ID for Entra-joined ones. Never store the recovery key on the encrypted drive itself, because it would be unreachable exactly when you need it, or in the same bag as the laptop.

### Backing up a key from PowerShell

New laptops that join the domain with policy in place back up automatically (lesson 4). For a computer that was encrypted earlier, you back up by hand. First find the ID of the recovery password protector, then back it up:

```powershell
$id = (Get-BitLockerVolume -MountPoint C:).KeyProtector |
    Where-Object KeyProtectorType -eq 'RecoveryPassword' |
    Select-Object -ExpandProperty KeyProtectorId
Backup-BitLockerKeyProtector -MountPoint C: -KeyProtectorId $id
```

The first command filters the protector list down to the recovery password and reads its ID into `$id`. The second sends that key to Active Directory. The computer must be able to reach a domain controller for this to work. If the computer is Entra-joined, the equivalent is `BackupToAAD-BitLockerKeyProtector` with the same two parameters.

### Finding a key when someone is locked out

On an admin workstation, install the BitLocker tools with `Install-WindowsFeature RSAT-Feature-Tools-BitLocker`. After that, **Active Directory Users and Computers** shows a **BitLocker Recovery** tab on computer accounts. In PowerShell:

```powershell
$computer = Get-ADComputer -Identity LAPTOP-017
Get-ADObject -Filter 'objectClass -eq "msFVE-RecoveryInformation"' `
    -SearchBase $computer.DistinguishedName -Properties msFVE-RecoveryPassword |
    Select-Object Name, msFVE-RecoveryPassword
```

`Get-ADComputer` finds the computer account. `Get-ADObject` then searches below it for recovery information objects and asks for the recovery password attribute. The object's name contains the date the key was created plus the key ID, so you can match the key ID the user reads from the screen. If you see several, take the one whose ID matches.

Reading these keys requires a delegated permission, so only a small group, such as the help desk and security team, should have it. Log who looks. A person who can read recovery keys can unlock any stolen laptop that belongs to your company.

### Why you test the process

A recovery process you have never practised will fail on the day. Choose a test laptop, force it into recovery (suspending and then changing the boot order does it), and time how long the help desk takes to find the key and get the user back in. Fix whatever slows them down before a hundred real laptops depend on it. Typical findings are that nobody on the help desk has permission to read the recovery objects, that computer names in tickets do not match the names in Active Directory, or that the key ID read over the phone is mistyped. Each is easy to fix on a test laptop and painful during a real outage.

Two further recovery options exist for special cases. A **data recovery agent (DRA)** is a certificate that Group Policy adds to drives when they are encrypted. Whoever holds its private key can unlock any drive that carries it, without finding a per-drive password, so it works like a master key and must be guarded accordingly. A **key package** is extra recovery information, stored in Active Directory only if policy asks for it, that helps salvage data from a physically damaged disk. Most small organisations rely on recovery passwords alone and add these when auditors or the size of the fleet call for them.

### In practice

- You have just encrypted a pilot group of ten laptops. Run the backup command on each, then look up one machine in Active Directory Users and Computers and confirm that the **BitLocker Recovery** tab shows a password whose ID matches `KeyProtectorId`.
- A user phones in from the airport with the recovery screen. You ask for the key ID shown, look it up, and read the digits back. Lesson 5 covers the verification step you do before reading them.
- An old laptop is being given to another department. Remove its recovery password and create a new one, so that a key stored years ago no longer unlocks it.

### Common mistakes

- Enabling BitLocker on hundreds of laptops with no place where the keys are saved, and finding out at the first lockout.
- Backing up keys to AD but never testing that the help desk can read them.
- Giving broad read access to recovery information, so that any administrator can unlock any laptop.
- Keeping the recovery key in a text file on the same laptop.

### Key ideas

- The recovery password is a 48-digit number that unlocks a volume when the TPM will not; each one has a key ID.
- Without a saved recovery key, locked data cannot be recovered.
- Businesses escrow keys centrally: AD DS for domain-joined, Entra ID for cloud-managed devices.
- `Backup-BitLockerKeyProtector` saves a key to AD; the help desk finds it by key ID.
- Limit who can read recovery keys, log it, and test the lookup before the rollout.

### Key terms

- **Recovery password**: the 48-digit number that unlocks a BitLocker volume.
- **Key ID**: the identifier that matches a recovery password to a volume.
- **Key escrow**: storing a copy of a key in a central place, here AD DS or Entra ID.
- **msFVE-RecoveryInformation**: the Active Directory object class that holds the recovery key.

## Lesson 4: Encryption policies

Encrypting one laptop by hand is simple. Encrypting a company means that every laptop is encrypted the same way, with the key saved before encryption starts, and users cannot skip or weaken the steps. That is a policy problem, and the tool for it is **Group Policy**, or Intune in a cloud-managed company. This lesson walks through the settings that matter and how to check that they worked, using the example of a company called Contoso Ltd. with a laptop OU named `Laptops`.

### Where the settings live

Open the **Group Policy Management Console**, create a new GPO named `BitLocker - Laptops`, link it to the `Laptops` OU, and edit it. The BitLocker settings are under **Computer Configuration > Policies > Administrative Templates > Windows Components > BitLocker Drive Encryption**. They are split by drive type into **Operating System Drives**, **Fixed Data Drives** and **Removable Data Drives**, because each type needs different rules. A laptop's C: drive is an operating system drive, so start there. Settings under one drive type do not affect the others, so a rule you set for operating system drives has to be repeated for fixed and removable drives if you want it there too. Computer Configuration is used because BitLocker is a property of the machine, not of whoever signs in.

### The settings that make a rollout safe

**Choose drive encryption method and cipher strength.** This sets the algorithm per drive type. Microsoft recommends XTS-AES for all drives and says the 128-bit or 256-bit choice depends on performance, noting that regulators sometimes dictate the key size. Contoso chooses XTS-AES 256 for operating system and fixed drives. If the setting is left unconfigured, the default is XTS-AES 128. For removable drives that must be read on older Windows versions, choose AES-CBC. This setting has to be in place **before** encryption starts, because an encrypted drive keeps its method until it is decrypted.

**Choose how BitLocker-protected operating system drives can be recovered.** This is the most important one. Enable it, select **Save BitLocker recovery information to Active Directory Domain Services**, and tick **Do not enable BitLocker until recovery information is stored in AD DS for operating system drives**. The second option stops encryption from starting unless the key was saved first, so no machine can end up encrypted with a key nobody has. Microsoft's guide says that with this option a recovery password is generated automatically. Configure the same pair of settings in the matching policies for fixed and removable data drives.

**Require additional authentication at startup.** This decides whether a PIN or startup key is allowed or required, and whether BitLocker may be used on a computer with no compatible TPM. Microsoft notes that only one of the extra authentication options can be required at a time, or a policy error occurs. It works together with **Configure minimum PIN length for startup** and **Allow enhanced PINs for startup**. A stronger PIN rule costs users effort at every start, so many organisations keep TPM-only for ordinary staff and demand a PIN only for laptops that leave the country or hold especially sensitive data.

**Deny write access to removable drives not protected by BitLocker.** This forces users to encrypt a USB stick before they can save files to it. It is one of the cheapest ways to stop data leaving on an unprotected stick.

### Policy allows; something must start the encryption

A common surprise: the GPO sets the rules but does not always begin encrypting machines that are already deployed. A new laptop that joins the domain with the policy applied prompts or starts automatically depending on configuration, but existing laptops need a nudge, such as a script, a scheduled task running `Enable-BitLocker`, or a management tool. Intune can do both in one policy.

Backing up to AD also needs a **domain controller** the laptop can reach. A laptop that has never been on the corporate network cannot meet the "store in AD first" rule, and BitLocker will wait or refuse to start. Plan how remote workers get connected, for example through a VPN, or use Entra ID for them.

### Check the machines, not the policy

Roll out to a pilot OU of five or ten laptops first, because a mistake in an encryption policy is hard to undo on hundreds of machines. On a laptop, force a policy refresh and see what applied:

```powershell
gpupdate /force
gpresult /r /scope computer
```

`gpupdate /force` re-applies all Group Policy now. `gpresult /r /scope computer` summarises which GPOs apply to the computer, and your BitLocker GPO should appear under the applied objects.

But "the GPO applied" is not "the laptop is encrypted". To see the real state of many machines at once:

```powershell
$computers = (Get-ADComputer -Filter * -SearchBase "OU=Laptops,DC=contoso,DC=com").Name
Invoke-Command -ComputerName $computers -ScriptBlock {
    Get-BitLockerVolume | Select-Object @{n='Computer';e={$env:COMPUTERNAME}},
        MountPoint, VolumeStatus, EncryptionMethod, ProtectionStatus
} -ErrorAction SilentlyContinue | Sort-Object Computer | Format-Table -AutoSize
```

`Get-ADComputer` lists the laptops in the OU. `Invoke-Command` runs the inner script on each over PowerShell remoting and returns the results. Laptops that are off or unreachable give errors that `-ErrorAction SilentlyContinue` hides, so they are silently missing from the table. Compare the number of rows with the number of computers you expect, and chase the difference.

### In practice

- After the pilot, the report shows nine laptops with `ProtectionStatus` `On` and one with `Off`. You find that laptop never reached a domain controller, so the "store in AD first" setting blocked it. Connect it to the VPN and run `gpupdate /force`.
- An auditor asks how you know the company's laptops are encrypted. Save the report from the script above, with the date, as evidence.
- A manager wants USB sticks banned unless encrypted. Enable **Deny write access to removable drives not protected by BitLocker** on the Laptops OU, and tell users first.

### Common mistakes

- Linking the policy to every computer, including servers and virtual machines without a TPM, before testing.
- Skipping the "Do not enable BitLocker until recovery information is stored in AD DS" option, so machines encrypt with keys that were never saved.
- Changing the encryption method after rollout and expecting existing drives to change.
- Reporting from the policy ("the GPO is applied") rather than from the machines (`ProtectionStatus`).

### Key ideas

- BitLocker policy lives under Administrative Templates > Windows Components > BitLocker Drive Encryption, split by drive type.
- Set the encryption method before encryption starts; require AD backup of the key before BitLocker is enabled.
- Policy sets rules; existing machines may need a script or tool to start encryption.
- Pilot first, then verify with `Get-BitLockerVolume` on the machines themselves.

### Key terms

- **Administrative Templates**: the registry-based Group Policy settings, including BitLocker's.
- **Cipher strength**: the algorithm and key length, such as XTS-AES 256.
- **Escrow requirement**: a policy setting that blocks encryption until the key is saved.
- **OU (organizational unit)**: a container in Active Directory to which a GPO is linked.

## Lesson 5: Recover a locked drive

At some point a user will call to say the laptop shows a blue screen asking for a 48-digit key. If the earlier lessons were done properly this is a ten-minute ticket. If they were not, it is lost data. This lesson walks through a recovery from the first phone call to the follow-up, using one example: Priya's laptop `LAPTOP-017` entered recovery after a UEFI firmware update.

### Why BitLocker asks for the key

BitLocker enters recovery when it cannot be sure that the machine is the one that was encrypted. Microsoft's recovery documentation lists causes such as a firmware update, a changed boot order or boot manager, clearing or disabling the TPM, replacing the motherboard, moving the drive to another computer, and entering the wrong startup PIN too many times. In each case a measurement changed, or the TPM could not release the key, and BitLocker plays safe.

This is why you suspend protection before planned changes (lesson 2). For unplanned events, recovery is the system working as intended: it assumes the worst and demands proof. From the owner's side, recovery feels like a failure, but from the thief's side it is the only door, and it stays shut without the number. That is why the quality of your key storage decides how painful recovery is: a laptop with a saved key costs ten minutes, and a laptop without one costs the user's files.

### Step by step

The screen the user sees is a blue pre-boot screen that appears before Windows loads, with a message that BitLocker needs the recovery key and a key ID. Nothing on it is broken: the drive is intact and the data is still encrypted. What the user needs from you is the 48-digit number. Work through these steps in order, and do not skip the first one however rushed the user sounds.

1. **Verify who is asking.** The recovery password unlocks every file on the laptop. A phone call from "Priya" is not enough: follow the company's identity check, for example calling back on the number in the directory, or confirming with her manager. Giving a key to an impostor who has stolen the laptop defeats the whole system.
2. **Get the key ID.** Ask the user to read out the key ID shown on the recovery screen. It is the identifier that points to the right password.
3. **Find the key** in Active Directory or Entra ID by computer name and key ID (lesson 3). If the computer has several recovery passwords, only the one whose ID matches will work.
4. **Read the 48 digits to the user**, who types them at the screen. Windows then starts normally.
5. **Check the state** once Windows is up:

```powershell
Get-BitLockerVolume -MountPoint C:
```

`ProtectionStatus` should be `On`. If it is `Off`, protection is suspended or something is wrong, so find out why.

6. **Replace the used recovery password.** The old one has been spoken aloud and read from a screen, so treat it as no longer secret. Add a new one, back it up, then remove the old one:

```powershell
$old = (Get-BitLockerVolume -MountPoint C:).KeyProtector |
    Where-Object KeyProtectorType -eq 'RecoveryPassword'
Add-BitLockerKeyProtector -MountPoint C: -RecoveryPasswordProtector
$new = (Get-BitLockerVolume -MountPoint C:).KeyProtector |
    Where-Object { $_.KeyProtectorType -eq 'RecoveryPassword' -and $_.KeyProtectorId -notin $old.KeyProtectorId }
Backup-BitLockerKeyProtector -MountPoint C: -KeyProtectorId $new.KeyProtectorId
$old | ForEach-Object { Remove-BitLockerKeyProtector -MountPoint C: -KeyProtectorId $_.KeyProtectorId }
```

The script remembers the old protectors, adds a new recovery password, finds the new one by excluding the old IDs, saves it to AD, and only then deletes the old ones. This order means that at no point does the laptop lack a saved recovery key. Note that Active Directory keeps the history of old passwords for a computer, so the old object stays there as a record. That is harmless once the old protector has been removed from the drive, because the number no longer unlocks anything, but it can confuse the next person who looks, so check the creation date in the object name.

### Unlocking a data drive without restarting

Not every locked drive is the one Windows boots from. A second internal disk, or a drive moved into a working computer for data rescue, is locked even though the computer starts fine, and the pre-boot screen never appears. In that case there is no restart to wait for, and you unlock the volume from a running PowerShell session. The command uses the same recovery password, so the identity check and the key lookup are the same as before:

```powershell
Unlock-BitLocker -MountPoint D: -RecoveryPassword "111111-222222-333333-444444-555555-666666-777777-888888"
```

That password is a placeholder. Never put a real key in a script, a ticket or a chat message; type it into a prompt or read it from your key store at the moment you need it. After the drive is unlocked, copy the data you need off it, then decide whether the drive should stay with this computer. A moved drive that you intend to keep using needs its own protectors set up again, because the old TPM protector belonged to the original machine.

### Finding the cause, and when there is no key

Unlocking is only half the job. Ask what changed. After a one-off event such as a firmware update, a restart lets Windows reseal the key to the new measurements, and the user will not see the screen again. If recovery keeps happening, something in the boot chain keeps changing: a docking station, a boot-order setting, a failing TPM. Fix the cause, or the next restart repeats the problem.

If the TPM was cleared or the motherboard replaced, the old TPM protector is useless. After unlocking, suspend protection, restart, and resume, or remove the old TPM protector and add a fresh one with `Add-BitLockerKeyProtector -MountPoint C: -TpmProtector`.

If **no** recovery key exists anywhere, the data cannot be recovered. Reimage the machine and restore the user's files from backup (module 44 in this path), and treat the missing key as a failure of the rollout process that has to be fixed for every other laptop.

### In practice

- Priya reads the key ID `1A2B3C4D`. You search Active Directory for the object whose name ends with that ID, read her the digits, and she is back at the sign-in screen in minutes. Afterwards you rotate the key and note in the ticket that the cause was a firmware update that was not preceded by a suspend.
- Three laptops of the same model enter recovery on the same morning. The cause is a pushed firmware update. Add "suspend BitLocker" to the update procedure so it does not happen again.
- A user lost a laptop and wants to know if their data is exposed. Check that it was encrypted with `ProtectionStatus` `On` in your last report, and note this in the incident record.

### Common mistakes

- Reading a recovery key to someone whose identity has not been checked.
- Leaving the used recovery password in place, so a key that was spoken aloud still unlocks the drive.
- Not backing up the new recovery password after creating it.
- Closing the ticket without finding out why the machine went into recovery, so the next firmware update does the same.

### Key ideas

- Recovery happens when BitLocker cannot confirm the machine is unchanged: firmware, TPM, boot or hardware changes, or too many wrong PINs.
- Verify the person, match the key ID, unlock, then find the cause.
- Replace a used recovery password: add the new one, back it up, remove the old one.
- With no saved key, the data is gone; reimage and restore from backup.

### Key terms

- **Recovery mode**: the pre-boot screen that asks for the recovery password.
- **Key rotation**: replacing a recovery password after it has been used.
- **Reseal**: update the TPM protector so it matches the current boot measurements.
- **Identity verification**: confirming the caller is the owner before giving out a key.

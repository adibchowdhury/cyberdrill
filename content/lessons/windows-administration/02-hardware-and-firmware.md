# Module 2: Hardware & Firmware

## Lesson 1: Identify CPU, RAM and storage

Before you install, upgrade or troubleshoot a machine, you need to know what is inside it. The three components you check first are the processor (CPU), memory (RAM) and storage.

### Key ideas
- **CPU**: the model, number of cores and threads, and architecture (x64 or ARM64) decide what operating systems and workloads the machine can run.
- **RAM**: capacity (GB), type (DDR4, DDR5) and speed. Mixing types is impossible; mixing speeds runs everything at the slowest.
- **Storage**: HDD (spinning, cheap, slow), SATA SSD (fast) and NVMe SSD (fastest, connects through PCIe, usually an M.2 slot).
- Upgrades must match what the motherboard supports: socket, RAM type and slots, and M.2 or SATA connectors.

### In practice
- Task Manager > Performance shows CPU model, cores, RAM amount and speed, and disk types.
- `msinfo32` (System Information) shows processor, BIOS mode and installed memory.
- PowerShell: `Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores`, `Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity, Speed`, and `Get-PhysicalDisk | Select-Object FriendlyName, MediaType, Size`.

### Common mistakes
- Ordering RAM by size only, without checking type and the board's maximum.
- Assuming every M.2 slot supports NVMe. Some only support SATA M.2 drives.

### Key terms
- **Core / thread**: physical processing units / logical units the OS can schedule.
- **NVMe**: a fast storage protocol over PCIe.
- **M.2**: a small connector used by many SSDs.

## Lesson 2: BIOS vs UEFI

Firmware is the first code that runs when a computer powers on. It tests hardware and hands control to the operating system. Older machines use **legacy BIOS**; modern machines use **UEFI**, which is required for Windows 11.

{{visual:boot-chain}}

### Key ideas
- **Legacy BIOS** boots from the Master Boot Record (MBR) and has limits, such as boot disks up to 2 TB.
- **UEFI** boots from an EFI System Partition on a GPT disk, supports larger disks, faster boot and **Secure Boot**.
- Many PCs offer **CSM** (Compatibility Support Module) to emulate legacy BIOS. Windows 11 needs UEFI mode with CSM off.
- The firmware mode decides the partition style: UEFI boots from GPT, legacy BIOS from MBR.

### In practice
- Check the current mode: run `msinfo32` and read **BIOS Mode** (UEFI or Legacy).
- Enter firmware setup with a key at power-on (often F2, Del or F10), or from Windows: Settings > System > Recovery > Advanced startup > Restart now > Troubleshoot > Advanced options > UEFI Firmware Settings.

### Common mistakes
- Switching a working machine from Legacy to UEFI without converting the disk to GPT. Windows will not boot.
- Confusing "BIOS" (the generic word people still use) with legacy BIOS mode.

### Key terms
- **Firmware**: low-level software stored on the motherboard.
- **UEFI**: Unified Extensible Firmware Interface.
- **CSM**: legacy BIOS compatibility mode.

## Lesson 3: TPM and Secure Boot

Two firmware security features matter for every modern Windows deployment. The **Trusted Platform Module (TPM)** is a security chip that stores keys and measures the boot process. **Secure Boot** makes sure only trusted, signed boot code runs.

### Key ideas
- **TPM 2.0** is required for Windows 11. It is used by BitLocker, Windows Hello and device health checks.
- TPM can be a discrete chip or built into the CPU firmware (Intel PTT, AMD fTPM). It is often disabled by default in firmware.
- **Secure Boot** checks the signatures of boot loaders and drivers against trusted keys stored in firmware. Unsigned or tampered boot code is blocked, which stops bootkits.
- Secure Boot requires UEFI mode.

### In practice
- Check the TPM: run `tpm.msc`, or `Get-Tpm` in an elevated PowerShell (look for TpmPresent and TpmReady).
- Check Secure Boot: `msinfo32` shows **Secure Boot State**, or `Confirm-SecureBootUEFI` in PowerShell (True means on).
- If the TPM is missing in Windows, look in firmware setup for TPM, PTT or fTPM and enable it.

### Common mistakes
- Clearing the TPM without suspending BitLocker first. The drive will ask for its recovery key.
- Disabling Secure Boot to make an old tool work and never turning it back on.

### Key terms
- **TPM**: hardware security module for keys and measurements.
- **Secure Boot**: UEFI feature that blocks untrusted boot code.
- **Bootkit**: malware that loads before the OS.

## Lesson 4: Firmware settings and boot order

Firmware setup controls how a machine starts: which device boots first, which hardware is enabled, and which security features are on. You will change these when installing an OS, troubleshooting boot problems or hardening a machine.

### Key ideas
- **Boot order** decides which device the firmware tries first: the internal drive, USB or network (PXE).
- A **one-time boot menu** (often F12, F11 or Esc) lets you boot from USB once without changing the saved order.
- Common settings: TPM, Secure Boot, virtualization (Intel VT-x, AMD-V, needed for Hyper-V), SATA mode (AHCI or RAID), and a firmware admin password.
- Changing SATA mode after Windows is installed can make it fail to boot.

### In practice
- To install from USB: plug in the drive, use the one-time boot menu, choose the UEFI entry for the USB drive.
- To prepare for Hyper-V: enable virtualization in firmware, then confirm in Task Manager > Performance > CPU ("Virtualization: Enabled").
- Set a firmware password on shared or public machines so boot settings cannot be changed.

### Common mistakes
- Picking the non-UEFI (legacy) entry for a USB drive. Windows then installs in legacy mode.
- Leaving USB first in the boot order permanently, so a forgotten USB stick blocks the next restart.

### Key terms
- **Boot order**: device priority for starting the OS.
- **PXE**: booting over the network.
- **VT-x / AMD-V**: CPU virtualization extensions.

## Lesson 5: Install and update device drivers

Drivers let Windows use hardware correctly. Most are installed automatically, but admins regularly install, update and verify drivers, especially for network, storage and graphics devices.

### Key ideas
- Windows ships many drivers and gets more through **Windows Update**. Vendors provide drivers for newer or specialized hardware.
- **Device Manager** shows every device. A yellow warning icon means a problem; "Unknown device" means no driver.
- Drivers should be **digitally signed**. Windows blocks unsigned kernel drivers by default.
- Updating a driver can fix bugs or add support, but can also introduce problems. Device Manager keeps the previous version for **Roll Back Driver**.

### In practice
- Open Device Manager: `devmgmt.msc`, or right-click Start > Device Manager.
- Update: right-click the device > Update driver > Browse my computer, then point to the vendor's extracted driver folder (it must contain an .inf file).
- See the installed version: device Properties > Driver tab.
- Check for devices with errors: `Get-PnpDevice | Where-Object Status -ne 'OK'`.

### Common mistakes
- Running a vendor's "driver updater" utility that installs everything. Install what you need, from the source you trust.
- Updating a storage driver right before a critical deadline without a rollback plan.

### Key terms
- **.inf file**: driver installation instructions.
- **Signed driver**: driver verified by a trusted signature.
- **Roll Back Driver**: restore the previous driver version.

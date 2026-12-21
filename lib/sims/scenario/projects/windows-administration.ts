import type { ScenarioProject } from "../types";

/** Scenario labs of the windows-administration path. */
export const scenarioProjects: ScenarioProject[] = [
  {
    path: "windows-administration",
    module: "windows-server-2025-and-modern-features",
    slug: "upgrade-the-domain-to-windows-server-2025",
    ticket: {
      id: "CHG-2406",
      title: "Upgrade the Domain to Windows Server 2025",
      priority: "High",
      from: "Marcus Webb, Infrastructure Manager",
      request:
        "Our two domain controllers and the file server run Windows Server 2016 and an auditor has noticed. Plan the move to Windows Server 2025: what is the deadline, how do we change the domain controllers safely, and which of the new features should we switch on for the file server?",
      requirements: [
        "Use the evidence on this page: Marcus's note, the server register and the replication check.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: 2016 servers\n\nHi,\nThe audit says we run servers that stop getting security updates soon. I also want remote staff to reach the finance share without the VPN, and I have heard Server 2025 patches itself without reboots. Please tell me what is true before I promise anything to the board. One of our label printers saves scans to the old file server and I do not know if it will cope with the new one.\nThanks, Marcus",
      },
      {
        id: "register",
        title: "Server register",
        kind: "table",
        body:
          "Server | Role | Operating system | Notes\nDC01 | Domain controller | Windows Server 2016 | Server Core\nDC02 | Domain controller | Windows Server 2016 | Server Core\nFS01 | File server | Windows Server 2016 | Desktop Experience, hosts the finance share\nLAB01 | Test server | Windows Server 2012 R2 | Forgotten lab host, still on the network\nAPP01 | Line-of-business application | Windows Server 2019 | Vendor supports 2025 from version 8\nPRN-SCAN1 | Label printer | Old firmware | Saves scans to FS01 over SMB",
      },
      {
        id: "repl",
        title: "Replication check before the upgrade",
        kind: "log",
        body:
          "PS> repadmin /replsummary\nSource DSA   largest delta   fails/total   pct  error\nDC01         00h:04m:11s     0 / 5         0\nDC02         12d:03h:40m:02s 5 / 5       100   (1722) The RPC server is unavailable.\n\nDestination DSA   largest delta   fails/total pct error\nDC01         12d:03h:40m:02s 5 / 5       100   (1722) The RPC server is unavailable.\nDC02         00h:04m:11s     0 / 5         0",
      },
    ],
    parts: [
      {
        id: "dates",
        kind: "table",
        lesson: 5,
        prompt: "Fill in the lifecycle register: when does extended support end for the operating system each server runs?",
        columns: ["Extended support ends"],
        rows: [
          { id: "dc", label: "DC01 and DC02 (Windows Server 2016)", cells: [{ id: "dc-date", column: "Extended support ends" }] },
          { id: "lab", label: "LAB01 (Windows Server 2012 R2)", cells: [{ id: "lab-date", column: "Extended support ends" }] },
          { id: "app", label: "APP01 (Windows Server 2019)", cells: [{ id: "app-date", column: "Extended support ends" }] },
        ],
        options: [
          { id: "jan2027", label: "12 January 2027" },
          { id: "oct2023", label: "10 October 2023 (already passed)" },
          { id: "jan2029", label: "9 January 2029" },
          { id: "oct2031", label: "14 October 2031" },
          { id: "nov2034", label: "14 November 2034" },
        ],
        answer: { "dc-date": "jan2027", "lab-date": "oct2023", "app-date": "jan2029" },
        explanation:
          "Lesson 5: Windows Server 2016 extended support ends on 12 January 2027, 2012 R2 ended on 10 October 2023 and 2019 ends on 9 January 2029. The domain controllers are the urgent project, and LAB01 is already unsupported, so it needs a documented exception with network isolation or retirement.",
      },
      {
        id: "first",
        kind: "single",
        lesson: 4,
        prompt:
          "The replication check shows DC02 has not replicated with DC01 for 12 days. Marcus wants to start the upgrade tonight. What do you do first?",
        options: [
          { id: "a", label: "Find and fix the replication failure and confirm a verified backup works, then plan the change. Do not upgrade on top of unresolved errors." },
          { id: "b", label: "Start the in-place upgrade of DC01 tonight, because the new version will repair replication." },
          { id: "c", label: "Raise the domain functional level first so the domain controllers match." },
          { id: "d", label: "Upgrade DC02 only, because it is the one with errors." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a good plan has a verified backup, a test on a copy, a rollback decision and a maintenance window, and you should not upgrade a server that already has unresolved errors. For a domain controller, check replication with repadmin /replsummary before and after.",
      },
      {
        id: "dcpath",
        kind: "single",
        lesson: 4,
        prompt: "Once replication is healthy, which approach does the lesson say many administrators prefer for the domain controllers?",
        options: [
          { id: "a", label: "Build a fresh domain controller on Windows Server 2025, then retire the old one." },
          { id: "b", label: "Switch DC01 from Server Core to Desktop Experience during the upgrade, so it is easier to manage." },
          { id: "c", label: "Leave the 2016 domain controllers running and buy time with Hotpatch." },
          { id: "d", label: "Run setup.exe on both domain controllers in the same maintenance window." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a domain controller needs a supported path and a ready schema, and many administrators prefer a fresh DC in a new release, then retire the old one. The installation type cannot change during an upgrade, and hotpatching does not extend the support life of 2016.",
      },
      {
        id: "level",
        kind: "single",
        lesson: 1,
        prompt: "When is it safe to raise the forest functional level to the new Windows Server 2025 level?",
        options: [
          { id: "a", label: "Only once every domain controller runs a release that supports it, after the last 2016 domain controller is gone." },
          { id: "b", label: "As soon as the first 2025 domain controller joins, to switch on the new features quickly." },
          { id: "c", label: "Before adding any 2025 server, so it can join the domain." },
          { id: "d", label: "Never, because the functional level is set by the file server." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the functional level is the oldest domain controller release the domain or forest supports, and raising it before every domain controller runs a supported release is a listed mistake. Check Get-ADDomain and Get-ADForest first.",
      },
      {
        id: "hotpatch",
        kind: "multi",
        lesson: 2,
        prompt: "Marcus has heard that hotpatching means no more reboots. Select every statement that is true for FS01 after it moves to Windows Server 2025.",
        options: [
          { id: "a", label: "The server must be Azure Arc-enabled and have an active hotpatch subscription, which is billed per CPU core." },
          { id: "b", label: "Virtualization-based security must be running on the server." },
          { id: "c", label: "The quarterly baseline months in January, April, July and October still need a restart." },
          { id: "d", label: "If a month cannot be hotpatched, the server falls back to a normal update that needs a restart." },
          { id: "e", label: "The server never needs a restart again once hotpatching is on." },
          { id: "f", label: "Hotpatching is included free in every edition with no Azure subscription." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: outside Azure, hotpatching needs Azure Arc and a paid subscription, VBS must be running, baseline months still restart the server (about four restarts a year instead of twelve), and an unpatchable month falls back to a normal restart.",
      },
      {
        id: "quic",
        kind: "multi",
        lesson: 3,
        prompt: "Marcus wants remote staff to reach the finance share without a VPN. Select every step or fact that applies to doing this with SMB over QUIC.",
        options: [
          { id: "a", label: "Install a TLS certificate that clients trust in the Local Machine Personal store and map it to the server name." },
          { id: "b", label: "Open UDP port 443 inbound for the server." },
          { id: "c", label: "Turn the feature on with Set-SmbServerConfiguration -EnableSMBQUIC $true." },
          { id: "d", label: "Clients need Windows 11 or Windows Server 2025." },
          { id: "e", label: "Use a self-signed certificate that clients have never seen, because QUIC does not check certificates." },
          { id: "f", label: "Open TCP port 443 instead of UDP port 443." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: SMB over QUIC runs over UDP 443 with TLS 1.3, needs a certificate the clients trust mapped with New-SmbServerCertificateMapping, is off by default, and needs a supporting client. A self-signed untrusted certificate and TCP 443 are both listed mistakes.",
      },
      {
        id: "printer",
        kind: "single",
        lesson: 1,
        prompt:
          "PRN-SCAN1 has old firmware and saves scans to FS01 over SMB. Windows Server 2025 requires SMB signing by default. What is the right move?",
        options: [
          { id: "a", label: "Test the printer against a lab 2025 file server before the rollout, and update its firmware or plan its replacement if it cannot sign." },
          { id: "b", label: "Assume 2025 is a drop-in replacement and find out on the first Monday after the cutover." },
          { id: "c", label: "Skip testing old devices, because signing only affects Windows 11 computers." },
          { id: "d", label: "Delay the whole domain upgrade until the printer vendor releases a Server 2025 domain controller." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: stricter security defaults mean older clients, printers and scanners may stop connecting until they are updated, and signing requirements are the most common surprise. Treating 2025 as a drop-in replacement without compatibility tests is a listed mistake.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "active-directory-forest-recovery",
    slug: "recover-the-forest-after-ransomware",
    ticket: {
      id: "INC-4417",
      title: "Recover the Forest After Ransomware",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "Ransomware has encrypted every domain controller in contoso.com and its child domain emea.contoso.com. Nobody can sign in. Work out whether this is a forest recovery, and run it in the right order: which backup to trust, which roles to seize, how to reset krbtgt, and what to rehearse so we are ready next time.",
      requirements: [
        "Use the evidence on this page: Priya's note, the domain controller list, the backup catalogue and the recovery plan draft.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: everything is down\n\nHi,\nAll six domain controllers show the ransom note and will not boot. The security team says the attacker was first seen in our network 9 days ago. Our backup vault is offline and was not reachable from the domain. I want sign-in back as fast as is safe. Please do not take shortcuts that let the attacker back in.\nPriya",
      },
      {
        id: "dcs",
        title: "Domain controller list (offline copy)",
        kind: "table",
        body:
          "Server | Domain | Holds | State\nDC01 | contoso.com | PDC emulator, RID master, infrastructure master, schema master, domain naming master | Encrypted\nDC02 | contoso.com | Global catalog | Encrypted\nDC03 | contoso.com | Global catalog | Encrypted\nEMEA-DC01 | emea.contoso.com | PDC emulator, RID master, infrastructure master | Encrypted\nEMEA-DC02 | emea.contoso.com | Global catalog | Encrypted\nEMEA-DC03 | emea.contoso.com | Global catalog | Encrypted",
      },
      {
        id: "backups",
        title: "Backup catalogue (offline vault)",
        kind: "table",
        body:
          "System state backup | Taken | Notes\nDC02 and EMEA-DC02 | 3 days ago | Taken after the attacker was first seen; the security team has not cleared it\nDC02 and EMEA-DC02 | 12 days ago | Taken before the attacker was first seen\nDC02 and EMEA-DC02 | 40 days ago | Taken before the attacker was first seen\nTombstone lifetime | 180 days | Forest default",
      },
      {
        id: "plan",
        title: "Recovery plan draft (the rehearsal found these steps)",
        kind: "note",
        body:
          "1. Restore DC02 and EMEA-DC02 from backup onto the production network so users can reconnect quickly.\n2. Reset krbtgt once in each domain, then reset it again straight away.\n3. Seize the roles on the restored domain controllers only after the old holders are confirmed gone.\n4. Promote fresh domain controllers.\n5. Rehearse once and keep the plan in the file share on the forest.",
      },
    ],
    parts: [
      {
        id: "triage",
        kind: "table",
        lesson: 1,
        prompt:
          "Priya asks whether this quarter's other incidents should also have been forest recoveries. Choose the right response for each situation.",
        columns: ["Response"],
        rows: [
          { id: "all", label: "Every domain controller is encrypted and no healthy copy is left", cells: [{ id: "all-r", column: "Response" }] },
          { id: "one", label: "One domain controller failed; the other five are healthy", cells: [{ id: "one-r", column: "Response" }] },
          { id: "ou", label: "The Finance OU was deleted yesterday and the Recycle Bin is on", cells: [{ id: "ou-r", column: "Response" }] },
        ],
        options: [
          { id: "forest", label: "Forest recovery from backup" },
          { id: "rebuild", label: "Metadata cleanup and promote a new domain controller" },
          { id: "recycle", label: "Restore the deleted objects with the Recycle Bin" },
          { id: "reseed", label: "Reset krbtgt in every domain" },
        ],
        answer: { "all-r": "forest", "one-r": "rebuild", "ou-r": "recycle" },
        explanation:
          "Lesson 1: forest recovery is the last resort, used only when no healthy domain controller is left. One bad domain controller is a rebuild, and one deleted OU is an object restore (lesson 2 explains that the Recycle Bin undeletes objects with all attributes if it was enabled first).",
      },
      {
        id: "backup",
        kind: "single",
        lesson: 1,
        prompt: "Which backup do you restore from?",
        options: [
          { id: "a", label: "The one from 12 days ago: it predates the attacker's first appearance and is well inside the 180-day tombstone lifetime." },
          { id: "b", label: "The one from 3 days ago, because it is the newest and loses the least data." },
          { id: "c", label: "Whichever backup restores fastest; the date does not matter." },
          { id: "d", label: "Take a fresh system state backup from an encrypted domain controller." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: do not trust the newest backup without checking whether it already contains the attacker, and a backup older than the tombstone lifetime cannot safely be restored. The 12-day backup predates the intrusion and is within 180 days.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the recovery in the right order.",
        items: [
          { id: "promote", label: "Promote fresh domain controllers and run dcdiag and repadmin health checks" },
          { id: "reset1", label: "Reset krbtgt the first time in each domain" },
          { id: "isolate", label: "Build an isolated network with no route to production, and a restore host" },
          { id: "restore", label: "Restore one writable domain controller per domain from backup in DSRM and start it" },
          { id: "seize", label: "Seize the FSMO roles and set the time source and DNS" },
          { id: "wait", label: "Wait for replication and the maximum ticket lifetime, then reset krbtgt the second time" },
        ],
        answer: ["isolate", "restore", "seize", "reset1", "wait", "promote"],
        explanation:
          "Lessons 3 to 5: restore into an isolated network so old data cannot replicate into production, seize roles on the first restored controller in each domain, reset krbtgt twice with a wait between, and only then promote new domain controllers and run the health checks.",
      },
      {
        id: "plan",
        kind: "multi",
        lesson: 5,
        prompt: "The draft recovery plan has mistakes. Select every step that is wrong.",
        options: [
          { id: "a", label: "Step 1: restoring onto the production network, so a restored domain controller can replicate old data or overwrite DNS." },
          { id: "b", label: "Step 2: resetting krbtgt twice straight away, which invalidates every ticket at once." },
          { id: "c", label: "Step 5: keeping the only copy of the plan on the forest it is meant to recover." },
          { id: "d", label: "Step 5: rehearsing only once, so the plan goes out of date." },
          { id: "e", label: "Step 3: seizing roles only when the old holders are confirmed gone." },
          { id: "f", label: "Step 4: promoting fresh domain controllers after the first ones are restored." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: rehearse in an isolated network, repeat on a schedule, and keep a printed or offline copy because the share may depend on the forest. Lesson 4: wait between resets. Seizing only when the old holder is gone (lesson 3) and promoting fresh controllers are the correct steps.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Which FSMO roles do you seize on the first restored domain controller in each domain?",
        columns: ["Roles to seize"],
        rows: [
          { id: "root", label: "contoso.com (forest root domain)", cells: [{ id: "root-r", column: "Roles to seize" }] },
          { id: "child", label: "emea.contoso.com (child domain)", cells: [{ id: "child-r", column: "Roles to seize" }] },
        ],
        options: [
          { id: "five", label: "All five roles (0 to 4)" },
          { id: "three", label: "The three domain roles only (0 to 2)" },
          { id: "two", label: "The two forest roles only (3 and 4)" },
        ],
        answer: { "root-r": "five", "child-r": "three" },
        explanation:
          "Lesson 3: the schema master and domain naming master exist only in the forest root domain, so a child domain seizes just the PDC emulator, RID master and infrastructure master. Seize with Move-ADDirectoryServerOperationMasterRole -Force, and never bring the old holders back.",
      },
      {
        id: "krbtgt",
        kind: "single",
        lesson: 4,
        prompt:
          "The attacker may have copied the krbtgt key. How do you reset it so forged tickets stop working without breaking everyone at once?",
        options: [
          { id: "a", label: "In every domain, reset it, wait for replication and at least the 10-hour maximum ticket lifetime, check replication, then reset it a second time." },
          { id: "b", label: "Reset it once in the root domain only; the child domain follows automatically." },
          { id: "c", label: "Reset it twice a few seconds apart so the old key is gone as quickly as possible." },
          { id: "d", label: "Reset it once in each domain; one reset removes the old key." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: Active Directory keeps the current and previous krbtgt password, so one reset leaves the stolen key valid and two in quick succession invalidate every ticket. Each domain has its own krbtgt, so reset it in every domain with a wait and a replication check between the two resets.",
      },
      {
        id: "after",
        kind: "multi",
        lesson: 3,
        prompt: "After the first domain controller in each domain is restored and the roles are seized, select every thing you must do or check.",
        options: [
          { id: "a", label: "Make the restored PDC emulator in the forest root domain the authoritative time source, or Kerberos time checks will fail." },
          { id: "b", label: "Raise the RID pool as the forest recovery guide describes, so new accounts cannot reuse identifiers issued after the backup." },
          { id: "c", label: "Mark the restored domain controller as a global catalog and check DNS so clients can find it." },
          { id: "d", label: "Remove the records of the dead domain controllers with metadata cleanup, and take them out of DNS and Sites and Services." },
          { id: "e", label: "Bring the encrypted original domain controllers back online once their disks are decrypted." },
          { id: "f", label: "Skip the RID pool step because the backup already contains the correct pool." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: set the authoritative time source, increase the RID pool, make the restored controller a global catalog with working DNS, and clean up metadata. An old holder must never return after its roles were seized, and skipping the RID step can later produce duplicate security identifiers.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "disk-encryption",
    slug: "encrypt-company-laptops",
    ticket: {
      id: "REQ-2050",
      title: "Encrypt Company Laptops",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Laptops leave the office unencrypted. Encrypt them all and keep the recovery keys safe. Work out how BitLocker should be set up, how the keys are kept, how Group Policy enforces it, and how the help desk gets a locked laptop back.",
      requirements: [
        "Use the evidence on this page: Priya's note, the laptop register and the status check on LAPTOP-017.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Lost laptop last week\n\nHi,\nA salesperson left a laptop on a train. It has customer price lists on it and nobody can tell me whether the disk was protected. I want every laptop encrypted, I do not want anyone locked out for good, and I want a report I can show the auditors. The executives travel the most, so I am happy to make them do a bit more at start-up.\nThanks, Priya",
      },
      {
        id: "register",
        title: "Laptop register",
        kind: "table",
        body:
          "Laptop | User | Age | TPM | Notes\nLAPTOP-017 | Sales | 2 years | 2.0, ready | Files have been created and deleted on it for two years\nLAPTOP-021 | Finance | 1 year | 2.0, ready | Standard office laptop\nLAPTOP-030 | Executive | 1 year | 2.0, ready | Travels abroad often\nLAPTOP-044 | Reception | 6 years | Not present | Old model, scheduled for replacement",
      },
      {
        id: "status",
        title: "Status of LAPTOP-017",
        kind: "log",
        body:
          "PS> Get-BitLockerVolume -MountPoint C:\nVolumeType      : OperatingSystem\nMountPoint      : C:\nEncryptionMethod: None\nVolumeStatus    : FullyDecrypted\nProtectionStatus: Off\nKeyProtector    : {}\n\nPS> Get-Tpm\nTpmPresent : True\nTpmReady   : True\nTpmEnabled : True",
      },
    ],
    parts: [
      {
        id: "enable",
        kind: "single",
        lesson: 1,
        prompt:
          "LAPTOP-017 has held sales files for two years, and many were only deleted. Which way of turning on BitLocker is right for it?",
        options: [
          { id: "a", label: "Enable it with the TPM protector and a recovery password, and choose full encryption so the free space that may still hold deleted files is encrypted too." },
          { id: "b", label: "Enable it with used-space-only encryption, because it finishes in seconds and the deleted files are gone anyway." },
          { id: "c", label: "Enable it with no recovery password, because the TPM protector will always unlock the drive." },
          { id: "d", label: "Do nothing: the feature is available on the laptop, so it is already protected." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: used-space-only encryption leaves old, deleted data in free space readable, so a drive that has held sensitive files needs full encryption. A recovery password protector is needed from the start, and 'available' is not 'on': ProtectionStatus must read On.",
      },
      {
        id: "protectors",
        kind: "table",
        lesson: 2,
        prompt: "Choose the key protector or action that fits each situation.",
        columns: ["Choice"],
        rows: [
          { id: "office", label: "Standard Finance laptop with a ready TPM (LAPTOP-021)", cells: [{ id: "office-c", column: "Choice" }] },
          { id: "exec", label: "Executive laptop that travels abroad (LAPTOP-030)", cells: [{ id: "exec-c", column: "Choice" }] },
          { id: "bios", label: "Any laptop, just before a firmware (UEFI) update", cells: [{ id: "bios-c", column: "Choice" }] },
          { id: "fallback", label: "What opens a laptop when the boot state has changed", cells: [{ id: "fallback-c", column: "Choice" }] },
        ],
        options: [
          { id: "tpm", label: "TPM protector" },
          { id: "tpmpin", label: "TPM and startup PIN" },
          { id: "suspend", label: "Suspend-BitLocker for one restart" },
          { id: "recovery", label: "Recovery password" },
          { id: "decrypt", label: "Decrypt the drive first" },
        ],
        answer: { "office-c": "tpm", "exec-c": "tpmpin", "bios-c": "suspend", "fallback-c": "recovery" },
        explanation:
          "Lesson 2: TPM-only unlocks automatically and suits a standard laptop. A startup PIN also protects against an attacker who has the whole powered-off laptop, which fits a traveller. Suspend protection for one restart before a firmware update so the changed measurements do not trigger recovery, and keep the recovery password as the way in when the TPM refuses.",
      },
      {
        id: "keys",
        kind: "multi",
        lesson: 3,
        prompt: "Select everything that belongs in the recovery key plan.",
        options: [
          { id: "a", label: "Escrow every recovery password to Active Directory (Backup-BitLockerKeyProtector for laptops that are already encrypted)." },
          { id: "b", label: "Limit who can read recovery information to the help desk and security roles, and log who looks." },
          { id: "c", label: "Test on a pilot laptop that the help desk can find the right key in minutes." },
          { id: "d", label: "Save each recovery key as a text file on the laptop's own C: drive so the user always has it." },
          { id: "e", label: "Let every administrator read every recovery key, to save time." },
          { id: "f", label: "Remove the recovery password once the TPM protector works, because it is not needed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: keys must be escrowed centrally, read access is powerful and should be narrow and logged, and the lookup should be tested before a lockout. A key stored on the encrypted drive is useless when the drive is locked, and removing the recovery password removes the only way back in.",
      },
      {
        id: "policy",
        kind: "multi",
        lesson: 4,
        prompt: "Select the Group Policy settings and rollout choices Priya's policy needs.",
        options: [
          { id: "a", label: "Choose drive encryption method and cipher strength: XTS-AES 256 for operating system and fixed drives, set before encryption starts." },
          { id: "b", label: "Save BitLocker recovery information to AD DS for operating system drives." },
          { id: "c", label: "Do not enable BitLocker until recovery information is stored in AD DS." },
          { id: "d", label: "Link the policy to the laptop OU only, and try it on a small pilot OU first." },
          { id: "e", label: "Link the policy to every computer in the domain, servers included, to be thorough." },
          { id: "f", label: "Change the encryption method after rollout and expect laptops that are already encrypted to switch." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: set the method first, save the key to AD DS and block encryption until it is saved, and pilot on the laptop OU. Linking to servers and VMs without a TPM causes trouble, and drives that are already encrypted keep their old method until they are decrypted and encrypted again.",
      },
      {
        id: "report",
        kind: "single",
        lesson: 4,
        prompt: "Priya wants a report for the auditors. Which report can she trust?",
        options: [
          { id: "a", label: "Ask each laptop for Get-BitLockerVolume (ProtectionStatus, EncryptionMethod) and compare the answers with the full list of laptops, so machines that did not answer stand out." },
          { id: "b", label: "Show that the BitLocker GPO is linked and applied, because that proves every laptop is encrypted." },
          { id: "c", label: "Report only the laptops that answered the query; missing laptops are probably fine." },
          { id: "d", label: "Count the recovery keys in Active Directory and call that the number of protected laptops." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: report from the machines, not from the policy. A policy being applied does not prove encryption finished, and a machine that did not answer is not in the report, so compare the results with the list you expect.",
      },
      {
        id: "recover",
        kind: "order",
        lesson: 5,
        prompt: "A user in the Sales team is stuck on the recovery screen. Put the help desk steps in order.",
        items: [
          { id: "rotate", label: "Replace the used recovery password and back up the new one to Active Directory" },
          { id: "lookup", label: "Look up the recovery password in Active Directory, matching the key ID" },
          { id: "verify", label: "Verify the caller's identity and ask for the key ID shown on the screen" },
          { id: "cause", label: "Find out why recovery was triggered, such as a firmware update or a cleared TPM" },
          { id: "type", label: "Give the 48 digits for the user to type so Windows starts" },
        ],
        answer: ["verify", "lookup", "type", "cause", "rotate"],
        explanation:
          "Lesson 5: confirm who is asking before any key is read out, use the key ID to pick the right password, let the user unlock the drive, work out the cause so it does not repeat, and then replace the password that was spoken aloud and escrow the new one.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "endpoint-management",
    slug: "inventory-and-update-every-endpoint",
    ticket: {
      id: "REQ-2045",
      title: "Inventory and Update Every Endpoint",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Leadership wants to know what is installed everywhere, and the new VPN client must reach every PC. Using Configuration Manager, decide how to collect the inventory, target the right devices, deploy the VPN client, prove BitLocker is on and plan how Intune fits in.",
      requirements: [
        "Use the evidence on this page: Priya's note, the first inventory report and the rollout plan.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: what is on our computers?\n\nHi,\nThe board asked how many PCs we have, what software runs on them and whether the laptops are encrypted. I also need the new Contoso VPN client on every PC before the end of the month, but not on the servers. The last time we pushed software to everything, it landed on the site server too. Please do this safely.\nPriya",
      },
      {
        id: "report",
        title: "First inventory report (HQ1)",
        kind: "table",
        body:
          "Device | Client installed | Last hardware inventory | Notes\nHQ-PC014 | Yes | 2 days ago | Normal\nHQ-PC022 | Yes | 31 days ago | Laptop, powered off in a drawer since the last site visit\nHQ-PC031 | No | Never | Found by Active Directory discovery, no client yet\nHQ-PC040 | Yes | 3 days ago | Runs a portable CAD tool that is not in the installed programs list\nHQ-SRV01 | Yes | 1 day ago | File server, must not get the VPN client",
      },
      {
        id: "plan",
        title: "Rollout plan draft",
        kind: "note",
        body:
          "1. Deploy the VPN client as Required to All Systems tonight.\n2. Show leadership last month's installed programs numbers.\n3. Turn on BitLocker remediation for every laptop at once.\n4. Move every management workload to Intune this week.",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Match each job in the HQ1 site to the site system role that does it.",
        columns: ["Role"],
        rows: [
          { id: "policy", label: "Clients get policy and send their data here", cells: [{ id: "policy-r", column: "Role" }] },
          { id: "files", label: "Stores the files clients download for a deployment", cells: [{ id: "files-r", column: "Role" }] },
          { id: "updates", label: "Connects to WSUS for software updates", cells: [{ id: "updates-r", column: "Role" }] },
        ],
        options: [
          { id: "mp", label: "Management point" },
          { id: "dp", label: "Distribution point" },
          { id: "sup", label: "Software update point" },
          { id: "client", label: "Client (CcmExec)" },
        ],
        answer: { "policy-r": "mp", "files-r": "dp", "updates-r": "sup" },
        explanation:
          "Lesson 1: the management point gives clients policy and receives their data, the distribution point stores deployment files, and the software update point connects to WSUS. The client is the agent on each device, not a site system role.",
      },
      {
        id: "gaps",
        kind: "table",
        lesson: 3,
        prompt: "The first report has gaps. Choose the right fix for each device.",
        columns: ["Fix"],
        rows: [
          { id: "pc022", label: "HQ-PC022: last inventory 31 days ago, laptop powered off", cells: [{ id: "pc022-f", column: "Fix" }] },
          { id: "pc031", label: "HQ-PC031: found by discovery, never inventoried", cells: [{ id: "pc031-f", column: "Fix" }] },
          { id: "pc040", label: "HQ-PC040: portable CAD tool missing from the installed programs list", cells: [{ id: "pc040-f", column: "Fix" }] },
        ],
        options: [
          { id: "poweron", label: "Power it on, then run the Hardware Inventory Cycle on the client" },
          { id: "client", label: "Install the Configuration Manager client; discovery alone gives no inventory" },
          { id: "swinv", label: "Use software inventory for the folder where the tool lives" },
          { id: "default", label: "Edit the default client settings for every device" },
        ],
        answer: { "pc022-f": "poweron", "pc031-f": "client", "pc040-f": "swinv" },
        explanation:
          "Lesson 3: inventory is a snapshot and comes only from working clients that are on. Discovery finds a device but only the client reports. The installed programs list shows programs with an uninstall entry, so portable apps need software inventory, which scans files.",
      },
      {
        id: "collection",
        kind: "single",
        lesson: 4,
        prompt: "Priya wants the VPN client on every PC but not the servers. How do you build the target?",
        options: [
          { id: "a", label: "Create a device collection named All Workstations, limited to All Systems, with a query rule on the operating system name, so devices join and leave on their own." },
          { id: "b", label: "Deploy to All Systems and let the servers skip it." },
          { id: "c", label: "Create a user collection and add each person who needs the VPN." },
          { id: "d", label: "Create a collection with direct rules naming each of the 300 PCs." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a query rule keeps membership current, the limiting collection bounds the members, and the VPN client belongs to the machine, so use a device collection. Deploying a Required application to All Systems also hits servers and the site server, and direct rules go stale within a month.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the VPN client rollout in the right order.",
        items: [
          { id: "widen", label: "Widen the deployment to All Workstations" },
          { id: "distribute", label: "Distribute the content to the distribution point" },
          { id: "create", label: "Create the application with an MSI deployment type and a detection method" },
          { id: "monitor", label: "Check Monitoring, Deployments for successes and failures" },
          { id: "pilot", label: "Deploy it as Required to a small pilot collection" },
        ],
        answer: ["create", "distribute", "pilot", "monitor", "widen"],
        explanation:
          "Lesson 2: create the application with detection, get the content onto a distribution point before deploying, test on a small collection first, read the Deployments view, then widen. Deploying before content arrives gives \"content not available\" errors.",
      },
      {
        id: "vpn",
        kind: "multi",
        lesson: 2,
        prompt: "Select every statement that is true for deploying the VPN client.",
        options: [
          { id: "a", label: "The detection method lets the client check whether the software is already installed, so it does not reinstall it." },
          { id: "b", label: "Required means the client installs it at the deadline whether or not the user asks." },
          { id: "c", label: "Content must be on a distribution point before the deployment can succeed." },
          { id: "d", label: "For an MSI, the product code can be used to build the detection method." },
          { id: "e", label: "Available means the client installs it at the deadline without asking." },
          { id: "f", label: "A package and program is the better choice for new work because it has detection built in." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: applications have detection methods and deployment types, Required installs at the deadline, Available waits for the user in Software Center, and the package and program model is older and has no detection.",
      },
      {
        id: "bitlocker",
        kind: "multi",
        lesson: 5,
        prompt: "Priya wants proof that laptops are encrypted. Select every step that is part of a sound compliance check.",
        options: [
          { id: "a", label: "Create a configuration item with a script setting that returns True when BitLocker protection is on." },
          { id: "b", label: "Add a compliance rule saying the result must equal True." },
          { id: "c", label: "Put the item in a configuration baseline and deploy it to All Workstations on a daily schedule." },
          { id: "d", label: "Read the results per device and report the non-compliant ones for follow-up." },
          { id: "e", label: "Turn on remediation for every laptop at once, without a pilot." },
          { id: "f", label: "Report \"Compliant\" as proof that the laptops are fully secure." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: a configuration item holds one rule, a baseline groups items and is deployed to a collection with a schedule, and the results are the evidence. Remediation changes machines so test it on a pilot first, and Compliant only means the baseline's rules passed.",
      },
      {
        id: "comanage",
        kind: "table",
        lesson: 6,
        prompt: "Priya asks about Intune. Match each need to the right co-management setting.",
        columns: ["Setting"],
        rows: [
          { id: "pilot", label: "Try compliance policies in Intune on 20 test devices only", cells: [{ id: "pilot-s", column: "Setting" }] },
          { id: "attach", label: "See Configuration Manager devices in the Intune admin center without enrolling them", cells: [{ id: "attach-s", column: "Setting" }] },
          { id: "apps", label: "Keep software distribution where it is until the pilot is clean", cells: [{ id: "apps-s", column: "Setting" }] },
        ],
        options: [
          { id: "pilotintune", label: "Pilot Intune for that workload" },
          { id: "tenant", label: "Tenant attach" },
          { id: "cm", label: "Leave the workload with Configuration Manager" },
          { id: "intune", label: "Move the workload to Intune for everyone" },
        ],
        answer: { "pilot-s": "pilotintune", "attach-s": "tenant", "apps-s": "cm" },
        explanation:
          "Lesson 6: Pilot Intune gives one workload to Intune for a pilot collection only, tenant attach uploads devices to the Intune admin center without enrolling them, and a workload stays with Configuration Manager until you move it. Move one workload at a time, not everything on day one.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "disaster-recovery",
    slug: "recover-from-a-failed-server",
    ticket: {
      id: "INC-2042",
      title: "Recover From a Failed Server",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "HQ-APP01's system drive died overnight. Rebuild it from backup within our 4-hour recovery target, and write it up so anyone on the team could do it again.",
      requirements: [
        "Use the evidence on this page: Priya's targets, the backup listing and the recovery notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "targets",
        title: "Recovery targets from Priya",
        kind: "note",
        body:
          "Service: HQ-APP01 (order application), IP 192.168.10.20, joined to the domain\nRTO: 4 hours\nRPO: 24 hours\nThe failure was found at 06:10. Approval to start recovery arrived at 06:40.\nThe data drives (D: and E:) are healthy; only the system drive died.",
      },
      {
        id: "versions",
        title: "wbadmin get versions -backupTarget:F:",
        kind: "log",
        body:
          "Backup time: 12/17/2026 21:00\nBackup target: Fixed Disk labeled F:\nVersion identifier: 12/17/2026-21:00\nCan Recover: Volume(s), Bare Metal Recovery, System State, Application(s)\n\nBackup time: 12/18/2026 21:00\nBackup target: Fixed Disk labeled F:\nVersion identifier: 12/18/2026-21:00\nCan Recover: Volume(s), Bare Metal Recovery, System State, Application(s)",
      },
      {
        id: "plan",
        title: "Recovery order from the DR plan",
        kind: "table",
        body:
          "Service | Depends on\nFirewall and internet link | none\nHQ-DC01 (AD and DNS) | network\nHQ-FS01 (file server) | HQ-DC01\nHQ-APP01 (order application) | HQ-DC01, HQ-DB01\nHQ-DB01 (database) | HQ-DC01",
      },
    ],
    parts: [
      {
        id: "rpo-rto",
        kind: "single",
        lesson: 1,
        prompt:
          "The last good backup is 12/18 at 21:00 and the failure was found at 06:10 on 12/19. Does the backup meet the RPO, and when must service be back to meet the RTO?",
        options: [
          { id: "a", label: "The data is about 9 hours old, inside the 24-hour RPO. The RTO clock started at the failure, so service must be back by about 10:10 (4 hours after 06:10)." },
          { id: "b", label: "The backup is 9 hours old, which fails a 24-hour RPO. The RTO clock starts only when approval arrives at 06:40." },
          { id: "c", label: "RPO and RTO are the same number, so the backup must be restored by 21:00 tonight." },
          { id: "d", label: "The RTO only counts the restore time, so detection and approval do not use up any of the 4 hours." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the RPO is how much data loss is acceptable, and the gap from the last backup to the failure is the real exposure (9 hours here, within 24). The RTO clock covers everything, including finding the problem and waiting for approval, so it started at the failure.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put these services in the order the DR plan should recover them.",
        items: [
          { id: "app", label: "HQ-APP01 (order application)" },
          { id: "net", label: "Firewall and internet link" },
          { id: "db", label: "HQ-DB01 (database)" },
          { id: "dc", label: "HQ-DC01 (Active Directory and DNS)" },
        ],
        answer: ["net", "dc", "db", "app"],
        explanation:
          "Lesson 2: recover in dependency order. The network comes first, then Active Directory and DNS, then the database, then the application that uses them. An application restored before the domain controller cannot authenticate anyone.",
      },
      {
        id: "backup-type",
        kind: "single",
        lesson: 3,
        prompt:
          "The system drive is gone and nothing boots. Which backup do you restore from, and where do you start the restore?",
        options: [
          { id: "a", label: "The 12/18 bare metal recovery backup (version 12/18/2026-21:00), booting HQ-APP01 from the Windows Server installation media into the recovery environment." },
          { id: "b", label: "A data-volume-only backup, because the system drive can be rebuilt from the application's installer." },
          { id: "c", label: "The 12/17 backup, because older backups are always safer than the latest one." },
          { id: "d", label: "Install Windows normally, then run wbadmin start sysrecovery from the new desktop." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a bare-metal backup includes the boot and system volumes and the critical volumes. You restore it by booting from the installation media, choosing Repair your computer, then System Image Recovery. The latest good version gives the shortest data loss.",
      },
      {
        id: "restore-options",
        kind: "single",
        lesson: 3,
        prompt:
          "D: and E: hold data that is healthy and not in the backup's last 9 hours of changes. Which restore choice protects them?",
        options: [
          { id: "a", label: "Restore only the system and critical volumes, and do not tick Format and repartition disks (no -recreateDisks), so the data drives are left alone." },
          { id: "b", label: "Restore all volumes with -recreateDisks, because it keeps the data drives and only repartitions the system drive." },
          { id: "c", label: "Pull the data drives out and let the restore wipe whatever disks remain." },
          { id: "d", label: "Restore onto a smaller replacement system drive to save space; the wizard shrinks the image to fit." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: -recreateDisks repartitions the disks to match the originals and erases them, so pointing it at the wrong disk wipes data you wanted to keep. The target disk must also be at least as large as the original.",
      },
      {
        id: "verify",
        kind: "multi",
        lesson: 3,
        prompt:
          "The restore finished and HQ-APP01 booted. Select the checks to do before handing the server back.",
        options: [
          { id: "name", label: "Confirm the name is HQ-APP01 and the IP address is 192.168.10.20" },
          { id: "channel", label: "Run Test-ComputerSecureChannel -Verbose to confirm the domain trust works" },
          { id: "services", label: "Check that the automatic services are running and open the application" },
          { id: "done", label: "Close the incident, because the wizard said the restore succeeded" },
          { id: "dsrm", label: "Reboot into Directory Services Restore Mode, because every restored server needs it" },
        ],
        answer: ["name", "channel", "services"],
        explanation:
          "Lesson 3: verify the name, the IP address, the domain join and the services before you hand the server back. DSRM is for restoring a domain controller, not an ordinary application server, and a finished wizard does not prove the service works.",
      },
      {
        id: "runbook",
        kind: "multi",
        lesson: 4,
        prompt:
          "Priya wants the recovery written into a runbook. Select what a good runbook for this rebuild contains.",
        options: [
          { id: "numbered", label: "Numbered steps with exact commands, names and addresses, such as wbadmin get versions -backupTarget:F:" },
          { id: "needs", label: "What you need before starting: install media, the backup disk F: and where the local admin password is kept" },
          { id: "verify", label: "How to verify success and who to tell when it is done" },
          { id: "stop", label: "A decision point and a stop rule, such as: if the version list is empty, stop and call the backup owner" },
          { id: "short", label: "A single line, 'Restore the backup', because the engineer already knows the system" },
          { id: "local", label: "Its only copy stored on HQ-APP01's own system drive" },
        ],
        answer: ["numbered", "needs", "verify", "stop"],
        explanation:
          "Lesson 4: a runbook states what you need, numbered steps with exact commands, decision and stop points, how to verify and who to tell. 'Restore the backup' is not a step, and a runbook kept only on the failed server cannot be read when you need it.",
      },
      {
        id: "dr-test",
        kind: "single",
        lesson: 5,
        prompt:
          "Priya asks how you will prove the 4-hour target is real before the next failure. What is the right test?",
        options: [
          { id: "a", label: "Restore a test copy of HQ-APP01 to a virtual machine on an isolated network, time each step, record the result and update the runbook." },
          { id: "b", label: "Check that last night's backup job reported success. That proves the restore works." },
          { id: "c", label: "Restore the test copy on the live network so the real users can try it." },
          { id: "d", label: "Run one test and never repeat it, because the environment does not change." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: only an actual restore, timed and recorded, shows whether you meet the RTO. Test in an isolated network so the copy cannot clash with the live server's name or IP address, and fix and retest after each result.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "endpoint-detection-and-response",
    slug: "investigate-a-malware-alert",
    ticket: {
      id: "INC-2056",
      title: "Investigate a Malware Alert",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "Endpoint protection flagged suspicious PowerShell on SHIP-PC04, a shipping-desk laptop. Confirm whether the alert is real, contain the laptop, find how the attacker stays on it and clean it up before it goes back to Sam.",
      requirements: [
        "Use the evidence on this page: the alert, the process tree, the persistence findings and the change record.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "EDR alert on SHIP-PC04",
        kind: "table",
        body:
          "Field | Value\nDevice | SHIP-PC04 (laptop, shipping desk)\nUser | CONTOSO\\sam.ortiz (standard user)\nTime | 19 Dec, 09:41\nSeverity | High\nDetection source | Behaviour: suspicious script launched by an Office program\nProcess | powershell.exe -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoA...\nSeen on other devices | No, this device only\nChange records for SHIP-PC04 | None open",
      },
      {
        id: "tree",
        title: "Process tree from the alert",
        kind: "log",
        body:
          "explorer.exe\n  winword.exe  (Invoice_4471.docx, opened from Downloads)\n    powershell.exe  -nop -w hidden -enc SQBFAFgA...\n      cmd.exe  /c C:\\Users\\sam.ortiz\\AppData\\Local\\Temp\\upd.exe\n        upd.exe  -> outbound connection to 198.51.100.77:443 (first time seen)",
      },
      {
        id: "persist",
        title: "Autostart check run on SHIP-PC04",
        kind: "log",
        body:
          "Run key HKCU\\...\\Run\n  OneDriveSync = C:\\Users\\sam.ortiz\\AppData\\Local\\Temp\\upd.exe\nRun key HKLM\\...\\Run\n  SecurityHealth = C:\\Windows\\System32\\SecurityHealthSystray.exe\nScheduled tasks (not under \\Microsoft)\n  \\BackupCheck   powershell.exe -w hidden -File C:\\ProgramData\\bc.ps1   (created 19 Dec 09:43, event 4698)\n  \\Adobe Acrobat Update Task   C:\\Program Files (x86)\\Adobe\\...\\armsvc.exe\nServices outside Windows and Program Files folders\n  none (no event 7045 today)",
      },
    ],
    parts: [
      {
        id: "verdict",
        kind: "single",
        lesson: 1,
        prompt: "Read the alert. What is the right call?",
        options: [
          { id: "a", label: "False positive: powershell.exe is a normal Windows program, so close the alert." },
          { id: "b", label: "True positive: an encoded, hidden PowerShell command launched by a Word document on one device, with no change record to explain it." },
          { id: "c", label: "Unclear: wait for the same alert on a second device before doing anything." },
          { id: "d", label: "False positive, because the user is a standard user and not an administrator." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: judge the command line and the context, not the program name. -enc with a hidden window, started by an Office program, with no change record and no other device showing it, is a real attack. Waiting for a second device lets it spread.",
      },
      {
        id: "entry",
        kind: "single",
        lesson: 2,
        prompt: "Walk the process tree from the top. Which link shows how the attack began?",
        options: [
          { id: "a", label: "explorer.exe starting winword.exe, because Explorer is the parent." },
          { id: "b", label: "cmd.exe running a file, because command prompts are always malicious." },
          { id: "c", label: "winword.exe starting powershell.exe, then a program in the user's Temp folder calling out to the internet." },
          { id: "d", label: "upd.exe, alone, because only the last process matters." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: Office programs rarely start shells, and a program run from AppData\\Local\\Temp that connects to an unknown address is a strong sign of compromise. Explorer opening Word is normal, and you must look at the parent, not only the last process.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 3,
        prompt: "The alert is real. Put the first four actions in the right order.",
        items: [
          { id: "creds", label: "Reset Sam's password and revoke their sessions" },
          { id: "isolate", label: "Fully isolate SHIP-PC04 in the EDR console" },
          { id: "tell", label: "Record the time and tell Sam, the service desk and incident response" },
          { id: "package", label: "Collect an investigation package from the device" },
        ],
        answer: ["isolate", "package", "creds", "tell"],
        explanation:
          "Lesson 3: contain first. Isolation takes seconds and keeps the device reachable for you, so evidence can be collected while it is cut off. Isolating the laptop does not protect the account, so reset the credentials, then record and tell the people involved.",
      },
      {
        id: "powerdown",
        kind: "single",
        lesson: 3,
        prompt: "Sam asks whether to just switch the laptop off. What do you say?",
        options: [
          { id: "a", label: "Yes, power it off now; that is the safest way to stop everything." },
          { id: "b", label: "No. Keep it on but isolated, because memory holds evidence such as running processes and connections that vanishes at power-off." },
          { id: "c", label: "Yes, then reimage it straight away so no evidence is left on it." },
          { id: "d", label: "No. Leave it on the normal network so you can watch what it does." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: cutting the network is usually better than cutting the power. Powering off loses memory evidence, and leaving the laptop on the network lets the malware reach file shares and other computers.",
      },
      {
        id: "persistence",
        kind: "multi",
        lesson: 4,
        prompt: "Which entries in the autostart check are the attacker's persistence? Select all that apply.",
        options: [
          { id: "run", label: "HKCU Run key OneDriveSync pointing to upd.exe in Temp" },
          { id: "task", label: "Scheduled task \\BackupCheck running a hidden PowerShell script from C:\\ProgramData" },
          { id: "health", label: "HKLM Run key SecurityHealth" },
          { id: "adobe", label: "Scheduled task \\Adobe Acrobat Update Task" },
          { id: "svc", label: "A new service installed today (event 7045)" },
        ],
        answer: ["run", "task"],
        explanation:
          "Lesson 4: look for names that imitate real ones, programs in user-writable folders and entries created around the time of the alert. OneDriveSync is not a real OneDrive path, and BackupCheck was created at 09:43 (event 4698). The other entries run from Windows or Program Files, and no service was installed.",
      },
      {
        id: "cleanup",
        kind: "order",
        lesson: 5,
        prompt: "Put the clean-up in the right order, after recording what you found.",
        items: [
          { id: "scan", label: "Update signatures and run a full Defender scan" },
          { id: "files", label: "Delete upd.exe, bc.ps1 and the dropped document" },
          { id: "persist", label: "Remove the Run key and the BackupCheck task" },
          { id: "stop", label: "Stop the malicious processes" },
        ],
        answer: ["persist", "stop", "files", "scan"],
        explanation:
          "Lesson 5: remove the persistence, stop the processes, delete the files, then scan. Deleting the file but leaving the Run key or task lets the malware return at the next sign-in.",
      },
      {
        id: "release",
        kind: "multi",
        lesson: 5,
        prompt: "Before you release SHIP-PC04 from isolation, which checks must pass? Select all that apply.",
        options: [
          { id: "clean", label: "A full scan finds nothing and Get-MpThreat lists nothing active" },
          { id: "autostart", label: "No malicious persistence entries remain, and no new EDR alerts appear" },
          { id: "hunt", label: "A search of other devices for upd.exe's hash and the same command line found no match, or those devices are handled" },
          { id: "av", label: "Antivirus said \"clean\" once, so no other checks are needed" },
          { id: "keep", label: "Sam's password stays as it was, because it was not in the alert" },
        ],
        answer: ["clean", "autostart", "hunt"],
        explanation:
          "Lesson 5: confirm no malicious processes, no persistence, a clean scan and no new alerts, and search other devices for the same indicators. One \"clean\" result is not enough, and credentials typed on the device must be reset. If you cannot be sure you found everything, rebuild the laptop from a clean image instead.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "powershell-engineering",
    slug: "publish-a-jea-endpoint-for-the-help-desk",
    ticket: {
      id: "REQ-2101",
      title: "Publish a JEA Endpoint for the Help Desk",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The help desk needs to reset passwords, unlock accounts and restart the print spooler on the file and print server, without being administrators. Build the safe way to hand them exactly those three tasks, and show me how you will prove it works before anyone uses it.",
      requirements: [
        "Use the evidence on this page: Priya's note, the draft role file a colleague started and the list of jobs the help desk and the server team want to run.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Help desk and SRV01\n\nHi,\nThe help desk keeps asking me to make people domain admins so they can unlock accounts and reset passwords. I will not do that. They also restart the print spooler on SRV01 several times a week. Whatever you build, I want to know afterwards who did what, and I want it tested as a help desk user, not as you.\nThanks, Priya",
      },
      {
        id: "draft",
        title: "Draft role file (HelpDesk.psrc)",
        kind: "log",
        body:
          "@{\n    VisibleCmdlets = 'Restart-Service', 'Unlock-ADAccount', 'Set-ADAccountPassword'\n    VisibleExternalCommands = 'C:\\Windows\\System32\\cmd.exe'\n    VisibleFunctions = 'Invoke-Expression'\n}\n\nNote from the colleague: \"cmd.exe and Invoke-Expression are there because the help desk always asks for 'just one more thing'.\"",
      },
      {
        id: "jobs",
        title: "Jobs on the list",
        kind: "table",
        body:
          "Job | Runs where | Needs\nNightly disk report | Scheduled task on SRV01, 02:00 | Read access to file servers in the domain only\nTicket sync | Scheduled task on SRV01, hourly | An API key for the vendor's ticketing service\nHelp desk spooler restart | JEA endpoint on SRV01 | Restart one service for a non-admin user",
      },
    ],
    parts: [
      {
        id: "function",
        kind: "multi",
        lesson: 1,
        prompt:
          "The team will wrap the spooler restart in a function other people run. Which choices make it behave like a proper advanced function? Pick all that apply.",
        options: [
          { id: "a", label: "Add [CmdletBinding(SupportsShouldProcess)] and wrap the restart in if ($PSCmdlet.ShouldProcess($env:COMPUTERNAME, 'Restart Spooler')) so -WhatIf works." },
          { id: "b", label: "Validate parameters with attributes such as [ValidateNotNullOrEmpty()] so bad input is rejected before any change is made." },
          { id: "c", label: "Print the result with Write-Host so the help desk can read it on screen." },
          { id: "d", label: "Return an object made with [pscustomobject] and let the caller decide how to format it." },
          { id: "e", label: "Leave out -ErrorAction Stop so errors are quietly skipped and the function always finishes." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 1: [CmdletBinding()] with SupportsShouldProcess gives -WhatIf and -Confirm, validation attributes reject bad input early, and returning objects keeps the output usable in the pipeline. Write-Host cannot be piped or saved, and without -ErrorAction Stop a catch block never runs for a non-terminating error.",
      },
      {
        id: "module",
        kind: "single",
        lesson: 2,
        prompt:
          "The function and two helpers go into a module called HelpDeskTools so the server team can install it. How should the manifest export commands?",
        options: [
          { id: "a", label: "List only the public function in FunctionsToExport and keep the helpers private." },
          { id: "b", label: "Set FunctionsToExport to '*' so every function in the file is available to callers." },
          { id: "c", label: "Leave the manifest out. A .psm1 file alone is enough to be versioned and published." },
          { id: "d", label: "Copy the function into each script that needs it, so no module is needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: export only what callers need by naming it in FunctionsToExport, and avoid '*' so private helpers do not become part of the public interface. The manifest (.psd1) is what carries the version, author and exports.",
      },
      {
        id: "pester",
        kind: "single",
        lesson: 3,
        prompt:
          "You write a Pester test that proves the restart function does nothing under -WhatIf. Which test is correct and safe to run on a build machine?",
        options: [
          { id: "a", label: "Mock Restart-Service {}, run the function with -WhatIf, then check Should -Invoke Restart-Service -Times 0." },
          { id: "b", label: "Run the function with -WhatIf against the real Spooler service and check that the service is still running." },
          { id: "c", label: "Run PSScriptAnalyzer and treat a clean report as proof that -WhatIf works." },
          { id: "d", label: "Mock Restart-Service {}, run the function without -WhatIf, then check Should -Invoke Restart-Service -Times 1." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a mock replaces the real command so the test proves the function's logic without touching the machine, and Should -Invoke -Times 0 shows the change was never attempted. PSScriptAnalyzer only reads the code; it does not run it.",
      },
      {
        id: "identity",
        kind: "table",
        lesson: 4,
        prompt:
          "Two of the unattended jobs on the list need an identity. Pick the right way to give each one its credential.",
        columns: ["Credential method"],
        rows: [
          { id: "disk", label: "Nightly disk report (needs only Windows rights on domain servers)", cells: [{ id: "disk-method", column: "Credential method" }] },
          { id: "tickets", label: "Ticket sync (needs the vendor's API key)", cells: [{ id: "tickets-method", column: "Credential method" }] },
        ],
        options: [
          { id: "gmsa", label: "Run as a gMSA, whose password the domain rotates" },
          { id: "vault", label: "Store the key in a SecretManagement vault and fetch it when needed" },
          { id: "script", label: "Put the password or key in the script" },
          { id: "admin", label: "Run as a named administrator's account and password" },
        ],
        answer: { "disk-method": "gmsa", "tickets-method": "vault" },
        explanation:
          "Lesson 4: for a job that only needs Windows rights, a gMSA is best because nobody knows its password, so nobody can leak it. A job that needs an outside secret should fetch it from a vault at the moment it is needed. Passwords in scripts, and named administrators whose passwords expire and break jobs, are the common mistakes.",
      },
      {
        id: "role",
        kind: "multi",
        lesson: 5,
        prompt:
          "Priya's draft role file is not safe. Which entries belong in the finished role capability file for the help desk? Pick all that apply.",
        options: [
          { id: "a", label: "Restart-Service, with its Name parameter restricted by ValidateSet to Spooler." },
          { id: "b", label: "Unlock-ADAccount." },
          { id: "c", label: "Set-ADAccountPassword, limited to the Identity, NewPassword and Reset parameters." },
          { id: "d", label: "cmd.exe, so the help desk can run anything else they need." },
          { id: "e", label: "Invoke-Expression, so the help desk can run their own one-liners." },
          { id: "f", label: "Restart-Service with no parameter limits, because the help desk is trusted." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: restrict at the parameter level and expose only the three tasks that were asked for. Invoke-Expression, Start-Process, shells such as cmd.exe or powershell.exe and unrestricted cmdlets turn the endpoint back into full administrator access.",
      },
      {
        id: "build",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to publish and prove the endpoint in the right order.",
        items: [
          { id: "register", label: "Register the endpoint with Register-PSSessionConfiguration -Name HelpDesk -Path .\\HelpDesk.pssc" },
          { id: "test", label: "Check what the help desk user can run with Get-PSSessionCapability, then connect as that user with Enter-PSSession -ConfigurationName HelpDesk" },
          { id: "psrc", label: "Create the role capability file (.psrc) in a RoleCapabilities folder inside a module folder, and edit it to list the allowed commands" },
          { id: "pssc", label: "Create the session configuration file (.pssc) with New-PSSessionConfigurationFile, mapping the help desk group to the role and turning on a transcript directory" },
        ],
        answer: ["psrc", "pssc", "register", "test"],
        explanation:
          "Lesson 5: the role capability file defines what is allowed, the session configuration file says who gets which role and how the session runs, registering makes the endpoint exist, and last you test as the help desk user so you know it works for them and not only for you.",
      },
      {
        id: "runas",
        kind: "single",
        lesson: 5,
        prompt:
          "Priya wants to know afterwards who did what. How should the session configuration be set up so that a password reset by a help desk member can be traced to that person?",
        options: [
          { id: "a", label: "Run the endpoint as a virtual account and set a TranscriptDirectory, so each session is recorded and actions are logged under the user's real name." },
          { id: "b", label: "Make every help desk member a local administrator on SRV01 so they use their own accounts directly." },
          { id: "c", label: "Share one administrator account with the help desk and keep the password in the team wiki." },
          { id: "d", label: "Use language mode FullLanguage so the help desk can write their own logging." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a virtual account gives the session temporary privileges the user never sees, the user needs no admin rights of their own, and transcripts plus logging record each session. Use a gMSA as the run-as identity only when the task has to reach other machines or Active Directory.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "virtualization-fundamentals",
    slug: "plan-a-move-to-virtual-servers",
    ticket: {
      id: "REQ-2036",
      title: "Plan a Move to Virtual Servers",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "We run five aging physical servers. Plan how to move them onto one virtualization host: the hypervisor, the host size, the virtual networks, the virtual disks and the checkpoint policy.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server inventory, the test host's systeminfo output and the storage notes.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Server consolidation\n\nHi,\nThe five servers in the comms cupboard are out of warranty and the cupboard is too hot. I want them on one virtualization host with no new problems. Two rules from me: keep 30% of the host's memory free after the virtual machines and the host's own needs, and nothing that matters may rely on a checkpoint as its backup. Our branch admin also wants a VirtualBox copy on his laptop to practise on.\nThanks, Priya",
      },
      {
        id: "inventory",
        title: "Server inventory (measured peak use, including month end)",
        kind: "table",
        body:
          "Server | Role | Peak RAM in use | Disk data\nHQ-DC01 | Domain controller | 4 GB | 60 GB\nHQ-FS01 | File server | 8 GB | 1.5 TB\nHQ-APP02 | Line-of-business app | 16 GB | 200 GB\nHQ-SQL01 | Database server | 32 GB | 600 GB\nHQ-PRINT01 | Print server | 4 GB | 40 GB\nTotal | | 64 GB | 2.4 TB\n\nThe host's own Windows needs about 4 GB.",
      },
      {
        id: "systeminfo",
        title: "systeminfo on the new host (before the Hyper-V role starts)",
        kind: "log",
        body:
          "PS> systeminfo | Select-String -Context 0,4 \"Hyper-V\"\n\nHyper-V Requirements:      VM Monitor Mode Extensions: Yes\n                           Virtualization Enabled In Firmware: No\n                           Second Level Address Translation: Yes\n                           Data Execution Prevention Available: Yes",
      },
      {
        id: "storage",
        title: "Storage notes for the new host",
        kind: "note",
        body:
          "Volume C: (operating system, 200 GB mirror)\nVolume D: (VM files, 6 TB mirror, 6 TB free)\nPlanned maximum sizes of virtual disks: 6.5 TB in total.\nFour identical test servers will be built from one prepared parent image.",
      },
    ],
    parts: [
      {
        id: "hypervisor-types",
        kind: "table",
        lesson: 1,
        prompt: "Fill in the table: which type of hypervisor fits each of these jobs?",
        columns: ["Hypervisor type"],
        rows: [
          { id: "prod", label: "The production host in the server room (Hyper-V on server hardware)", cells: [{ id: "prod-type", column: "Hypervisor type" }] },
          { id: "lab", label: "The branch admin's practice copy of VirtualBox on his laptop", cells: [{ id: "lab-type", column: "Hypervisor type" }] },
          { id: "esxi", label: "A VMware ESXi host installed directly on the hardware", cells: [{ id: "esxi-type", column: "Hypervisor type" }] },
        ],
        options: [
          { id: "type1", label: "Type 1 (bare-metal)" },
          { id: "type2", label: "Type 2 (hosted)" },
          { id: "neither", label: "Neither" },
        ],
        answer: { "prod-type": "type1", "lab-type": "type2", "esxi-type": "type1" },
        explanation:
          "Lesson 1: a Type 1 hypervisor runs directly on the hardware and suits production servers. Hyper-V counts as Type 1 because the hypervisor starts first and the Windows you installed becomes a management partition on top of it. VirtualBox is a Type 2 hypervisor: an application inside a normal operating system, fine for a lab.",
      },
      {
        id: "firmware",
        kind: "single",
        lesson: 1,
        prompt: "The Hyper-V role will not start on the new host. Reading the systeminfo output, what is the cause and the fix?",
        options: [
          { id: "a", label: "Virtualization is disabled in the firmware. Turn on Intel VT-x or AMD-V in the UEFI settings and restart." },
          { id: "b", label: "The CPU has no second level address translation, so the CPU must be replaced." },
          { id: "c", label: "Data Execution Prevention is missing, so reinstall Windows." },
          { id: "d", label: "Hyper-V needs a Type 2 hypervisor installed first." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Hyper-V needs hardware virtualization (VT-x or AMD-V) and SLAT, and the feature must be turned on in the firmware. SLAT and DEP are both reported as Yes here; only \"Virtualization Enabled In Firmware\" is No.",
      },
      {
        id: "host-ram",
        kind: "single",
        lesson: 2,
        prompt:
          "Priya's rule: after the five VMs and the host's own 4 GB, 30% of the host's memory must stay free. What is the smallest physical RAM that meets the rule?",
        options: [
          { id: "a", label: "64 GB" },
          { id: "b", label: "96 GB" },
          { id: "c", label: "128 GB" },
          { id: "d", label: "192 GB" },
        ],
        answer: "c",
        explanation:
          "Lesson 2: the VMs need 64 GB and the host 4 GB, so 68 GB must fit in the 70% of RAM that may be used. 96 GB gives 67.2 GB, which just misses; 128 GB gives 89.6 GB, which fits. Sizing starts from measured peak use, and the host's own needs and the headroom both count.",
      },
      {
        id: "sizing",
        kind: "multi",
        lesson: 2,
        prompt: "Select every sizing decision that follows the lessons.",
        options: [
          { id: "a", label: "Size each VM from its measured peak use, including month end, not from the old server's hardware." },
          { id: "b", label: "Give HQ-SQL01 a fixed amount of memory, because database servers can work better with it." },
          { id: "c", label: "Give every VM the maximum number of vCPUs just in case." },
          { id: "d", label: "Create the VMs as Generation 2 when the guests are 64-bit Windows Server 2012 or later." },
          { id: "e", label: "Assume the guests need no separate Windows licence checks because they share one host." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 2: size from measurement, keep fixed memory for workloads such as databases that prefer it, and choose Generation 2 for modern 64-bit guests (the generation cannot be changed later). Extra vCPUs can make a VM slower, and licensing applies to every guest, so check Microsoft's current licensing terms.",
      },
      {
        id: "switches",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the table: which virtual switch type does each need call for?",
        columns: ["Switch type"],
        rows: [
          { id: "lan", label: "The servers' LAN traffic: staff computers must reach them and they must reach the network", cells: [{ id: "lan-switch", column: "Switch type" }] },
          { id: "mgmt", label: "A management network that only the host and the VMs can use, with no outside access", cells: [{ id: "mgmt-switch", column: "Switch type" }] },
          { id: "test", label: "An isolated test network where even the host cannot reach the VMs", cells: [{ id: "test-switch", column: "Switch type" }] },
        ],
        options: [
          { id: "external", label: "External" },
          { id: "internal", label: "Internal" },
          { id: "private", label: "Private" },
        ],
        answer: { "lan-switch": "external", "mgmt-switch": "internal", "test-switch": "private" },
        explanation:
          "Lesson 3: an external switch is bound to a physical adapter and reaches the real network. An internal switch connects the VMs and the host but not the outside. A private switch connects only the VMs on it, so the host cannot reach it either.",
      },
      {
        id: "management-os",
        kind: "single",
        lesson: 3,
        prompt:
          "You will create the external switch from a remote session over the host's only network adapter. Which setting avoids locking you out?",
        options: [
          { id: "a", label: "Allow the management operating system to share the switch (-AllowManagementOS $true)." },
          { id: "b", label: "Clear the management operating system option so the host stays off the VM network." },
          { id: "c", label: "Create a private switch instead, so the host's adapter is untouched." },
          { id: "d", label: "Give two VMs the same static IP address so one of them always answers." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: if the host loses its virtual adapter on the switch, it loses network access through that adapter, which locks you out of a remote host. Sharing the switch with the management operating system keeps the connection.",
      },
      {
        id: "disk-types",
        kind: "table",
        lesson: 4,
        prompt: "Fill in the table: which virtual disk type fits each case?",
        columns: ["Disk type"],
        rows: [
          { id: "sql", label: "HQ-SQL01 data disk: predictable performance, space reserved up front", cells: [{ id: "sql-disk", column: "Disk type" }] },
          { id: "dc", label: "HQ-DC01 system disk: small and slow-growing, save space for now", cells: [{ id: "dc-disk", column: "Disk type" }] },
          { id: "tests", label: "Four identical test servers built from one prepared parent image", cells: [{ id: "tests-disk", column: "Disk type" }] },
        ],
        options: [
          { id: "fixed", label: "Fixed size" },
          { id: "dynamic", label: "Dynamically expanding" },
          { id: "differencing", label: "Differencing" },
        ],
        answer: { "sql-disk": "fixed", "dc-disk": "dynamic", "tests-disk": "differencing" },
        explanation:
          "Lesson 4: a fixed disk allocates all its space at creation, so it is predictable. A dynamically expanding disk starts small and grows. A differencing disk stores only changes from a parent, so several VMs share one parent image, and the parent must be treated as read-only.",
      },
      {
        id: "storage-risk",
        kind: "multi",
        lesson: 4,
        prompt:
          "Volume D: has 6 TB free and the planned maximums of the virtual disks add up to 6.5 TB. Select every statement that is true.",
        options: [
          { id: "a", label: "Thin provisioning promises more space than is allocated, so the dynamic disks could fill D: and pause every VM stored there." },
          { id: "b", label: "Monitor free space on D: and keep the VM files off the host's system volume C:." },
          { id: "c", label: "Copying a VHDX file to another folder on the same host counts as a backup." },
          { id: "d", label: "Keep a small system disk and a separate data disk for each VM, which makes resizing and restoring easier." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 4: thin-provisioned disks can add up to more than the volume holds, and a full volume pauses every VM on it. Store files on redundant storage with free space, away from the system volume, and plan separate system and data disks. A copy on the same host is exposed to the same failure, so it is not a backup.",
      },
      {
        id: "checkpoint-steps",
        kind: "order",
        lesson: 5,
        prompt:
          "HQ-APP02 needs a risky update. Put the safe checkpoint routine in order.",
        items: [
          { id: "verify", label: "Verify the application works" },
          { id: "update", label: "Install the update" },
          { id: "remove", label: "Remove the checkpoint through the hypervisor so it merges" },
          { id: "take", label: "Take a production checkpoint named with the date and the reason" },
        ],
        answer: ["take", "update", "verify", "remove"],
        explanation:
          "Lesson 5: take a named checkpoint before the planned change, make the change, verify it, then delete the checkpoint (through Hyper-V, never by deleting the AVHDX files) so the child disk is merged back. Keep it for days rather than weeks.",
      },
      {
        id: "checkpoint-policy",
        kind: "multi",
        lesson: 5,
        prompt: "Select every statement to put in the written checkpoint policy.",
        options: [
          { id: "a", label: "A checkpoint is not a backup: back up VMs separately, to somewhere other than the host." },
          { id: "b", label: "Production checkpoints are the default for servers; they use the guest's backup technology and do not save memory." },
          { id: "c", label: "Use checkpoints instead of backups for HQ-DC01, because they are faster to restore." },
          { id: "d", label: "Review checkpoints regularly and ask for a reason for any older than a few days." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: a checkpoint lives on the same host and storage as the VM, so it is lost with it. Production checkpoints are the safer default for servers. Microsoft's guidance is to use proper backups for a domain controller, not checkpoints, and old checkpoints slow the VM, use space and take hours to merge.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "vmware-administration",
    slug: "take-over-a-vmware-environment",
    ticket: {
      id: "INC-2038",
      title: "Take Over a VMware Environment",
      priority: "Normal",
      from: "Dev Patel, IT Manager",
      request:
        "We inherited a small VMware environment. A datastore is nearly full and VMs show snapshot warnings. Take over day-to-day management and fix the storage problem without causing an outage.",
      requirements: [
        "Use the evidence on this page: Dev's note, the datastore report and the snapshot list. Today is 19 December.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: VMware handover\n\nHi,\nThe previous admin left a one-line handover: \"DS01 is getting full, ignore the snapshots, they are our backups.\" We also had a host drop out of vCenter last week after a power cut. I need DS01 back above 20% free, one VM moved to DS02, and a short document of what we run.\nThanks, Dev",
      },
      {
        id: "datastores",
        title: "Datastore report",
        kind: "table",
        body:
          "Datastore | Type | CapacityGB | FreeSpaceGB\nDS01 | VMFS | 1000 | 120\nDS02 | VMFS | 2000 | 700\nDS03 | NFS | 500 | 110",
      },
      {
        id: "snapshots",
        title: "Get-VM | Get-Snapshot",
        kind: "log",
        body:
          "VM      Name              Created      SizeGB\nsql01   Pre-upgrade       28 Nov       142\napp01   Before patching   01 Dec       38\nfile01  Before cleanup    09 Dec       22\nweb01   Test change       15 Dec       3\n\nVMs on DS01: sql01 (provisioned 600 GB), app01 (provisioned 300 GB, used 180 GB), file01, web01, web-old",
      },
      {
        id: "hosts",
        title: "Host status",
        kind: "log",
        body:
          "esx01.example.com   Connected      vmk0 192.0.2.11 (static)\nesx02.example.com   NotResponding  vmk0 192.0.2.57 (DHCP lease, was 192.0.2.22)\nvCenter: vcenter.example.com (VCSA), DNS record for esx02 still points to 192.0.2.22",
      },
    ],
    parts: [
      {
        id: "dhcp",
        kind: "single",
        lesson: 1,
        prompt: "esx02 dropped out of vCenter after the power cut. What is the cause, and the lasting fix?",
        options: [
          { id: "a", label: "Its management network is on DHCP and the address changed. Give vmk0 a fixed address and a matching DNS name, using the DCUI or the Host Client." },
          { id: "b", label: "ESXi hosts must be rebuilt from the ISO after every power cut." },
          { id: "c", label: "Turn on SSH permanently so vCenter can find the host." },
          { id: "d", label: "Put the host in maintenance mode, which fixes the address." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: leaving the management network on a DHCP address, so the host moves and vCenter loses it, is a listed mistake. Give vmk0 a fixed address and a DNS name, and leave SSH off unless you are using it.",
      },
      {
        id: "console",
        kind: "table",
        lesson: 2,
        prompt: "Match each job to the vSphere term or tool you would use.",
        columns: ["Tool or term"],
        rows: [
          { id: "r1", label: "Move a running VM from esx01 to esx02 with no downtime", cells: [{ id: "c1", column: "Tool or term" }] },
          { id: "r2", label: "Manage one host when vCenter is unavailable", cells: [{ id: "c2", column: "Tool or term" }] },
          { id: "r3", label: "Set the management network on a new host's own screen", cells: [{ id: "c3", column: "Tool or term" }] },
          { id: "r4", label: "Treat several hosts as one pool of CPU and memory", cells: [{ id: "c4", column: "Tool or term" }] },
        ],
        options: [
          { id: "vmotion", label: "vMotion" },
          { id: "hostclient", label: "ESXi Host Client" },
          { id: "dcui", label: "DCUI" },
          { id: "cluster", label: "Cluster" },
          { id: "storagevmotion", label: "Storage vMotion" },
        ],
        answer: { c1: "vmotion", c2: "hostclient", c3: "dcui", c4: "cluster" },
        explanation:
          "Lesson 2 and lesson 1: vMotion moves a running VM between hosts, the Host Client at https://<host>/ui manages one host without vCenter (VMs keep running if vCenter is down), the DCUI is the text screen for first setup and a cluster is a group of hosts managed as a pool.",
      },
      {
        id: "usage",
        kind: "table",
        lesson: 3,
        prompt:
          "Use the datastore report and the default vCenter alarm levels (warning at roughly 75% used, critical at roughly 85%). What state is each datastore in?",
        columns: ["Alarm state"],
        rows: [
          { id: "ds1", label: "DS01 (1000 GB, 120 GB free)", cells: [{ id: "ds1-state", column: "Alarm state" }] },
          { id: "ds2", label: "DS02 (2000 GB, 700 GB free)", cells: [{ id: "ds2-state", column: "Alarm state" }] },
          { id: "ds3", label: "DS03 (500 GB, 110 GB free)", cells: [{ id: "ds3-state", column: "Alarm state" }] },
        ],
        options: [
          { id: "ok", label: "Below the warning level" },
          { id: "warn", label: "Warning" },
          { id: "crit", label: "Critical" },
        ],
        answer: { "ds1-state": "crit", "ds2-state": "ok", "ds3-state": "warn" },
        explanation:
          "Lesson 3: DS01 is 88% used (critical), DS02 is 65% used (fine) and DS03 is 78% used (warning). A full datastore pauses VMs that need to write, which is an outage, so both warning and critical are signs to act.",
      },
      {
        id: "old",
        kind: "multi",
        lesson: 4,
        prompt:
          "Dev asked to remove snapshots older than seven days. Which snapshots match, if today is 19 December? (You would still ask each VM's owner before deleting.)",
        options: [
          { id: "sql", label: "sql01 Pre-upgrade (28 Nov, 142 GB)" },
          { id: "app", label: "app01 Before patching (1 Dec, 38 GB)" },
          { id: "file", label: "file01 Before cleanup (9 Dec, 22 GB)" },
          { id: "web", label: "web01 Test change (15 Dec, 3 GB)" },
        ],
        answer: ["sql", "app", "file"],
        explanation:
          "Lesson 4: VMware's guidance is to keep snapshots for days, not weeks. The web01 snapshot is four days old and stays; the other three are 21, 18 and 10 days old. The handover note says snapshots are backups, which is exactly the mistake the lesson warns about, so check with the owner first.",
      },
      {
        id: "delete",
        kind: "single",
        lesson: 4,
        prompt: "The app01 owner says the changes made since the snapshot should be kept. Which snapshot action does that?",
        options: [
          { id: "a", label: "Delete: it merges the changes into the parent disk and keeps them, then removes the snapshot." },
          { id: "b", label: "Revert: it keeps the new changes and removes the snapshot." },
          { id: "c", label: "Revert: it merges the delta disk into the parent." },
          { id: "d", label: "Delete: it throws away the changes made since the snapshot." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: Revert returns the VM to the snapshot and throws away the changes made since. Delete is the confusing word: it merges the changes into the parent disk and keeps them. Choosing Revert when you meant Delete loses the work.",
      },
      {
        id: "space",
        kind: "single",
        lesson: 4,
        prompt:
          "DS01 has 120 GB free and the sql01 snapshot's delta is 142 GB. What is the safe way to proceed?",
        options: [
          { id: "a", label: "Make room first by moving another VM to DS02, then delete the snapshot through vCenter, because the merge needs extra space." },
          { id: "b", label: "Delete the snapshot now, because it is the biggest one and the merge frees space immediately." },
          { id: "c", label: "Delete the sql01 delta .vmdk files in the datastore browser." },
          { id: "d", label: "Revert the snapshot, which needs no free space." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: deleting a large snapshot takes time and extra space because the delta is merged into the parent, and doing it on a nearly full datastore can fill it. Lesson 3: never remove .vmdk files by hand. Lesson 5: Storage vMotion creates room by moving a VM's files to another datastore.",
      },
      {
        id: "move",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for moving app01 to DS02 and cleaning up in a safe order.",
        items: [
          { id: "consolidate", label: "Check for a consolidation warning, run Consolidate if needed, and recheck DS01 free space" },
          { id: "owner", label: "Ask the VM owners whether each old snapshot is still needed" },
          { id: "move", label: "Move app01 to DS02 with Move-VM while it keeps running (Storage vMotion)" },
          { id: "check", label: "Confirm DS02 has enough free space for app01's files" },
          { id: "remove", label: "Remove the approved old snapshots through vCenter or Remove-Snapshot" },
          { id: "document", label: "Write up hosts, datastores, free space, snapshots removed and the VM moved" },
        ],
        answer: ["owner", "check", "move", "remove", "consolidate", "document"],
        explanation:
          "Lessons 4 and 5: ask who owns each snapshot, confirm the target datastore has room, Storage vMotion the VM, remove the approved snapshots with room to merge, handle any consolidation, then document the environment so the next administrator is not guessing.",
      },
      {
        id: "retire",
        kind: "single",
        lesson: 5,
        prompt:
          "web-old has no owner and no notes, and has been off for a year. How do you retire it safely?",
        options: [
          { id: "a", label: "Power it off, wait a safe period and tell people, then Delete from Disk through vCenter when no one objects." },
          { id: "b", label: "Choose Remove from Inventory, which erases its files and frees the space." },
          { id: "c", label: "Delete its .vmdk files in the datastore browser." },
          { id: "d", label: "Use Reset on it to confirm it is still healthy before deleting it." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Remove from Inventory only forgets the VM and frees nothing, while Delete from Disk erases its files. Power it off first and wait, because a VM with no owner or notes is the one nobody dares delete. Files are never removed by hand in the datastore browser (lesson 3).",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "enterprise-patch-management",
    slug: "patch-the-company-safely",
    ticket: {
      id: "INC-2044",
      title: "Patch the Company Safely",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Last month's updates broke the shipping app on the warehouse PCs. Build a patch process on HQ-UPD01 with testing rings, so a bad update hits a few machines and not the whole company, and show me a compliance report each month.",
      requirements: [
        "Use the evidence on this page: Priya's requirements, the machine inventory and the last client scan.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "requirements",
        title: "Requirements from Priya",
        kind: "note",
        body:
          "WSUS server: HQ-UPD01\nRings: Test (5 PCs), Pilot (20 PCs), Broad (everyone else)\nApproval delays after release: Test 0 days, Pilot 3 days, Broad 7 days\nThe 8 warehouse PCs that run the shipping app must be in Pilot, not left out\nA compliance report every month, covering every machine, not only the ones that checked in",
      },
      {
        id: "inventory",
        title: "Machine inventory",
        kind: "table",
        body:
          "Group | Machines | Notes\nIT staff PCs | 5 | Different hardware models, IT-run\nWarehouse PCs | 8 | Run the shipping app\nOffice PCs | 112 | Standard build\nLaptops | 40 | Often off the network\nServers | 12 | Patched in a night maintenance window",
      },
      {
        id: "scan",
        title: "Client check on WH-PC03 (a warehouse PC)",
        kind: "log",
        body:
          "gpresult /r /scope computer shows: no Windows Update policy applied.\nHKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate: key not found\nThe PC downloads updates directly from Microsoft.\nWSUS console > Options > Computers: Use the Update Services console",
      },
    ],
    parts: [
      {
        id: "types",
        kind: "table",
        lesson: 1,
        prompt: "Match each update type to how it should be treated in the cadence.",
        columns: ["Treatment"],
        rows: [
          { id: "cumulative", label: "Monthly cumulative update (Patch Tuesday)", cells: [{ id: "cumulative-t", column: "Treatment" }] },
          { id: "definition", label: "Antivirus definition update", cells: [{ id: "definition-t", column: "Treatment" }] },
          { id: "feature", label: "Feature update to a new Windows version", cells: [{ id: "feature-t", column: "Treatment" }] },
        ],
        options: [
          { id: "rings", label: "Release through the rings on the written cadence" },
          { id: "frequent", label: "Small and frequent, low risk: approve automatically" },
          { id: "testing", label: "Large and behaviour-changing: needs real testing first" },
          { id: "skip", label: "Skip it because the machines work" },
        ],
        answer: { "cumulative-t": "rings", "definition-t": "frequent", "feature-t": "testing" },
        explanation:
          "Lesson 1: the monthly cumulative update is the normal package and moves through the rings on the cadence. Definition updates arrive many times a day and rarely cause problems. Feature updates change behaviour, so they need real testing. Skipping months only makes the next update larger.",
      },
      {
        id: "wsus-setup",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps to make HQ-UPD01 control updates for a client in the right order.",
        items: [
          { id: "gpo", label: "Point the clients at the server with the Specify intranet Microsoft update service location policy" },
          { id: "approve", label: "Approve updates for a computer group" },
          { id: "install", label: "Install the WSUS role and run the post-install step with CONTENT_DIR on a data drive" },
          { id: "sync", label: "Choose only the products and classifications you need, then synchronise" },
        ],
        answer: ["install", "sync", "gpo", "approve"],
        explanation:
          "Lesson 2: install the role and keep its content off C:, synchronise only the products and classifications you need, point clients at the server by Group Policy, and approve updates per group. Unapproved updates are never offered to clients.",
      },
      {
        id: "why-direct",
        kind: "single",
        lesson: 2,
        prompt:
          "WH-PC03 downloads updates directly from Microsoft and the console says it will not use the server. What must be done so the Test, Pilot and Broad groups work?",
        options: [
          { id: "a", label: "Create the groups, set Options > Computers to Use Group Policy or registry settings on computers, and link a client-side targeting policy with the matching group name." },
          { id: "b", label: "Leave the console option on Use the Update Services console and rely on the Group Policy alone." },
          { id: "c", label: "Approve every update for All Computers, so no group is needed." },
          { id: "d", label: "Open TCP 8530 on the client's firewall, because the policy is applied by that port." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: client-side targeting only works when the server allows it. With the default Use the Update Services console, the policy is ignored and no machine joins a ring. Approving for All Computers also skips the testing you planned.",
      },
      {
        id: "membership",
        kind: "table",
        lesson: 4,
        prompt: "Place each machine group into the right ring.",
        columns: ["Ring"],
        rows: [
          { id: "it", label: "IT staff PCs (5)", cells: [{ id: "it-ring", column: "Ring" }] },
          { id: "wh", label: "Warehouse PCs running the shipping app (8)", cells: [{ id: "wh-ring", column: "Ring" }] },
          { id: "office", label: "Office PCs and laptops outside the pilot", cells: [{ id: "office-ring", column: "Ring" }] },
        ],
        options: [
          { id: "test", label: "Test (0 days)" },
          { id: "pilot", label: "Pilot (3 days)" },
          { id: "broad", label: "Broad (7 days)" },
        ],
        answer: { "it-ring": "test", "wh-ring": "pilot", "office-ring": "broad" },
        explanation:
          "Lesson 4: Test is a handful of machines run by IT, with different hardware. The Pilot ring must hold the machines that run your critical application, so a break in the shipping app shows up there first. Everyone else goes in Broad.",
      },
      {
        id: "schedule",
        kind: "single",
        lesson: 4,
        prompt:
          "A cumulative update is released. Test gets it on day 0 and is healthy on day 2. What is the right next step?",
        options: [
          { id: "a", label: "Approve it for Pilot on day 3, check the warehouse PCs and help desk tickets, then approve Broad on day 7 only if Pilot is healthy. Someone named holds the power to stop the rollout." },
          { id: "b", label: "Approve it for Broad on day 2, because Test was healthy." },
          { id: "c", label: "Approve Pilot and Broad together on day 3 to save time." },
          { id: "d", label: "Move to the next ring on the calendar date even if Pilot reports a crashed shipping app." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: rings are separated by approval delays, and the delay is the time you have to notice a problem. Move on by looking at whether the last ring was healthy, not just the date, and name a person with authority to stop the rollout.",
      },
      {
        id: "compliance",
        kind: "multi",
        lesson: 5,
        prompt:
          "Select what the monthly compliance report must include to be honest.",
        options: [
          { id: "pct", label: "Percentage of machines current, per ring and for servers and workstations separately" },
          { id: "unknown", label: "Machines that have not reported recently (unknown), such as laptops off the network" },
          { id: "causes", label: "The machines still failing or needing a restart, with the cause" },
          { id: "exceptions", label: "Each exception, with an owner and an expiry date" },
          { id: "checked", label: "Only the machines that checked in, so the figure looks good" },
          { id: "decline", label: "Declining the updates that fail, so they stop counting against the percentage" },
        ],
        answer: ["pct", "unknown", "causes", "exceptions"],
        explanation:
          "Lesson 5: unknown machines matter as much as failed ones, a report should say what percentage is current and which machines are not and why, and an exception without an end date becomes permanent. Reporting only the machines that checked in or declining failing updates hides the problem.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "microsoft-hyper-v",
    slug: "build-a-hyper-v-host",
    ticket: {
      id: "REQ-2037",
      title: "Build a Hyper-V Host",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Set up our first Hyper-V host, HV-HOST01, and the first two virtual machines, and protect the application VM with replication to HV-HOST02. Work out the plan and the order, and show that the failover has been tested before we depend on it.",
      requirements: [
        "Use the evidence on this page: Priya's requirements, the host's hardware check and the draft of the build commands.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "requirements",
        title: "Requirements from Priya",
        kind: "note",
        body:
          "Host: HV-HOST01 (replica partner HV-HOST02, same domain)\nSwitches: external 'LAN' for production, internal 'Mgmt' for the host and VMs only\nVMs: HQ-APP02 (4 GB, 2 vCPU, Windows Server 2025) and HQ-TEST01\nCheckpoints: production checkpoints only, because HQ-APP02 runs a database\nReplica: HQ-APP02 to HV-HOST02, changes sent every 5 minutes\nHV-HOST01 has one network adapter, Ethernet, and the team manages it remotely.",
      },
      {
        id: "hardware",
        title: "Hardware check on HV-HOST01",
        kind: "log",
        body:
          "PS> systeminfo | Select-String \"Hyper-V\"\n\nHyper-V Requirements:      VM Monitor Mode Extensions: Yes\n                           Virtualization Enabled In Firmware: No\n                           Second Level Address Translation: Yes\n                           Data Execution Prevention Available: Yes",
      },
      {
        id: "draft",
        title: "Draft build commands",
        kind: "log",
        body:
          "Install-WindowsFeature -Name Hyper-V -IncludeManagementTools -Restart\nNew-VMSwitch -Name \"LAN\" -NetAdapterName \"Ethernet\" -AllowManagementOS $false\nNew-VMSwitch -Name \"Mgmt\" -SwitchType Internal\nNew-VM -Name \"HQ-APP02\" -Generation 1 -MemoryStartupBytes 4GB -SwitchName \"LAN\"\nSet-VM -Name \"HQ-APP02\" -CheckpointType Standard\nEnable-VMReplication -VMName \"HQ-APP02\" -ReplicaServerName \"HV-HOST02\" -ReplicaServerPort 80 -AuthenticationType Kerberos -ReplicationFrequencySec 300",
      },
    ],
    parts: [
      {
        id: "firmware",
        kind: "single",
        lesson: 1,
        prompt:
          "The hardware check shows \"Virtualization Enabled In Firmware: No\". What must happen before the Hyper-V role can run virtual machines on HV-HOST01?",
        options: [
          { id: "a", label: "Turn on hardware virtualization (Intel VT-x or AMD-V) in the UEFI firmware, then install the role and restart." },
          { id: "b", label: "Nothing. Installing the role switches the firmware setting on automatically." },
          { id: "c", label: "Install only Hyper-V Manager. The role is not needed when the tools are present." },
          { id: "d", label: "Replace the server, because Second Level Address Translation is the only requirement and it is missing." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the processor needs SLAT and hardware virtualization, and the virtualization setting must be turned on in the UEFI firmware. Without it the hypervisor is not running. The role also needs a restart so the hypervisor can load at boot.",
      },
      {
        id: "switch",
        kind: "single",
        lesson: 3,
        prompt:
          "The draft creates the external switch LAN with -AllowManagementOS $false on the host's only adapter, and the team manages the host remotely. What is the problem and the fix?",
        options: [
          { id: "a", label: "The host would lose its own network connection and the team would be locked out. Create the switch with -AllowManagementOS $true so the host shares it." },
          { id: "b", label: "Nothing is wrong. Production VMs never need the host to share the switch." },
          { id: "c", label: "An external switch cannot be bound to a physical adapter, so use a private switch instead." },
          { id: "d", label: "The switch should be named Mgmt, because the host always needs an internal switch." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: clearing the management operating system option on a remote host with a single adapter cuts the host's own connection. Share the switch with the host, or keep a second adapter for management.",
      },
      {
        id: "switchtypes",
        kind: "table",
        lesson: 3,
        prompt: "Match each requirement to the kind of virtual switch that fits it.",
        columns: ["Switch type"],
        rows: [
          { id: "lan", label: "LAN: production VMs must reach the office network and be reached from it", cells: [{ id: "lan-type", column: "Switch type" }] },
          { id: "mgmt", label: "Mgmt: the VMs and the host talk to each other, but not the outside network", cells: [{ id: "mgmt-type", column: "Switch type" }] },
          { id: "lab", label: "A future lab: VMs talk only to each other, and the host cannot reach them", cells: [{ id: "lab-type", column: "Switch type" }] },
        ],
        options: [
          { id: "external", label: "External" },
          { id: "internal", label: "Internal" },
          { id: "private", label: "Private" },
        ],
        answer: { "lan-type": "external", "mgmt-type": "internal", "lab-type": "private" },
        explanation:
          "Lesson 3: an external switch is bound to a physical adapter and reaches the real network, an internal switch connects the VMs and the host only, and a private switch connects only the VMs that use it.",
      },
      {
        id: "vm",
        kind: "single",
        lesson: 2,
        prompt:
          "The draft creates HQ-APP02 with -Generation 1 for a Windows Server 2025 guest. What should it be, and why does it matter now?",
        options: [
          { id: "a", label: "Generation 2, because the generation cannot be changed after the VM is created and a modern guest needs UEFI and Secure Boot." },
          { id: "b", label: "Generation 1 is correct, because it can be converted to Generation 2 later with Set-VM." },
          { id: "c", label: "Generation 2 is only for Linux guests, so Windows Server needs Generation 1." },
          { id: "d", label: "The generation only affects the disk size and can be left as it is." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: choose the generation first because it cannot be changed. Generation 2 (UEFI, Secure Boot) is right for modern 64-bit Windows Server and current Linux guests; Generation 1 is for older or 32-bit guests.",
      },
      {
        id: "checkpoint",
        kind: "single",
        lesson: 4,
        prompt:
          "The draft sets -CheckpointType Standard on HQ-APP02, which runs a database. Priya asked for production checkpoints. Which statement is right?",
        options: [
          { id: "a", label: "Use Set-VM -CheckpointType ProductionOnly or Production. Production checkpoints use VSS for an application-consistent point; standard checkpoints do not coordinate with applications." },
          { id: "b", label: "Standard checkpoints are safer for databases, because they save the memory too." },
          { id: "c", label: "Checkpoints are a backup, so keep them for months and delete the real backups." },
          { id: "d", label: "Disabled is the only safe value, so a checkpoint can never be taken." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: production checkpoints take a consistent, application-aware snapshot with VSS, which is why they suit servers with databases. A checkpoint is not a backup and should be kept only a short, defined time.",
      },
      {
        id: "replica",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to protect HQ-APP02 with Hyper-V Replica in the right order.",
        items: [
          { id: "initial", label: "Start the first full copy with Start-VMInitialReplication on HV-HOST01" },
          { id: "testfailover", label: "Run Start-VMFailover -AsTest on HV-HOST02, confirm the test copy starts, then remove it with Stop-VMFailover" },
          { id: "receive", label: "On HV-HOST02, run Set-VMReplicationServer to allow replication with Kerberos, and enable the Hyper-V Replica HTTP Listener firewall rule" },
          { id: "enable", label: "On HV-HOST01, run Enable-VMReplication for HQ-APP02 with a 300 second frequency" },
          { id: "health", label: "Check Get-VMReplication until Health reads Normal" },
        ],
        answer: ["receive", "enable", "initial", "health", "testfailover"],
        explanation:
          "Lesson 5: the replica host must be set up to receive replication, with the firewall rule enabled, before the primary can enable it. After the initial copy and a Normal health check, a test failover proves the plan works without interrupting replication.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "high-availability",
    slug: "make-a-critical-service-highly-available",
    ticket: {
      id: "REQ-2040",
      title: "Make a Critical Service Highly Available",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The file service cannot go down during patching. Cluster it on HQ-FS01 and HQ-FS02, make sure it survives losing a server, and prove failover works before the next patch Tuesday.",
      requirements: [
        "Use the evidence on this page: Priya's requirements, the cluster layout and the validation and event output from the lab build.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "requirements",
        title: "Requirements from Priya",
        kind: "note",
        body:
          "Cluster: HQ-CL01 with nodes HQ-FS01 and HQ-FS02 (same domain, same patch level)\nClustered file server role: FS-CL on shared storage\nWitness: a share on HQ-DC01 is available, there is no third site\nPatching must not interrupt users\nThe finance team also asks for 'a load balancer' for the same file shares.",
      },
      {
        id: "layout",
        title: "Cluster layout",
        kind: "table",
        body:
          "Item | Detail\nNodes | HQ-FS01, HQ-FS02 (one vote each)\nNetwork 1 | 192.168.10.0/24 (clients and cluster)\nNetwork 2 | 192.168.20.0/24 (heartbeat only)\nStorage | Two shared disks over iSCSI, formatted NTFS, visible to both nodes\nCluster address | 192.168.10.50 (static); FS-CL address 192.168.10.51 (static)",
      },
      {
        id: "events",
        title: "Event Viewer, Failover Clustering log (last night)",
        kind: "log",
        body:
          "01:12  Event 1135  Cluster node 'HQ-FS02' was removed from the active failover cluster membership.\n01:12  Event 1069  Cluster resource 'Cluster Disk 2' of type 'Physical Disk' in clustered role 'FS-CL' failed.\n01:14  Event 1177  The Cluster service is shutting down because quorum was lost.\n\nGet-ClusterQuorum:  QuorumResource: (none)   QuorumType: NodeMajority",
      },
    ],
    parts: [
      {
        id: "validate",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps to build the cluster in the right order.",
        items: [
          { id: "create", label: "Create the cluster with New-Cluster -Name HQ-CL01 -Node HQ-FS01, HQ-FS02 -StaticAddress 192.168.10.50" },
          { id: "install", label: "Install the Failover Clustering feature on both nodes" },
          { id: "role", label: "Create the clustered file server role FS-CL on a cluster disk" },
          { id: "validate", label: "Run Test-Cluster -Node HQ-FS01, HQ-FS02 and read the warnings and errors first" },
        ],
        answer: ["install", "validate", "create", "role"],
        explanation:
          "Lesson 1: install the feature on every node, validate before you build because a supported cluster needs a validation report with no failures, then create the cluster with a static address. The role comes after the cluster and its storage exist.",
      },
      {
        id: "quorum",
        kind: "single",
        lesson: 2,
        prompt:
          "Last night's output shows QuorumType NodeMajority and Event 1177 when HQ-FS02 dropped out. Why did the whole cluster stop, and what is the fix?",
        options: [
          { id: "a", label: "A two-node cluster with no witness has two votes, so losing one leaves one of two, not a majority. Add a witness for a third vote." },
          { id: "b", label: "Quorum was lost because the nodes run the same Windows Server version. Use different versions on each node." },
          { id: "c", label: "Two nodes is too many. Remove one node and the cluster will keep running." },
          { id: "d", label: "Quorum only matters for Hyper-V clusters, so the file cluster failed for an unrelated reason." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the cluster runs only while more than half of its votes can talk to each other. With two nodes, one failure leaves one of two votes, so a two-node cluster needs a third vote from a witness. Keep the total odd.",
      },
      {
        id: "witness",
        kind: "single",
        lesson: 6,
        prompt:
          "A share on HQ-DC01 is available and there is no third site. Which witness fits, and where must it not be?",
        options: [
          { id: "a", label: "A file share witness on HQ-DC01, set with Set-ClusterQuorum -FileShareWitness \\\\HQ-DC01\\ClusterWitness. It must not be on HQ-FS01, HQ-FS02 or a clustered role." },
          { id: "b", label: "A file share witness on HQ-FS01, because that node is always online." },
          { id: "c", label: "No witness. Dynamic quorum lets a two-node cluster keep running with any one node lost." },
          { id: "d", label: "A cloud witness is the only choice, because a file share witness cannot be used with two nodes." },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 6: a file share witness on a server outside the cluster suits a cluster with no shared disk or no third site. A witness on a cluster node defeats its purpose, because if the cluster is down so is the witness.",
      },
      {
        id: "events",
        kind: "table",
        lesson: 6,
        prompt: "Match each event in last night's log to what it means.",
        columns: ["Meaning"],
        rows: [
          { id: "e1135", label: "Event 1135", cells: [{ id: "e1135-meaning", column: "Meaning" }] },
          { id: "e1069", label: "Event 1069", cells: [{ id: "e1069-meaning", column: "Meaning" }] },
          { id: "e1177", label: "Event 1177", cells: [{ id: "e1177-meaning", column: "Meaning" }] },
        ],
        options: [
          { id: "removed", label: "A node was removed from active membership, often because of a network loss" },
          { id: "resource", label: "A cluster resource failed" },
          { id: "stopped", label: "The cluster service stopped because quorum was lost" },
          { id: "validated", label: "Validation completed with no failures" },
        ],
        answer: { "e1135-meaning": "removed", "e1069-meaning": "resource", "e1177-meaning": "stopped" },
        explanation:
          "Lesson 6: 1135 means a node left active membership (often a network loss), 1069 means a resource failed and 1177 means the cluster stopped to protect data because it lost quorum. Read the events and the cluster log before restarting nodes, so the evidence is not lost.",
      },
      {
        id: "storage",
        kind: "single",
        lesson: 3,
        prompt:
          "The file role FS-CL is created with Add-ClusterFileServerRole -Storage \"Cluster Disk 2\". Which statement about how it works is right?",
        options: [
          { id: "a", label: "A plain clustered disk is owned by one node at a time, and the role's resources come online in dependency order: disk, then IP address, then network name, then file server." },
          { id: "b", label: "Both nodes write to Cluster Disk 2 at the same time, because every clustered disk is a Cluster Shared Volume." },
          { id: "c", label: "The role needs no dependencies, so it starts even when the disk is offline." },
          { id: "d", label: "Heartbeat and iSCSI storage traffic should share the 192.168.20.0/24 network to save a switch port." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a classic clustered file server uses a disk owned by one node at a time, while a Cluster Shared Volume lets all nodes use one volume at once. A role depends on its resources, and if a dependency fails the role does not start. Keep heartbeat traffic apart from storage.",
      },
      {
        id: "balancer",
        kind: "single",
        lesson: 4,
        prompt:
          "The finance team asks for a load balancer in front of the file shares. What is the right answer?",
        options: [
          { id: "a", label: "A load balancer suits stateless services such as web front ends. The file data lives on one shared disk at a time, so use the failover cluster for it." },
          { id: "b", label: "Install Network Load Balancing on both nodes and also cluster them, which doubles the capacity of the file shares." },
          { id: "c", label: "Use DNS round robin, because it removes a failed server from the answers automatically." },
          { id: "d", label: "Yes. A load balancer also protects the files from deletion." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: load balancing spreads requests over servers that all run a stateless service, while a cluster suits services whose data lives in one place. DNS round robin has no health checks, and neither clustering nor load balancing protects data from deletion.",
      },
      {
        id: "patch",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to patch HQ-FS01 without interrupting users in the right order.",
        items: [
          { id: "resume", label: "Bring the node back with Resume-ClusterNode -Name HQ-FS01 -Failback Immediate" },
          { id: "check", label: "Confirm FS-CL is online on HQ-FS02 with Get-ClusterGroup and that Test-Path \\\\FS-CL\\Shared still works from a workstation" },
          { id: "drain", label: "Drain the node with Suspend-ClusterNode -Name HQ-FS01 -Drain" },
          { id: "patch", label: "Install the updates on HQ-FS01 and restart it" },
        ],
        answer: ["drain", "check", "patch", "resume"],
        explanation:
          "Lesson 5: draining moves all roles off a node before maintenance. Check the role is online on the other node and clients can still reach the name, patch one node at a time, then resume the node so the cluster has its full capacity back.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "database-administration",
    slug: "set-up-a-database-server-for-an-app",
    ticket: {
      id: "REQ-2043",
      title: "Set Up a Database Server for an App",
      priority: "Normal",
      from: "Omar Haddad, Finance Lead",
      request:
        "Our vendor's app needs SQL Server. Install it securely on HQ-SQL01 and back up the LedgerDB database every night to D:\\SQLBackup, keeping 14 days. Plan the install, the service accounts, the access, the backups and the upkeep.",
      requirements: [
        "Use the evidence on this page: Omar's note, the vendor's requirements, the install draft and the service listing.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Omar's note",
        kind: "email",
        body:
          "Subject: Ledger app database\n\nHi,\nThe vendor says the Ledger app needs SQL Server and a database called LedgerDB. Finance staff are in the AD group CORP\\LedgerApp-Users. The vendor's installer asks for 'sa' and 'db_owner' but I do not know what that means. We cannot lose more than a day of ledger entries, and the auditors want proof that we can restore. The IT admins are in CORP\\SQL-Admins.\nThanks, Omar",
      },
      {
        id: "vendor",
        title: "Vendor requirements",
        kind: "note",
        body:
          "Supported: SQL Server 2019 and 2022, default instance.\nAuthentication: Windows authentication works; the setup guide says mixed mode is 'recommended for convenience' but nothing in the application needs it.\nDatabase permissions: the application reads and writes tables in LedgerDB. It does not create or drop databases.\nNetwork: the application servers are on 192.168.10.0/24.",
      },
      {
        id: "draft",
        title: "Draft install command from a colleague",
        kind: "log",
        body:
          "setup.exe /Q /ACTION=Install /FEATURES=SQLENGINE,AS,IS,RS ^\n  /INSTANCENAME=MSSQLSERVER ^\n  /SQLSYSADMINACCOUNTS=\"CORP\\hsingh\" ^\n  /SQLSVCACCOUNT=\"CORP\\svc-sql\" /SQLSVCPASSWORD=********\n  /SECURITYMODE=SQL /SAPWD=********\n  /IACCEPTSQLSERVERLICENSETERMS",
      },
      {
        id: "services",
        title: "Services on HQ-SQL01 after the trial install",
        kind: "log",
        body:
          "PS> Get-CimInstance Win32_Service -Filter \"Name like '%SQL%'\" | Select Name, State, StartMode, StartName\n\nName            State    StartMode StartName\nMSSQLSERVER     Running  Auto      CORP\\Administrator\nSQLSERVERAGENT  Stopped  Manual    NT Service\\SQLSERVERAGENT\nSQLBrowser      Running  Auto      NT AUTHORITY\\LOCAL SERVICE\n\nPS> Get-NetFirewallRule -DisplayName 'SQL Server 1433' | Get-NetFirewallAddressFilter\nRemoteAddress : Any",
      },
    ],
    parts: [
      {
        id: "install-faults",
        kind: "multi",
        lesson: 1,
        prompt: "Select every problem in the colleague's draft install command.",
        options: [
          { id: "a", label: "It installs Analysis, Integration and Reporting Services when the app needs only the database engine." },
          { id: "b", label: "The only sysadmin is one person's account, not an admin group." },
          { id: "c", label: "/SECURITYMODE=SQL turns on mixed mode, which nothing in the application needs." },
          { id: "d", label: "/INSTANCENAME=MSSQLSERVER installs a named instance, which the vendor does not support." },
          { id: "e", label: "/FEATURES=SQLENGINE is the only valid feature name, so setup will refuse the command." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: install only the features you need, name a group as sysadmin, and leave out /SECURITYMODE so Windows authentication stays the only mode. MSSQLSERVER is the name that means the default instance, which is what the vendor supports.",
      },
      {
        id: "svc-accounts",
        kind: "single",
        lesson: 2,
        prompt:
          "The service listing shows the database engine running as CORP\\Administrator. Which service account arrangement should replace it?",
        options: [
          { id: "a", label: "A gMSA for the engine (such as CORP\\svc-sql$) and another for the Agent, neither in any administrator group." },
          { id: "b", label: "Keep CORP\\Administrator, because it avoids permission errors." },
          { id: "c", label: "Local System for both services, because it needs no password." },
          { id: "d", label: "One shared domain admin account for both services, so there is one password to manage." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: run each service under its own low-privileged account, ideally a group managed service account, never a domain admin. Change them in SQL Server Configuration Manager so file permissions follow.",
      },
      {
        id: "svc-fixes",
        kind: "multi",
        lesson: 2,
        prompt: "Select every change to make to the services and firewall shown in the listing.",
        options: [
          { id: "a", label: "Set SQLSERVERAGENT to start automatically and start it, so the nightly backup job runs." },
          { id: "b", label: "Limit the port 1433 rule to the application subnet, 192.168.10.0/24, instead of Any." },
          { id: "c", label: "Disable SQL Server Browser, because a server with only a default instance does not need it." },
          { id: "d", label: "Open port 1433 to the internet so the vendor can support the app." },
          { id: "e", label: "Leave max server memory at its default, because SQL Server manages itself." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2: a stopped Agent means scheduled jobs never run, the SQL port should be open to the application servers only, and the Browser service is for named instances. Max server memory should be capped if other things share the server, and the port is never opened to the internet.",
      },
      {
        id: "access-table",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the access plan: what should each of these get?",
        columns: ["Grant"],
        rows: [
          { id: "app", label: "CORP\\LedgerApp-Users, who use the Ledger app", cells: [{ id: "app-grant", column: "Grant" }] },
          { id: "admins", label: "CORP\\SQL-Admins, who run the server", cells: [{ id: "admins-grant", column: "Grant" }] },
          { id: "sa", label: "The built-in sa login", cells: [{ id: "sa-grant", column: "Grant" }] },
        ],
        options: [
          { id: "rw", label: "A group login, a LedgerDB user, and db_datareader plus db_datawriter" },
          { id: "sysadmin", label: "Membership of the sysadmin server role" },
          { id: "none", label: "Nothing: it cannot sign in because Windows-only authentication is on (disable it if mixed mode is ever turned on)" },
          { id: "owner", label: "db_owner on LedgerDB" },
        ],
        answer: { "app-grant": "rw", "admins-grant": "sysadmin", "sa-grant": "none" },
        explanation:
          "Lesson 3: create a login for the AD group, a database user inside LedgerDB, and the read and write roles, which is all the vendor says the app does. Keep sysadmin to the small admin group. With Windows-only authentication sa cannot sign in; if mixed mode is ever on, disable it.",
      },
      {
        id: "vendor-ask",
        kind: "single",
        lesson: 3,
        prompt:
          "The vendor's installer asks for sa and db_owner. The vendor's own notes say the app only reads and writes tables. What do you do?",
        options: [
          { id: "a", label: "Give the app group db_datareader and db_datawriter on LedgerDB, and ask the vendor what else it really needs if something fails." },
          { id: "b", label: "Turn on mixed mode and hand over sa, so the installer succeeds." },
          { id: "c", label: "Add the app group to sysadmin, then remove it later." },
          { id: "d", label: "Give every finance user their own login with db_owner." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: apply least privilege. Start with the roles the application needs, and add permissions only when you know a specific one is missing. Granting sysadmin or db_owner to make an error go away is a listed mistake.",
      },
      {
        id: "recovery",
        kind: "single",
        lesson: 4,
        prompt:
          "Omar says the business cannot lose more than a day of entries. A nightly full backup runs, and LedgerDB is in the Simple recovery model. Is that enough?",
        options: [
          { id: "a", label: "Borderline: with Simple recovery you can only restore to the last full backup, so up to a day is lost. Say so, or use Full recovery with regular log backups for less loss." },
          { id: "b", label: "Yes, Simple recovery lets you restore to any moment." },
          { id: "c", label: "No, copy the .mdf and .ldf files every hour instead." },
          { id: "d", label: "Yes, a differential backup is the same as a log backup." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: in Simple recovery the log clears itself and you can restore only to the last full or differential backup. Full recovery allows point-in-time restore but needs regular log backups. Copying the files of a running database is not a backup.",
      },
      {
        id: "backup-steps",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps in order to set up the nightly backup and prove it works.",
        items: [
          { id: "retention", label: "Add a step that deletes backups older than 14 days" },
          { id: "restore", label: "Restore the backup under a new name (LedgerDB_Test) with MOVE, and check it opens" },
          { id: "take", label: "Take a full backup of LedgerDB with COMPRESSION and CHECKSUM to D:\\SQLBackup" },
          { id: "verify", label: "Run RESTORE VERIFYONLY ... WITH CHECKSUM on the file" },
          { id: "schedule", label: "Schedule the backup as a nightly SQL Server Agent job and confirm Agent is running" },
        ],
        answer: ["take", "verify", "restore", "schedule", "retention"],
        explanation:
          "Lesson 4: take the backup, check the file, then prove it with a real restore to a different name so the live database is untouched. Then schedule it with Agent, and add retention, because nothing deletes old files automatically.",
      },
      {
        id: "maintenance",
        kind: "multi",
        lesson: 5,
        prompt: "Select every item that belongs in the maintenance plan for LedgerDB.",
        options: [
          { id: "a", label: "Run DBCC CHECKDB at least weekly, outside business hours and the backup window." },
          { id: "b", label: "Reorganize moderately fragmented indexes and rebuild heavily fragmented ones, ignoring small ones." },
          { id: "c", label: "Watch free space on the data, log and backup volumes." },
          { id: "d", label: "Shrink the data file every night to save space." },
          { id: "e", label: "Rebuild every index every night." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: check integrity weekly so damage is found while older backups exist, fix fragmentation by level, and watch disk space, the commonest cause of an outage. Scheduled shrinking and nightly full rebuilds are both listed mistakes.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "windows-authentication",
    slug: "trace-an-authentication-failure",
    ticket: {
      id: "INC-2046",
      title: "Trace an Authentication Failure",
      priority: "High",
      from: "Dev Patel, IT Manager",
      request:
        "The svc-backup account keeps failing to authenticate to HQ-FS01 overnight and the nightly backup has not completed for two nights. Trace the failure from the client to the domain controller, find the cause and tell me what to fix, without making the evidence disappear.",
      requirements: [
        "Use the evidence on this page: Dev's note, the domain controller log, the account and clock checks and the backup job settings.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: Backups failing\n\nHi,\nThe nightly backup from HQ-BK01 to \\\\HQ-FS01.corp.example.com\\Backups worked until Wednesday and has failed since. Priya rotated a few service account passwords on Wednesday evening as part of the security clean-up, svc-backup among them. I would like to know exactly why it fails before anyone resets anything else.\nThanks, Dev",
      },
      {
        id: "dclog",
        title: "HQ-DC01 Security log (filtered for svc-backup)",
        kind: "log",
        body:
          "PS> Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4768,4769,4771; StartTime='2026-12-17'} | Where-Object { $_.Message -match 'svc-backup' }\n\nTimeCreated          Id   Message\n2026-12-18 02:00:03  4771 Kerberos pre-authentication failed. Account Name: svc-backup  Client Address: 10.10.20.15  Failure Code: 0x18\n2026-12-18 02:30:03  4771 Kerberos pre-authentication failed. Account Name: svc-backup  Client Address: 10.10.20.15  Failure Code: 0x18\n2026-12-19 02:00:02  4771 Kerberos pre-authentication failed. Account Name: svc-backup  Client Address: 10.10.20.15  Failure Code: 0x18\n\n(no 4769 events for cifs/HQ-FS01.corp.example.com from 10.10.20.15 since 2026-12-17)",
      },
      {
        id: "checks",
        title: "Account, clock and SPN checks",
        kind: "log",
        body:
          "PS> Get-ADUser svc-backup -Properties LockedOut, Enabled, PasswordExpired, PasswordLastSet\nEnabled         : True\nLockedOut       : False\nPasswordExpired : False\nPasswordLastSet : 2026-12-16 17:42:10\n\nPS> w32tm /stripchart /computer:HQ-DC01 /samples:1 /dataonly   (run on HQ-BK01)\nTime offset: +00.0021s\n\nC:\\> setspn -L HQ-FS01\nRegistered ServicePrincipalNames for CN=HQ-FS01,OU=Servers,DC=corp,DC=example,DC=com:\n        cifs/HQ-FS01.corp.example.com\n        cifs/HQ-FS01\n        HOST/HQ-FS01.corp.example.com\n        HOST/HQ-FS01\n\nC:\\> setspn -X\nProcessing entries for forest \"corp.example.com\"\nFound 0 groups of duplicate SPNs.",
      },
      {
        id: "job",
        title: "HQ-BK01 scheduled task and earlier HQ-FS01 logon",
        kind: "table",
        body:
          "Item | Value\nTask | Nightly-Backup\nRuns as | CORP\\svc-backup (password saved in the task)\nTarget | \\\\HQ-FS01.corp.example.com\\Backups\nTask last modified | 2026-12-10\nLast run result | 0x52E (logon failure: unknown user name or bad password)\nHQ-FS01 event 4624 on 2026-12-16 02:00 | Logon type 3 (network), account svc-backup, Authentication Package Kerberos",
      },
    ],
    parts: [
      {
        id: "protocol",
        kind: "single",
        lesson: 2,
        prompt: "Which protocol does the backup job use to reach HQ-FS01, and what does that tell you about where to look?",
        options: [
          { id: "a", label: "Kerberos: the job uses the server name, the last good logon on HQ-FS01 shows Kerberos, and the failures are Kerberos events on the domain controller." },
          { id: "b", label: "NTLM, because the job is a scheduled task and scheduled tasks always use NTLM." },
          { id: "c", label: "LDAP, because the failure is about an account in the directory." },
          { id: "d", label: "NTLM, because the client address in the log is an IP address." },
        ],
        answer: "a",
        explanation:
          "Lessons 1, 2 and 4: a connection by server name with a registered SPN uses Kerberos, and the Authentication Package field of event 4624 confirms it. NTLM is only a fallback for an IP address, a missing SPN or an unreachable domain controller. The client address in a 4771 event is just where the request came from.",
      },
      {
        id: "step",
        kind: "single",
        lesson: 1,
        prompt: "Where in the Kerberos flow does the logon fail?",
        options: [
          { id: "a", label: "At the first step, the request for a ticket granting ticket: the pre-authentication check on the domain controller fails, so the client never asks for a cifs/ service ticket." },
          { id: "b", label: "At the second step, when the client asks the KDC for a service ticket for cifs/HQ-FS01." },
          { id: "c", label: "At the last step, when HQ-FS01 cannot read the service ticket." },
          { id: "d", label: "Before Kerberos starts, because the client cannot find a domain controller." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the AS exchange gets the TGT, and a failure there is logged as 4771 on the domain controller. There are no 4769 service ticket requests at all, so the flow never reaches the TGS or AP exchanges. The 4771 events show the domain controller was found and answered.",
      },
      {
        id: "causes",
        kind: "table",
        lesson: 5,
        prompt: "Match each failure code to its cause. Use the table to decide which one the evidence supports.",
        columns: ["Cause"],
        rows: [
          { id: "r18", label: "4771 with failure code 0x18", cells: [{ id: "c18", column: "Cause" }] },
          { id: "r25", label: "Kerberos error 0x25 (KRB_AP_ERR_SKEW)", cells: [{ id: "c25", column: "Cause" }] },
          { id: "r7", label: "4769 with failure code 0x7", cells: [{ id: "c7", column: "Cause" }] },
        ],
        options: [
          { id: "pw", label: "Wrong password (or a stale saved password)" },
          { id: "skew", label: "Clock difference of more than 5 minutes" },
          { id: "spn", label: "Service name not registered (unknown SPN)" },
          { id: "lock", label: "Account locked out" },
        ],
        answer: { c18: "pw", c25: "skew", c7: "spn" },
        explanation:
          "Lesson 5: 0x18 is a wrong password, 0x25 is clock skew, and 0x7 means the SPN is not registered. Locked-out accounts show as sub status 0xC0000234 in event 4625.",
      },
      {
        id: "ruledout",
        kind: "multi",
        lesson: 5,
        prompt: "Select every cause the evidence rules out.",
        options: [
          { id: "a", label: "Clock skew: HQ-BK01 is 2 milliseconds from the domain controller." },
          { id: "b", label: "A missing or duplicate SPN: HQ-FS01 has its cifs/ names and setspn -X found no duplicates." },
          { id: "c", label: "A disabled, locked out or expired account: the account is enabled, not locked out and not expired." },
          { id: "d", label: "A changed password: the password was set on 16 December at 17:42, the evening before the failures started." },
          { id: "e", label: "NTLM fallback: no logon in the evidence used NTLM." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lesson 5: check the account state, the clock and the SPNs before blaming the password. The first three are clean, and nothing fell back to NTLM. The password change is the only thing that matches the timing, so it is the cause to confirm, not to rule out.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the investigation in the order lesson 4 recommends: from the client, to the domain controller, to the server, and fix last.",
        items: [
          { id: "fix", label: "Save the account's current password in the Nightly-Backup task, then test" },
          { id: "dc", label: "Read events 4771 and 4769 for svc-backup on the domain controller" },
          { id: "acct", label: "Check the account with Get-ADUser and compare PasswordLastSet with the first failure" },
          { id: "client", label: "On HQ-BK01 run klist and check the task's saved credentials and last result" },
          { id: "purge", label: "Run klist purge on HQ-BK01 so an old ticket cannot hide the result" },
        ],
        answer: ["client", "dc", "acct", "fix", "purge"],
        explanation:
          "Lessons 4 and 5: start at the client, then read the domain controller's events, then check the account. Fix only once the evidence agrees, and run klist purge before testing so a cached ticket cannot hide whether the fix worked.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 5,
        prompt: "What is the correct fix?",
        options: [
          { id: "a", label: "Update the password saved in the Nightly-Backup task to svc-backup's current password, keeping the new password in the company's password store." },
          { id: "b", label: "Reset svc-backup's password again and hope it matches the saved one." },
          { id: "c", label: "Change the task to connect to \\\\10.10.20.20\\Backups so it falls back to NTLM." },
          { id: "d", label: "Register a second cifs/ SPN for HQ-FS01 on the svc-backup account." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a service or scheduled task still using an old saved password is the usual cause of 0x18 after a rotation. Resetting again destroys the evidence and breaks other uses. An IP address forces NTLM and hides the problem, and an SPN on the wrong account creates a duplicate.",
      },
      {
        id: "confirm",
        kind: "single",
        lesson: 4,
        prompt: "After the fix and a klist purge, what proves the authentication now works the right way?",
        options: [
          { id: "a", label: "A 4768 for svc-backup on the domain controller, then a cifs/HQ-FS01 4769, and on HQ-FS01 a type 3 event 4624 for svc-backup with Authentication Package Kerberos." },
          { id: "b", label: "The task shows a last run time, even if the result code is not yet checked." },
          { id: "c", label: "No new 4771 events, because silence means success." },
          { id: "d", label: "An event 4624 on HQ-BK01 showing logon type 2 for svc-backup." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: follow the same trail as before, in order: the TGT request, the service ticket request and the network logon recorded by the server with its authentication package. An absence of failures proves nothing, because the job may simply not have run.",
      },
    ],
  },

  {
    path: "windows-administration",
    module: "software-defined-datacenter-s2d-and-azure-local",
    slug: "recover-from-lost-cluster-quorum",
    ticket: {
      id: "INC-4302",
      title: "Recover From Lost Cluster Quorum",
      priority: "High",
      from: "Dev Patel, IT Manager",
      request:
        "Our two-node Storage Spaces Direct cluster HQ-CL01 went offline after a switch rebooted, and every virtual machine stopped with it. Bring it back, make sure it cannot happen again, and tell me whether we should buy something new.",
      requirements: [
        "Use the evidence on this page: Dev's note, the cluster log and the node and volume status.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: Cluster outage\n\nHi,\nThe core switch rebooted at 02:10 and by 02:11 every VM was down. Both servers were running fine when I walked in, and nothing was wrong with the drives. We also want a copy of the file data at the Dallas office, about 40 ms away, and someone suggested Azure Local \"because it is the modern thing\". Please advise before I sign a purchase order.\nThanks, Dev",
      },
      {
        id: "log",
        title: "Cluster log excerpt",
        kind: "log",
        body:
          "02:10:04 HQ-HV01  Cluster node 'HQ-HV02' was removed from the active failover cluster membership.\n02:10:06 HQ-HV02  Cluster node 'HQ-HV01' was removed from the active failover cluster membership.\n02:10:09 HQ-HV01  The Cluster service is shutting down because quorum was lost.\n02:10:09 HQ-HV02  The Cluster service is shutting down because quorum was lost.\n\nPS> Get-ClusterQuorum\nCluster   QuorumResource\nHQ-CL01   (none)",
      },
      {
        id: "status",
        title: "State after the outage",
        kind: "log",
        body:
          "PS> Get-ClusterSharedVolumeState\nName      Node      StateInfo\nVolume1   HQ-HV01   Direct\nVolume1   HQ-HV02   FileSystemRedirected\n\nPS> Get-PhysicalDisk | Select FriendlyName, HealthStatus\nAll 8 drives: Healthy",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "All eight drives are healthy. Why did the cluster stop when the switch rebooted?",
        options: [
          { id: "a", label: "The cluster has two nodes and no witness. When the nodes lost sight of each other, neither held a majority of votes, so the cluster shut down to avoid two halves running at once." },
          { id: "b", label: "Storage Spaces Direct lost its mirror copies because the switch rebooted." },
          { id: "c", label: "The ReFS volume failed its checksum and took the cluster down." },
          { id: "d", label: "Cluster-Aware Updating restarted both nodes at once." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the cluster still needs quorum. A two-node cluster needs a witness, such as a file share or a cloud witness, or it stops when one node fails. Get-ClusterQuorum shows no quorum resource, and the log says quorum was lost.",
      },
      {
        id: "witness",
        kind: "single",
        lesson: 1,
        prompt: "Which command gives HQ-CL01 a cloud witness?",
        options: [
          { id: "a", label: "Set-ClusterQuorum -CloudWitness -AccountName \"<storage account>\" -AccessKey \"<key>\"" },
          { id: "b", label: "Enable-ClusterStorageSpacesDirect" },
          { id: "c", label: "Add-ClusterSharedVolume -Name \"Cluster Disk 2\"" },
          { id: "d", label: "Invoke-CauRun -ClusterName HQ-CL01" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Set-ClusterQuorum -CloudWitness is how a two-node cluster gets its tie-breaker. Enable-ClusterStorageSpacesDirect builds the pool, Add-ClusterSharedVolume makes a CSV (lesson 2) and Invoke-CauRun patches (lesson 5); none of them adds a vote.",
      },
      {
        id: "nodes",
        kind: "table",
        lesson: 1,
        prompt: "Dev asks how many nodes each resiliency type needs. Fill in the minimum for each.",
        columns: ["Minimum nodes"],
        rows: [
          { id: "two", label: "Two-way mirror", cells: [{ id: "two-nodes", column: "Minimum nodes" }] },
          { id: "three", label: "Three-way mirror", cells: [{ id: "three-nodes", column: "Minimum nodes" }] },
          { id: "parity", label: "Dual parity", cells: [{ id: "parity-nodes", column: "Minimum nodes" }] },
        ],
        options: [
          { id: "n1", label: "1 node" },
          { id: "n2", label: "2 nodes" },
          { id: "n3", label: "3 nodes" },
          { id: "n4", label: "4 nodes" },
          { id: "n16", label: "16 nodes" },
        ],
        answer: { "two-nodes": "n2", "three-nodes": "n3", "parity-nodes": "n4" },
        explanation:
          "Lesson 1: a two-way mirror needs 2 or more nodes, a three-way mirror needs 3 or more and dual parity needs 4. Choosing a resiliency level the node count cannot support is a listed mistake. Nested resiliency is the option that lets a two-node cluster survive two failures at once.",
      },
      {
        id: "csv",
        kind: "multi",
        lesson: 2,
        prompt:
          "Get-ClusterSharedVolumeState shows Volume1 as FileSystemRedirected on HQ-HV02. Select every statement that is true.",
        options: [
          { id: "a", label: "HQ-HV02 is sending its I/O over the network through the coordinator node instead of directly to storage." },
          { id: "b", label: "It is slower than direct I/O and is a sign that something is wrong or that maintenance is underway." },
          { id: "c", label: "Every node sees the volume under the same path, C:\\ClusterStorage\\Volume1." },
          { id: "d", label: "ReFS is Microsoft's recommended file system for S2D volumes that hold virtual machines." },
          { id: "e", label: "It is harmless and never worth investigating." },
          { id: "f", label: "ReFS needs a long chkdsk after every restart." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: redirected I/O routes data over the network through the coordinator node, is slower and signals a fault or maintenance. CSV paths are the same on every node, and ReFS is recommended for S2D VM volumes and repairs online instead of running a long chkdsk.",
      },
      {
        id: "replica",
        kind: "single",
        lesson: 3,
        prompt:
          "Dev wants the file data copied to Dallas, about 40 ms away. What do you recommend and what do you tell Dev?",
        options: [
          { id: "a", label: "Use asynchronous Storage Replica, because the link is too slow for synchronous. Warn that the most recent writes can be lost in a failure and that replication is not a backup." },
          { id: "b", label: "Use synchronous replication, because it never loses data and works well over any distance." },
          { id: "c", label: "Use Storage Replica and mount the Dallas volume for staff to read now." },
          { id: "d", label: "Skip backups, because replication copies deleted files safely." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: synchronous replication waits for the second site and suits a round trip of about 5 ms or less, so 40 ms calls for asynchronous. The destination volume is not available while replication runs, and deleted files and ransomware replicate too.",
      },
      {
        id: "local",
        kind: "multi",
        lesson: 4,
        prompt: "Should HQ replace the cluster with Azure Local? Select every statement that is true about it.",
        options: [
          { id: "a", label: "It is billed per physical core, per month, through an Azure subscription." },
          { id: "b", label: "It runs on validated hardware from Microsoft partners." },
          { id: "c", label: "It is registered with Azure through Azure Arc and must connect to Azure periodically." },
          { id: "d", label: "It was previously called Azure Stack HCI." },
          { id: "e", label: "It is a Windows Server edition you buy once, like Datacenter." },
          { id: "f", label: "It runs in Microsoft's datacenters, so your own hardware is not needed." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: Azure Local is a separate operating system and subscription service on your own validated hardware, managed from Azure through Arc. For a small company with a few servers, plain Windows Server with Hyper-V is simpler and cheaper, so the answer to Dev is: fix the witness first.",
      },
      {
        id: "cau",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for patching HQ-CL01 by hand in a safe order, one node at a time.",
        items: [
          { id: "resume1", label: "Resume HQ-HV01 and wait for the storage to finish resynchronizing" },
          { id: "healthy", label: "Check the cluster is healthy, the witness is online and Test-CauSetup passes" },
          { id: "drain2", label: "Suspend HQ-HV02 with -Drain, install updates and restart it" },
          { id: "drain1", label: "Suspend HQ-HV01 with -Drain, install updates and restart it" },
          { id: "resume2", label: "Resume HQ-HV02, wait for resync, then read the update report" },
        ],
        answer: ["healthy", "drain1", "resume1", "drain2", "resume2"],
        explanation:
          "Lesson 5: check health first, drain and patch one node, bring it back and wait for the storage to resync before touching the next. Rebooting both nodes of a two-node cluster at once, or starting while storage is still resyncing, is a listed mistake.",
      },
      {
        id: "resync",
        kind: "single",
        lesson: 5,
        prompt:
          "HQ-HV01 is back from patching but the storage is still repairing its mirror copies. A colleague wants to patch HQ-HV02 now to finish before lunch. What do you say?",
        options: [
          { id: "a", label: "Wait until the storage has finished resynchronizing. Taking the other node down now could leave only one copy of the data while the other is still being rebuilt." },
          { id: "b", label: "Go ahead, because the witness protects the data." },
          { id: "c", label: "Go ahead, but turn off -RequireAllNodesOnline so CAU does not complain." },
          { id: "d", label: "Restart both nodes together to be sure they match." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Cluster-Aware Updating waits for S2D to finish resynchronizing before moving to the next node. A witness protects quorum, not data, and S2D is not a backup (lesson 1). Patch at a quiet time because a two-node cluster has no spare redundancy while one node is out.",
      },
    ],
  },

  {
    path: "windows-administration",
    module: "cloud-backup-and-recovery",
    slug: "protect-servers-with-cloud-backup",
    ticket: {
      id: "REQ-2069",
      title: "Protect Servers With Cloud Backup",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Set up cloud backup and a tested recovery plan for our critical servers: the file server HQ-FS01 and the reporting VM vm-report01. Tell me what would let us down in a real disaster.",
      requirements: [
        "Use the evidence on this page: Priya's note, the planned vault settings and the notes from last week's trial.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Backups and disaster recovery\n\nHi,\nvm-report01 runs in East US and HQ-FS01 is on premises. We can lose at most a day of file changes, but the reporting VM must be back within an hour if East US goes down. Last year someone deleted a vault by mistake and the auditors were not happy. Please set up backup for both servers and make sure we can prove recovery works before the audit.\nThanks, Priya",
      },
      {
        id: "plan",
        title: "Planned setup",
        kind: "table",
        body:
          "Item | Value\nVault | rsv-prod-eastus, East US, locally redundant, soft delete off\nHQ-FS01 | MARS agent, daily at 22:00, 30 days, passphrase kept in the admin's notebook\nvm-report01 | Azure Backup, DefaultPolicy\nDisaster recovery | Replicate vm-report01 to West US 2 with Azure Site Recovery\nTrial note | Test failover ran last week into the production network 10.20.0.0/16 and the test VM was left running",
      },
    ],
    parts: [
      {
        id: "tool",
        kind: "single",
        lesson: 1,
        prompt: "Priya says both a lost day of file changes and ransomware on a server worry her. Which statement about replication and backup is right?",
        options: [
          { id: "a", label: "Replication copies changes continuously, so a deletion or encryption is copied too. Only a backup keeps older recovery points you can go back to." },
          { id: "b", label: "Replication is a backup, because the copy is stored in another region." },
          { id: "c", label: "A backup copies changes continuously and is always seconds behind." },
          { id: "d", label: "Backup and replication are the same service under two names." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: replication is not a backup, because it also copies a deletion or ransomware encryption. A backup keeps recovery points from earlier times. That is why vm-report01 needs both Azure Backup and Site Recovery.",
      },
      {
        id: "rpo",
        kind: "table",
        lesson: 1,
        prompt: "Match each requirement in Priya's note to the objective it describes.",
        columns: ["Objective"],
        rows: [
          { id: "files", label: "Lose at most a day of file changes", cells: [{ id: "files-obj", column: "Objective" }] },
          { id: "vm", label: "Reporting VM back within an hour", cells: [{ id: "vm-obj", column: "Objective" }] },
        ],
        options: [
          { id: "rpo", label: "RPO (recovery point objective)" },
          { id: "rto", label: "RTO (recovery time objective)" },
          { id: "ret", label: "Retention" },
        ],
        answer: { "files-obj": "rpo", "vm-obj": "rto" },
        explanation:
          "Lesson 1: RPO is how much data you can afford to lose, which backup frequency must meet, so a day of file changes means a daily backup. RTO is how long you can be down, which the restore or failover method must meet.",
      },
      {
        id: "vault",
        kind: "multi",
        lesson: 2,
        prompt: "Review the planned vault. Select every change you would make before protecting anything.",
        options: [
          { id: "a", label: "Choose the storage redundancy now, for example geo-redundant if cross-region restore is wanted, because it is hard to change once items are protected." },
          { id: "b", label: "Turn soft delete on, so a mistaken or malicious delete can be reversed." },
          { id: "c", label: "Consider an immutable vault, so recovery points cannot be shortened or removed early." },
          { id: "d", label: "Give the backup operators the Backup Operator role rather than a wide Contributor role on the vault." },
          { id: "e", label: "Turn soft delete off to save storage." },
          { id: "f", label: "Keep one vault for every environment so permissions are simple." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: decide redundancy first, keep soft delete on, use immutability against ransomware that targets backups and give the lowest role that works. Separate vaults per environment or compliance boundary let permissions and retention differ.",
      },
      {
        id: "region",
        kind: "single",
        lesson: 2,
        prompt: "vm-report01 is in East US. Where must the vault that backs it up be?",
        options: [
          { id: "a", label: "In East US, the same region as the VM. Geo-redundant storage keeps the extra copy in the paired region." },
          { id: "b", label: "In West US 2, so the backups are always in a different region." },
          { id: "c", label: "In any region, because vaults and VMs are not tied together." },
          { id: "d", label: "In the on-premises datacenter." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a vault protects items in its own region, so the vault for an Azure VM must be in the VM's region. Geo-redundant storage and cross-region restore are how the data also reaches the paired region.",
      },
      {
        id: "mars",
        kind: "multi",
        lesson: 3,
        prompt: "How should HQ-FS01 and vm-report01 be backed up? Select every statement that is true.",
        options: [
          { id: "a", label: "HQ-FS01 is on premises, so install the MARS agent, register it with the vault and choose the folders and schedule." },
          { id: "b", label: "The MARS passphrase must be saved somewhere safe and shared properly, because without it the data cannot be restored and Microsoft cannot recover it." },
          { id: "c", label: "vm-report01 is protected by enabling backup with a policy, which uses a snapshot and a small extension." },
          { id: "d", label: "A single file can be restored from a VM recovery point with file recovery, without restoring the whole VM." },
          { id: "e", label: "A passphrase kept in one person's notebook is fine." },
          { id: "f", label: "A backup that has never been restored is proven to work." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: use the MARS agent for files on a Windows server and enable backup on the VM itself. Save the passphrase safely, because losing it means losing the restore, and do a test restore, because a backup nobody restored is untested.",
      },
      {
        id: "asr",
        kind: "single",
        lesson: 4,
        prompt: "Which statement about Azure Site Recovery for vm-report01 is right?",
        options: [
          { id: "a", label: "It replicates the VM to another region for a fast restart, but it is not a long-term backup, so keep Azure Backup as well. The target network and DNS also need to be planned." },
          { id: "b", label: "It replaces backup, because it keeps years of recovery points." },
          { id: "c", label: "It needs no target network, because failed-over VMs find each other by themselves." },
          { id: "d", label: "The replicated VM runs in the second region at all times and is billed like a running VM." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: Site Recovery gives a low RPO and a fast restart and keeps recovery points for only a few days. The target VM is not running until failover, and a recovery plan must cover the network, IP addresses and DNS.",
      },
      {
        id: "test",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps of a safe test failover for vm-report01 in order.",
        items: [
          { id: "check", label: "Sign in from a test client and confirm the report application works, not only that the VM booted" },
          { id: "net", label: "Prepare an isolated test virtual network that cannot reach production" },
          { id: "record", label: "Record the actual recovery time and compare it with the one-hour RTO" },
          { id: "start", label: "Start the test failover into the isolated network from a chosen recovery point" },
          { id: "cleanup", label: "Run the cleanup test failover so the test VM is deleted" },
        ],
        answer: ["net", "start", "check", "cleanup", "record"],
        explanation:
          "Lesson 5: test in an isolated network, check the application and not just the boot, clean up so the test machines do not keep costing money and record the actual time. Last week's trial used the production network and left the VM running, which are both listed mistakes.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "account-security",
    slug: "secure-accounts-after-an-audit",
    ticket: {
      id: "REQ-2047",
      title: "Secure Accounts After an Audit",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The auditors found weak passwords and a shared service account. Fix both before their follow-up visit, and make sure our administrators are held to a stricter standard than everyone else.",
      requirements: [
        "Use the evidence on this page: the audit findings, the current domain policy and the account review.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "findings",
        title: "Audit findings",
        kind: "note",
        body:
          "1. Domain password minimum length is 7. Target: 14 characters.\n2. Accounts never lock. Target: lock after 10 failed attempts for 15 minutes.\n3. IT staff use their daily accounts as Domain Admins.\n4. The backup software on HQ-BK01 and HQ-BK02 runs as svc-backup, one shared account whose password is on a sticky note.\n5. Administrators must have a 20-character minimum.",
      },
      {
        id: "policy",
        title: "Get-ADDefaultDomainPasswordPolicy (today)",
        kind: "log",
        body:
          "ComplexityEnabled          : True\nLockoutDuration            : 00:30:00\nLockoutObservationWindow   : 00:30:00\nLockoutThreshold           : 0\nMaxPasswordAge             : 90.00:00:00\nMinPasswordAge             : 0.00:00:00\nMinPasswordLength          : 7\nPasswordHistoryCount       : 24",
      },
      {
        id: "review",
        title: "Account review",
        kind: "table",
        body:
          "Account | Member of | Used for\njsmith | Domain Admins | Email, browsing and administration\nsvc-backup | Domain Admins | Backup software on HQ-BK01 and HQ-BK02, password never expires\nAdmins | Domain Admins group | 4 IT staff",
      },
    ],
    parts: [
      {
        id: "domain-policy",
        kind: "table",
        lesson: 1,
        prompt: "Choose the value to set for each setting in the Default Domain Policy to meet the audit findings.",
        columns: ["Value"],
        rows: [
          { id: "length", label: "Minimum password length", cells: [{ id: "length-v", column: "Value" }] },
          { id: "threshold", label: "Account lockout threshold", cells: [{ id: "threshold-v", column: "Value" }] },
          { id: "duration", label: "Account lockout duration", cells: [{ id: "duration-v", column: "Value" }] },
        ],
        options: [
          { id: "l14", label: "14 characters" },
          { id: "t10", label: "10 invalid attempts" },
          { id: "d15", label: "15 minutes" },
          { id: "zero", label: "0" },
        ],
        answer: { "length-v": "l14", "threshold-v": "t10", "duration-v": "d15" },
        explanation:
          "Lessons 1 and 2: the audit's targets are a 14-character minimum, lockout after 10 failed attempts and a 15-minute lockout. A threshold of 0 means accounts never lock, and the lockout counter must reset in a time no longer than the duration.",
      },
      {
        id: "where",
        kind: "single",
        lesson: 1,
        prompt:
          "A colleague links a GPO with a 14-character password policy to the Workstations OU and says the domain is fixed. Is that right?",
        options: [
          { id: "a", label: "No. The password policy for domain users comes from the policy linked to the domain, normally the Default Domain Policy. A policy linked to an OU changes only the local accounts on the computers in it." },
          { id: "b", label: "Yes. Any GPO with password settings changes every domain user, wherever it is linked." },
          { id: "c", label: "Yes, but users must also be moved into the Workstations OU." },
          { id: "d", label: "No. Password policies can only be set with a fine-grained policy on the OU." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: there is one domain-wide password policy for domain user accounts. Linking a password policy to an OU changes only the local accounts on computers in that OU, and a fine-grained policy cannot be linked to an OU either (Lesson 5). New rules apply the next time each user changes a password.",
      },
      {
        id: "admin-accounts",
        kind: "multi",
        lesson: 3,
        prompt:
          "jsmith uses one account for email and Domain Admin work. Select the changes that fix this finding.",
        options: [
          { id: "separate", label: "Create a separate admin account (for example adm-jsmith) used only for administration, and remove jsmith from Domain Admins" },
          { id: "protected", label: "Put the admin accounts in Protected Users after testing" },
          { id: "deny", label: "Deny the admin accounts the right to log on locally to workstations" },
          { id: "small", label: "Keep Domain Admins very small and give narrower roles by delegation where possible" },
          { id: "keep", label: "Keep using jsmith for everything, but change the password more often" },
          { id: "shared", label: "Create one shared admin account for the whole IT team" },
        ],
        answer: ["separate", "protected", "deny", "small"],
        explanation:
          "Lesson 3: give each administrator two accounts so a phished daily account holds no admin rights, never sign in to workstations as a Domain Admin, apply least privilege, and consider Protected Users. A shared admin account has no owner, and more frequent changes do not remove the exposure.",
      },
      {
        id: "gmsa-order",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps to replace svc-backup with a gMSA in the right order.",
        items: [
          { id: "install", label: "On HQ-BK01 and HQ-BK02, restart, then run Install-ADServiceAccount and Test-ADServiceAccount, which should return True" },
          { id: "gmsa", label: "Create the gMSA with New-ADServiceAccount and the BackupServers group as the principals allowed to retrieve the password" },
          { id: "switch", label: "Set the backup service to run as CORP\\gmsa-backup$ with a blank password, then disable the old svc-backup account" },
          { id: "kds", label: "Create the KDS root key (once per forest) and create a group containing HQ-BK01 and HQ-BK02" },
        ],
        answer: ["kds", "gmsa", "install", "switch"],
        explanation:
          "Lesson 4: a gMSA needs a KDS root key, a group of the servers allowed to retrieve its password, and the account itself. Each server must pick up its new group membership (restart) before Install-ADServiceAccount works. Only then switch the service over and disable the old shared account.",
      },
      {
        id: "gmsa-fault",
        kind: "single",
        lesson: 4,
        prompt:
          "On HQ-BK02, Test-ADServiceAccount returns False. HQ-BK02 was added to BackupServers a minute ago. What is the most likely cause?",
        options: [
          { id: "a", label: "HQ-BK02 has not been restarted since it joined BackupServers, so it cannot retrieve the managed password yet." },
          { id: "b", label: "gMSAs cannot run on more than one server." },
          { id: "c", label: "The gMSA's 240-character password must be typed into the service on HQ-BK02." },
          { id: "d", label: "The gMSA name must be removed of its trailing $ before use." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a server picks up a new group membership only after it restarts, so restart it. A gMSA can be used by several servers, nobody types its password, and its name ends in $.",
      },
      {
        id: "fgpp",
        kind: "multi",
        lesson: 5,
        prompt:
          "Admins need a 20-character minimum while everyone else keeps 14. Select the statements that are true of the right fix.",
        options: [
          { id: "pso", label: "Create a Password Settings Object, and set every value in it, because it replaces the domain policy for its target" },
          { id: "group", label: "Apply it to the Domain Admins group (a global security group) or to the admin users directly" },
          { id: "precedence", label: "If two PSOs apply, the one with the lowest precedence number wins" },
          { id: "check", label: "Check the result with Get-ADUserResultantPasswordPolicy -Identity adm-jsmith" },
          { id: "ou", label: "Apply it to the Admin Accounts OU, which is how a PSO targets users" },
          { id: "add", label: "Set only the 20-character length, because a PSO adds to the domain policy" },
        ],
        answer: ["pso", "group", "precedence", "check"],
        explanation:
          "Lesson 5: a PSO applies to users or global security groups, never an OU, and it replaces the domain policy for its target, so set every value. The lowest precedence number wins, and Get-ADUserResultantPasswordPolicy shows what actually applies.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "endpoint-protection",
    slug: "configure-and-verify-endpoint-protection",
    ticket: {
      id: "REQ-2049",
      title: "Configure and Verify Endpoint Protection",
      priority: "Normal",
      from: "Dev Patel, IT Manager",
      request:
        "Antivirus settings vary across machines. Standardize them and prove they're protected: real-time protection and tamper protection on, a weekly full scan on Sundays at 3 AM, an exclusion only for D:\\SQLData on the SQL server, signatures no older than a day, and a test detection with the EICAR test file.",
      requirements: [
        "Use the evidence on this page: Dev's message, the Defender status of three machines and the detection log.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "message",
        title: "Dev's message",
        kind: "email",
        body:
          "Subject: antivirus is a mess\n\nWe have three kinds of machine: the SQL server (SQL01), the file server (FS01) and the finance laptops. Someone told me a developer turned real-time protection off on one machine \"because the app was slow\", and someone else excluded all of C:\\ on another. I want one standard, and I want to be able to prove it is working, not just assume it.\nDev",
      },
      {
        id: "status",
        title: "Get-MpComputerStatus on three machines",
        kind: "log",
        body:
          "PS> Get-MpComputerStatus | Select AMServiceEnabled, RealTimeProtectionEnabled, IsTamperProtected, AntivirusSignatureLastUpdated\n\nSQL01    True   True    False   12/19/2026 6:02 AM\nFS01     True   False   True    12/12/2026 4:40 PM\nLT-FIN07 True   True    True    12/19/2026 7:15 AM\n\nPS> (Get-MpPreference).ExclusionPath   # on FS01\nC:\\\nD:\\Shares",
      },
      {
        id: "detections",
        title: "Detection log on LT-FIN07",
        kind: "log",
        body:
          "Microsoft-Windows-Windows Defender/Operational\n12/19 08:41  Event 1116  Malware detected: Virus:DOS/EICAR_Test_File  Path: C:\\Users\\mgrant\\Downloads\\eicar.com\n12/19 08:41  Event 1117  Action taken: Quarantine\n12/19 10:12  Event 1116  Malware detected: Trojan:Win32/Wacatac  Path: C:\\Users\\mgrant\\Downloads\\invoice_1209.exe  Source: email attachment\n12/19 10:12  Event 1117  Action taken: Quarantine\n12/19 11:30  Outbound connections from LT-FIN07 to an unfamiliar address on port 4444 (firewall log)",
      },
    ],
    parts: [
      {
        id: "read-status",
        kind: "table",
        lesson: 1,
        prompt: "Read the status table. What is the problem on each machine?",
        columns: ["Finding"],
        rows: [
          { id: "sql", label: "SQL01", cells: [{ id: "sql-find", column: "Finding" }] },
          { id: "fs", label: "FS01", cells: [{ id: "fs-find", column: "Finding" }] },
          { id: "lt", label: "LT-FIN07", cells: [{ id: "lt-find", column: "Finding" }] },
        ],
        options: [
          { id: "tamper", label: "Tamper protection is off" },
          { id: "rtp", label: "Real-time protection is off and signatures are a week old" },
          { id: "ok", label: "Protection is on and signatures are current" },
        ],
        answer: { "sql-find": "tamper", "fs-find": "rtp", "lt-find": "ok" },
        explanation:
          "Lesson 1: read RealTimeProtectionEnabled and the signature date, not the green tick in Windows Security. FS01 has real-time protection off and signatures from 12 December; SQL01 protects files but IsTamperProtected is False (lesson 3).",
      },
      {
        id: "fix-fs",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps in order to bring FS01 back to a protected state.",
        items: [
          { id: "verify", label: "Check Get-MpComputerStatus again for RealTimeProtectionEnabled and the signature date" },
          { id: "update", label: "Pull the latest signatures with Update-MpSignature" },
          { id: "rtp", label: "Turn real-time protection on with Set-MpPreference -DisableRealtimeMonitoring $false" },
          { id: "status", label: "Read the current state with Get-MpComputerStatus" },
        ],
        answer: ["status", "rtp", "update", "verify"],
        explanation:
          "Lesson 1: read the state, turn real-time protection back on, update the signatures, and then check again instead of assuming the change worked.",
      },
      {
        id: "scan-schedule",
        kind: "single",
        lesson: 2,
        prompt: "Which command sets a full scan every Sunday at 3 AM?",
        options: [
          { id: "a", label: "Set-MpPreference -ScanScheduleDay 1 -ScanScheduleTime 03:00:00 -ScanParameters FullScan" },
          { id: "b", label: "Set-MpPreference -ScanScheduleDay 7 -ScanScheduleTime 03:00:00 -ScanParameters FullScan" },
          { id: "c", label: "Set-MpPreference -ScanScheduleDay 0 -ScanScheduleTime 03:00:00 -ScanParameters QuickScan" },
          { id: "d", label: "Start-MpScan -ScanType FullScan" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: scan day 1 is Sunday (0 is every day, 7 is Saturday, 8 never). Start-MpScan runs a scan once by hand and sets no schedule.",
      },
      {
        id: "exclusions",
        kind: "multi",
        lesson: 2,
        prompt: "Dev wants an exclusion only for D:\\SQLData on SQL01. Select every statement that is true.",
        options: [
          { id: "a", label: "Add it with Add-MpPreference -ExclusionPath 'D:\\SQLData' on SQL01 only." },
          { id: "b", label: "The C:\\ exclusion on FS01 should be removed, because it hides everything on the drive from Defender." },
          { id: "c", label: "D:\\Shares on FS01 should be removed, because a folder users can write to lets malware hide there." },
          { id: "d", label: "Excluding the same folder on every machine is simpler and just as safe." },
          { id: "e", label: "Follow the database vendor's guidance on which folders and processes to exclude." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lesson 2: keep exclusions few and narrow, never a whole drive or a user-writable share, and set one only on the machine that needs it, following the vendor's guidance. Remove-MpPreference -ExclusionPath removes the wrong ones.",
      },
      {
        id: "tamper",
        kind: "multi",
        lesson: 3,
        prompt: "SQL01 reports IsTamperProtected False. Select every correct statement about tamper protection.",
        options: [
          { id: "a", label: "For a managed fleet, turn it on once from the central console such as Intune or the Microsoft Defender portal." },
          { id: "b", label: "It cannot be turned on with Group Policy or a PowerShell cmdlet." },
          { id: "c", label: "With it on, Set-MpPreference -DisableRealtimeMonitoring $true leaves real-time protection running." },
          { id: "d", label: "It lets a local administrator switch Defender off, but only from an elevated prompt." },
          { id: "e", label: "A GPO setting under Microsoft Defender Antivirus is the way to enable it." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: tamper protection blocks changes to Defender's key settings even from local administrators, and it is set from Windows Security on one device or centrally from a console, never by Group Policy or a cmdlet.",
      },
      {
        id: "edr",
        kind: "table",
        lesson: 4,
        prompt: "Dev asks what Defender for Endpoint adds. Match each item to its place.",
        columns: ["Belongs to"],
        rows: [
          { id: "sense", label: "The Sense service, onboarding state 1", cells: [{ id: "sense-c", column: "Belongs to" }] },
          { id: "scan", label: "Scanning files as they are opened on one machine", cells: [{ id: "scan-c", column: "Belongs to" }] },
          { id: "iso", label: "Isolating a device from the network from the portal", cells: [{ id: "iso-c", column: "Belongs to" }] },
        ],
        options: [
          { id: "mde", label: "Defender for Endpoint (cloud EDR service)" },
          { id: "av", label: "Defender Antivirus (on the device)" },
          { id: "fw", label: "Windows Firewall (network rules on the device)" },
        ],
        answer: { "sense-c": "mde", "scan-c": "av", "iso-c": "mde" },
        explanation:
          "Lesson 4: Defender Antivirus scans on the device; Defender for Endpoint is the cloud EDR service whose sensor is the Sense service, and it offers response actions such as isolation.",
      },
      {
        id: "respond",
        kind: "multi",
        lesson: 5,
        prompt:
          "Read the detection log on LT-FIN07. The EICAR detection was the planned test. Select every correct response to the later events.",
        options: [
          { id: "a", label: "The EICAR detection and quarantine prove protection works; it needs no further action." },
          { id: "b", label: "Treat the Wacatac detection as real: find where it came from (an email attachment) and whether others received it." },
          { id: "c", label: "The outbound connections on port 4444 after the detection are a sign of compromise: isolate the machine and escalate." },
          { id: "d", label: "Add an exclusion for the Downloads folder to stop the alerts." },
          { id: "e", label: "Close the ticket because the file was quarantined." },
          { id: "f", label: "Record the time, machine, path, threat name and action in the ticket." },
        ],
        answer: ["a", "b", "c", "f"],
        explanation:
          "Lesson 5: EICAR is the harmless way to test protection. A quarantine is not the end: find the source, treat signs it ran, such as odd outbound connections, as a compromise, isolate and escalate, and never add an exclusion just to stop an alert.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "security-hardening",
    slug: "harden-a-server-to-a-baseline",
    ticket: {
      id: "INC-2052",
      title: "Harden a Server to a Baseline",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "HQ-FS01 failed a security review. Bring it up to a recognized baseline and document every exception: SMBv1 disabled, NTLMv1 refused, audit policy per the baseline, and a before and after compliance score.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server's current settings and the exception register.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: HQ-FS01 review\n\nThe reviewer says HQ-FS01 does not meet our baseline. It is our busiest file server and the label scanner on the second floor still saves to it, so please do not break it. I would like a score from before and after, and a list of anything we choose not to fix with the reason and who agreed.\nPriya",
      },
      {
        id: "state",
        title: "Current state of HQ-FS01",
        kind: "log",
        body:
          "PS> Get-SmbServerConfiguration | Select EnableSMB1Protocol, EnableSMB2Protocol, RequireSecuritySignature\nTrue  True  False\n\nPS> Get-ItemProperty HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa -Name LmCompatibilityLevel\nLmCompatibilityLevel : 1\n\nPS> auditpol /get /subcategory:\"Logon\"\nLogon   No Auditing\n\nServer role: member server (not a domain controller). OU: Servers. Baseline in use: none.",
      },
      {
        id: "register",
        title: "Exception register (draft)",
        kind: "table",
        body:
          "Setting | Baseline wants | HQ-FS01 | Reason | Owner | Review date\nSMBv1 disabled | Disabled | Enabled | Label scanner on floor 2 saves scans over SMBv1 | (empty) | (empty)\nAudit Logon | Success and Failure | No auditing | (none yet) | (empty) | (empty)",
      },
    ],
    parts: [
      {
        id: "choose-baseline",
        kind: "single",
        lesson: 2,
        prompt: "Which CIS Benchmark profile fits HQ-FS01, and where do you start?",
        options: [
          { id: "a", label: "The Member Server profile, Level 1" },
          { id: "b", label: "The Domain Controller profile, Level 2, to be as strict as possible" },
          { id: "c", label: "The Member Server profile, Level 2, on day one" },
          { id: "d", label: "The Benchmark for an older Windows Server version, which is close enough" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: pick the profile that matches the role (HQ-FS01 is a member server) and start at Level 1, which is meant to have little effect on how the server works. Level 2 can break things nobody tested.",
      },
      {
        id: "read-state",
        kind: "table",
        lesson: 1,
        prompt: "Read the current state. What does each setting show against the baseline?",
        columns: ["Finding"],
        rows: [
          { id: "smb", label: "EnableSMB1Protocol True", cells: [{ id: "smb-f", column: "Finding" }] },
          { id: "lm", label: "LmCompatibilityLevel 1", cells: [{ id: "lm-f", column: "Finding" }] },
          { id: "aud", label: "Logon: No Auditing", cells: [{ id: "aud-f", column: "Finding" }] },
        ],
        options: [
          { id: "legacy", label: "Old protocol still enabled" },
          { id: "weak", label: "Allows NTLMv1; baseline wants NTLMv2 only (5)" },
          { id: "log", label: "Missing audit evidence for sign-ins" },
        ],
        answer: { "smb-f": "legacy", "lm-f": "weak", "aud-f": "log" },
        explanation:
          "Lessons 1, 2 and 5: SMBv1 is a legacy item to remove, LmCompatibilityLevel 5 means send NTLMv2 only and refuse LM and NTLM, and the baseline turns on audit subcategories such as Logon.",
      },
      {
        id: "stig-order",
        kind: "order",
        lesson: 3,
        prompt: "A contract asks for the DISA STIG as well. Put the steps in order.",
        items: [
          { id: "fix", label: "Fix each Open item or document it as an exception" },
          { id: "find", label: "Find the STIG that matches this Windows Server version and check it is the current release" },
          { id: "scan", label: "Scan or review the server and record each rule in the checklist" },
          { id: "import", label: "Import the policy package into a test GPO" },
        ],
        answer: ["find", "import", "scan", "fix"],
        explanation:
          "Lesson 3: find the right STIG, import the policy package into a test GPO, scan or review the server, then fix or document each Open item. CAT I findings come first.",
      },
      {
        id: "tools",
        kind: "multi",
        lesson: 4,
        prompt: "Select every correct statement about Microsoft's Security Compliance Toolkit.",
        options: [
          { id: "a", label: "Policy Analyzer shows the differences between the baseline GPOs and the server's current policy before you change anything." },
          { id: "b", label: "The Member Server GPO is the one for HQ-FS01; the Domain Controller GPO is not." },
          { id: "c", label: "Import the GPO backup into a test OU first, for example with Import-GPO." },
          { id: "d", label: "LGPO.exe settings applied locally always beat a domain GPO." },
          { id: "e", label: "Link the baseline GPO to the whole domain on day one so nothing is missed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: measure with Policy Analyzer, use the GPO that matches the role and import into a test OU first. A domain GPO can overwrite local policy, and linking to the whole domain on day one is a listed mistake.",
      },
      {
        id: "apply",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for hardening HQ-FS01 in order.",
        items: [
          { id: "measure", label: "Measure again and record the after score and the exceptions" },
          { id: "backup", label: "Back up first: a snapshot and Backup-GPO" },
          { id: "pilot", label: "Apply the baseline to a pilot, one setting group at a time" },
          { id: "inventory", label: "Inventory the role and what uses the server, such as the label scanner" },
          { id: "test", label: "Test the real jobs: shares, backups and the scanner" },
        ],
        answer: ["inventory", "backup", "pilot", "test", "measure"],
        explanation:
          "Lesson 5: inventory, back up, pilot, test what the server is for (not just that it boots), then measure. Changing many settings at once hides which one broke something.",
      },
      {
        id: "exceptions",
        kind: "multi",
        lesson: 5,
        prompt:
          "The label scanner still needs SMBv1. Select every correct way to handle it.",
        options: [
          { id: "a", label: "Turn on SMB auditing first to confirm who still uses SMBv1, and plan to replace or update the scanner." },
          { id: "b", label: "Record an exception with the reason, an owner, a risk note and a review date." },
          { id: "c", label: "Put the exception in an override GPO linked only to the affected server, not in the shared baseline." },
          { id: "d", label: "Leave SMBv1 on and say nothing, because the score is fine." },
          { id: "e", label: "Edit the shared baseline GPO to allow SMBv1 on every server." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 5 and 6: check who uses a protocol before turning it off, document each exception with an owner, reason and review date, and keep it in an override for the affected server. Editing the shared baseline silently weakens it everywhere.",
      },
      {
        id: "rollout",
        kind: "multi",
        lesson: 6,
        prompt: "After HQ-FS01, the baseline goes to the other 40 servers. Select every correct step.",
        options: [
          { id: "a", label: "Put servers in OUs by role and link each baseline GPO to its role's OU." },
          { id: "b", label: "Use a pilot ring of low-risk servers and wait a full business cycle before the next ring." },
          { id: "c", label: "Apply the member-server baseline to the domain controllers too, to save time." },
          { id: "d", label: "Test the rollback: unlinking a GPO does not always revert every setting." },
          { id: "e", label: "Re-run the compliance check on a schedule to catch drift." },
          { id: "f", label: "Wait one day between rings." },
        ],
        answer: ["a", "b", "d", "e"],
        explanation:
          "Lesson 6: scope by role, roll out in rings with enough time for weekly and monthly jobs to run, test the way back in the lab and measure drift. A member-server baseline does not belong on a domain controller.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "windows-platform-security-lifecycle",
    slug: "enforce-ldap-signing-without-an-outage",
    ticket: {
      id: "CHG-2057",
      title: "Enforce LDAP Signing Without an Outage",
      priority: "High",
      from: "Marcus Webb, Infrastructure Manager",
      request:
        "Before Microsoft's enforcement date we must require LDAP signing on our domain controllers, and nothing may stop working when we do. Use the domain controller logs to find who still makes unsigned binds, decide what to do about each one, and set out a safe order of work. Keep an eye on the other platform changes while you are there.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the Directory Service log excerpt and the client register.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: LDAP signing\n\nHi,\nI would like to switch on 'Require signing' on the domain controllers this Friday evening so it is done before the date Microsoft has announced. DC02 is the quiet one, so we could just look at that one. Month-end payroll runs on the 30th. I also keep reading about RC4 and old SMB; please tell me what we would need to check for those.\nThanks, Marcus",
      },
      {
        id: "log",
        title: "Directory Service log, DC01 (after enabling LDAP interface event logging)",
        kind: "log",
        body:
          "TimeCreated          Id    Client               Account\n2026-12-14 08:12     2889  192.0.2.41:50211     CORP\\svc-hrportal\n2026-12-14 09:03     2889  192.0.2.77:38822     CORP\\svc-wiki\n2026-12-14 10:40     2889  192.0.2.90:1033      CORP\\scan-mfp3\n2026-12-15 00:00     2887  summary: 3 unsigned binds in the last 24 hours\n\nNote: nothing has been enabled yet on DC02.",
      },
      {
        id: "clients",
        title: "Client register",
        kind: "table",
        body:
          "Account | What it is | What its owner says\nsvc-hrportal | HR web portal | Has a setting to connect with LDAPS on port 636\nsvc-wiki | Linux wiki server | Client library can use signed binds if told to\nscan-mfp3 | Old multifunction scanner | Last firmware is from 2014; only does simple binds on port 389; no LDAPS\n\nKerberos sample from DC01, event 4769 (Ticket Encryption Type):\n0x11 | 0x12 | 0x17",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 3,
        prompt: "Marcus wants to require signing this Friday. What is the right first move?",
        options: [
          { id: "a", label: "Turn on LDAP interface event logging on every domain controller and read event 2889, then fix clients before enforcing." },
          { id: "b", label: "Require signing on DC01 and DC02 this Friday evening and see who complains." },
          { id: "c", label: "Require signing on DC02 only, because it is the quiet one." },
          { id: "d", label: "Set channel binding to Always first, because it is the stronger setting." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the safe method is log, find, fix, enforce. Event 2889 names each client that makes an unsigned or clear-text bind. Enforcing first is how outages happen, and every domain controller has to be checked, not one.",
      },
      {
        id: "fixes",
        kind: "table",
        lesson: 3,
        prompt: "Choose the fix for each client in the log.",
        columns: ["Fix"],
        rows: [
          { id: "hr", label: "svc-hrportal (can use LDAPS on port 636)", cells: [{ id: "hr-f", column: "Fix" }] },
          { id: "wiki", label: "svc-wiki (client can sign if configured)", cells: [{ id: "wiki-f", column: "Fix" }] },
          { id: "mfp", label: "scan-mfp3 (2014 firmware, simple binds only)", cells: [{ id: "mfp-f", column: "Fix" }] },
        ],
        options: [
          { id: "ldaps", label: "Switch the application to LDAPS" },
          { id: "sign", label: "Turn on signing in the client's LDAP settings" },
          { id: "replace", label: "Replace it, with an owner and an end date for the exception" },
          { id: "ignore", label: "Ignore it, because it only appears once a day" },
        ],
        answer: { "hr-f": "ldaps", "wiki-f": "sign", "mfp-f": "replace" },
        explanation:
          "Lesson 3: fix each client by turning on signing or switching to LDAPS in the application, and replace what cannot be fixed. A device that can do neither needs a documented exception with an owner and a date.",
      },
      {
        id: "ready",
        kind: "multi",
        lesson: 3,
        prompt: "Select everything that must be true before 'Require signing' is set.",
        options: [
          { id: "a", label: "Logging is on for every domain controller, not just DC01." },
          { id: "b", label: "No unsigned or clear-text bind events have appeared for a full business cycle, including month-end." },
          { id: "c", label: "Application owners have been told the date and what to do if a bind fails." },
          { id: "d", label: "Event log watching continues after enforcement." },
          { id: "e", label: "The change is made late on a Friday so a weekend gives time to recover." },
          { id: "f", label: "Only DC01's log has been read, since clients use the first controller." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: clients may use any domain controller, the evidence has to stay quiet across a full cycle such as month-end, owners need the date, and failures after enforcement show up as application failures, so the watch continues. A Friday evening change with only one log read is how outages start.",
      },
      {
        id: "kerberos",
        kind: "table",
        lesson: 2,
        prompt: "Match each Ticket Encryption Type in the event 4769 sample to what it means.",
        columns: ["Means"],
        rows: [
          { id: "t11", label: "0x11", cells: [{ id: "t11-m", column: "Means" }] },
          { id: "t12", label: "0x12", cells: [{ id: "t12-m", column: "Means" }] },
          { id: "t17", label: "0x17", cells: [{ id: "t17-m", column: "Means" }] },
        ],
        options: [
          { id: "aes128", label: "AES128" },
          { id: "aes256", label: "AES256" },
          { id: "rc4", label: "RC4, the weak type to find and fix" },
          { id: "ntlm", label: "NTLM fallback" },
        ],
        answer: { "t11-m": "aes128", "t12-m": "aes256", "t17-m": "rc4" },
        explanation:
          "Lesson 2: in event 4769, 0x11 and 0x12 are AES128 and AES256, and 0x17 is RC4. Audit RC4 first, find who still uses it, fix or replace them, and only then restrict.",
      },
      {
        id: "smb",
        kind: "order",
        lesson: 4,
        prompt: "The team also wants SMB 1 gone. Put the steps in a safe order.",
        items: [
          { id: "remove", label: "Remove the SMB1Protocol feature" },
          { id: "fix", label: "Fix or replace each client found, or record an exception with an owner and an end date" },
          { id: "audit", label: "Turn on SMB 1 auditing (Set-SmbServerConfiguration -AuditSmb1Access $true)" },
          { id: "watch", label: "Check connections afterwards with Get-SmbConnection and keep watching" },
          { id: "read", label: "Read the SMBServer Audit log to see who uses SMB 1" },
        ],
        answer: ["audit", "read", "fix", "remove", "watch"],
        explanation:
          "Lesson 4: audit first, read who uses it, deal with each client, only then remove the feature, and keep checking. Removing it blind breaks the old scanner that nobody remembered.",
      },
      {
        id: "secureboot",
        kind: "single",
        lesson: 1,
        prompt: "The Secure Boot certificate rollover is also in the register. What is the right rollout approach?",
        options: [
          { id: "a", label: "Back up BitLocker recovery keys, then roll out in rings (Test, Pilot, Broad) with an inventory by hardware model and virtual machines included." },
          { id: "b", label: "Wait for the expiry date, because machines stop booting that day." },
          { id: "c", label: "Test on one laptop model and roll out to every model." },
          { id: "d", label: "Skip virtual machines, because they have no firmware variables." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: machines keep booting after the expiry date, but firmware variables behave differently by model and in virtual machines, and a change to Secure Boot state can trigger a BitLocker recovery prompt. Back up the keys, inventory by model and use rings.",
      },
      {
        id: "register",
        kind: "multi",
        lesson: 5,
        prompt: "Select what each entry in the enforcement register needs.",
        options: [
          { id: "a", label: "A named owner." },
          { id: "b", label: "An event or query that finds the affected systems, so progress is a number." },
          { id: "c", label: "The enforcement date with a link to its source, reviewed every month." },
          { id: "d", label: "A note of the phase now (audit, opt-in, default or no way back)." },
          { id: "e", label: "A date copied from a forum post without a source." },
          { id: "f", label: "Nothing until the 'default on' date arrives." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: each item needs an owner, a detection method, a sourced date and a phase. Dates move, so unsourced dates mislead, and waiting for 'default on' means starting on the day it breaks.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "windows-firewall",
    slug: "lock-down-server-network-access",
    ticket: {
      id: "REQ-2048",
      title: "Lock Down Server Network Access",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Our servers accept traffic on far more ports than they need. Lock HQ-FS01 down to the required services only, log what is dropped and deploy the rules through Group Policy without locking the admins out.",
      requirements: [
        "Use the evidence on this page: Priya's note, the subnet plan and the rules found on HQ-FS01.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: file server exposure\n\nHi,\nThe pen test says HQ-FS01 answers on ports nobody asked for. Staff need the finance share. Only the admin team should be able to remote in. Someone also turned the firewall off on HQ-FS02 last month while troubleshooting and I do not think anyone turned it back on. Please sort this out without breaking the share.\nPriya",
      },
      {
        id: "subnets",
        title: "Subnet plan",
        kind: "table",
        body:
          "Network | Subnet | Notes\nStaff floor 1 | 192.168.10.0/24 | Needs the finance share\nStaff floor 2 | 192.168.30.0/24 | Needs the finance share\nAdmin | 192.168.20.0/24 | Admins and their RDP sessions\nGuest Wi-Fi | 192.168.40.0/24 | Must reach nothing on the servers\nPAW | 192.168.50.0/24 | Privileged access workstations for the domain controllers",
      },
      {
        id: "rules",
        title: "Enabled inbound allow rules found on HQ-FS01",
        kind: "log",
        body:
          "PS> Get-NetFirewallRule -Direction Inbound -Enabled True -Action Allow | Select-Object DisplayName, Profile\nDisplayName                                     Profile\nFile and Printer Sharing (SMB-In)               Domain, Private, Public\nRemote Desktop - User Mode (TCP-In)             Any\nLegacy backup agent (old product, uninstalled)  Domain\nHQ-FS01 RDP from admin subnet                   Domain\n\nPS> Get-NetFirewallProfile | Select-Object Name, Enabled, LogBlocked\nName    Enabled LogBlocked\nDomain  True    False\nPrivate True    False\nPublic  True    False",
      },
    ],
    parts: [
      {
        id: "profiles",
        kind: "table",
        lesson: 1,
        prompt: "Windows picks a firewall profile by network. Choose the profile each situation gets.",
        columns: ["Profile"],
        rows: [
          { id: "fs", label: "HQ-FS01 on the office network, able to reach its domain controller", cells: [{ id: "fs-p", column: "Profile" }] },
          { id: "cafe", label: "An admin's laptop on a coffee shop Wi-Fi the laptop has never seen", cells: [{ id: "cafe-p", column: "Profile" }] },
          { id: "home", label: "A laptop on a home network the user marked as trusted", cells: [{ id: "home-p", column: "Profile" }] },
        ],
        options: [
          { id: "domain", label: "Domain" },
          { id: "public", label: "Public" },
          { id: "private", label: "Private" },
        ],
        answer: { "fs-p": "domain", "cafe-p": "public", "home-p": "private" },
        explanation:
          "Lesson 1: Domain applies when the computer can reach a domain controller of its own domain, Private is a network you mark as trusted, and Public is everything else and the default for a new, unidentified network.",
      },
      {
        id: "fs02",
        kind: "single",
        lesson: 1,
        prompt: "HQ-FS02's firewall was switched off to troubleshoot a connection problem and left off. What is the right fix?",
        options: [
          { id: "a", label: "Turn the firewall back on for all three profiles, then find and add the missing rule for the connection that was failing." },
          { id: "b", label: "Leave it off because the network firewall protects the server." },
          { id: "c", label: "Turn it back on only for the Public profile." },
          { id: "d", label: "Turn it on, but allow all inbound traffic so nothing can break again." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: never turn the firewall off to fix a problem. If turning it off helps, find the missing rule, add it, then turn the firewall back on, and check all the profiles.",
      },
      {
        id: "logging",
        kind: "single",
        lesson: 1,
        prompt: "The pen test result cannot be explained because nothing is recorded when HQ-FS01 drops traffic. What do you change?",
        options: [
          { id: "a", label: "Turn on logging of dropped packets on the profiles, for example with Set-NetFirewallProfile -LogBlocked True." },
          { id: "b", label: "Turn on logging of allowed traffic only, so you see what works." },
          { id: "c", label: "Turn the firewall off so every packet shows up in the network trace." },
          { id: "d", label: "Nothing: dropped traffic is always logged by default." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: dropped traffic leaves no trace unless you turn logging on, and the log shows allowed or dropped traffic in pfirewall.log. Log dropped packets first so allowed traffic does not fill the disk.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 3,
        prompt: "Select every rule or action that belongs in the new HQ-FS01 policy.",
        options: [
          { id: "a", label: "Allow inbound TCP 445 from 192.168.10.0/24 and 192.168.30.0/24 on the Domain profile." },
          { id: "b", label: "Allow inbound TCP 3389 from 192.168.20.0/24 on the Domain profile." },
          { id: "c", label: "Disable the broad predefined \"Remote Desktop - User Mode (TCP-In)\" rule and the SMB rule that applies to every profile and every address." },
          { id: "d", label: "Remove the leftover rule from the uninstalled backup agent." },
          { id: "e", label: "Add a block rule for all inbound traffic so nothing else gets through." },
          { id: "f", label: "Allow TCP 445 from Any address so the guest Wi-Fi can reach the share too." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lessons 2 and 3: write the narrowest allow rules (right port, right addresses, right profile), and remove broad or stale rules, because a broad rule still allows everything. Inbound is already blocked by default, and a block rule beats every allow rule, so a block-all rule would lock out the share and the admins.",
      },
      {
        id: "broad",
        kind: "single",
        lesson: 3,
        prompt:
          "The scoped rule \"HQ-FS01 RDP from admin subnet\" exists, yet the pen test still reached Remote Desktop from the guest Wi-Fi. Why?",
        options: [
          { id: "a", label: "The broad predefined Remote Desktop rule is still enabled for Any address and allows the connection; the scoped rule does not remove it." },
          { id: "b", label: "Windows Firewall runs rules top to bottom and the broad rule is listed first." },
          { id: "c", label: "The scoped rule needs a matching outbound rule." },
          { id: "d", label: "The Domain profile does not apply to Remote Desktop." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: Windows Firewall has no rule order. Any matching allow rule lets traffic through, so the broad predefined rule must be disabled or narrowed, not just supplemented by a scoped one.",
      },
      {
        id: "dcports",
        kind: "table",
        lesson: 6,
        prompt: "The same audit covers the domain controllers. Match each service to the port it uses.",
        columns: ["Port"],
        rows: [
          { id: "kerb", label: "Kerberos", cells: [{ id: "kerb-p", column: "Port" }] },
          { id: "ldap", label: "LDAP", cells: [{ id: "ldap-p", column: "Port" }] },
          { id: "gc", label: "Global catalog", cells: [{ id: "gc-p", column: "Port" }] },
        ],
        options: [
          { id: "p88", label: "TCP 88" },
          { id: "p389", label: "TCP 389" },
          { id: "p3268", label: "TCP 3268" },
          { id: "p3389", label: "TCP 3389" },
        ],
        answer: { "kerb-p": "p88", "ldap-p": "p389", "gc-p": "p3268" },
        explanation:
          "Lesson 6: a domain controller uses Kerberos on 88, LDAP on 389 and the global catalog on 3268. Port 3389 is Remote Desktop, which on a domain controller should be reachable only from the PAW subnet.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the safe rollout of the new server firewall policy in order.",
        items: [
          { id: "widen", label: "Widen the link to the whole server OU" },
          { id: "build", label: "Create the GPO with the profile logging, the scoped allow rules and the admin way back in" },
          { id: "export", label: "Export the current firewall configuration so it can be restored" },
          { id: "test", label: "From another computer, test the share and Remote Desktop with Test-NetConnection" },
          { id: "link", label: "Link the GPO to one test server and run gpupdate /force and check the active store" },
        ],
        answer: ["export", "build", "link", "test", "widen"],
        explanation:
          "Lesson 5: export before a big change, deploy rules through a GPO, test on one server first, check the active store and test from a different machine, keep a way back in, and only then widen. Linking to the whole domain at once, or with no admin rule, is the listed mistake.",
      },
      {
        id: "ipsec",
        kind: "single",
        lesson: 4,
        prompt:
          "Priya also wants only domain computers to reach the finance database server, not just certain addresses. How do you roll out IPsec connection security?",
        options: [
          { id: "a", label: "Create a connection security rule using Kerberos authentication set to Request, check that security associations form, and move to Require only after every client has the policy." },
          { id: "b", label: "Set Require on the server immediately so nothing unauthenticated gets in." },
          { id: "c", label: "Use a pre-shared key typed into each rule, because Kerberos does not work in a domain." },
          { id: "d", label: "Skip it: a scoped firewall rule gives the same proof that the client is a domain computer." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: IPsec authenticates computers, in a domain Kerberos is the simplest method, and Request lets you test before Require drops unauthenticated traffic. Setting Require before clients have the policy cuts them off.",
      },
    ],
  },  {
    path: "windows-administration",
    module: "identity-security",
    slug: "roll-out-mfa-and-conditional-access",
    ticket: {
      id: "REQ-2063",
      title: "Roll Out MFA and Conditional Access",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Require MFA for everyone without locking anyone out. Our Contoso tenant has Entra ID P2. Plan the rollout: which methods, which policies, how admins get their roles, how we react to risky sign-ins, and what protects us if a policy goes wrong.",
      requirements: [
        "Use the evidence on this page: Priya's note, the sign-in summary and the current policy list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: MFA before the insurance renewal\n\nHi,\nOur insurer wants MFA for everyone and for admins in particular. Last month someone's password was guessed and I do not want a repeat. Please do not lock the whole company out on day one, and make sure we can still get into the tenant if something goes wrong. The warehouse still has a scanner that sends mail with an old protocol.\nThanks, Priya",
      },
      {
        id: "signins",
        title: "Sign-in summary, last 7 days",
        kind: "table",
        body:
          "Client | Sign-ins | Notes\nBrowser and modern apps | 41,200 | MFA registered by 72% of users\nPOP / IMAP / SMTP AUTH (legacy) | 1,380 | 1,310 from one external address, 70 from the warehouse scanner\nAdmin portal sign-ins | 96 | 6 people hold Global Administrator permanently\nRisky sign-ins (medium) | 14 | 11 from an anonymous IP, 3 from a user who travelled",
      },
      {
        id: "policies",
        title: "Policies and accounts today",
        kind: "log",
        body:
          "PS> Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State\nDisplayName               State\nOld test - everyone       disabled\n\nPS> Get-MgUser -Filter \"startsWith(userPrincipalName,'emergency')\" | Select-Object UserPrincipalName\n(no results)\n\nPer-user MFA is enabled for 40 accounts. Security defaults: off.",
      },
    ],
    parts: [
      {
        id: "methods",
        kind: "table",
        lesson: 1,
        prompt: "Choose how each sign-in method should be treated in the rollout.",
        columns: ["Treatment"],
        rows: [
          { id: "fido", label: "FIDO2 security key or passkey", cells: [{ id: "fido-t", column: "Treatment" }] },
          { id: "auth", label: "Microsoft Authenticator with number matching", cells: [{ id: "auth-t", column: "Treatment" }] },
          { id: "sms", label: "SMS text message", cells: [{ id: "sms-t", column: "Treatment" }] },
        ],
        options: [
          { id: "pr", label: "Phishing-resistant: use for administrators" },
          { id: "strong", label: "Strong: the standard method for staff" },
          { id: "weak", label: "Weakest: only when nothing better is possible" },
        ],
        answer: { "fido-t": "pr", "auth-t": "strong", "sms-t": "weak" },
        explanation:
          "Lesson 1: passkeys and FIDO2 keys are tied to the real sign-in site so a fake page cannot capture them; Authenticator with number matching is strong; SMS and voice are the weakest because phone numbers can be hijacked.",
      },
      {
        id: "enforce-order",
        kind: "order",
        lesson: 2,
        prompt: "Put the safe rollout of the require-MFA policy in order.",
        items: [
          { id: "on", label: "Switch the policy from Report-only to On" },
          { id: "register", label: "Announce the date and have users register their methods, starting with a pilot group" },
          { id: "review", label: "Read the Conditional Access results in the sign-in log and fix what surprised you" },
          { id: "report", label: "Create the policy in Report-only mode" },
          { id: "week", label: "Wait about a week while it records results" },
        ],
        answer: ["register", "report", "week", "review", "on"],
        explanation:
          "Lessons 1 and 2: enforcing before users have registered a method locks people out, and skipping report-only mode hides the problems until they hit users. Register, report-only for about a week, read the results, then switch on.",
      },
      {
        id: "legacy",
        kind: "single",
        lesson: 2,
        prompt: "1,310 legacy sign-ins come from one external address, yet MFA is required for everyone. Why do they still get in, and what is the fix?",
        options: [
          { id: "a", label: "Legacy protocols such as POP, IMAP and basic SMTP cannot do MFA; block legacy authentication with a policy that targets Other clients, and move the scanner to a modern method." },
          { id: "b", label: "Require MFA a second time for legacy clients, since the first one failed." },
          { id: "c", label: "Turn off Conditional Access so the scanner keeps working." },
          { id: "d", label: "Ask attackers to use browsers instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: legacy authentication cannot do MFA, so attackers use it to bypass MFA. Block it with a policy that targets Other clients, and fix the one old device rather than leaving the door open.",
      },
      {
        id: "policy-set",
        kind: "multi",
        lesson: 2,
        prompt: "Select every setting that belongs in the starting set of Conditional Access policies.",
        options: [
          { id: "a", label: "Require MFA for all users, with the emergency access group excluded, in Report-only first." },
          { id: "b", label: "Block legacy authentication (Other clients)." },
          { id: "c", label: "Require the Phishing-resistant MFA authentication strength for administrator roles." },
          { id: "d", label: "Turn off the old per-user MFA states once Conditional Access covers those users, so one rule applies." },
          { id: "e", label: "Require MFA for all users and exclude nobody, including the emergency accounts." },
          { id: "f", label: "Leave per-user MFA and Conditional Access both on for everyone, to be safe." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lessons 1 and 2: the sensible starting set is require MFA for all users, block legacy authentication and phishing-resistant MFA for admin roles. Mixing per-user MFA with Conditional Access leaves nobody sure which rule applies, and excluding nobody locks everyone out if the policy goes wrong.",
      },
      {
        id: "pim",
        kind: "single",
        lesson: 3,
        prompt: "Six people hold Global Administrator all day. What should you do with them under Privileged Identity Management?",
        options: [
          { id: "a", label: "Make most of them eligible for narrower roles that fit their jobs, with time-bound activation, MFA and a justification, and keep few Global Administrators." },
          { id: "b", label: "Make all six eligible for Global Administrator with the maximum activation time, to be convenient." },
          { id: "c", label: "Leave the assignments permanent and add an access review once a year." },
          { id: "d", label: "Give them all permanent Global Administrator and a longer password." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: PIM removes standing rights, assignments become eligible and time-bound, and you pick the least powerful role that does the job. Making everyone eligible for Global Administrator with the longest time defeats the point.",
      },
      {
        id: "risk",
        kind: "table",
        lesson: 4,
        prompt: "Choose the response to each risk situation, using Identity Protection and Conditional Access.",
        columns: ["Response"],
        rows: [
          { id: "signin", label: "Medium or high sign-in risk", cells: [{ id: "signin-r", column: "Response" }] },
          { id: "user", label: "High user risk (credentials found in a leak)", cells: [{ id: "user-r", column: "Response" }] },
          { id: "confirmed", label: "An account is confirmed compromised", cells: [{ id: "confirmed-r", column: "Response" }] },
        ],
        options: [
          { id: "mfa", label: "Require MFA" },
          { id: "pwd", label: "Require a secure password change" },
          { id: "reset", label: "Reset the password, revoke sessions and check mailbox forwarding rules" },
          { id: "block", label: "Block every medium-risk sign-in" },
        ],
        answer: { "signin-r": "mfa", "user-r": "pwd", "confirmed-r": "reset" },
        explanation:
          "Lesson 4: the common pattern is MFA for medium or high sign-in risk and a secure password change for high user risk. For a confirmed compromise, resetting the password is not enough: revoke sessions and look for mailbox forwarding rules. Blocking medium risk locks legitimate users out with no way back.",
      },
      {
        id: "breakglass",
        kind: "multi",
        lesson: 5,
        prompt: "Select every correct step for the emergency access accounts.",
        options: [
          { id: "a", label: "Create two cloud-only accounts on the onmicrosoft.com domain, not tied to one person." },
          { id: "b", label: "Give them a permanent (active) Global Administrator assignment, not an eligible PIM one." },
          { id: "c", label: "Put them in a group excluded from the Conditional Access policies, and alert on any sign-in." },
          { id: "d", label: "Store long random passwords offline with more than one trusted person, give each account a different phishing-resistant method, and test them every few months." },
          { id: "e", label: "Create only one account and use it for routine admin work." },
          { id: "f", label: "Exclude them from the policies but do not monitor them." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: at least two cloud-only accounts, permanent Global Administrator because PIM needs a working sign-in, excluded from policies but monitored, with passwords stored offline, a phishing-resistant method and scheduled tests. One account, routine use or no monitoring are the listed mistakes.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "security-auditing",
    slug: "find-out-who-changed-it",
    ticket: {
      id: "INC-2054",
      title: "Find Out Who Changed It",
      priority: "High",
      from: "Omar Haddad, Finance Lead",
      request:
        "Files in Finance\\Payroll changed overnight and nobody admits doing it. Find out who: confirm auditing is on, identify the account and the time, correlate it with the logon, and report what the evidence shows.",
      requirements: [
        "Use the evidence on this page: Omar's message, the audit settings and the two events from the file server's Security log.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "message",
        title: "Omar's message",
        kind: "email",
        body:
          "Subject: payroll files\n\nThree payroll spreadsheets on the finance server have new modified times from about 2 AM yesterday. We have not run payroll since the 10th. I need to know which account did it and where from. Please do not guess; I may have to take this to HR.\nOmar",
      },
      {
        id: "settings",
        title: "Audit settings on FIN-FS01",
        kind: "log",
        body:
          "PS> auditpol /get /subcategory:\"File System\"\nFile System   No Auditing\n\nPS> auditpol /get /subcategory:\"Logon\"\nLogon         Success and Failure\n\nPS> (Get-Acl D:\\Finance\\Payroll -Audit).Audit\n(empty)\n\nPS> wevtutil gl Security | findstr maxSize\nmaxSize: 20971520",
      },
      {
        id: "events",
        title: "Security log excerpt, FIN-FS01 (local time)",
        kind: "log",
        body:
          "12/18 01:52  4624  Logon Type 3  Account: svc-report  Source: 10.20.5.41  New Logon ID: 0x3E7A1\n12/18 01:53  4672  Special privileges assigned  Account: svc-report  Logon ID: 0x3E7A1\n12/18 02:04  4663  Object: D:\\Finance\\Payroll\\Jan.xlsx  Access: WriteData  Account: svc-report  Logon ID: 0x3E7A1\n12/18 02:05  4660  Object deleted: D:\\Finance\\Payroll\\Dec-old.xlsx  Account: svc-report  Logon ID: 0x3E7A1\n12/18 02:31  4634  Logoff  Logon ID: 0x3E7A1\n\nNote: these events only exist from 12/18 because someone enabled auditing on the 18th after the report was raised. Nothing earlier is available.",
      },
    ],
    parts: [
      {
        id: "audit-state",
        kind: "table",
        lesson: 1,
        prompt: "Read the settings. What does each line mean for the investigation?",
        columns: ["Finding"],
        rows: [
          { id: "fs", label: "File System: No Auditing", cells: [{ id: "fs-f", column: "Finding" }] },
          { id: "logon", label: "Logon: Success and Failure", cells: [{ id: "logon-f", column: "Finding" }] },
          { id: "sacl", label: "Payroll audit rules: (empty)", cells: [{ id: "sacl-f", column: "Finding" }] },
        ],
        options: [
          { id: "no-file-events", label: "File access events are not being written" },
          { id: "good", label: "Sign-ins are being recorded as needed" },
          { id: "no-rule", label: "The folder has no SACL rule, so nothing is recorded for it" },
        ],
        answer: { "fs-f": "no-file-events", "logon-f": "good", "sacl-f": "no-rule" },
        explanation:
          "Lessons 1 and 3: file auditing needs both the Audit File System subcategory and an audit rule (SACL) on the folder. Turning on only one gives no events.",
      },
      {
        id: "turn-on",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps in order to be able to answer this question next time.",
        items: [
          { id: "test", label: "Make a test change and look for event 4663 that names the folder" },
          { id: "sub", label: "Turn on the File System subcategory with auditpol /set /subcategory:\"File System\" /success:enable /failure:enable" },
          { id: "rule", label: "Add an audit rule on D:\\Finance\\Payroll for Write and Delete, inherited by subfolders and files" },
          { id: "backup", label: "Back up the current audit policy with auditpol /backup" },
        ],
        answer: ["backup", "sub", "rule", "test"],
        explanation:
          "Lessons 1 and 3: back up the policy, enable the subcategory, add the SACL rule (the audit rule on the server that holds the files) and test that events appear. Real networks set the subcategory in a GPO so it survives refresh.",
      },
      {
        id: "events",
        kind: "table",
        lesson: 2,
        prompt: "Match each event ID in the log excerpt to what it records.",
        columns: ["Event means"],
        rows: [
          { id: "e4624", label: "4624", cells: [{ id: "e4624-c", column: "Event means" }] },
          { id: "e4672", label: "4672", cells: [{ id: "e4672-c", column: "Event means" }] },
          { id: "e4663", label: "4663", cells: [{ id: "e4663-c", column: "Event means" }] },
          { id: "e4660", label: "4660", cells: [{ id: "e4660-c", column: "Event means" }] },
        ],
        options: [
          { id: "logon", label: "An account logged on" },
          { id: "priv", label: "Special privileges assigned to a new logon" },
          { id: "access", label: "An attempt was made to access an object" },
          { id: "deleted", label: "An object was deleted" },
        ],
        answer: { "e4624-c": "logon", "e4672-c": "priv", "e4663-c": "access", "e4660-c": "deleted" },
        explanation:
          "Lessons 2, 3 and 6: 4624 is a logon, 4672 marks an administrator-level sign-in, 4663 is an access attempt on an audited object and 4660 is a deletion.",
      },
      {
        id: "who",
        kind: "single",
        lesson: 5,
        prompt: "Which account and time does the evidence show for the change to Jan.xlsx?",
        options: [
          { id: "a", label: "svc-report, about 02:04 on 12/18, from 10.20.5.41" },
          { id: "b", label: "The finance lead's own account, because the files are his" },
          { id: "c", label: "svc-report at 01:52, because that is when the file changed" },
          { id: "d", label: "It cannot be said: nothing in the log names an account" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the 4663 event names the account and time of the write; the 4624 event with the same Logon ID gives the source address. The 01:52 time is when the session started.",
      },
      {
        id: "correlate",
        kind: "single",
        lesson: 5,
        prompt: "What links the 4663 write to the 4624 sign-in?",
        options: [
          { id: "a", label: "The Logon ID 0x3E7A1, which appears in both events" },
          { id: "b", label: "The file name, which is written into every logon event" },
          { id: "c", label: "The event number, because related events are numbered next to each other" },
          { id: "d", label: "Nothing: they must be read as separate events" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the Logon ID identifies one logon session. Matching the Subject Logon ID in 4663 to the New Logon ID in 4624 shows how that session signed in: account, Logon Type and source.",
      },
      {
        id: "logon-meaning",
        kind: "multi",
        lesson: 2,
        prompt: "Select every correct reading of the sign-in event.",
        options: [
          { id: "a", label: "Logon Type 3 is a network logon, such as opening a share from another computer." },
          { id: "b", label: "The 4672 event shows the session had administrator-level privileges." },
          { id: "c", label: "It was an interactive logon at the server's keyboard." },
          { id: "d", label: "A service-style account signing in at 2 AM from an address that is not its usual host is worth asking about." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lessons 2 and 5: type 3 is a network logon (2 is interactive, 10 is Remote Desktop), 4672 marks an administrator-level session, and patterns such as odd hours and unusual sources are what you report.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 5,
        prompt:
          "Omar may take this to HR. Select every correct item for the report and the next steps.",
        options: [
          { id: "a", label: "State that the svc-report account wrote and deleted files from 10.20.5.41 around 02:04 on 12/18, and cite events 4624, 4663 and 4660." },
          { id: "b", label: "Say that the account may have been shared or stolen, so the events do not prove who was at the keyboard." },
          { id: "c", label: "Note that nothing before 12/18 is available because auditing was not on, and raise the log size above 20 MB and forward events to a collector." },
          { id: "d", label: "Name the person who owns the account as the culprit." },
          { id: "e", label: "Clear the Security log to start from a clean slate." },
          { id: "f", label: "Export a copy of the log with wevtutil epl before anything else changes." },
        ],
        answer: ["a", "b", "c", "f"],
        explanation:
          "Lesson 5: report what the data shows and no more, say what you could not prove, set size and retention, and preserve evidence. Clearing the log destroys evidence and raises event 1102.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "compliance-management",
    slug: "prepare-for-a-compliance-assessment",
    ticket: {
      id: "REQ-2058",
      title: "Prepare for a Compliance Assessment",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "An assessor visits next month. Find the gaps, fix what we can and document the rest.",
      requirements: [
        "Use the evidence on this page: Priya's note, the self-assessment results and the findings register.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "The assessor will compare our member servers with the Microsoft security baseline for Windows Server. Scope is the three member servers HQ-FS01, HQ-APP01 and HQ-APP02. The domain controllers are covered by a separate review. Please run our own check first. HQ-FS01 still needs SMB1 for the 2014 document scanner; a replacement is budgeted for the third quarter. The assessor arrives on 25 January 2027. Today is 19 December 2026.",
      },
      {
        id: "results",
        title: "Self-assessment results",
        kind: "table",
        body:
          "Setting                         Baseline   HQ-FS01   HQ-APP01   HQ-APP02\nWindows Firewall (all profiles) On         On        On         Off (Public)\nSMB1 protocol                   Disabled   Enabled   Disabled   Disabled\nAccount lockout threshold       10 or less 10        0 (never)  10\nAudit logon events              Success+Failure  Success+Failure  Success+Failure  Success only",
      },
      {
        id: "register",
        title: "Findings register",
        kind: "table",
        body:
          "ID     Finding                              Severity  Owner      Status\nF-001  SMB1 enabled on HQ-FS01               High      A. Khan    Open\nF-002  Firewall off on Public profile        High      A. Khan    Open\nF-003  No account lockout on HQ-APP01        Medium    J. Moore   Open\nF-004  Logon failures not audited, HQ-APP02  Low       J. Moore   Open",
      },
    ],
    parts: [
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "Before running the self-assessment, what should you do first?",
        options: [
          { id: "a", label: "Write down the scope (the three member servers) and confirm with Priya which standard applies." },
          { id: "b", label: "Check only HQ-FS01, because the other servers are probably the same." },
          { id: "c", label: "Pick the benchmark you like best, then run it on every server in the domain." },
          { id: "d", label: "Wait for the assessor to say what to check." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: every assessment starts with a scope, and the standard is chosen by the IT director or compliance team, not by you. Checking one server and assuming the rest match is a common mistake.",
      },
      {
        id: "gaps",
        kind: "table",
        lesson: 2,
        prompt: "Compare each server with the baseline. Which servers fail each setting?",
        columns: ["Result"],
        rows: [
          { id: "smb", label: "SMB1 protocol (baseline: Disabled)", cells: [{ id: "smb-r", column: "Result" }] },
          { id: "fw", label: "Windows Firewall on all profiles (baseline: On)", cells: [{ id: "fw-r", column: "Result" }] },
          { id: "lock", label: "Account lockout threshold (baseline: 10 or less)", cells: [{ id: "lock-r", column: "Result" }] },
        ],
        options: [
          { id: "fs01", label: "Only HQ-FS01 fails" },
          { id: "app01", label: "Only HQ-APP01 fails" },
          { id: "app02", label: "Only HQ-APP02 fails" },
          { id: "none", label: "All servers pass" },
        ],
        answer: { "smb-r": "fs01", "fw-r": "app02", "lock-r": "app01" },
        explanation:
          "Lesson 2: a baseline turns the question into a yes or no for each setting on each server. A lockout threshold of 0 means accounts never lock, so HQ-APP01 fails even though the number looks small.",
      },
      {
        id: "priority",
        kind: "order",
        lesson: 3,
        prompt: "Put the four findings in the order the team should work them.",
        items: [
          { id: "f4", label: "F-004 Logon failures not audited on HQ-APP02 (Low)" },
          { id: "f3", label: "F-003 No account lockout on HQ-APP01 (Medium)" },
          { id: "f2", label: "F-002 Firewall off on the Public profile (High, a quick change)" },
          { id: "f1", label: "F-001 SMB1 enabled on HQ-FS01 (High, needs the scanner replaced)" },
        ],
        answer: ["f2", "f1", "f3", "f4"],
        explanation:
          "Lesson 3: work by risk, not by how easy a fix is, so the High findings come first and the Low one last. A quick win on a Low finding must not push back a High one. F-001 cannot be fixed yet, so it moves to an exception (see the exception part), but it still ranks above the Medium finding.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps for closing F-002 (firewall off) in order.",
        items: [
          { id: "close", label: "Mark the finding Verified closed and keep the output as evidence" },
          { id: "recheck", label: "Run Get-NetFirewallProfile again and confirm the Public profile shows Enabled True" },
          { id: "change", label: "Approve a change request with a rollback plan, then turn the Public profile on" },
          { id: "before", label: "Save the output showing the Public profile disabled" },
        ],
        answer: ["before", "change", "recheck", "close"],
        explanation:
          "Lesson 3: make changes through the change process with a rollback plan, and a fix is not done until the same check that found the gap is re-run. Lesson 5: the 'before' output proves the problem existed.",
      },
      {
        id: "exception",
        kind: "multi",
        lesson: 4,
        prompt:
          "F-001 (SMB1 on HQ-FS01) cannot be fixed before 25 January. Select everything the exception record needs.",
        options: [
          { id: "a", label: "The business reason: the 2014 scanner only supports SMB1 and replacement is budgeted for the third quarter." },
          { id: "b", label: "An approval by Priya Raman, who has authority over the business impact." },
          { id: "c", label: "An expiry date, so it is reviewed or fixed by then." },
          { id: "d", label: "Approval by A. Khan, who would otherwise have to make the fix." },
          { id: "e", label: "A note that SMB1 is safe enough, so the finding can be deleted from the register." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: a good exception states the business reason, the risk, who approved it and an expiry date. The approver must be someone with authority over the business impact, not the person who would do the fix. The finding stays on the register as an Exception; it is not deleted.",
      },
      {
        id: "compensating",
        kind: "multi",
        lesson: 4,
        prompt: "Which are real compensating controls for F-001? Select all that apply.",
        options: [
          { id: "a", label: "Put HQ-FS01 on its own network segment for the scanner." },
          { id: "b", label: "Allow only the scanner's address through the firewall to port 445." },
          { id: "c", label: "Log and review access to the server each month." },
          { id: "d", label: "Install a second antivirus product on the workstations." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: a compensating control must address the same risk as the requirement it replaces. Isolating the server, limiting who can reach SMB, and watching access all reduce the SMB1 exposure. An unrelated control on workstations does not.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the evidence package for the assessor? Select all that apply.",
        options: [
          { id: "a", label: "Before and after outputs for each fixed finding, with the date and server name visible." },
          { id: "b", label: "An index listing each finding, its status and where its proof is." },
          { id: "c", label: "A hash list of the evidence files, to show they were not altered afterwards." },
          { id: "d", label: "A configuration export containing a service account password." },
          { id: "e", label: "A statement that the servers are secure, with no outputs attached." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: evidence is something that can be checked, so each fix needs before and after output with a visible date. An index lets the assessor find proof quickly, and file hashes show the files were not changed. Passwords must be removed before sharing, and a claim with no output is not evidence.",
      },
    ],
  },

  {
    path: "windows-administration",
    module: "software-defined-datacenter-s2d-and-azure-local",
    slug: "recover-from-lost-cluster-quorum",
    ticket: {
      id: "INC-4302",
      title: "Recover From Lost Cluster Quorum",
      priority: "High",
      from: "Dev Patel, IT Manager",
      request:
        "Our two-node Storage Spaces Direct cluster HQ-CL01 went offline after a switch rebooted, and every virtual machine stopped with it. Bring it back, make sure it cannot happen again, and tell me whether we should buy something new.",
      requirements: [
        "Use the evidence on this page: Dev's note, the cluster log and the node and volume status.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: Cluster outage\n\nHi,\nThe core switch rebooted at 02:10 and by 02:11 every VM was down. Both servers were running fine when I walked in, and nothing was wrong with the drives. We also want a copy of the file data at the Dallas office, about 40 ms away, and someone suggested Azure Local \"because it is the modern thing\". Please advise before I sign a purchase order.\nThanks, Dev",
      },
      {
        id: "log",
        title: "Cluster log excerpt",
        kind: "log",
        body:
          "02:10:04 HQ-HV01  Cluster node 'HQ-HV02' was removed from the active failover cluster membership.\n02:10:06 HQ-HV02  Cluster node 'HQ-HV01' was removed from the active failover cluster membership.\n02:10:09 HQ-HV01  The Cluster service is shutting down because quorum was lost.\n02:10:09 HQ-HV02  The Cluster service is shutting down because quorum was lost.\n\nPS> Get-ClusterQuorum\nCluster   QuorumResource\nHQ-CL01   (none)",
      },
      {
        id: "status",
        title: "State after the outage",
        kind: "log",
        body:
          "PS> Get-ClusterSharedVolumeState\nName      Node      StateInfo\nVolume1   HQ-HV01   Direct\nVolume1   HQ-HV02   FileSystemRedirected\n\nPS> Get-PhysicalDisk | Select FriendlyName, HealthStatus\nAll 8 drives: Healthy",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "All eight drives are healthy. Why did the cluster stop when the switch rebooted?",
        options: [
          { id: "a", label: "The cluster has two nodes and no witness. When the nodes lost sight of each other, neither held a majority of votes, so the cluster shut down to avoid two halves running at once." },
          { id: "b", label: "Storage Spaces Direct lost its mirror copies because the switch rebooted." },
          { id: "c", label: "The ReFS volume failed its checksum and took the cluster down." },
          { id: "d", label: "Cluster-Aware Updating restarted both nodes at once." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the cluster still needs quorum. A two-node cluster needs a witness, such as a file share or a cloud witness, or it stops when one node fails. Get-ClusterQuorum shows no quorum resource, and the log says quorum was lost.",
      },
      {
        id: "witness",
        kind: "single",
        lesson: 1,
        prompt: "Which command gives HQ-CL01 a cloud witness?",
        options: [
          { id: "a", label: "Set-ClusterQuorum -CloudWitness -AccountName \"<storage account>\" -AccessKey \"<key>\"" },
          { id: "b", label: "Enable-ClusterStorageSpacesDirect" },
          { id: "c", label: "Add-ClusterSharedVolume -Name \"Cluster Disk 2\"" },
          { id: "d", label: "Invoke-CauRun -ClusterName HQ-CL01" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Set-ClusterQuorum -CloudWitness is how a two-node cluster gets its tie-breaker. Enable-ClusterStorageSpacesDirect builds the pool, Add-ClusterSharedVolume makes a CSV (lesson 2) and Invoke-CauRun patches (lesson 5); none of them adds a vote.",
      },
      {
        id: "nodes",
        kind: "table",
        lesson: 1,
        prompt: "Dev asks how many nodes each resiliency type needs. Fill in the minimum for each.",
        columns: ["Minimum nodes"],
        rows: [
          { id: "two", label: "Two-way mirror", cells: [{ id: "two-nodes", column: "Minimum nodes" }] },
          { id: "three", label: "Three-way mirror", cells: [{ id: "three-nodes", column: "Minimum nodes" }] },
          { id: "parity", label: "Dual parity", cells: [{ id: "parity-nodes", column: "Minimum nodes" }] },
        ],
        options: [
          { id: "n1", label: "1 node" },
          { id: "n2", label: "2 nodes" },
          { id: "n3", label: "3 nodes" },
          { id: "n4", label: "4 nodes" },
          { id: "n16", label: "16 nodes" },
        ],
        answer: { "two-nodes": "n2", "three-nodes": "n3", "parity-nodes": "n4" },
        explanation:
          "Lesson 1: a two-way mirror needs 2 or more nodes, a three-way mirror needs 3 or more and dual parity needs 4. Choosing a resiliency level the node count cannot support is a listed mistake. Nested resiliency is the option that lets a two-node cluster survive two failures at once.",
      },
      {
        id: "csv",
        kind: "multi",
        lesson: 2,
        prompt:
          "Get-ClusterSharedVolumeState shows Volume1 as FileSystemRedirected on HQ-HV02. Select every statement that is true.",
        options: [
          { id: "a", label: "HQ-HV02 is sending its I/O over the network through the coordinator node instead of directly to storage." },
          { id: "b", label: "It is slower than direct I/O and is a sign that something is wrong or that maintenance is underway." },
          { id: "c", label: "Every node sees the volume under the same path, C:\\ClusterStorage\\Volume1." },
          { id: "d", label: "ReFS is Microsoft's recommended file system for S2D volumes that hold virtual machines." },
          { id: "e", label: "It is harmless and never worth investigating." },
          { id: "f", label: "ReFS needs a long chkdsk after every restart." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: redirected I/O routes data over the network through the coordinator node, is slower and signals a fault or maintenance. CSV paths are the same on every node, and ReFS is recommended for S2D VM volumes and repairs online instead of running a long chkdsk.",
      },
      {
        id: "replica",
        kind: "single",
        lesson: 3,
        prompt:
          "Dev wants the file data copied to Dallas, about 40 ms away. What do you recommend and what do you tell Dev?",
        options: [
          { id: "a", label: "Use asynchronous Storage Replica, because the link is too slow for synchronous. Warn that the most recent writes can be lost in a failure and that replication is not a backup." },
          { id: "b", label: "Use synchronous replication, because it never loses data and works well over any distance." },
          { id: "c", label: "Use Storage Replica and mount the Dallas volume for staff to read now." },
          { id: "d", label: "Skip backups, because replication copies deleted files safely." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: synchronous replication waits for the second site and suits a round trip of about 5 ms or less, so 40 ms calls for asynchronous. The destination volume is not available while replication runs, and deleted files and ransomware replicate too.",
      },
      {
        id: "local",
        kind: "multi",
        lesson: 4,
        prompt: "Should HQ replace the cluster with Azure Local? Select every statement that is true about it.",
        options: [
          { id: "a", label: "It is billed per physical core, per month, through an Azure subscription." },
          { id: "b", label: "It runs on validated hardware from Microsoft partners." },
          { id: "c", label: "It is registered with Azure through Azure Arc and must connect to Azure periodically." },
          { id: "d", label: "It was previously called Azure Stack HCI." },
          { id: "e", label: "It is a Windows Server edition you buy once, like Datacenter." },
          { id: "f", label: "It runs in Microsoft's datacenters, so your own hardware is not needed." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: Azure Local is a separate operating system and subscription service on your own validated hardware, managed from Azure through Arc. For a small company with a few servers, plain Windows Server with Hyper-V is simpler and cheaper, so the answer to Dev is: fix the witness first.",
      },
      {
        id: "cau",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps for patching HQ-CL01 by hand in a safe order, one node at a time.",
        items: [
          { id: "resume1", label: "Resume HQ-HV01 and wait for the storage to finish resynchronizing" },
          { id: "healthy", label: "Check the cluster is healthy, the witness is online and Test-CauSetup passes" },
          { id: "drain2", label: "Suspend HQ-HV02 with -Drain, install updates and restart it" },
          { id: "drain1", label: "Suspend HQ-HV01 with -Drain, install updates and restart it" },
          { id: "resume2", label: "Resume HQ-HV02, wait for resync, then read the update report" },
        ],
        answer: ["healthy", "drain1", "resume1", "drain2", "resume2"],
        explanation:
          "Lesson 5: check health first, drain and patch one node, bring it back and wait for the storage to resync before touching the next. Rebooting both nodes of a two-node cluster at once, or starting while storage is still resyncing, is a listed mistake.",
      },
      {
        id: "resync",
        kind: "single",
        lesson: 5,
        prompt:
          "HQ-HV01 is back from patching but the storage is still repairing its mirror copies. A colleague wants to patch HQ-HV02 now to finish before lunch. What do you say?",
        options: [
          { id: "a", label: "Wait until the storage has finished resynchronizing. Taking the other node down now could leave only one copy of the data while the other is still being rebuilt." },
          { id: "b", label: "Go ahead, because the witness protects the data." },
          { id: "c", label: "Go ahead, but turn off -RequireAllNodesOnline so CAU does not complain." },
          { id: "d", label: "Restart both nodes together to be sure they match." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Cluster-Aware Updating waits for S2D to finish resynchronizing before moving to the next node. A witness protects quorum, not data, and S2D is not a backup (lesson 1). Patch at a quiet time because a two-node cluster has no spare redundancy while one node is out.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "application-control",
    slug: "block-unapproved-software",
    ticket: {
      id: "REQ-2051",
      title: "Block Unapproved Software",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Staff install whatever they like and last month one download nearly encrypted the finance share. Allow only approved apps on the office PCs without breaking anyone's work, and tell me how you will roll it out safely.",
      requirements: [
        "Use the evidence on this page: Priya's note, the approved software list and the audit events from the pilot PCs.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: unapproved software\n\nHi,\nThe finance team uses Contoso Payroll, which updates itself every month. The warehouse uses an old label tool that was never signed. Everyone uses the chat app. I want everything else blocked, but I do not want a repeat of last year when a new policy stopped the month-end close. Please plan it so nothing important breaks.\nPriya",
      },
      {
        id: "software",
        title: "Approved software list",
        kind: "table",
        body:
          "Application | Where it runs from | Signed by | Notes\nContoso Payroll | C:\\Program Files\\Contoso | Contoso Ltd | Updates monthly\nLabel tool | C:\\Program Files\\LabelTool | Unsigned | One executable, never updated\nTeam chat | C:\\Program Files\\Chat | Fabrikam Inc | Updates weekly\nSetup.msi packages | Software share | Contoso Ltd | Installed by IT only\nMonthly reconcile.ps1 | C:\\Scripts | Unsigned | Run by finance on the last working day",
      },
      {
        id: "events",
        title: "Pilot PC log after the first week",
        kind: "log",
        body:
          "PS> Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-AppLocker/EXE and DLL'; Id = 8003 } -MaxEvents 3 | Select-Object TimeCreated, Message\nTimeCreated          Message\n12/16/2026 08:41:02  %OSDRIVE%\\USERS\\JOSE\\DOWNLOADS\\FREEZIP.EXE was allowed to run but would have been prevented from running if the AppLocker policy were enforced.\n12/16/2026 09:12:40  %PROGRAMFILES%\\LABELTOOL\\LABELPRINT.EXE was allowed to run but would have been prevented from running if the AppLocker policy were enforced.\n12/15/2026 17:02:11  %PROGRAMFILES%\\CHAT\\CHAT.EXE was allowed to run but would have been prevented from running if the AppLocker policy were enforced.\n\nPS> Get-Service AppIDSvc | Select-Object Status, StartType\nStatus  StartType\nStopped Manual",
      },
    ],
    parts: [
      {
        id: "collections",
        kind: "table",
        lesson: 1,
        prompt: "AppLocker groups rules into collections. Choose the collection that controls each file.",
        columns: ["Collection"],
        rows: [
          { id: "exe", label: "LABELPRINT.EXE", cells: [{ id: "exe-c", column: "Collection" }] },
          { id: "msi", label: "Setup.msi", cells: [{ id: "msi-c", column: "Collection" }] },
          { id: "ps1", label: "reconcile.ps1", cells: [{ id: "ps1-c", column: "Collection" }] },
        ],
        options: [
          { id: "exe", label: "Executable" },
          { id: "installer", label: "Windows Installer" },
          { id: "script", label: "Script" },
          { id: "dll", label: "DLL" },
        ],
        answer: { "exe-c": "exe", "msi-c": "installer", "ps1-c": "script" },
        explanation:
          "Lesson 1: Executable covers .exe and .com, Windows Installer covers .msi, .msp and .mst, and Script covers .ps1, .bat, .cmd, .vbs and .js. The DLL collection is off by default because checking every library load costs performance.",
      },
      {
        id: "appid",
        kind: "single",
        lesson: 1,
        prompt:
          "The pilot PC log shows events, but the tester says the policy never seems to do anything and Get-Service shows the service state above. What is the first thing to fix?",
        options: [
          { id: "a", label: "Delete the policy and rebuild it in the DLL collection." },
          { id: "b", label: "Set the Application Identity service (AppIDSvc) to start automatically and make sure it is running on the PC." },
          { id: "c", label: "Add a deny rule for Everyone so something is blocked." },
          { id: "d", label: "Switch the collections from Audit only to Not configured." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: AppLocker relies on the Application Identity service. Without it running, rules are not evaluated, which is the most common reason a new policy seems to be ignored.",
      },
      {
        id: "feature",
        kind: "table",
        lesson: 2,
        prompt: "Priya asks which feature to use where. Choose the better fit for each need.",
        columns: ["Better fit"],
        rows: [
          { id: "shared", label: "Different rules for Finance and for interns who share one kiosk PC", cells: [{ id: "shared-f", column: "Better fit" }] },
          { id: "drivers", label: "Device-wide control that also covers drivers on new Windows 11 laptops", cells: [{ id: "drivers-f", column: "Better fit" }] },
          { id: "fleet", label: "A quick guardrail for standard users on a mixed fleet of Enterprise machines", cells: [{ id: "fleet-f", column: "Better fit" }] },
        ],
        options: [
          { id: "applocker", label: "AppLocker" },
          { id: "appcontrol", label: "App Control for Business" },
          { id: "av", label: "Antivirus alone, with no allow list" },
        ],
        answer: { "shared-f": "applocker", "drivers-f": "appcontrol", "fleet-f": "applocker" },
        explanation:
          "Lesson 2: AppLocker applies rules per user or group and is a quick guardrail. App Control for Business is device-wide, covers drivers and the kernel, and is the one Microsoft recommends for new deployments. The two can run together.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 3,
        prompt: "Select every rule or action that belongs in the first version of the policy, based on the approved software list.",
        options: [
          { id: "a", label: "Create the default rules for each collection so Windows keeps working." },
          { id: "b", label: "A publisher rule for Contoso Ltd covering Contoso Payroll and the setup packages." },
          { id: "c", label: "A file hash rule for the unsigned label tool." },
          { id: "d", label: "A path rule allowing C:\\Users\\* so staff can run what they download." },
          { id: "e", label: "A hash rule for each version of Contoso Payroll." },
          { id: "f", label: "A publisher rule that allows any publisher, because the chat app is signed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: keep the default rules, use publisher rules for signed software because the signature survives updates, and use a hash rule for the one unsigned leftover. A path to a user-writable folder lets people run anything, a hash rule per version breaks every monthly update, and allowing any publisher trusts every signed program.",
      },
      {
        id: "events",
        kind: "table",
        lesson: 4,
        prompt: "Match each AppLocker event ID to what it tells you.",
        columns: ["Event ID"],
        rows: [
          { id: "allowed", label: "The file was allowed to run", cells: [{ id: "allowed-e", column: "Event ID" }] },
          { id: "audit", label: "Audit mode: the file would have been blocked", cells: [{ id: "audit-e", column: "Event ID" }] },
          { id: "enforce", label: "Enforce mode: the file was blocked", cells: [{ id: "enforce-e", column: "Event ID" }] },
        ],
        options: [
          { id: "e8002", label: "8002" },
          { id: "e8003", label: "8003" },
          { id: "e8004", label: "8004" },
          { id: "e3076", label: "3076" },
        ],
        answer: { "allowed-e": "e8002", "audit-e": "e8003", "enforce-e": "e8004" },
        explanation:
          "Lesson 4: AppLocker logs 8002 for allowed, 8003 for would-have-been-blocked in audit mode and 8004 for blocked in enforce mode. 3076 is the App Control for Business audit event, not an AppLocker one.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 4,
        prompt: "Put the safe rollout in order.",
        items: [
          { id: "widen", label: "Widen enforcement to the next group and keep watching for 8004 events" },
          { id: "audit", label: "Set the collections to Audit only and make sure AppIDSvc is running on the pilot PCs" },
          { id: "build", label: "Create the default rules and the publisher and hash rules for approved apps" },
          { id: "enforce", label: "Switch the pilot group to Enforce rules" },
          { id: "review", label: "Run the audit for at least a week, across the month-end, and add rules for legitimate apps in the 8003 events" },
        ],
        answer: ["build", "audit", "review", "enforce", "widen"],
        explanation:
          "Lesson 4: never enforce on day one. Build the policy, audit long enough to cover the business cycle, fix the policy from the evidence, enforce for a small pilot group and only then widen, with a way back.",
      },
      {
        id: "exception",
        kind: "single",
        lesson: 5,
        prompt:
          "Aisha in Finance reports that a signed vendor tool is now blocked and she needs it today. The help desk suggests adding a path rule for C:\\Users\\* to close the ticket. What do you do?",
        options: [
          { id: "a", label: "Add the path rule for C:\\Users\\*, which is quickest." },
          { id: "b", label: "Turn the policy off for Everyone until the end of the month." },
          { id: "c", label: "Find the 8004 event, have the approver confirm the need, add a publisher rule for that vendor scoped to the Finance group, test with gpupdate /force and record it in the exception register with a review date." },
          { id: "d", label: "Make Aisha a local administrator so the policy no longer applies to her." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: never fix a block by turning the policy off or allowing a user-writable path. Read the event, get an approver, add the narrowest safe rule (a publisher rule for the group that needs it) and record the exception with an owner and a review date.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "vulnerability-management",
    slug: "run-a-vulnerability-management-cycle",
    ticket: {
      id: "INC-2053",
      title: "Run a Vulnerability Management Cycle",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The first credentialed vulnerability scan fails on half the servers. Fix it, make sense of the results, tell me what to fix first and show me the fixes worked.",
      requirements: [
        "Use the evidence on this page: Priya's note, the scan log and the top findings.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: first scan\n\nHi,\nThe scanner (192.168.50.20) was told to sign in to the servers but three of them came back as network-only. The report is also 600 lines long and I cannot tell what matters. Please get the scan working, tell me what to fix first and show me how we know it is fixed. HQ-OLD01 runs software the vendor will not let us patch, so I need a decision on that one.\nPriya",
      },
      {
        id: "scanlog",
        title: "Credentialed scan log",
        kind: "log",
        body:
          "HQ-FS01  credentialed checks: no  (could not connect to ADMIN$: TCP 445 from 192.168.50.20 timed out)\nHQ-APP02 credentialed checks: no  (could not access the remote registry: service RemoteRegistry is Disabled)\nHQ-DB01  credentialed checks: no  (logon failure: the scan account is locked out)\nHQ-WEB01 credentialed checks: yes",
      },
      {
        id: "findings",
        title: "Top findings, with context",
        kind: "table",
        body:
          "Finding | CVSS | Host | Exposure | Known exploited (KEV)\nA: Remote code execution in the web server role | 7.5 | HQ-WEB01 | Internet-facing | Yes\nB: Remote code execution in an old lab tool | 9.8 | LAB-TEST01 | Isolated test VLAN, no data | No\nC: Missing cumulative update (one update clears 31 findings) | 8.8 | HQ-FS01 | Internal, holds the finance share | No",
      },
    ],
    parts: [
      {
        id: "creds",
        kind: "table",
        lesson: 2,
        prompt: "Choose the fix for each server where the credentialed checks failed.",
        columns: ["Fix"],
        rows: [
          { id: "fs01", label: "HQ-FS01: ADMIN$ unreachable, TCP 445 times out", cells: [{ id: "fs01-f", column: "Fix" }] },
          { id: "app02", label: "HQ-APP02: remote registry cannot be reached", cells: [{ id: "app02-f", column: "Fix" }] },
          { id: "db01", label: "HQ-DB01: scan account locked out", cells: [{ id: "db01-f", column: "Fix" }] },
        ],
        options: [
          { id: "smb", label: "Allow SMB (TCP 445) through Windows Firewall from the scanner's address only" },
          { id: "reg", label: "Set RemoteRegistry to Manual and start it, as a documented exception to the baseline" },
          { id: "unlock", label: "Find why the account locked, unlock it and store the correct password in the scanner's credential store" },
          { id: "any", label: "Open the firewall to every address so scans always work" },
        ],
        answer: { "fs01-f": "smb", "app02-f": "reg", "db01-f": "unlock" },
        explanation:
          "Lesson 2: credentialed Windows scans need SMB reachable from the scanner, the Remote Registry service available and a working scan account. Open SMB only to the scanner, make the registry exception a documented one, and keep the credentials in the scanner's store. Opening the firewall to everyone is the listed mistake.",
      },
      {
        id: "account",
        kind: "single",
        lesson: 2,
        prompt: "Which account should the scanner use to sign in to the servers?",
        options: [
          { id: "a", label: "A dedicated domain service account with the least privilege that works, restricted from interactive sign-in and watched." },
          { id: "b", label: "Priya's own administrator account, so any failure is easy to trace." },
          { id: "c", label: "A member of Domain Admins, because it never fails." },
          { id: "d", label: "No account: an unauthenticated scan finds the same things." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: use a dedicated scan account with the least privilege that works, limit where it can sign in and watch its use. A personal administrator account is the listed mistake, and an unauthenticated scan finds far less.",
      },
      {
        id: "evidence",
        kind: "single",
        lesson: 3,
        prompt:
          "The report shows a missing-update finding on HQ-DB01, but the scan log says the credentialed checks failed there. What is the right way to treat it?",
        options: [
          { id: "a", label: "Mark it a false positive so the report looks clean." },
          { id: "b", label: "Treat it as confirmed and fix it at once." },
          { id: "c", label: "Check the evidence and confirm on the server (for example with Get-HotFix) before acting, and fix the scan failure so the next result is reliable." },
          { id: "d", label: "Ignore it: findings from failed scans are never real." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: read the evidence first, because a scanner that could not sign in may be guessing. Verify on the server, then mark a false positive only with a reason, and fix the credentialed failure so the result can be trusted.",
      },
      {
        id: "priority",
        kind: "table",
        lesson: 4,
        prompt: "Use CVSS, exploitation, exposure and asset value from the findings table to set the action for each finding.",
        columns: ["Action"],
        rows: [
          { id: "a", label: "A: web server remote code execution, exploited, internet-facing", cells: [{ id: "a-p", column: "Action" }] },
          { id: "b", label: "B: lab tool, CVSS 9.8, isolated, no data, not exploited", cells: [{ id: "b-p", column: "Action" }] },
          { id: "c", label: "C: missing update on the finance file server, one fix clears 31 findings", cells: [{ id: "c-p", column: "Action" }] },
        ],
        options: [
          { id: "first", label: "Fix first" },
          { id: "soon", label: "Fix soon" },
          { id: "schedule", label: "Schedule" },
          { id: "ignore", label: "Ignore and delete the finding" },
        ],
        answer: { "a-p": "first", "b-p": "schedule", "c-p": "soon" },
        explanation:
          "Lesson 4: an exploited flaw on an exposed system is fixed first. A high-severity flaw with an easy, wide fix is fixed soon. A critical score on an isolated lab machine with no data and no known exploitation is scheduled, which is why a CVSS score alone is a poor guide. Nothing is deleted without a documented decision.",
      },
      {
        id: "accept",
        kind: "single",
        lesson: 4,
        prompt: "The vendor will not let you patch HQ-OLD01. What is the right decision?",
        options: [
          { id: "a", label: "Record a risk acceptance: the reason, who approved it, a compensating control such as a firewall rule limiting access, and a review date." },
          { id: "b", label: "Mark every finding on it as a false positive." },
          { id: "c", label: "Leave it out of the next scan so it stops appearing." },
          { id: "d", label: "Accept the risk verbally with no owner, since the vendor said so." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: when you cannot fix something, document a risk acceptance with a reason, an approver, any compensating control and a review date. Hiding the host or accepting with no owner or expiry are the listed mistakes.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the remediation of the missing update on HQ-FS01 in order.",
        items: [
          { id: "close", label: "Close the ticket with the clean rescan attached and report the time to fix" },
          { id: "rescan", label: "Rescan HQ-FS01 with the same policy and credentials and check the finding is gone" },
          { id: "apply", label: "Apply the update in the approved window and restart if it needs one" },
          { id: "confirm", label: "Confirm the finding on the server with Get-HotFix and group it with the other findings that share the fix" },
          { id: "approve", label: "Test the update and get the change approved, with a way back" },
        ],
        answer: ["confirm", "approve", "apply", "rescan", "close"],
        explanation:
          "Lesson 5: remediation is a change. Confirm and group the findings, test and approve, apply in a window and restart, verify with a rescan using the same policy, and only then close the ticket.",
      },
      {
        id: "verify",
        kind: "single",
        lesson: 5,
        prompt:
          "The update was deployed to HQ-FS01 on Tuesday. On Wednesday a colleague reruns a network-only scan with a lighter policy, the finding does not appear, and they suggest closing the ticket. What should happen?",
        options: [
          { id: "a", label: "Close it: the finding is gone from the report." },
          { id: "b", label: "Rescan with the same policy and credentials as the original scan, because a different policy or a scan without credentials gives a misleading result." },
          { id: "c", label: "Close it because the update was deployed." },
          { id: "d", label: "Delete the old scan so there is nothing to compare against." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: verify by rescanning the same hosts with the same policy. Closing when a patch is deployed, or trusting a rescan that quietly lost its credentials, are the listed mistakes.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "group-policy-troubleshooting",
    slug: "fix-policies-that-are-not-applying",
    ticket: {
      id: "INC-2080",
      title: "Fix Policies That Are Not Applying",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "The new screen-lock policy applies to some PCs but not others. Find out why, fix it, show me it works and tell me what you found.",
      requirements: [
        "Use the evidence on this page: Priya's note, the gpresult excerpts, the policy's permissions and the Group Policy log.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: screen lock\n\nHi,\nThe new GPO \"Screen Lock 10 min\" (Computer Configuration > Interactive logon: Machine inactivity limit) was linked to the Workstations OU on Friday and I can see the link in GPMC. HQ-PC002 locks after 10 minutes, but HQ-PC014 never locks, and two other PCs behave differently again. Please work out why and fix it properly. Our auditor asks on Thursday.\nPriya",
      },
      {
        id: "gpresult",
        title: "gpresult /r /scope computer, on three PCs",
        kind: "log",
        body:
          "HQ-PC002 (works)\n  Site Name: HQ-Site   Last time Group Policy was applied: today at 08:14\n  Applied Group Policy Objects: Default Domain Policy; Screen Lock 10 min; Workstation Baseline\n\nHQ-PC014 (never locks)\n  Site Name: HQ-Site   Last time Group Policy was applied: today at 08:20\n  Applied Group Policy Objects: Default Domain Policy; Workstation Baseline\n  The following GPOs were not applied because they were filtered out:\n    Screen Lock 10 min\n      Filtering: Denied (Security)\n\nHQ-PC031 (locks, but only after 3 hours)\n  Site Name: HQ-Site   Last time Group Policy was applied: today at 08:22\n  Applied Group Policy Objects: Default Domain Policy; Screen Lock 10 min; Kiosk Settings\n  (Kiosk Settings: link order 1 on the OU. Screen Lock 10 min: link order 2. Kiosk Settings sets the inactivity limit to 10800 seconds.)\n\nHQ-PC040 (nothing from the Workstations OU)\n  Site Name: HQ-Site   Last time Group Policy was applied: today at 08:25\n  Applied Group Policy Objects: Default Domain Policy\n  (Computer account distinguished name: CN=HQ-PC040,CN=Computers,DC=corp,DC=example,DC=com)",
      },
      {
        id: "delegation",
        title: "Screen Lock 10 min: Security Filtering and Delegation",
        kind: "table",
        body:
          "Group | Permissions\nSales-PCs (HQ-PC014 is a member) | none\nFinance-PCs (HQ-PC002 is a member) | Read, Apply group policy\nDomain Admins | Edit settings, delete, modify security\nAuthenticated Users | removed last Friday",
      },
      {
        id: "log",
        title: "Group Policy log on HQ-PC058 and slow sign-in report",
        kind: "log",
        body:
          "HQ-PC058, System log, source GroupPolicy:\n  08:31:02  Event 1058  The processing of Group Policy failed. Windows attempted to read the file \\\\corp.example.com\\SysVol\\corp.example.com\\Policies\\{3F1E...}\\gpt.ini and the file cannot be read. The group name is not known.\n  08:31:02  Event 1030  Windows cannot query for the list of Group Policy objects.\n\nHQ-PC071, Group Policy Operational log during a 4-minute sign-in:\n  08:40:01  Starting computer Group Policy processing, domain controller HQ-DC01 (HQ-Site)\n  08:40:03  Completed the Registry and Security extensions\n  08:40:04  Starting user Group Policy processing\n  08:40:06  Starting Drive Maps (Preferences) processing\n  08:44:01  Drive Maps: could not connect to \\\\HQ-FS-OLD\\Public, the network path was not found\n  08:44:02  Completed user Group Policy processing, 238 seconds",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt: "Priya sees the link in GPMC and says the policy must be fine. What do you do first?",
        options: [
          { id: "a", label: "Run an elevated gpresult on an affected PC and on a working PC, and compare which GPOs applied and which were filtered out." },
          { id: "b", label: "Edit the GPO's settings again and wait for PCs to lock." },
          { id: "c", label: "Link the GPO to the whole domain so every PC gets it." },
          { id: "d", label: "Trust the GPMC link view: if it is linked, it applies." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: find out what the client really did before changing anything. The client's report is the truth, and comparing an affected and a working computer shows where to look. Changing the policy first leaves nothing to compare.",
      },
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "The inactivity limit is under Computer Configuration. Which gpresult command shows the right half of the results for HQ-PC014?",
        options: [
          { id: "a", label: "gpresult /r /scope computer, run from an elevated prompt" },
          { id: "b", label: "gpresult /r /scope user, run from a normal prompt" },
          { id: "c", label: "gpupdate /force" },
          { id: "d", label: "Get-GPOReport, which shows what the client applied" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: policy has computer and user halves, and the computer part needs an elevated prompt. gpupdate refreshes policy but reports nothing, and Get-GPOReport shows what a GPO contains, not what a client applied.",
      },
      {
        id: "causes",
        kind: "table",
        lesson: 2,
        prompt: "Use the gpresult excerpts to pick the cause for each PC.",
        columns: ["Cause"],
        rows: [
          { id: "pc014", label: "HQ-PC014: Screen Lock 10 min is Denied (Security)", cells: [{ id: "pc014-c", column: "Cause" }] },
          { id: "pc031", label: "HQ-PC031: applied, but locks after 3 hours (Kiosk Settings is link order 1)", cells: [{ id: "pc031-c", column: "Cause" }] },
          { id: "pc040", label: "HQ-PC040: no Workstations OU policy; account is in CN=Computers", cells: [{ id: "pc040-c", column: "Cause" }] },
        ],
        options: [
          { id: "filter", label: "Security filtering: the PC's group has no Read and Apply permission" },
          { id: "order", label: "Link order: a competing GPO with a lower number wins" },
          { id: "container", label: "The computer object is in the wrong container, so the OU's GPOs never reach it" },
          { id: "wmi", label: "A WMI filter returned false" },
        ],
        answer: { "pc014-c": "filter", "pc031-c": "order", "pc040-c": "container" },
        explanation:
          "Lesson 2: Denied (Security) means the account lacks Apply permission. When two GPOs set the same value, the one with the lowest link number is processed last and wins. A computer left in the default Computers container misses the policies meant for an OU. Nothing in the evidence points at a WMI filter.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 2,
        prompt:
          "Authenticated Users was removed from Screen Lock 10 min last Friday and only Finance-PCs has Read and Apply. What is the correct fix for HQ-PC014 and the other PCs that are missing it?",
        options: [
          { id: "a", label: "Give a group that contains all the workstation computer accounts (or Authenticated Users) Read and Apply group policy permission on the GPO." },
          { id: "b", label: "Set Enforced on the link so security filtering is ignored." },
          { id: "c", label: "Turn on Block Inheritance on the Workstations OU." },
          { id: "d", label: "Make the Sales-PCs group a member of Domain Admins." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a GPO applies only to accounts with both Read and Apply group policy, and a GPO with Authenticated Users removed applies to nobody who lacks another entry. Enforced and Block Inheritance change inheritance, not permissions.",
      },
      {
        id: "sysvol",
        kind: "single",
        lesson: 3,
        prompt:
          "HQ-PC058 logs event 1058 and 1030 about reading gpt.ini under SYSVOL. Which check is the best next step?",
        options: [
          { id: "a", label: "From HQ-PC058, resolve the domain name with nslookup, open \\\\corp.example.com\\SYSVOL, check that the Group Policy Client service is running and check the clock." },
          { id: "b", label: "Delete and recreate the GPO." },
          { id: "c", label: "Ignore it: event 1058 only appears sometimes." },
          { id: "d", label: "Read the Application log, where Group Policy errors are recorded." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: events 1058 and 1030 usually mean the client cannot reach SYSVOL, so the cause is more likely DNS, the network, SMB or Kerberos than the GPO itself. Group Policy events are in the System log and the Operational log, not the Application log.",
      },
      {
        id: "slow",
        kind: "single",
        lesson: 4,
        prompt: "In the Operational log for HQ-PC071's 4-minute sign-in, where did the time go and what should you do?",
        options: [
          { id: "a", label: "A Drive Maps item waited about 4 minutes for a retired server (HQ-FS-OLD). Remove or fix that drive mapping." },
          { id: "b", label: "The Registry and Security extensions were slow, so delete the GPOs that use them." },
          { id: "c", label: "The domain controller is in the wrong site, so move the subnet." },
          { id: "d", label: "Slow link detection skipped the policy, so disable slow link detection for everyone." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: use the timestamps to find the slow step. Computer processing took 2 seconds, and the gap sits between starting Drive Maps (08:40:06) and the failure to reach \\\\HQ-FS-OLD (08:44:01). The log shows HQ-DC01 in HQ-Site, so the site is right, and a mapping to a server that no longer exists is the listed mistake.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the work for the HQ-PC014 screen-lock ticket in the right order.",
        items: [
          { id: "doc", label: "Write the ticket note: symptom, cause, change, how it was verified and when" },
          { id: "verify", label: "Run gpupdate /force on HQ-PC014, run gpresult again and check the PC locks after 10 minutes" },
          { id: "fix", label: "Add the missing computers group with Read and Apply group policy permission, changing only that" },
          { id: "scope", label: "Define the symptom and its scope: which PCs, which OU, which site" },
          { id: "backup", label: "Back up the GPO with Backup-GPO" },
          { id: "compare", label: "Collect gpresult from an affected and a working PC and find the difference" },
        ],
        answer: ["scope", "compare", "backup", "fix", "verify", "doc"],
        explanation:
          "Lesson 5: define the symptom and scope, collect facts from an affected and a working computer, find the difference, back up before editing, change one thing, verify on the client and then document.",
      },
      {
        id: "replication",
        kind: "single",
        lesson: 5,
        prompt:
          "After the permission change, HQ-PC014 still shows Denied (Security) five minutes later. It is using HQ-DC02, a branch domain controller. What is the sensible conclusion?",
        options: [
          { id: "a", label: "The fix may not have replicated to HQ-DC02 yet. Compare the GPO's version on each domain controller in GPMC, wait for replication and verify again." },
          { id: "b", label: "The fix failed, so undo it and make several other changes at once." },
          { id: "c", label: "Close the ticket because the permission is correct in GPMC." },
          { id: "d", label: "Reinstall Windows on HQ-PC014." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a change made on one domain controller reaches the others through AD and SYSVOL replication, so a client on a domain controller that has not received it gets the old result. Check versions, wait, and confirm on the client. Closing without verifying is the listed mistake.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "active-directory-attack-paths",
    slug: "find-and-fix-roastable-service-accounts",
    ticket: {
      id: "INC-2061",
      title: "Find and Fix Roastable Service Accounts",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "A penetration test found three user-based service accounts with SPNs and weak passwords. Show me which accounts are exposed and why, fix the worst first, and explain what else in the report needs attention.",
      requirements: [
        "Use the evidence on this page: the pen test summary, the account query and the domain controller events.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "pentest",
        title: "Pen test summary",
        kind: "email",
        body:
          "Subject: findings, corp.example.com\n\nStarting from an ordinary staff account we obtained service tickets for three accounts with SPNs and recovered one password offline in under an hour. We also noted: one application server (APP-WEB02) is trusted for unconstrained delegation, any authenticated user can join up to ten computers, and the krbtgt password was last changed in 2016. Event 4662 entries on DC01 show svc-backup reading replication data from a workstation.\nAuthorised assessment, scope agreed with IT.",
      },
      {
        id: "accounts",
        title: "User accounts found in the directory",
        kind: "table",
        body:
          "Account | SPN | Password last set | Notes\nsvc-sql | MSSQLSvc/sql01.corp.example.com:1433 | 2017 | Member of Domain Admins\nsvc-web | HTTP/intranet.corp.example.com | 2019 | Standard user\nsvc-print | HTTP/print01.corp.example.com | 2018 | Standard user\noldapp | none | 2020 | Do not require Kerberos preauthentication is ON\nHQ-FS01$ | several | rotated automatically | Computer account",
      },
      {
        id: "events",
        title: "Domain controller security events",
        kind: "log",
        body:
          "Event 4769  Account: jose (standard user)   Service: svc-sql    Ticket encryption type: 0x17\nEvent 4769  Account: jose (standard user)   Service: svc-web    Ticket encryption type: 0x17\nEvent 4769  Account: jose (standard user)   Service: svc-print  Ticket encryption type: 0x17\n(all three within 4 seconds)\nEvent 4662  Account: svc-backup  Workstation: WKS-0417  Properties: {1131f6aa-9c07-11d1-f79f-00c04fc2dcd2} {1131f6ad-9c07-11d1-f79f-00c04fc2dcd2}",
      },
    ],
    parts: [
      {
        id: "roast",
        kind: "table",
        lesson: 1,
        prompt: "For each account in the query output, choose the technique it is exposed to.",
        columns: ["Exposure"],
        rows: [
          { id: "sql", label: "svc-sql (user account with an SPN)", cells: [{ id: "sql-x", column: "Exposure" }] },
          { id: "old", label: "oldapp (preauthentication turned off)", cells: [{ id: "old-x", column: "Exposure" }] },
          { id: "fs", label: "HQ-FS01$ (computer account with SPNs)", cells: [{ id: "fs-x", column: "Exposure" }] },
        ],
        options: [
          { id: "kerberoast", label: "Kerberoasting" },
          { id: "asrep", label: "AS-REP roasting" },
          { id: "none", label: "Not a practical target: its password is long, random and rotated automatically" },
        ],
        answer: { "sql-x": "kerberoast", "old-x": "asrep", "fs-x": "none" },
        explanation:
          "Lesson 1: a user account with an SPN can be Kerberoasted, an account without preauthentication can be AS-REP roasted, and computer accounts and gMSAs have long random passwords that are not practical to guess. Offline guessing leaves no failed sign-ins.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 1,
        prompt: "Which service account do you fix first?",
        options: [
          { id: "a", label: "svc-print, because it has the oldest ticket in the log." },
          { id: "b", label: "svc-sql, because it has an SPN, a password from 2017 and membership of Domain Admins." },
          { id: "c", label: "svc-web, because it is the newest." },
          { id: "d", label: "None of them: the logs show no failed sign-ins, so nobody is guessing." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a privileged account with an SPN is the worst case, and an attacker gains the most from it. The absence of failed sign-ins proves nothing, because offline guessing leaves none.",
      },
      {
        id: "path",
        kind: "single",
        lesson: 4,
        prompt:
          "A health-check run lists 120 findings. One path reads: any user can read svc-backup's password from a description field, and svc-backup holds replication rights. How do you work through the report?",
        options: [
          { id: "a", label: "Start at the top of the long list of low-risk findings and work down." },
          { id: "b", label: "Remove the shortest and cheapest paths to Domain Admin first, such as this one, then re-run the tool and repeat." },
          { id: "c", label: "File the report on a shared drive for the whole IT team to read." },
          { id: "d", label: "Treat a good score as proof that the domain is secure." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: the goal is to remove the shortest and cheapest paths to Tier 0, not a perfect score. Store the output as sensitive, because it is a map of how to attack the network, and re-run the tool to prove each path is gone.",
      },
      {
        id: "delegation",
        kind: "multi",
        lesson: 2,
        prompt: "Select every fix that deals with the delegation and join-quota findings.",
        options: [
          { id: "a", label: "Remove unconstrained delegation from APP-WEB02 and use constrained delegation or RBCD if the application needs delegation." },
          { id: "b", label: "Mark administrator accounts as sensitive and cannot be delegated, or add them to Protected Users." },
          { id: "c", label: "Set ms-DS-MachineAccountQuota to 0 and join computers through a controlled process." },
          { id: "d", label: "Enable unconstrained delegation on more servers so the application stops complaining." },
          { id: "e", label: "Let many people write to computer objects so they can fix problems themselves." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2: no server other than a domain controller should have unconstrained delegation, administrators should be protected from delegation, and a machine account quota of 0 removes an easy first step. Broad write permission on computer objects is itself an attack path through RBCD.",
      },
      {
        id: "dcsync",
        kind: "single",
        lesson: 3,
        prompt:
          "Event 4662 shows svc-backup, which is not a domain controller, using the two replication permission GUIDs from workstation WKS-0417. What does this mean and what do you do?",
        options: [
          { id: "a", label: "It is normal replication between domain controllers, so nothing is needed." },
          { id: "b", label: "It looks like DCSync: treat svc-backup as compromised, remove replication rights it does not need, reset its password and investigate the workstation." },
          { id: "c", label: "It is a Silver Ticket, so reset the password of the web service account." },
          { id: "d", label: "It is Kerberoasting, so enforce AES on svc-backup." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: replication rights held by an account that is not a domain controller, used from an ordinary computer, is how DCSync appears in event 4662. Remove the rights that are not needed, treat the account as exposed and investigate.",
      },
      {
        id: "krbtgt",
        kind: "single",
        lesson: 3,
        prompt: "The krbtgt password was last set in 2016 and a copy of its secret may have been taken. How do you reset it?",
        options: [
          { id: "a", label: "Reset it once and do nothing more." },
          { id: "b", label: "Reset it twice, back to back, so it is finished before lunch." },
          { id: "c", label: "Reset it twice, waiting at least the maximum ticket lifetime (ten hours by default) between resets, with a plan agreed with the team." },
          { id: "d", label: "Delete the krbtgt account and let AD recreate it." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: a single reset leaves the previous key valid, and two resets in quick succession break sign-in for users with valid tickets. Reset twice with enough time between for replication and existing tickets to age out.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 5,
        prompt: "Put the migration of svc-sql to a group managed service account in order.",
        items: [
          { id: "verify", label: "Re-run the SPN query and check that 4769 events with encryption type 0x17 stop for the service" },
          { id: "switch", label: "Change the service to run as CORP\\gmsa-sql$ with a blank password, restart it and test the application" },
          { id: "create", label: "Create the gMSA with AES128 and AES256 and allow the SQL servers to retrieve its password" },
          { id: "disable", label: "Disable the old svc-sql account but do not delete it yet" },
          { id: "kds", label: "Check that a KDS root key exists and has replicated" },
          { id: "install", label: "Run Install-ADServiceAccount and Test-ADServiceAccount on each SQL server" },
        ],
        answer: ["kds", "create", "install", "switch", "disable", "verify"],
        explanation:
          "Lesson 5: gMSAs need a KDS root key, then the account, then installing and testing it on each server before the service is switched. Keep the old account disabled but not deleted for a rollback, and prove the result by re-running the check that found the problem.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "active-directory-security",
    slug: "reduce-domain-admin-exposure",
    ticket: {
      id: "REQ-2055",
      title: "Reduce Domain Admin Exposure",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "All four help desk staff are Domain Admins. Give them only what they need, and tidy the rest of the privileged exposure while you are there.",
      requirements: [
        "Use the evidence on this page: Priya's note, the Domain Admins list and the risky-settings scan.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Who can do what\n\nHi,\nWhen I looked last week all four of the help desk are in Domain Admins, plus the backup service account. They only reset passwords and unlock accounts for staff. I would like admins to stop browsing the web from the same machine they manage the domain from, and I want to know about any change to who is in the privileged groups.\nThanks, Priya",
      },
      {
        id: "da",
        title: "Domain Admins members",
        kind: "log",
        body:
          "PS> Get-ADGroupMember 'Domain Admins' -Recursive | Select SamAccountName, objectClass\njsmith-t0     user\nakhan         user   (help desk)\ntbrown        user   (help desk)\nlpatel        user   (help desk)\nmgreen        user   (help desk)\nsvc-backup    user   (service account)\n\nPS> Get-ADGroupMember 'Enterprise Admins' | Measure-Object\nCount : 0",
      },
      {
        id: "scan",
        title: "Risky-settings scan",
        kind: "table",
        body:
          "Account or computer | Finding\nsvc-sql | User account with an SPN, member of Domain Admins\nkiosk-legacy | DoesNotRequirePreAuth = True\nAPP02 | TrustedForDelegation = True (member server)\nDC01 | TrustedForDelegation = True (domain controller)",
      },
    ],
    parts: [
      {
        id: "delegate",
        kind: "single",
        lesson: 1,
        prompt: "Which delegation gives the help desk what they need and no more?",
        options: [
          { id: "a", label: "Create a HelpDesk group, add the technicians, and delegate Reset Password and write access to lockoutTime for user objects on OU=Staff." },
          { id: "b", label: "Delegate Full Control of the whole domain to each technician's own account." },
          { id: "c", label: "Keep them in Domain Admins but ask them to be careful." },
          { id: "d", label: "Delegate at the domain root so it also covers servers and groups." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: delegate to a group, on the smallest scope that works (OU=Staff), and only the tasks needed: reset password and unlock. Delegating to individuals or at the root scatters permissions and widens the exposure.",
      },
      {
        id: "sequence",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps for taking the help desk out of Domain Admins in a safe order.",
        items: [
          { id: "remove", label: "Remove the technicians from Domain Admins" },
          { id: "test", label: "Test as a technician: a Staff password reset works, a Domain Admin password reset is refused" },
          { id: "group", label: "Create the HelpDesk group and add the technicians" },
          { id: "delegate", label: "Delegate password reset and unlock on OU=Staff to HelpDesk" },
          { id: "review", label: "Review the OU's delegations with dsacls" },
        ],
        answer: ["group", "delegate", "test", "remove", "review"],
        explanation:
          "Lesson 1: build and test the narrow permission first so the team can keep working, then remove the broad one, and review what is delegated. The refused Domain Admin reset is expected: protected accounts are not delegable.",
      },
      {
        id: "tiers",
        kind: "table",
        lesson: 2,
        prompt: "Place each system in its administrative tier.",
        columns: ["Tier"],
        rows: [
          { id: "dc", label: "DC01 (domain controller)", cells: [{ id: "dc-t", column: "Tier" }] },
          { id: "sql", label: "SQL01 (database server)", cells: [{ id: "sql-t", column: "Tier" }] },
          { id: "pc", label: "RECEPTION-PC (user workstation)", cells: [{ id: "pc-t", column: "Tier" }] },
        ],
        options: [
          { id: "t0", label: "Tier 0" },
          { id: "t1", label: "Tier 1" },
          { id: "t2", label: "Tier 2" },
        ],
        answer: { "dc-t": "t0", "sql-t": "t1", "pc-t": "t2" },
        explanation:
          "Lesson 2: Tier 0 is the identity systems such as domain controllers, Tier 1 is servers and applications, and Tier 2 is user workstations. An account signs in only to systems of its own tier.",
      },
      {
        id: "deny",
        kind: "single",
        lesson: 2,
        prompt: "How do you stop Tier 0 and Tier 1 admin accounts leaving credentials on workstations?",
        options: [
          { id: "a", label: "In a GPO linked to the workstation OU, add the Tier0-Admins and Tier1-Admins groups to Deny log on locally and Deny log on through Remote Desktop Services." },
          { id: "b", label: "Write the tier rules in a document and ask admins to follow them." },
          { id: "c", label: "Make Tier 1 admins members of Domain Admins so they can fix anything quickly." },
          { id: "d", label: "Use one admin account for everything, to keep passwords simple." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: tiers are enforced with User Rights Assignment deny policies, not with a document. Each administrator also keeps separate accounts for each tier, so a stolen workstation never holds a Tier 0 credential.",
      },
      {
        id: "protected",
        kind: "multi",
        lesson: 3,
        prompt: "Select the right actions for protected accounts and groups.",
        options: [
          { id: "a", label: "Add the dedicated admin accounts, such as jsmith-t0, to Protected Users and test their sign-in." },
          { id: "b", label: "Keep Enterprise Admins and Schema Admins empty until they are needed." },
          { id: "c", label: "Find orphaned accounts with adminCount = 1 that are no longer in a privileged group, and clean them up." },
          { id: "d", label: "Add svc-backup to Protected Users to protect it." },
          { id: "e", label: "Hand-edit the permissions on protected accounts, because SDProp leaves them alone." },
          { id: "f", label: "Leave former admins in Domain Admins in case they return." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: Protected Users hardens admin accounts, and the empty groups and orphaned adminCount accounts are the clean-up targets. Service accounts do not belong in Protected Users because the restrictions break services, and SDProp resets hand edits about hourly.",
      },
      {
        id: "risks",
        kind: "table",
        lesson: 4,
        prompt: "Match each finding in the scan to the risk it represents.",
        columns: ["Risk"],
        rows: [
          { id: "sql", label: "svc-sql: user account with an SPN, in Domain Admins", cells: [{ id: "sql-r", column: "Risk" }] },
          { id: "kiosk", label: "kiosk-legacy: pre-authentication disabled", cells: [{ id: "kiosk-r", column: "Risk" }] },
          { id: "app", label: "APP02: member server trusted for delegation", cells: [{ id: "app-r", column: "Risk" }] },
          { id: "dc", label: "DC01: domain controller trusted for delegation", cells: [{ id: "dc-r", column: "Risk" }] },
        ],
        options: [
          { id: "kerberoast", label: "Kerberoasting" },
          { id: "asrep", label: "AS-REP roasting" },
          { id: "unconstrained", label: "Unconstrained delegation that needs a reason" },
          { id: "expected", label: "Expected by design" },
          { id: "stale", label: "Stale account" },
        ],
        answer: { "sql-r": "kerberoast", "kiosk-r": "asrep", "app-r": "unconstrained", "dc-r": "expected" },
        explanation:
          "Lesson 4: an SPN on a privileged user account invites Kerberoasting, no pre-authentication allows AS-REP roasting, and unconstrained delegation is expected only on domain controllers. Record an owner and date for every fix.",
      },
      {
        id: "paw",
        kind: "multi",
        lesson: 5,
        prompt: "Select the right controls for Tier 0 administration and the audit requirement.",
        options: [
          { id: "a", label: "Tier 0 admins work from a privileged access workstation used only for administration, with no email or general browsing." },
          { id: "b", label: "Allow Remote Desktop to servers only from the jump server's address in Windows Firewall." },
          { id: "c", label: "Use Windows LAPS so each computer has a unique, rotating local administrator password." },
          { id: "d", label: "Audit sign-ins to PAWs and domain controllers, and changes to privileged groups and Group Policy." },
          { id: "e", label: "Build the PAW from the everyday PC image so it feels familiar." },
          { id: "f", label: "Leave the old RDP rule open to the whole network in case someone needs it." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: a PAW, a jump server, unique local passwords and auditing together make privileged access hard to steal and easy to watch. A PAW built from the standard image, or an RDP rule open to everyone, undoes the rest.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "windows-event-logs",
    slug: "find-the-cause-in-the-logs",
    ticket: {
      id: "INC-2071",
      title: "Find the Cause in the Logs",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "HQ-APP01 restarted unexpectedly at 3:12 AM. Find out why. The finance team saw the app go away and come back and wants to know whether the server crashed.",
      requirements: [
        "Use the evidence on this page: Priya's note, the System log excerpt and the last week's restart events.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: HQ-APP01 restarted overnight\n\nHi,\nThe finance app was down for about two minutes around 3:12 this morning. Nobody was on site. Did the server crash, or did someone restart it? Please do not clear or change any logs while you look: I may need to show them to the auditors.\nThanks, Priya",
      },
      {
        id: "system",
        title: "HQ-APP01 System log, 02:30 to 03:20",
        kind: "log",
        body:
          "Time      Level        Source                          Event ID  Message\n02:41:07  Error        Service Control Manager         7034      The Backup Agent service terminated unexpectedly. It has done this 1 time(s).\n02:58:44  Information  Microsoft-Windows-WindowsUpdateClient  19  Installation Successful: Windows successfully installed the following update: 2026-12 Cumulative Update.\n03:11:52  Information  User32                          1074      The process C:\\Windows\\System32\\MoUsoCoreWorker.exe (HQ-APP01) has initiated the restart of computer HQ-APP01 on behalf of user NT AUTHORITY\\SYSTEM for the following reason: Operating System: Recovery (Planned). Shutdown Type: restart\n03:12:09  Information  EventLog                        6006      The Event Log service was stopped.\n03:13:02  Information  EventLog                        6005      The Event Log service was started.",
      },
      {
        id: "week",
        title: "Restart events on HQ-APP01 this week",
        kind: "table",
        body:
          "Date | Event IDs seen | Notes\nMon | 1074, 6006, 6005 | Planned restart after maintenance by Sam Okafor\nWed | 41, 6008, 6005 | Power cut in the head office\nSat (today) | 1074, 6006, 6005 | The 3:12 AM restart\n\nNo event 41 or 6008 appears near 3:12 AM.",
      },
    ],
    parts: [
      {
        id: "where",
        kind: "single",
        lesson: 1,
        prompt: "Where do you start, without changing any logs or signing in to HQ-APP01's desktop?",
        options: [
          { id: "a", label: "Open Event Viewer on your own PC, use Action > Connect to Another Computer, choose HQ-APP01 and read Windows Logs > System around 3:12 AM." },
          { id: "b", label: "Clear the System log so the events from last night are easier to find." },
          { id: "c", label: "Read only the Application log, because the finance app is an application." },
          { id: "d", label: "Read the newest events first, and stop at the first Error you see." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Event Viewer can connect to another computer, and the key restart events are in the System log, read around the time of the problem. Clearing a log destroys the evidence Priya wants to keep.",
      },
      {
        id: "ids",
        kind: "table",
        lesson: 2,
        prompt: "Match each System log event ID to what it tells you.",
        columns: ["Meaning"],
        rows: [
          { id: "r6006", label: "6006", cells: [{ id: "r6006-m", column: "Meaning" }] },
          { id: "r6008", label: "6008", cells: [{ id: "r6008-m", column: "Meaning" }] },
          { id: "r41", label: "41 (Kernel-Power)", cells: [{ id: "r41-m", column: "Meaning" }] },
          { id: "r1074", label: "1074", cells: [{ id: "r1074-m", column: "Meaning" }] },
        ],
        options: [
          { id: "clean", label: "The Event Log service stopped: a clean shutdown" },
          { id: "unexpected", label: "The previous shutdown was unexpected" },
          { id: "lost", label: "The system rebooted without cleanly shutting down first" },
          { id: "asked", label: "A process or user asked for the restart, with a reason" },
          { id: "logon", label: "A successful logon" },
        ],
        answer: { "r6006-m": "clean", "r6008-m": "unexpected", "r41-m": "lost", "r1074-m": "asked" },
        explanation:
          "Lesson 2: 6006 marks a clean shutdown, 6008 says the previous shutdown was unexpected, 41 says the system restarted without shutting down cleanly, and 1074 records a requested restart with the reason and the user. A logon is 4624 in the Security log.",
      },
      {
        id: "verdict",
        kind: "single",
        lesson: 2,
        prompt: "Using the System log excerpt, what happened at 3:12 AM?",
        options: [
          { id: "a", label: "A planned restart: Windows Update installed the December update, and its update service (MoUsoCoreWorker.exe) requested a planned restart. The 1074 and the clean 6006 show it, and there is no 41 or 6008." },
          { id: "b", label: "A crash, because the restart was not expected by the finance team." },
          { id: "c", label: "A power loss, because the server came back on its own." },
          { id: "d", label: "The Backup Agent failure at 02:41 restarted the server." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a 1074 with a reason, followed by a clean shutdown, means the restart was asked for. A crash or power loss leaves 41 and 6008, as on Wednesday. Do not assume a restart is a crash when a 1074 shows Windows Update asked for it.",
      },
      {
        id: "view",
        kind: "multi",
        lesson: 3,
        prompt: "Priya wants a view she can open for future restart checks. Select every setting that belongs in the custom view.",
        options: [
          { id: "a", label: "By log: System" },
          { id: "b", label: "Event IDs 41, 1074, 6005, 6006, 6008" },
          { id: "c", label: "A time range, such as the last 7 days" },
          { id: "d", label: "A clear name, such as Unexpected restarts, so the view can be exported and shared" },
          { id: "e", label: "Level: Error and Critical only" },
          { id: "f", label: "Every log on the server, to be safe" },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: the best view is specific: the System log, the restart event IDs and a time range, saved under a name and exportable. Filtering on Error alone misses restarts logged as Information or Warning, and including every log brings the noise back.",
      },
      {
        id: "query",
        kind: "single",
        lesson: 4,
        prompt: "Which command lists the restart events from the last three days, filtering inside the command so it stays fast on a large log?",
        options: [
          { id: "a", label: "Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 41, 1074, 6005, 6006, 6008; StartTime = (Get-Date).AddDays(-3) }" },
          { id: "b", label: "Get-WinEvent -LogName System | Where-Object { $_.Id -in 41, 1074, 6006 }" },
          { id: "c", label: "Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 41, 1074, 6005, 6006, 6008; StartTime = '3 days ago' }" },
          { id: "d", label: "Clear-EventLog -LogName System" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: -FilterHashtable filters while the events are read, and the start time must be a [datetime] value, not text. Piping a whole log through Where-Object is slow, and Clear-EventLog erases the evidence.",
      },
      {
        id: "related",
        kind: "order",
        lesson: 4,
        prompt: "Put the investigation in order, from the first step to the last.",
        items: [
          { id: "export", label: "Export the findings to a CSV file for the report, leaving the logs untouched" },
          { id: "ids", label: "Query the System log for events 41, 1074, 6005, 6006 and 6008 around 3:12 AM and read the 1074 reason" },
          { id: "errors", label: "Query Level 1 and 2 events from the hour before 3:12 AM, sorted by time, to find related errors" },
          { id: "elevate", label: "Open an elevated PowerShell session so every log can be read" },
        ],
        answer: ["elevate", "ids", "errors", "export"],
        explanation:
          "Lesson 4: start elevated, find the restart events and their reason, then look at the errors in the hour before for related causes, and export the results for the report. The 02:41 Backup Agent error is related to HQ-APP01 but is not what restarted it.",
      },
      {
        id: "collect",
        kind: "multi",
        lesson: 5,
        prompt: "Priya wants restart events from all the servers in one place. Select every step that sets up a collector-initiated subscription properly.",
        options: [
          { id: "a", label: "On the collector, run winrm quickconfig and wecutil qc." },
          { id: "b", label: "Add the collector's computer account to the Event Log Readers group on each source server." },
          { id: "c", label: "Collect only the events you need, such as System IDs 41, 1074 and 6008." },
          { id: "d", label: "Raise the size of the Forwarded Events log on the collector." },
          { id: "e", label: "Collect whole logs from every server, in case something is useful." },
          { id: "f", label: "Expect the subscription to bring in events from before it was created." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: prepare WinRM and the collector service, give the collector permission to read the logs, collect only selected events, and plan the Forwarded Events log size. A subscription collects new events only, and collecting everything fills the collector's disk.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "enterprise-monitoring",
    slug: "set-up-monitoring-and-alerts",
    ticket: {
      id: "REQ-2074",
      title: "Set Up Monitoring and Alerts",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Outages keep being reported by users first. Set up monitoring that warns us before they notice. We have 12 servers and a team of two.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server list and last month's alert history.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: We hear about outages from users\n\nHi,\nLast month the file server filled up on a Friday afternoon and the intranet was down for an hour before anyone in IT knew. We are a team of two, we already have an Azure subscription and all 12 servers are Arc-enabled, and I have no budget for a new licensed product or for someone to run a monitoring database. Alerts should go to the IT on-call mailbox (it-oncall@example.com).\nThanks, Priya",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Server | Role\nHQ-DC01 | Domain controller\nHQ-FS01 | File server (data volume D:)\nHQ-WEB01 | Intranet web server\nHQ-MAIL01 | Mail relay\n8 more servers | Application and print servers",
      },
      {
        id: "history",
        title: "Last month's alerts from the old tool",
        kind: "log",
        body:
          "Count  Alert\n412    CPU above 90 percent (any duration), email to the whole IT team\n57     Router RT-HQ-01 unreachable: 57 server-down alerts, one per server behind it\n9      Disk free space low, no alert before the Friday outage because the threshold was 2 percent\n0      Anyone replied to or acted on the first two kinds",
      },
    ],
    parts: [
      {
        id: "extra",
        kind: "table",
        lesson: 1,
        prompt: "Every server gets ping, CPU, memory, free disk space and key services. For each of these, what role-specific check goes on top?",
        columns: ["Added check"],
        rows: [
          { id: "dc", label: "HQ-DC01 (domain controller)", cells: [{ id: "dc-c", column: "Added check" }] },
          { id: "web", label: "HQ-WEB01 (intranet web server)", cells: [{ id: "web-c", column: "Added check" }] },
          { id: "mail", label: "HQ-MAIL01 (mail relay)", cells: [{ id: "mail-c", column: "Added check" }] },
          { id: "fs", label: "HQ-FS01 (file server, data volume D:)", cells: [{ id: "fs-c", column: "Added check" }] },
        ],
        options: [
          { id: "repl", label: "Replication health" },
          { id: "synthetic", label: "A synthetic check that loads the intranet home page" },
          { id: "queue", label: "Queue length" },
          { id: "free", label: "Free space on the D: data volume as well as C:" },
          { id: "wallpaper", label: "The desktop wallpaper" },
        ],
        answer: { "dc-c": "repl", "web-c": "synthetic", "mail-c": "queue", "fs-c": "free" },
        explanation:
          "Lesson 1: add role-specific checks on top of the basics: replication health for a domain controller, a user-style synthetic check for the web server, queue length for mail, and free space on every volume, which is what failed on the file server.",
      },
      {
        id: "platform",
        kind: "single",
        lesson: 2,
        prompt: "Which approach fits Priya's team, budget and servers?",
        options: [
          { id: "a", label: "Azure Monitor: the servers are already Arc-enabled, so install the Azure Monitor Agent through a data collection rule, with a dedicated low-privilege service account for anything that needs one. Decide which single system pages the on-call person, and monitor the monitor." },
          { id: "b", label: "Install SCOM management packs with a new database, because it has the longest feature list." },
          { id: "c", label: "Run the old tool and a new tool side by side and let both email the whole team." },
          { id: "d", label: "Install agents on every server with a domain administrator account so nothing is blocked." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: choose by estate size, budget and skills. A team of two with Azure and Arc already in place needs the lighter tool. Avoid two overlapping tools paging, avoid domain administrator accounts for agents, and remember that if the monitor stops, silence looks like health.",
      },
      {
        id: "alerts",
        kind: "table",
        lesson: 3,
        prompt: "Set up the alerts. Choose the right design for each situation from the alert history.",
        columns: ["Design"],
        rows: [
          { id: "disk", label: "Disk over 85 percent used (about 15 percent free)", cells: [{ id: "disk-d", column: "Design" }] },
          { id: "cpu", label: "CPU above 90 percent for one second", cells: [{ id: "cpu-d", column: "Design" }] },
          { id: "router", label: "Router RT-HQ-01 down, so 8 servers behind it cannot be reached", cells: [{ id: "router-d", column: "Design" }] },
          { id: "svc", label: "A key service on HQ-WEB01 stopped", cells: [{ id: "svc-d", column: "Design" }] },
        ],
        options: [
          { id: "warn", label: "Warning to the on-call mailbox, with a critical level set higher" },
          { id: "dur", label: "No alert for a one-second spike: require a duration such as 10 minutes" },
          { id: "dep", label: "One alert for the router; the dependent servers are suppressed" },
          { id: "act", label: "An alert to the on-call mailbox that says what stopped, where, and what to try first" },
        ],
        answer: { "disk-d": "warn", "cpu-d": "dur", "router-d": "dep", "svc-d": "act" },
        explanation:
          "Lesson 3: use warning and critical levels, add a duration so brief spikes do not alert, use dependencies so one router failure is one alert and not 57, and send actionable alerts to where a person will see them. That is how you avoid the 412 ignored CPU emails in the history.",
      },
      {
        id: "text",
        kind: "single",
        lesson: 3,
        prompt: "Which alert message helps the person who is woken at 3 AM?",
        options: [
          { id: "a", label: "Disk D: on HQ-FS01 is 92 percent full (threshold 85). Check for backup or temporary file growth." },
          { id: "b", label: "Alert 4172" },
          { id: "c", label: "WARNING: a server has a problem" },
          { id: "d", label: "CPU high!!!" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: write the alert for the person who receives it: what is wrong, where, how bad against the threshold, and what to try first.",
      },
      {
        id: "test",
        kind: "order",
        lesson: 3,
        prompt: "Put the end-to-end test of the disk alert in order.",
        items: [
          { id: "restore", label: "Restore the volume to normal and confirm the alert clears; record the result" },
          { id: "confirm", label: "Confirm the on-call mailbox received the message with the right server, volume and text" },
          { id: "target", label: "Pick a safe test target, such as a test volume, never a production data volume" },
          { id: "cause", label: "Fill the test volume past 85 percent so the real condition occurs" },
        ],
        answer: ["target", "cause", "confirm", "restore"],
        explanation:
          "Lesson 3: test with a real failure on something safe, confirm that the right person receives a useful message, then restore and record. Testing only that the platform can send mail proves nothing about the alert.",
      },
      {
        id: "dash",
        kind: "multi",
        lesson: 4,
        prompt: "The service desk wants a dashboard of server health. Select the panels that belong on it.",
        options: [
          { id: "a", label: "A large count of servers down now, with a label as well as a colour" },
          { id: "b", label: "A table of the five fullest disks" },
          { id: "c", label: "A green, amber or red tile for each server role, with an icon or label" },
          { id: "d", label: "A line chart of CPU for the last 24 hours, with units shown" },
          { id: "e", label: "Every counter that can be collected, one panel each" },
          { id: "f", label: "Red and green tiles with no labels or icons" },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: status first, the right chart for each question, a short list of panels, and colour that never carries meaning alone. A dashboard with every metric and no question is not read.",
      },
      {
        id: "azure",
        kind: "multi",
        lesson: 5,
        prompt: "Select every step needed to get Azure Monitor alerting on the servers without a surprise bill or silent alerts.",
        options: [
          { id: "a", label: "Create a Log Analytics workspace." },
          { id: "b", label: "Create a data collection rule with only the counters and events you need, such as % Free Space, Available MBytes, processor time and Error and Warning events." },
          { id: "c", label: "Associate the rule with the servers, so the Azure Monitor Agent is installed and data flows." },
          { id: "d", label: "Create alert rules with an action group that emails the on-call mailbox." },
          { id: "e", label: "Send every counter and every event to the workspace." },
          { id: "f", label: "Create alert rules with no action group." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: a workspace receives the data, a rule says what to collect and where to send it, the association puts the agent on the machines, and the action group is what tells a person. Collecting everything is billed by volume.",
      },
      {
        id: "kql",
        kind: "single",
        lesson: 5,
        prompt: "Which query finds servers whose C: drive has less than 15 percent free space (more than 85 percent used)?",
        options: [
          { id: "a", label: "Perf | where ObjectName == \"LogicalDisk\" and CounterName == \"% Free Space\" and InstanceName == \"C:\" | where CounterValue < 15 | summarize arg_max(TimeGenerated, CounterValue) by Computer" },
          { id: "b", label: "Perf | where ObjectName == \"LogicalDisk\" and CounterName == \"% Free Space\" and InstanceName == \"C:\" | where CounterValue > 85 | summarize arg_max(TimeGenerated, CounterValue) by Computer" },
          { id: "c", label: "Perf | where CounterName == \"Available MBytes\" | where CounterValue < 15" },
          { id: "d", label: "Event | where EventID == 7034" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the counter is % Free Space, so 85 percent used is a value below 15. Option b would find nearly empty disks. summarize arg_max keeps the latest reading for each computer.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "microsoft-entra-id",
    slug: "set-up-cloud-identity",
    ticket: {
      id: "REQ-2061",
      title: "Set Up Cloud Identity",
      priority: "Normal",
      from: "Grace Kim, Office Manager",
      request:
        "Staff are starting to use cloud apps. Set up their identities and app access in Entra ID: groups for each department, the right admin role for the help desk, the expense app for Finance only, self-service password resets and a look at the sign-in failures.",
      requirements: [
        "Use the evidence on this page: Grace's requirements, the draft of the setup commands and an extract of the sign-in log.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "requirements",
        title: "Requirements from Grace",
        kind: "note",
        body:
          "Tenant: contoso.example (verified domain), default domain contoso.onmicrosoft.com\nDepartments: Finance (6 people), Sales (9), Help desk (3)\nHelp desk: reset staff passwords, nothing else\nExpense app: Finance only\nPassword resets: staff should do their own, safely\nBackup: we must never be locked out of the admin portals",
      },
      {
        id: "draft",
        title: "Draft setup plan",
        kind: "log",
        body:
          "1. Give the 3 help desk technicians the Global Administrator role so nothing is ever blocked.\n2. Add the Expense app from the gallery; leave 'Assignment required' at No.\n3. Turn on self-service password reset for everyone, allow one method: email.\n4. Create one emergency account, emergency1@contoso.example, protected by the Global Administrator's phone.\n5. Check sign-in logs once the first complaint arrives.",
      },
      {
        id: "signins",
        title: "Sign-in log extract (Monitoring & health, Status: Failure)",
        kind: "table",
        body:
          "Time   | User              | App          | IP address    | Result\n09:02  | jlee@contoso      | Expense      | 192.0.2.40    | Failure: not assigned to the application\n09:14  | amartin@contoso   | Office 365   | 198.51.100.7  | Failure: wrong password\n09:14  | bkhan@contoso     | Office 365   | 198.51.100.7  | Failure: wrong password\n09:15  | cwong@contoso     | Office 365   | 198.51.100.7  | Failure: wrong password\n09:15  | dpatel@contoso    | Office 365   | 198.51.100.7  | Failure: wrong password\n09:16  | emoore@contoso    | Office 365   | 198.51.100.7  | Failure: wrong password",
      },
    ],
    parts: [
      {
        id: "groups",
        kind: "single",
        lesson: 1,
        prompt:
          "Grace wants each department to have its own access. Which approach follows the lesson, and keeps working when someone moves from Sales to Finance?",
        options: [
          { id: "a", label: "Create a Security group for each department and give resources to the groups; a person who moves changes group (a dynamic rule on the department property can do this automatically with an Entra ID P1 licence)." },
          { id: "b", label: "Give each of the 18 people their own access to each app, so every permission is visible in one place." },
          { id: "c", label: "Create one organizational unit per department with a Group Policy, as in on-premises Active Directory." },
          { id: "d", label: "Put everyone in one group and tell people which apps they should not open." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: give access to groups, not individuals, so a move is one change. Entra ID has no OUs or Group Policy, and a dynamic group can follow the department property.",
      },
      {
        id: "role",
        kind: "single",
        lesson: 2,
        prompt:
          "Step 1 of the draft gives the three help desk technicians Global Administrator. Which role fits \"reset staff passwords, nothing else\"?",
        options: [
          { id: "a", label: "Password Administrator, assigned to the help desk group." },
          { id: "b", label: "Global Administrator, but only on weekdays." },
          { id: "c", label: "Security Reader, because it can see the users." },
          { id: "d", label: "No role: technicians reset passwords using the first user's account." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: least privilege. Password Administrator can reset passwords for non-admin users and nothing more; Global Administrator can do everything in the tenant and a stolen account would be a disaster. Security Reader is view only, and shared accounts cannot be held accountable.",
      },
      {
        id: "app",
        kind: "multi",
        lesson: 3,
        prompt:
          "The sign-in log shows jlee failing on the Expense app with \"not assigned to the application\". Jamie is in Sales, so this is the intended result once the app is set up correctly. Pick everything that makes the Expense app Finance only.",
        options: [
          { id: "assign", label: "Assign the Finance group to the app under Users and groups." },
          { id: "required", label: "Set Assignment required (User assignment required) to Yes in Properties." },
          { id: "all", label: "Assign the Everyone group so nobody is blocked." },
          { id: "test", label: "Test with a Finance user and with someone outside the group; the second sign-in must be refused." },
          { id: "admin", label: "Test only with an administrator account." },
        ],
        answer: ["assign", "required", "test"],
        explanation:
          "Lesson 3: with assignment required off anyone in the tenant can reach the app. Assign the group, turn assignment required on, and test with a non-member too; testing only with an administrator can hide access problems.",
      },
      {
        id: "sspr",
        kind: "table",
        lesson: 4,
        prompt: "Decide each self-service password reset setting so resets are safe and staff are ready for them.",
        columns: ["Setting"],
        rows: [
          { id: "who", label: "Who can use SSPR first", cells: [{ id: "who-cell", column: "Setting" }] },
          { id: "methods", label: "Methods required to reset", cells: [{ id: "methods-cell", column: "Setting" }] },
          { id: "register", label: "What staff must do before they can reset", cells: [{ id: "register-cell", column: "Setting" }] },
        ],
        options: [
          { id: "pilot", label: "A selected pilot group, widened after testing" },
          { id: "two", label: "Two methods, such as Authenticator app and a phone" },
          { id: "registered", label: "Register their methods ahead of time" },
          { id: "one-email", label: "One method, email only" },
          { id: "after", label: "Register at the moment they are locked out" },
        ],
        answer: { "who-cell": "pilot", "methods-cell": "two", "register-cell": "registered" },
        explanation:
          "Lesson 4: start with a pilot group and widen it, require two methods (email and text are the weak ones), and tell staff to register first, because reset only works for people who signed up earlier.",
      },
      {
        id: "spray",
        kind: "single",
        lesson: 5,
        prompt:
          "Look at the 09:14 to 09:16 entries in the sign-in log. What do they show, and what do you do before resetting anything?",
        options: [
          { id: "a", label: "Five accounts failing with wrong password from one address in two minutes looks like password spraying; read the pattern, investigate the address and watch for any success from it, instead of resetting passwords one by one." },
          { id: "b", label: "Five users forgot their passwords at the same time, so reset all five." },
          { id: "c", label: "A single event is enough to decide, so ignore the pattern and close the ticket." },
          { id: "d", label: "The logs are too old to use, so delete them." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: patterns matter more than single events. Many failures for many accounts from one address is the shape of a password spray, and you read the failure reason and the surrounding events before resetting anything.",
      },
      {
        id: "breakglass",
        kind: "multi",
        lesson: 6,
        prompt:
          "Step 4 of the draft creates one emergency account that depends on a person's phone. Pick the changes that make it a proper break-glass account.",
        options: [
          { id: "two", label: "Create two accounts, not one." },
          { id: "cloud", label: "Make them cloud-only, signing in with the contoso.onmicrosoft.com domain." },
          { id: "key", label: "Protect them with a FIDO2 security key or passkey kept in a safe, not with one person's phone." },
          { id: "alert", label: "Send sign-in logs to Log Analytics and alert on any sign-in by these accounts." },
          { id: "synced", label: "Sync them from on-premises Active Directory so they match the staff accounts." },
          { id: "pim", label: "Make the Global Administrator role eligible through PIM so it must be activated." },
        ],
        answer: ["two", "cloud", "key", "alert"],
        explanation:
          "Lesson 6: two cloud-only accounts that do not depend on your on-premises directory, a phishing-resistant method held in a safe, a permanent Global Administrator assignment (not one that needs activation) and an alert on every sign-in. A break-glass sign-in should be rare and always explained.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "microsoft-azure-fundamentals",
    slug: "set-up-an-azure-environment",
    ticket: {
      id: "REQ-2059",
      title: "Set Up an Azure Environment",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "We are starting in Azure. Set it up properly from day one: separate production and test, a hub network, access that follows least privilege, and cost controls so the first invoice holds no surprises.",
      requirements: [
        "Use the evidence on this page: Priya's note, the planned layout and the office network ranges.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Azure from day one\n\nHi,\nWe have one Azure subscription and the board wants us live in a month. All our customers are in the UK and our contracts say their data stays in the UK. The IT admins need to manage test freely but must not be able to touch production or hand out access. Finance wants to know which team every pound belongs to, and a warning before we overspend. Our test VM was shut down from inside Windows last week and the bill did not drop, so I would like that explained.\nThanks, Priya",
      },
      {
        id: "layout",
        title: "Planned layout",
        kind: "table",
        body:
          "Item | Planned name | Notes\nProduction group | rg-prod | Holds vnet-hub and production workloads\nTest group | rg-test | Holds test workloads\nHub network | vnet-hub | Needs two subnets: shared services and applications\nAccess | grp-it-admins | Entra group of the five IT admins\nCost center tag | CostCenter=1234 | Finance code for IT",
      },
      {
        id: "ranges",
        title: "Network ranges already in use",
        kind: "table",
        body:
          "Network | Range\nOffice LAN | 10.20.0.0/16\nData center | 10.50.0.0/16\nProposed Azure hub | 10.100.0.0/16\nProposed subnets | 10.100.1.0/24 and 10.100.2.0/24",
      },
    ],
    parts: [
      {
        id: "layers",
        kind: "table",
        lesson: 1,
        prompt: "Match each Azure layer to its job.",
        columns: ["Job"],
        rows: [
          { id: "tenant", label: "Tenant", cells: [{ id: "tenant-job", column: "Job" }] },
          { id: "sub", label: "Subscription", cells: [{ id: "sub-job", column: "Job" }] },
          { id: "rg", label: "Resource group", cells: [{ id: "rg-job", column: "Job" }] },
        ],
        options: [
          { id: "dir", label: "The organization's Entra ID directory of users, groups and apps" },
          { id: "bill", label: "A billing and access boundary" },
          { id: "life", label: "A container for resources that share a lifecycle" },
          { id: "vm", label: "One virtual machine, disk or network" },
        ],
        answer: { "tenant-job": "dir", "sub-job": "bill", "rg-job": "life" },
        explanation:
          "Lesson 1: the tenant is the Entra ID directory, the subscription is the billing and access boundary, and a resource group holds resources with a shared lifecycle. A single VM or network is a resource.",
      },
      {
        id: "groups",
        kind: "single",
        lesson: 1,
        prompt: "How should production and test be organized, and what must the team remember about deleting?",
        options: [
          { id: "a", label: "Separate resource groups, rg-prod and rg-test, with names that show purpose. Deleting a resource group deletes everything inside it, so check what it holds first." },
          { id: "b", label: "One resource group for everything, to keep it simple, and tags to tell environments apart." },
          { id: "c", label: "Separate resource groups named test1 and test2, since names can be fixed later." },
          { id: "d", label: "Delete the resource group to remove a single resource; the other resources are unaffected." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: one group per environment means one wrong deletion or broad permission does not hit both, and a naming convention makes the purpose clear. Deleting a resource group removes every resource in it.",
      },
      {
        id: "region",
        kind: "multi",
        lesson: 2,
        prompt: "Choose the region. Select every statement that is correct for Priya's situation.",
        options: [
          { id: "a", label: "Pick a region by distance to users, service availability, price and data residency." },
          { id: "b", label: "Because customer data must stay in the UK, choose a UK region and check it offers the VM sizes needed." },
          { id: "c", label: "Where the region offers availability zones, spreading production across them keeps it running if one zone fails." },
          { id: "d", label: "Use the portal's default region, because it is the right one for most companies." },
          { id: "e", label: "A resource group's location guarantees every resource inside it is in that region." },
          { id: "f", label: "Spread one application across several regions by default; traffic between regions is free." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2: data residency decides the geography, and VM sizes differ by region, so check before the design is approved. Zones protect against a zone failure. The portal default is not a decision, a group's location holds only its metadata, and cross-region traffic costs more and is slower.",
      },
      {
        id: "vnet",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the hub network plan from the ranges already in use.",
        columns: ["Value"],
        rows: [
          { id: "space", label: "Address space of vnet-hub", cells: [{ id: "space-v", column: "Value" }] },
          { id: "sn1", label: "Subnet for shared services", cells: [{ id: "sn1-v", column: "Value" }] },
          { id: "usable", label: "Usable addresses in a /24 subnet", cells: [{ id: "usable-v", column: "Value" }] },
        ],
        options: [
          { id: "a16", label: "10.100.0.0/16" },
          { id: "a20", label: "10.20.0.0/16 (office range)" },
          { id: "s1", label: "10.100.1.0/24" },
          { id: "s2", label: "10.100.0.0/16 again, as a subnet inside itself" },
          { id: "u251", label: "251" },
          { id: "u254", label: "254" },
        ],
        answer: { "space-v": "a16", "sn1-v": "s1", "usable-v": "u251" },
        explanation:
          "Lesson 3: the hub uses 10.100.0.0/16 because it overlaps neither the office nor the data center, subnets are slices such as 10.100.1.0/24, and Azure reserves five addresses in every subnet, so a /24 has 251 usable.",
      },
      {
        id: "network",
        kind: "multi",
        lesson: 3,
        prompt: "Select every correct statement about securing and connecting the hub network.",
        options: [
          { id: "a", label: "An NSG holds allow and deny rules; the lowest priority number is checked first." },
          { id: "b", label: "Do not open RDP (TCP 3389) to the whole internet in an NSG rule." },
          { id: "c", label: "Peering is not transitive: if A peers with B and B with C, A and C need their own peering." },
          { id: "d", label: "A hub and spoke layout puts shared services in the hub, with application networks peered to it." },
          { id: "e", label: "Peering passes traffic through a middle network automatically." },
          { id: "f", label: "Inbound traffic from the internet is allowed by default, so add rules to block it." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: NSG rules are checked from the lowest priority number, management ports should never be open to the internet, peering is not transitive, and hub and spoke is the common layout. Inbound traffic is blocked unless a public address and an NSG rule allow it.",
      },
      {
        id: "rbac",
        kind: "table",
        lesson: 4,
        prompt: "Give the IT admins the access Priya described. Fill in the role assignment.",
        columns: ["Choice"],
        rows: [
          { id: "who", label: "Security principal", cells: [{ id: "who-c", column: "Choice" }] },
          { id: "role", label: "Role", cells: [{ id: "role-c", column: "Choice" }] },
          { id: "scope", label: "Scope", cells: [{ id: "scope-c", column: "Choice" }] },
        ],
        options: [
          { id: "grp", label: "grp-it-admins (the group)" },
          { id: "five", label: "The five admins' individual accounts" },
          { id: "contrib", label: "Contributor" },
          { id: "owner", label: "Owner" },
          { id: "rgtest", label: "Resource group rg-test" },
          { id: "subs", label: "The whole subscription" },
        ],
        answer: { "who-c": "grp", "role-c": "contrib", "scope-c": "rgtest" },
        explanation:
          "Lesson 4: assign to a group so staff changes are membership changes, use Contributor because it can manage resources but cannot grant access (Owner can), and use the smallest scope, rg-test, so production stays out of reach. Azure roles are also separate from Entra roles such as Global Administrator.",
      },
      {
        id: "cost",
        kind: "multi",
        lesson: 5,
        prompt: "Select every cost control or fact that applies to Priya's questions.",
        options: [
          { id: "a", label: "Tag resources with CostCenter=1234 so Cost Management can group spending by team." },
          { id: "b", label: "Tags are not inherited from the resource group automatically, so tag each resource or use Azure Policy." },
          { id: "c", label: "Create a budget with an alert at 80% so the team is warned before the limit." },
          { id: "d", label: "Deallocate a VM through Azure to end its compute charge; shutting down inside Windows leaves it billed." },
          { id: "e", label: "A budget stops spending once the amount is reached." },
          { id: "f", label: "Tagging the resource group is enough; every resource inside gets the tag." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: tags drive cost reports but are not inherited by default, a budget alerts at percentages you choose, and only deallocation ends compute billing. A budget does not stop spending on its own.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "identity-threat-detection",
    slug: "triage-a-lateral-movement-alert",
    ticket: {
      id: "SEC-4471",
      title: "Triage a Lateral Movement Alert",
      priority: "High",
      from: "Dana Ortiz, Security Operations Lead",
      request:
        "Defender for Identity raised an alert overnight: the service account svc-backup signed in to several servers it has never touched. Decide whether it is real, contain it without destroying evidence, and tell me what to tune so we stop wasting time on the noise.",
      requirements: [
        "Use the evidence on this page: the alert, the sensor list and the hunting results.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Defender for Identity alert",
        kind: "log",
        body:
          "Incident 8812 (2 alerts, severity High)\nAlert 1: Suspected identity theft (pass-the-hash) - Lateral movement\n  Account: CORP\\svc-backup (service account)\n  Source computer: WKS-0417 (192.0.2.57)\n  Targets: APP01, FS01, SQL02\n  Time: 02:11-02:19 UTC, NTLM authentication, no prior history for this account on these servers\nAlert 2: Network mapping reconnaissance (DNS) - Reconnaissance\n  Source computer: WKS-0417 (192.0.2.57)\n  Time: 01:52 UTC\n\nWKS-0417 is a Sales laptop. The account normally signs in only to BKP01 from 192.0.2.20 (the backup server).",
      },
      {
        id: "sensors",
        title: "Domain controllers and sensors",
        kind: "table",
        body:
          "Domain controller | Site | Sensor installed | Health\nDC01 | Head office | Yes | Healthy\nDC02 | Head office | Yes | Missing audit settings\nDC03 | Branch (read-only) | No | Not applicable",
      },
      {
        id: "hunt",
        title: "Advanced hunting: svc-backup, last 7 days",
        kind: "log",
        body:
          "IdentityLogonEvents\n| where AccountName == \"svc-backup\"\n| summarize Count = count() by DeviceName, LogonType, Protocol\n\nDeviceName | LogonType | Protocol | Count\nBKP01 | Interactive | Kerberos | 168\nWKS-0417 | Interactive | NTLM | 3\nAPP01 | Network | NTLM | 2\nFS01 | Network | NTLM | 2\nSQL02 | Network | NTLM | 2\n\nChange ticket search for svc-backup, last 7 days: no approved changes. Pen test calendar: nothing booked.",
      },
    ],
    parts: [
      {
        id: "stages",
        kind: "table",
        lesson: 2,
        prompt: "MDI groups its detections by attack phase. Match each alert to its phase.",
        columns: ["Attack phase"],
        rows: [
          { id: "pth", label: "Suspected identity theft (pass-the-hash)", cells: [{ id: "pth-phase", column: "Attack phase" }] },
          { id: "dns", label: "Network mapping reconnaissance (DNS)", cells: [{ id: "dns-phase", column: "Attack phase" }] },
          { id: "dcsync", label: "Replication of password data requested by a computer that is not a domain controller (DCSync)", cells: [{ id: "dcsync-phase", column: "Attack phase" }] },
        ],
        options: [
          { id: "lateral", label: "Lateral movement" },
          { id: "recon", label: "Reconnaissance" },
          { id: "dominance", label: "Domain dominance" },
          { id: "cred", label: "Credential access" },
        ],
        answer: { "pth-phase": "lateral", "dns-phase": "recon", "dcsync-phase": "dominance" },
        explanation:
          "Lesson 2: reconnaissance lists accounts and maps the network, lateral movement uses stolen hashes or tickets to reach other machines, and domain dominance includes DCSync. Read the two alerts as one incident, because the mapping from WKS-0417 came before the movement from the same laptop.",
      },
      {
        id: "verdict",
        kind: "single",
        lesson: 2,
        prompt: "What is the right classification of this incident, using the evidence on the page?",
        options: [
          { id: "a", label: "True positive. A backup account is signing in from a Sales laptop it has never used, over NTLM, to servers it never touches, with no change ticket and no pen test booked." },
          { id: "b", label: "Benign true positive, because the account is a known service account." },
          { id: "c", label: "False positive, because service accounts sometimes sign in to many servers." },
          { id: "d", label: "Cannot be decided until the severity is raised to Critical." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: check context before deciding. The source is not the backup server, the protocol and servers are new, and neither a change nor an approved test explains it. Severity is a guide, not a verdict, and a known account is exactly what an attacker wants to use.",
      },
      {
        id: "entity",
        kind: "single",
        lesson: 2,
        prompt: "Dana asks which fact in the alert you would check first to understand it. Which one?",
        options: [
          { id: "a", label: "The entities: who the account is and where the sign-ins came from (WKS-0417 is a Sales laptop, not an admin workstation or the backup server)." },
          { id: "b", label: "The alert's position in the queue." },
          { id: "c", label: "Only the severity label." },
          { id: "d", label: "Whether the account password is older than 90 days." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: start with the entity, then compare with normal behaviour. Svc-backup normally signs in only to BKP01 from 192.0.2.20, so a Sales laptop as source is the key fact.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 2,
        prompt: "Put the response in order. Evidence must survive the containment.",
        items: [
          { id: "recover", label: "Rotate the credentials, and check scope again before declaring the incident closed" },
          { id: "disable", label: "Disable svc-backup with Disable-ADAccount (do not delete it) and isolate WKS-0417" },
          { id: "scope", label: "Investigate scope: what else did the account and the laptop touch, using IdentityLogonEvents" },
          { id: "classify", label: "Classify the alerts as true positive and write the triage note" },
          { id: "evidence", label: "Read the raw evidence and save the incident timeline" },
        ],
        answer: ["evidence", "classify", "disable", "scope", "recover"],
        explanation:
          "Lesson 2: read the alert and its evidence first, classify it, then contain by disabling (not deleting) the account and isolating the machine, investigate scope, and recover by rotating credentials. Deleting the account would destroy evidence the investigation needs.",
      },
      {
        id: "sensor",
        kind: "multi",
        lesson: 1,
        prompt: "Look at the sensor list. Select every statement that is true.",
        options: [
          { id: "a", label: "DC03 is a blind spot: a read-only branch domain controller still needs a sensor." },
          { id: "b", label: "DC02 has a sensor but the Health issues page says audit settings are missing, so some detections may not work." },
          { id: "c", label: "The sensor reads both network traffic and the Security log events, and both are needed." },
          { id: "d", label: "MDI blocks the attacks it detects, so no person needs to act." },
          { id: "e", label: "A sensor on DC01 alone covers the whole domain." },
          { id: "f", label: "The directory service account for the sensor should be a gMSA with read access to Active Directory." },
        ],
        answer: ["a", "b", "c", "f"],
        explanation:
          "Lesson 1: install a sensor on every domain controller including read-only and branch ones, fix what the Health issues page flags, use traffic plus events, and use a gMSA as the directory service account. MDI detects and alerts, and a person still has to act.",
      },
      {
        id: "cloud",
        kind: "multi",
        lesson: 3,
        prompt:
          "The same attacker might also use cloud sign-ins. Select every statement about Entra ID Protection and the response that is true.",
        options: [
          { id: "a", label: "Entra ID Protection sees cloud sign-ins, and MDI sees on-premises Active Directory, so you need both." },
          { id: "b", label: "For a user confirmed compromised, revoke their sessions as well as resetting the password, because old tokens can stay valid." },
          { id: "c", label: "A risk-based Conditional Access policy should be tried in report-only mode first, with emergency access accounts excluded." },
          { id: "d", label: "A password reset alone is enough, because tokens expire immediately." },
          { id: "e", label: "A high user risk level proves the account is compromised, so no checks are needed." },
          { id: "f", label: "Entra ID Protection detects pass-the-hash on the domain controllers." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: the cloud tool and MDI watch different places, session revocation is part of the response because refresh tokens can outlive a reset, and policies start in report-only mode with break-glass accounts excluded. A risk detection is a reason to ask a question, not proof.",
      },
      {
        id: "tune",
        kind: "single",
        lesson: 5,
        prompt:
          "Last month the same DNS reconnaissance alert fired 40 times from the approved vulnerability scanner at 192.0.2.30. Pass-the-hash from WKS-0417 must stay visible. What tuning is right?",
        options: [
          { id: "a", label: "Add a narrow exclusion for that one alert type and that one scanner address, with a written reason, approver and review date." },
          { id: "b", label: "Exclude the whole 192.0.2.0/24 subnet from every detection." },
          { id: "c", label: "Exclude all domain admins and service accounts from identity alerts." },
          { id: "d", label: "Turn off the lateral movement detections, because they are noisy." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: be as narrow as possible, document every exclusion with a review date, and never exclude identities because of their privilege. A broad exclusion is a hole an attacker can use, and the pass-the-hash and DCSync alerts should stay untouched.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "it-service-management",
    slug: "work-the-service-desk-queue",
    ticket: {
      id: "REQ-2084",
      title: "Work the Service Desk Queue",
      priority: "Normal",
      from: "Service Desk Queue",
      request:
        "Today's queue has eight tickets of mixed priority. You are on the desk: sort them into the right kind of work, set priority and SLAs, decide who handles what, write the notes properly and turn the repeat problem into a knowledge article.",
      requirements: [
        "Use the evidence on this page: the morning queue, the priority matrix and the draft notes.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "queue",
        title: "Morning queue",
        kind: "table",
        body:
          "Ticket | Summary | Reported by\nT1 | Cannot print to the Floor 2 printer, all 30 staff on the floor affected | Floor 2 supervisor\nT2 | New starter Maria Lopez needs a laptop and an AD account | HR\nT3 | VPN drops every afternoon, third user this week | Three remote staff\nT4 | Root cause of the afternoon VPN drops | Opened by the service desk\nT5 | Finance share \\\\fs01\\finance unreachable for 40 users since 09:10 | Finance manager\nT6 | Outlook keeps asking for a password after a reset | One user\nT7 | Request for a second monitor | One user\nT8 | The Managing Director cannot open her calendar before a board meeting at 11:00 | Executive assistant",
      },
      {
        id: "matrix",
        title: "Priority matrix and targets (this company)",
        kind: "table",
        body:
          "Impact \\ Urgency | High | Medium | Low\nCompany-wide | P1 | P2 | P3\nDepartment | P2 | P3 | P3\nSingle user | P3 | P4 | P4\n\nTargets: P1 respond 15 min, resolve 4 h | P2 respond 1 h, resolve 8 h | P3 respond 4 h, resolve 3 days | P4 respond 1 day, resolve 5 days\nThe clock may be paused only while the ticket waits on the customer.",
      },
      {
        id: "notes",
        title: "Draft notes from the last shift",
        kind: "note",
        body:
          "T6 resolution note: \"Fixed. User OK.\"\n\nT5 escalation note: \"fs01 is broken, please look. Password for the admin account is Winter2026! if you need it.\"\n\nT5 facts the last shift had but did not write down: fs01 pings and accepts RDP, the Server service is running, Event ID 7 in the System log at 09:08 for the disk driver, the E: volume shows offline in Disk Management, nothing was changed on the server, the P2 resolve target is 17:10.",
      },
    ],
    parts: [
      {
        id: "classify",
        kind: "table",
        lesson: 1,
        prompt: "Classify each ticket from the queue as an incident, a service request or a problem.",
        columns: ["Type"],
        rows: [
          { id: "t1", label: "T1: Floor 2 printer unreachable, 30 staff affected", cells: [{ id: "t1-type", column: "Type" }] },
          { id: "t2", label: "T2: New starter needs a laptop and an AD account", cells: [{ id: "t2-type", column: "Type" }] },
          { id: "t4", label: "T4: Root cause of the afternoon VPN drops", cells: [{ id: "t4-type", column: "Type" }] },
          { id: "t7", label: "T7: Request for a second monitor", cells: [{ id: "t7-type", column: "Type" }] },
        ],
        options: [
          { id: "incident", label: "Incident" },
          { id: "request", label: "Service request" },
          { id: "problem", label: "Problem" },
          { id: "change", label: "Change" },
        ],
        answer: { "t1-type": "incident", "t2-type": "request", "t4-type": "problem", "t7-type": "request" },
        explanation:
          "Lesson 1: an unplanned interruption is an incident, a standard ask for something the desk normally provides is a service request, and the underlying cause of repeating incidents is a problem. Link the three VPN incidents (T3) to the problem record so the history stays clear.",
      },
      {
        id: "priority",
        kind: "table",
        lesson: 2,
        prompt: "Use the company matrix to set the priority of each ticket from its impact and urgency.",
        columns: ["Priority"],
        rows: [
          { id: "t1", label: "T1: Floor 2 printer (a department, urgent: the floor cannot print)", cells: [{ id: "t1-p", column: "Priority" }] },
          { id: "t7", label: "T7: Second monitor (one user, not urgent)", cells: [{ id: "t7-p", column: "Priority" }] },
          { id: "t5", label: "T5: Finance share (a department, urgent: month end)", cells: [{ id: "t5-p", column: "Priority" }] },
          { id: "t8", label: "T8: MD's calendar (one user, urgent: meeting at 11:00)", cells: [{ id: "t8-p", column: "Priority" }] },
        ],
        options: [
          { id: "p1", label: "P1" },
          { id: "p2", label: "P2" },
          { id: "p3", label: "P3" },
          { id: "p4", label: "P4" },
        ],
        answer: { "t1-p": "p2", "t7-p": "p4", "t5-p": "p2", "t8-p": "p3" },
        explanation:
          "Lesson 2: priority comes from impact and urgency in the matrix, not from who shouts loudest. A single executive with an urgent need is low impact and high urgency, so P3 here; department-wide and urgent is P2. Raise a ticket later if it turns out to affect more people, and note why.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the work in the order the desk should take it, given the SLA targets.",
        items: [
          { id: "t6", label: "T6: Outlook password prompts (P4, resolve target in 5 days)" },
          { id: "t1", label: "T1: Floor 2 printer (P2, reported 10:00, resolve target 18:00)" },
          { id: "t8", label: "T8: MD's calendar (P3, resolve target in 3 days, but needed before 11:00)" },
          { id: "t5", label: "T5: Finance share (P2, reported 09:10, resolve target 17:10)" },
        ],
        answer: ["t5", "t1", "t8", "t6"],
        explanation:
          "Lesson 2: take breaching or soon-to-breach P1 and P2 first, then the rest by due time rather than arrival order. Of the two P2 tickets the Finance share is due first. T8 is only P3, but the desk can see the 11:00 need and act on it before it becomes a miss. If an SLA will be missed, say so early and tell the requester instead of letting it breach silently.",
      },
      {
        id: "notes",
        kind: "multi",
        lesson: 3,
        prompt: "Select what a good resolution note for T6 and a good escalation note for T5 must contain.",
        options: [
          { id: "a", label: "T6: the cause (an old password stored in Credential Manager), the action taken and how it was confirmed." },
          { id: "b", label: "T5: the impact (40 users, P2, since 09:10) and the SLA target." },
          { id: "c", label: "T5: what was checked and found, with the exact evidence (Event ID 7 at 09:08, E: offline) and that nothing was changed." },
          { id: "d", label: "T5: the exact ask, for example bring E: online or advise." },
          { id: "e", label: "T5: the admin password, so the server team can sign in quickly." },
          { id: "f", label: "T6: just \"Fixed. User OK.\", because the user is happy." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: notes must make sense to someone with no context: facts, exact errors and timestamps, results of each step and a clear ask. Never put passwords in a ticket (reference the vault instead), and a one-line closure leaves the next reader with nothing.",
      },
      {
        id: "escalate",
        kind: "multi",
        lesson: 4,
        prompt: "Select the right moves for T5, where the E: volume on fs01 is offline.",
        options: [
          { id: "a", label: "Escalate functionally to the server team (tier 2), because the next step is beyond the runbook." },
          { id: "b", label: "Send the note with impact, what you checked, the evidence and the exact ask, so they can start without calling you." },
          { id: "c", label: "Say who owns the ticket now, and tell the Finance manager that it has moved and what happens next." },
          { id: "d", label: "Escalate early, well before the 17:10 resolve target is at risk." },
          { id: "e", label: "Try bringing the volume online yourself first and hand over without saying you did." },
          { id: "f", label: "Wait until the SLA has breached, then escalate with \"please look\"." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: escalate when you are out of runbook steps and the impact is large, with a note the receiver can act on. Keep ownership clear and tell the requester. Changing things and not saying so, or escalating after a breach with no detail, loses time.",
      },
      {
        id: "kb",
        kind: "multi",
        lesson: 5,
        prompt: "T6 is a repeat problem. Select what the knowledge article for it should be like.",
        options: [
          { id: "a", label: "A title that matches how users describe it: \"Outlook keeps asking for a password after a reset\"." },
          { id: "b", label: "The symptoms, the cause, numbered fix steps and how to confirm it worked." },
          { id: "c", label: "One problem only, with the versions it applies to and keywords including the exact error text." },
          { id: "d", label: "A review by a second person before it is published, and a review date so it can be retired later." },
          { id: "e", label: "Two or three unrelated fixes in one long article, to save time." },
          { id: "f", label: "The service account password, so the steps can be tried at once." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: an article is findable, covers one problem, has tested steps and goes through draft, review, publish and later review. Never put secrets in articles, and link the article to the ticket that used it.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "hybrid-identity",
    slug: "connect-on-premises-ad-to-the-cloud",
    ticket: {
      id: "REQ-2062",
      title: "Connect On-Premises AD to the Cloud",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Sync our existing accounts to the cloud so staff use one identity everywhere. Plan the sync from HQ-SYNC01 for Microsoft 365: the model, the scope, the sign-in method, and the two accounts that failed in the pilot.",
      requirements: [
        "Use the evidence on this page: Priya's note, the forest check and the pilot sync errors.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: One login for everyone\n\nHi,\nAll 300 staff accounts live in our Active Directory and I do not want a second set of passwords in the cloud. The head office is on a single forest. If the office internet link drops, people working from home must still be able to sign in to Microsoft 365. Please also keep service accounts and the admin accounts out of the cloud.\nThanks, Priya",
      },
      {
        id: "forest",
        title: "Forest check",
        kind: "log",
        body:
          "PS> Get-ADForest | Select-Object -ExpandProperty UPNSuffixes\n(no output)\n\nPS> Get-ADUser -Filter * | Group-Object { $_.UserPrincipalName.Split('@')[1] } | Select-Object Name, Count\nName          Count\ncorp.local      312\n\nVerified domain in the tenant: example.com\n\nOUs: OU=Staff (300 users), OU=ServiceAccounts, OU=Admins, OU=Domain Controllers",
      },
      {
        id: "errors",
        title: "Pilot sync errors",
        kind: "table",
        body:
          "Object | Error | Detail\njlee | AttributeValueMustBeUnique | ProxyAddresses smtp:jlee@example.com is also on SAM account jlee2 (an old test account)\nmpatel | InvalidSoftMatch / duplicate | UserPrincipalName already used by a cloud-only user created by hand\n\nThe pilot admin fixed jlee's address in the Entra admin center; the error returned after the next sync.",
      },
    ],
    parts: [
      {
        id: "model",
        kind: "single",
        lesson: 1,
        prompt: "All accounts already live in Active Directory, there is one forest, and Priya wants one password. Which model fits best?",
        options: [
          { id: "a", label: "Synchronized identity: manage users on-premises and copy them to Entra ID." },
          { id: "b", label: "Cloud-only identity: recreate every account in Entra ID by hand." },
          { id: "c", label: "Federated identity with AD FS, because it is the most enterprise choice." },
          { id: "d", label: "Leave the cloud accounts separate and let users keep two passwords." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: synchronized identity suits accounts that already live on-premises, and the lesson says to choose the simplest model that meets the need. Federation adds servers to run for years.",
      },
      {
        id: "upn",
        kind: "single",
        lesson: 1,
        prompt: "All users have a corp.local UPN. What do you do before syncing?",
        options: [
          { id: "a", label: "Add example.com as a UPN suffix in the forest and move the users to it, because .local cannot be verified as an internet domain." },
          { id: "b", label: "Sync as they are; users will sign in as name@tenant.onmicrosoft.com and that is fine." },
          { id: "c", label: "Verify corp.local in the Entra admin center." },
          { id: "d", label: "Rename the users in the cloud after the sync." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a non-routable suffix cannot be verified, so users would sign in with the onmicrosoft.com address. Add and verify a routable suffix in the on-premises forest first, and manage synced users on-premises.",
      },
      {
        id: "install",
        kind: "multi",
        lesson: 2,
        prompt: "Select every step that matches how the lessons say to set up Entra Connect Sync for this ticket.",
        options: [
          { id: "a", label: "Install it on the domain-joined member server HQ-SYNC01, not on a domain controller." },
          { id: "b", label: "Choose Customize and tick only OU=Staff on the Domain and OU filtering page." },
          { id: "c", label: "Use a cloud account with the Hybrid Identity Administrator role to write to Entra ID." },
          { id: "d", label: "Sync the whole domain so the service and admin accounts are available in the cloud too." },
          { id: "e", label: "Install it on a domain controller to save a server." },
          { id: "f", label: "Protect and patch HQ-SYNC01 like a domain controller and restrict who can log on." },
        ],
        answer: ["a", "b", "c", "f"],
        explanation:
          "Lesson 2: install on a member server, use OU filtering so service and privileged accounts stay out, use the Hybrid Identity Administrator role, and protect the server like a domain controller because it holds sensitive credentials.",
      },
      {
        id: "cloudsync",
        kind: "single",
        lesson: 3,
        prompt: "A colleague suggests Cloud Sync instead. Which statement is true?",
        options: [
          { id: "a", label: "Cloud Sync uses a lightweight provisioning agent with outbound HTTPS only, supports multiple disconnected forests, and has fewer features, so compare it with your needs; install two or more agents." },
          { id: "b", label: "Cloud Sync and Entra Connect Sync should both sync the same accounts so one is a backup." },
          { id: "c", label: "Cloud Sync needs inbound ports opened to the provisioning agent." },
          { id: "d", label: "Cloud Sync has every feature of Entra Connect Sync." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the agent makes outbound HTTPS connections only, several agents give resilience, multi-forest is a strength and the feature set is smaller. Never run both tools for the same objects.",
      },
      {
        id: "signin",
        kind: "single",
        lesson: 4,
        prompt: "People working from home must still sign in to Microsoft 365 if the office link drops, and the brief asks for single sign-on on office computers. Which sign-in setup fits?",
        options: [
          { id: "a", label: "Password hash synchronization with Seamless SSO enabled." },
          { id: "b", label: "Pass-through authentication with a single agent on HQ-SYNC01." },
          { id: "c", label: "AD FS federation with one federation server." },
          { id: "d", label: "Password hash synchronization, but without any SSO because it cannot be combined." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: with PHS the password is checked in the cloud, so sign-in survives an office outage, and Seamless SSO can be combined with it. PTA with one agent or a single federation server makes cloud sign-in depend on the office.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps in order for fixing jlee's duplicate ProxyAddresses error.",
        items: [
          { id: "confirm", label: "Confirm the error has cleared in the sync errors view and the user shows as synced" },
          { id: "delta", label: "Run a delta sync with Start-ADSyncSyncCycle -PolicyType Delta and wait for it to finish" },
          { id: "find", label: "Read the error text and find the other object holding smtp:jlee@example.com in Active Directory" },
          { id: "fix", label: "Correct or remove the duplicate address on the wrong account (jlee2) in Active Directory" },
        ],
        answer: ["find", "fix", "delta", "confirm"],
        explanation:
          "Lesson 5: read the actual error, fix it at the source in Active Directory (a change made only in the cloud will not stick, as the pilot showed), run a delta sync rather than repeated full syncs, then confirm the error has cleared.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "microsoft-intune",
    slug: "manage-laptops-with-intune",
    ticket: {
      id: "REQ-2064",
      title: "Manage Laptops With Intune",
      priority: "Normal",
      from: "Dev Patel, IT Manager",
      request:
        "Bring company laptops under cloud management and enforce compliance. We are rolling out 40 new laptops and one has just been reported lost. Decide how the laptops enroll, what the profile and compliance policy must contain, how the VPN client is deployed and what happens to the lost laptop.",
      requirements: [
        "Use the evidence on this page: Dev's note, the rollout plan and the VPN package draft.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: New laptops and one lost\n\nHi,\nThe 40 new laptops are bought for the sales and finance teams. I want them to arrive at the user's desk, sign in with the work account and be ready, with nobody from IT touching them. I also want any laptop that is not encrypted to be blocked from company mail, but only once people have had time to fix it. Last night Tara in sales left her company laptop in a taxi. It had customer files on it.\nThanks, Dev",
      },
      {
        id: "plan",
        title: "Rollout plan",
        kind: "table",
        body:
          "Item | Detail\nDevices | 40 new company laptops, hardware hashes supplied by the vendor\nSign-in | Work accounts in Microsoft Entra ID, Intune licences assigned\nPilot group | 5 IT staff laptops\nSettings wanted | BitLocker on, Windows Firewall on, screen lock after 5 minutes\nCompliance wanted | BitLocker on, Secure Boot on, minimum Windows build\nApp wanted | Company VPN client (setup.msi)\nLost device | TARA-LT01, last check-in 2 days ago",
      },
      {
        id: "pkg",
        title: "Draft VPN package settings",
        kind: "log",
        body:
          "Package: IntuneWinAppUtil.exe -c C:\\Source\\VPN -s setup.msi -o C:\\Output\nInstall command: setup.msi /qn\nUninstall command: (blank)\nDetection rule: (none)\nAssignment: Required, All devices",
      },
    ],
    parts: [
      {
        id: "enroll",
        kind: "single",
        lesson: 1,
        prompt:
          "Dev wants new company laptops to be ready after the user signs in, with no IT touch. Which route fits?",
        options: [
          { id: "a", label: "Windows Autopilot: register the hardware hashes, assign a deployment profile to a device group, and let the user sign in with the work account at first start." },
          { id: "b", label: "Ask each user to add a personal account in Settings, which enrolls the device as a bring-your-own device." },
          { id: "c", label: "Join every laptop to the old domain by hand, then enroll it later from the Intune admin center." },
          { id: "d", label: "Retire each laptop after delivery so it enrolls itself again." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Autopilot is the main route for company devices. The device is registered by its hardware hash, the user signs in with a work account, and the device joins Microsoft Entra ID and enrolls automatically.",
      },
      {
        id: "profile",
        kind: "multi",
        lesson: 2,
        prompt:
          "Which choices are right for the configuration profile (BitLocker, firewall, screen lock)? Choose all that apply.",
        options: [
          { id: "a", label: "Build it from the settings catalog and assign it to the pilot group first." },
          { id: "b", label: "Read the per-device status afterwards, because a profile that exists has not necessarily applied." },
          { id: "c", label: "Assign it to every laptop on day one so a mistake is found quickly." },
          { id: "d", label: "Target a user group for these device-level settings so they follow the user to every device." },
          { id: "e", label: "Create several overlapping profiles for the same settings so one of them is sure to apply." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: pilot first, because a bad BitLocker or firewall setting reaches every device within the hour, and always read the device status. Overlapping profiles cause conflicts, and device settings should target devices, not users.",
      },
      {
        id: "compliance",
        kind: "order",
        lesson: 3,
        prompt:
          "Put the steps in the order that blocks unencrypted laptops from company mail without locking anyone out.",
        items: [
          { id: "caon", label: "Create a Conditional Access policy that requires a compliant device for Microsoft 365, and switch it from report-only to on" },
          { id: "policy", label: "Create the compliance policy requiring BitLocker, Secure Boot and a minimum Windows build" },
          { id: "grace", label: "Add an action to mark devices noncompliant after a grace period and email the user" },
          { id: "ca", label: "Create the Conditional Access policy in report-only mode and read what it would have blocked" },
          { id: "assign", label: "Assign the compliance policy and let devices check in and report their state" },
        ],
        answer: ["policy", "grace", "assign", "ca", "caon"],
        explanation:
          "Lesson 3: the compliance policy and its grace period come first and devices must report in before access is tied to them. Report-only mode shows the effect before the requirement is enforced, so nobody is locked out by surprise.",
      },
      {
        id: "app",
        kind: "table",
        lesson: 4,
        prompt:
          "The draft VPN package has problems. For each setting, choose what it should be.",
        columns: ["Correct setting"],
        rows: [
          { id: "install", label: "Install command", cells: [{ id: "install-fix", column: "Correct setting" }] },
          { id: "detect", label: "Detection rule", cells: [{ id: "detect-fix", column: "Correct setting" }] },
          { id: "assign", label: "Assignment for the first release", cells: [{ id: "assign-fix", column: "Correct setting" }] },
        ],
        options: [
          { id: "msiexec", label: "msiexec /i setup.msi /qn" },
          { id: "productcode", label: "The MSI product code, so Intune can tell whether it is installed" },
          { id: "pilot", label: "Required, assigned to the pilot group" },
          { id: "all", label: "Required, assigned to all devices at 9am" },
          { id: "none", label: "No detection rule, because Intune works it out" },
        ],
        answer: { "install-fix": "msiexec", "detect-fix": "productcode", "assign-fix": "pilot" },
        explanation:
          "Lesson 4: an MSI is installed with msiexec and a silent switch, because the install runs as System with no desktop. The detection rule tells Intune whether the app is already there, and the first release goes to a pilot group rather than every device.",
      },
      {
        id: "lost",
        kind: "single",
        lesson: 5,
        prompt:
          "Tara's lost laptop holds customer files and was last seen 2 days ago. What is the right way to handle TARA-LT01?",
        options: [
          { id: "a", label: "Send a Wipe from Intune (after a remote lock if it may be found), disable the user's sign-in and revoke sessions in Entra ID, and keep the device record until the wipe completes." },
          { id: "b", label: "Delete the device record from Intune straight away, so the laptop is no longer managed by anyone." },
          { id: "c", label: "Send a Retire, because it removes everything including personal data." },
          { id: "d", label: "Do nothing: an offline laptop is already protected." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a Wipe suits a lost company device, but it applies only when the device connects, so also disable the sign-in and revoke sessions. Deleting the record first loses the ability to send the command, and Retire removes only company data.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "exchange-online",
    slug: "fix-email-for-a-department",
    ticket: {
      id: "INC-2067",
      title: "Fix Email for a Department",
      priority: "High",
      from: "Omar Haddad, Finance Lead",
      request:
        "Finance says invoices to accounts@ are not arriving and an ex-employee still sees the shared mailbox. Trace the missing messages, fix what is redirecting them and correct who has access to accounts@.",
      requirements: [
        "Use the evidence on this page: Omar's email, the message trace and the mail flow rules.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Omar's email",
        kind: "email",
        body:
          "Subject: Invoices not arriving\n\nHi,\nSuppliers say they sent invoices to accounts@contoso.com on Tuesday but nobody in Finance has seen them. Also, Jamie left in October and still sees the accounts mailbox in his Outlook when he logs in as a contractor. Finance staff can read the mailbox but several of them cannot reply from the accounts address.\nThanks, Omar",
      },
      {
        id: "trace",
        title: "Message trace",
        kind: "log",
        body:
          "PS> Get-MessageTrace -RecipientAddress accounts@contoso.com -StartDate (Get-Date).AddDays(-3) -EndDate (Get-Date) | Format-Table Received, SenderAddress, Status\n\nReceived             SenderAddress           Status\n--------             -------------           ------\n12/15/2026 09:14     billing@supplier.example Delivered\n12/15/2026 11:02     ar@vendor.example        Delivered\n\nPS> Get-MessageTrace -MessageId \"<inv-4471@supplier.example>\" | Get-MessageTraceDetail\nEvent            Detail\n-----            ------\nReceive          Message received by the service\nTransport rule   Rule \"Route invoices to archive\" matched. Action: redirect to archive-old@contoso.com",
      },
      {
        id: "rules",
        title: "Mail flow rules",
        kind: "table",
        body:
          "Name | Priority | State | Condition | Action\nRoute invoices to archive | 0 | Enabled | Subject contains \"invoice\" | Redirect to archive-old@contoso.com\nExternal sender warning | 1 | Enabled | Sender is outside the organisation | Prepend warning banner",
      },
      {
        id: "perms",
        title: "Access on accounts@contoso.com",
        kind: "table",
        body:
          "Trustee | Full Access | Send As\nfinance-team (security group) | Yes | No\njamie.lee@contoso.com (left in October) | Yes | Yes\nNT AUTHORITY\\SELF | Yes | No",
      },
    ],
    parts: [
      {
        id: "trace",
        kind: "single",
        lesson: 5,
        prompt:
          "The trace says Delivered, but Finance never saw the invoices. What does the trace detail show?",
        options: [
          { id: "a", label: "A transport rule matched and redirected the message to archive-old@contoso.com, so Exchange delivered it, just not to accounts@." },
          { id: "b", label: "The messages were quarantined as malware and are waiting for release." },
          { id: "c", label: "The suppliers' servers never sent the messages." },
          { id: "d", label: "Delivered means Finance's Outlook received them, so the problem is on the Finance laptops." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: open the trace detail and read the events. The Transport rule event names the rule that matched and its action. Delivered means Exchange handed the message over, not that it reached the mailbox you expected.",
      },
      {
        id: "rule",
        kind: "table",
        lesson: 4,
        prompt:
          "Decide what to do with each mail flow rule so invoices reach accounts@ and the banner keeps working.",
        columns: ["Action"],
        rows: [
          { id: "route", label: "Route invoices to archive (priority 0, redirects)", cells: [{ id: "route-act", column: "Action" }] },
          { id: "banner", label: "External sender warning (priority 1)", cells: [{ id: "banner-act", column: "Action" }] },
        ],
        options: [
          { id: "disable", label: "Disable it, or remove its redirect action, after checking who asked for it" },
          { id: "keep", label: "Keep it as it is" },
          { id: "delete", label: "Delete it without checking, because it is not needed" },
        ],
        answer: { "route-act": "disable", "banner-act": "keep" },
        explanation:
          "Lesson 4: the redirect rule is what moved the mail, so it must be changed. Check who asked for it first. The warning banner rule is unrelated and should stay. Rules change mail in transit, so the invoices already redirected must be recovered from the archive mailbox.",
      },
      {
        id: "remove",
        kind: "single",
        lesson: 2,
        prompt:
          "How should Jamie's access to accounts@ be removed?",
        options: [
          { id: "a", label: "Remove his Full Access with Remove-MailboxPermission and his Send As with Remove-RecipientPermission, and confirm with Get-MailboxPermission." },
          { id: "b", label: "Remove only Full Access, because Send As is not an access right." },
          { id: "c", label: "Delete the accounts@ mailbox and create a new one." },
          { id: "d", label: "Ask Jamie to remove the mailbox from his own Outlook." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Full Access and Send As are separate permissions, so both must be removed, and the audit commands confirm the result. Outlook may take up to an hour to catch up after a change.",
      },
      {
        id: "grant",
        kind: "multi",
        lesson: 2,
        prompt:
          "Finance staff can read accounts@ but cannot reply from it. Which fixes are right? Choose all that apply.",
        options: [
          { id: "a", label: "Grant Send As on accounts@ to the finance-team security group." },
          { id: "b", label: "Keep granting access to the group rather than to each person." },
          { id: "c", label: "Grant Send As to each of the staff one at a time." },
          { id: "d", label: "Give the accounts@ mailbox a known password so staff can sign in to it." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: Full Access lets people read and manage, while Send As is what lets mail come from the shared address. Grant it to the security group so access follows membership. Shared mailboxes should not be signed in to.",
      },
      {
        id: "confirm",
        kind: "order",
        lesson: 5,
        prompt:
          "Put the steps in order to fix the problem and prove that delivery now works.",
        items: [
          { id: "retest", label: "Send a test invoice from outside and run Get-MessageTrace again to confirm it is Delivered to accounts@" },
          { id: "trace", label: "Run a message trace and read the trace detail to find the rule that redirected the invoices" },
          { id: "recover", label: "Recover the redirected invoices from archive-old@ and give them to Finance" },
          { id: "perms", label: "Remove Jamie's permissions and add Send As for the finance group, then audit the permissions" },
          { id: "fixrule", label: "Disable the redirect rule or remove its action" },
        ],
        answer: ["trace", "fixrule", "recover", "perms", "retest"],
        explanation:
          "Lesson 5: find the cause with the trace first, stop the cause, recover what was lost, correct the access, then test with a new message and a new trace so the fix is proved rather than assumed.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "modern-update-management",
    slug: "modernize-patching",
    ticket: {
      id: "REQ-2070",
      title: "Modernize Patching",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Replace manual patching with cloud-managed update rings and reporting. Our laptops are managed by Intune, our servers are in Azure and on-premises, and last month's update left 14 devices behind. Design the rings, the server schedule and the fix for the failures.",
      requirements: [
        "Use the evidence on this page: Priya's note, the estate summary and the failure report.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Patching\n\nHi,\nWe approve updates by hand on a WSUS server and half the laptops are at home, so many never get them. I want a first small group of ten devices to get each quality update straight away, then everyone else a week later, with updates forced to install within five days. Feature updates must stay on the version we have tested. Servers need their own schedule and I do not want both domain controllers patched in the same window.\nThanks, Priya",
      },
      {
        id: "estate",
        title: "Estate summary",
        kind: "table",
        body:
          "Group | Count | Notes\nLaptops | 210 | Entra joined, managed by Intune, roam on home networks\nPilot volunteers | 10 | IT staff, mixed hardware\nAzure VMs | 12 | Tagged PatchGroup=Wave1 (2 test) or Wave2 (10)\nOn-premises servers | 6 | Not Azure Arc-enabled yet, includes DC01 and DC02\nDevices on old WSUS policy | 31 | Still point to the WSUS server",
      },
      {
        id: "failures",
        title: "Update failure report",
        kind: "log",
        body:
          "Device       Error        Detail\nLT-0041      0x80070002   Disk free 1.2 GB, pending restart from the earlier update\nLT-0077      0x800f0922   Servicing stack error, component store corruption\nLT-0112      0x80070002   Disk free 0.9 GB\nSRV-APP03    (none)       Maintenance window ended before the install finished\n... 10 more devices show the same codes",
      },
    ],
    parts: [
      {
        id: "rings",
        kind: "table",
        lesson: 4,
        prompt:
          "Fill in the Windows Update for Business ring policies for the laptops, using Priya's note.",
        columns: ["Setting"],
        rows: [
          { id: "pilot-def", label: "Pilot ring (10 devices): quality update deferral", cells: [{ id: "pilot-def-v", column: "Setting" }] },
          { id: "broad-def", label: "Broad ring (everyone else): quality update deferral", cells: [{ id: "broad-def-v", column: "Setting" }] },
          { id: "deadline", label: "Both rings: deadline for installing quality updates", cells: [{ id: "deadline-v", column: "Setting" }] },
        ],
        options: [
          { id: "d0", label: "0 days" },
          { id: "d7", label: "7 days" },
          { id: "d5", label: "5 days" },
          { id: "d60", label: "60 days" },
        ],
        answer: { "pilot-def-v": "d0", "broad-def-v": "d7", "deadline-v": "d5" },
        explanation:
          "Lessons 1 and 4: the pilot ring gets the update straight away and acts as the safety check, the broad ring is deferred a week so problems appear first in the pilot, and a deadline of 5 days forces the install and restart even if a user keeps postponing it.",
      },
      {
        id: "feature",
        kind: "single",
        lesson: 1,
        prompt:
          "Priya wants feature updates to stay on the version the company has tested. What is the right setting?",
        options: [
          { id: "a", label: "A feature update policy that pins the devices to the tested Windows version until IT chooses to move them." },
          { id: "b", label: "A quality update deferral of 365 days." },
          { id: "c", label: "Turn off Windows Update on the laptops." },
          { id: "d", label: "Use Active hours, which stop feature updates from ever installing." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a feature update policy can pin a device to a specific Windows version instead of using a plain deferral. A very long deferral leaves devices exposed, and active hours only control when a restart happens.",
      },
      {
        id: "wsus",
        kind: "single",
        lesson: 1,
        prompt:
          "31 laptops still have the old WSUS policy and ignore the ring settings. What should be done?",
        options: [
          { id: "a", label: "Decide the update source for each device and remove the WSUS policy from those laptops so the Windows Update for Business policy applies, then check the result in reporting." },
          { id: "b", label: "Leave both policies and assume the cloud policy always wins." },
          { id: "c", label: "Set a longer deferral for those laptops so they catch up." },
          { id: "d", label: "Delete the rings and approve updates by hand again." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a device with a WSUS server configured can ignore parts of the cloud policy, so decide which source each device uses. Then confirm in reporting that the policy applied.",
      },
      {
        id: "servers",
        kind: "multi",
        lesson: 3,
        prompt:
          "Which choices are right for patching the servers with Azure Update Manager? Choose all that apply.",
        options: [
          { id: "a", label: "Arc-enable the on-premises servers first so Azure Update Manager can manage them." },
          { id: "b", label: "Build one maintenance configuration per PatchGroup tag, using a dynamic scope so new tagged servers join automatically." },
          { id: "c", label: "Put DC01 and DC02 in different windows so both are never down together." },
          { id: "d", label: "Put every server in one window so patching finishes in one night." },
          { id: "e", label: "Skip assessment and turn on installation straight away." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: servers outside Azure must be Azure Arc-enabled, tags and dynamic scope keep schedules current, and servers that depend on each other, such as two domain controllers, are patched in separate windows. Start with assessment before installing.",
      },
      {
        id: "fix",
        kind: "table",
        lesson: 5,
        prompt:
          "Match each failure in the report to its cause and fix.",
        columns: ["Right fix"],
        rows: [
          { id: "disk", label: "LT-0041 and LT-0112: 0x80070002, under 2 GB free", cells: [{ id: "disk-fix", column: "Right fix" }] },
          { id: "store", label: "LT-0077: 0x800f0922, component store corruption", cells: [{ id: "store-fix", column: "Right fix" }] },
          { id: "window", label: "SRV-APP03: window ended before the install finished", cells: [{ id: "window-fix", column: "Right fix" }] },
        ],
        options: [
          { id: "space", label: "Free disk space and clear the pending restart, then retry" },
          { id: "dism", label: "Run DISM /Online /Cleanup-Image /RestoreHealth and sfc /scannow, restart, then retry" },
          { id: "longer", label: "Lengthen the maintenance window so it finishes with room to spare" },
          { id: "uninstall", label: "Uninstall the update from every device" },
        ],
        answer: { "disk-fix": "space", "store-fix": "dism", "window-fix": "longer" },
        explanation:
          "Lesson 5: read the error and fix the cause. Low space and a pending restart block installs, DISM and SFC repair the component store, and an install that outruns its window needs a longer window. Uninstalling everywhere because some devices failed is a common mistake.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "technical-documentation",
    slug: "document-an-environment-for-a-handover",
    ticket: {
      id: "REQ-2087",
      title: "Document an Environment for a Handover",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Our only senior admin leaves in two weeks. Document the environment so someone else can run it. Use the ticket queue, the draft notes and the server details below to decide what to write and how, and be ready for a new hire to follow it on day one.",
      requirements: [
        "Use the evidence on this page: Priya's note, the last 30 days of tickets, the logical network notes, the HQ-FS01 export and the review register.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Priya",
        kind: "email",
        body:
          "Hi,\nSam leaves on the 18th and most of what he knows is in his head. A new administrator, Dana, starts on the 4th and will have the wiki and nothing else. I want Dana to be able to handle the routine requests in her first week and to cope with the worst outages without phoning Sam. Everything goes in the shared IT wiki, not on anyone's desktop.\nThanks,\nPriya",
      },
      {
        id: "tickets",
        title: "Ticket queue, last 30 days (by request type)",
        kind: "table",
        body:
          "Request type | Tickets | Usually done by\nNew starter account | 38 | Sam\nPassword reset or unlock | 61 | Service desk\nAdd a user to a shared folder | 27 | Sam\nInstall or move a printer | 19 | Sam\nPatch a server (monthly window) | 4 | Sam\nDomain controller will not respond | 1 | Sam (night call)\nBackup job failed | 3 | Sam",
      },
      {
        id: "net",
        title: "Sam's sketch of the network (draft, undated)",
        kind: "note",
        body:
          "Internet - firewall - core switch.\nServers on 10.10.10.0/24: DC01, DC02, HQ-FS01.\nStaff on 10.10.20.0/24.\nThe Branch office connects by VPN, and I think it uses 10.20.0.0/16.\nThe drawing is a screenshot on my desktop. I call the file server 'File1'.\nDNS and monitoring both call it HQ-FS01.",
      },
      {
        id: "export",
        title: "Output saved from HQ-FS01 yesterday",
        kind: "log",
        body:
          "CsName      : HQ-FS01\nOsName      : Microsoft Windows Server 2022 Standard\nOsVersion   : 10.0.20348\nCsDomain    : corp.example.com\nRoles       : File-Services, FS-FileServer, Windows-Server-Backup\nAutomatic services running: LanmanServer, DFSR, Spooler, WinDefend\nLatest hotfix installed: 2026-11-12\nDisk E: normal use: 41% full\nThe server has been slow since Monday's patch. This is the first time anyone has exported its settings.",
      },
      {
        id: "register",
        title: "Review register on the wiki",
        kind: "table",
        body:
          "Document | Owner | Last reviewed | Next review\nSOP-001 Create a user | S. Okafor | 2025-03-02 | none set\nRB-003 Users cannot sign in | (blank) | 2024-10-15 | none set\nNET-LOGICAL | (blank) | undated | none set",
      },
    ],
    parts: [
      {
        id: "sops",
        kind: "multi",
        lesson: 1,
        prompt: "Priya wants SOPs for the routine tasks first. Which request types from the ticket queue should get an SOP first? Pick all that apply.",
        options: [
          { id: "reset", label: "Password reset or unlock (61 tickets)" },
          { id: "starter", label: "New starter account (38 tickets)" },
          { id: "folder", label: "Add a user to a shared folder (27 tickets)" },
          { id: "printer", label: "Install or move a printer (19 tickets)" },
          { id: "dc", label: "Domain controller will not respond (1 ticket)" },
          { id: "backup", label: "Backup job failed (3 tickets)" },
        ],
        answer: ["reset", "starter", "folder", "printer"],
        explanation:
          "Lesson 1: SOPs are for work that happens often and must be done the same way each time, so start from the most common request types in the queue: the four routine requests here. An unresponsive domain controller and a failed backup job are things going wrong, so they belong in runbooks (Lesson 4), not SOPs.",
      },
      {
        id: "sop-shape",
        kind: "order",
        lesson: 1,
        prompt: "Put the parts of the new-starter SOP in the order a reader should meet them.",
        items: [
          { id: "verify", label: "How to verify: Get-ADUser <name> -Properties MemberOf shows the department group" },
          { id: "steps", label: "Numbered steps, one action each, with the exact names shown on screen" },
          { id: "purpose", label: "Purpose, document owner, version and last-reviewed date" },
          { id: "fail", label: "What to do if it fails, and who to raise a ticket to" },
          { id: "needs", label: "Prerequisites: the approved HR ticket and Account Operators rights" },
        ],
        answer: ["purpose", "needs", "steps", "verify", "fail"],
        explanation:
          "Lesson 1: a good SOP has a fixed shape. It states its purpose and who owns it, lists the prerequisites, gives the numbered steps, ends with a real verification check, and says what to do if it fails. Dana can then follow it without guessing.",
      },
      {
        id: "diagram",
        kind: "multi",
        lesson: 2,
        prompt: "Sam's network sketch is not ready for the wiki. What must change before it is a handover document? Pick all that apply.",
        options: [
          { id: "names", label: "Use the same device names as DNS and monitoring (HQ-FS01, not File1)" },
          { id: "meta", label: "Date it, record who drew it, and add a legend" },
          { id: "source", label: "Store the editable source file, not only a screenshot" },
          { id: "views", label: "Draw separate views, such as a physical view and a logical view, instead of one cluttered picture" },
          { id: "secret", label: "Add the domain administrator password to the diagram so it is all in one place" },
          { id: "intended", label: "Draw the network as it was meant to be built, not as it is now" },
        ],
        answer: ["names", "meta", "source", "views"],
        explanation:
          "Lesson 2: names must match DNS, monitoring and the inventory; every diagram needs a date, an author and a legend; keep the editable source; and draw one level of detail per view. Passwords never go in a diagram, and a diagram must show how the network really is.",
      },
      {
        id: "baseline",
        kind: "table",
        lesson: 3,
        prompt: "Sort each item from the HQ-FS01 sheet into the kind of baseline information it is.",
        columns: ["Kind"],
        rows: [
          { id: "version", label: "Windows Server 2022 Standard, build 10.0.20348, with the File Services role", cells: [{ id: "version-c", column: "Kind" }] },
          { id: "disk", label: "Drive E: normally 41% full, typical CPU during the working day about 20%", cells: [{ id: "disk-c", column: "Kind" }] },
          { id: "owner", label: "Owner: Finance systems, criticality high, backed up nightly, call the on-call admin", cells: [{ id: "owner-c", column: "Kind" }] },
          { id: "secret", label: "The BitLocker recovery key for drive E:", cells: [{ id: "secret-c", column: "Kind" }] },
        ],
        options: [
          { id: "config", label: "Configuration baseline" },
          { id: "perf", label: "Performance baseline" },
          { id: "identity", label: "Ownership and dependency details for the server sheet" },
          { id: "vault", label: "Does not belong in the sheet: store it in the password vault" },
        ],
        answer: { "version-c": "config", "disk-c": "perf", "owner-c": "identity", "secret-c": "vault" },
        explanation:
          "Lesson 3: a configuration baseline lists settings such as the OS, roles and patch level; a performance baseline records normal CPU, memory and disk use; ownership, criticality, backups and contacts turn a server name into something supportable; and secrets such as recovery keys never go in a baseline sheet. Note that this export was taken after the server became slow, so it is not a known-good baseline and should be marked that way.",
      },
      {
        id: "runbook",
        kind: "order",
        lesson: 4,
        prompt: "Put the sections of runbook RB-003, \"Users cannot sign in\", in the order a tired responder should work through them.",
        items: [
          { id: "fix", label: "Fix: restart the failed service or fail over per the DC recovery SOP" },
          { id: "diagnose", label: "Diagnose: check DC01 and DC02 are up, DNS answers, then run dcdiag, cheapest and safest first" },
          { id: "symptom", label: "Symptom and impact: what the responder sees and how serious it is" },
          { id: "escalate", label: "Verify and escalate: a test user signs in at each site; if not, page AD on-call after 15 minutes" },
          { id: "triage", label: "Triage: is it one site or all, and what does nltest /dsgetdc show" },
        ],
        answer: ["symptom", "triage", "diagnose", "fix", "escalate"],
        explanation:
          "Lesson 4: begin with the symptom the responder sees, then triage to confirm and size the problem, diagnose from cheapest and safest to most invasive, fix, verify, and give a clear escalation path with who and when. Dangerous steps get a warning and a required approval.",
      },
      {
        id: "current",
        kind: "single",
        lesson: 5,
        prompt: "The review register shows blank owners and no review dates, and SOP-001 was last reviewed in 2025. What is the most effective way to keep the new documents trustworthy after Sam leaves?",
        options: [
          { id: "a", label: "Give every document an owner, a version, a last-reviewed date and a review interval, keep one copy in the wiki, and make the change template require \"documentation updated or confirmed unchanged\" before a change is closed" },
          { id: "b", label: "Ask Dana to rewrite everything once in her first month and then leave it alone" },
          { id: "c", label: "Keep a copy on each administrator's desktop so there is always a local version" },
          { id: "d", label: "Remove the dates from the pages so old documents do not look out of date" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: documents go stale when nobody owns them. Owners, versions, review dates and intervals, one searchable home with history, and a change process that is not closed until the SOPs, diagrams and baselines are updated or confirmed unchanged make accuracy a habit rather than a one-time project. A final check is to have someone new complete a task using only the documents.",
      },
    ],
  },  {
    path: "windows-administration",
    module: "windows-autopilot",
    slug: "ship-laptops-straight-to-new-hires",
    ticket: {
      id: "REQ-2065",
      title: "Ship Laptops Straight to New Hires",
      priority: "Normal",
      from: "Grace Kim, Office Manager",
      request:
        "New hires should unbox a laptop and have it set itself up. Ten laptops arrive next week. Work out how to register them, which profile they get, what the Enrollment Status Page should wait for, and why the test laptop does not show our sign-in page.",
      requirements: [
        "Use the evidence on this page: Grace's note, the laptop list and the app list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Grace's note",
        kind: "email",
        body:
          "Subject: Laptops for the new hires\n\nHi,\nTen Windows 11 laptops arrive Monday and the new hires start Wednesday. They will work from home for the first week, so they will not be in the office. I never want to image a laptop again. One test laptop was switched on this morning and it showed a plain Microsoft sign-in, not our logo.\nThanks, Grace",
      },
      {
        id: "laptops",
        title: "Laptop and test device notes",
        kind: "table",
        body:
          "Item | Detail\nLaptops | 10 x Windows 11, TPM 2.0, vendor does not register devices for us\nServer-side | No on-premises domain access for home workers\nSerial numbers | 11 characters, for example 5CG4120ABCD\nTest laptop | Registered 4 minutes ago. Profile status in Intune: Assigning\nLicences | Intune licences assigned to every new hire",
      },
      {
        id: "apps",
        title: "Apps assigned to new hires",
        kind: "table",
        body:
          "App | Assignment | Size | Needed on day one\nEndpoint protection agent | Required, device | Small | Yes\nVPN client | Required, device | Small | Yes\nMicrosoft 365 apps | Required, device | Large | Yes\nDesign suite | Required, device | Very large | No, needed in week 2\nPDF reader | Available | Small | No",
      },
    ],
    parts: [
      {
        id: "register",
        kind: "single",
        lesson: 2,
        prompt: "The vendor does not register devices for you. How do you get the ten laptops known to Autopilot?",
        options: [
          { id: "a", label: "Collect each laptop's hardware hash, for example with Get-WindowsAutopilotInfo, put them in one CSV with a single header row and import it in Intune." },
          { id: "b", label: "Enrol each laptop in Intune by hand and Autopilot will notice it." },
          { id: "c", label: "Image each laptop with the company build and skip registration." },
          { id: "d", label: "Delete the laptops from Intune and Entra ID so they register themselves." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: without a vendor registering them, you collect the hardware hash and import a CSV (or use Get-WindowsAutopilotInfo -Online). A device must be registered before Autopilot recognises it, and Autopilot does not install an image.",
      },
      {
        id: "csv",
        kind: "multi",
        lesson: 2,
        prompt: "Select every problem that would make the CSV import fail or the laptops not match.",
        options: [
          { id: "a", label: "Two header rows, because ten single-laptop files were pasted together." },
          { id: "b", label: "An empty Device Serial Number on one row." },
          { id: "c", label: "Extra columns that are not in the template." },
          { id: "d", label: "A hash taken before a motherboard replacement on one laptop." },
          { id: "e", label: "A blank Windows Product ID." },
          { id: "f", label: "A Group Tag column." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: extra columns, an empty serial number and two header rows make the import fail, and a hash changes with the hardware so a repaired device must be registered again. The Windows Product ID can be blank and the Group Tag is an optional column.",
      },
      {
        id: "profile",
        kind: "table",
        lesson: 3,
        prompt: "Choose the profile setting that fits these new hires working from home.",
        columns: ["Setting"],
        rows: [
          { id: "mode", label: "Deployment mode", cells: [{ id: "mode-s", column: "Setting" }] },
          { id: "join", label: "Join type", cells: [{ id: "join-s", column: "Setting" }] },
          { id: "acct", label: "User account type", cells: [{ id: "acct-s", column: "Setting" }] },
        ],
        options: [
          { id: "ud", label: "User-driven" },
          { id: "sd", label: "Self-deploying" },
          { id: "entra", label: "Microsoft Entra joined" },
          { id: "hybrid", label: "Microsoft Entra hybrid joined" },
          { id: "std", label: "Standard" },
          { id: "admin", label: "Administrator" },
        ],
        answer: { "mode-s": "ud", "join-s": "entra", "acct-s": "std" },
        explanation:
          "Lesson 3: each hire signs in, so user-driven; they have no line of sight to a domain controller from home, so Entra joined (hybrid join needs one); and Standard keeps the first user from becoming a local administrator.",
      },
      {
        id: "name",
        kind: "single",
        lesson: 3,
        prompt: "The name template is HL-%SERIAL%. With 11-character serial numbers, what happens?",
        options: [
          { id: "a", label: "The name HL- plus 11 characters is 14 characters, within the 15-character limit, so it works." },
          { id: "b", label: "The name is 14 characters and Autopilot rejects it." },
          { id: "c", label: "%SERIAL% only works for hybrid joined devices." },
          { id: "d", label: "Names are always random, so the template is ignored." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a device name can be at most 15 characters. HL- is 3 characters and the serial is 11, so 14 fits. A 14-character serial would not fit, and the template does not apply to hybrid joined devices.",
      },
      {
        id: "esp",
        kind: "multi",
        lesson: 4,
        prompt: "Select every setting that belongs in the Enrollment Status Page for these laptops.",
        options: [
          { id: "a", label: "Show app and profile configuration progress." },
          { id: "b", label: "Block device use until the selected required apps are installed." },
          { id: "c", label: "Select the endpoint protection agent, the VPN client and Microsoft 365 apps as blocking apps." },
          { id: "d", label: "Leave the design suite out of the blocking list so it installs after the user reaches the desktop." },
          { id: "e", label: "Select every app, including the design suite, as blocking." },
          { id: "f", label: "Make the PDF reader a blocking app by assigning it as Available." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: block on the few things needed on day one and let large apps install afterwards. Blocking on every app means one slow install holds up the whole device, and an Available app is not tracked by the ESP.",
      },
      {
        id: "brand",
        kind: "single",
        lesson: 5,
        prompt: "The test laptop shows the generic Microsoft sign-in, and its profile status says Assigning. What is the most likely cause and next step?",
        options: [
          { id: "a", label: "Profile assignment takes time after registration; wait until the status is Assigned, check the laptop has network access, restart and try again." },
          { id: "b", label: "The laptop is broken; reimage it." },
          { id: "c", label: "Retry setup repeatedly until it works." },
          { id: "d", label: "Delete the laptop from Autopilot and register it again straight away." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a device registered a minute ago may not be ready, because profile assignment takes time (Not assigned, Assigning, Assigned). Reimaging at the first error and retrying without reading the report are listed mistakes.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 6,
        prompt: "Which provisioning method would let you skip hardware hash registration for this rollout, and is it a good fit?",
        options: [
          { id: "a", label: "Autopilot device preparation: the devices are Windows 11, Entra joined and user-driven, so it fits, though the group and policy setup must be done correctly." },
          { id: "b", label: "Classic Autopilot, because it never needs registration." },
          { id: "c", label: "Self-deploying mode, because the laptops have a TPM." },
          { id: "d", label: "Neither: skipping registration is not possible." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: device preparation uses groups and a policy instead of registered hashes and suits Windows 11, Entra joined, user-driven devices. Classic Autopilot needs registered devices, and self-deploying mode is for no-user devices such as kiosks.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "leading-incidents-and-on-call",
    slug: "run-the-bridge-for-a-site-wide-outage",
    ticket: {
      id: "INC-9120",
      title: "Run the Bridge for a Site-Wide Outage",
      priority: "Critical",
      from: "Rachel Boyd, Director of Operations",
      request:
        "Since 09:12 nobody at Denver, Austin or Boston can sign in. You are the incident commander. Run the bridge: give people their roles, rate the incident, write the update leadership will read, and make sure we learn from it afterwards.",
      requirements: [
        "Use the evidence on this page: the alert summary, the people on the bridge and the on-call runbook.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alerts",
        title: "Alert summary, 09:20",
        kind: "log",
        body:
          "09:12 Sign-in failures rising at Denver, Austin and Boston (about 410 staff)\n09:14 Resolve-DnsName contoso.local -Server dc01 : timed out\n09:15 Cloud email and the public website: normal\n09:18 Change record CHG-3302 applied at 08:50 (DNS forwarder update on dc01 and dc02)\n09:19 Workaround: none known. Payroll runs at 12:00 and needs sign-in",
      },
      {
        id: "people",
        title: "Who has joined the bridge",
        kind: "table",
        body:
          "Person | Skill | Currently\nSam (you) | Senior systems administrator | Opened the bridge\nPriya | Active Directory and DNS expert | Already on dc01\nLeo | Service desk analyst | Fast, accurate typist\nMia | Operations communications | Knows the leadership list\nAlex | Engineer who made CHG-3302 | Wants to start undoing it now",
      },
      {
        id: "runbook",
        title: "On-call runbook: DNS server not responding",
        kind: "note",
        body:
          "Alert: DNS server not responding (dc01)\nImpact: Sign-ins may fail at sites using dc01\nCheck: Resolve-DnsName contoso.local -Server dc01\nFix: Restart-Service DNS; if it fails, fail clients to dc02 via DHCP scope option 6\nEscalate: Network team on-call after 15 minutes\nOwner: nobody listed. Last reviewed: never",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Assign each person a bridge role. The incident commander coordinates and does not type the fixes.",
        columns: ["Role"],
        rows: [
          { id: "sam", label: "Sam", cells: [{ id: "sam-role", column: "Role" }] },
          { id: "priya", label: "Priya", cells: [{ id: "priya-role", column: "Role" }] },
          { id: "leo", label: "Leo", cells: [{ id: "leo-role", column: "Role" }] },
          { id: "mia", label: "Mia", cells: [{ id: "mia-role", column: "Role" }] },
        ],
        options: [
          { id: "ic", label: "Incident commander" },
          { id: "tech", label: "Technical lead" },
          { id: "scribe", label: "Scribe" },
          { id: "comms", label: "Communications lead" },
        ],
        answer: { "sam-role": "ic", "priya-role": "tech", "leo-role": "scribe", "mia-role": "comms" },
        explanation:
          "Lesson 1: the IC runs the response and keeps the picture, the technical lead directs the hands-on work, the scribe records the timeline and the communications lead owns the messages. Priya knows DNS, so she leads the technical work and Sam does not disappear into the keyboard.",
      },
      {
        id: "severity",
        kind: "single",
        lesson: 3,
        prompt: "Rate the incident with the usual four-level scheme. Which severity is right?",
        options: [
          { id: "sev1", label: "Sev 1: a critical service is down for about 410 people at three sites, there is no workaround and payroll is at risk." },
          { id: "sev2", label: "Sev 2: only a key group is affected and there is a partial workaround." },
          { id: "sev3", label: "Sev 3: limited impact, handled in working hours, because cloud email still works." },
          { id: "sev4", label: "Sev 4: treat it as a normal ticket, because the fix is probably a one-line change." },
        ],
        answer: "sev1",
        explanation:
          "Lesson 3: severity follows impact, not how easy the fix looks. Sign-in is a critical service, many users and sites are affected and nothing lets them keep working, so this is Sev 1 with a bridge and executive updates.",
      },
      {
        id: "open",
        kind: "order",
        lesson: 1,
        prompt: "Put the first actions of the incident commander in order.",
        items: [
          { id: "checkin", label: "Set the next check-in time and ask for short reports: what you see, what you did, what you need" },
          { id: "state", label: "State your role and what is known: sign-ins failing since 09:12, DNS suspected" },
          { id: "assign", label: "Assign the technical lead, the scribe and the communications lead" },
          { id: "pause", label: "Ask Alex to hold the rollback until the bridge has agreed the risk and how to undo it" },
        ],
        answer: ["state", "assign", "pause", "checkin"],
        explanation:
          "Lesson 1: open by stating the role and the current understanding, assign the roles, make sure no one changes things without telling the bridge so cause and effect stay separate, and end by setting the check-in time. A fix is proposed with its risk, its proof and its undo.",
      },
      {
        id: "update",
        kind: "multi",
        lesson: 2,
        prompt: "Mia drafts the 09:30 update for leadership. Select every line that belongs in it.",
        options: [
          { id: "a", label: "Impact: staff at Denver, Austin and Boston cannot sign in. Cloud email is unaffected." },
          { id: "b", label: "Status: confirmed, internal DNS is not answering. Suspected, the 08:50 change. Unknown, the exact fault." },
          { id: "c", label: "Needs: a decision on failing over DNS to the secondary site." },
          { id: "d", label: "Next update: 10:00, even if nothing has changed." },
          { id: "e", label: "We expect everything to be fixed by 10:00." },
          { id: "f", label: "Alex's change caused this." },
          { id: "g", label: "The full output of Resolve-DnsName and the event log errors." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: an update gives impact, what is known with its confidence, what is being done, what is needed and when the next update comes. It does not guess a fix time, name or blame people, or paste logs leadership cannot act on.",
      },
      {
        id: "escalate",
        kind: "multi",
        lesson: 3,
        prompt: "This is a Sev 1. Select every step the escalation policy says to take now.",
        options: [
          { id: "a", label: "Page the secondary on-call and the DNS owner." },
          { id: "b", label: "Notify the duty manager and the service desk." },
          { id: "c", label: "Send the first leadership update within 15 minutes." },
          { id: "d", label: "Record the start time, impact and severity in the ticket." },
          { id: "e", label: "Wait for the fix attempt to fail before telling anyone else." },
          { id: "f", label: "Downgrade to Sev 2 because it looks like a simple fix." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: escalate early, because it is not a failure, and follow the Sev 1 checklist. Severity changes only when the impact is confirmed to have changed, and each change is recorded with its reason.",
      },
      {
        id: "postmortem",
        kind: "multi",
        lesson: 4,
        prompt: "The service is back at 10:40. Select every statement that fits the blameless postmortem.",
        options: [
          { id: "a", label: "Start from the scribe's timeline and agree the facts before discussing causes." },
          { id: "b", label: "Look for contributing factors, such as a change without a rollback plan and slow alerting." },
          { id: "c", label: "Ask Alex what they saw and why the change made sense at the time." },
          { id: "d", label: "Give every action item an owner, a due date and a ticket." },
          { id: "e", label: "Close with \"human error: be more careful\" as the root cause." },
          { id: "f", label: "Keep the report inside the bridge team so nobody is embarrassed." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: blameless means asking how the process and tools let this happen. Use the timeline, look for several contributing factors, hear from the person who acted and write actions people can check. \"Human error\" is where the questions should start, and the report is shared so others learn.",
      },
      {
        id: "runbook-fix",
        kind: "multi",
        lesson: 5,
        prompt: "The runbook failed the on-call engineer at 09:15. Select every change that fixes the cause rather than the symptom.",
        options: [
          { id: "a", label: "Name an owner and a review date for the runbook." },
          { id: "b", label: "Update it with what this incident showed, such as the forwarder change and the failover steps." },
          { id: "c", label: "Test that the page reaches the primary and secondary on-call, and that VPN and break-glass access work." },
          { id: "d", label: "Tune the alert and add a handoff note so the next person knows what is unstable." },
          { id: "e", label: "Ask Priya to answer every page, because she is the only one who knows DNS." },
          { id: "f", label: "Mute the DNS alert so the night shift is not woken again." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: a runbook needs an owner and a review date, gets updated after an incident, and the page path and access are tested before the night they are needed. Relying on one hero or muting a useful alert leaves the same hole.",
      },
    ],
  },

  {
    path: "windows-administration",
    module: "hybrid-identity-design-and-authentication",
    slug: "move-off-ad-fs",
    ticket: {
      id: "REQ-2073",
      title: "Move Off AD FS",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Our two AD FS servers and their proxies are old and every certificate renewal is a scare. Plan the move of sign-in to Entra ID so the farm can be retired, and make sure staff keep single sign-on on their office PCs and can still reach file shares.",
      requirements: [
        "Use the evidence on this page: the current design, the domain settings and the device check from a pilot laptop.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "current",
        title: "Current design",
        kind: "note",
        body:
          "Domains: corp.example.com and shop.example.com, both Federated through AD FS (2 servers, 2 proxies in the DMZ)\nSync: Entra Connect, password hash synchronization is not enabled\nStaff PCs: domain-joined, in the office; file servers still use on-premises Active Directory\nReason AD FS was chosen: 'it was the default in the old guide'. No smartcard-only or third-party MFA requirement exists today.",
      },
      {
        id: "domains",
        title: "Get-MgDomain output",
        kind: "log",
        body:
          "Id                 AuthenticationType  IsDefault\n--                 ------------------  ---------\ncorp.example.com   Federated           True\nshop.example.com   Federated           False\ncontoso.onmicrosoft.com Managed        False",
      },
      {
        id: "dsreg",
        title: "dsregcmd /status on a pilot laptop (extract)",
        kind: "log",
        body:
          "+----------------------------------------------------------------------+\n| Device State                                                         |\n+----------------------------------------------------------------------+\n         AzureAdJoined : YES\n          DomainJoined : YES\n\n+----------------------------------------------------------------------+\n| User State                                                           |\n+----------------------------------------------------------------------+\n                NgcSet : NO\n\n+----------------------------------------------------------------------+\n| SSO State                                                            |\n+----------------------------------------------------------------------+\n                AzureAdPrt : YES\n              CloudTgt : NO",
      },
    ],
    parts: [
      {
        id: "method",
        kind: "single",
        lesson: 1,
        prompt:
          "Nothing requires smartcard-only sign-in or a third-party MFA product. Which sign-in method should replace AD FS, and why?",
        options: [
          { id: "a", label: "Password hash synchronization: it is the simplest, needs no on-premises servers at sign-in, keeps cloud sign-in working if every domain controller is down, and is the method Microsoft generally recommends." },
          { id: "b", label: "Stay federated, because federation is the only method that works with Seamless SSO." },
          { id: "c", label: "Pass-through authentication with a single agent, because it needs no inbound firewall rule." },
          { id: "d", label: "Password hash synchronization, because it sends users' cleartext passwords to the cloud for faster sign-in." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: PHS lets Entra ID check the sign-in itself and keeps working with all domain controllers down; federation is mainly kept for requirements the others cannot meet. PHS sends a salted hash of the existing hash, never the password. Seamless SSO works with PHS or PTA, not federation, and a single PTA agent is a single point of failure.",
      },
      {
        id: "prereq",
        kind: "multi",
        lesson: 1,
        prompt:
          "Before the farm can be retired, pick everything that the lesson says must be right about the sign-in method.",
        options: [
          { id: "phs", label: "Password hash synchronization is turned on in Entra Connect and confirmed as running." },
          { id: "both", label: "Both domains are changed from Federated to Managed, because the method is set per verified domain." },
          { id: "only-corp", label: "Only corp.example.com is converted; shop.example.com can stay federated unnoticed." },
          { id: "document", label: "A one-page decision is written: which method, what happens when a domain controller is down, and who is on call." },
          { id: "single", label: "Install a single agent on one server to save effort." },
        ],
        answer: ["phs", "both", "document"],
        explanation:
          "Lesson 1: the method is set per domain, and leaving a second domain on federation by accident is a listed mistake. PHS has to be synchronizing before cloud sign-in can rely on it, and the decision, with the outage behaviour and the person on call, is written down. A single PTA agent is the mistake to avoid, not a plan.",
      },
      {
        id: "sso",
        kind: "table",
        lesson: 2,
        prompt: "Seamless SSO is the replacement for the sign-in experience AD FS gave office PCs. Decide each detail.",
        columns: ["Answer"],
        rows: [
          { id: "works-with", label: "Works with which sign-in methods", cells: [{ id: "works-with-cell", column: "Answer" }] },
          { id: "account", label: "Computer account created in each synced forest", cells: [{ id: "account-cell", column: "Answer" }] },
          { id: "browser", label: "What the browser needs to offer the Kerberos ticket", cells: [{ id: "browser-cell", column: "Answer" }] },
          { id: "key", label: "How the account's Kerberos decryption key is looked after", cells: [{ id: "key-cell", column: "Answer" }] },
        ],
        options: [
          { id: "phs-pta", label: "PHS or PTA, not federation" },
          { id: "fed-only", label: "Federation only" },
          { id: "azureadssoacc", label: "AZUREADSSOACC" },
          { id: "krbtgt", label: "A second krbtgt account" },
          { id: "intranet", label: "Entra sign-in URLs in the Intranet zone, usually pushed by Group Policy" },
          { id: "cert", label: "A client certificate on every PC" },
          { id: "roll", label: "Rolled over regularly (about every 30 days) and never moved or deleted" },
          { id: "never", label: "Left alone: it rotates itself" },
        ],
        answer: { "works-with-cell": "phs-pta", "account-cell": "azureadssoacc", "browser-cell": "intranet", "key-cell": "roll" },
        explanation:
          "Lesson 2: Seamless SSO works with PHS or PTA, uses the AZUREADSSOACC computer account, needs the Entra sign-in URLs in the Intranet zone, and its key does not rotate by itself.",
      },
      {
        id: "hello",
        kind: "single",
        lesson: 3,
        prompt:
          "The pilot laptop shows NgcSet : NO and CloudTgt : NO. Priya wants Windows Hello for Business, and users must open file shares without typing a password. Which design fits?",
        options: [
          { id: "a", label: "Windows Hello for Business with cloud Kerberos trust: confirm the Entra Kerberos server exists first, enable the policy with cloud trust for on-premises authentication, and require MFA at enrolment. No certificate infrastructure is needed." },
          { id: "b", label: "Certificate trust, because it is the newest model and needs no PKI." },
          { id: "c", label: "Key trust, because the PIN is sent to the domain controller to check." },
          { id: "d", label: "Do not enable Hello; the PIN works on any device the user signs in to." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: cloud Kerberos trust uses the Entra Kerberos server, needs no certificates and is recommended for hybrid. The PIN is local to one device and is never sent anywhere. NgcSet shows whether the Hello key exists, and CloudTgt shows whether a cloud Kerberos ticket was issued.",
      },
      {
        id: "join",
        kind: "single",
        lesson: 4,
        prompt:
          "The pilot laptop shows AzureAdJoined : YES and DomainJoined : YES. What is it, and what should the plan say about new laptops?",
        options: [
          { id: "a", label: "Entra hybrid joined, which suits devices that still depend on the domain. For brand-new laptops where nothing needs the domain, Entra join is the usual choice; hybrid join is a transitional state." },
          { id: "b", label: "Entra registered, which is the right choice for every company laptop." },
          { id: "c", label: "Entra joined only, because DomainJoined : YES is a display error." },
          { id: "d", label: "Not joined, because AzureAdPrt can only appear on registered devices." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: both YES means hybrid joined, which is common while apps and file servers still depend on the domain. It is a transitional state, so new devices that need nothing from the domain should be Entra joined, and registered is for personal devices. A PRT (AzureAdPrt : YES) was issued at sign-in.",
      },
      {
        id: "authority",
        kind: "table",
        lesson: 5,
        prompt: "After the move, staff ask where each change should be made. Pick the right place for each.",
        columns: ["Where to make the change"],
        rows: [
          { id: "synced-user", label: "Change the department of a user synced from Active Directory", cells: [{ id: "synced-user-cell", column: "Where to make the change" }] },
          { id: "cloud-user", label: "Change a user created only in Entra ID", cells: [{ id: "cloud-user-cell", column: "Where to make the change" }] },
          { id: "writeback", label: "Edit membership of a cloud-created security group written back to Active Directory", cells: [{ id: "writeback-cell", column: "Where to make the change" }] },
        ],
        options: [
          { id: "onprem", label: "On-premises Active Directory" },
          { id: "cloud", label: "In Entra ID" },
          { id: "either", label: "Either, the sync tool merges both" },
        ],
        answer: { "synced-user-cell": "onprem", "cloud-user-cell": "cloud", "writeback-cell": "cloud" },
        explanation:
          "Lesson 5: a synced user is owned on-premises and a cloud edit would be blocked or overwritten; a cloud-only user is owned in the cloud; and for a written-back group, cloud membership is the master and the on-premises object is not managed by hand.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "microsoft-365-administration",
    slug: "onboard-a-team-to-microsoft-365",
    ticket: {
      id: "REQ-2066",
      title: "Onboard a Team to Microsoft 365",
      priority: "Normal",
      from: "Grace Kim, Office Manager",
      request:
        "The new Logistics team starts today: six people, a team lead (Sam Okafor) and a shared space for files and chat. Get licences, accounts, the group and admin access right, and tell us whether anything is wrong with Microsoft 365 before the team starts.",
      requirements: [
        "Use the evidence on this page: Grace's requirements, the licence overview and the service health extract.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "requirements",
        title: "Requirements from Grace",
        kind: "note",
        body:
          "Team: Logistics, 6 users plus the team lead\nSpace: shared mailbox, calendar, files and a Teams team\nTeam lead: manages the team's membership; no admin rights in the tenant\nLicence: Microsoft 365 Business Premium (includes Entra ID P1)\nDocumentation: record what was done so the next admin can follow it",
      },
      {
        id: "licences",
        title: "Billing > Licenses",
        kind: "table",
        body:
          "Product                          | Purchased | Assigned\nMicrosoft 365 Business Premium   | 10        | 8\n\nNew users: usage location not set on the 6 new accounts.\nAn error appeared when a licence was assigned to the first new account.",
      },
      {
        id: "health",
        title: "Service health extract",
        kind: "log",
        body:
          "TM402318  Incident  Microsoft Teams  Service degradation\n  Some users may be unable to create new teams. Workaround: create the team from the Teams admin center.\n  Status: investigating. Last update 08:40.\n\nEX310021  Advisory  Exchange Online  Service restored\n  Delayed delivery to some external domains. Last update yesterday.\n\nMC771200  Message center  Planned change that needs admin action, in 30 days",
      },
    ],
    parts: [
      {
        id: "licence",
        kind: "single",
        lesson: 1,
        prompt:
          "The licence assignment on the first new account failed. What should you do before assigning licences to all six?",
        options: [
          { id: "a", label: "Set the usage location (a country) on each user, then assign the licence." },
          { id: "b", label: "Buy 6 more seats, because the error means the subscription is full." },
          { id: "c", label: "Assign the onmicrosoft.com domain to each user, because licences only work on the default domain." },
          { id: "d", label: "Switch off Exchange Online in the licence, because mailboxes cause the error." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a user must have a usage location (a country) before a licence can be assigned, because services and legal terms differ by country. Buying seats or switching a service plan off does not fix a missing usage location.",
      },
      {
        id: "seats",
        kind: "single",
        lesson: 1,
        prompt:
          "The licence table shows 10 seats purchased and 8 assigned. You need 6 more licences. What is the right next step?",
        options: [
          { id: "a", label: "Only 2 seats are free, so buy at least 4 more seats (or free seats held by leavers) before assigning all six." },
          { id: "b", label: "Assign all six; the 10 seats cover them." },
          { id: "c", label: "Assign the licence directly to the users and also through a group, to be safe." },
          { id: "d", label: "Remove licences from the 8 existing users to make room." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: you buy seats in a subscription and each user needs one assigned. With 10 bought and 8 assigned, only 2 are free. Assigning a licence both directly and through a group causes confusion about where it came from.",
      },
      {
        id: "group",
        kind: "table",
        lesson: 2,
        prompt: "Pick the right group type for each need.",
        columns: ["Group type"],
        rows: [
          { id: "team", label: "Logistics needs a shared mailbox, calendar, files and a Teams team", cells: [{ id: "team-cell", column: "Group type" }] },
          { id: "access", label: "Grant access to a resource and assign licences to a set of people", cells: [{ id: "access-cell", column: "Group type" }] },
          { id: "mailonly", label: "Only send one email to a set of people", cells: [{ id: "mailonly-cell", column: "Group type" }] },
        ],
        options: [
          { id: "m365", label: "Microsoft 365 group" },
          { id: "security", label: "Security group" },
          { id: "dl", label: "Distribution list" },
        ],
        answer: { "team-cell": "m365", "access-cell": "security", "mailonly-cell": "dl" },
        explanation:
          "Lesson 2: a Microsoft 365 group gives a shared mailbox, calendar, SharePoint site and often a Teams team; a security group grants access and assigns licences; a distribution list only sends email. Creating a distribution list when the team needs files is a listed mistake.",
      },
      {
        id: "lead",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam Okafor, the team lead, should manage who is in the Logistics group but have no admin rights in the tenant. What do you do?",
        options: [
          { id: "a", label: "Make Sam an owner of the Logistics group. Owners manage membership, and no admin role is assigned." },
          { id: "b", label: "Make Sam a Global Administrator, because that is quicker than finding the right role." },
          { id: "c", label: "Make Sam a User Administrator for the whole tenant." },
          { id: "d", label: "Share the administrator account's password with Sam." },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: group owners can manage membership, which takes routine requests off your plate, and no admin role is needed. Handing out Global Administrator because it is quicker is the first listed mistake, and one shared account cannot be held accountable.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Match each job to the narrowest role that fits.",
        columns: ["Role"],
        rows: [
          { id: "reset", label: "Reset passwords for non-administrators", cells: [{ id: "reset-cell", column: "Role" }] },
          { id: "buy", label: "Manage purchases and subscriptions", cells: [{ id: "buy-cell", column: "Role" }] },
          { id: "assign", label: "Assign and remove licences", cells: [{ id: "assign-cell", column: "Role" }] },
          { id: "audit", label: "A read-only view of settings for an auditor", cells: [{ id: "audit-cell", column: "Role" }] },
        ],
        options: [
          { id: "helpdesk", label: "Helpdesk Administrator" },
          { id: "billing", label: "Billing Administrator" },
          { id: "licence", label: "License Administrator" },
          { id: "reader", label: "Global Reader" },
          { id: "global", label: "Global Administrator" },
        ],
        answer: { "reset-cell": "helpdesk", "buy-cell": "billing", "assign-cell": "licence", "audit-cell": "reader" },
        explanation:
          "Lesson 3: many tasks have a narrower role: Helpdesk Administrator resets passwords for non-administrators, Billing Administrator manages purchases, License Administrator assigns licences and Global Reader gives a read-only view. Global Administrator is the most powerful role and is kept to fewer than five people.",
      },
      {
        id: "health",
        kind: "single",
        lesson: 4,
        prompt:
          "A teammate cannot create the new Logistics team in Teams. What does Service health tell you, and what do you do?",
        options: [
          { id: "a", label: "Incident TM402318 matches the symptoms and gives a workaround. Tell the user it is a known issue, note the incident ID in the ticket, create the team from the Teams admin center and stop troubleshooting locally." },
          { id: "b", label: "Ignore it, because the incident is an advisory and does not affect the tenant." },
          { id: "c", label: "Rebuild the user's account, because Service health is only a hint." },
          { id: "d", label: "Plan around MC771200, which is the cause of the failure today." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: an incident (here TM402318) is a significant problem affecting users; when it matches the symptoms you tell users, record the ID and stop troubleshooting. The Message center (MC...) lists planned changes, not the cause of a fault today.",
      },
      {
        id: "joiner",
        kind: "order",
        lesson: 5,
        prompt: "Put the onboarding steps for one new Logistics team member in the right order.",
        items: [
          { id: "handover", label: "Hand over the temporary sign-in details securely and record the change in the ticket" },
          { id: "groups", label: "Add them to the Logistics Microsoft 365 group (and any security group used for licensing)" },
          { id: "licence", label: "Assign a licence, or add them to the licensing group" },
          { id: "create", label: "Create the account" },
          { id: "location", label: "Set the usage location" },
          { id: "mfa", label: "Set up multifactor authentication" },
        ],
        answer: ["create", "location", "licence", "groups", "mfa", "handover"],
        explanation:
          "Lesson 5: create the account, assign a usage location and licence (or add to the licensing group), add them to groups, set up multifactor authentication and hand over the sign-in details securely; every change goes in a ticket so someone can tell later who did what and why.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "incident-response",
    slug: "respond-to-a-compromised-server",
    ticket: {
      id: "INC-2057",
      title: "Respond to a Compromised Server",
      priority: "Critical",
      from: "Security Alert, escalated to Priya Raman, IT Director",
      request:
        "An attacker got into HQ-APP01 through a weak account. You are the incident lead. Work out the order of the response, collect evidence without destroying it, contain the incident, remove every foothold, recover from a clean restore point and make sure the report is useful.",
      requirements: [
        "Use the evidence on this page: the alert, the findings on HQ-APP01 and the backup list.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Security alert",
        kind: "note",
        body:
          "INC-2057, Critical. Event ID 4624 (successful logon) for svc-reports on HQ-APP01 from 203.0.113.50 at 2026-12-10 03:40 UTC, after 212 failed logons (4625) from the same address in the previous hour. The same account also logged on to HQ-FS02 at 03:55 UTC. svc-reports has a short password and no multifactor authentication.",
      },
      {
        id: "findings",
        title: "Findings on HQ-APP01",
        kind: "log",
        body:
          "PS> Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\\Microsoft\\*' }\nTaskName     TaskPath  State\nUpdateCheck  \\         Ready      (runs powershell.exe from C:\\Users\\Public\\u.ps1)\nVeeamAgentJob \\        Ready      (vendor backup job)\n\nPS> Get-LocalGroupMember -Group Administrators\nHQ-APP01\\Administrator\nHQ\\Domain Admins\nHQ-APP01\\svc_backup2    (created 2026-12-10 04:02 UTC)\n\nPS> Get-CimInstance -Namespace root\\subscription -ClassName __EventFilter\nName: WinUpdFilter   (starts u.ps1 every 30 minutes)\n\nPS> Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run'\nOneDrive    C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe",
      },
      {
        id: "backups",
        title: "Backup sets for HQ-APP01",
        kind: "table",
        body:
          "Version | Backup time (UTC)\nA | 2026-12-07 22:00\nB | 2026-12-09 22:00\nC | 2026-12-11 22:00\nD | 2026-12-12 22:00",
      },
    ],
    parts: [
      {
        id: "phases",
        kind: "table",
        lesson: 1,
        prompt: "Place each piece of work in the incident response phase it belongs to.",
        columns: ["Phase"],
        rows: [
          { id: "plan", label: "Central event logs, a contact list and a named incident lead set up beforehand", cells: [{ id: "plan-p", column: "Phase" }] },
          { id: "triage", label: "Confirming the alert is real and rating its severity", cells: [{ id: "triage-p", column: "Phase" }] },
          { id: "stop", label: "Disabling the account, isolating the server and rebuilding it", cells: [{ id: "stop-p", column: "Phase" }] },
          { id: "review", label: "The lessons-learned meeting and the written report", cells: [{ id: "review-p", column: "Phase" }] },
        ],
        options: [
          { id: "prep", label: "Preparation" },
          { id: "detect", label: "Detection and analysis" },
          { id: "contain", label: "Containment, eradication and recovery" },
          { id: "post", label: "Post-incident activity" },
        ],
        answer: { "plan-p": "prep", "triage-p": "detect", "stop-p": "contain", "review-p": "post" },
        explanation:
          "Lesson 1: the four NIST phases are preparation, detection and analysis, containment, eradication and recovery, and post-incident activity. The phases are a loop, so new findings (like the second server HQ-FS02) can send you back to analysis.",
      },
      {
        id: "volatility",
        kind: "order",
        lesson: 2,
        prompt: "Put what you collect from HQ-APP01 in order of volatility, most short-lived first.",
        items: [
          { id: "logs", label: "Event logs, exported as .evtx files" },
          { id: "disk", label: "Files and the disk" },
          { id: "memory", label: "Memory and the running process list" },
          { id: "network", label: "Network connections and logged-on sessions" },
        ],
        answer: ["memory", "network", "disk", "logs"],
        explanation:
          "Lesson 2: collect the data that disappears fastest first: memory and running processes, then network connections and sessions, then files and the disk, then logs. Rebooting would lose the first two straight away.",
      },
      {
        id: "handling",
        kind: "multi",
        lesson: 2,
        prompt: "Which actions are right for collecting evidence from HQ-APP01? Choose all that apply.",
        options: [
          { id: "share", label: "Save the output to a trusted share or USB drive, not to the server's own disk" },
          { id: "evtx", label: "Export the Security, System and PowerShell logs with wevtutil epl so every field is kept" },
          { id: "hash", label: "Hash every collected file with Get-FileHash and keep a record of who collected what and when" },
          { id: "others", label: "Also export the logs that saw the same activity from the domain controller, VPN and firewall" },
          { id: "reboot", label: "Reboot the server first to make sure it is in a safe state" },
          { id: "install", label: "Install a new forensic tool on HQ-APP01 and write the results to C:\\" },
        ],
        answer: ["share", "evtx", "hash", "others"],
        explanation:
          "Lesson 2: use the smallest footprint, save evidence away from the suspect disk, hash it for chain of custody and gather logs from other systems that saw the activity. A reboot loses memory, and installing tools and writing to the server's own disk overwrite evidence.",
      },
      {
        id: "contain",
        kind: "single",
        lesson: 3,
        prompt: "The alert shows svc-reports on HQ-APP01 and also on HQ-FS02. What is the right containment?",
        options: [
          { id: "a", label: "Power off HQ-APP01 straight away and reset the password on svc-reports." },
          { id: "b", label: "Reset the password on svc-reports and leave its open sessions running so users are not disturbed." },
          { id: "c", label: "Disable svc-reports, log off its sessions, isolate HQ-APP01 but keep it powered on, and search 4624 events for the account on other servers, starting with HQ-FS02." },
          { id: "d", label: "Disable the network adapter on HQ-APP01 from the Remote Desktop session you are using." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: disable the account and end its sessions, isolate rather than power off so memory is kept, and search for the account's logons on other systems because every machine it touched is suspect. A password reset while a session is open lets the attacker keep access, and disabling the adapter over your own remote session cuts you off.",
      },
      {
        id: "persistence",
        kind: "multi",
        lesson: 4,
        prompt: "Which findings on HQ-APP01 are the attacker's persistence and must be removed (after recording them)? Choose all that apply.",
        options: [
          { id: "task", label: "Scheduled task UpdateCheck, which runs powershell.exe from C:\\Users\\Public\\u.ps1" },
          { id: "admin", label: "Local administrator svc_backup2, created at 04:02 UTC on 10 December" },
          { id: "wmi", label: "WMI event filter WinUpdFilter, which starts u.ps1 every 30 minutes" },
          { id: "veeam", label: "Scheduled task VeeamAgentJob, the vendor backup job" },
          { id: "onedrive", label: "The OneDrive entry in the HKLM Run key, pointing to the Microsoft OneDrive folder" },
        ],
        answer: ["task", "admin", "wmi"],
        explanation:
          "Lesson 4: persistence includes scheduled tasks, new accounts in Administrators and WMI event subscriptions that survive reboots and password resets. The vendor backup job and the OneDrive Run entry point to genuine software paths. Deleting only the file would leave the task and the WMI filter to download it again.",
      },
      {
        id: "restore",
        kind: "single",
        lesson: 5,
        prompt: "The rebuilt HQ-APP01 needs its data. The first successful attacker logon was at 03:40 UTC on 10 December. Which backup set do you restore data from?",
        options: [
          { id: "a", label: "Set D, 12 December, because it is the newest." },
          { id: "b", label: "Set C, 11 December, because it is after the clean-up started." },
          { id: "c", label: "Set A, 7 December, because older is always safer." },
          { id: "d", label: "Set B, 9 December, the newest set taken before the attacker got in." },
        ],
        answer: "d",
        explanation:
          "Lesson 5: choose a restore point from before the earliest malicious activity. Sets C and D were taken after the attacker was present and may carry their changes. Set A is clean but loses two days of data for no reason.",
      },
      {
        id: "recovery",
        kind: "order",
        lesson: 5,
        prompt: "Put the recovery of HQ-APP01 in the right order.",
        items: [
          { id: "reconnect", label: "Reconnect it to a restricted segment, turn up logging and watch for the IOCs" },
          { id: "rebuild", label: "Rebuild it from the trusted image" },
          { id: "reenable", label: "Re-enable the accounts with new passwords and multifactor authentication" },
          { id: "verify", label: "Patch it, apply the hardened configuration and check that the persistence is absent" },
          { id: "restore", label: "Restore the data from set B and reinstall the application from trusted media" },
        ],
        answer: ["rebuild", "restore", "verify", "reconnect", "reenable"],
        explanation:
          "Lessons 4 and 5: rebuild from a trusted image, restore data (not programs) from before the compromise, verify before reconnecting, bring the server back to a restricted segment with heightened monitoring, and only then re-enable accounts, with changed passwords and MFA where it was missing.",
      },
      {
        id: "report",
        kind: "table",
        lesson: 6,
        prompt: "Put each line of the incident report under the right section.",
        columns: ["Report section"],
        rows: [
          { id: "t", label: "03:40 UTC: first successful logon for svc-reports from 203.0.113.50", cells: [{ id: "t-s", column: "Report section" }] },
          { id: "r", label: "The attacker guessed a short password on an account with no multifactor authentication", cells: [{ id: "r-s", column: "Report section" }] },
          { id: "i", label: "Two servers and one account affected, no data theft found", cells: [{ id: "i-s", column: "Report section" }] },
          { id: "f", label: "Enforce MFA and audit service account passwords: owner Priya Raman, due 29 January", cells: [{ id: "f-s", column: "Report section" }] },
        ],
        options: [
          { id: "timeline", label: "Timeline" },
          { id: "rootcause", label: "Root cause" },
          { id: "scope", label: "Scope and impact" },
          { id: "recs", label: "Lessons learned and recommendations" },
        ],
        answer: { "t-s": "timeline", "r-s": "rootcause", "i-s": "scope", "f-s": "recs" },
        explanation:
          "Lesson 6: the timeline holds dated events in UTC, the root cause says how the attacker got in, scope and impact list the hosts, accounts and business effect, and each recommendation has an owner and a date so it actually gets done.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "privileged-access-and-enterprise-access-model",
    slug: "lock-down-domain-admins",
    ticket: {
      id: "CHG-2463",
      title: "Lock Down Domain Admins",
      priority: "High",
      from: "Marcus Webb, Infrastructure Manager",
      request:
        "An audit found that 14 people in Domain Admins sign in to ordinary workstations with the same account they use for email. Plan how to lock this down: which systems belong to the control plane, how admins should sign in, how to make admin rights temporary, and which protections to turn on for the accounts and the computers.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the audit extract and the sign-in report.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Audit finding on admin accounts\n\nHi,\nThe auditor says one stolen password could hand over the whole domain. Fourteen of us are in Domain Admins and most of us are signed in with those accounts all day, on our own laptops, reading email as well. I would like admin work to happen somewhere safe, rights to switch on only when they are needed, and the most important accounts to be harder to steal. Please do not break the SQL service, which still needs old-style sign-in.\nThanks, Marcus",
      },
      {
        id: "audit",
        title: "Audit extract",
        kind: "table",
        body:
          "Item | Detail\nDomain Admins members | 14, including akhan and bsingh\nakhan | One account for email, browsing and domain administration\nbsingh | Has adm-bsingh for admin work, signs in only to HQ-PAW01\nHQ-DC01 | Domain controller (Windows Server 2025)\nHQ-AAD01 | Microsoft Entra Connect server, syncs identities to the cloud\nHQ-INTUNE | Admin role used to manage laptops and servers\nHQ-FIN-SQL | Finance database server, service account svc-sql needs NTLM and delegation\nHQ-PAW01 | New dedicated admin workstation, not yet hardened",
      },
      {
        id: "signins",
        title: "Sign-in report, last 7 days",
        kind: "log",
        body:
          "Account | Signed in to | Count\nakhan | HQ-DC01 | 9\nakhan | HQ-LAPTOP-AK (daily laptop) | 41\nakhan | HQ-LAPTOP-AK, mail and web | 212\nadm-bsingh | HQ-PAW01 | 18\nsvc-sql | HQ-FIN-SQL | 640",
      },
    ],
    parts: [
      {
        id: "planes",
        kind: "table",
        lesson: 1,
        prompt: "Place each system in the Enterprise Access Model plane it belongs to.",
        columns: ["Plane"],
        rows: [
          { id: "dc", label: "HQ-DC01 (domain controller)", cells: [{ id: "dc-p", column: "Plane" }] },
          { id: "mgmt", label: "HQ-INTUNE (the role that manages laptops and servers)", cells: [{ id: "mgmt-p", column: "Plane" }] },
          { id: "sync", label: "HQ-AAD01 (Entra Connect sync server)", cells: [{ id: "sync-p", column: "Plane" }] },
          { id: "sql", label: "HQ-FIN-SQL (finance database)", cells: [{ id: "sql-p", column: "Plane" }] },
        ],
        options: [
          { id: "control", label: "Control plane" },
          { id: "management", label: "Management plane" },
          { id: "workload", label: "Data and workload plane" },
          { id: "user", label: "User access" },
        ],
        answer: { "dc-p": "control", "mgmt-p": "management", "sync-p": "control", "sql-p": "workload" },
        explanation:
          "Lesson 1: the control plane is everything that controls identity and access, so it holds the domain controller and also the sync server that can change identities. Device and server administration is the management plane, and the apps and data the business runs on are the data and workload plane. Under the clean source principle, anything that controls a resource must be at least as trusted as that resource.",
      },
      {
        id: "accounts",
        kind: "single",
        lesson: 1,
        prompt: "What should happen to akhan's one account that does email, browsing and domain administration?",
        options: [
          { id: "a", label: "Keep it, but ask akhan to sign out of the laptop when not working on the domain." },
          { id: "b", label: "Make a separate named admin account, adm-akhan, for administration and remove admin rights from the everyday account." },
          { id: "c", label: "Rename the account to adm-akhan so it is easier to spot in the logs." },
          { id: "d", label: "Add the account to a group called T0-Admins and leave its other rights alone." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: privileged access is segmented. An account used in one plane is not used in another, so an administrator has a separate, named admin account, and the everyday account has no admin rights. Naming, groups and signing out do not stop a stolen email session from holding Domain Admin rights.",
      },
      {
        id: "paw",
        kind: "multi",
        lesson: 2,
        prompt: "Which of these belong on the plan for the Tier 0 Privileged Access Workstation (PAW)? Choose all that apply.",
        options: [
          { id: "dedicated", label: "Used only for administration: no everyday email, general web browsing or chat" },
          { id: "harden", label: "Secure Boot, BitLocker, Credential Guard and an application allow list (App Control for Business or AppLocker)" },
          { id: "logon", label: "An OU and Group Policy Object whose Allow log on locally right is limited to the named admin group" },
          { id: "jump", label: "Reach servers through a jump server or Remote Desktop Gateway instead of connecting straight to each one" },
          { id: "shortcut", label: "Add an admin tools shortcut to each admin's normal laptop and call it a PAW" },
          { id: "vm", label: "Run the PAW as a virtual machine on the admin's everyday workstation" },
          { id: "mail", label: "Allow email on the PAW so admins can see alerts" },
        ],
        answer: ["dedicated", "harden", "logon", "jump"],
        explanation:
          "Lesson 2: a PAW is a dedicated, hardened computer that only named admins can sign in to, and it uses an intermediary to reach targets. A shortcut on a normal laptop, a PAW hosted inside a less trusted machine and email on the PAW all put the admin session at the mercy of the everyday one.",
      },
      {
        id: "jit",
        kind: "single",
        lesson: 3,
        prompt:
          "Marcus wants Domain Admin rights only when needed. For on-premises Active Directory, which design does that?",
        options: [
          { id: "a", label: "Leave permanent membership in place and also add everyone to a second group with a 3-day activation." },
          { id: "b", label: "Keep standing membership but require a reason in the help desk ticket." },
          { id: "c", label: "Enable the Privileged Access Management feature after testing it (it cannot be turned off), and add admins to the group with Add-ADGroupMember -MemberTimeToLive of a few hours." },
          { id: "d", label: "Move all admins to Protected Users so their rights expire after four hours." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: time-bound group membership in the AD Privileged Access Management feature removes the member automatically, and it shortens the Kerberos ticket to match. The feature cannot be removed once enabled, so test first. Leaving the permanent assignment, activations of days and Protected Users (which limits how accounts sign in, not whether they hold rights) do not give just-in-time rights.",
      },
      {
        id: "protected",
        kind: "table",
        lesson: 4,
        prompt: "Decide what to do with each account for the Protected Users group.",
        columns: ["Decision"],
        rows: [
          { id: "adm", label: "adm-akhan (admin account, used on up-to-date PAWs)", cells: [{ id: "adm-d", column: "Decision" }] },
          { id: "dc", label: "HQ-DC01$ (a computer account)", cells: [{ id: "dc-d", column: "Decision" }] },
          { id: "sql", label: "svc-sql (service account that needs NTLM and delegation)", cells: [{ id: "sql-d", column: "Decision" }] },
        ],
        options: [
          { id: "add", label: "Add to Protected Users" },
          { id: "computer", label: "Leave out: computer accounts do not belong in it" },
          { id: "service", label: "Leave out: it would break the service" },
          { id: "silo", label: "Add to a silo only and never to Protected Users" },
        ],
        answer: { "adm-d": "add", "dc-d": "computer", "sql-d": "service" },
        explanation:
          "Lesson 4: Protected Users stops NTLM, CredSSP and Digest caching, Kerberos delegation and weak Kerberos ciphers, which suits admin accounts on current systems. Computer accounts and service accounts that need NTLM or delegation must not be added, because it would break them. Test with a few admins first.",
      },
      {
        id: "silo",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps to limit adm-akhan to the control plane silo without locking the admin out in the right order.",
        items: [
          { id: "enforce", label: "Switch the policy and silo to enforce mode" },
          { id: "grant", label: "Grant adm-akhan access to the silo with Grant-ADAuthenticationPolicySiloAccess and set the user's silo" },
          { id: "create", label: "Create the authentication policy and silo without -Enforce (audit mode)" },
          { id: "events", label: "Read the Authentication Policy Failures log and confirm only the expected sign-ins would fail" },
        ],
        answer: ["create", "grant", "events", "enforce"],
        explanation:
          "Lesson 4: create the policy and silo in audit mode, tie the account to the silo, read the Authentication Policy Failures events, and only then enforce. Enforcing before testing can lock out the only admin account.",
      },
      {
        id: "guard",
        kind: "multi",
        lesson: 5,
        prompt: "Which statements about Credential Guard and Remote Credential Guard are true? Choose all that apply.",
        options: [
          { id: "vbs", label: "Credential Guard uses virtualization-based security, so it needs UEFI with Secure Boot and a supported edition" },
          { id: "dc", label: "It is not supported on domain controllers, so HQ-DC01 is protected by other means" },
          { id: "live", label: "It does not stop an attacker who already controls a live session or a keylogger" },
          { id: "rcg", label: "Remote Credential Guard, started with mstsc /remoteGuard, keeps reusable credentials off the remote server during Remote Desktop" },
          { id: "all", label: "It protects local accounts and Microsoft accounts as well as domain credentials" },
          { id: "lock", label: "Enable it with UEFI lock on every PC first, because it is easy to undo later" },
        ],
        answer: ["vbs", "dc", "live", "rcg"],
        explanation:
          "Lesson 5: Credential Guard isolates domain credentials in LSAIso using VBS and needs UEFI and Secure Boot. It does not run on domain controllers, does not protect local or Microsoft accounts and does not stop a live session. Remote Credential Guard keeps credentials on the client. UEFI lock needs a firmware visit to remove, so test with the unlocked setting first.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "performance-monitoring",
    slug: "diagnose-a-slow-server",
    ticket: {
      id: "INC-2072",
      title: "Diagnose a Slow Server",
      priority: "High",
      from: "Sam Ortiz, Warehouse Supervisor",
      request:
        "The inventory app is slow every day between 10 and 11 AM. Find the bottleneck, name the process behind it and recommend a fix. Do not buy hardware until the data says to.",
      requirements: [
        "Use the evidence on this page: the baseline, the Data Collector Set log summary and the Resource Monitor notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "baseline",
        title: "Baseline for APP-INV01 (typical weekday, 8:00 to 18:00)",
        kind: "table",
        body:
          "Counter | Average | Peak\n\\Processor(_Total)\\% Processor Time | 28 | 55\n\\System\\Processor Queue Length | 1 | 3\n\\Memory\\Available MBytes | 5200 | 3900\n\\Memory\\Pages/sec | 6 | 40\n\\PhysicalDisk(_Total)\\Avg. Disk sec/Read | 0.006 | 0.014\n\\Network Interface(*)\\Bytes Total/sec | 9 MB/s | 31 MB/s (link is 1 Gbps)",
      },
      {
        id: "dcs",
        title: "Data Collector Set InvLog, 10:00 to 11:00 today (averages)",
        kind: "table",
        body:
          "Counter | Average | Peak\n\\Processor(_Total)\\% Processor Time | 34 | 61\n\\System\\Processor Queue Length | 1 | 4\n\\Memory\\Available MBytes | 4900 | 3700\n\\Memory\\Pages/sec | 8 | 52\n\\PhysicalDisk(_Total)\\Avg. Disk sec/Read | 0.082 | 0.240\n\\PhysicalDisk(_Total)\\Avg. Disk sec/Write | 0.071 | 0.190\n\\PhysicalDisk(_Total)\\Current Disk Queue Length | 14 | 31\n\\Network Interface(*)\\Bytes Total/sec | 11 MB/s | 33 MB/s",
      },
      {
        id: "resmon",
        title: "Resource Monitor, Disk tab, 10:20",
        kind: "log",
        body:
          "Image                 PID    Read B/s    Write B/s  Response ms\nMsMpEng.exe           3120   96 MB/s     0.1 MB/s   210\nsqlservr.exe          2288   3 MB/s      2 MB/s     180\ninvapp.exe            4412   1 MB/s      0.4 MB/s   175\n\nMsMpEng.exe is the antivirus engine. Task Scheduler shows a full scan of D:\\ set to start at 10:00 daily.",
      },
    ],
    parts: [
      {
        id: "counters",
        kind: "multi",
        lesson: 1,
        prompt:
          "You will record the four core resources for two hours. Select the counters that belong in the Data Collector Set.",
        options: [
          { id: "cpu", label: "\\Processor(_Total)\\% Processor Time and \\System\\Processor Queue Length" },
          { id: "mem", label: "\\Memory\\Available MBytes and \\Memory\\Pages/sec" },
          { id: "disk", label: "\\PhysicalDisk(*)\\Avg. Disk sec/Read and Avg. Disk sec/Write" },
          { id: "net", label: "\\Network Interface(*)\\Bytes Total/sec" },
          { id: "all", label: "Every counter of every performance object, sampled once a second" },
          { id: "one", label: "Only \\Processor(_Total)\\% Processor Time, because CPU is the usual cause" },
        ],
        answer: ["cpu", "mem", "disk", "net"],
        explanation:
          "Lesson 1: start with a small set of counters for each of the four core resources. Adding everything produces a tangle nobody can read, and watching one resource hides the real cause.",
      },
      {
        id: "resmon-who",
        kind: "single",
        lesson: 2,
        prompt:
          "The counters show a disk problem during the slow hour. Which tool tells you which process is causing the disk activity right now?",
        options: [
          { id: "a", label: "Resource Monitor, Disk tab: sort Disk Activity by Total (B/sec) and read the processes and their files" },
          { id: "b", label: "Performance Monitor, which names the process behind every counter automatically" },
          { id: "c", label: "The Memory tab of Resource Monitor, because disk problems are memory problems" },
          { id: "d", label: "Reading yesterday's Data Collector Set log, which lists a process for every sample" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Performance Monitor says a resource is busy; Resource Monitor says who is using it. Resource Monitor shows only the present, so you must be watching during the slow hour.",
      },
      {
        id: "dcs-setup",
        kind: "multi",
        lesson: 3,
        prompt:
          "Select the settings that make the Data Collector Set safe to leave running for a week.",
        options: [
          { id: "interval", label: "A sample interval of 15 seconds" },
          { id: "size", label: "A size limit and a circular log (bincirc), so it cannot fill the disk" },
          { id: "drive", label: "Write the log to a drive other than the one being measured, with enough free space" },
          { id: "schedule", label: "A schedule or stop condition, for example weekdays 8:00 to 18:00" },
          { id: "second", label: "A sample interval of one second, for the most detail" },
          { id: "user", label: "Run it as a personal account whose password expires every 90 days" },
        ],
        answer: ["interval", "size", "drive", "schedule"],
        explanation:
          "Lesson 3: one-second sampling for days makes huge files and extra load, a log with no limit can fill a server's disk, and a set that runs as an account with an expiring password silently stops collecting.",
      },
      {
        id: "baseline-compare",
        kind: "table",
        lesson: 4,
        prompt:
          "Compare today's 10:00 to 11:00 averages with the baseline. For each resource, choose whether it is normal or abnormal.",
        columns: ["Compared with baseline"],
        rows: [
          { id: "cpu", label: "CPU (34% against 28%, queue 1)", cells: [{ id: "cpu-v", column: "Compared with baseline" }] },
          { id: "disk", label: "Disk (read latency 82 ms against 6 ms, queue 14)", cells: [{ id: "disk-v", column: "Compared with baseline" }] },
          { id: "mem", label: "Memory (4900 MB free against 5200 MB, Pages/sec 8)", cells: [{ id: "mem-v", column: "Compared with baseline" }] },
          { id: "net", label: "Network (11 MB/s on a 1 Gbps link)", cells: [{ id: "net-v", column: "Compared with baseline" }] },
        ],
        options: [
          { id: "normal", label: "Normal" },
          { id: "abnormal", label: "Abnormal" },
          { id: "unknown", label: "Cannot tell without more data" },
          { id: "low", label: "Unusually low" },
        ],
        answer: { "cpu-v": "normal", "disk-v": "abnormal", "mem-v": "normal", "net-v": "normal" },
        explanation:
          "Lesson 4: a number only means something against a baseline. CPU, memory and network sit within their normal range. Disk latency is more than ten times the baseline and well past the 20 to 25 ms rule of thumb, with a long queue.",
      },
      {
        id: "bottleneck",
        kind: "single",
        lesson: 5,
        prompt:
          "Which statement names the bottleneck and the process behind it, using the evidence?",
        options: [
          { id: "a", label: "The disk is saturated, and MsMpEng.exe (the antivirus full scan of D:, scheduled for 10:00) is causing the reads that slow the app and SQL Server." },
          { id: "b", label: "The CPU is the bottleneck, because sqlservr.exe is the busiest application." },
          { id: "c", label: "Memory is the bottleneck, because Pages/sec reached 52 once." },
          { id: "d", label: "The network is the bottleneck, because the peak reached 33 MB/s." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: find the one resource that limits the system and prove it with counters and the process. Memory is normal (a single peak is not a trend), CPU and network are near baseline, and the disk response time matches the 10:00 scan start.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to fix and prove it in the right order.",
        items: [
          { id: "record", label: "Record the before and after counter values in the ticket" },
          { id: "measure", label: "Measure again the next day with the same Data Collector Set and compare it with the baseline" },
          { id: "change", label: "Change one thing: move the antivirus scan to run at night, outside business hours" },
          { id: "prove", label: "Confirm the cause from the Disk tab and the scan schedule, instead of buying RAM or CPU first" },
        ],
        answer: ["prove", "change", "measure", "record"],
        explanation:
          "Lesson 5: do not add hardware without proof that it is the bottleneck, change one thing at a time so you know what fixed it, measure again with the same counters, and write down the result.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "azure-virtual-machines",
    slug: "move-a-server-to-azure",
    ticket: {
      id: "REQ-2060",
      title: "Move a Server to Azure",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Move the reporting server into Azure as vm-report01 in rg-prod. It must be reachable only the way it should be, keep its data safe, stay up if one datacentre fails, and cost no more than it needs to. Plan the deployment and fix the first draft's mistakes.",
      requirements: [
        "Use the evidence on this page: Priya's request, the first-draft deployment and its network rules.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Priya's request",
        kind: "email",
        body:
          "Subject: Reporting server to Azure\n\nHi,\nThe reporting server vm-report01 should move to Azure this month. Only staff on the office network (10.10.0.0/24) use it, on port 8443. Finance runs reports overnight, so I want it to survive Azure maintenance and the loss of a datacentre, but I do not want to pay for a test copy that nobody uses. The admins also need to manage it, but I read that open Remote Desktop gets attacked within minutes. Someone suggested shutting it down from inside Windows at weekends to save money; please check that works.\nThanks, Priya",
      },
      {
        id: "draft",
        title: "First-draft deployment",
        kind: "table",
        body:
          "Item | Setting\nResource group | rg-prod, region eastus\nVM | vm-report01, Windows Server 2025 Datacenter, Standard_D2s_v5\nOS disk | Premium SSD\nData disk | None yet: report files are going on the D: drive (temporary disk)\nNetwork | vnet-prod 10.20.0.0/16, subnet 10.20.1.0/24\nPublic IP | pip-report01 attached to the network interface\nAvailability | Single VM, no zone, no load balancer\nBackup | Not yet enabled",
      },
      {
        id: "nsg",
        title: "nsg-report01 rules",
        kind: "table",
        body:
          "Priority | Name | Source | Port | Action\n100 | Allow-RDP | Any | TCP 3389 | Allow\n110 | Allow-ReportApp | 10.10.0.0/24 | TCP 8443 | Allow\n120 | Allow-Everything | Internet | TCP 1-65535 | Allow\n65000 | AllowVnetInBound | VirtualNetwork | Any | Allow\n65500 | DenyAllInBound | Any | Any | Deny",
      },
    ],
    parts: [
      {
        id: "billing",
        kind: "single",
        lesson: 1,
        prompt: "Does shutting vm-report01 down from inside Windows at weekends stop the compute charges?",
        options: [
          { id: "a", label: "Yes. A VM that Windows has shut down is not billed for compute." },
          { id: "b", label: "No. Stop it (deallocate) from the portal or Stop-AzVM; its disks and public IP address still cost money." },
          { id: "c", label: "No, and deallocating it from the portal does not help either, because compute is billed per month." },
          { id: "d", label: "Yes, but only if the data disk is deleted first." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a VM is billed while it is running. Shutting down from inside Windows does not deallocate it, so billing continues. Stopping (deallocating) from the portal or CLI ends compute charges, but disks and public IP addresses are still charged.",
      },
      {
        id: "disks",
        kind: "table",
        lesson: 2,
        prompt: "Decide where each item belongs for vm-report01.",
        columns: ["Where it goes"],
        rows: [
          { id: "os", label: "The Windows Server 2025 installation", cells: [{ id: "os-w", column: "Where it goes" }] },
          { id: "files", label: "The report files that must survive a host move", cells: [{ id: "files-w", column: "Where it goes" }] },
          { id: "scratch", label: "Scratch files the application can rebuild at any time", cells: [{ id: "scratch-w", column: "Where it goes" }] },
          { id: "ransom", label: "Protection against someone deleting or encrypting the report files", cells: [{ id: "ransom-w", column: "Where it goes" }] },
        ],
        options: [
          { id: "osdisk", label: "OS disk" },
          { id: "datadisk", label: "A Premium SSD data disk" },
          { id: "temp", label: "The temporary disk (D:)" },
          { id: "backup", label: "Daily backup, a separate setting" },
        ],
        answer: { "os-w": "osdisk", "files-w": "datadisk", "scratch-w": "temp", "ransom-w": "backup" },
        explanation:
          "Lesson 2: Windows lives on the OS disk, data that must survive goes on an added data disk (Premium SSD for production), and the temporary disk is wiped when the VM moves hosts, so only rebuildable scratch data belongs there. Disk replication is durability, not a backup: a deleted or encrypted file is copied faithfully, so daily backup is a separate setting.",
      },
      {
        id: "nsgfix",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes make vm-report01's networking follow least privilege? Choose all that apply.",
        options: [
          { id: "rdp", label: "Delete the Allow-RDP rule (priority 100), which allows TCP 3389 from Any" },
          { id: "everything", label: "Delete the Allow-Everything rule (priority 120), which allows every port from the internet" },
          { id: "pip", label: "Remove the public IP address pip-report01 from the network interface" },
          { id: "keep", label: "Keep Allow-ReportApp: TCP 8443 from 10.10.0.0/24 is exactly what the users need" },
          { id: "port", label: "Change Allow-RDP to port 3390 and call it secure" },
          { id: "app", label: "Delete Allow-ReportApp so only the default rules remain" },
        ],
        answer: ["rdp", "everything", "pip", "keep"],
        explanation:
          "Lesson 3: open only the ports the application needs, from only the sources that need them. Rules are checked by priority and the first match wins, so a broad allow at a low number defeats everything after it. A VM with no public IP cannot be reached directly from the internet. Moving RDP to another port does not help, because scanners find any open port.",
      },
      {
        id: "options",
        kind: "table",
        lesson: 4,
        prompt: "Match each risk to the option that actually addresses it.",
        columns: ["Option"],
        rows: [
          { id: "rack", label: "A rack failure or maintenance event inside one datacentre", cells: [{ id: "rack-o", column: "Option" }] },
          { id: "dc", label: "The loss of a whole datacentre", cells: [{ id: "dc-o", column: "Option" }] },
          { id: "oops", label: "Someone deleting last week's reports by mistake", cells: [{ id: "oops-o", column: "Option" }] },
          { id: "region", label: "The loss of an entire region", cells: [{ id: "region-o", column: "Option" }] },
        ],
        options: [
          { id: "aset", label: "Availability set" },
          { id: "zones", label: "Availability zones" },
          { id: "backup", label: "Backup" },
          { id: "asr", label: "Azure Site Recovery (disaster recovery)" },
        ],
        answer: { "rack-o": "aset", "dc-o": "zones", "oops-o": "backup", "region-o": "asr" },
        explanation:
          "Lesson 4: an availability set spreads VMs over fault and update domains in one datacentre, zones are physically separate datacentres in a region, backups recover from mistakes and ransomware, and losing a region needs disaster recovery with Azure Site Recovery. Availability is not recovery.",
      },
      {
        id: "design",
        kind: "single",
        lesson: 4,
        prompt: "Priya wants the reports to survive the loss of a datacentre. Which design meets that?",
        options: [
          { id: "a", label: "One VM in zone 1, because a zone is a separate datacentre." },
          { id: "b", label: "Two VMs in one availability set, because it protects against a datacentre outage." },
          { id: "c", label: "Two VMs in different availability zones behind a load balancer." },
          { id: "d", label: "One VM with Premium SSD disks and a daily backup." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: surviving a datacentre outage needs at least two VMs running the same workload in different zones, with a load balancer sending traffic only to healthy machines. One VM in a zone is still one VM, an availability set stays inside one datacentre, and backups restore data but do not keep the service up.",
      },
      {
        id: "secure",
        kind: "single",
        lesson: 5,
        prompt: "The admins need to manage vm-report01 without public RDP. Which approach is right?",
        options: [
          { id: "a", label: "Keep the public IP, restrict Allow-RDP to the admins' home addresses and use a shared administrator password." },
          { id: "b", label: "Keep the public IP and move RDP to port 3390." },
          { id: "c", label: "Deploy Azure Bastion in a subnet named AzureBastionSubnet (or use a VPN), connect over HTTPS or the private IP address, and require multifactor authentication with named admin accounts." },
          { id: "d", label: "Leave Allow-RDP open until the deployment is finished, then remove it next quarter." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: Azure Bastion gives an RDP session through the portal over HTTPS with no public IP and no open RDP port, and a VPN lets admins reach the private address instead. Add multifactor authentication and named accounts so the audit trail shows who did what. Changing the port and temporary rules that stay forever are the mistakes the lesson warns about.",
      },
      {
        id: "cutover",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to close public RDP without locking the admins out in the right order.",
        items: [
          { id: "removeip", label: "Remove the public IP address from the network interface" },
          { id: "verify", label: "Confirm that RDP to the old public address times out" },
          { id: "bastion", label: "Deploy Azure Bastion in AzureBastionSubnet" },
          { id: "removerule", label: "Delete the Allow-RDP rule" },
          { id: "test", label: "Connect to vm-report01 through Bastion and check it works" },
        ],
        answer: ["bastion", "test", "removerule", "removeip", "verify"],
        explanation:
          "Lesson 5: build and test the secure path before removing the old one, so you are never locked out. Then remove the open rule and the public IP, and finally prove from outside that the old route is really closed.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "advanced-network-troubleshooting",
    slug: "solve-an-intermittent-network-problem",
    ticket: {
      id: "INC-2078",
      title: "Solve an Intermittent Network Problem",
      priority: "High",
      from: "Sam Ortiz, Warehouse Supervisor",
      request:
        "The warehouse scanners lose their connection to the stock application a few times a day, for a minute or two, then work again. Nobody can say why. Capture evidence, find the cause and fix it, and write it up so it does not come back.",
      requirements: [
        "Use the evidence on this page: Sam's note, the timestamped tests and the capture summary.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: Scanners dropping\n\nHi,\nAbout 8 of our 30 scanners drop out for a minute or two, a few times a day. It started about two weeks ago. Last Tuesday we plugged in a new label printer at the packing bench; IT set it up with a fixed address. The rest of the warehouse network is unchanged.\n\nSam",
      },
      {
        id: "tests",
        title: "Timestamped tests from a warehouse laptop",
        kind: "log",
        body:
          "10:41:05 ping 192.0.2.1 (gateway)         reply 1 ms\n10:41:05 ping 198.51.100.20 (APP01)       reply 2 ms\n10:41:05 Resolve-DnsName app01 -Server 192.0.2.53   198.51.100.20\n10:41:05 Resolve-DnsName app01 -Server 192.0.2.54   198.51.100.20\n10:52:40 ping 198.51.100.20 (APP01)       Request timed out\n10:52:40 Resolve-DnsName app01 -Server 192.0.2.53   198.51.100.20\n10:52:41 ping 192.0.2.1 (gateway)         reply 1 ms\n10:52:41 Get-NetRoute: one default route 0.0.0.0/0 via 192.0.2.1 on Ethernet\n10:52:48 tracert -d 198.51.100.20          1  192.0.2.1  1 ms, 2  198.51.100.20  2 ms\n10:54:10 ping 198.51.100.20 (APP01)       reply 2 ms",
      },
      {
        id: "capture",
        title: "Capture summary from a scanner's switch port (taken during a drop)",
        kind: "table",
        body:
          "Time | Observation\n10:52:38 | ARP: 'who has 192.0.2.150' answered by two different MAC addresses (aa:bb:cc:00:00:07 and aa:bb:cc:00:00:2d)\n10:52:39 | Scanner 192.0.2.150 sends TCP SYN to 198.51.100.20:443, no SYN-ACK, three SYN retransmissions\n10:52:45 | Same SYN, still no reply\n10:53:55 | ARP replies settle on one MAC address, SYN-ACK arrives, session opens\nNotes | The packing bench label printer has the fixed address 192.0.2.150. The DHCP scope hands out 192.0.2.100 to 192.0.2.199.",
      },
    ],
    parts: [
      {
        id: "dns",
        kind: "single",
        lesson: 1,
        prompt: "What do the tests say about DNS as the cause?",
        options: [
          { id: "ruled-out", label: "DNS is ruled out: both servers return the same address for app01, including during the drop, and the ping by address fails at the same time." },
          { id: "dns-bad", label: "DNS is the cause: the ping failed, so the name could not be resolved." },
          { id: "cache", label: "DNS is the cause: flush every scanner's cache and the problem will go away." },
          { id: "hosts", label: "Add a hosts file entry for app01 on every scanner to be safe." },
        ],
        answer: "ruled-out",
        explanation:
          "Lesson 1: test the name and the address separately. The name resolves correctly at 10:52:40 while the ping to the address fails, so resolution is not the fault. A hosts entry would only hide a name problem that does not exist.",
      },
      {
        id: "routing",
        kind: "multi",
        lesson: 2,
        prompt: "Pick the evidence that rules out a routing problem.",
        options: [
          { id: "gw", label: "The ping to the default gateway still answers during the drop." },
          { id: "route", label: "There is one default route, via 192.0.2.1." },
          { id: "trace", label: "tracert reaches APP01 in two hops during the drop window." },
          { id: "ping", label: "The ping to APP01 timed out once, so the route must be missing." },
          { id: "stars", label: "A hop that does not answer a probe is proof that the path is broken." },
        ],
        answer: ["gw", "route", "trace"],
        explanation:
          "Lesson 2: a working gateway, a single default route and a traceroute that reaches the destination show the path is fine. One timed-out ping is not proof of a missing route, and a hop that does not reply to probes may simply not answer them.",
      },
      {
        id: "capture-table",
        kind: "table",
        lesson: 3,
        prompt: "Read the capture. Match each pattern to what it means.",
        columns: ["Meaning"],
        rows: [
          { id: "syn", label: "SYN sent, no SYN-ACK, retransmitted", cells: [{ id: "syn-c", column: "Meaning" }] },
          { id: "rst", label: "SYN answered by RST", cells: [{ id: "rst-c", column: "Meaning" }] },
          { id: "arp", label: "One address answered by two MAC addresses", cells: [{ id: "arp-c", column: "Meaning" }] },
        ],
        options: [
          { id: "lost", label: "The request is not getting an answer: a block, an unreachable host, or the reply going to the wrong device" },
          { id: "closed", label: "The host is reachable but nothing listens on that port" },
          { id: "conflict", label: "Two devices are using the same IP address" },
          { id: "apipa", label: "The client has no DHCP lease and gave itself a 169.254 address" },
        ],
        answer: { "syn-c": "lost", "rst-c": "closed", "arp-c": "conflict" },
        explanation:
          "Lesson 3: a SYN with no reply points to a block or an unreachable host, a SYN answered by RST means the port is closed, and the same address answered by two hardware addresses means two devices are claiming it. Here the conflict explains the unanswered SYNs.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 4,
        prompt: "What is the root cause of the dropouts?",
        options: [
          { id: "conflict", label: "A duplicate IP address: the label printer's fixed address 192.0.2.150 is inside the DHCP scope, so a scanner sometimes gets the same address." },
          { id: "cable", label: "A failing cable on the warehouse switch." },
          { id: "duplex", label: "A duplex mismatch on APP01's switch port." },
          { id: "wifi", label: "Wi-Fi interference in the warehouse." },
        ],
        answer: "conflict",
        explanation:
          "Lesson 4: the pattern (a few scanners, started when the printer was added, two MAC addresses for one IP, recovery when the lease changes) is an IP address conflict. A cable, duplex or interference fault would not produce two different MAC addresses answering for one address.",
      },
      {
        id: "fix",
        kind: "multi",
        lesson: 4,
        prompt: "Pick the fixes. Change one thing at a time and treat the cause, not just the symptom.",
        options: [
          { id: "exclude", label: "Exclude 192.0.2.150 from the DHCP scope (or move the printer to an address outside 192.0.2.100 to 192.0.2.199)." },
          { id: "renew", label: "Renew the leases of the affected scanners so they stop using the conflicting address." },
          { id: "restart", label: "Restart the scanners' network adapters every hour with a scheduled task." },
          { id: "dns-change", label: "Change the DNS servers in the scope." },
          { id: "cables", label: "Replace the switch and every cable in the warehouse." },
        ],
        answer: ["exclude", "renew"],
        explanation:
          "Lesson 4: remove the cause by keeping the fixed address out of the DHCP range, then let the scanners get a clean address. Restarting adapters is a workaround, and changing DNS or replacing hardware changes things that the evidence shows are fine.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 4,
        prompt: "Put the investigation in the order the lessons recommend.",
        items: [
          { id: "verify", label: "Verify the fix with continuous tests and watch for new drops" },
          { id: "capture", label: "Capture a short trace while reproducing a drop, and read it" },
          { id: "facts", label: "Collect the facts: who is affected, when, what changed" },
          { id: "dns-route", label: "Rule out DNS and routing with timestamped tests" },
          { id: "fix", label: "Fix the cause, changing one thing at a time" },
        ],
        answer: ["facts", "dns-route", "capture", "fix", "verify"],
        explanation:
          "Lessons 1 to 4: gather the facts, test the name and the path separately, capture a short trace of one failure, fix the cause one change at a time, then prove the fix with tests. Starting with a capture before the cheap checks buries you in data.",
      },
      {
        id: "document",
        kind: "multi",
        lesson: 5,
        prompt: "Pick what the write-up for INC-2078 must contain.",
        options: [
          { id: "symptom", label: "The symptom and scope: about 8 of 30 scanners, a few minutes at a time, since the printer was added." },
          { id: "tests", label: "The tests with times and results, with facts kept separate from guesses." },
          { id: "cause", label: "The root cause and how it was confirmed, not just the restart that hid it." },
          { id: "follow", label: "A follow-up: audit the DHCP scope for other fixed addresses and add a conflict check to monitoring." },
          { id: "fixed", label: "Only the word 'fixed'." },
          { id: "capture-file", label: "The whole capture file attached to the ticket, with no review of what it contains." },
        ],
        answer: ["symptom", "tests", "cause", "follow"],
        explanation:
          "Lesson 5: record symptom, scope, tests, cause, fix and how it was verified, keep facts apart from hypotheses, and feed the result back so the fault is caught sooner. A capture can hold personal data and passwords, so it is shared only with people who need it.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "sysinternals-suite",
    slug: "investigate-a-misbehaving-program",
    ticket: {
      id: "INC-2073",
      title: "Investigate a Misbehaving Program",
      priority: "Normal",
      from: "Dev Patel, IT Manager",
      request:
        "The ShipLabel app on the shipping PC SHIP-PC07 keeps crashing, and a toolbar that we removed twice comes back after every reboot. Find out why the app crashes, what keeps reinstalling the toolbar and whether it talks to anything it should not.",
      requirements: [
        "Use the evidence on this page: Dev's note and the captures from SHIP-PC07.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dev's note",
        kind: "email",
        body:
          "Subject: SHIP-PC07\n\nHi,\nShipLabel closes without a message when staff print a label. It worked until the toolbar showed up last week. We uninstalled the toolbar and it was back after the next reboot. I ran Process Explorer, Process Monitor, Autoruns and TCPView as administrator on the PC and pasted what I found. Please do not delete anything you cannot undo; the shipping team starts at 6 am.\nThanks, Dev",
      },
      {
        id: "procexp",
        title: "Process Explorer (as administrator)",
        kind: "table",
        body:
          "Process | Path | Signature | Parent\nshipapp.exe | C:\\Program Files\\ShipLabel\\shipapp.exe | Verified (ShipLabel Ltd) | explorer.exe\nsvchost.exe | C:\\Windows\\System32\\svchost.exe | Verified (Microsoft Windows) | services.exe\ntoolbarsvc.exe | C:\\Users\\Public\\Toolbar\\toolbarsvc.exe | (Not verified) | svchost.exe\nspoolsv.exe | C:\\Windows\\System32\\spoolsv.exe | Verified (Microsoft Windows) | services.exe",
      },
      {
        id: "procmon",
        title: "Process Monitor, filtered on shipapp.exe, last events before it exits",
        kind: "log",
        body:
          "Operation   Path                                          Result\nCreateFile  C:\\Program Files\\ShipLabel\\zebra32.dll         NAME NOT FOUND\nCreateFile  C:\\Windows\\System32\\zebra32.dll                SUCCESS\nCreateFile  C:\\ProgramData\\ShipLabel\\labels.cfg             SUCCESS\nRegOpenKey  HKLM\\SOFTWARE\\ShipLabel\\Printer              NAME NOT FOUND\nCreateFile  C:\\ProgramData\\ShipLabel\\queue.db               ACCESS DENIED\nProcess Exit                                                SUCCESS",
      },
      {
        id: "autoruns",
        title: "Autoruns (Microsoft entries hidden)",
        kind: "table",
        body:
          "Entry | Location | Publisher | Image path\nShipLabel Tray | HKLM Run | ShipLabel Ltd | C:\\Program Files\\ShipLabel\\tray.exe\nToolbarUpdate | Scheduled Tasks | (none) | C:\\Users\\Public\\Toolbar\\toolbarsvc.exe\nZebra Print Driver | Drivers | Zebra Technologies | C:\\Windows\\System32\\drivers\\zebra.sys\nShipLabel Updater | Services | ShipLabel Ltd | C:\\Program Files\\ShipLabel\\update.exe",
      },
      {
        id: "tcpview",
        title: "TCPView",
        kind: "table",
        body:
          "Process | Local | Remote | State\nshipapp.exe | 10.20.4.15:50211 | 10.20.1.10:445 | ESTABLISHED\ntoolbarsvc.exe | 10.20.4.15:50388 | 203.0.113.45:443 | ESTABLISHED\nsvchost.exe | 0.0.0.0:135 | 0.0.0.0:0 | LISTENING\nspoolsv.exe | 0.0.0.0:49152 | 0.0.0.0:0 | LISTENING",
      },
    ],
    parts: [
      {
        id: "procexp",
        kind: "multi",
        lesson: 1,
        prompt:
          "Looking at the Process Explorer table, which facts make toolbarsvc.exe worth investigating, while the others look normal? Choose all that apply.",
        options: [
          { id: "a", label: "It runs from C:\\Users\\Public, a user-writable folder, and not from Program Files or System32." },
          { id: "b", label: "Its image signature is not verified." },
          { id: "c", label: "It is named like a service, so it must be a Windows component." },
          { id: "d", label: "Its parent is svchost.exe, which is not the normal parent of a program in a user folder." },
          { id: "e", label: "It uses very little CPU, so it can be ignored." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 1: judge a process by its path, signature and parent, not by its name. A real Windows file runs from System32 and is signed by Microsoft; an unsigned file in a public folder started by a service is the odd one out.",
      },
      {
        id: "crash",
        kind: "single",
        lesson: 2,
        prompt:
          "In the Process Monitor capture, what most likely caused ShipLabel to crash, and what is the fix?",
        options: [
          { id: "a", label: "The NAME NOT FOUND for zebra32.dll in Program Files: copy the DLL into that folder." },
          { id: "b", label: "ACCESS DENIED on C:\\ProgramData\\ShipLabel\\queue.db just before the exit: give the account that runs ShipLabel Modify permission on that folder, then test again." },
          { id: "c", label: "The NAME NOT FOUND for the registry key: delete the ShipLabel registry key." },
          { id: "d", label: "The SUCCESS results mean the app is healthy, so the crash must be caused by the toolbar." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: many NAME NOT FOUND results are normal probing (the DLL was found in System32 straight after). The ACCESS DENIED right before the exit is a permissions failure on a file the app needs to write.",
      },
      {
        id: "persistence",
        kind: "single",
        lesson: 3,
        prompt:
          "Which Autoruns entry reinstalls the toolbar every reboot, and what is the safest first action?",
        options: [
          { id: "a", label: "ShipLabel Updater: delete the service." },
          { id: "b", label: "Zebra Print Driver: untick it, because drivers cause crashes." },
          { id: "c", label: "ToolbarUpdate (scheduled task, no publisher, image in C:\\Users\\Public\\Toolbar): untick it to disable it, which can be undone." },
          { id: "d", label: "ShipLabel Tray: delete the Run key entry." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: look for entries with no publisher and an image in a user folder. Unticking disables an entry without deleting it, so you can undo it; the other entries are signed ShipLabel and Zebra components the shipping team needs.",
      },
      {
        id: "tcp",
        kind: "table",
        lesson: 4,
        prompt:
          "Match each TCPView row to what it tells you.",
        columns: ["Reading"],
        rows: [
          { id: "ship", label: "shipapp.exe to 10.20.1.10:445", cells: [{ id: "ship-v", column: "Reading" }] },
          { id: "tool", label: "toolbarsvc.exe to 203.0.113.45:443", cells: [{ id: "tool-v", column: "Reading" }] },
          { id: "svc", label: "svchost.exe listening on 135", cells: [{ id: "svc-v", column: "Reading" }] },
        ],
        options: [
          { id: "internal", label: "An internal file share connection that fits the app, no action" },
          { id: "investigate", label: "An unsigned process talking to an outside address: investigate the process and tell the security team" },
          { id: "normal", label: "A normal Windows RPC listener, no action" },
          { id: "kill", label: "An attack in progress: end every connection immediately" },
        ],
        answer: { "ship-v": "internal", "tool-v": "investigate", "svc-v": "normal" },
        explanation:
          "Lesson 4: check the process that owns each connection and where it goes. The shipping app talking to the file server and the RPC listener are expected; an unsigned process connecting out needs a look, but not every external connection is an attack.",
      },
      {
        id: "remove",
        kind: "order",
        lesson: 5,
        prompt:
          "The shipping PC is SHIP-PC07 and you are at your own desk. Put the removal and check in a safe order.",
        items: [
          { id: "verify", label: "After the restart, run Autoruns and TCPView again and confirm the task is gone and toolbarsvc.exe does not return" },
          { id: "export", label: "Save the Autoruns list with autorunsc and note the entry, so the change is recorded" },
          { id: "stop", label: "Untick the ToolbarUpdate task in Autoruns, then end toolbarsvc.exe after checking its path with pskill -accepteula" },
          { id: "remote", label: "Connect to SHIP-PC07 with PsExec using your own admin account and -accepteula, and tell the security team you are using it" },
          { id: "restart", label: "Restart SHIP-PC07" },
        ],
        answer: ["remote", "export", "stop", "restart", "verify"],
        explanation:
          "Lesson 5: use PsExec with your own admin account and -accepteula, and tell security. Record before you change, disable instead of delete, end the process only after checking what it is, and always verify after a restart.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "boot-and-startup-troubleshooting",
    slug: "fix-a-server-that-will-not-boot",
    ticket: {
      id: "INC-2076",
      title: "Fix a Server That Will Not Boot",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "HQ-FS02, the finance file server, shows a boot error after last night's maintenance and the finance team cannot reach their files. Get it running, and write down what caused it.",
      requirements: [
        "Use the evidence on this page: Priya's note, the error screen and the WinRE command prompt output.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: HQ-FS02 down\n\nHi,\nThe server is a UEFI virtual machine. Last night we installed updates and someone cleaned up disk partitions to free space. This morning it shows the error below and loops back to it. It did power on and show the manufacturer logo. The backup from two nights ago is good, but a restore takes about six hours and I would rather not use it unless we have to. A Windows Server installation ISO is attached to the console.\nThanks, Priya",
      },
      {
        id: "screen",
        title: "Error screen",
        kind: "log",
        body:
          "Recovery\nThe Boot Configuration Data file is missing required information.\nFile: \\EFI\\Microsoft\\Boot\\BCD\nError code: 0xc000000f\nYou'll need to use recovery tools.",
      },
      {
        id: "winre",
        title: "WinRE command prompt: diskpart, list volume",
        kind: "log",
        body:
          "  Volume ###  Ltr  Label       Fs     Type        Size     Status\n  Volume 0     E   SSS_X64FRE  UDF    DVD-ROM     5 GB\n  Volume 1                 SYSTEM      FAT32  Partition   100 MB   Hidden\n  Volume 2     D   Windows     NTFS   Partition   126 GB   Healthy\n  Volume 3                 Recovery    NTFS   Partition   800 MB   Hidden",
      },
      {
        id: "fixboot",
        title: "What the engineer on call already tried",
        kind: "log",
        body:
          "X:\\Sources> bootrec /fixboot\nAccess is denied.\nX:\\Sources> dir D:\\Windows\\System32\\config\\SYSTEM\n SYSTEM  (file present, 12 MB)",
      },
    ],
    parts: [
      {
        id: "stage",
        kind: "single",
        lesson: 1,
        prompt:
          "The logo appeared, then this error. Which stage of the boot process failed?",
        options: [
          { id: "a", label: "Firmware: the disk is missing, so no boot device was found." },
          { id: "b", label: "The boot manager: it started from the ESP but could not read the BCD." },
          { id: "c", label: "The Windows loader: a boot-start driver failed to load." },
          { id: "d", label: "Logon: a service or startup item is hanging." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a Boot Manager error naming the BCD file points to the BCD or the ESP. Firmware problems show no boot device, loader problems appear at the spinning dots or a blue screen, and logon problems appear after sign-in.",
      },
      {
        id: "volumes",
        kind: "table",
        lesson: 2,
        prompt:
          "Match each item to the right volume in the diskpart listing from WinRE.",
        columns: ["Volume"],
        rows: [
          { id: "windows", label: "The offline Windows installation (the path to use with bcdboot)", cells: [{ id: "windows-v", column: "Volume" }] },
          { id: "esp", label: "The EFI System Partition that holds the BCD (it has no drive letter yet)", cells: [{ id: "esp-v", column: "Volume" }] },
          { id: "re", label: "The partition that holds winre.wim", cells: [{ id: "re-v", column: "Volume" }] },
        ],
        options: [
          { id: "v1", label: "Volume 1: SYSTEM, 100 MB, FAT32" },
          { id: "v2", label: "Volume 2: D:, Windows, 126 GB, NTFS" },
          { id: "v3", label: "Volume 3: Recovery, 800 MB, NTFS" },
          { id: "v0", label: "Volume 0: E:, DVD-ROM" },
        ],
        answer: { "windows-v": "v2", "esp-v": "v1", "re-v": "v3" },
        explanation:
          "Lesson 2: drive letters in WinRE differ from the running system, so list the volumes first. The Windows volume is D: here, and the small FAT32 partition is the ESP, which needs a letter before bcdboot can write to it.",
      },
      {
        id: "tool",
        kind: "single",
        lesson: 3,
        prompt:
          "bootrec /fixboot returned Access is denied on this UEFI server. What should the engineer do next?",
        options: [
          { id: "a", label: "Run bootrec /fixmbr, because the disk must have a damaged master boot record." },
          { id: "b", label: "Reinstall Windows over the existing installation." },
          { id: "c", label: "Repeat bootrec /fixboot until it succeeds." },
          { id: "d", label: "Assign a drive letter to the ESP and use bcdboot D:\\Windows /s S: /f UEFI to recreate the boot files and BCD." },
        ],
        answer: "d",
        explanation:
          "Lesson 3: bootrec /fixboot often returns Access is denied on UEFI systems, and the bootrec steps are for BIOS and MBR disks. On UEFI, bcdboot copies fresh boot files onto the mounted ESP and builds a new BCD from the Windows folder.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the repair in the right order.",
        items: [
          { id: "restart", label: "Remove the media, restart and check that Windows boots normally" },
          { id: "bcdboot", label: "Run bcdboot D:\\Windows /s S: /f UEFI" },
          { id: "list", label: "Run diskpart and list volume to find the Windows volume and the ESP" },
          { id: "assign", label: "In diskpart, select the 100 MB FAT32 volume and assign letter=S" },
          { id: "winre", label: "Boot from the ISO, choose Repair your computer, Troubleshoot, then Command Prompt" },
        ],
        answer: ["winre", "list", "assign", "bcdboot", "restart"],
        explanation:
          "Lesson 3 and lesson 2: reach the recovery command prompt, find the volumes first because the drive letters differ, mount the ESP, rebuild the boot files and BCD from the Windows folder, then test a normal start.",
      },
      {
        id: "safemode",
        kind: "single",
        lesson: 4,
        prompt:
          "After the repair the server starts, but it shows a low-resolution display and has no network. The previous engineer had run bcdedit /set {current} safeboot minimal while troubleshooting. What fixes it?",
        options: [
          { id: "a", label: "Reinstall the display and network drivers." },
          { id: "b", label: "Run bcdedit /deletevalue {current} safeboot and restart, because the Safe Mode setting stays on until it is removed." },
          { id: "c", label: "Run Startup Repair again from WinRE." },
          { id: "d", label: "Restore the backup from two nights ago." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: a machine set to start in Safe Mode keeps doing so until the setting is undone. A basic display and no network drivers are the signs of Safe Mode, not of broken drivers.",
      },
      {
        id: "document",
        kind: "multi",
        lesson: 5,
        prompt:
          "Priya wants the cause documented and a plan for next time. Which of these are right? Choose all that apply.",
        options: [
          { id: "a", label: "Record the symptom and error code, the stage that failed, the repair steps and the result." },
          { id: "b", label: "Note that partition clean-up during maintenance is the likely cause, and ask that ESP and recovery partitions are left alone." },
          { id: "c", label: "If a repair had failed, read SrtTrail.txt before trying anything else, and consider the good backup instead of hours of manual repair." },
          { id: "d", label: "Run Startup Repair again and again until it works." },
          { id: "e", label: "Keep a bootable ISO available for servers, and store BitLocker recovery keys in Active Directory beforehand." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lesson 5 and lesson 2: document the symptom, the stage, the steps and the cause. Read SrtTrail.txt rather than repeating Startup Repair, know when a tested backup is faster, and prepare recovery media and keys before they are needed.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "azure-arc",
    slug: "manage-on-premises-servers-from-azure",
    ticket: {
      id: "REQ-2068",
      title: "Manage On-Premises Servers From Azure",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Manage our on-premises servers from Azure for monitoring and policy. HQ-FS01 and HQ-APP01 stay in the head office; we only want one place to see their health, check their settings and track missing updates.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server list and the first connection attempt.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: One view of the servers\n\nHi,\nThe auditors keep asking which of our servers are patched and whether they match our security baseline, and I currently have to ask three people. I do not want to move the servers anywhere and I do not want the firewall team to open anything inbound. Please also make sure nobody gets an alert flood or a surprise bill.\nThanks, Priya",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Server | Where it runs | Role | Notes\nHQ-FS01 | Head office, physical | File server | Windows Server 2025\nHQ-APP01 | Head office, Hyper-V VM | Line-of-business app | Windows Server 2025\nAZ-WEB01 | Already in Azure | Web server | An Azure virtual machine\nFirewall | Outbound HTTPS allowed, inbound closed | |",
      },
      {
        id: "connect",
        title: "First attempt on HQ-FS01",
        kind: "log",
        body:
          "PS> azcmagent connect --resource-group \"rg-arc-servers\" --tenant-id \"<tenant-id>\" --location \"westeurope\" --subscription-id \"<subscription-id>\"\nERROR  Unable to reach https://management.azure.com : connection timed out\n\nPS> azcmagent check --location \"westeurope\"\nEndpoint check    Result\nmanagement.azure.com (443)    Unreachable (proxy required)",
      },
    ],
    parts: [
      {
        id: "what",
        kind: "single",
        lesson: 1,
        prompt: "What does Azure Arc do for HQ-FS01 and HQ-APP01?",
        options: [
          { id: "a", label: "It installs the Connected Machine agent so each server appears as an Azure resource, while the server keeps running in the head office; Azure then reaches it through the agent's outbound HTTPS connection." },
          { id: "b", label: "It moves the servers and their storage into Azure." },
          { id: "c", label: "It replaces the on-premises tools, so the servers no longer need administering." },
          { id: "d", label: "It needs an inbound firewall rule so Azure can connect to each server." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Arc projects the machine into Azure without moving it, and the agent connects outbound over HTTPS (port 443), so no inbound rule is needed. It adds a view and extra services; you still run the server.",
      },
      {
        id: "which",
        kind: "table",
        lesson: 2,
        prompt: "Which of these machines belong in Azure Arc?",
        columns: ["Arc?"],
        rows: [
          { id: "fs", label: "HQ-FS01 (physical server in the head office)", cells: [{ id: "fs-a", column: "Arc?" }] },
          { id: "web", label: "AZ-WEB01 (virtual machine already in Azure)", cells: [{ id: "web-a", column: "Arc?" }] },
          { id: "app", label: "HQ-APP01 (Hyper-V VM in the head office)", cells: [{ id: "app-a", column: "Arc?" }] },
        ],
        options: [
          { id: "yes", label: "Onboard to Arc" },
          { id: "no", label: "Not needed: already an Azure resource" },
          { id: "move", label: "Migrate to Azure first, then manage" },
        ],
        answer: { "fs-a": "yes", "web-a": "no", "app-a": "yes" },
        explanation:
          "Lesson 2: physical and virtual machines outside Azure are Arc-enabled. An Azure VM is already an Azure resource and does not use Arc.",
      },
      {
        id: "onboard",
        kind: "order",
        lesson: 2,
        prompt: "Put the onboarding of the two servers in order.",
        items: [
          { id: "connect", label: "Run azcmagent connect with the resource group, tenant and subscription, and tags for the site and owner" },
          { id: "show", label: "Run azcmagent show to confirm the agent is connected and sending heartbeats" },
          { id: "providers", label: "Register the resource providers Microsoft.HybridCompute, Microsoft.GuestConfiguration and Microsoft.HybridConnectivity in the subscription" },
          { id: "check", label: "Run azcmagent check on the server to test outbound access to the Arc endpoints" },
        ],
        answer: ["providers", "check", "connect", "show"],
        explanation:
          "Lesson 2: register the providers first, test outbound access with azcmagent check before connecting (as the failed attempt in the evidence shows), connect with tags, then confirm with azcmagent show.",
      },
      {
        id: "fail",
        kind: "single",
        lesson: 2,
        prompt: "The connect attempt timed out and azcmagent check says a proxy is required. What is the right next step?",
        options: [
          { id: "a", label: "Configure the agent to use the company proxy for outbound HTTPS, run azcmagent check again, then connect." },
          { id: "b", label: "Ask the firewall team to open inbound access from Azure." },
          { id: "c", label: "Delete the server and onboard it as an Azure VM." },
          { id: "d", label: "Put the service principal secret in a shared script so another account can try." },
        ],
        answer: "a",
        explanation:
          "Lesson 1 and 2: the agent connects outbound over HTTPS and can use a proxy when the network requires one. Test with azcmagent check first, and never leave a service principal secret in a shared script.",
      },
      {
        id: "monitor",
        kind: "multi",
        lesson: 3,
        prompt: "Select every step needed to monitor CPU, memory and disk on the two servers without a surprise bill or silent alerts.",
        options: [
          { id: "a", label: "Create a Log Analytics workspace to receive the data." },
          { id: "b", label: "Create a data collection rule with only the CPU, memory and free disk counters, plus Error and Warning events." },
          { id: "c", label: "Associate the rule with both Arc-enabled servers so the Azure Monitor Agent extension is installed." },
          { id: "d", label: "Create an alert on free disk space that sends to an action group that reaches the on-call person." },
          { id: "e", label: "Collect every counter and every event, in case it is useful." },
          { id: "f", label: "Create the data collection rule but leave out the association." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: collect what you will use, associate the rule with the machines, and add an action group so the alert reaches someone. Collecting everything raises cost, and a rule that is not associated collects nothing.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 4,
        prompt: "Priya wants the servers checked against a security baseline without breaking anything. How do you assign it?",
        options: [
          { id: "a", label: "Assign the built-in baseline audit initiative at the resource group that holds the two servers, with the Audit effect, then read the compliance results." },
          { id: "b", label: "Assign a deny effect at the subscription so non-compliant settings are blocked." },
          { id: "c", label: "Assign a deploy effect straight away to fix every setting." },
          { id: "d", label: "Wait: audit results are shown the moment the policy is assigned, so there is nothing to check." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: start with a built-in initiative on the Audit effect at a sensible scope. Deny or deploy before reading the audit can block work, and results take a while to appear after assignment.",
      },
      {
        id: "updates",
        kind: "table",
        lesson: 5,
        prompt: "For missing updates, say what each Update Manager feature does.",
        columns: ["What it does"],
        rows: [
          { id: "assess", label: "Periodic assessment", cells: [{ id: "assess-d", column: "What it does" }] },
          { id: "maint", label: "Maintenance configuration", cells: [{ id: "maint-d", column: "What it does" }] },
          { id: "dyn", label: "Dynamic scoping", cells: [{ id: "dyn-d", column: "What it does" }] },
        ],
        options: [
          { id: "report", label: "Reports missing updates about every day and installs nothing" },
          { id: "schedule", label: "Schedules installs in a window with classifications and a reboot setting" },
          { id: "tags", label: "Selects machines for a schedule by tags and locations so new servers join automatically" },
          { id: "host", label: "Hosts the update files itself" },
        ],
        answer: { "assess-d": "report", "maint-d": "schedule", "dyn-d": "tags" },
        explanation:
          "Lesson 5: assessment only reports, a maintenance configuration schedules installs in a maintenance window, and dynamic scoping uses tags and locations. Update Manager does not host updates; the server uses its normal update source.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "active-directory-troubleshooting",
    slug: "fix-broken-ad-replication",
    ticket: {
      id: "INC-2079",
      title: "Fix Broken AD Replication",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Changes made at headquarters never reach the Denver branch: new users and Group Policy changes made on HQ-DC01 do not appear on DEN-DC01. Find the replication failure, fix its cause and prove replication is healthy again.",
      requirements: [
        "Use the evidence on this page: Priya's note, the dcdiag and repadmin output and the network settings of DEN-DC01.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Denver is behind\n\nHi,\nThe Denver office has not seen a new account for about three days. Someone in Denver told me they changed the network settings on DEN-DC01 so the branch could get to the internet faster. Both domain controllers are up and the WAN link works. The domain is contoso.local, HQ-DC01 is 10.10.1.10 and DEN-DC01 is 10.20.1.10.\nThanks, Priya",
      },
      {
        id: "dcdiag",
        title: "dcdiag /s:DEN-DC01 (excerpt)",
        kind: "log",
        body:
          "Starting test: Connectivity\n   ......................... DEN-DC01 failed test Connectivity\n   DNS lookup failure: the DC's GUID-based DNS name could not be resolved.\nSkipping all tests, because server DEN-DC01 is not responding to directory service requests.",
      },
      {
        id: "replsummary",
        title: "repadmin /replsummary and /showrepl on DEN-DC01 (excerpt)",
        kind: "log",
        body:
          "Destination DC   largest delta   fails/total\nDEN-DC01         3d.02h:11m     4 / 4\nHQ-DC01          :14m           0 / 4\n\nDEN-DC01\n  Default-First-Site-Name\\HQ-DC01 via RPC\n    Last attempt @ 2026-12-19 08:45:12 failed, result 8524 (0x214c):\n      The DSA operation is unable to proceed because of a DNS lookup failure.",
      },
      {
        id: "ipconfig",
        title: "ipconfig /all on DEN-DC01 (excerpt)",
        kind: "log",
        body:
          "Ethernet adapter Ethernet0:\n   IPv4 Address. . . . . . . . . . . : 10.20.1.10\n   Default Gateway . . . . . . . . . : 10.20.1.1\n   DNS Servers . . . . . . . . . . . : 8.8.8.8\n   (nslookup hq-dc01.contoso.local  ->  Non-existent domain)",
      },
    ],
    parts: [
      {
        id: "dcdiag",
        kind: "single",
        lesson: 1,
        prompt:
          "dcdiag shows Connectivity failed and then skips every other test. What does that mean for your next step?",
        options: [
          { id: "a", label: "The other tests passed, so there is no problem to fix." },
          { id: "b", label: "Run dcdiag again until the other tests run." },
          { id: "c", label: "Fix the Connectivity failure first, because the skipped tests cannot give a result until it is fixed. Then run dcdiag again." },
          { id: "d", label: "Reinstall the Active Directory role on DEN-DC01." },
        ],
        answer: "c",
        explanation:
          "Lesson 1: when Connectivity fails, the other tests are skipped, so it must be fixed first. The hint in the output names a DNS lookup failure.",
      },
      {
        id: "repadmin",
        kind: "single",
        lesson: 2,
        prompt:
          "Reading repadmin /replsummary and /showrepl, what is failing?",
        options: [
          { id: "a", label: "Inbound replication to DEN-DC01 from HQ-DC01 fails, so changes made at headquarters never arrive. HQ-DC01 itself is receiving normally." },
          { id: "b", label: "Replication is normal; a delay of hours between sites is expected." },
          { id: "c", label: "Replication from DEN-DC01 to HQ-DC01 fails, so HQ has not seen Denver's changes." },
          { id: "d", label: "Only the Schema partition fails, which users do not notice." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the failures column and a largest delta of days show a real problem, since site link delays are minutes or hours, not days. The fails are on DEN-DC01 as the destination, with HQ-DC01 as the source.",
      },
      {
        id: "codes",
        kind: "table",
        lesson: 3,
        prompt: "Match each replication error to its usual meaning.",
        columns: ["Usual meaning"],
        rows: [
          { id: "e8524", label: "8524: DNS lookup failure", cells: [{ id: "e8524-v", column: "Usual meaning" }] },
          { id: "e1722", label: "1722: The RPC server is unavailable", cells: [{ id: "e1722-v", column: "Usual meaning" }] },
          { id: "e8453", label: "8453: Replication access was denied", cells: [{ id: "e8453-v", column: "Usual meaning" }] },
        ],
        options: [
          { id: "guid", label: "The partner's GUID-based DNS record cannot be found or resolved" },
          { id: "reach", label: "The partner cannot be reached: check DNS, the network path, a firewall or that it is up" },
          { id: "perm", label: "The replicating account lacks the replication permissions on the partition" },
          { id: "tomb", label: "The domain controller was offline longer than the tombstone lifetime" },
        ],
        answer: { "e8524-v": "guid", "e1722-v": "reach", "e8453-v": "perm" },
        explanation:
          "Lesson 3: the error code is the best clue. 8524 is a DNS failure, 1722 an unreachable RPC server and 8453 a permissions problem; each one points to a different place to look.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 3,
        prompt:
          "Which fix addresses the cause shown by the ipconfig output?",
        options: [
          { id: "a", label: "Set DEN-DC01 to use HQ-DC01 (10.10.1.10) and itself as its DNS servers, and keep any internet forwarder on the DNS server, not on the client setting." },
          { id: "b", label: "Delete HQ-DC01's metadata so DEN-DC01 stops trying to contact it." },
          { id: "c", label: "Restart the Netlogon service on HQ-DC01 only." },
          { id: "d", label: "Add 8.8.8.8 to HQ-DC01 as well so both servers match." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a DC pointed at a public DNS server cannot find the domain's SRV and GUID records, so 8524 follows. The fix is to point the DC at working DNS servers that hold the AD zones. Deleting metadata before understanding the failure is a mistake the lesson warns about.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 3,
        prompt: "Put the fix and the check in the right order.",
        items: [
          { id: "record", label: "Write down the error code, the cause and the fix" },
          { id: "sync", label: "Run repadmin /syncall /AdeP" },
          { id: "fixdns", label: "Correct the DNS servers on DEN-DC01 and confirm nslookup hq-dc01.contoso.local resolves" },
          { id: "summary", label: "Run repadmin /replsummary and confirm the fails column is zero on both servers" },
          { id: "save", label: "Save the dcdiag and repadmin output before changing anything" },
        ],
        answer: ["save", "fixdns", "sync", "summary", "record"],
        explanation:
          "Lesson 3 and lesson 1: keep the output before you change anything, fix the DNS cause, force replication, then confirm with replsummary rather than assuming it worked. Record the code, cause and fix for the next engineer.",
      },
      {
        id: "auth",
        kind: "single",
        lesson: 4,
        prompt:
          "With replication healthy again, one Denver laptop alone shows The trust relationship between this workstation and the primary domain failed. Other laptops sign in fine. What is the best first fix?",
        options: [
          { id: "a", label: "Change the Kerberos policy so older tickets are accepted." },
          { id: "b", label: "Rejoin the laptop to the domain after deleting its computer account." },
          { id: "c", label: "Run Test-ComputerSecureChannel -Repair with domain admin credentials on the laptop, which keeps the computer account." },
          { id: "d", label: "Reset every user's password in Denver." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: when only one computer fails, suspect its secure channel. Repairing it keeps the computer account, while rejoining is the heavier step the lesson lists as a common mistake.",
      },
      {
        id: "recover",
        kind: "single",
        lesson: 5,
        prompt:
          "Last year a different branch DC was switched off for 200 days and the tombstone lifetime is 180 days. A manager wants to power it back on to save time. What is right?",
        options: [
          { id: "a", label: "Power it on and let replication catch up." },
          { id: "b", label: "Restore it from a virtual machine snapshot taken last year." },
          { id: "c", label: "Do not bring it back: remove it, clean up its metadata and DNS records, and build a new domain controller that replicates a fresh copy from healthy DCs." },
          { id: "d", label: "Seize the FSMO roles onto it so it is in charge when it returns." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: a DC offline longer than the tombstone lifetime can reintroduce deleted objects, and a snapshot rollback risks USN rollback. With healthy DCs available, a rebuild is the safe choice, followed by metadata and DNS cleanup.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "system-corruption-and-crashes",
    slug: "stop-the-blue-screens",
    ticket: {
      id: "INC-2077",
      title: "Stop the Blue Screens",
      priority: "High",
      from: "Grace Kim, Office Manager",
      request:
        "The reception PC blue-screens every day. Find out why and stop it. It needs to run 48 hours without a crash before we close this.",
      requirements: [
        "Use the evidence on this page: Grace's note, the crash settings, the repair output and the three crash dumps.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Grace's note",
        kind: "email",
        body:
          "Subject: Reception PC keeps restarting\n\nHi,\nThe reception PC (HQ-RECEPTION01) shows a blue screen and restarts before anyone can read it, about once a day since the VPN client was updated two weeks ago. It has about 12 GB free on C: and 16 GB of memory.\nThanks, Grace",
      },
      {
        id: "settings",
        title: "Crash settings on HQ-RECEPTION01 (before any change)",
        kind: "log",
        body:
          "PS> Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl' | Select CrashDumpEnabled, AutoReboot, DumpFile, MinidumpDir\n\nCrashDumpEnabled : 0\nAutoReboot       : 1\nDumpFile         : %SystemRoot%\\MEMORY.DMP\nMinidumpDir      : %SystemRoot%\\Minidump\n\nPage file: none on C:",
      },
      {
        id: "sfc",
        title: "System File Checker output",
        kind: "log",
        body:
          "C:\\Windows\\System32> sfc /scannow\n\nWindows Resource Protection found corrupt files but was unable to fix some of them.\nFor online repairs, details are included in the CBS log file located at windir\\Logs\\CBS\\CBS.log.",
      },
      {
        id: "dumps",
        title: "Three dumps collected after the settings were fixed",
        kind: "table",
        body:
          "Dump | Time | Stop code | Faulting module (from !analyze -v) | Recent change\nMinidump 1 | Mon 09:14 | DRIVER_IRQL_NOT_LESS_OR_EQUAL | netfilt64.sys (VPN client filter driver, version 4.2.0.118) | VPN client updated 2 weeks ago\nMinidump 2 | Tue 10:02 | DRIVER_IRQL_NOT_LESS_OR_EQUAL | netfilt64.sys (4.2.0.118) | None since\nMinidump 3 | Wed 08:47 | DRIVER_IRQL_NOT_LESS_OR_EQUAL | netfilt64.sys (4.2.0.118) | None since\n\nThe previous version of the driver (4.1.0.092) is on the VPN vendor's site.",
      },
    ],
    parts: [
      {
        id: "sfcrun",
        kind: "single",
        lesson: 1,
        prompt: "How do you run System File Checker and see what it did?",
        options: [
          { id: "a", label: "From an elevated prompt, run sfc /scannow, leave it to finish, then pull the [SR] lines out of CBS.log with findstr." },
          { id: "b", label: "From a normal window, run sfc /scannow and close the window when it reaches 50 percent." },
          { id: "c", label: "Run sfc /verifyonly, because it scans and repairs." },
          { id: "d", label: "Run sfc on the drivers folder to repair the VPN client." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: SFC needs an elevated window, must be left to finish, and logs its work to CBS.log with [SR] on each line. /verifyonly does not repair, and SFC checks protected Windows files only, not applications.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 2,
        prompt: "Match each repair command to what it does.",
        columns: ["What it does"],
        rows: [
          { id: "sfc", label: "sfc /scannow", cells: [{ id: "sfc-w", column: "What it does" }] },
          { id: "check", label: "DISM /Online /Cleanup-Image /CheckHealth", cells: [{ id: "check-w", column: "What it does" }] },
          { id: "scan", label: "DISM /Online /Cleanup-Image /ScanHealth", cells: [{ id: "scan-w", column: "What it does" }] },
          { id: "restore", label: "DISM /Online /Cleanup-Image /RestoreHealth", cells: [{ id: "restore-w", column: "What it does" }] },
        ],
        options: [
          { id: "files", label: "Scans protected system files and repairs bad ones from the component store" },
          { id: "flag", label: "Quickly checks for a corruption flag, without scanning" },
          { id: "scanstore", label: "Scans the component store for damage, without repairing" },
          { id: "repair", label: "Repairs the component store, by default from Windows Update" },
          { id: "drivers", label: "Updates the drivers" },
        ],
        answer: { "sfc-w": "files", "check-w": "flag", "scan-w": "scanstore", "restore-w": "repair" },
        explanation:
          "Lessons 1 and 2: SFC repairs protected files from the component store, CheckHealth only reads a flag, ScanHealth scans the store, and RestoreHealth repairs the store itself.",
      },
      {
        id: "repair",
        kind: "order",
        lesson: 2,
        prompt: "SFC could not fix some files. Put the repair in order.",
        items: [
          { id: "sfc2", label: "Run sfc /scannow again, so it repairs files from the repaired store" },
          { id: "restore", label: "Run DISM /Online /Cleanup-Image /RestoreHealth" },
          { id: "restart", label: "Restart the PC and test the original fault" },
          { id: "scan", label: "Run DISM /Online /Cleanup-Image /ScanHealth" },
        ],
        answer: ["scan", "restore", "sfc2", "restart"],
        explanation:
          "Lesson 2: DISM first, then SFC. Running SFC again and again will not help when the component store is the damaged part. After the repair, restart and test: if the crash continues, the damage was not the cause.",
      },
      {
        id: "dumpset",
        kind: "multi",
        lesson: 3,
        prompt: "The crash settings show no dump is being written. Select every change that fixes that for this PC.",
        options: [
          { id: "a", label: "Set the dump type to automatic memory dump (or kernel, or small) in Startup and Recovery." },
          { id: "b", label: "Make sure there is a page file on the system drive C:, with enough free space." },
          { id: "c", label: "Turn off Automatically restart while troubleshooting, so the stop code can be read." },
          { id: "d", label: "After the next crash, check that a new file with a recent timestamp is in C:\\Windows\\Minidump." },
          { id: "e", label: "Choose a complete memory dump, because it holds the most." },
          { id: "f", label: "Leave the page file disabled to save space." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: the dump goes to the page file first, so a page file on the system drive is needed, and the dump type must not be (none). A complete dump of 16 GB of memory suits a machine with plenty of disk space, not one with 12 GB free. Verify after the next crash that a dump was written.",
      },
      {
        id: "pattern",
        kind: "single",
        lesson: 4,
        prompt: "What do the three dumps tell you?",
        options: [
          { id: "a", label: "The same stop code and the same non-Microsoft driver in every dump, after a recent change, point to netfilt64.sys: update or roll back that driver." },
          { id: "b", label: "Faulty memory, because blue screens are always caused by RAM." },
          { id: "c", label: "Windows is damaged, so reinstall it before looking further." },
          { id: "d", label: "Nothing, because the file named on a blue screen is only ever a victim." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a pattern matters more than one crash. The same driver in every dump, and a change shortly before the first crash, point to that driver. Different stop codes and drivers each time would point to hardware.",
      },
      {
        id: "cause",
        kind: "table",
        lesson: 4,
        prompt: "For each pattern, say where to look next.",
        columns: ["Next step"],
        rows: [
          { id: "same", label: "Every dump names the same third-party driver", cells: [{ id: "same-n", column: "Next step" }] },
          { id: "varied", label: "Different stop codes and different modules every time", cells: [{ id: "varied-n", column: "Next step" }] },
          { id: "files", label: "The dump points at a damaged Windows file", cells: [{ id: "files-n", column: "Next step" }] },
        ],
        options: [
          { id: "driver", label: "Update or roll back that driver" },
          { id: "hardware", label: "Test memory with Windows Memory Diagnostic and check disk health" },
          { id: "repair", label: "Repair with DISM and then SFC" },
          { id: "reinstall", label: "Reinstall Windows straight away" },
        ],
        answer: { "same-n": "driver", "varied-n": "hardware", "files-n": "repair" },
        explanation:
          "Lesson 4: the same driver each time means that driver; different faults each time suggest hardware, especially RAM; a damaged Windows file is repaired with the steps from lessons 1 and 2. Reinstalling before looking at a dump is a common mistake.",
      },
      {
        id: "windbg",
        kind: "single",
        lesson: 5,
        prompt: "You open a dump in WinDbg. What do you do before you trust !analyze -v?",
        options: [
          { id: "a", label: "Set the symbol path to the Microsoft symbol server with a local cache (.symfix C:\\Symbols), run .reload, then read the result and check the suspect driver with lmvm." },
          { id: "b", label: "Run !analyze -v with no symbols, because it works either way." },
          { id: "c", label: "Treat !analyze -v as a verdict and blame the first non-Microsoft driver on the stack." },
          { id: "d", label: "Analyse the dump on the crashed PC with no internet, so no symbols are needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: without symbols the output is mostly raw addresses. !analyze -v is a best guess, and lmvm shows the version and date of the suspect module so you can compare it with the vendor's.",
      },
      {
        id: "close",
        kind: "multi",
        lesson: 5,
        prompt: "Select every step that finishes the ticket properly.",
        options: [
          { id: "a", label: "Roll back netfilt64.sys to the vendor's earlier version 4.1.0.092, or install a fixed one." },
          { id: "b", label: "Watch the PC for 48 hours and check that no new dump or Kernel-Power 41 event appears before closing the ticket." },
          { id: "c", label: "Record the cause, the dumps analysed and the fix for the next engineer." },
          { id: "d", label: "Copy the dumps to a secure analysis location and treat them as sensitive, because they may hold passwords and keys." },
          { id: "e", label: "Close the ticket as soon as the driver is changed." },
          { id: "f", label: "Email the dumps to the vendor unchanged." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lessons 3 to 5: apply the fix, verify it over the 48 hours the ticket asks for, record what you found, and handle dumps as sensitive data. Closing early or emailing dumps without thinking are the mistakes the lessons warn about.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "enterprise-troubleshooting",
    slug: "resolve-the-monday-morning-outage",
    ticket: {
      id: "INC-2083",
      title: "Resolve the Monday Morning Outage",
      priority: "Critical",
      from: "Priya Raman, IT Director",
      request:
        "Logins, file shares and the intranet all failed after weekend maintenance. Work out what depends on what, find the root cause, restore service safely, escalate correctly and write the postmortem.",
      requirements: [
        "Use the evidence on this page: Priya's message, the change record and the DNS Server log.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "report",
        title: "Priya's message",
        kind: "email",
        body:
          "Subject: Nothing works\n\nHi,\nSince about 07:30 nobody at head office can sign in, the F: drive will not open and the intranet shows an error. Remote sites are fine. About 400 people are waiting. The service desk has opened three separate tickets and three technicians are each working on one of them. Please get this sorted and tell me what to say to the staff.\nThanks, Priya",
      },
      {
        id: "chg",
        title: "Change record CHG-2071 (weekend maintenance)",
        kind: "table",
        body:
          "Step | Planned time | Action | Post-change check\n1 | 02:00 | Back up the DNS zones | Backup file exists\n2 | 02:05 | Patch DC02 and reboot | None\n3 | 02:30 | Patch DC01 and reboot | None\n4 | 03:00 | Tidy stale DNS records in corp.example.com | None\n5 | 03:20 | Replace the zone file with the cleaned copy | None\n6 | 03:40 | Close change | None",
      },
      {
        id: "dnslog",
        title: "DNS Server log on DC01 and DC02 (UTC)",
        kind: "log",
        body:
          "03:21:07  Error  Event 4000  The DNS server was unable to open Active Directory.\n03:21:09  Error  Event 6527  Zone corp.example.com was expired and removed from the registry. Zone data could not be loaded.\n07:32:40  Warning  Event 4013  The DNS server is waiting for Active Directory Domain Services to signal that the initial synchronization is complete.\n\nFrom a client: nltest /dsgetdc:corp.example.com -> ERROR_NO_SUCH_DOMAIN\nFrom a client: Test-NetConnection 10.0.0.10 -Port 389 -> TcpTestSucceeded : True\nFrom a client: Resolve-DnsName files01.corp.example.com -> DNS name does not exist",
      },
    ],
    parts: [
      {
        id: "shared",
        kind: "single",
        lesson: 1,
        prompt: "Three tickets have been opened for three symptoms. What is the right first move?",
        options: [
          { id: "a", label: "Treat it as one incident with one owner and ask what logins, file shares and the intranet all depend on." },
          { id: "b", label: "Let each technician keep working their own ticket and compare notes at lunchtime." },
          { id: "c", label: "Restart the file server first, because the F: drive is what people notice most." },
          { id: "d", label: "Wait until the weekend change owner is back at their desk before touching anything." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: several services failing together point to a shared dependency such as DNS, Active Directory or the network. One owner and one channel stop technicians chasing separate theories, which only lengthens the outage.",
      },
      {
        id: "deps",
        kind: "table",
        lesson: 1,
        prompt: "Match each service to the shared dependency that explains why it fails when name resolution fails.",
        columns: ["Depends on"],
        rows: [
          { id: "login", label: "Signing in to Windows", cells: [{ id: "login-d", column: "Depends on" }] },
          { id: "share", label: "Opening \\\\files01\\projects", cells: [{ id: "share-d", column: "Depends on" }] },
          { id: "web", label: "The intranet site", cells: [{ id: "web-d", column: "Depends on" }] },
        ],
        options: [
          { id: "dcdns", label: "DNS to find a domain controller, then Active Directory" },
          { id: "namedns", label: "DNS to find the server, then authentication" },
          { id: "dnscert", label: "DNS, an authenticated user and the site's certificate and identity" },
          { id: "printer", label: "The print spooler" },
        ],
        answer: { "login-d": "dcdns", "share-d": "namedns", "web-d": "dnscert" },
        explanation:
          "Lesson 1: the dependency map shows every one of these starts with DNS. When the lowest layer fails, the services above it cannot be judged, so fix the lowest broken layer first.",
      },
      {
        id: "symptoms",
        kind: "table",
        lesson: 2,
        prompt: "Sort each observation into a symptom, a cascading failure or the primary failure.",
        columns: ["Type"],
        rows: [
          { id: "zone", label: "Zone corp.example.com is not loaded on both DNS servers", cells: [{ id: "zone-t", column: "Type" }] },
          { id: "drive", label: "The F: drive will not open", cells: [{ id: "drive-t", column: "Type" }] },
          { id: "intra", label: "The intranet shows an error", cells: [{ id: "intra-t", column: "Type" }] },
        ],
        options: [
          { id: "primary", label: "Primary failure" },
          { id: "cascade", label: "Cascading failure" },
          { id: "noise", label: "Unrelated" },
        ],
        answer: { "zone-t": "primary", "drive-t": "cascade", "intra-t": "cascade" },
        explanation:
          "Lesson 2: when a service at the bottom of the chain fails, the services that rely on it fail afterwards. Fixing the cascading ones first, for example restarting the file server, does nothing.",
      },
      {
        id: "layer",
        kind: "single",
        lesson: 2,
        prompt: "From a client, port 389 on the domain controller's IP answers, but the domain name and files01 do not resolve. Which layer does this point to?",
        options: [
          { id: "a", label: "Name resolution: the network and the domain controller are reachable, but DNS is not answering for the zone." },
          { id: "b", label: "The network: the link to head office is down." },
          { id: "c", label: "The file server's storage." },
          { id: "d", label: "Kerberos tickets that are stale on each user's PC." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: testing the midpoint by IP address halves the search. If the IP address works but the name does not, the problem is name resolution, not the network or the server.",
      },
      {
        id: "root",
        kind: "multi",
        lesson: 3,
        prompt: "Select the findings that belong in the root cause analysis.",
        options: [
          { id: "a", label: "Step 5 replaced the zone file at 03:20 and the zone failed to load at 03:21, which matches the first failure." },
          { id: "b", label: "The change had no post-change check, so nobody confirmed the zone loaded." },
          { id: "c", label: "No alert watches zone health, so the failure was found by users at 07:30 and not by monitoring." },
          { id: "d", label: "The technician who ran step 5 was careless, and that is the whole cause." },
          { id: "e", label: "The patching of DC01 and DC02 is the cause, because patches always break DNS." },
          { id: "f", label: "Service is back, so no further analysis is needed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: correlate the first failure with the change by time, then record the contributing factors: no test, no monitoring. Stopping at human error, an untested guess about patches, or skipping the analysis once service is back are the mistakes the lesson warns about.",
      },
      {
        id: "restore",
        kind: "order",
        lesson: 3,
        prompt: "Put the safe restore and verification steps in order.",
        items: [
          { id: "verify", label: "Verify from a user's PC: sign in, open the share, load the intranet" },
          { id: "restore", label: "Restore the corp.example.com zone from the 02:00 backup" },
          { id: "confirm", label: "Check the zone loaded and the DNS Server log has no new errors" },
          { id: "notify", label: "Tell Priya and the staff that service is restored and what was done" },
          { id: "record", label: "Add the restore to the timeline and keep the evidence for the postmortem" },
        ],
        answer: ["restore", "confirm", "verify", "notify", "record"],
        explanation:
          "Lessons 3 and 6: make one change, confirm the lowest layer first, then verify from the user's side before telling people it is fixed. Keep the timeline, because it becomes the postmortem.",
      },
      {
        id: "escalate",
        kind: "single",
        lesson: 4,
        prompt: "Which escalation note to the DNS administrator is the best one?",
        options: [
          { id: "a", label: "INC-2083 CRITICAL: all HQ users (about 400) cannot sign in since 03:21, after CHG-2071 step 5. Zone corp.example.com is not loaded on DC01 and DC02 (events 4000 and 6527). Network and port 389 are fine. Zone backup from 02:00 exists. We need you to review and restore it. Contact: Sam, ext. 5521." },
          { id: "b", label: "Everything is broken, please help." },
          { id: "c", label: "Is anyone on the DNS team about? Something is wrong with the network." },
          { id: "d", label: "DNS is down because of the weekend change. I will tell you more once I know it." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a good escalation says what is broken, who is affected, when it started, what changed, what was found and tried, what you need and how to reach you. Vague words make the next person start from zero.",
      },
      {
        id: "postmortem",
        kind: "multi",
        lesson: 5,
        prompt: "Select the action items and wording that suit a blameless postmortem.",
        options: [
          { id: "a", label: "Add a post-change check that confirms the DNS zone loads (owner: DNS team, due on a named date)." },
          { id: "b", label: "Alert on a zone that fails to load (owner: monitoring team, due on a named date)." },
          { id: "c", label: "Update the escalation guide so a Critical outage reaches the DNS administrator within 15 minutes (owner: service desk lead, due on a named date)." },
          { id: "d", label: "Name the engineer who ran step 5 as the cause." },
          { id: "e", label: "Be more careful with future changes." },
          { id: "f", label: "Write the postmortem in a month, when things are quieter." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: action items are specific, assigned and dated, and they prevent, detect or reduce impact. A blameless review studies what the system allowed, and it is written within days while memory is fresh.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "infrastructure-design",
    slug: "design-infrastructure-for-a-growing-company",
    ticket: {
      id: "REQ-2090",
      title: "Design Infrastructure for a Growing Company",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "We are doubling in size across three sites over the next three years. Design the infrastructure and justify every choice. Use the requirements, the current environment and the storage figures below, and be ready to explain the trade-offs to the board.",
      requirements: [
        "Use the evidence on this page: Priya's note, the requirements, the current environment and the storage figures.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Note from Priya",
        kind: "email",
        body:
          "Hi,\nWe have Headquarters and one branch today, and a second branch opens next year. Staff will double from 120 to about 240. The order system must be back within 1 hour if a server fails and we can lose at most 15 minutes of orders. The board will want to see why we chose each option and what it costs us, not only what we picked.\nThanks,\nPriya",
      },
      {
        id: "reqs",
        title: "Requirements",
        kind: "table",
        body:
          "Requirement | Detail\nGrowth | 120 to 240 staff in 3 years, 1 new branch next year, more sites possible after\nOrder system | RTO 1 hour, RPO 15 minutes\nFile data | Plan for 3 years with 25% headroom\nSecurity | Auditors want segmentation and separate admin accounts\nDelivery | New branches should be quick to open",
      },
      {
        id: "env",
        title: "Current environment",
        kind: "log",
        body:
          "Identity: one domain controller (DC01) at HQ, which also runs DNS. The Branch has none and signs in over the VPN.\nStorage: one file server with a single disk array.\nInternet: one ISP at HQ.\nHypervisor: one host runs the order system and most other servers.\nNetwork: one flat network at HQ; servers, staff PCs and guest Wi-Fi share it.\nAdmin: the same domain admin accounts are used on servers and on workstations.\nBackups: written nightly to a share on the same domain, using domain admin credentials.",
      },
      {
        id: "storage",
        title: "File storage figures",
        kind: "table",
        body:
          "Item | Value\nUsed today | 8 TB\nGrowth | 25% a year (compound)\nPlanning period | 3 years\nHeadroom wanted | 25% on top of the year-3 figure",
      },
    ],
    parts: [
      {
        id: "capacity",
        kind: "single",
        lesson: 1,
        prompt: "How much usable file storage should the design provide at year 3?",
        options: [
          { id: "a", label: "About 19.5 TB: 8 x 1.25 x 1.25 x 1.25 is about 15.6 TB, plus 25% headroom" },
          { id: "b", label: "About 14 TB: 8 TB plus 25% of 8 TB for each of 3 years" },
          { id: "c", label: "About 15.6 TB: the year-3 figure with no headroom" },
          { id: "d", label: "About 16 TB: double today's figure because the company doubles" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: growth compounds, so apply the rate each year (8 -> 10 -> 12.5 -> 15.6 TB) and then add the stated headroom (about 19.5 TB). Leaving out headroom or compounding is how first failures become overloads. Write the assumptions next to the number so they can be revisited.",
      },
      {
        id: "spof",
        kind: "multi",
        lesson: 2,
        prompt: "Walking a request from user to data, which items in the current environment are single points of failure? Pick all that apply.",
        options: [
          { id: "dc", label: "Identity and DNS: one domain controller (DC01)" },
          { id: "isp", label: "One internet connection from one ISP" },
          { id: "host", label: "One hypervisor host running the order system" },
          { id: "storage", label: "A single disk array holding the file data" },
          { id: "naming", label: "The server naming convention" },
        ],
        answer: ["dc", "isp", "host", "storage"],
        explanation:
          "Lesson 2: anything with only one of it is a candidate, from identity and DNS to network, compute and storage. A naming convention is not a component that fails and stops the service.",
      },
      {
        id: "redundancy",
        kind: "table",
        lesson: 2,
        prompt: "Match each design choice to the requirement it serves for the order system (RTO 1 hour, RPO 15 minutes).",
        columns: ["Serves"],
        rows: [
          { id: "cluster", label: "A three-node cluster with one node of spare capacity", cells: [{ id: "cluster-c", column: "Serves" }] },
          { id: "repl", label: "Frequent replication or log shipping of the order data to a second location", cells: [{ id: "repl-c", column: "Serves" }] },
          { id: "backup", label: "Nightly backups kept apart from production credentials", cells: [{ id: "backup-c", column: "Serves" }] },
        ],
        options: [
          { id: "rto", label: "Restore in time: a host can fail and the service restarts within the RTO" },
          { id: "rpo", label: "Limit data loss to the RPO of 15 minutes" },
          { id: "deleted", label: "Recover from deletion or ransomware, which redundancy does not cover" },
        ],
        answer: { "cluster-c": "rto", "repl-c": "rpo", "backup-c": "deleted" },
        explanation:
          "Lesson 2: tie each layer to a stated objective. A spare node keeps compute within the RTO, replication keeps data loss within the RPO, and separate backups are the answer to deleted or encrypted files, because a deleted file is deleted from every copy.",
      },
      {
        id: "scale",
        kind: "multi",
        lesson: 3,
        prompt: "New branches must be quick to open and more sites may follow. Which design choices support that? Pick all that apply.",
        options: [
          { id: "standard", label: "A standard site design (same firewall pair, switches, two domain controllers and file server layout) used at every branch" },
          { id: "addr", label: "A summarizable /16 per site with spare blocks held for future sites" },
          { id: "auto", label: "Build templates and a script to create each site's AD site and subnet" },
          { id: "unique", label: "Design each branch differently to fit its local needs" },
          { id: "all", label: "Use up all of 10.0.0.0/8 now so no space is left unplanned" },
        ],
        answer: ["standard", "addr", "auto"],
        explanation:
          "Lesson 3: repeatable building blocks, addressing with room to grow and automation make the fifth site as easy as the second. Different layouts at each site cannot be reused, and using all the address space leaves no room for growth.",
      },
      {
        id: "tiers",
        kind: "table",
        lesson: 4,
        prompt: "Place each system in the tier or zone of the security architecture.",
        columns: ["Placement"],
        rows: [
          { id: "dc", label: "Domain controllers and the PKI", cells: [{ id: "dc-c", column: "Placement" }] },
          { id: "file", label: "File server and order system servers", cells: [{ id: "file-c", column: "Placement" }] },
          { id: "pc", label: "Staff PCs", cells: [{ id: "pc-c", column: "Placement" }] },
          { id: "web", label: "A reverse proxy for internet-facing services", cells: [{ id: "web-c", column: "Placement" }] },
        ],
        options: [
          { id: "t0", label: "Tier 0" },
          { id: "t1", label: "Tier 1" },
          { id: "t2", label: "Tier 2" },
          { id: "dmz", label: "DMZ" },
        ],
        answer: { "dc-c": "t0", "file-c": "t1", "pc-c": "t2", "web-c": "dmz" },
        explanation:
          "Lesson 4: Tier 0 is identity (domain controllers and PKI), Tier 1 is servers, Tier 2 is workstations, and internet-facing services sit in a DMZ. Each tier has its own admin accounts, and higher tiers never sign in to lower ones, which fixes the shared domain admin accounts in the current environment.",
      },
      {
        id: "doc",
        kind: "order",
        lesson: 5,
        prompt: "Put the sections of the design document in a sensible order for the board and the engineers who will build it.",
        items: [
          { id: "rollout", label: "Rollout plan and open decisions" },
          { id: "summary", label: "Summary, requirements and constraints" },
          { id: "design", label: "Capacity, redundancy, scalability and security design" },
          { id: "assume", label: "Assumptions, such as the growth rate and the staff numbers" },
          { id: "cost", label: "Operations, cost and risks, with the trade-offs for each decision" },
        ],
        answer: ["summary", "assume", "design", "cost", "rollout"],
        explanation:
          "Lesson 5: begin with the requirements and constraints, state the assumptions so a reader can see what changes if they are wrong, present the design sections, then operations, cost, risks and trade-offs (with a decision record for each important choice), and end with a phased rollout plan and the decisions still open.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "change-management",
    slug: "plan-a-risky-server-upgrade",
    ticket: {
      id: "CHG-2085",
      title: "Plan a Risky Server Upgrade",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "HQ-FS01 must be upgraded this weekend without an outage. Plan the change: the request, the risk, the approval, the maintenance window and the rollback.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server facts and the draft timeline.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: HQ-FS01\n\nHi,\nHQ-FS01 is the file server for head office and I want it on Windows Server 2025 by Monday. I can only give you Saturday night. Finance closes the quarter on Friday, so please keep that in mind. The change board meets on Thursday at 10:00 and wants requests by Wednesday at noon. I do not want to hear about it on Monday morning.\nThanks, Priya",
      },
      {
        id: "facts",
        title: "What we know about HQ-FS01",
        kind: "table",
        body:
          "Item | Detail\nUsers | About 400, every department maps its shares\nOperating system | Windows Server 2016, a virtual machine on Hyper-V\nBackup | Nightly backup, last restore test eight months ago\nSoftware | A third-party scanner agent with an old driver\nRollback time | Restoring the checkpoint takes about 90 minutes\nPast incidents | The 2023 in-place upgrade of a print server failed and needed a restore",
      },
      {
        id: "timeline",
        title: "Draft timeline, Saturday",
        kind: "log",
        body:
          "22:00  Window opens\n22:15  Stop dependent services, final backup\n22:45  In-place upgrade\n00:15  Patch and reboot\n01:00  Verify shares, permissions, backups, event logs\n01:30  Complete\n02:00  Window closes",
      },
    ],
    parts: [
      {
        id: "request",
        kind: "multi",
        lesson: 1,
        prompt: "Select what the change request must contain.",
        options: [
          { id: "a", label: "The identifier CHG-2085 and HQ-FS01 named as the configuration item." },
          { id: "b", label: "What changes and why, who is affected, and when." },
          { id: "c", label: "The steps, how it will be tested and how it will be undone." },
          { id: "d", label: "The requester, so the record shows who asked and who approved." },
          { id: "e", label: "A request raised after the work is finished, to record what happened." },
          { id: "f", label: "Only the title \"Upgrade server\"." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 1: a request lets others understand the change before it happens. It carries an identifier, names the configuration item, and answers what, why, who, when, how, test and undo. Raising it afterwards or leaving out the detail defeats its purpose.",
      },
      {
        id: "type",
        kind: "single",
        lesson: 1,
        prompt: "What type of change is the HQ-FS01 upgrade?",
        options: [
          { id: "a", label: "A normal change: it needs assessment and approval." },
          { id: "b", label: "A standard change: it is low risk and pre-approved." },
          { id: "c", label: "An emergency change, because Priya wants it by Monday." },
          { id: "d", label: "Not a change, because it is only an upgrade." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: standard changes are low risk, pre-approved and repeatable, such as creating a user account. A server upgrade needs review and approval. A date the requester likes is not an emergency.",
      },
      {
        id: "risk",
        kind: "table",
        lesson: 2,
        prompt: "Assess the change: pick a level for each factor, using the facts on this page.",
        columns: ["Level"],
        rows: [
          { id: "impact", label: "Impact if it fails (400 users, every shared folder)", cells: [{ id: "impact-l", column: "Level" }] },
          { id: "like", label: "Likelihood of a problem (old driver, a failed upgrade in 2023, no recent restore test)", cells: [{ id: "like-l", column: "Level" }] },
          { id: "overall", label: "Overall risk before any mitigation", cells: [{ id: "overall-l", column: "Level" }] },
        ],
        options: [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
          { id: "high", label: "High" },
        ],
        answer: { "impact-l": "high", "like-l": "medium", "overall-l": "high" },
        explanation:
          "Lesson 2: impact is high because every user depends on the shares, and likelihood is medium: in-place upgrades usually succeed, but old drivers and past failures raise it. Risk combines the two. Mark it honestly: low risk chosen to avoid review is a risk to the organisation.",
      },
      {
        id: "reduce",
        kind: "multi",
        lesson: 2,
        prompt: "Select the steps that reduce the risk before the window.",
        options: [
          { id: "a", label: "Rehearse the upgrade on a clone of the VM." },
          { id: "b", label: "Test that last night's backup restores." },
          { id: "c", label: "List the applications that use the server's shares, including the scanner agent." },
          { id: "d", label: "Keep people on call during the window." },
          { id: "e", label: "Skip testing because upgrades usually work." },
          { id: "f", label: "Schedule it for Friday afternoon, when the quarter closes, so finance notices quickly." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: test first on a clone or pilot, check backups restore, find dependencies before the outage does, and have people available. Timing matters too: a change during quarter close has higher impact than the same change in a quiet week.",
      },
      {
        id: "board",
        kind: "single",
        lesson: 3,
        prompt: "What is the right way to get approval?",
        options: [
          { id: "a", label: "Submit by Wednesday at noon for Thursday's board with the risk assessment, test results, rollback plan and go/no-go point, and have the approval recorded in the ticket." },
          { id: "b", label: "Ask Priya for a verbal go-ahead in the corridor and start on Saturday." },
          { id: "c", label: "Submit on Thursday morning and ask the board to decide in the meeting." },
          { id: "d", label: "Approve it yourself, because you are the implementer and you know the server best." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: meet the cut-off, bring the risk, tests and rollback, and record approval with a name and date. Separation of duties means the person who implements a change should not be its only approver, and a corridor agreement protects nobody.",
      },
      {
        id: "window",
        kind: "single",
        lesson: 4,
        prompt: "The draft timeline has a problem. Which fix is right?",
        options: [
          { id: "a", label: "Add a go/no-go point no later than 00:30, so a 90-minute rollback still finishes before the 02:00 hard stop." },
          { id: "b", label: "Keep the plan: finishing at 02:00 leaves nothing to spare, but that is fine." },
          { id: "c", label: "Move the window to Friday afternoon so finance can test the shares." },
          { id: "d", label: "Remove verification, to save time for the upgrade itself." },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 5: the plan must leave time for verification and rollback inside the window. If rollback takes 90 minutes the decision point is at least 90 minutes before the hard stop, with the criteria written in advance.",
      },
      {
        id: "rollback",
        kind: "order",
        lesson: 5,
        prompt: "Put the rollback steps in order, as they would run if the go/no-go criteria fail.",
        items: [
          { id: "verify", label: "Start the system and run the same verification checks" },
          { id: "announce", label: "The change owner announces the decision to roll back" },
          { id: "update", label: "Tell users and update the change record with the outcome" },
          { id: "restore", label: "Restore the checkpoint (or the backup)" },
          { id: "stop", label: "Stop the services and shut down the VM" },
        ],
        answer: ["announce", "stop", "restore", "verify", "update"],
        explanation:
          "Lesson 5: one named person calls the rollback, then you stop, restore and run the same checks you would after the upgrade. Rolling back halfway leaves a mixed state, and the record shows what really happened.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "application-troubleshooting",
    slug: "fix-a-line-of-business-app",
    ticket: {
      id: "INC-2082",
      title: "Fix a Line-of-Business App",
      priority: "High",
      from: "Omar Haddad, Finance Lead",
      request:
        "LedgerApp stopped working after yesterday's change. Finance cannot post journal entries. Find what broke, tell me how you would fix it safely, and write down the cause so it does not happen again.",
      requirements: [
        "Use the evidence on this page: the change log, the service details, the folder permissions and the event logs.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "changes",
        title: "Change log, APP02, last 48 hours",
        kind: "table",
        body:
          "When | Change | By\nMon 16:10 | Windows monthly updates installed, server restarted | Patch job\nMon 17:40 | CHG-2398: tidy permissions on D:\\ to remove old groups (inheritance on D:\\LedgerApp\\Data turned off, old groups removed) | S. Patel\nMon 18:05 | Backup job on D:\\ completed | Backup agent\nTue 07:55 | Finance reports LedgerApp will not save entries | Omar Haddad",
      },
      {
        id: "service",
        title: "LedgerApp service on APP02",
        kind: "log",
        body:
          "Name      : LedgerApp\nState     : Running\nStartMode : Auto\nStartName : CORP\\svc-ledger\nPathName  : \"C:\\Program Files (x86)\\LedgerApp\\LedgerSvc.exe\"\nDepends on: (none)\n\nTest-NetConnection sql01.corp.example -Port 1433  ->  TcpTestSucceeded : True\nResolve-DnsName sql01.corp.example               ->  192.0.2.40\nsvc-ledger: enabled, not locked, password last set 3 months ago, has the right to log on as a service.",
      },
      {
        id: "acl",
        title: "icacls D:\\LedgerApp\\Data",
        kind: "log",
        body:
          "D:\\LedgerApp\\Data  BUILTIN\\Administrators:(OI)(CI)(F)\n                   NT AUTHORITY\\SYSTEM:(OI)(CI)(F)\n                   CORP\\Finance-Users:(OI)(CI)(RX)\n\nBefore CHG-2398 (from the saved ACL backup):\n                   CORP\\LedgerApp-Services:(OI)(CI)(M)\n\nGroup membership: CORP\\svc-ledger is a member of CORP\\LedgerApp-Services.",
      },
      {
        id: "eventlog",
        title: "Event logs, APP02, Tuesday",
        kind: "log",
        body:
          "Application log\n07:41:12  LedgerApp  Error  Access to the path 'D:\\LedgerApp\\Data\\journal.db' is denied.\n07:41:14  LedgerApp  Error  Could not save entry batch 2291. Retrying.\n07:41:19  LedgerApp  Error  Could not save entry batch 2291. Giving up.\n07:41:20  Application Error (event 1000)  Faulting application LedgerSvc.exe, version 6.2.0.0, faulting module LedgerSvc.exe, exception code 0xc0000005\n\nSystem log\n07:41:21  Service Control Manager (7034)  The LedgerApp service terminated unexpectedly. It has done this 3 time(s).\n07:41:51  Service Control Manager (7036)  The LedgerApp service entered the running state (recovery action).\n\nMonday 16:20 (after the restart): LedgerApp started normally and entries saved until the evening.",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt: "Omar says only \"it stopped working\". What is the best first move?",
        options: [
          { id: "a", label: "Reinstall LedgerApp, because that usually clears odd errors." },
          { id: "b", label: "Ask what changed, and read the change log for the last day or two." },
          { id: "c", label: "Set the service to Automatic (Delayed Start) in case it is racing other services." },
          { id: "d", label: "Clear the event logs so only new errors show up." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: start with what changed. Most \"it stopped working\" problems follow a change in the last day or two. Reinstalling first hides the evidence, and clearing the logs destroys it (Lesson 5).",
      },
      {
        id: "layers",
        kind: "table",
        lesson: 1,
        prompt:
          "Test each link in the chain from APP02. Using the service details, say what each test result shows about that dependency.",
        columns: ["Result"],
        rows: [
          { id: "dns", label: "Resolve-DnsName sql01.corp.example returns 192.0.2.40", cells: [{ id: "dns-r", column: "Result" }] },
          { id: "port", label: "Test-NetConnection to port 1433 succeeds", cells: [{ id: "port-r", column: "Result" }] },
          { id: "acct", label: "svc-ledger is enabled, unlocked, has Log on as a service", cells: [{ id: "acct-r", column: "Result" }] },
        ],
        options: [
          { id: "name", label: "The name layer is fine" },
          { id: "path", label: "The network path and port are fine" },
          { id: "cred", label: "The account itself is healthy" },
          { id: "broken", label: "A remote dependency is broken" },
        ],
        answer: { "dns-r": "name", "port-r": "path", "acct-r": "cred" },
        explanation:
          "Lesson 1: remote dependencies fail in layers: name (DNS), path, port, then credentials. Each of these passes, so the database link and the service account are not the problem. Test from the application server, not from your own desk.",
      },
      {
        id: "category",
        kind: "single",
        lesson: 2,
        prompt:
          "The service is running and every remote check passes, yet the log says \"Access to the path ... is denied\". Which kind of problem is this?",
        options: [
          { id: "a", label: "A compatibility problem: LedgerApp is a 32-bit program on 64-bit Windows." },
          { id: "b", label: "A service start failure (error 1053), because the service is slow to respond." },
          { id: "c", label: "A permission problem: the account the service runs as cannot reach its data folder." },
          { id: "d", label: "A missing runtime, because the exception code is 0xc0000005." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: access denied names the problem directly. The service started and ran normally on Monday, so it is not a start failure or a compatibility issue. Lesson 5 adds that an exception code such as 0xc0000005 says how the process failed, not why; the first error before the crash is the cause.",
      },
      {
        id: "account",
        kind: "single",
        lesson: 2,
        prompt: "Whose permissions on D:\\LedgerApp\\Data should you check to explain the error?",
        options: [
          { id: "a", label: "Omar's, because he is the one reporting it." },
          { id: "b", label: "Your own administrator account, because you are signed in on the server." },
          { id: "c", label: "CORP\\Finance-Users, because they use the app." },
          { id: "d", label: "CORP\\svc-ledger, the account in StartName, and the groups it belongs to." },
        ],
        answer: "d",
        explanation:
          "Lesson 2: what matters is the account the process runs as. For a service that is its log on account. Finance-Users has only Read and Execute, which is correct for the people, not for the service.",
      },
      {
        id: "cause",
        kind: "multi",
        lesson: 2,
        prompt: "Look at the change log and the folder permissions. Select every statement that is true.",
        options: [
          { id: "a", label: "CHG-2398 removed the Modify permission that CORP\\LedgerApp-Services held, and svc-ledger got its access through that group." },
          { id: "b", label: "Monday's updates are the cause, because they were installed first." },
          { id: "c", label: "Giving Finance-Users Modify would fix it, because the users are the ones affected." },
          { id: "d", label: "The first error in the log (07:41:12) is the cause. The crash at 07:41:20 is a consequence." },
          { id: "e", label: "The memory dump is needed before anything else can be concluded." },
        ],
        answer: ["a", "d"],
        explanation:
          "Lesson 2 and Lesson 5: the permission change removed the group that gave the service account access, and the first error in the timeline is the cause while later errors are consequences. The updates were followed by a normal Monday afternoon, so they do not explain the failure, the users do not write to the folder, and a dump file is not needed when the log already names the path and the denial.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 2,
        prompt: "Put the safe fix in order.",
        items: [
          { id: "verify", label: "Ask Omar to post a test entry and confirm it saves and the log is clean" },
          { id: "grant", label: "Grant CORP\\LedgerApp-Services Modify on D:\\LedgerApp\\Data, not Full Control for Everyone" },
          { id: "save", label: "Save a copy of the current ACL and the event logs for the ticket" },
          { id: "restart", label: "Restart the LedgerApp service so it runs with a fresh token" },
          { id: "document", label: "Record the cause, the fix and a prevention step in the ticket" },
        ],
        answer: ["save", "grant", "restart", "verify", "document"],
        explanation:
          "Lesson 2 and Lesson 5: keep the original values and the logs before changing anything, grant the minimum access that was removed, restart the service so group and permission changes take effect, then confirm with the user and write the cause. Everyone Full Control, or running the service as an administrator, fixes the symptom and creates a security problem.",
      },
      {
        id: "prevent",
        kind: "multi",
        lesson: 5,
        prompt: "What should the ticket say should change so this does not happen again? Select every good prevention step.",
        options: [
          { id: "a", label: "Add a change-control step: list the applications and service accounts that use a folder before changing its permissions." },
          { id: "b", label: "Record the LedgerApp dependency list: its service account, its group, its data folder and the database." },
          { id: "c", label: "Set the service recovery option to restart forever, so crashes are never noticed." },
          { id: "d", label: "Add an alert on repeated Application Error events from LedgerSvc.exe." },
          { id: "e", label: "Make svc-ledger a member of Domain Admins so permissions never block it." },
          { id: "f", label: "Switch on compatibility mode for LedgerSvc.exe as a precaution." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: finish the ticket with the cause, the fix and what prevents a repeat, such as a monitoring alert or a change-control step. Lesson 1 adds recording the dependency list so the next outage does not start from zero. Recovery options hide a recurring crash, and over-privileged accounts and unneeded compatibility mode are the mistakes the lessons warn about.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "infrastructure-automation",
    slug: "automate-server-builds",
    ticket: {
      id: "REQ-2088",
      title: "Automate Server Builds",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Building a server takes a day of clicking and no two come out the same. Plan how to automate the build from start to finish: what to automate, how to run it across servers, how to apply it with Ansible, how to keep it in Git and how to keep servers from drifting.",
      requirements: [
        "Use the evidence on this page: the manual build checklist, the first draft of the script and the playbook output.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "checklist",
        title: "Manual build checklist",
        kind: "table",
        body:
          "Step | Task | Done by hand today\n1 | Install Windows from the image | Yes\n2 | Set the name and a static IP address | Yes\n3 | Join the domain | Yes\n4 | Install the roles (file services, IIS) | Yes\n5 | Apply the security baseline and patches | Yes, but steps get skipped\n6 | Register with monitoring and backup | Yes, sometimes forgotten",
      },
      {
        id: "draft",
        title: "First draft of build-server.ps1 (from a colleague)",
        kind: "log",
        body:
          "$pw = 'P@ssw0rd-2026'\nInstall-WindowsFeature Web-Server\nAdd-Computer -DomainName corp.example.com -Credential (New-Object pscredential 'corp\\svc-build', (ConvertTo-SecureString $pw -AsPlainText -Force))\nRestart-Computer\n\nSecond run on a server that already has IIS:\nInstall-WindowsFeature : The request to add or remove features failed.\nAdd-Computer : The computer is already in the domain.",
      },
      {
        id: "play",
        title: "Ansible output from the test VM",
        kind: "log",
        body:
          "$ ansible-playbook -i inventory.ini site.yml\nTASK [Install IIS] ***** changed: [web01]\nTASK [Ensure W3SVC is running] ***** changed: [web01]\n\n$ ansible-playbook -i inventory.ini site.yml\nTASK [Install IIS] ***** ok: [web01]\nTASK [Ensure W3SVC is running] ***** ok: [web01]\nPLAY RECAP: web01 ok=2 changed=0",
      },
    ],
    parts: [
      {
        id: "strategy",
        kind: "multi",
        lesson: 1,
        prompt: "Select the right approach to start the automation.",
        options: [
          { id: "a", label: "Write the manual steps down first, then turn the steps into code." },
          { id: "b", label: "Start with one proven part, such as imaging and the domain join, and extend it." },
          { id: "c", label: "Define \"done\": a server built from the code passes the same checks as a hand-built one." },
          { id: "d", label: "Keep the build definition in text files that can be reviewed and versioned." },
          { id: "e", label: "Automate the whole six-step build in one go before testing any of it." },
          { id: "f", label: "Automate a step nobody understands, so the script can explain it." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 1: do the task by hand first, start small, measure against a clear definition of done and keep the definition as code. Building something huge before proving a small piece, or automating a step you do not understand, only makes mistakes faster.",
      },
      {
        id: "draftfix",
        kind: "multi",
        lesson: 1,
        prompt: "Select the problems with the first draft of the script.",
        options: [
          { id: "a", label: "The password is written in the script, which would be committed to a repository." },
          { id: "b", label: "It is not idempotent: it fails when the role is installed or the computer is already in the domain." },
          { id: "c", label: "It never checks the current state before changing it." },
          { id: "d", label: "It uses PowerShell, which cannot automate Windows Server." },
          { id: "e", label: "It contains a role installation." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: never put passwords in a script, and write steps that are safe to run twice by checking the state first. Idempotence is what lets you re-run after a failure.",
      },
      {
        id: "scale",
        kind: "single",
        lesson: 2,
        prompt: "How should the health check run across 40 servers listed in servers.txt?",
        options: [
          { id: "a", label: "Invoke-Command -ComputerName $servers -ThrottleLimit 16 with a script block that returns objects, then list the servers that did not answer as a result." },
          { id: "b", label: "Remote Desktop into each server in turn and read each value by eye." },
          { id: "c", label: "Run it on all 40 with -ErrorAction SilentlyContinue and assume every server succeeded." },
          { id: "d", label: "Run the destructive change on all 40 first, then test it on one." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Invoke-Command runs on many machines in parallel, controlled by -ThrottleLimit, and returns PSComputerName so you can find the servers that failed. Test a change on one machine first and treat silent failures as results.",
      },
      {
        id: "pwsh",
        kind: "table",
        lesson: 2,
        prompt: "Match each PowerShell need to the right tool.",
        columns: ["Use"],
        rows: [
          { id: "keep", label: "Run several commands against one server without reconnecting", cells: [{ id: "keep-u", column: "Use" }] },
          { id: "preview", label: "Let a person preview what your function would change", cells: [{ id: "preview-u", column: "Use" }] },
          { id: "stop", label: "Catch an error so the report shows which machines failed", cells: [{ id: "stop-u", column: "Use" }] },
        ],
        options: [
          { id: "session", label: "New-PSSession" },
          { id: "whatif", label: "SupportsShouldProcess with -WhatIf" },
          { id: "trycatch", label: "-ErrorAction Stop with try/catch" },
          { id: "silent", label: "-ErrorAction SilentlyContinue and no checking" },
        ],
        answer: { "keep-u": "session", "preview-u": "whatif", "stop-u": "trycatch" },
        explanation:
          "Lesson 2: sessions keep a connection open, SupportsShouldProcess gives your function -WhatIf and -Confirm, and -ErrorAction Stop with try/catch makes failures visible instead of letting the report say everything succeeded.",
      },
      {
        id: "ansible",
        kind: "multi",
        lesson: 3,
        prompt: "Select the true statements about using Ansible for these Windows servers.",
        options: [
          { id: "a", label: "The control node must be Linux or macOS (or Linux in WSL); the Windows servers are managed nodes." },
          { id: "b", label: "Managed Windows hosts connect over WinRM and need a supported PowerShell version and an administrator account." },
          { id: "c", label: "ansible-playbook --check --diff previews changes without making them." },
          { id: "d", label: "The second run showing ok=2 changed=0 is evidence the playbook is idempotent." },
          { id: "e", label: "Passwords belong in plain text in the inventory so the team can find them." },
          { id: "f", label: "Using win_shell for everything is best, because it is the same as running PowerShell." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 3: Ansible is agentless, runs from a Linux or macOS control node and reports ok or changed. Protect secrets with Ansible Vault or a secret store, and prefer proper modules to raw commands because modules are idempotent.",
      },
      {
        id: "git",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps for a safe change to the build code in order.",
        items: [
          { id: "merge", label: "Merge after the review and a passing check such as PSScriptAnalyzer" },
          { id: "commit", label: "Commit the change with a message that says why" },
          { id: "pr", label: "Push the branch and open a pull request for a colleague to review" },
          { id: "branch", label: "Create a branch, for example git switch -c add-baseline-settings" },
          { id: "edit", label: "Edit and test the change on a non-production machine" },
        ],
        answer: ["branch", "edit", "commit", "pr", "merge"],
        explanation:
          "Lesson 4: change on a branch, test, commit with a clear message, ask for review through a pull request and merge once the checks pass, so the main branch stays working. Never commit secrets: a committed password must be treated as exposed.",
      },
      {
        id: "drift",
        kind: "single",
        lesson: 5,
        prompt: "A server drifts from the baseline after a manager's urgent manual fix. What is the best configuration management setting?",
        options: [
          { id: "a", label: "Decide which settings are enforced and which are only reported, and record urgent manual fixes in the code." },
          { id: "b", label: "Auto-correct every setting immediately, whether or not anyone agreed it." },
          { id: "c", label: "Ban the baseline and let each server be configured however its admin likes." },
          { id: "d", label: "Test configuration changes only in production." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: auto-correcting can undo an emergency fix made on purpose, so choose what is enforced and what is only detected. Manual changes should be recorded in code, tested off production and documented with how to run, test and roll back the build.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "enterprise-storage",
    slug: "connect-servers-to-shared-storage",
    ticket: {
      id: "REQ-2039",
      title: "Connect Servers to Shared Storage",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Connect HQ-FS01 and HQ-FS02 to the new iSCSI storage with redundant paths, and prove that losing one path does not take the volume offline.",
      requirements: [
        "Use the evidence on this page: Priya's note, the storage network plan, the first output from HQ-FS01 and the failover test log.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: New storage array\n\nHi,\nThe new array is racked. Use it for the two file servers. The department also wants a shared documents place that Windows and Linux computers both open, and I have been told \"shared storage counts as a backup\". Please check that before we retire the old backup job.\nThanks, Priya",
      },
      {
        id: "plan",
        title: "Storage network plan",
        kind: "table",
        body:
          "Item | Value\nTarget portal A | 10.20.50.10 (TCP 3260)\nTarget portal B | 10.20.51.10 (TCP 3260)\nHQ-FS01 Storage1 | 10.20.50.21, own switch A\nHQ-FS01 Storage2 | 10.20.51.21, own switch B\nHQ-FS02 Storage1 | 10.20.50.22, own switch A\nHQ-FS02 Storage2 | 10.20.51.22, own switch B\nLUN | 500 GB, one per server, presented as F:",
      },
      {
        id: "firstlook",
        title: "First output on HQ-FS01 (both sessions connected, MPIO not installed yet)",
        kind: "log",
        body:
          "PS> Get-Disk | Format-Table Number, FriendlyName, BusType, Size, OperationalStatus\n\nNumber FriendlyName    BusType      Size OperationalStatus\n------ ------------    -------      ---- -----------------\n0      Virtual Disk    SAS      200 GB Online\n1      ARRAY LUN 01    iSCSI    500 GB Offline\n2      ARRAY LUN 01    iSCSI    500 GB Offline",
      },
      {
        id: "failover",
        title: "Failover test log (steady write to F: running)",
        kind: "log",
        body:
          "PS> Get-IscsiSession | Format-Table InitiatorPortalAddress, IsConnected, IsPersistent\n10.20.50.21  True  True\n10.20.51.21  True  True\n\nPS> Disable-NetAdapter -Name \"Storage1\" -Confirm:$false\nPS> Get-IscsiSession | Format-Table InitiatorPortalAddress, IsConnected\n10.20.50.21  False\n10.20.51.21  True\n\nPS> Get-Volume -DriveLetter F  (HealthStatus: Healthy, writes continuing)",
      },
    ],
    parts: [
      {
        id: "san-nas",
        kind: "table",
        lesson: 1,
        prompt: "Fill in the table: does each need call for block storage (SAN) or file storage (NAS)?",
        columns: ["Storage type"],
        rows: [
          { id: "fs", label: "HQ-FS01 and HQ-FS02 need a raw disk they can format with NTFS", cells: [{ id: "fs-type", column: "Storage type" }] },
          { id: "docs", label: "A shared documents place that Windows (SMB) and Linux (NFS) computers both open", cells: [{ id: "docs-type", column: "Storage type" }] },
          { id: "cluster", label: "Two clustered Hyper-V hosts that must reach the same VM disks", cells: [{ id: "cluster-type", column: "Storage type" }] },
        ],
        options: [
          { id: "san", label: "SAN (block storage)" },
          { id: "nas", label: "NAS (file storage)" },
          { id: "neither", label: "Neither" },
        ],
        answer: { "fs-type": "san", "docs-type": "nas", "cluster-type": "san" },
        explanation:
          "Lesson 1: a SAN presents block storage that the server sees as a local disk and formats itself, which is what file servers and clusters need. A NAS runs its own file system and shares folders over SMB or NFS, which suits a documents place for mixed computers.",
      },
      {
        id: "backup",
        kind: "single",
        lesson: 1,
        prompt: "Priya was told shared storage counts as a backup. What do you tell her?",
        options: [
          { id: "a", label: "No. The array holds the live copy of the data, so it still needs backups, and the old backup job stays." },
          { id: "b", label: "Yes, because the array has RAID inside it." },
          { id: "c", label: "Yes, but only for the LUN presented as F:." },
          { id: "d", label: "No, but only a snapshot taken on the same array is needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: shared storage is the live copy of the data, so it still needs backups (Module 44). Redundancy inside the array protects against a failed disk, not against deletion, corruption or losing the array.",
      },
      {
        id: "iscsi-steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order for connecting HQ-FS01 as an iSCSI initiator to the target at 10.20.50.10.",
        items: [
          { id: "connect", label: "Connect to the target, persistent" },
          { id: "portal", label: "Add the target portal 10.20.50.10 (discovery)" },
          { id: "service", label: "Set the MSiSCSI service to start automatically and start it" },
          { id: "iqn", label: "Look up the server's IQN and give it to the storage administrator" },
        ],
        answer: ["service", "iqn", "portal", "connect"],
        explanation:
          "Lesson 2: start the iSCSI service first, give the storage administrator the initiator's IQN so the target allows it, then discover the target through its portal and connect with -IsPersistent $true so the disk returns after a restart.",
      },
      {
        id: "iscsi-security",
        kind: "multi",
        lesson: 2,
        prompt: "Select every statement about iSCSI that is true.",
        options: [
          { id: "a", label: "Discovery uses the portal's IP address and TCP port 3260 by default." },
          { id: "b", label: "Without a persistent connection, the disk disappears after every restart." },
          { id: "c", label: "iSCSI traffic is encrypted by default, so it can share the user network." },
          { id: "d", label: "Restrict which IQNs may reach each target, use CHAP and keep iSCSI on a separate storage network." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 2: the portal is an address and port 3260, a favorite (persistent) connection reconnects after a restart, and the target should accept only listed IQNs. iSCSI is not encrypted by default, so the network itself must be isolated and trusted.",
      },
      {
        id: "duplicate-disk",
        kind: "single",
        lesson: 3,
        prompt:
          "The first output shows the same 500 GB LUN as disks 1 and 2 even though there is only one LUN. What is the cause and the fix?",
        options: [
          { id: "a", label: "Two paths are connected but MPIO is not installed, so Windows sees one LUN twice. Install Multipath-IO, claim iSCSI disks and restart so it shows once." },
          { id: "b", label: "The array has presented two LUNs, so delete one on the array." },
          { id: "c", label: "Format both disks and mirror them in Windows." },
          { id: "d", label: "Disable one storage network card permanently." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: with two paths and no MPIO, Windows sees the same LUN as two disks and could corrupt it. MPIO makes Windows recognise both paths as one disk; the feature needs a restart.",
      },
      {
        id: "mpio-policy",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the table: match each path-selection behaviour to its MPIO load balancing policy.",
        columns: ["Policy"],
        rows: [
          { id: "spread", label: "Spreads traffic across all paths in turn (the policy Priya's ticket asks for)", cells: [{ id: "spread-policy", column: "Policy" }] },
          { id: "standby", label: "Uses one path and keeps the others as standby", cells: [{ id: "standby-policy", column: "Policy" }] },
          { id: "queue", label: "Sends each request to the path with the fewest requests waiting", cells: [{ id: "queue-policy", column: "Policy" }] },
        ],
        options: [
          { id: "rr", label: "Round Robin" },
          { id: "foo", label: "Fail Over Only" },
          { id: "lqd", label: "Least Queue Depth" },
        ],
        answer: { "spread-policy": "rr", "standby-policy": "foo", "queue-policy": "lqd" },
        explanation:
          "Lesson 3: Round Robin spreads traffic across all paths in turn, Fail Over Only uses one path with the rest in reserve, and Least Queue Depth picks the path with the fewest requests waiting. Follow the array vendor's guidance on policy.",
      },
      {
        id: "paths",
        kind: "single",
        lesson: 3,
        prompt:
          "A colleague suggests plugging both storage cables into switch A to save a port. How does that change the redundancy?",
        options: [
          { id: "a", label: "It protects only against a cable failure. Each path should have its own card, cable, switch and storage port." },
          { id: "b", label: "It is fully redundant, because there are two cables." },
          { id: "c", label: "It is fine as long as Round Robin is the policy." },
          { id: "d", label: "It is required, because both paths must share one subnet." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: two cables to the same switch protect only against a cable failure. The plan puts Storage1 on switch A and Storage2 on switch B, on separate subnets, so the loss of one switch leaves the other path.",
      },
      {
        id: "lun-online",
        kind: "order",
        lesson: 4,
        prompt: "The LUN now shows once and is offline. Put the steps in order to make it usable as F:.",
        items: [
          { id: "format", label: "Format the partition as NTFS" },
          { id: "online", label: "Bring the disk online and make it writable" },
          { id: "partition", label: "Create a partition with the drive letter F" },
          { id: "init", label: "Initialise the disk with GPT" },
          { id: "check", label: "Check the disk number, size and bus type with Get-Disk" },
        ],
        answer: ["check", "online", "init", "partition", "format"],
        explanation:
          "Lesson 4: confirm you have the right disk first (formatting the wrong disk is the classic mistake), bring it online, initialise it with GPT, create the partition and then format it. The same steps as a local disk.",
      },
      {
        id: "failover-read",
        kind: "multi",
        lesson: 5,
        prompt: "Read the failover test log. Select every conclusion that is supported.",
        options: [
          { id: "a", label: "Both paths were connected and persistent before the test." },
          { id: "b", label: "With Storage1 down, the session through 10.20.51.21 stayed connected, so the volume stayed available." },
          { id: "c", label: "The test proves path B also works, so no further test is needed." },
          { id: "d", label: "Each path should be tested in turn, so Storage2 still has to be taken down while Storage1 is back." },
          { id: "e", label: "Failover can safely be tested on a production server during working hours." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: the log shows two connected, persistent sessions and a healthy F: with one session left. A failover test covers only the path taken down, so test each path in turn, and only in a change window, never on a live server during working hours.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "ad-cs-security",
    slug: "close-a-certificate-template-hole",
    ticket: {
      id: "SEC-2061",
      title: "Close a Certificate Template Hole",
      priority: "High",
      from: "Amir Qureshi, Security Lead",
      request:
        "A security review found a certificate template that lets any domain user supply a subject name and use the certificate for client authentication. Fix it without breaking the web servers that use certificates from the same CA.",
      requirements: [
        "Use the evidence on this page: Amir's message, the template review table and the CA findings.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "message",
        title: "Amir's message",
        kind: "email",
        body:
          "Subject: certificate review\n\nThe scanner flagged a template called WebServer-Old. Our IIS team still use it for the intranet server, and they enter the DNS name by hand. I do not want to break that, but I also do not want any domain user to be able to get a certificate that signs them in as someone else. The CA is also on a spare domain controller, which I do not like. Please give me the fix order and what we check afterwards.\nAmir",
      },
      {
        id: "templates",
        title: "Template review",
        kind: "table",
        body:
          "Template | Who can enroll | Supply in the request | EKU | Manager approval | Published\nWebServer-Old | Domain Users | Yes | Server Authentication, Client Authentication | No | Yes\nUser | Domain Users | No | Client Authentication, Encrypting File System | No | Yes\nComputer | Domain Computers | No | Client Authentication, Server Authentication | No | Yes\nLegacy-Project | Authenticated Users | Yes | Any Purpose | No | Yes (project ended in 2022)",
      },
      {
        id: "ca",
        title: "CA findings",
        kind: "log",
        body:
          "PS> Get-WindowsFeature ADCS-Web-Enrollment | Select Name, InstallState\nADCS-Web-Enrollment  Installed\n\nPS> Get-WebBinding -Name 'Default Web Site' | Select protocol, bindingInformation\nhttp   *:80:\nhttps  *:443:\n\nC:\\> certutil -getreg policy\\EditFlags\nEditFlags REG_DWORD = 11014e (1114446)\n  EDITF_ATTRIBUTESUBJECTALTNAME2 -- 40000 (262144)\n\nCA server role: also a domain controller. No offline root CA. Kdcsvc events 39 and 41 are logged on the domain controllers.",
      },
    ],
    parts: [
      {
        id: "esc1",
        kind: "multi",
        lesson: 1,
        prompt:
          "Which conditions on WebServer-Old make it dangerous? Select every one that, together, gives an ordinary user a certificate naming someone else.",
        options: [
          { id: "a", label: "Low-privileged users can enroll (Domain Users)." },
          { id: "b", label: "The requester supplies the subject name." },
          { id: "c", label: "The certificate can be used for client authentication." },
          { id: "d", label: "No manager approval is required." },
          { id: "e", label: "It is published on only one CA." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 1: the ESC1 pattern is a combination of low-privileged enrollment, the requester supplying the subject, an EKU that allows sign-in and no approval. Any one alone is usually harmless.",
      },
      {
        id: "rank",
        kind: "table",
        lesson: 1,
        prompt: "Decide what to do with each template.",
        columns: ["Action"],
        rows: [
          { id: "web", label: "WebServer-Old", cells: [{ id: "web-a", column: "Action" }] },
          { id: "legacy", label: "Legacy-Project", cells: [{ id: "legacy-a", column: "Action" }] },
          { id: "user", label: "User", cells: [{ id: "user-a", column: "Action" }] },
        ],
        options: [
          { id: "fix", label: "Keep it but restrict enrollment and remove client authentication" },
          { id: "unpublish", label: "Unpublish it, because nothing uses it" },
          { id: "leave", label: "Leave it: it is a normal template and does not supply the subject" },
        ],
        answer: { "web-a": "fix", "legacy-a": "unpublish", "user-a": "leave" },
        explanation:
          "Lesson 1: the intranet still needs WebServer-Old, so narrow who can enroll and remove the sign-in EKU instead of deleting it. Templates left over from a finished project are unpublished. The User template does not let the requester choose the name.",
      },
      {
        id: "web-fix",
        kind: "multi",
        lesson: 1,
        prompt: "Select every change that fixes WebServer-Old without breaking the intranet.",
        options: [
          { id: "a", label: "Remove Enroll from Domain Users and give it only to the IIS team's group." },
          { id: "b", label: "Remove Client Authentication from the EKU so it is Server Authentication only." },
          { id: "c", label: "Require manager approval for this template." },
          { id: "d", label: "Untick Supply in the request and build the name from Active Directory." },
          { id: "e", label: "Give Authenticated Users Write permission on the template so the IIS team can edit it." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: remove broad enrollment, remove the client authentication EKU and add approval. Web servers whose names are entered by hand still need the request-supplied name, so keep that and control it with enrollment and approval. Write permission for a broad group is itself a hole.",
      },
      {
        id: "ca-level",
        kind: "multi",
        lesson: 3,
        prompt: "Which CA findings need action? Select every one.",
        options: [
          { id: "a", label: "EDITF_ATTRIBUTESUBJECTALTNAME2 is set, so a requester can add any alternative subject name to any request (ESC6)." },
          { id: "b", label: "Web enrollment is installed and HTTP is still bound." },
          { id: "c", label: "The CA role shares a server with a domain controller." },
          { id: "d", label: "The https binding exists." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 2, 3 and 4: ESC6 should be off (certutil -setreg policy\\EditFlags -EDITF_ATTRIBUTESUBJECTALTNAME2, then restart certsvc), web enrollment should be removed or HTTPS-only with EPA, and the CA should not run on a domain controller. The https binding is what you want.",
      },
      {
        id: "relay",
        kind: "order",
        lesson: 2,
        prompt: "Put these in order of strength for dealing with NTLM relay to web enrollment.",
        items: [
          { id: "epa", label: "Require HTTPS, enable Extended Protection and remove the HTTP binding" },
          { id: "remove", label: "Remove the web enrollment role if nobody needs it" },
          { id: "other", label: "Reduce NTLM and turn on SMB signing and LDAP signing and channel binding" },
          { id: "dc", label: "Keep the CA off the domain controller" },
        ],
        answer: ["remove", "epa", "other", "dc"],
        explanation:
          "Lesson 2: the lesson's order is remove the role, then HTTPS with EPA, then reduce NTLM and enable signing, then do not run the CA on a domain controller. One patch does not close the class of attacks.",
      },
      {
        id: "verify",
        kind: "multi",
        lesson: 3,
        prompt: "How do you prove the fixes worked? Select every correct check.",
        options: [
          { id: "a", label: "Re-run the template scan (for example Locksmith in mode 0) and keep the before and after output." },
          { id: "b", label: "Check certutil -getreg policy\\EditFlags again after the restart." },
          { id: "c", label: "Confirm the intranet's certificate can still be requested by the IIS team's group." },
          { id: "d", label: "Treat a clean scan as proof that AD CS is safe." },
          { id: "e", label: "Run the tool in fix mode on production so it does everything for you." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: re-run the scan and keep the evidence, check the CA setting directly and test the real job. Tools cover known patterns only, and fix modes should be understood before they touch production.",
      },
      {
        id: "strong-mapping",
        kind: "multi",
        lesson: 5,
        prompt:
          "The domain controllers log Kdcsvc events 39 and 41. Select every correct step before moving to full enforcement of strong certificate mapping.",
        options: [
          { id: "a", label: "Work through the 39 and 41 events in compatibility mode to find which certificates would fail." },
          { id: "b", label: "Reissue those certificates from templates that include the SID extension, or add strong altSecurityIdentities mappings." },
          { id: "c", label: "Then set StrongCertificateBindingEnforcement to 2 on the domain controllers and monitor for failures." },
          { id: "d", label: "Set it to 2 now, because enforcement is always safe." },
          { id: "e", label: "Keep relying on UPN-only mapping, because it has always worked." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: events 39 and 41 show weak mappings. Fix them in compatibility mode, then enforce and watch. Moving to full enforcement without checking can lock out smart card or Wi-Fi users.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "backup-and-recovery",
    slug: "restore-a-deleted-folder-and-fix-backups",
    ticket: {
      id: "INC-2041",
      title: "Restore a Deleted Folder and Fix Backups",
      priority: "Critical",
      from: "Omar Haddad, Finance Lead",
      request:
        "Someone deleted the Finance\\Budgets folder and we do not know if the backups work. Get the folder back with its permissions, and fix the backup plan so this cannot catch us out again.",
      requirements: [
        "Use the evidence on this page: Omar's message, the backup versions on HQ-FS01 and the backup event log.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "message",
        title: "Omar's message",
        kind: "email",
        body:
          "Subject: URGENT - budgets folder gone\n\nThe whole Finance\\Budgets folder on D: disappeared on Wednesday 16 December around 14:10. We need it back with the same access it had, and I do not want to lose more than a day of changes in future. IT said \"the backup runs every night\" but nobody has ever tried to restore anything.\nOmar",
      },
      {
        id: "versions",
        title: "wbadmin get versions on HQ-FS01",
        kind: "log",
        body:
          "Backup time: 12/14/2026 9:00 PM\nBackup target: Fixed Disk labeled E:\nVersion identifier: 12/14/2026-21:00\nCan recover: Volume(s), File(s)\n\nBackup time: 12/15/2026 9:00 PM\nBackup target: Fixed Disk labeled E:\nVersion identifier: 12/15/2026-21:00\nCan recover: Volume(s), File(s)\n\nBackup time: 12/16/2026 9:00 PM\nBackup target: Fixed Disk labeled E:\nVersion identifier: 12/16/2026-21:00\nCan recover: Volume(s), File(s)",
      },
      {
        id: "eventlog",
        title: "Backup event log and checks",
        kind: "log",
        body:
          "12/16 21:00  Backup completed. Items: D:\\ (Finance\\Budgets is absent: deleted at 14:10)\n12/15 21:00  Backup completed. Items: D:\\ including Finance\\Budgets\n\nPS> vssadmin list shadowstorage\nFor volume: (D:)  Used: 1.2 GB  Maximum: UNBOUNDED\nShadow copies on D:: disabled\n\nPS> Get-SmbShareAccess -Name \"Backups\"\nBackups  Everyone  Allow  Full   (a share on the file server, reachable by every domain user)",
      },
    ],
    parts: [
      {
        id: "backup-types",
        kind: "table",
        lesson: 1,
        prompt: "Fill in the table: which backup type matches each description?",
        columns: ["Backup type"],
        rows: [
          { id: "inc", label: "A restore needs the last full backup plus every backup made after it", cells: [{ id: "inc-type", column: "Backup type" }] },
          { id: "diff", label: "A restore needs the last full backup plus only the latest backup, which grows each day", cells: [{ id: "diff-type", column: "Backup type" }] },
          { id: "full", label: "Copies everything selected, the simplest restore but the slowest and largest to create", cells: [{ id: "full-type", column: "Backup type" }] },
        ],
        options: [
          { id: "full", label: "Full" },
          { id: "incremental", label: "Incremental" },
          { id: "differential", label: "Differential" },
        ],
        answer: { "inc-type": "incremental", "diff-type": "differential", "full-type": "full" },
        explanation:
          "Lesson 1: a full backup copies everything selected; an incremental copies what changed since the last backup of any kind, so a restore needs the full plus every incremental; a differential copies what changed since the last full, so a restore needs the full plus the latest differential.",
      },
      {
        id: "three-two-one",
        kind: "multi",
        lesson: 1,
        prompt: "Omar wants to lose no more than a day. Select every statement that is true.",
        options: [
          { id: "a", label: "A recovery point objective of 24 hours means a daily backup is enough." },
          { id: "b", label: "The recovery time objective is how long a restore may take before the business is hurt." },
          { id: "c", label: "A backup stored on a share that every domain user can write to is a safe copy against ransomware." },
          { id: "d", label: "The 3-2-1 rule means three copies, on two kinds of storage, with one copy off site or offline." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 1: RPO is how much data you can afford to lose and RTO is how long a restore may take. A copy that ransomware can reach with the same credentials, such as the open Backups share in the log, is not a safe copy.",
      },
      {
        id: "schedule-steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order to set up a daily 9 PM Windows Server Backup of D: to the local disk E:.",
        items: [
          { id: "apply", label: "Apply the policy with Set-WBPolicy" },
          { id: "target", label: "Add the backup target E:" },
          { id: "feature", label: "Install the Windows-Server-Backup feature" },
          { id: "time", label: "Set the schedule to 21:00" },
          { id: "spec", label: "Add D: as the item to back up" },
          { id: "policy", label: "Create an empty policy with New-WBPolicy" },
        ],
        answer: ["feature", "policy", "spec", "target", "time", "apply"],
        explanation:
          "Lesson 2: the feature provides the WindowsServerBackup module; the policy then collects what to back up, where to put it and when, and Set-WBPolicy makes the schedule take effect.",
      },
      {
        id: "target",
        kind: "single",
        lesson: 2,
        prompt: "Omar wants several nightly restore points to choose from. Where should the scheduled backup go?",
        options: [
          { id: "a", label: "A dedicated local disk or volume, which keeps several restore points." },
          { id: "b", label: "A network share, which keeps every night's backup." },
          { id: "c", label: "The D: volume being backed up, to avoid buying another disk." },
          { id: "d", label: "Nowhere: shadow copies are enough." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a scheduled backup to a network share keeps only the latest backup because each run replaces the one before it, so a local disk or volume is needed for several restore points. The backup must also be on a different disk from the data.",
      },
      {
        id: "shadow",
        kind: "multi",
        lesson: 3,
        prompt: "Shadow copies are disabled on D:. Select every statement that is true about turning them on.",
        options: [
          { id: "a", label: "Users could then recover their own deleted or overwritten files from the Previous Versions tab." },
          { id: "b", label: "By default, copies are taken at 7 AM and 12 noon on weekdays, up to 64 per volume." },
          { id: "c", label: "Shadow copies replace the need for backups, because they hold earlier versions." },
          { id: "d", label: "Shadow copies live on the same disk as the data, so a failed disk takes both." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 3: Previous Versions lets users recover files without calling the help desk, with default copies at 7 AM and noon on weekdays and at most 64 per volume. But shadow copies are not a backup: they share the data's disk.",
      },
      {
        id: "third-party",
        kind: "table",
        lesson: 4,
        prompt: "Fill in the table: match each part of a third-party backup tool such as Veeam to its job.",
        columns: ["Part"],
        rows: [
          { id: "job", label: "Says what to protect, when and where", cells: [{ id: "job-part", column: "Part" }] },
          { id: "storage", label: "The storage that holds the backups", cells: [{ id: "storage-part", column: "Part" }] },
          { id: "phys", label: "Protects a physical server or workstation", cells: [{ id: "phys-part", column: "Part" }] },
        ],
        options: [
          { id: "job", label: "Backup job" },
          { id: "repo", label: "Repository" },
          { id: "agent", label: "Agent" },
        ],
        answer: { "job-part": "job", "storage-part": "repo", "phys-part": "agent" },
        explanation:
          "Lesson 4: a backup job says what to protect, when and where; the repository is the storage that holds the backups; agents protect physical servers and workstations. For one file server, Windows Server Backup is enough; a third-party tool pays off across many machines.",
      },
      {
        id: "version",
        kind: "single",
        lesson: 5,
        prompt: "Which backup version should Finance\\Budgets be restored from, to lose the least work?",
        options: [
          { id: "a", label: "12/15/2026-21:00, the latest backup taken before the deletion at 14:10 on 12/16." },
          { id: "b", label: "12/16/2026-21:00, because it is the newest." },
          { id: "c", label: "12/14/2026-21:00, because older backups are always safer." },
          { id: "d", label: "None: the folder cannot be restored because the backup ran after the deletion." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: work out what was lost and when it was last good. The 12/16 backup ran after the deletion and does not contain the folder, so the newest backup that does is 12/15 at 9 PM.",
      },
      {
        id: "restore-options",
        kind: "multi",
        lesson: 5,
        prompt: "Select every choice that belongs in the restore.",
        options: [
          { id: "a", label: "Choose File and folder recovery for D:\\Finance\\Budgets from the 12/15 version." },
          { id: "b", label: "Restore the access control list permissions with the files, as wbadmin does with -restoreAllPermissions." },
          { id: "c", label: "Restore to an alternate location first if newer work might exist, then check the result." },
          { id: "d", label: "Run a system state recovery, because a folder was lost." },
          { id: "e", label: "Skip checking the permissions: the files being present is enough." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: a deleted folder is a file and folder recovery, not a system state recovery. Keep the permissions on so users keep their access, restore to an alternate location when unsure so newer work is not overwritten, and check the result and the permissions afterwards.",
      },
      {
        id: "test-restore",
        kind: "multi",
        lesson: 6,
        prompt: "The log shows the jobs completed, yet nobody had tried a restore. Select every item for the test-restore plan.",
        options: [
          { id: "a", label: "A job that reports it ran does not prove the data can be recovered; only a restore does." },
          { id: "b", label: "Test on a schedule, such as monthly for important systems, and after big changes." },
          { id: "c", label: "Measure the restore time against the RTO, and change the design if it is too slow." },
          { id: "d", label: "Document each test: date, backup used, time taken, who checked it and what went wrong." },
          { id: "e", label: "Test once at setup; a backup that worked once will keep working." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 6: backup jobs report that they ran, not that the data can be recovered. Test each kind of restore on a schedule, measure the time against the RTO, verify the contents and write down the result, which also helps in audits.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "centralized-logging",
    slug: "centralize-logs-from-every-server",
    ticket: {
      id: "REQ-2075",
      title: "Centralize Logs From Every Server",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Every investigation starts with hours of signing in to servers one by one, and last month a rebuilt server took its logs with it. Collect the important logs from every server in one place, make them searchable, and keep them for 90 days.",
      requirements: [
        "Use the evidence on this page: Priya's note, the server list and the first subscription status.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Logs\n\nHi,\nWe have about 40 Windows servers and new ones appear every month. I want sign-in events (4624, 4625), new accounts (4720), group changes (4732) and lockouts (4740) in one place, plus process and network detail from the servers. HQ-LOG01 is built for this and we already own a Splunk service for the security team. Authentication data must be searchable for 90 days.\n\nPriya",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Server | Count | Notes\nDomain controllers | 3 | Security log is 20 MB and wraps in a few hours\nFile and print servers | 12 | Domain joined\nApplication servers | 25 | New ones built every month from one image\nHQ-LOG01 | 1 | Collector, Windows Server 2025, 2 TB data disk\nSplunk indexer | 1 | splunk01.corp.example.com, receives forwarders on TCP 9997",
      },
      {
        id: "status",
        title: "First subscription status on HQ-LOG01",
        kind: "log",
        body:
          "PS> wecutil gr \"Authentication events\"\nSubscription: Authentication events\n  RunTimeStatus: Active\n  LastError: 0\n  EventSource[0]\n    Computer: DC01.corp.example.com\n    RunTimeStatus: Active\n    LastError: 0\n\nPS> Get-WinEvent -LogName ForwardedEvents -MaxEvents 3\n(nothing returned: no 4624 or 4625 events have arrived from DC01 in 30 minutes)",
      },
    ],
    parts: [
      {
        id: "wef-type",
        kind: "single",
        lesson: 1,
        prompt:
          "There are about 40 servers and 2 or 3 new ones every month. Which kind of Windows Event Forwarding subscription fits?",
        options: [
          { id: "source", label: "Source-initiated: Group Policy tells each server where the collector is, so new servers join without any change on HQ-LOG01." },
          { id: "collector", label: "Collector-initiated: list every server by name on HQ-LOG01 and edit the list for each new server." },
          { id: "copy", label: "Copy each server's .evtx file to HQ-LOG01 every night with a scheduled task." },
          { id: "rdp", label: "Sign in to each server and read its log when needed, but write the findings down." },
        ],
        answer: "source",
        explanation:
          "Lesson 1: a source-initiated subscription suits many computers. The sources contact the collector, and a Group Policy setting (Configure target Subscription Manager) gives them its address, so a new server joins by being in the right organizational unit.",
      },
      {
        id: "wef-fix",
        kind: "multi",
        lesson: 1,
        prompt:
          "The status shows Active with no error, but no 4624 or 4625 events arrive from DC01. Pick the changes that make the subscription do what the ticket asks.",
        options: [
          { id: "readers", label: "Add the Network Service account on the sources to the local Event Log Readers group, using Group Policy." },
          { id: "query", label: "Limit the subscription query to Security events 4624, 4625, 4720, 4732 and 4740." },
          { id: "all", label: "Forward every event from every log, to be safe." },
          { id: "port", label: "Open TCP 9997 between the servers and HQ-LOG01." },
          { id: "perm", label: "Treat the Forwarded Events log as the permanent store and leave its default size." },
        ],
        answer: ["readers", "query"],
        explanation:
          "Lesson 1: to forward the Security log the source's Network Service account must be able to read it, which is the classic reason a subscription looks active but delivers nothing. A narrow XML query keeps the volume usable. TCP 9997 is the Splunk forwarder port, not WEF (which uses WinRM on 5985), and Forwarded Events is a normal log that overwrites old events.",
      },
      {
        id: "sysmon-ids",
        kind: "table",
        lesson: 2,
        prompt: "Priya also wants process and network detail. Match each Sysmon event ID to what it records.",
        columns: ["What it records"],
        rows: [
          { id: "id1", label: "Event ID 1", cells: [{ id: "id1-c", column: "What it records" }] },
          { id: "id3", label: "Event ID 3", cells: [{ id: "id3-c", column: "What it records" }] },
          { id: "id22", label: "Event ID 22", cells: [{ id: "id22-c", column: "What it records" }] },
        ],
        options: [
          { id: "proc", label: "Process created, with command line, parent and hash" },
          { id: "net", label: "Network connection, with process, address and port" },
          { id: "dns", label: "DNS query" },
          { id: "file", label: "File created" },
        ],
        answer: { "id1-c": "proc", "id3-c": "net", "id22-c": "dns" },
        explanation:
          "Lesson 2: event 1 is process creation with the full command line and hash, 3 is a network connection, and 22 is a DNS query. File creation is event 11 and is not asked for here.",
      },
      {
        id: "sysmon-config",
        kind: "single",
        lesson: 2,
        prompt: "How should Sysmon be rolled out to the servers?",
        options: [
          { id: "tested", label: "Install it with a reviewed community configuration on a test server first, keep the XML in version control, then deploy it to all servers." },
          { id: "none", label: "Install it everywhere now with no configuration so nothing is missed." },
          { id: "block", label: "Install it, relying on it to block malicious processes." },
          { id: "once", label: "Install it once and never touch the configuration, so events stay comparable." },
        ],
        answer: "tested",
        explanation:
          "Lesson 2: Sysmon with no or unfiltered configuration floods disks and the SIEM, and it records activity but does not block anything. Start from a community configuration, read and test it, keep it in version control and update it as noise changes.",
      },
      {
        id: "siem-design",
        kind: "single",
        lesson: 3,
        prompt:
          "The security team's Splunk indexer is ready. How do you get the collected events into it with the least to install and maintain?",
        options: [
          { id: "one", label: "Install the Universal Forwarder only on HQ-LOG01, read the Forwarded Events log and send it to splunk01 on TCP 9997." },
          { id: "all", label: "Install a forwarder on all 41 servers, each with its own inputs.conf and outputs.conf." },
          { id: "share", label: "Share the Forwarded Events folder and let analysts open the files." },
          { id: "email", label: "Email a daily export of the log to the security team." },
        ],
        answer: "one",
        explanation:
          "Lesson 3: you can install the forwarder on every machine, or only on the WEF collector and forward the Forwarded Events log, which needs far fewer agents. Then check data arrives, the service account can read the log, the firewall allows the indexer port and the clocks are in sync.",
      },
      {
        id: "search",
        kind: "single",
        lesson: 4,
        prompt:
          "Priya asks: which accounts were locked out in the last 24 hours, and on which servers? Which search answers it?",
        options: [
          { id: "lock", label: "index=wineventlog EventCode=4740 earliest=-24h | stats count by Account_Name, host" },
          { id: "fail", label: "index=wineventlog EventCode=4625 earliest=-24h | stats count by host" },
          { id: "created", label: "index=wineventlog EventCode=4720 earliest=-24h | table _time, host" },
          { id: "everything", label: "index=* | head 1000" },
        ],
        answer: "lock",
        explanation:
          "Lesson 4: 4740 is the account lockout event. Narrow by index and time range first and count by account and host. 4625 is a failed sign-in, 4720 is a created account, and searching every index for no particular event is slow and noisy.",
      },
      {
        id: "retention",
        kind: "multi",
        lesson: 5,
        prompt: "Pick the changes that deliver 90-day retention without losing evidence.",
        options: [
          { id: "size", label: "Raise the local Security log size, for example to 1 GB with wevtutil sl Security /ms:1073741824, by Group Policy." },
          { id: "index", label: "Keep authentication events in their own index with 90 days of searchable retention." },
          { id: "delete", label: "Limit who can delete from the central store and keep a record when it happens." },
          { id: "test", label: "Search for events from 80 days ago now and then, to prove old data can still be found." },
          { id: "same", label: "Keep everything, including debug logs, for the same 90 days." },
          { id: "default", label: "Keep the default local log size, because the central copy is enough." },
        ],
        answer: ["size", "index", "delete", "test"],
        explanation:
          "Lesson 5: a 20 MB Security log wraps in hours, so raise it for the events that have not yet left the machine; give data with a retention need its own index; protect integrity by limiting deletion; and test that old data can actually be searched. One period for everything wastes storage.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "storage-troubleshooting",
    slug: "rescue-a-failing-data-volume",
    ticket: {
      id: "INC-2081",
      title: "Rescue a Failing Data Volume",
      priority: "Critical",
      from: "Omar Haddad, Finance Lead",
      request:
        "The Finance data volume on FS02 is almost full and Windows keeps logging disk errors. Some spreadsheets are slow to open. Protect the data first, then fix the volume and tell me what happens to the failing disk.",
      requirements: [
        "Use the evidence on this page: Omar's note, the disk and volume status, and the last backup report.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Omar's note",
        kind: "email",
        body:
          "Subject: Finance share\n\nThe Finance volume on FS02 keeps getting slower and a few files will not open. Month-end close is on Thursday. Whatever you do, do not lose the ledgers.\n\nOmar",
      },
      {
        id: "status",
        title: "Disk and volume status on FS02",
        kind: "log",
        body:
          "PS> Get-PhysicalDisk | Format-Table FriendlyName, HealthStatus, OperationalStatus\nFriendlyName  HealthStatus OperationalStatus\nPhysicalDisk1 Healthy      OK\nPhysicalDisk2 Warning      OK\nPhysicalDisk3 Healthy      OK\n\nPS> Get-VirtualDisk | Format-Table FriendlyName, ResiliencySettingName, HealthStatus\nFriendlyName ResiliencySettingName HealthStatus\nFinance      Parity                Healthy\n\nPS> Get-Volume -DriveLetter D\nSize 2 TB   SizeRemaining 120 GB   (94% used)\nHealthStatus: Healthy   FileSystem: NTFS\n\nPS> Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='disk'} -MaxEvents 4\n07:12  Id 153  The IO operation at logical block address was retried.\n06:58  Id 153  The IO operation at logical block address was retried.\n06:40  Id   7  The device, \\Device\\Harddisk2\\DR2, has a bad block.\n06:31  Id 153  The IO operation at logical block address was retried.\n\nPS> Get-Counter '\\PhysicalDisk(*)\\Avg. Disk sec/Read','\\PhysicalDisk(*)\\Current Disk Queue Length'\nPhysicalDisk(2)  Avg. Disk sec/Read 0.185    Queue 14\nPhysicalDisk(1)  Avg. Disk sec/Read 0.008    Queue 1",
      },
      {
        id: "backup",
        title: "Last backup report for FS02",
        kind: "note",
        body:
          "Job: Finance volume nightly\nLast success: 9 days ago\nLast 8 nights: Failed (volume could not be snapshotted)\nLargest folders on D:\n  D:\\Finance\\Ledgers  310 GB\n  D:\\Finance\\Exports  640 GB, mostly files older than 3 years, no owner listed\n  D:\\Logs\\Import      280 GB, a log with no rotation",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 5,
        prompt: "The last good backup is 9 days old and month-end is Thursday. What do you do first?",
        options: [
          { id: "copy", label: "Stop new writes to the failing disk where possible and copy D:\\Finance\\Ledgers to a healthy disk, with a low retry count, before any repair." },
          { id: "chkdsk", label: "Run chkdsk /r on D: right away to fix the errors." },
          { id: "reboot", label: "Reboot FS02 and see if the errors go away." },
          { id: "delete", label: "Delete the Exports folder to make room, then think about the disk." },
        ],
        answer: "copy",
        explanation:
          "Lesson 5: do no harm. A backup is 9 days stale, so protect the data before any repair: stop writing, work from a copy on a healthy disk, and use few retries so a failing disk does not stall. A repair or a heavy scan can change or destroy the data you want to keep.",
      },
      {
        id: "health",
        kind: "table",
        lesson: 1,
        prompt: "Read the disk evidence. What does each item tell you?",
        columns: ["Meaning"],
        rows: [
          { id: "disk2", label: "PhysicalDisk2 HealthStatus: Warning, with Disk events 7 and 153 repeating", cells: [{ id: "disk2-c", column: "Meaning" }] },
          { id: "vdisk", label: "Finance virtual disk (Parity): Healthy", cells: [{ id: "vdisk-c", column: "Meaning" }] },
          { id: "lat", label: "PhysicalDisk(2) read latency 185 ms, queue 14", cells: [{ id: "lat-c", column: "Meaning" }] },
        ],
        options: [
          { id: "failing", label: "A disk that is failing and retrying: replace it, do not repair it" },
          { id: "protected", label: "The data is still protected by the resiliency, but a second failure could lose it" },
          { id: "slow", label: "The disk is the bottleneck: requests wait because of retries" },
          { id: "fine", label: "Nothing to worry about" },
        ],
        answer: { "disk2-c": "failing", "vdisk-c": "protected", "lat-c": "slow" },
        explanation:
          "Lesson 1 and 4: repeating bad block and retry events with a Warning disk mean it is failing, and parity keeps the data available for now but gives you no spare failure. Latency in the hundreds of milliseconds and a long queue on one disk show it is the bottleneck.",
      },
      {
        id: "capacity",
        kind: "multi",
        lesson: 2,
        prompt: "The volume is 94% used. Pick the safe ways to get below 80%.",
        options: [
          { id: "rotate", label: "Rotate and compress or archive the 280 GB import log, and fix the missing rotation." },
          { id: "owner", label: "Find who owns the old Exports files, then archive or remove them with their approval." },
          { id: "alert", label: "Add disk-space alerts at 80 and 90 percent." },
          { id: "winsxs", label: "Delete files from C:\\Windows\\WinSxS by hand to make space." },
          { id: "ledgers", label: "Delete the oldest Ledgers folders, since nobody has asked about them." },
        ],
        answer: ["rotate", "owner", "alert"],
        explanation:
          "Lesson 2: fix the cause (a log with no rotation), never delete data without its owner, and alert early enough to react. WinSxS is cleaned with DISM, not by hand, and it is on the system drive, not this volume.",
      },
      {
        id: "chkdsk-r",
        kind: "single",
        lesson: 3,
        prompt:
          "A colleague says: run chkdsk /r to check for bad sectors and fix everything in one go. What do you answer?",
        options: [
          { id: "no", label: "Not yet: /r reads the whole disk and would stress one that is failing. Copy the data first, then scan read-only with Repair-Volume -Scan." },
          { id: "yes", label: "Yes, /r is the most thorough, so run it now." },
          { id: "clean", label: "A clean chkdsk result would prove the disk is healthy, so run it and stop worrying." },
          { id: "dont", label: "Never run chkdsk on a server." },
        ],
        answer: "no",
        explanation:
          "Lesson 3: chkdsk /r on a failing disk adds heavy read load and can finish it off, and a repair can delete or move damaged files. Scan read-only first, repair only with a backup, and remember that a clean result does not prove the disk itself is healthy.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the safe repair of the file system in order.",
        items: [
          { id: "repair", label: "Repair in a maintenance window with Repair-Volume -DriveLetter D -OfflineScanAndFix" },
          { id: "review", label: "Read the result in the Application log and check for repeated corruption" },
          { id: "scan", label: "Scan read-only with Repair-Volume -DriveLetter D -Scan" },
          { id: "backup", label: "Confirm the copy of the data is complete and opens" },
        ],
        answer: ["backup", "scan", "repair", "review"],
        explanation:
          "Lesson 3: back up before a repair, scan read-only to see what is wrong, repair only if the scan finds problems, then read the result. If corruption keeps coming back, suspect the disk, controller or driver, not the file system.",
      },
      {
        id: "replace",
        kind: "single",
        lesson: 1,
        prompt: "How do you replace PhysicalDisk2 in the Storage Spaces pool?",
        options: [
          { id: "pool", label: "Add a new disk to the pool, set the failing one to Retired, then watch Get-StorageJob until the repair finishes." },
          { id: "pull", label: "Pull the disk out of the server and see what happens." },
          { id: "rebuild", label: "Rebuild the parity set on the same old disks." },
          { id: "smart", label: "Leave it, because SMART shows no warning." },
        ],
        answer: "pool",
        explanation:
          "Lesson 1: replace a failing drive, do not repair it, and do it with the data protected. Add the new disk, retire the failed one with Set-PhysicalDisk, and check the repair job. SMART is not proof of health: drives fail with no warning.",
      },
      {
        id: "recover",
        kind: "multi",
        lesson: 5,
        prompt: "A few files will not open. Pick the safe recovery steps.",
        options: [
          { id: "versions", label: "Check Previous Versions and shadow copies, and the Recycle Bin, before anything more drastic." },
          { id: "robocopy", label: "Copy from D: to a healthy disk with robocopy /R:1 /W:1 and a log file, then read the log for failures." },
          { id: "verify", label: "Open the recovered files and confirm they are complete before declaring success." },
          { id: "install", label: "Install a recovery tool onto D: so it can see the volume." },
          { id: "heroic", label: "Run a repair first, to see which files come back." },
        ],
        answer: ["versions", "robocopy", "verify"],
        explanation:
          "Lesson 5: try the easy sources first, copy with a low retry count so a bad disk does not stall, and verify what you recovered. Never install software onto the disk you are recovering, and do not repair first, because a repair may change the data.",
      },
      {
        id: "perf",
        kind: "single",
        lesson: 4,
        prompt:
          "Omar asks to buy faster disks because the volume is slow. The counters show 185 ms read latency on one disk and 8 ms on the others. What is the right answer?",
        options: [
          { id: "cause", label: "Not yet: the slowness is on one failing disk that is retrying reads. Fix that and compare with the baseline before buying hardware." },
          { id: "buy", label: "Yes: slow storage always means the disks are too slow." },
          { id: "throughput", label: "Look only at throughput, because latency does not matter to users." },
          { id: "bench", label: "Run a benchmark on the volume during Wednesday's working day to prove it." },
        ],
        answer: "cause",
        explanation:
          "Lesson 4: users feel latency, and a drive that retries is slow before it fails. Find where the time goes before adding hardware, compare against a baseline, and never run a synthetic benchmark on a busy production volume.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "asset-management",
    slug: "build-an-asset-inventory",
    ticket: {
      id: "REQ-2086",
      title: "Build an Asset Inventory",
      priority: "Normal",
      from: "Priya Raman, IT Director",
      request:
        "Nobody knows exactly what we own. Build the inventory from what is really on the network, check what we have installed against what we have paid for, record the key systems with their owners and dependencies, and tell finance what is due for replacement.",
      requirements: [
        "Use the evidence on this page: the purchase list against discovery, the license position and the replacement query.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "hw",
        title: "Purchase list against discovery",
        kind: "table",
        body:
          "Device | In purchase records | Seen on the network\nLT-0412 | Yes | Yes\nLT-0377 | Yes | No (not seen for 4 months, user on long leave)\nSRV-OLD2 | No | Yes (computer account in AD, answers ping)\nPRN-FLOOR2 | Yes | Yes (not in the AD list; found through DHCP leases)\nVM-TEST9 | No | Yes (virtual machine on HV02)",
      },
      {
        id: "lic",
        title: "License position (from invoices and discovery)",
        kind: "table",
        body:
          "Product | Owned | Installed or assigned\nVisio Plan 2 | 25 | 31\nAdobe Acrobat | 100 | 72\nWindows Server (cores) | 16 | 24\nMicrosoft 365 E3 | 120 | 131 (9 assigned to disabled accounts)",
      },
      {
        id: "cmdb",
        title: "Draft CMDB record and software query",
        kind: "log",
        body:
          "CI:        SQL01\nType:      Server (virtual machine)\nOwner:     (blank)\nRuns on:   (blank)\nSupports:  (blank)\nStatus:    In use\n\nPS> Get-CimInstance Win32_Product | Select Name, Version\n(takes 11 minutes on one laptop; the event log shows Windows Installer consistency checks starting for several installed programs)",
      },
    ],
    parts: [
      {
        id: "hardware",
        kind: "multi",
        lesson: 1,
        prompt: "Select the right way to build the hardware inventory.",
        options: [
          { id: "a", label: "Combine sources: AD computer accounts, DHCP leases and the purchase records, then investigate the differences." },
          { id: "b", label: "Record a stable unique identifier such as the asset tag or serial number for each device, not just the hostname." },
          { id: "c", label: "Include virtual machines, printers and network devices in scope." },
          { id: "d", label: "Schedule the collection and compare each run with the previous one." },
          { id: "e", label: "Use the AD computer list alone, since it is the one source everyone trusts." },
          { id: "f", label: "Collect once for the project and file the spreadsheet." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 1: use several sources because each misses things (the printer was only found through DHCP), identify devices by something that does not change, bring virtual and network devices into scope and keep collecting. A single source or a one-off project goes stale quickly.",
      },
      {
        id: "differences",
        kind: "table",
        lesson: 1,
        prompt: "Decide what to do about each difference between the purchase list and discovery.",
        columns: ["Action"],
        rows: [
          { id: "lt377", label: "LT-0377: bought, not seen for 4 months", cells: [{ id: "lt377-a", column: "Action" }] },
          { id: "old2", label: "SRV-OLD2: not bought, answers on the network", cells: [{ id: "old2-a", column: "Action" }] },
          { id: "vm9", label: "VM-TEST9: not bought, virtual machine on HV02", cells: [{ id: "vm9-a", column: "Action" }] },
        ],
        options: [
          { id: "ask", label: "Ask the owner or user, and record the status; remove nothing yet" },
          { id: "find", label: "Find who owns it and whether it is authorised; add it to the inventory either way" },
          { id: "record", label: "Add it as a virtual asset with an owner, since virtual machines are assets too" },
          { id: "delete", label: "Delete the record and the AD account today, since it is probably gone" },
        ],
        answer: { "lt377-a": "ask", "old2-a": "find", "vm9-a": "record" },
        explanation:
          "Lesson 1: differences between purchase records and discovery are the interesting part. Check with owners before removing anything stale, track unknown devices to an owner whether they are authorised or not, and treat virtual machines as assets.",
      },
      {
        id: "software",
        kind: "single",
        lesson: 2,
        prompt: "Why did the software query take 11 minutes, and what should the inventory use instead?",
        options: [
          { id: "a", label: "Win32_Product is slow and can trigger Windows Installer consistency checks that repair or reconfigure applications; read the 64-bit and 32-bit Uninstall registry keys instead." },
          { id: "b", label: "The laptop is old; Win32_Product is the supported way, so leave it running on every machine." },
          { id: "c", label: "Only the 64-bit Uninstall key is needed, because 32-bit programs are always listed there too." },
          { id: "d", label: "Browser extensions and portable apps are always included, so no further checks are needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: avoid Win32_Product because querying it can start consistency checks that repair applications. Read both Uninstall keys (including WOW6432Node) and note the gaps, such as portable apps, instead of claiming they are covered.",
      },
      {
        id: "licenses",
        kind: "table",
        lesson: 3,
        prompt: "Read the license position and decide what each line needs.",
        columns: ["Finding"],
        rows: [
          { id: "visio", label: "Visio Plan 2: owned 25, installed 31", cells: [{ id: "visio-f", column: "Finding" }] },
          { id: "acro", label: "Adobe Acrobat: owned 100, installed 72", cells: [{ id: "acro-f", column: "Finding" }] },
          { id: "win", label: "Windows Server: owned 16 cores, 24 cores in use", cells: [{ id: "win-f", column: "Finding" }] },
          { id: "m365", label: "Microsoft 365 E3: 9 licenses assigned to disabled accounts", cells: [{ id: "m365-f", column: "Finding" }] },
        ],
        options: [
          { id: "short", label: "Shortfall: report to the budget owner, then buy more, remove installs or switch product" },
          { id: "shelf", label: "Unused licenses (shelfware): review and reduce at renewal" },
          { id: "check", label: "Shortfall to confirm: licensing rules for cores and CALs change, so check with the vendor or a specialist" },
          { id: "reclaim", label: "Waste: reclaim the licenses from leavers" },
          { id: "fine", label: "No action: spare licenses are never worth looking at" },
        ],
        answer: { "visio-f": "short", "acro-f": "shelf", "win-f": "check", "m365-f": "reclaim" },
        explanation:
          "Lesson 3: compare entitlements to consumption in both directions. A shortfall is a compliance risk that goes to the budget owner, spare licenses are wasted money, server core and CAL rules should be confirmed rather than guessed, and subscription licenses on disabled accounts should be reclaimed.",
      },
      {
        id: "cmdb",
        kind: "multi",
        lesson: 4,
        prompt: "The SQL01 record is incomplete. Select what a useful CMDB record and process needs.",
        options: [
          { id: "a", label: "An owner, a status, a location and a criticality on every configuration item." },
          { id: "b", label: "Relationships, such as SQL01 runs on HV02 and supports the payroll application, so the impact of taking HV02 down can be seen." },
          { id: "c", label: "Automatic discovery for the technical fields and people for ownership and business context." },
          { id: "d", label: "Regular reconciliation of the CMDB against discovery, and one source of truth for each field." },
          { id: "e", label: "Record every item in the company before saving the first record, so nothing is missed." },
          { id: "f", label: "Update the CMDB at project launch and leave it until the next project." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: a CMDB records items and their relationships, with owners, and stays accurate through discovery and reconciliation. Start with the services that matter most and widen; never leave items ownerless or the records frozen at launch.",
      },
      {
        id: "retire",
        kind: "order",
        lesson: 5,
        prompt: "Put the retirement of a replaced laptop in order.",
        items: [
          { id: "dispose", label: "Dispose through an approved vendor and file the certificate" },
          { id: "wipe", label: "Wipe or destroy the storage and record the method and date" },
          { id: "confirm", label: "Confirm the replacement is deployed and the user's data is migrated" },
          { id: "status", label: "Set the CMDB status to Retired and keep the record for audit" },
          { id: "remove", label: "Remove it from AD, monitoring, backup and patching tools" },
        ],
        answer: ["confirm", "remove", "wipe", "status", "dispose"],
        explanation:
          "Lesson 5: confirm the replacement first, remove the device from management tools so retired machines do not linger, sanitise the data before it leaves, update the status without deleting the record and dispose through an approved vendor with proof.",
      },
    ],
  },
  {
    path: "windows-administration",
    module: "enterprise-migrations",
    slug: "migrate-a-file-server",
    ticket: {
      id: "CHG-2089",
      title: "Migrate a File Server",
      priority: "High",
      from: "Priya Raman, IT Director",
      request:
        "Move the Finance file server FS01 to new hardware (FS02) this weekend with no lost files or permissions. Plan the migration, move the data and permissions, switch the DFS target, and have a rollback and a verification checklist ready. Finance closes the month on Monday.",
      requirements: [
        "Use the evidence on this page: the discovery notes, the draft copy command and the verification output.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "discovery",
        title: "Discovery notes for FS01",
        kind: "note",
        body:
          "FS01: Windows Server 2016, 3.2 TB in D:\\Finance, 14 shares, NTFS permissions set by department groups, mapped to users by Group Policy as \\\\corp.example.com\\Shares (DFS namespace, one folder target: FS01). A payroll export script on APP01 uses the hard-coded path \\\\FS01\\Finance\\Export. A nightly backup job and a monitoring check both name FS01. The FS01 hardware is five years old and out of warranty.\nThe Finance manager wants the move done over the weekend and asks that nothing changes for users on Monday.",
      },
      {
        id: "cmd",
        title: "Draft final-sync command from a colleague",
        kind: "log",
        body:
          "robocopy D:\\Finance \\\\FS01\\Finance /MIR /COPY:D /R:1 /W:1\n\nNote from colleague: \"Run it Saturday night from FS02. I have not tested it. Users can keep working while it runs.\"",
      },
      {
        id: "verify",
        title: "Verification output after the final sync",
        kind: "log",
        body:
          "Size of \\\\FS01\\Finance : 3,412,880,115,200 bytes\nSize of \\\\FS02\\Finance : 3,412,880,115,200 bytes\n\nicacls \\\\FS01\\Finance\\Reports\n  CORP\\Finance-RW:(OI)(CI)(M)\n  CORP\\Finance-RO:(OI)(CI)(R)\n\nicacls \\\\FS02\\Finance\\Reports\n  CORP\\Administrators:(OI)(CI)(F)\n  CORP\\Domain Users:(OI)(CI)(R)",
      },
    ],
    parts: [
      {
        id: "plan",
        kind: "multi",
        lesson: 1,
        prompt: "Select what the migration plan should contain.",
        options: [
          { id: "a", label: "Scope and success criteria: all data and permissions on FS02, shares at the same names, no data loss." },
          { id: "b", label: "A side-by-side strategy with FS01 left intact and read-only for a retention period." },
          { id: "c", label: "A pilot with the IT team's shares, a change freeze and a cutover window agreed with Finance." },
          { id: "d", label: "A communications plan, and the dependencies found in discovery: the hard-coded payroll script path, the backup job and the monitoring check." },
          { id: "e", label: "Start copying now and agree the scope afterwards, since the weekend is close." },
          { id: "f", label: "A rollback plan only if something goes wrong, written during the outage." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 1: agree the scope and success criteria first, choose a side-by-side strategy so the old server stays intact, pilot, freeze and communicate, and find dependencies such as hard-coded server names in discovery. The rollback plan is written and tested before the window, not during it.",
      },
      {
        id: "strategy",
        kind: "single",
        lesson: 2,
        prompt: "Which approach fits moving FS01 (Windows Server 2016, five-year-old hardware) to FS02?",
        options: [
          { id: "a", label: "Migrate side by side to the new server, for example with Storage Migration Service or a robocopy plan, leaving FS01 unchanged so you can roll back." },
          { id: "b", label: "Run an in-place upgrade on FS01 over the weekend; a snapshot taken first is the backup." },
          { id: "c", label: "Upgrade in place without checking the supported upgrade path, because Setup will refuse anything unsupported." },
          { id: "d", label: "Skip the application vendor and backup checks, since this is only a file server." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a migration to a new server avoids carrying old problems forward and leaves the old server as the rollback. A snapshot is a short-term safety net and never a backup, and a verified backup and compatibility checks come before any upgrade.",
      },
      {
        id: "domain",
        kind: "table",
        lesson: 3,
        prompt: "Before the move, the team checks the identity side. Decide what each check or step is for.",
        columns: ["Purpose"],
        rows: [
          { id: "dcdiag", label: "dcdiag and repadmin /replsummary before the weekend", cells: [{ id: "dcdiag-p", column: "Purpose" }] },
          { id: "level", label: "Raising the domain functional level", cells: [{ id: "level-p", column: "Purpose" }] },
          { id: "trust", label: "Keeping the old domain and its trust until the last wave", cells: [{ id: "trust-p", column: "Purpose" }] },
        ],
        options: [
          { id: "health", label: "Confirm replication is healthy and fix existing errors first" },
          { id: "later", label: "Not part of this weekend: do it only after every domain controller supports it, because it is mostly one-way" },
          { id: "way", label: "Keep a way back until everyone has moved and a clean-up period has passed" },
          { id: "now", label: "Do it as part of the cutover to save a change request" },
        ],
        answer: { "dcdiag-p": "health", "level-p": "later", "trust-p": "way" },
        explanation:
          "Lesson 3: check health with dcdiag and repadmin before and after, treat a functional level raise as a deliberate one-way step, and keep the old domain and trust until the last wave and the clean-up period.",
      },
      {
        id: "app",
        kind: "multi",
        lesson: 4,
        prompt: "The payroll script on APP01 uses \\\\FS01\\Finance\\Export. Select the right way to handle it.",
        options: [
          { id: "a", label: "Treat it as a dependency found in discovery: ask the application owner and test it as part of user acceptance testing." },
          { id: "b", label: "Use a DNS alias (CNAME) or the DFS name, so clients are not tied to a server name, and update the script's path." },
          { id: "c", label: "Re-create what the script needs on the new server: the share permissions, any scheduled job and the service account." },
          { id: "d", label: "Run the script against FS02 in the test before cutover, with the application owner confirming the output." },
          { id: "e", label: "Assume it is just a file copy and find out on Monday morning if it breaks." },
          { id: "f", label: "Leave the hard-coded name and keep FS01 running forever." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: applications rarely write down what they need. Find the dependency, remove the hard-coded server name with an alias, rebuild the supporting parts and test with the owner before cutover, rather than discovering it on Monday.",
      },
      {
        id: "cutover",
        kind: "order",
        lesson: 5,
        prompt: "Put the cutover weekend in order.",
        items: [
          { id: "verify", label: "Verify file counts and sizes, sample permissions, shares, backups and monitoring, and have a Finance user confirm" },
          { id: "switch", label: "Switch the DFS folder target to FS02 and take the FS01 target offline" },
          { id: "preseed", label: "Pre-seed the data to FS02 with robocopy before the window and lower the DNS TTL a day ahead" },
          { id: "readonly", label: "Make FS01 read-only so nothing changes after the final copy" },
          { id: "final", label: "Run the final incremental robocopy pass from FS01 to FS02 with permissions kept" },
          { id: "gonogo", label: "Hold the go/no-go decision; roll back if verification failed, fix forward after it" },
        ],
        answer: ["preseed", "readonly", "final", "switch", "verify", "gonogo"],
        explanation:
          "Lesson 5: do as much as possible before the window, stop changes to the source, run the final sync, switch users, verify and decide at the planned go/no-go point. Keep FS01 intact for the retention period before decommissioning it.",
      },
      {
        id: "copy",
        kind: "multi",
        lesson: 5,
        prompt: "Select the problems with the draft final-sync command and the verification output.",
        options: [
          { id: "a", label: "The source and destination are reversed: with /MIR it would mirror the empty or older FS02 copy over the live FS01 data." },
          { id: "b", label: "/COPY:D copies only data, so permissions and ownership would be lost; the lesson's /COPYALL and /DCOPY:DAT keep them." },
          { id: "c", label: "Users can keep writing while it runs, so changes after the final copy would be missed; FS01 should be read-only first." },
          { id: "d", label: "The sizes match but the permissions on FS02 do not match FS01, so the sizes alone do not prove success." },
          { id: "e", label: "robocopy cannot copy NTFS permissions at all, so the whole approach must change." },
          { id: "f", label: "The command was not tested, which is fine because /MIR is harmless." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: reversed /MIR is a classic disaster because it deletes at the destination, /COPYALL keeps permissions, the old server must be read-only after the final sync and verification must compare permissions as well as sizes. Test the command on a test folder first.",
      },
      {
        id: "consolidate",
        kind: "table",
        lesson: 6,
        prompt: "After the merger, Fabrikam's Microsoft 365 tenant will join the company's. Match each item to the right approach.",
        columns: ["Approach"],
        rows: [
          { id: "ident", label: "Each Fabrikam user needs exactly one matching identity", cells: [{ id: "ident-a", column: "Approach" }] },
          { id: "mail", label: "Users in both tenants must see each other and mail must reach moved mailboxes", cells: [{ id: "mail-a", column: "Approach" }] },
          { id: "old", label: "The source tenant is still needed for retention duties", cells: [{ id: "old-a", column: "Approach" }] },
        ],
        options: [
          { id: "map", label: "Identity mapping, with naming and UPN rules agreed early" },
          { id: "coexist", label: "Coexistence and mail routing, tested before each wave" },
          { id: "keep", label: "Keep the source live until the last wave and retention is met" },
          { id: "close", label: "Close the source tenant at the end of the first wave" },
        ],
        answer: { "ident-a": "map", "mail-a": "coexist", "old-a": "keep" },
        explanation:
          "Lesson 6: identity mapping is the heart of a consolidation, coexistence keeps mail and calendars working during the waves, and the source stays live until the last wave and its data and retention duties are met.",
      },
    ],
  },
];

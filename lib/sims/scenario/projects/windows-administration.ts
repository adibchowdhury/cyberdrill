import type { ScenarioProject } from "../types";

/** Scenario labs of the windows-administration path. */
export const scenarioProjects: ScenarioProject[] = [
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
];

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
];

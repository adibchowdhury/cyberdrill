# Module 40: MITRE ATT&CK for Defenders

Security teams need a shared way to say what an attacker did. **MITRE ATT&CK** is a public knowledge base of attacker behaviour, built from real incidents and reports and maintained by the MITRE Corporation. It gives defenders a common vocabulary, a way to check which behaviours their detections cover, and a way to plan what to improve next. This module covers how ATT&CK is organised, how techniques link to the data you need to see them, how to map detections to techniques, how to show coverage in the ATT&CK Navigator, and how to prioritise gaps and test them with a purple team. It is a defensive framework: use it to decide what to detect, not as a guide to attack systems you do not own.

## Lesson 1: How ATT&CK is organised

ATT&CK describes what attackers do, in a structure you can search.

### Key ideas
- ATT&CK stands for Adversarial Tactics, Techniques, and Common Knowledge. It is free to use at attack.mitre.org.
- **Tactics** are the attacker's goals at each stage, the "why". Examples are Initial Access, Execution, Persistence, Privilege Escalation, Credential Access, Lateral Movement, Command and Control and Exfiltration. The Enterprise matrix currently has 14 tactics, from Reconnaissance through to Impact. The set is updated from time to time, so check the current version.
- **Techniques** are the ways an attacker achieves a tactic, the "how". Each has an ID that starts with `T`, for example T1110 Brute Force and T1059 Command and Scripting Interpreter.
- **Sub-techniques** are more specific variants and add a suffix, such as T1059.001 PowerShell and T1110.003 Password Spraying.
- The **matrix** lays tactics out as columns, left to right in roughly the order of an attack (the module 2 attack lifecycle), with the techniques listed under each column. The same technique can appear under more than one tactic.
- There are separate matrices for **Enterprise** (Windows, macOS, Linux, cloud, network and containers), **Mobile** and **ICS** (industrial control systems). This module uses Enterprise.
- Beyond techniques, ATT&CK also tracks **groups** (named sets of activity), **software** (malware and tools), and **mitigations** (defensive measures).
- ATT&CK is **not** a checklist of everything that can go wrong, and it is not a score. It describes behaviour that has been observed.

### In practice
- Look up a technique page. T1110 Brute Force lists its sub-techniques, the platforms it applies to, groups and software known to use it, recommended mitigations, and how to detect it.
- Use the tactic as the question "what is the attacker trying to do here?" and the technique as the answer. If an alert says "many failed logons followed by a success", it is Credential Access, technique Brute Force.
- Use ATT&CK vocabulary in tickets and reports so other teams understand them without a long explanation.

### Common mistakes
- Treating tactics and techniques as the same thing. A tactic is a goal; a technique is a method.
- Using a memorised ID without checking it on the site, because IDs and names are revised between versions.
- Thinking a technique name proves an attack. Administrators use PowerShell too, so a technique is a behaviour to examine, not a verdict.

### Key terms
- **Tactic**: the attacker's goal at one stage, such as Persistence.
- **Technique**: a method for reaching a tactic, with a `T` number.
- **Sub-technique**: a more specific version of a technique.
- **Matrix**: the table of tactics and techniques.

## Lesson 2: Techniques, sub-techniques and data sources

A technique page is also a guide to which logs you need.

### Key ideas
- Each technique page includes **detection** guidance. Older versions list **data sources** and **data components**: the kinds of telemetry that show the behaviour. Examples are Process: Process Creation, Command: Command Execution, Logon Session: Logon Session Creation, Network Traffic: Network Connection Creation and File: File Modification. Recent versions also describe detection in terms of analytics built from those components. Open the current page for the exact wording.
- This links ATT&CK to your logging work: a data component is only useful if something collects it. Windows Security events (module 31), Sysmon and auditd (module 19) and network logs (module 26) are common sources.
- **Procedures** are the specific ways a named group or tool uses a technique. They matter because one technique can look very different in the logs depending on the tool.
- **Mitigations** show preventive controls for a technique, such as multi-factor authentication or application control. Not everything has to be solved by detection.
- Sub-techniques differ in what you need to see. T1110.001 Password Guessing and T1110.003 Password Spraying both show as failed logons, but you count them differently (module 36).
- Check each technique's **platforms**. A Windows registry technique is irrelevant to a Linux-only estate.

### In practice
- Take T1053.005 Scheduled Task, used for persistence and execution. Read its page, note the data components, and ask: do we collect Windows Security event 4698 (a scheduled task was created) and process creation events? If not, there is a logging gap before there is a detection gap.
- Keep a short table of the techniques you care about, with the data you need for each and whether you have it:

```text
Technique              Data needed                  Collected?
T1110 Brute Force      Security 4625/4624           Yes
T1059.001 PowerShell   Process creation, script     Partly (no script block logs)
                       block logging
T1053.005 Sched. Task  Security 4698, Sysmon 1      No
```

### Common mistakes
- Writing detections for techniques whose data you do not collect.
- Reading only the title of a technique and skipping the detection and mitigation sections.
- Ignoring platform: copying a Windows detection for a Linux server.

### Key terms
- **Data source / data component**: a type of telemetry that can show a technique.
- **Procedure**: the specific way a tool or group performs a technique.
- **Mitigation**: a control that prevents or reduces a technique.

## Lesson 3: Mapping detections to techniques

Mapping connects your rules and alerts to the shared vocabulary.

### Key ideas
- To **map** a detection, decide which behaviour it observes, then find the technique or sub-technique that best describes it. Record the technique ID in the rule's documentation (the Sigma `tags` field supports ATT&CK tags such as `attack.t1110`).
- One rule can map to several techniques, and one technique usually needs several rules, because attackers have many ways to do the same thing.
- **Coverage is not binary.** A rule that catches one procedure does not cover the whole technique. Rate coverage honestly: none, partial or good, with a note on what is missing.
- Mapping an **alert** to ATT&CK during triage (module 42) helps an analyst see where in the attack lifecycle they are and what is likely to come next.
- Map the **behaviour**, not the tool name. A rule matching one malware file name maps to very little; a rule on "a process reads memory of the Windows credential process" maps to credential dumping.
- Mappings drift. Techniques are renamed and split between ATT&CK versions, so note the version you used.

### In practice
- Build an inventory of existing detections with these columns: rule name, data source, technique ID, coverage level, owner, last tested.
- Example Sigma tags for a password-guessing rule:

```yaml
tags:
  - attack.credential-access
  - attack.t1110.001
```

- Be critical in review. If a rule is mapped to a technique but has never been tested, mark it "untested" rather than "good".

### Common mistakes
- Mapping a rule to every technique it might loosely relate to, which inflates coverage.
- Counting a technique as covered because a vendor product claims to cover it, without evidence from your own environment.
- Leaving the inventory in someone's head instead of a shared document.

### Key terms
- **Mapping**: linking a rule, alert or incident to ATT&CK techniques.
- **Coverage**: how much of a technique your detections would actually catch.
- **Rule inventory**: a maintained list of detections with their technique and status.

## Lesson 4: Using ATT&CK Navigator to show coverage

A picture of the matrix makes gaps obvious to people who will never read a rule.

### Key ideas
- **ATT&CK Navigator** is a free, open-source web tool from MITRE that shows the matrix and lets you colour and annotate techniques. You can run it from MITRE's hosted page or host a copy yourself, which keeps your coverage data inside your organisation.
- A Navigator file is a **layer**: a JSON file that stores the scores, colours, comments and the ATT&CK version. Layers can be saved, shared and compared.
- Typical layers: **detection coverage** (what you can see), **mitigation coverage** (what you can prevent), and **threat** (the techniques used by a group or campaign from a report in module 38).
- Combine layers to ask useful questions. A threat layer for a group that targets your sector, overlaid on your detection layer, shows which of its techniques you would miss.
- Use a simple colour scale with a legend, for example 0 none, 1 partial, 2 good. Avoid too many colours, and never rely on colour alone: add scores and comments.
- A heat-map is a **summary**, not proof. Every coloured cell should trace back to a rule that exists and was tested.

### In practice
- Make a layer from your inventory: score each technique, add a comment naming the rule, and save the JSON file alongside the inventory.
- A layer file is plain JSON, so it can be generated from a spreadsheet. A tiny fragment looks like this:

```json
{
  "name": "Detection coverage",
  "domain": "enterprise-attack",
  "techniques": [
    { "techniqueID": "T1110", "score": 2, "comment": "Rule: repeated failed logons" },
    { "techniqueID": "T1053.005", "score": 0, "comment": "No task-creation logging" }
  ]
}
```

- Present it with the question leaders actually ask: "If this group attacked us, where would we be blind?" Show the overlay, then the three gaps you recommend closing.

### Common mistakes
- Colouring a whole matrix green because a product is installed.
- Publishing a detailed coverage map outside the organisation. It tells an attacker exactly where you are blind.
- Making a map once and never updating it.

### Key terms
- **ATT&CK Navigator**: a tool for viewing, scoring and comparing sets of techniques.
- **Layer**: a saved Navigator file of scores, colours and comments.
- **Overlay**: combining layers, such as threat techniques over your detection coverage.

## Lesson 5: Prioritising gaps and testing with purple teaming

A map full of gaps is only a start; you must choose which to close and prove that the fixes work.

### Key ideas
- You cannot cover everything at once. Prioritise by **likelihood** (is this technique used by threats that target us?), **impact** (what could it lead to?), **feasibility** (do we already collect the data?) and **cost** (how much work is it?).
- Cheap, high-value gaps come first: techniques common in many intrusions, such as phishing delivery, credential abuse and persistence through scheduled tasks or services, where you already have the logs.
- A detection that has never fired may not work. **Testing** shows whether it does.
- **Purple teaming** is a joint exercise in which the people who simulate attacker behaviour (the red team) and the defenders (the blue team) work together, step by step, to see which behaviours are detected, which are missed and why. The aim is learning and improved detections, not winning.
- Safe test libraries exist. **Atomic Red Team** is an open-source collection of small tests mapped to ATT&CK techniques, and **MITRE Caldera** is an open-source platform for automating adversary emulation. Both are meant for authorised use.
- Only test on systems you own or have written permission to test, in a scope agreed in advance, and ideally a lab or a controlled set of hosts. Tell the people who monitor the systems.
- After each test, record the result: detected, logged but not alerted, or not seen. Fix the gap, then run the test again.

### In practice
- Choose three gaps, and for each write down: the technique, why it matters, the data needed, the proposed rule, the owner and a test.
- Run a purple-team step like this: agree a technique and a safe test; the red side runs it; the blue side checks whether the alert fired and how long it took; both record what the logs showed; the blue side tunes the rule; the test is repeated.
- Update the Navigator layer after each improvement, with the test date in the comment.

```text
Gap 1: T1053.005 Scheduled Task creation
Why:   used for persistence in many intrusions; we collect no task events
Fix:   enable audit policy for 4698, add rule, route to the SIEM
Test:  create a harmless scheduled task on a lab server; expect an alert in 5 min
Owner: SOC engineer      Re-test date: after rule goes live
```

### Common mistakes
- Running a test on production systems without approval or without telling the monitoring team.
- Counting a technique as covered after one successful test of one procedure.
- Treating purple teaming as a one-off report instead of a repeating cycle.
- Choosing gaps by how interesting the technique is rather than how likely it is to affect you.

### Key terms
- **Gap**: a technique you cannot detect or prevent well enough.
- **Purple team**: red and blue teams working together to improve detection.
- **Adversary emulation**: safely reproducing attacker behaviour to test defences.
- **Atomic Red Team / Caldera**: open-source tools that run small, technique-mapped tests.

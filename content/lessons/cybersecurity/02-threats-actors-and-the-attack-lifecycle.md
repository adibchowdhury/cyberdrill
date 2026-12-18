# Module 2: Threats, Actors and the Attack Lifecycle

Defenders do better when they know who is likely to attack, what they want and how an attack usually unfolds. This module gives you the common threat actors, the stages of an attack, the MITRE ATT&CK knowledge base that defenders use to describe attacker behaviour, the attack types you will see in tickets and alerts, and the indicators that let you spot an attack and interrupt it. Everything here is taught so that you can detect and stop attacks on systems you are responsible for. It is not a guide to attacking anyone else's systems.

## Lesson 1: Who attacks and why: threat actors

A **threat actor** is a person or group that carries out, or could carry out, an attack. Knowing their goals helps you decide which assets they would go after and which defences matter most.

### Key ideas
- **Cybercriminals** want money. Typical activities are ransomware, fraud, selling stolen data and stealing payment details. They are the actors most organisations meet most often.
- **Nation-state actors** work for or on behalf of governments. Their goals include espionage, disruption and gaining long-term access. They tend to be patient and well resourced, and they usually target specific organisations.
- **Hacktivists** are motivated by a cause. They tend to deface websites, leak data or disrupt services to draw attention.
- **Insiders** are employees, contractors or partners who misuse access they already have, on purpose or by accident. You will study them in a later module.
- **Opportunistic attackers** scan widely for any weak system, such as an unpatched server or a reused password, and attack whatever they find.
- Motive, capability and opportunity together describe how likely an actor is to succeed. Most successful attacks use known weaknesses, not rare techniques.
- Threat actors are described with the label that suits them, but the defender's job is the same: protect the assets they want and reduce the weaknesses they use.

### In practice
- When you read a news story or a threat report, ask: who is the actor, what do they want and which of our assets would they want?
- A small accounting firm is more likely to face criminals after payment data and client records than a nation-state. Choose defences to match: backups, patching, multi-factor authentication and staff awareness.

### Common mistakes
- Assuming "we are too small to be a target". Opportunistic attackers do not choose victims by size.
- Assuming every attack is by a highly skilled adversary. Many incidents start with an unpatched system or a stolen password.

### Key terms
- **Threat actor**: a person or group that carries out an attack.
- **Motive**: the reason an actor attacks, such as money, espionage or a cause.
- **Opportunistic attack**: an attack on whatever vulnerable target is found.
- **Insider**: someone with legitimate access who misuses it or whose access is misused.

## Lesson 2: The attack lifecycle and the Cyber Kill Chain

Most attacks are not one event but a sequence of steps. Describing that sequence lets defenders ask at each step: could we have noticed this, and could we have stopped it here?

### Key ideas
- The **Cyber Kill Chain**, published by Lockheed Martin, describes an intrusion in seven stages:
  1. **Reconnaissance**: the attacker researches the target.
  2. **Weaponization**: the attacker prepares a malicious payload.
  3. **Delivery**: the payload reaches the victim, for example by email or a website.
  4. **Exploitation**: a weakness in software or a person is used to run the attacker's code.
  5. **Installation**: the attacker sets up a way to stay on the system.
  6. **Command and control (C2)**: the compromised system contacts the attacker so they can direct it.
  7. **Actions on objectives**: the attacker does what they came for, such as stealing data or encrypting files.
- The model's value for defenders is that **breaking any link stops the attack from completing**. Earlier breaks cost less than later ones.
- Real attacks do not always follow the order exactly, and modern intrusions often loop back, for example moving to a second system and repeating several stages. The Kill Chain is a way to think, not a rulebook.
- The Kill Chain is centred on an attacker getting in from outside. It describes insider threats and some cloud attacks less well, which is one reason ATT&CK (next lesson) is also used.

{{visual:kill-chain-breaks}}

### In practice
- Map your controls to the stages. A mail filter works at Delivery, patching works at Exploitation, application allow-listing works at Installation, and egress filtering and DNS monitoring work at Command and Control.
- Use the model when writing an incident summary: "The phishing email was delivered (stage 3), the user opened the attachment (stage 4), and our endpoint tool blocked the installer (stage 5)."

### Common mistakes
- Treating the stages as a strict checklist. Attackers skip, repeat and reorder steps.
- Putting all your controls at one stage. If the only defence is a mail filter and it fails, nothing else stands in the way.

### Key terms
- **Cyber Kill Chain**: a seven-stage model of an intrusion.
- **Payload**: the malicious code or file an attacker delivers.
- **Command and control (C2)**: the communication channel between a compromised system and the attacker.
- **Actions on objectives**: the stage where the attacker achieves their goal.

## Lesson 3: MITRE ATT&CK tactics and techniques

**MITRE ATT&CK** (Adversarial Tactics, Techniques, and Common Knowledge) is a free, public knowledge base of attacker behaviour, built from real-world observations. Security teams use it as a shared language for describing what attackers do and for checking whether their detections cover it.

### Key ideas
- A **tactic** is the attacker's goal at a point in the attack, the "why". A **technique** is how they achieve it, the "how". Many techniques have **sub-techniques** that describe more specific variations.
- The Enterprise matrix currently lists 14 tactics, roughly in the order an attack tends to use them: Reconnaissance, Resource Development, Initial Access, Execution, Persistence, Privilege Escalation, Defense Evasion, Credential Access, Discovery, Lateral Movement, Collection, Command and Control, Exfiltration and Impact.
- Techniques have IDs that start with **T**. Some examples:
  - **T1566**: Phishing, a technique under Initial Access.
  - **T1059**: Command and Scripting Interpreter, under Execution.
  - **T1078**: Valid Accounts, which can serve several tactics.
  - **T1486**: Data Encrypted for Impact, the technique behind ransomware, under Impact.
- Each technique page lists how it works at a high level, which groups and software have used it, and, importantly for defenders, **mitigations** and **detection** advice.
- ATT&CK matrices cover different environments, such as Enterprise (Windows, macOS, Linux, cloud), Mobile and ICS. The knowledge base is updated regularly, so check attack.mitre.org for the current version.

### In practice
- Tag an alert with the technique it matches. "Multiple failed logons followed by a success" maps to Brute Force (T1110), which gives other analysts one common word for it.
- Use the technique's detection section to decide what to log. If a technique relies on PowerShell, then PowerShell logging is worth enabling.
- Use ATT&CK to find gaps: list the techniques that matter for your actors and mark which ones you can currently detect.

### Common mistakes
- Treating ATT&CK as a list to memorise. Learn the tactics, then look techniques up as needed.
- Believing that covering every technique is possible or required. Prioritise the techniques your likely actors use.
- Confusing tactics and techniques. The tactic is the goal; the technique is the method.

### Key terms
- **MITRE ATT&CK**: a public knowledge base of attacker tactics and techniques.
- **Tactic**: the attacker's goal at a stage ("why").
- **Technique**: a way of achieving that goal ("how").
- **Sub-technique**: a more specific variation of a technique.
- **Mitigation**: a defensive step that reduces a technique's effectiveness.

## Lesson 4: Common attack types seen by defenders

Alerts and tickets fall into a small number of recurring patterns. Recognising the pattern tells you what to check and how to respond.

### Key ideas
- **Phishing** uses fake messages, usually email, to trick users into giving up credentials or opening something harmful. Variants include spear phishing (aimed at a person) and business email compromise (impersonating an executive or supplier to redirect payments).
- **Malware** is software designed to cause harm. Common kinds are viruses, worms, trojans, spyware and **ransomware**, which encrypts data and demands payment. Modern ransomware groups also steal data first and threaten to publish it.
- **Credential attacks** try to obtain or guess passwords. Brute force tries many passwords against one account, password spraying tries a few common passwords across many accounts, and credential stuffing reuses passwords leaked from other sites.
- **Denial of service (DoS)** attacks overload a system so legitimate users cannot reach it. A distributed attack (DDoS) uses many sources. It is mainly an availability attack.
- **Web application attacks** exploit flaws in websites, such as SQL injection and cross-site scripting. You will study them in the application security phase.
- **Man-in-the-middle** attacks place the attacker between two parties to read or change their traffic. Encryption such as TLS is the main defence.
- **Supply chain attacks** compromise a supplier or a software update so that the malicious code reaches many customers at once.
- **Exploitation of unpatched vulnerabilities** remains one of the most common ways in. A public weakness plus a system that is not updated is an easy target.

### In practice
- Many failed logons across many accounts from one source suggests password spraying. On Windows, failed logons are recorded as event ID 4625 in the Security log. You can count recent ones with:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 50 |
    Select-Object TimeCreated, Message
```

- On many Linux systems failed SSH logins appear in `/var/log/auth.log` (Debian and Ubuntu) or `/var/log/secure` (Red Hat family):

```bash
grep "Failed password" /var/log/auth.log | tail -n 20
```

- Typical first responses are: report phishing to the security team and do not forward it, isolate a machine showing ransomware symptoms from the network, and reset credentials that may be exposed.

### Common mistakes
- Treating each attack type as a separate problem. Most are stopped by the same basics: patching, multi-factor authentication, least privilege, backups and logging.
- Deleting a phishing email without reporting it. Others may have received the same message.
- Powering off or wiping an infected machine before the incident team has decided what to preserve.

### Key terms
- **Phishing**: deceptive messages that trick users into harmful actions.
- **Ransomware**: malware that encrypts data and demands payment.
- **Password spraying**: trying a few common passwords against many accounts.
- **Credential stuffing**: reusing passwords leaked elsewhere.
- **DDoS**: a denial-of-service attack from many sources.
- **Supply chain attack**: an attack through a supplier or update.

## Lesson 5: Indicators of compromise and where defenders can break the chain

An **indicator of compromise (IOC)** is evidence that a system may have been attacked: something you can observe and search for. Indicators are how defenders turn the attack lifecycle into action.

### Key ideas
- Common IOC types are file hashes, malicious IP addresses and domain names, URLs, unusual file names or paths, registry keys and email sender addresses.
- Indicators differ in value. David Bianco's **Pyramid of Pain** ranks them by how much it hurts the attacker when you block them: hashes, IP addresses and domain names are easy for an attacker to change, while tools and **tactics, techniques and procedures (TTPs)** are costly to change. Detections based on behaviour last longer than detections based on a single hash.
- Indicators go stale. An IP address used in an attack last month may belong to someone else today, so record when and where an indicator was seen.
- **Indicators of attack** focus on behaviour, such as a document spawning a command shell, and can catch attacks that use no known indicator.
- Defenders break the chain by placing **preventive**, **detective** and **response** controls across stages. For a typical ransomware attack: a mail filter and awareness training at delivery, patching and application control at exploitation, endpoint detection and least privilege to limit spread, network monitoring for command-and-control traffic, and tested offline backups to recover from impact.

### In practice
- Check whether a suspicious file's hash matches one in a threat report. In PowerShell:

```powershell
Get-FileHash .\suspect.exe -Algorithm SHA256
```

- On Linux:

```bash
sha256sum suspect.bin
```

- A hash match is strong evidence. A non-match proves little, because a changed file has a different hash.
- Search your logs for an indicator from a report, then record what you searched, when and what you found.
- For the module project, take each stage of your attack chain and write the one control that would stop or reveal it. If one stage has no control, that is a gap to report.

### Common mistakes
- Relying only on blocklists of known-bad indicators. New attacks use new indicators.
- Acting on an indicator without checking its source and age. A shared IP address may host both attackers and innocent sites.
- Forgetting detection and recovery. Not every attack is stopped, so plan for how you will notice and recover.

### Key terms
- **Indicator of compromise (IOC)**: observable evidence of a possible attack.
- **Indicator of attack (IOA)**: a behaviour that suggests an attack in progress.
- **TTPs**: tactics, techniques and procedures, the patterns of how an actor works.
- **Pyramid of Pain**: a model ranking indicators by the cost to the attacker of changing them.
- **Preventive, detective and response controls**: controls that stop, reveal or recover from an attack.

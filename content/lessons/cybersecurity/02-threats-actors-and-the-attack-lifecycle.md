# Module 2: Threats, Actors and the Attack Lifecycle

Defenders do better when they know who is likely to attack, what they want and how an attack usually unfolds. This module gives you the common threat actors, the stages of an attack, the MITRE ATT&CK knowledge base that defenders use to describe attacker behaviour, the attack types you will see in tickets and alerts, and the indicators that let you spot an attack and interrupt it. Everything here is taught so that you can detect and stop attacks on systems you are responsible for. It is not a guide to attacking anyone else's systems.

## Lesson 1: Who attacks and why: threat actors

You cannot defend everything equally. A small bakery with one till and a customer list needs different protection from a company that builds parts for the military, and the reason is not the size of the computers. It is the kind of person who would want to break in, and what they would want once inside. This lesson introduces the main types of **threat actor**, meaning a person or group that carries out, or could carry out, an attack. By the end you should be able to describe what each type wants, how much effort and skill they bring, and how to choose defences that fit the attackers your organisation is actually likely to meet.

Module 1 gave you the idea of a threat, something that can cause harm, and of a control, something that reduces the chance or the damage. A threat actor is a threat with a face: someone with a reason to act. Thinking about the reason is useful because it tells you which of your assets are attractive, and attackers with different reasons go after different things.

To make this concrete, this lesson and the rest of the module follow one invented example. Larkspur Freight is a regional haulage company with about 150 staff, a head office, a file server holding customer contracts and delivery records, an accounts team that pays suppliers, and a Microsoft 365 subscription for email. Larkspur does not exist; it is a stand-in for the kind of mid-sized business where many of you will work.

### The three questions that describe any attacker

Security teams describe an attacker using three questions. **Motive** is why they attack: money, secrets, a political cause, revenge or curiosity. **Capability** is what skills, tools and money they have: whether they can write their own software and find unknown flaws, or only run tools that others built. **Opportunity** is whether a way in exists: an unpatched server, a password that has been reused, an employee who will open an attachment.

An attack needs all three. A highly motivated and highly skilled attacker still fails against a well-defended system, and a weakly motivated one will still succeed if the door is left open. As a defender you can rarely change anyone's motive or capability, but you control opportunity, which is why most of this course is about shrinking it. Knowing the motive still helps, because it tells you where to shrink it first. If the likely attacker wants money quickly, your payment systems, your backups and your customer data matter most.

### Cybercriminals

**Cybercriminals** attack for money, and they are the actors most organisations actually meet. Their business has a few common forms. **Ransomware** locks a victim's files with encryption and demands payment for the key. Many groups now also copy the data before encrypting it and threaten to publish it, so paying for the key does not make the problem go away. **Fraud** includes tricking a company into paying a fake invoice or sending money to the wrong account. **Data theft** means stealing customer records or payment details to sell or use. Criminals also steal computing power, for example to mine cryptocurrency on a hacked server.

Criminals work like a trade. Some groups specialise in getting into networks and sell that access to others. In a model called **ransomware-as-a-service**, one group builds and maintains the ransomware and leases it to partners, who run the attacks and share the payment with the developers. This matters to you because it means an attack on a small company may be carried out by a person with modest skill who rents a capable tool. What they lack in skill they make up for in numbers.

Criminals want a good return for little effort, so they pick the easy target. For Larkspur, this is the most likely actor: the company holds data worth selling, depends on its systems to run trucks, and can be pushed to pay quickly because every hour of downtime costs money.

### Nation-state actors

**Nation-state actors** work for, or on behalf of, a government. Their goals are usually espionage (stealing secrets, whether military, political or commercial), disruption (damaging systems that a country depends on), or quietly gaining a position they can use later. They tend to be well funded, to employ skilled staff, and to be patient: they may stay inside a network for months while they look around. Security reports often call such groups **advanced persistent threats**, or **APTs**, because they are skilled and keep trying until they get what they want.

They usually choose their targets deliberately: government bodies, defence suppliers, energy and telecoms companies, researchers and the suppliers of those organisations. A haulage company would rarely be the final goal, but it could still be a stepping stone if, for example, it carries cargo for a government contract or has a network link into a bigger customer. For most organisations the practical lesson is not to fear a nation-state, but to understand that the basics will not stop one on their own, and that a business that holds sensitive data for others should plan for it.

### Hacktivists and opportunistic attackers

**Hacktivists** attack to make a point about a cause. Typical actions are defacing a website with a message, leaking embarrassing documents, or flooding a site with traffic so that it goes offline. They tend to choose targets in the news: a company involved in a controversy, a government department, an event. Their skill ranges from very low to high, and the damage is more often to reputation and availability than to long-term access. If Larkspur were suddenly in the headlines for a dispute, a website attack would become more likely, and that is worth knowing about in advance.

**Opportunistic attackers** are not defined by a motive at all, but by method: they do not choose you, they scan the internet for anything that looks weak and attack what they find. Imagine someone trying every car door in a car park to see which is unlocked. They look for servers missing a security update, login pages with a default password, or accounts whose passwords were leaked in another company's breach. Criminals, and sometimes other actors, work this way, and it explains why "we are too small to be a target" is wrong. Opportunistic attacks are automated, so being small does not hide you.

### Insiders

An **insider** is someone who already has legitimate access: an employee, a contractor or a partner. A **malicious insider** misuses that access on purpose, for example by copying the customer list before leaving to join a competitor. A **negligent insider** causes harm by accident, for example by sending a spreadsheet to the wrong address or being fooled by a phishing email. The second kind is much more common, and the defence differs: clear access rules and monitoring for the first, training and sensible safeguards for the second. A later module covers insiders in depth. For now, remember that an insider needs no break-in, because they start with a valid account. That is also why giving people only the access they need, which you met as least privilege, limits the damage whichever kind of insider it is.

### Matching defences to the likely attacker

The point of all this is to choose defences sensibly, because nobody has the money to defend against everything at the highest level. Consider Larkspur again. Its most likely attackers are criminals and opportunists, both of whom want an easy win. The most valuable defences are therefore the ones that make an easy win hard: installing security updates promptly, using **multi-factor authentication** (a second check such as a phone prompt in addition to the password), keeping backups that an attacker cannot reach, and teaching staff to spot suspicious email. None of these needs a large budget, and together they stop most of what Larkspur will meet.

A defence-contract supplier would add to that list, because its attackers include nation-states: tighter monitoring, stricter control of who can reach sensitive data, and a plan for a long, patient intrusion. The method is the same each time. Ask who would attack you, what they would want, and what stands in their way, then spend effort where the answer shows a gap. Attack reports from governments and security vendors can help with the first question, as long as you read them with your own organisation in mind.

### In practice

- You read a news story about a hospital hit by ransomware. Ask three questions: who was the actor (criminals, going by the ransom demand), what did they want (payment), and would Larkspur look the same to them (it would: files that the business cannot work without). The answer tells you to check backups and email filtering this week, not to buy anything exotic.
- When you write a risk entry or an incident summary, name the likely actor and motive next to the asset. "Customer contracts on the file server; likely actor: financially motivated criminals; main weakness: staff accounts without multi-factor authentication" is far more useful to a manager than "the file server is at risk".
- Opportunistic scanning is visible in your own logs. On a Linux server that accepts SSH from the internet, failed logins from addresses you have never seen are normal background noise. This command counts them:

```bash
grep -c "Failed password" /var/log/auth.log
```

`grep -c` prints how many lines contain the text instead of printing the lines. On Red Hat family systems the file is `/var/log/secure`. A large number from many different addresses points to automated, opportunistic guessing, which is a reason to turn off password logins for SSH and use keys instead.

### Common mistakes

- Assuming "we are too small to be a target". Opportunistic attackers and ransomware criminals pick victims by weakness, not by size or fame.
- Assuming every attacker is highly skilled. Many successful attacks use a missing update or a reused password, and a defender who plans only for the rare expert may neglect the basics.
- Treating insiders only as villains. Most insider harm comes from mistakes, so training and safeguards matter as much as monitoring.
- Writing "hackers" in a report. It hides the detail that decides what you should do. Name the type of actor and the likely motive.

### Key ideas

- A threat actor is a person or group that attacks or could attack, and attackers differ in motive, capability and opportunity.
- Cybercriminals want money and are the actors most organisations meet; ransomware, fraud and data theft are their common methods.
- Nation-state actors pursue espionage and disruption with patience and resources, and choose their targets.
- Hacktivists attack for a cause, usually causing embarrassment or outages; opportunistic attackers scan for any weakness and ignore size.
- Insiders already have access, and most insider harm is accidental.
- Defenders control opportunity, and choosing defences means asking who would attack you, what they want, and what stands in the way.

### Key terms

- **Threat actor**: a person or group that carries out an attack.
- **Motive**: the reason an actor attacks, such as money, espionage or a cause.
- **Capability**: the skills, tools and resources an actor has.
- **Opportunity**: a weakness or access that lets an attack succeed.
- **Ransomware-as-a-service**: a criminal arrangement in which developers lease ransomware to partners who carry out attacks.
- **Advanced persistent threat (APT)**: a skilled, patient group, often state-backed, that stays in a network for a long time.
- **Hacktivist**: an attacker motivated by a political or social cause.
- **Opportunistic attack**: an automated attack on whatever vulnerable system is found.
- **Insider**: someone with legitimate access who misuses it or whose access is misused.
- **Multi-factor authentication**: signing in with more than one kind of proof, such as a password and a phone prompt.

## Lesson 2: The attack lifecycle and the Cyber Kill Chain

A burglar does not simply appear inside a house. They choose a house, watch it, bring tools, get past the door, make themselves at home and then take what they came for, and a neighbour or an alarm could have interrupted any of those steps. Most cyberattacks have the same shape: they are sequences, not single events. This lesson teaches a seven-stage model of that sequence, the **Cyber Kill Chain**, and shows how to use it to ask a practical question at each stage: could we have noticed this, and could we have stopped it here? By the end you should be able to walk through an attack stage by stage, say what the attacker is doing at each point, and name a control that works there.

The model was published in 2011 by three Lockheed Martin researchers who wanted a way to study intrusions as campaigns instead of isolated alerts. The word "kill" is borrowed from military planning and refers to the attacker's chain of steps. If you break one link, the attack does not complete. That one idea is the reason the model is still taught.

### One attack, followed from start to finish

To keep the stages concrete, here is the Larkspur Freight example from the previous lesson, now as an attack. Criminals want to hold Larkspur's files for ransom. This is an invented example built from common patterns, not a real case.

The attackers begin with **reconnaissance**, researching the target. From Larkspur's website and public business listings they learn the names of the accounts team and the name of a supplier, Harlow Parts, which Larkspur pays every month. Nothing here touches Larkspur's network, so Larkspur cannot see it.

Next comes **weaponization**, preparing the tool. The attackers write or buy a small program, called a **loader**, whose job is to download further software once it runs. They disguise it as an invoice document. They also register a look-alike web address, `harlow-parts-billing.example`, to host it. Again this happens on the attackers' own equipment. Defenders usually learn about weaponization only afterwards, from a security report or a copy of the file.

**Delivery** is when the payload reaches the target. Dana, in Larkspur's accounts team, receives an email that appears to come from Harlow Parts with the subject "Invoice overdue" and a link to download the invoice. This is the first stage that touches Larkspur, and so the first chance to catch it.

At **exploitation**, something in the victim's environment is used to run the attacker's code. Many people expect this to mean a technical flaw in software, and sometimes it does. Here it is human trust: Dana downloads the file and opens it, and the loader runs. A person being tricked is as much an exploit as a missing update.

**Installation** gives the attacker a lasting foothold. The loader creates a scheduled task, which is a job Windows runs automatically at set times, so that it starts again every time Dana signs in, even after a restart. Without this step, one reboot would end the intrusion.

In **command and control**, shortened to **C2**, the compromised computer contacts a server run by the attackers and waits for instructions. This usually travels over ordinary HTTPS on port 443, so that it looks like normal web browsing. The server here is at `203.0.113.77`, an address reserved for documentation examples.

Finally, **actions on objectives** is where the attackers do what they came for. Over the next days they look around, collect an administrator's password, copy Larkspur's contracts to a server they control, delete the backups they can reach, and then encrypt the file server and display a ransom note.

### What the stages tell a defender

Follow the stages in the diagram below. Notice that every stage after the first few gives defenders something to observe or block, and that the later a break happens, the more has already been lost.

{{visual:kill-chain-breaks}}

Each stage suggests a different kind of control, so a defence that works at one stage tends to be useless at another. The table gives the main match for the Larkspur attack.

| Stage | What the attacker does | A control that works here |
| --- | --- | --- |
| Reconnaissance | Gathers names, suppliers, software | Limit what you publish; train staff on what to share |
| Weaponization | Builds the malicious file and fake site | Threat intelligence, such as alerts on look-alike domains |
| Delivery | Sends the email with the link | Email filtering, link checking, awareness training |
| Exploitation | Gets the victim to open the file | Application allow-listing, patching, blocking risky file types |
| Installation | Creates a scheduled task to persist | Endpoint protection, least privilege, alerts on new tasks |
| Command and control | Contacts the attacker's server | Egress filtering, DNS and proxy monitoring |
| Actions on objectives | Steals, deletes, encrypts | Segmentation, monitoring, offline backups |

Two principles come from this table. First, breaking any link stops the chain from completing, so a defender does not need to win every stage, only one. Second, an earlier break is cheaper. A blocked email costs nothing, while a recovery from encrypted servers costs days of downtime. This is why defenders put **layers** of controls at several stages, the defence in depth you met in Module 1. If the email filter misses the message, the endpoint tool might still stop the installer, and if that fails, monitoring might spot the C2 traffic. A single control at a single stage is a single point of failure.

The model also connects to the types of control you already know. Controls that stop an attack are **preventive**, controls that reveal it are **detective**, and controls that limit the damage or restore service are **response** controls. The Kill Chain helps you see whether you have all three in the places that matter.

### Where the model falls short

The Kill Chain is a way to think, not a rulebook, and it has limits you should know about. Real attacks do not always run in this order: attackers skip stages, repeat them, or loop. After the attackers at Larkspur have control of Dana's computer, they use it to reach the file server, and from there the same pattern repeats, with a new foothold, new C2 and new actions. The model describes the first intrusion well and the spread inside the network less well.

It also fits attacks that come from outside most naturally. An insider already has access, so reconnaissance, delivery and exploitation make little sense for them. Many cloud attacks also have no malware at all: the attacker signs in with a stolen password and uses legitimate tools. For those cases defenders use a finer-grained model of attacker behaviour, which is the subject of the next lesson. In practice teams use both: the Kill Chain for the story, and the next model for the detail.

### In practice

- When you write an incident summary, state the stages in order and what happened at each. "The phishing email was delivered (stage 3) and the user opened the file (stage 4). Our endpoint tool blocked the scheduled task (stage 5), so the attacker never reached command and control." A reader can see exactly which control worked.
- Checking for a foothold on a Windows computer you suspect: list its scheduled tasks and look for names you do not recognise, or tasks that run from a user's folder.

```powershell
Get-ScheduledTask | Select-Object TaskName, TaskPath, State
```

This lists every task with its folder and whether it is ready or disabled. A task called `InvoiceUpdate` in the root folder with no known purpose deserves a closer look.

- Checking for C2 on the same computer: list the active network connections and which process owns each.

```powershell
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, RemotePort, OwningProcess
```

`-State Established` keeps only live connections. An unfamiliar remote address on port 443 is not proof of anything, since normal browsing looks the same, but you can pass the process number to `Get-Process -Id` to see which program it belongs to. On Linux, `ss -tnp` shows the same information.

### Common mistakes

- Treating the seven stages as a strict checklist. Attackers skip, repeat and reorder them.
- Placing all your controls at one stage. If the only defence is an email filter and it misses one message, nothing else stands in the way.
- Ignoring the later stages because "we will stop it earlier". Plan for the cases where you do not, with detection, response and backups.
- Using the model for insiders and cloud account attacks without noticing it fits them poorly.

### Key ideas

- An attack is a sequence of stages, not a single event, and a defender can ask at each stage whether it could be seen or stopped.
- The seven stages are reconnaissance, weaponization, delivery, exploitation, installation, command and control, and actions on objectives.
- Breaking any link stops the chain from completing, and earlier breaks cost less than later ones.
- Layers of preventive, detective and response controls across several stages protect better than one strong control.
- Real attacks loop and skip stages, and the model fits outside attackers better than insiders or cloud account attacks.

### Key terms

- **Cyber Kill Chain**: a seven-stage model of an intrusion, from reconnaissance to actions on objectives.
- **Payload**: the malicious code or file an attacker delivers.
- **Loader**: a small program whose job is to download and start further malicious software.
- **Foothold**: a lasting way for the attacker to stay on a system.
- **Command and control (C2)**: the communication channel between a compromised system and the attacker.
- **Actions on objectives**: the stage where the attacker achieves their goal.
- **Preventive, detective and response controls**: controls that stop, reveal, or limit and recover from an attack.

## Lesson 3: MITRE ATT&CK tactics and techniques

The Kill Chain gives you the outline of an attack in seven steps. It does not tell you what the attacker actually did at each step, or how to tell one attacker's way of working from another's. Imagine two analysts describing the same incident. One says "the attacker got a foothold and then moved around", and the other says "they ran a scheduled task and used remote desktop". Both are right, but neither can easily compare the incident with last month's, or check whether the company's detections would have caught it. **MITRE ATT&CK** solves this by giving every common attacker behaviour a name and a number that everyone uses. By the end of this lesson you should be able to explain how ATT&CK is organised, read a technique ID, and map the steps of an attack to it.

ATT&CK stands for Adversarial Tactics, Techniques, and Common Knowledge. It is a free, public knowledge base run by MITRE, a US non-profit, and it is built from reports of real attacks. Security teams around the world use it as a shared vocabulary, so a technique ID means the same thing in a ticket, a threat report and a security product.

### Tactics are the why, techniques are the how

The core of ATT&CK is a distinction you will use constantly. A **tactic** is the attacker's goal at a point in an intrusion: the "why". A **technique** is a specific way of reaching that goal: the "how". Many techniques have **sub-techniques**, which are more specific variants of the same method.

Take the goal of getting a foothold that survives a restart. That goal is the tactic called **Persistence**. One technique for it is creating a scheduled task, and the sub-technique is the Windows version of it. So "Persistence" tells you what the attacker wants, and "Scheduled Task" tells you what you would look for on the machine. Defenders need both: the tactic to understand the story, and the technique to write a detection or check a log.

Each technique has an ID that starts with **T** and a number, such as T1566. A dot and three digits add a sub-technique, so T1566.002 is a specific form of T1566 (phishing). Tactics also have IDs, starting with **TA**, but people usually just use their names.

### The fifteen tactics

The Enterprise matrix, which covers Windows, macOS, Linux, cloud and similar environments, lists its tactics roughly in the order an attack tends to use them. At the time of writing, the current version, v20, has fifteen. Older books and courses mention fourteen: until version 19 (2026), one tactic called Defense Evasion covered both hiding and tampering with defences, and MITRE has since replaced it with two, Stealth and Defense Impairment.

| Tactic | The attacker's goal |
| --- | --- |
| Reconnaissance | Gather information about the target |
| Resource Development | Set up what the attack needs, such as domains and accounts |
| Initial Access | Get into the network |
| Execution | Run malicious code |
| Persistence | Keep access after restarts and password changes |
| Privilege Escalation | Gain higher permissions |
| Stealth | Hide by blending in with normal activity |
| Defense Impairment | Disable or undermine security tools and logging |
| Credential Access | Steal account names and passwords |
| Discovery | Learn about the environment |
| Lateral Movement | Move from one system to another |
| Collection | Gather the data of interest |
| Command and Control | Communicate with compromised systems |
| Exfiltration | Take data out of the network |
| Impact | Disrupt, destroy or lock up systems and data |

Do not try to memorise the table. Read it as a story: the attacker prepares, gets in, runs code, stays, grows their power, hides, learns the network, moves around, gathers what they want, takes it, and finally causes damage. Not every attack uses every tactic, and they do not always happen in that order, but the sequence is a good guide. You will recognise the Kill Chain inside it. The tactics are a more detailed breakdown, especially of what happens after the attacker is in.

### Mapping the Larkspur attack

Mapping is the skill this lesson is for, so here is the attack on Larkspur Freight from the last lesson, step by step. For each step, ask what the attacker is trying to achieve, which is the tactic, and then look up the technique that matches what they did.

| What happened | Tactic | Technique |
| --- | --- | --- |
| Researched the accounts team and suppliers | Reconnaissance | T1591 Gather Victim Org Information |
| Registered the look-alike supplier domain | Resource Development | T1583.001 Acquire Infrastructure: Domains |
| Emailed a link to a fake invoice | Initial Access | T1566.002 Phishing: Spearphishing Link |
| Dana opened the downloaded file | Execution | T1204.002 User Execution: Malicious File |
| Loader created a scheduled task | Persistence | T1053.005 Scheduled Task/Job: Scheduled Task |
| Loader contacted the server over HTTPS | Command and Control | T1071.001 Application Layer Protocol: Web Protocols |
| Attackers listed other computers | Discovery | T1018 Remote System Discovery |
| Attackers took an admin password | Credential Access | T1003 OS Credential Dumping |
| Attackers connected to the file server by remote desktop | Lateral Movement | T1021.001 Remote Services: Remote Desktop Protocol |
| Attackers gathered contracts from the shares | Collection | T1039 Data from Network Shared Drive |
| Attackers uploaded them to cloud storage | Exfiltration | T1567.002 Exfiltration Over Web Service: Exfiltration to Cloud Storage |
| Attackers deleted the recovery copies | Impact | T1490 Inhibit System Recovery |
| Attackers encrypted the file server | Impact | T1486 Data Encrypted for Impact |

Two details are worth noticing. First, one technique can belong to several tactics, because the same method serves different goals. A scheduled task can be used to run code once (Execution), to keep running (Persistence) or to gain higher permissions (Privilege Escalation). You choose the tactic that matches what the attacker used it for, and here it was staying on the machine. Second, a technique called Valid Accounts (T1078) appears under several tactics, since using a real stolen account helps with getting in, staying in and blending in. It is a good reminder that attackers often log in instead of breaking in.

### What each technique page gives you

An ATT&CK technique page is more than a name. It describes how the technique works at a high level and lists which known attacker groups and pieces of software have used it, which helps you judge whether it is relevant to the actors you worry about. Most usefully for defenders, it lists **mitigations**, which are defensive steps that reduce the technique's effectiveness (each has an ID starting with M, such as M1053 Data Backup, which applies to the encryption technique), and detection advice, which says what to log and what pattern to look for.

This turns ATT&CK into a planning tool. If you want to know whether Larkspur could detect the attack, take each technique in the table above and ask whether a log or an alert would show it. Where the answer is no, you have found a gap. MITRE also publishes a free browser tool called ATT&CK Navigator, where you colour techniques on the matrix to show which ones you can detect, which makes the gaps visible to people who would not read a spreadsheet.

ATT&CK has more than one matrix, because attacks on different systems differ. Enterprise covers computers and cloud services, Mobile covers phones and tablets, and ICS covers industrial control systems. ATT&CK is also updated regularly, with new techniques added and others renamed or split, as happened with Defense Evasion. When you cite a technique in a report, note the version, and check attack.mitre.org for the current one.

### In practice

- When an alert fires, add the technique ID to the ticket. "Eleven failed logons then one success, same account, ten minutes: T1110 Brute Force, credential access." Anyone reading the ticket later can search on that ID.
- Use the detection section of a technique to decide what to log. The Windows Security log records a failed sign-in as event ID 4625 and a successful one as 4624. This command shows recent failures with the account name and source:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 20 |
    Select-Object TimeCreated, Message
```

`-FilterHashtable` asks the log for only matching events, which is much faster than reading everything and filtering afterwards, and `-MaxEvents 20` keeps the 20 most recent.

- For the module project, you place the attack stages in order and attach a tactic to each one. Use the table in this lesson as the model: write the plain-English step first, then the tactic, and only then the technique if you need one.

### Common mistakes

- Treating ATT&CK as a list to memorise. Learn the tactics as a story and look up the techniques when you need them.
- Mixing up tactic and technique. If your answer to "why" is "scheduled task", you have given a technique, and the tactic is the goal behind it.
- Believing you must detect every technique. Prioritise the ones that the actors you expect actually use.
- Quoting an old tactic count or name from a book without checking, since ATT&CK changes.

### Key ideas

- ATT&CK is a public catalogue of attacker behaviour that gives defenders a common vocabulary.
- A tactic is the attacker's goal, a technique is the method, and a sub-technique is a more specific method.
- The Enterprise matrix has fifteen tactics, roughly in the order an attack uses them.
- Techniques have IDs starting with T, and one technique can serve several tactics.
- Technique pages list mitigations and detection advice, so ATT&CK helps you find gaps in your own defences.

### Key terms

- **MITRE ATT&CK**: a public knowledge base of attacker tactics and techniques.
- **Tactic**: the attacker's goal at a stage, the "why".
- **Technique**: a way of achieving that goal, the "how".
- **Sub-technique**: a more specific variation of a technique, written with a dot and three digits.
- **Mitigation**: a defensive step that reduces a technique's effectiveness.
- **ATT&CK Navigator**: a free tool for colouring techniques on the matrix to show coverage.

## Lesson 4: Common attack types seen by defenders

Open the queue of a security team on any weekday and the tickets look different on the surface: a user says an email looks odd, an alert shows hundreds of failed sign-ins, a website is slow, a laptop shows a ransom note. Underneath, they fall into a small number of recurring patterns, and a defender who recognises the pattern knows what to check first, what to ask the user and how urgent it is. This lesson describes the attack types you will meet most often, how each one works, and what it looks like from the defender's side. You will not learn to carry these out, only to recognise and stop them. By the end you should be able to look at a short description of an incident and name the likely type and the first response.

The types overlap, and one real attack usually combines several. The Larkspur Freight attack from the earlier lessons began with phishing, delivered malware, stole credentials and ended in ransomware. Treat the categories as labels for parts of an attack rather than as separate boxes.

### Phishing and its relatives

**Phishing** is a message, usually email, that pretends to come from someone trustworthy in order to trick the reader into doing something harmful, such as entering a password on a fake sign-in page, opening an infected file or paying an invoice. It works because it targets people, not software, and a single convincing message can defeat expensive technical controls.

There are several variants. Mass phishing sends the same message to thousands of people and hopes a few respond. **Spear phishing** is aimed at a specific person, using details such as their job, their colleagues or the supplier they deal with, which is what the attackers did to Dana in accounts. **Business email compromise**, usually shortened to **BEC**, impersonates an executive or supplier, or takes over their real mailbox, to persuade someone to change bank details or send a payment. It often contains no link or attachment at all, so a filter that looks for malicious files finds nothing. Phishing also arrives by text message and by phone call.

What you see as a defender: a user reports a strange message, a mail security tool flags a sender whose display name does not match the real address, or a user's account suddenly sends many messages. The defence is layered: filtering at the mail gateway, multi-factor authentication so a stolen password alone is not enough, training so people report instead of ignoring, and a process that requires a phone call to confirm any change of bank details.

### Malware and ransomware

**Malware** is software built to do harm. Names describe how it behaves. A **virus** attaches itself to other files and spreads when they are shared. A **worm** spreads across networks by itself. A **trojan** pretends to be something useful. **Spyware** records what a user does, and a **loader** downloads further malware. **Ransomware** encrypts a victim's files and demands payment for the key. In **double extortion**, the attackers also steal a copy of the data first and threaten to publish it, so restoring from backup solves the outage but not the leak.

What you see: antivirus or endpoint alerts, a computer that is suddenly slow, files with strange new extensions, or a ransom note on the screen. Respond calmly and in order. Isolate the affected computer from the network, which stops encryption spreading to shared drives, but do not switch it off or wipe it until the incident team has decided what evidence to keep, because memory and logs can show how the attacker got in. Report it, and check whether other computers show the same signs. Recovery depends mostly on backups, so keep copies that an attacker who reaches your network cannot delete or encrypt, and test that you can restore from them.

### Credential attacks

Passwords are guessed or stolen at enormous scale. The three main methods look different in the logs, and the difference tells you what you are dealing with. **Brute force** tries many passwords against one account, so you see many failures for one name. **Password spraying** reverses this: it tries a few very common passwords, such as `Summer2026!`, against many accounts. Because each account only fails once or twice, it stays under lockout limits. In the logs you see failures spread across many different account names, often from one source. **Credential stuffing** takes username and password pairs leaked from another service's breach and tries them on yours, betting that people reuse passwords. The failures are the same, but a few of the attempts succeed with correct passwords from the leak, so you also see a sign-in from an unexpected place for an account that works.

Defences are the same for all three: multi-factor authentication, unique passwords (a password manager helps), sensible lockout or throttling, and alerts on unusual sign-ins. MFA is the strongest, because a guessed or leaked password is useless without the second factor.

### Denial of service

A **denial-of-service (DoS)** attack overloads a system so that real users cannot use it. It is an attack on availability, the A of the CIA triad. When it comes from many computers at once it is a **distributed denial of service**, or **DDoS**, and it is hard to block by banning one address. You see it as a website or service that suddenly slows or fails, with a flood of requests in the logs. The main defences sit outside your own network, with an internet provider or a specialist service that can absorb or filter traffic, because your own internet link can be filled before your firewall sees anything.

### Web attacks, interception and supply chains

Three more types appear often enough to know. **Web application attacks** exploit mistakes in how a website handles input, for example SQL injection, where an attacker's text is treated as a database command, or cross-site scripting, where an attacker's script runs in another user's browser. A later phase of this path covers them. **Man-in-the-middle** attacks place the attacker between two parties, perhaps on an untrusted Wi-Fi network, to read or change their traffic. Encryption with TLS, the protocol behind HTTPS, is the main defence, and certificate warnings in a browser should not be clicked through.

**Supply chain attacks** compromise a supplier, so that the harm reaches you through a trusted route: a poisoned software update, a compromised library, or a hacked service provider. They are hard to see because the malicious code arrives from a source you chose to trust. Defenders reduce the risk by limiting how much any one supplier can reach, verifying updates where possible, and monitoring for odd behaviour from trusted software.

Finally, **exploiting unpatched vulnerabilities** remains one of the commonest ways in, and it is the type that opportunistic attackers automate. When a flaw becomes public, attackers scan the internet for systems that have not applied the update. The defence is dull and effective: keep an inventory of what you run and apply updates quickly, starting with systems reachable from the internet.

### Recognising the pattern

Putting this to use means working backwards from what you see. Many failures on many accounts from one address suggests spraying. A user who clicked a link and now sees unexpected prompts suggests phishing leading to malware. Files renamed with a new extension on a shared drive suggests ransomware, and the isolate-first rule applies at once. A handful of correct sign-ins from a country where nobody works suggests stolen credentials. Naming the pattern is not the end, but it tells you which logs to open and which question to ask the user next.

### In practice

- Many failed Windows sign-ins show up as event ID 4625 in the Security log. This lists the most recent ones, and the message text contains the account name and where the attempt came from:

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 50 |
    Select-Object TimeCreated, Message
```

Read the account names. One name repeated is brute force, and many different names is spraying.

- On a Linux server, failed SSH logins are recorded in `/var/log/auth.log` on Debian and Ubuntu, or `/var/log/secure` on Red Hat family systems. A typical line looks like `Dec 23 07:14:02 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51122 ssh2`. This command counts failures per source address:

```bash
grep "Failed password" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head
```

`grep` picks the failure lines, `awk` prints the address (the fourth field from the end), `sort | uniq -c` counts each address, and `sort -rn | head` shows the biggest first. A single address with thousands of failures is a guessing attack, and you can block it at the firewall.

- Typical first responses: for phishing, report it and do not forward it, then search for the same message in other mailboxes. For suspected ransomware, isolate the machine and call the incident process. For exposed credentials, reset the password and sign the user out everywhere.

### Common mistakes

- Treating each attack type as a separate problem. Most are stopped by the same basics: patching, multi-factor authentication, least privilege, logging and tested backups.
- Deleting a phishing email without reporting it. Other people probably received it, and the sender details help you block it.
- Powering off or wiping an infected computer before the incident team has decided what evidence to keep.
- Blocking one address during a distributed attack and thinking the problem is solved.

### Key ideas

- Most incidents match a small set of patterns: phishing, malware and ransomware, credential attacks, denial of service, web attacks, interception, supply chain attacks and exploited vulnerabilities.
- Real attacks combine types, so use the names as labels for stages.
- The logs distinguish brute force (many failures, one account), spraying (few failures, many accounts) and stuffing (leaked pairs, some successes).
- For ransomware, isolate first and preserve evidence, and rely on tested, unreachable backups to recover.
- Multi-factor authentication, patching and layered controls address most types at once.

### Key terms

- **Phishing**: deceptive messages that trick users into harmful actions.
- **Spear phishing**: phishing aimed at a specific person using details about them.
- **Business email compromise (BEC)**: impersonating or taking over a trusted person's email to redirect payments or data.
- **Malware**: software designed to cause harm.
- **Ransomware**: malware that encrypts data and demands payment.
- **Double extortion**: stealing data and encrypting it, threatening to publish what was stolen.
- **Brute force**: trying many passwords against one account.
- **Password spraying**: trying a few common passwords against many accounts.
- **Credential stuffing**: trying username and password pairs leaked from another breach.
- **Denial of service (DoS)**: an attack that overloads a system so legitimate users cannot reach it.
- **DDoS**: a denial-of-service attack from many sources.
- **Supply chain attack**: an attack that reaches you through a trusted supplier or update.

## Lesson 5: Indicators of compromise and where defenders can break the chain

Suppose a security vendor publishes a report on the group that attacked a competitor of Larkspur Freight, and it includes a list: a file fingerprint, two web addresses and an IP address. You are asked, "Are we affected?" To answer, you need to know what those items are, where to search for them, and how much a clean result really tells you. This lesson covers the evidence defenders collect and use, called indicators, how to judge which indicators are worth most, and how to bring the whole module together by placing a control at every stage of an attack. By the end you should be able to search for an indicator, say how reliable it is, and build the stage-by-stage defence map that the module project asks for.

### What an indicator is

An **indicator of compromise (IOC)** is a piece of observable evidence that a system may have been attacked. Think of it as a clue left at the scene: a footprint, a dropped tool, a strange visitor. Common types include a **file hash**, which is a fixed-length fingerprint calculated from a file's contents (two files with the same hash are, for practical purposes, identical); an IP address or domain name that an attacker used; a URL; a file name or location where malware tends to be dropped; a registry key a piece of malware creates; and an email sender address.

From the Larkspur attack, the indicators are the look-alike domain `harlow-parts-billing.example`, the C2 address `203.0.113.77`, the hash of the invoice file the loader came in, and the name of the scheduled task it created. A defender who has these can search the company's logs, mail system and endpoints to find out who received the email, who opened the file and which other computers contacted the server.

When you share indicators, write them in a form that cannot be clicked by accident. This is called **defanging**: you write `harlow-parts-billing[.]example` and `hxxps://` instead of `https://`, so a chat client or email program does not turn it into a live link.

### Why indicators are not all worth the same

A security researcher, David Bianco, described the value of indicators with a model called the **Pyramid of Pain**. It asks one question about each kind of indicator: if you block it, how much trouble does that cause the attacker?

| Level | Indicator | What it costs the attacker to change |
| --- | --- | --- |
| Bottom | File hashes | Almost nothing: change one byte and the hash is different |
| | IP addresses | Little: rent a different server |
| | Domain names | Some: register a new domain |
| | Network and host artifacts | More: such as a distinctive request pattern or a file path |
| | Tools | A lot: they must find or write new software |
| Top | Tactics, techniques and procedures (TTPs) | A great deal: they must change how they work |

The lesson in the pyramid is that blocking a hash feels strong but does little, since the attacker simply rebuilds the file, while detecting a behaviour is much harder to dodge. The Larkspur loader created a scheduled task that started a program from a user's folder at every sign-in. If you detect that behaviour (a task pointing at a user-writable folder), you catch this attacker's next version and many other attackers' tools as well. The behaviour is the TTP, and it sits near the top because changing it forces the attacker to rethink the operation.

This is also the difference between an IOC and an **indicator of attack (IOA)**. An IOC is evidence that something already happened, such as a known-bad address. An IOA is a behaviour that suggests an attack in progress, such as a document application starting a command shell. IOCs are easy to share and search for, but they only catch what has been seen before. IOAs can catch something new, but need more care to avoid false alarms. Mature defence uses both.

### Using indicators carefully

Indicators decay. An IP address used for an attack last month may belong to an innocent business today, and a shared address may host both attackers and ordinary websites. So record where an indicator came from, when it was seen and how confident the source is, and treat an old or unsourced one as a lead, not a verdict. Blocking an address on the strength of one forum post can break legitimate services.

Reading a result also takes care. If a file's hash matches the one in a trusted report, that is strong evidence, because a random match is practically impossible. But if it does not match, you have learned very little: a changed file has a different hash. The same logic applies to your searches. "We searched our logs for the address and found nothing" means no one contacted it in the period your logs cover, and only if the logs were complete. Say so in your report instead of writing "we are not affected".

### Breaking the chain: one control for every stage

Now bring the Kill Chain and the indicators together. Defenders do not rely on one wall. They place controls of three kinds across the attack: **preventive** controls stop it, **detective** controls reveal it, and **response** controls limit the damage and restore service. A good plan has all three, and it has something at every stage, because each stage is a chance to break the chain.

Here is the plan for the Larkspur ransomware attack, with one main control for each stage and the kind it is.

| Stage | Control | Kind |
| --- | --- | --- |
| Reconnaissance | Publish less staff and supplier detail on the website | Preventive |
| Weaponization | Alerts on newly registered look-alike domains of Larkspur's suppliers | Detective |
| Delivery | Mail filtering that checks links and flags external senders | Preventive |
| Exploitation | Block downloaded programs from running without approval (application allow-listing) | Preventive |
| Installation | Endpoint protection that alerts on a new scheduled task pointing at a user folder | Detective |
| Command and control | Block unknown outbound destinations and monitor DNS | Preventive and detective |
| Actions on objectives | Offline, tested backups; separate admin accounts; alerts on mass file changes | Response and detective |

Read the table from the attacker's point of view and notice how many separate things would have to fail for the attack to succeed. Also notice that the table is honest about weaker stages. Reconnaissance and weaponization happen outside your network, so your control there is modest, and you rely on later stages. If you cannot name a control for a stage, that is a **gap**, and finding gaps is the reason to do the exercise.

When you present this to a non-technical audience, such as a board, use plain words for each stage and the cost of each control. A director does not need the word "allow-listing". They need to hear "only approved programs can run, so an invoice that is really a program cannot start". Keep it to one page: the stages in order, what happens at each, and the control that interrupts it.

### In practice

- Check a suspect file against an indicator in a report. In PowerShell the cmdlet `Get-FileHash` calculates a file's hash, and SHA256 is its default:

```powershell
Get-FileHash .\suspect.exe -Algorithm SHA256
```

On Linux, the same job is done by:

```bash
sha256sum suspect.bin
```

Compare the long string it prints with the hash in the report, character by character. A match is strong evidence, and a mismatch does not clear the file.

- Search your logs for a network indicator. This looks through the system logs for the Larkspur C2 address (run it with administrator rights so that it can read all files):

```bash
grep -r "203.0.113.77" /var/log/ 2>/dev/null
```

`-r` searches every file below the folder, and `2>/dev/null` hides "permission denied" noise. Note what you searched, when, and what the logs cover.

- For the project, write the stages as a numbered list, one stage per line, with the control and its kind. Then read it backwards: if this control failed, what would catch the attacker next? A line with no answer is a gap to report.

### Common mistakes

- Relying only on blocklists of known-bad indicators. New attacks bring new indicators, so add detections for behaviour.
- Acting on an indicator without checking its source and age. A shared address may host innocent sites as well.
- Concluding "not affected" from a clean search without noting how far back the logs go.
- Putting every control at the start of the chain and nothing at the end. Plan for the day an attack gets through, with detection and tested recovery.

### Key ideas

- An indicator of compromise is observable evidence that a system may have been attacked, such as a hash, address, domain or file name.
- The Pyramid of Pain ranks indicators by how costly they are for an attacker to change: hashes and addresses are cheap, and behaviours are expensive.
- Indicators of attack describe behaviour, and catch what no known indicator covers.
- A match on a hash is strong evidence, a non-match proves little, and indicators go stale.
- A good defence puts preventive, detective and response controls across the stages, and an empty stage is a gap to report.

### Key terms

- **Indicator of compromise (IOC)**: observable evidence of a possible attack.
- **Indicator of attack (IOA)**: a behaviour that suggests an attack in progress.
- **File hash**: a fixed-length fingerprint calculated from a file's contents.
- **Defanging**: rewriting an address so it cannot be clicked by accident.
- **TTPs**: tactics, techniques and procedures, the patterns of how an actor works.
- **Pyramid of Pain**: a model ranking indicators by the cost to the attacker of changing them.
- **Preventive, detective and response controls**: controls that stop, reveal, or limit and recover from an attack.
- **Gap**: a stage or technique with no control that would stop or reveal it.

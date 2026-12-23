# Module 1: What Cybersecurity Is

Security work is easier once you share a vocabulary with the people you work with. This module gives you the core ideas every security role uses every day: what is being protected and why, the three properties of information, how threats, vulnerabilities and risk relate, how controls are layered, and the jobs you can grow into. Everything here is taught from the defender's side: you learn how things go wrong so you can notice and prevent it.

## Lesson 1: What security is and why it matters

Every organisation, from a five-person accounting firm to a hospital, depends on information and on the computers that hold it. Staff records, customer orders, invoices, email and the website that brings in sales all live on systems that someone could misuse, damage or switch off. Security is the work of making sure that does not happen, or that when it does, the harm is small and the recovery is quick. By the end of this lesson you should be able to explain what information security and cybersecurity are, name what an organisation protects, and describe why a breach costs far more than the data alone.

### What is being protected

Picture a small firm called Brightwell Accounting with twenty staff. It owns a file server with client tax records, a payroll spreadsheet, a laptop for each person, a cloud email service, and a public website. Security people call each of these things an **asset**: anything of value to the organisation. Some assets are obvious machines. Others are data, such as the client records. Others are less tangible, such as the firm's reputation, which lasts only as long as clients trust it with their finances.

**Information security** is the practice of protecting information in any form, whether it sits on a server, is printed on paper or is spoken in a meeting. **Cybersecurity** is the same goal applied to digital systems: computers, networks, applications, cloud services and the people who use them. In daily work the two words are used almost interchangeably, and this path uses cybersecurity.

The first practical habit of a security person is to know what the assets are. You cannot protect what you do not know exists. A short list of systems and data, with an owner named for each, is the starting point for almost every task in this path, from choosing controls to investigating an alert.

### What goes wrong

Security problems fall into a few broad shapes. Someone who should not see information sees it, such as a stolen client list. Information is changed by someone who should not change it, such as an altered bank account number on an invoice. Or a system is not there when needed, such as a server locked by ransomware, which is malicious software that scrambles files and demands payment. Lesson 2 gives names to these three shapes.

The causes are just as varied. A criminal group sends fake emails. An employee reuses the same password on a shopping site that later gets breached. A server goes months without a security update. A well-meaning administrator leaves a storage folder open to the whole internet. Notice how few of these need advanced technology: many incidents start with an ordinary action, such as clicking a link or reusing a password, and that is why everyone in an organisation is part of security, not only the specialists.

A **breach** is an incident where protected data is accessed or disclosed without authorisation. When Brightwell's client records leak, the firm faces the cost of investigating what happened, the downtime while systems are checked, possible legal and regulatory consequences because it was trusted with personal data, the loss of clients who no longer trust it, and, most importantly, harm to the individuals whose details are now in a criminal's hands. The cost of the incident is almost always larger than the cost of the data itself.

### Security supports the business

A common misunderstanding is that security exists to say no. Its real purpose is to let the organisation do its work safely. Brightwell wants staff to work from home, so the security answer is not to forbid it but to make it safe, for example by requiring a second step when signing in and by encrypting laptops. A control, which is any measure that reduces risk, is only worth having when it reduces a risk the organisation cares about at a cost the organisation can accept. A rule so awkward that staff work around it, such as emailing files to a personal account, makes the firm less safe, not more.

This also explains why security is a **process**, not a product. You cannot buy a box that makes you secure and then stop. Software changes, staff join and leave, new weaknesses are found in programs already in use, and attackers change their methods. Protection has to be maintained, checked and improved, the way a building needs regular inspection and not just a lock fitted on opening day.

### Who is responsible

It is tempting to think a security team handles everything. In practice the security team guides, monitors and responds, but the people who own systems and the people who use them make decisions every day that matter more. The finance manager who decides who may open the payroll file, the administrator who applies updates and the receptionist who spots a suspicious visitor are all doing security work. Small organisations are not exempt either. Attackers often go after whoever is easiest to reach, not whoever is richest, so a twenty-person firm with weak passwords can be a better target than a large company with strong ones.

### In practice

When a new system is proposed, a security-minded person asks three questions: what is it holding, who should be able to use it, and what happens if it is unavailable or wrong? Asked of Brightwell's new client portal, the answers are client documents, clients and the staff who serve them, and a serious problem if documents show up in the wrong account. Those three answers already point at the controls that matter most.

Keep a simple asset list. Even a table with the system, the data it holds, the person responsible and how important it is will guide most later decisions.

### Common mistakes

- Treating security as the job of one team. Owners and users make daily decisions that matter.
- Thinking only large companies are targets. Attackers go after whoever is easiest, so small organisations are affected too.
- Treating security as a one-off project. Systems and threats change, so protection needs maintenance.

### Key ideas

- Organisations protect assets: anything of value, including data, systems and reputation.
- Security exists to support the business, and a control is worth having only when it reduces a risk the organisation cares about at an acceptable cost.
- A breach costs more than the data itself: response, downtime, legal consequences, lost trust and harm to people.
- Security is a continuing process, and everyone takes part in it.

### Key terms

- **Asset**: anything of value to an organisation.
- **Information security**: protecting information in any form.
- **Cybersecurity**: protecting digital systems and the data on them.
- **Breach**: an incident where protected data is accessed or disclosed without authorisation.
- **Ransomware**: malicious software that locks or scrambles files and demands payment.

## Lesson 2: The CIA triad: confidentiality, integrity, availability

To protect something you first need to say what "protected" means. Security professionals use a simple model for this called the **CIA triad**, from the first letters of confidentiality, integrity and availability. It has nothing to do with any intelligence agency. Each letter is a property that data or a system should keep, and almost every security decision can be described as defending one or more of them. By the end of this lesson you will be able to name which property failed in an incident, and decide which property matters most for a given asset.

### Confidentiality: only the right people see it

**Confidentiality** means that information can be seen only by the people and systems that are authorised to see it. At Brightwell Accounting, a client's tax return should be readable by that client and the accountant working on it, not by every employee and certainly not by the public. The failure case is disclosure: a laptop with unencrypted client files is stolen, or a staff member emails a file to the wrong address.

The usual controls follow from the question "who is allowed in, and how do we make sure the rest are kept out?" Access permissions on files and folders say who may open what. **Authentication**, proving who you are, often with a password plus a second factor such as a code on your phone (multi-factor authentication, or MFA), makes sure the person asking for access is really who they claim to be. **Encryption** scrambles data so that someone who steals it cannot read it without the key.

### Integrity: the information is correct

**Integrity** means information is accurate and has not been changed by anyone who should not change it, whether on purpose or by accident. Imagine an attacker who gets into the firm's email and alters the bank account number on an invoice before it is sent to a client. Nothing was stolen or deleted, and the system is working, yet the information is wrong, and the client pays a criminal. That is an integrity failure.

Controls here aim to prevent unauthorised change and to make change visible. Permissions limit who may edit data. **Change control** requires changes to be approved and recorded. **Digital signatures** let a recipient check who produced a document and that it was not altered afterwards. Backups you have tested allow you to restore known-good data. A **hash**, described next, offers a simple way to check whether a file has changed.

### Availability: it works when needed

**Availability** means systems and data can be used when they are needed. A payroll system that is perfectly secret and accurate but down on pay day has failed the people who depend on it. Availability fails from attacks, such as ransomware or a **denial-of-service** attack that floods a website with traffic until genuine visitors cannot get in, but also from ordinary causes such as a failed disk, a power cut or a mistake during an update.

Controls include **redundancy**, which means having a spare ready, such as a second server or a second internet connection; backups that can actually be restored; applying security updates (patching) before they cause outages, and protection against traffic floods. Availability is easy to forget because nobody notices it until it is gone.

### Weighing the three against each other

The three properties can pull against each other. The most confidential setup for the payroll file would be to keep it on a computer that is switched off in a locked safe, which wrecks availability. Opening it to everyone is convenient and ruins confidentiality. Security work is therefore about choosing the right balance for each asset, and different assets lean different ways. Payroll records lean toward confidentiality. An invoice amount leans toward integrity, because a wrong figure does more harm than a delayed one. A public order website leans toward availability, because every minute offline is lost sales. The diagram on defence in depth in lesson 4 shows how several controls combine to deliver these properties.

### Checking integrity with a hash

A **hash** is a fixed-length fingerprint calculated from data. The same data always gives the same hash, and changing even one character gives a completely different one. If the firm publishes a hash for a document, anyone can recalculate it later and compare. On Windows, in PowerShell:

```powershell
Get-FileHash .\report.pdf -Algorithm SHA256
```

`Get-FileHash` reads the file and prints its SHA256 hash; the `-Algorithm` option chooses the hashing method. On Linux the equivalent is:

```bash
sha256sum report.pdf
```

Both print a long string of hexadecimal characters. If today's value differs from the one recorded earlier, the file's contents changed.

### In practice

When you hear about an incident, name which property failed. A stolen customer list is a confidentiality failure, a tampered bank transfer is an integrity failure, and ransomware that locks files is mainly an availability failure, though a ransomware gang that also copies the files first adds a confidentiality failure. Naming the property tells you what to check and what to restore first. When you rank assets, ask which of the three would hurt most if it failed, because that tells you where to spend effort.

### Common mistakes

- Thinking security means only secrecy. Data that is secret but wrong, or correct but unreachable, is still a security failure.
- Applying the same protection to everything. Rank assets by which property matters most for each.
- Forgetting availability until something is down.

### Key ideas

- Confidentiality: only authorised people and systems can see the information, protected by permissions, authentication and encryption.
- Integrity: information is accurate and unaltered, protected by permissions, change control, signatures and verifiable backups.
- Availability: systems and data can be used when needed, protected by redundancy, backups, patching and defences against floods of traffic.
- The properties can conflict, so each asset gets the balance that suits it.
- A hash is a quick integrity check: if it changes, the data changed.

### Key terms

- **Confidentiality**: keeping information from unauthorised eyes.
- **Integrity**: keeping information accurate and unaltered.
- **Availability**: keeping systems and data usable.
- **Hash**: a fixed-length fingerprint of data that changes if the data changes.
- **Denial of service**: an attack that overwhelms a system so genuine users cannot use it.
- **Multi-factor authentication (MFA)**: signing in with more than one kind of proof, such as a password and a phone code.

## Lesson 3: Threats, vulnerabilities, risk and controls

Four words come up in almost every security conversation: threat, vulnerability, risk and control. They sound similar, and beginners often use them as if they meant the same thing, but each describes a different part of a single story. Getting them straight lets you read an incident report, write a risk entry and explain a problem to a manager without confusion. By the end of this lesson you will be able to take a situation, label its parts, and choose a sensible response.

### Threats and vulnerabilities

A **threat** is something that could cause harm. It may be a person, such as a criminal sending fake emails or an unhappy employee, or an event, such as malware, a flood or a power failure. A threat on its own does nothing to you until it meets a weakness. A flood threatens every building near a river, but only the ones without protection against water are in real danger. The same is true of attackers: a criminal group scanning the internet for a particular unpatched program is a threat to everyone, yet harms only those who run it.

A **vulnerability** is that weakness: a way in which a threat could succeed. Examples are software that has not been updated, a password that is easy to guess, a setting that leaves a folder open to everyone, a door that does not lock, or a staff member who has never been shown what a fake email looks like. Notice that a vulnerability is a property of your own setup, not of the attacker. That is good news, because it means you can do something about it.

Take Brightwell Accounting again. A criminal group sends fake emails to small firms: that is the threat. Brightwell's staff have had no training and the email accounts need only a password: those are vulnerabilities. A missing patch on a server is a vulnerability too, not a threat. Calling every problem a "threat" is a very common slip.

### Risk: the chance and the cost

**Risk** is the possibility that a threat uses a vulnerability to cause harm, taken together with how bad that harm would be. Two things drive it: how likely the event is and how large the impact would be. A weakness on an isolated test machine holding nothing important is a low risk. The same weakness on a server holding all the client records is a high one, because the impact is much greater.

Because there is never enough time or money to fix everything, risk lets you rank. A simple and common method scores likelihood and impact on a scale such as low, medium and high and multiplies or combines them. A likely, high-impact problem goes to the top of the list. A rare, trivial one can wait. This is the reason to fix the highest risk first and not the most alarming-sounding issue.

### Controls: how risk is reduced

A **control**, also called a safeguard or countermeasure, is anything that reduces risk. Controls are commonly grouped by what they are made of:

| Type | What it is | Examples |
| --- | --- | --- |
| Administrative | Rules and people | Security policy, staff training, background checks |
| Technical | Software and hardware | Firewall, encryption, MFA, email filtering |
| Physical | The real world | Locks, badges, cameras, a locked server room |

Controls work on either side of the story. Training and MFA reduce the chance that phishing leads to a stolen account, and a tested backup reduces the impact if it does. Most real problems need a mix: a technical control such as email filtering catches most fake emails, but the few that get through meet a person, so the administrative control of training is the second chance. A control also has a cost in money, time and convenience, which is why the choice of controls is always tied back to the size of the risk. Spending a week of effort to remove a trivial risk is a poor trade, while a cheap control such as turning on MFA can remove a large one.

### Ways to respond to risk

Once you know a risk, the organisation decides what to do about it. There are four classic responses, and a fifth that NIST names. It can **mitigate** the risk by adding controls, which is the usual choice. It can **accept** the risk, a deliberate and recorded decision by someone with authority, appropriate when the cost of the fix is greater than the harm. It can **transfer** the risk, for example by buying insurance, or **share** it, for example by using a provider who takes on part of the responsibility. NIST lists accept, avoid, mitigate, share and transfer as risk responses, and many courses fold sharing into transfer. Or it can **avoid** the risk by not doing the risky activity at all, such as deciding not to store card numbers. Risk is never reduced to zero. What remains after the controls is the **residual risk**, and someone should consciously own it.

### Putting the parts together

Now join the four words into one chain. The threat uses a vulnerability, which creates a risk, and controls are placed on that chain to reduce the likelihood, the impact or both. Here is the whole chain for Brightwell, the way you would write it as an entry in a risk register, which is simply the list an organisation keeps of its risks, ratings and decisions. Writing the parts separately forces clear thinking: if you cannot name the threat, the vulnerability and the impact, you do not yet understand the risk well enough to judge it.

- Threat: a criminal sending phishing email.
- Vulnerability: staff cannot reliably spot it and email needs only a password.
- Risk: account takeover leading to theft of client data; likelihood medium, impact high.
- Controls: awareness training (administrative), MFA and email filtering (technical).
- Response: mitigate, then review the residual risk next quarter.

### In practice

Practise splitting any news story about an incident into these parts. Ask what the threat was, which weakness it used, how bad the result was, and which control would have broken the chain most cheaply. When you review a system, list its vulnerabilities and score each by likelihood and impact so that the team knows where to start.

### Common mistakes

- Calling every problem a threat. A missing patch is a vulnerability.
- Fixing the loudest issue instead of the highest risk. Rank by likelihood and impact.
- Believing risk can reach zero. Aim for a level the organisation knowingly accepts.

### Key ideas

- A threat could cause harm, a vulnerability is the weakness it uses, and risk combines likelihood with impact.
- Controls reduce risk and are administrative, technical or physical.
- Risk can be mitigated, accepted, transferred (or shared) or avoided, and some residual risk always remains.
- Rank by risk to decide what to fix first.

### Key terms

- **Threat**: a potential cause of harm.
- **Vulnerability**: a weakness that can be exploited.
- **Risk**: likelihood combined with impact.
- **Control**: a measure that reduces risk.
- **Residual risk**: the risk left after controls are in place.
- **Risk register**: a record of identified risks, their ratings and the decisions made.

## Lesson 4: Defence in depth and layered controls

A castle did not rely on one wall. It had a moat, an outer wall, an inner wall, a gate with guards and a keep. An attacker who got past one defence met another, and each layer gave the defenders more time to notice. Security uses the same idea, called **defence in depth**: no single control is perfect, so several different controls are layered so that when one fails, another still protects the asset. By the end of this lesson you will be able to name the common layers, tell preventive controls from detective and corrective ones, and walk through a system to find the gaps.

### Why one control is never enough

Every control can fail. A firewall can be misconfigured, a password can be guessed, a patch can be missing for a week, and a person can make a mistake. If Brightwell's whole defence were the firewall at the office door, a single phishing email that put malware on a laptop would walk straight past it. The inside of the network would be wide open, because everything behind the wall was trusted.

Defence in depth accepts that failures will happen and designs for them. The question changes from "how do we stop everything?" to "when this layer fails, what does the attacker meet next, and how quickly would we notice?"

{{visual:defence-in-depth}}

Follow the diagram from the outside inwards. An attack has to pass through each layer in turn to reach the asset in the centre, and each layer is a chance to stop it or to raise an alert.

### The common layers

Different frameworks draw the layers slightly differently, but these are the ones you will meet most. Each one protects against a different kind of failure, which is exactly why they work together. Policies and training cover the human side, physical security covers the building, network controls cover movement between machines, host controls cover each computer, application controls cover the software, data controls protect the information even if everything else is bypassed, and identity controls decide who gets in at all. The list below names them in order.

- **Policies and training**: the rules and the people who follow them.
- **Physical security**: locks, badges and cameras, because someone with physical access to a machine can often bypass software controls.
- **Perimeter and network**: firewalls and the way the network is divided up.
- **Host or endpoint**: protection on each computer, such as updates, antivirus and disk encryption.
- **Application**: secure code and sensible settings in the programs themselves.
- **Data**: encryption, backups and access limits on the information itself.
- **Identity and access**: who you are and what you may do, including strong sign-in.

### Three jobs a control can do

Controls also differ in when they act. A **preventive** control stops an event from happening, like a firewall rule that blocks a connection or a lock on a door. A **detective** control notices that something happened or is happening, such as a log monitoring system that raises an alert when someone fails to sign in fifty times. A **corrective** control limits damage and recovers afterwards, such as restoring a backup or isolating an infected computer.

A system with only preventive controls is blind: if prevention fails, nobody knows. This is why detection matters so much. Most attackers who succeed stay unnoticed for a while, and the time between their arrival and your discovery largely determines how much harm they do.

### Least privilege and segmentation

Two principles make the layers much stronger. **Least privilege** means giving each person and program only the access needed for their work and nothing more. If a receptionist's account is stolen, the attacker gets reception's access, not the finance server. **Segmentation** divides the network into separate zones, for example guest Wi-Fi, office computers and servers, with controlled paths between them, so a problem in one zone does not spread freely into the others.

Layers only help if they are genuinely different. Three controls that all depend on the same password are really one control, because one stolen password defeats all three. Pick layers that fail for different reasons: a firewall, an encrypted disk and a trained employee are unlikely to all fail from one mistake. Also remember that layers have a cost in effort and in convenience for users, so the goal is not the maximum number of layers but enough independent ones around each important asset, with the heaviest protection around the assets that matter most.

### Layers in a single attack

It helps to follow one attack through the layers. Suppose a Brightwell employee clicks a link in a fake email and types a password into a look-alike sign-in page. Training was the first layer and it failed. The email filter, a technical layer, may already have caught similar messages, so perhaps it also failed this time. But the second step of MFA means the stolen password alone does not open the account, so the attacker is stopped at the identity layer. Meanwhile the attempt generates a sign-in alert from an unusual country, a detective control, and the security team resets the password. Four layers, two of them failed, and the asset was still safe. That is the whole point.

### In practice

Consider a stolen laptop belonging to a Brightwell accountant. The layers that limit the damage: full-disk encryption means the thief cannot read the files, a strong sign-in and MFA stop access to cloud accounts, a remote wipe feature erases the device, the work is saved on the server so nothing is lost, and the firm's incident process makes sure the loss is reported within the hour. No one layer decides the outcome.

To review any system, walk the layers in order, as a checklist. This habit turns a vague worry into a concrete gap list. Walk them like this: who can reach it, what runs on it, how its data is protected, how you would know if something went wrong, and how you would recover.

### Common mistakes

- Relying on the perimeter alone. Once an attacker is inside, a flat network with broad access makes everything reachable.
- Adding preventive controls and forgetting detection. If you cannot see an attack, you cannot respond to it.
- Counting controls instead of checking whether they are independent.

### Key ideas

- Defence in depth uses multiple, different layers so one failure does not mean total failure.
- Layers include policy and training, physical, network, host, application, data and identity controls.
- Preventive controls stop events, detective controls notice them and corrective controls recover from them.
- Least privilege and segmentation limit how far a single compromise can reach.

### Key terms

- **Defence in depth**: using multiple, different layers of control.
- **Least privilege**: giving only the access needed.
- **Segmentation**: dividing a network into separate zones.
- **Preventive, detective and corrective controls**: controls that stop, notice or recover from an event.
- **Endpoint**: a device such as a laptop, phone or server that connects to the network.

## Lesson 5: Security roles and career paths

You now have the vocabulary of security. This lesson turns to the people who use it. Cybersecurity is a field with many different jobs, and plenty of ways in. Titles differ between employers, so a "security analyst" at one company may do what another calls a "SOC analyst", and you should read the description rather than rely on the title. By the end you should be able to describe the main defensive roles, explain how people usually get into them and decide what to learn next.

### The main roles

The most common entry point is the **security operations centre (SOC) analyst**. A SOC is the team that monitors an organisation's systems around the clock. The analyst watches alerts from security tools, reads logs to decide whether an alert is a real problem or a false alarm, and escalates real incidents to someone more experienced. Escalation means passing an issue upward with the facts you have gathered.

When an incident is confirmed, the **incident responder** takes over: containing it so it stops spreading, investigating what happened, removing the cause and helping the organisation recover. A **vulnerability management analyst** finds weaknesses across the organisation's systems, ranks them by risk as you learned in lesson 3, and tracks whether they are fixed. A **security engineer** designs, builds and tunes the controls themselves: firewalls, endpoint protection, logging systems and identity tools.

Roles differ in how technical and how people-focused they are, so there is a place for different strengths. Some roles concern people and paperwork more than machines. A **GRC analyst** (governance, risk and compliance) works on policies, risk assessments and showing that the organisation meets a standard or a law. And a **penetration tester** is hired to attack the organisation's systems, with written permission, in order to find weaknesses before real attackers do. The permission and a defined scope are what separate this from a crime: testing without them is illegal, however good the intentions.

### How people get in

Very few people begin in security. Most arrive from **IT support, system administration or networking**, where they learned how computers, accounts and networks work, and that is why this path teaches those foundations first. A security analyst who has never set up a user account or read a firewall log struggles to tell normal from suspicious, because spotting the abnormal depends on knowing the normal. Someone who has managed a Windows domain knows what a routine password reset looks like, so an odd burst of resets stands out. If you already work help desk, you are closer than you think: you handle password resets, notice odd behaviour and know how users actually work.

Certifications help as a signal to employers. A typical entry-level step is CompTIA Security+, which covers the vocabulary and concepts of this module and many that follow; CySA+ comes later for analyst work. Each exam's objectives change over time, so read the current list on the vendor's website before you choose and treat the objectives as a study checklist.

### What a first year looks like

It is worth knowing what a beginner is actually asked to do, so the job does not come as a surprise. In a SOC you will work through a queue of alerts, deciding for each whether it is harmless, suspicious or an incident, and writing a short note that another person can follow. You will learn the organisation's systems, which tell you what is normal. You will follow written procedures, called playbooks, for common alerts such as a suspicious sign-in, and you will be expected to ask when a case does not fit the playbook. Over months the work moves from simple triage toward investigation, tuning detections that raise too many false alarms, and eventually specialising in the area that suits you.

### Building evidence

A certification says you studied. Employers also want proof you can do the work. A small home lab, such as a couple of virtual machines you build, attack and defend, shows practical skill. Written notes on an investigation, laid out clearly with what you saw, what you concluded and what you would do next, show how you think. This path's projects are designed to give you exactly that kind of record. Keep the write-ups: a short, clear incident note, with the times, what you looked at and why you decided as you did, is the kind of work sample a hiring manager can read in two minutes and learn a great deal from. Keep any lab to systems you built yourself, so there is never a question about permission.

### In practice

Open three real job postings for roles that interest you and copy out the skills and tools they mention. The ones that repeat across all three are your study plan. If the postings keep asking for log analysis, a basic understanding of networking, and experience with Windows or Linux, that tells you where to put your hours.

When you start in a SOC, expect much of the job to be disciplined reading and note-taking: checking whether an alert matches normal behaviour, writing a clear summary and knowing when to ask for help. Asking for help early is a strength, not a weakness.

### Common mistakes

- Believing you must start as a "hacker". Most security jobs are defensive and depend on strong IT basics.
- Collecting certifications without practice. Employers want people who can explain what they did and why.
- Testing systems you do not own or have no written permission to test. It can be a crime even if you mean well.

### Key ideas

- Common defensive roles are SOC analyst, incident responder, vulnerability management analyst, security engineer and GRC analyst.
- Penetration testing is authorised, scoped testing, and written permission is what makes it legal.
- Many people reach security through IT support, system administration or networking.
- Certifications such as Security+ help, but a lab and written evidence of your work show real ability.

### Key terms

- **SOC**: security operations centre, the team that monitors and responds to alerts.
- **GRC**: governance, risk and compliance.
- **Penetration test**: an authorised, scoped attempt to find weaknesses.
- **Escalation**: passing an issue to a more experienced person or team.
- **Incident response**: the process of containing, investigating and recovering from a security incident.

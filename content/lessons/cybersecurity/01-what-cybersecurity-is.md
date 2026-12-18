# Module 1: What Cybersecurity Is

Security work is easier once you share a vocabulary with the people you work with. This module gives you the core ideas every security role uses every day: what is being protected and why, the three properties of information, how threats, vulnerabilities and risk relate, how controls are layered, and the jobs you can grow into. Everything here is taught from the defender's side: you learn how things go wrong so you can notice and prevent it.

## Lesson 1: What security is and why it matters

**Information security** is the practice of protecting information and the systems that hold it from misuse, loss and damage. **Cybersecurity** is the same goal applied to digital systems: computers, networks, applications, cloud services and the people who use them.

### Key ideas
- Organisations protect **assets**: anything of value, such as customer records, payroll data, source code, email, servers, and the company's reputation.
- Security exists to support the business, not to block it. A control is only worth having if it reduces a risk the organisation cares about at a cost it can accept.
- Breaches have real costs: incident response, downtime, legal and regulatory consequences, lost customers and harm to the people whose data is exposed.
- Security is a **process**, not a product. Systems change, new weaknesses are found and attackers adapt, so protection has to be maintained.
- Everyone is part of it. Many incidents begin with an ordinary action, such as clicking a link or reusing a password, not with advanced technology.

### In practice
- When a new system is proposed, a security-minded person asks three questions: what is it holding, who should be able to use it, and what happens if it is unavailable or wrong?
- Keep a simple list of what matters most. A short asset list (systems, data, owners) is the starting point for almost every security task.

### Common mistakes
- Treating security as the job of one team. The security team guides and monitors, but system owners and users make daily decisions that matter.
- Thinking only large companies are targets. Attackers often go after whoever is easiest, so small organisations are affected too.

### Key terms
- **Asset**: anything of value to an organisation.
- **Information security**: protecting information in any form.
- **Cybersecurity**: protecting digital systems and the data on them.
- **Breach**: an incident where protected data is accessed or disclosed without authorisation.

## Lesson 2: The CIA triad: confidentiality, integrity, availability

The **CIA triad** is the standard way to describe what security protects. It has nothing to do with any agency. Each letter is a property that data or a system should keep.

### Key ideas
- **Confidentiality**: only authorised people and systems can see the information. Examples of controls: encryption, access permissions, multi-factor authentication.
- **Integrity**: information is accurate and has not been changed without authorisation. Examples: file hashes, digital signatures, change control, backups you can verify.
- **Availability**: systems and data can be used when needed. Examples: redundancy, backups, patching, protection against denial-of-service.
- The properties can pull against each other. Locking data down tightly may reduce availability, and so security work is about choosing the right balance for each asset.
- Different assets need different emphasis. Payroll records lean toward confidentiality, an invoice amount toward integrity, and a public order website toward availability.

### In practice
- When you hear about an incident, name which property failed. A stolen customer list is a confidentiality failure, a tampered bank transfer is an integrity failure, and ransomware that locks files is mainly an availability failure.
- A file hash gives a quick integrity check. On Windows in PowerShell:

```powershell
Get-FileHash .\report.pdf -Algorithm SHA256
```

- On Linux:

```bash
sha256sum report.pdf
```

If the hash changes, the file's contents changed.

### Common mistakes
- Thinking security means only secrecy. Data that is secret but wrong, or correct but unreachable, is still a security failure.
- Applying the same protection to everything. Rank assets by which property matters most to each.

### Key terms
- **Confidentiality**: keeping information from unauthorised eyes.
- **Integrity**: keeping information accurate and unaltered.
- **Availability**: keeping systems and data usable.
- **Hash**: a fixed-length fingerprint of data that changes if the data changes.

## Lesson 3: Threats, vulnerabilities, risk and controls

These four words are used constantly, and they are not interchangeable.

### Key ideas
- A **threat** is something that could cause harm: a criminal group, a careless insider, malware, a flood or a power failure.
- A **vulnerability** is a weakness that a threat could use: unpatched software, a weak password, a misconfigured setting, an untrained user.
- **Risk** is the chance that a threat uses a vulnerability, combined with the impact if it does. A weakness on an unimportant, isolated system is a lower risk than the same weakness on a system holding payroll data.
- A **control** (also called a safeguard or countermeasure) reduces risk. Controls are commonly grouped as **administrative** (policies, training), **technical** (firewalls, encryption) and **physical** (locks, cameras).
- Risk can be **mitigated** with controls, **accepted** by informed decision, **transferred** (for example with insurance) or **avoided** by not doing the risky activity. It is never reduced to zero.

### In practice
- Practise separating the parts. Example: the threat is a criminal sending phishing email, the vulnerability is staff who cannot spot it and no multi-factor authentication, and the risk is account takeover and data theft. Controls: awareness training, MFA and email filtering.
- Risk is often scored on a simple scale of likelihood and impact (for example low, medium, high) to decide what to fix first.

### Common mistakes
- Calling every problem a "threat". A missing patch is a vulnerability, not a threat.
- Fixing the loudest issue instead of the highest risk. Rank by likelihood and impact.

### Key terms
- **Threat**: a potential cause of harm.
- **Vulnerability**: a weakness that can be exploited.
- **Risk**: likelihood combined with impact.
- **Control**: a measure that reduces risk.

## Lesson 4: Defence in depth and layered controls

No single control is perfect, so defenders use several, so that when one fails another still protects the asset. This is **defence in depth**.

{{visual:defence-in-depth}}

### Key ideas
- Layers commonly include: **policies and training**, **physical security**, **perimeter and network** controls, **host** (endpoint) protection, **application** security, **data** protection and **identity and access** management.
- Controls play different roles. **Preventive** controls stop an event (a firewall rule), **detective** controls notice one (log monitoring, alerts), and **corrective** controls recover from one (restoring a backup).
- The **principle of least privilege** gives people and programs only the access they need for their work, which limits what any one compromised account can do.
- **Segmentation** splits a network into zones so a problem in one zone does not spread freely to the rest.
- Layers only help if they are different. Three controls that fail for the same reason are one control.

### In practice
- Picture a stolen laptop. Layers that limit the damage: full-disk encryption (confidentiality), a strong sign-in and MFA, remote wipe, backups of the data, and an incident process to report the loss quickly.
- Review a system by walking the layers: who can reach it, what runs on it, how its data is protected, how you would know if something went wrong, and how you would recover.

### Common mistakes
- Relying on the perimeter alone. Once an attacker is inside, a flat network with broad access makes everything reachable.
- Adding preventive controls and forgetting detection. If you cannot see an attack, you cannot respond to it.

### Key terms
- **Defence in depth**: using multiple, different layers of control.
- **Least privilege**: giving only the access needed.
- **Segmentation**: dividing a network into separate zones.
- **Preventive / detective / corrective**: controls that stop, notice or recover from an event.

## Lesson 5: Security roles and career paths

Cybersecurity is a field with many entry points. Job titles vary between employers, so read the description rather than the title.

### Key ideas
- **Security operations (SOC) analyst**: watches alerts and logs, investigates suspicious activity and escalates incidents. A common first security role.
- **Incident responder**: contains and investigates confirmed incidents and helps the organisation recover.
- **Vulnerability management analyst**: finds, prioritises and tracks the fixing of weaknesses.
- **Security engineer**: designs, builds and tunes controls such as firewalls, endpoint tools and logging.
- **GRC (governance, risk and compliance) analyst**: works on policies, risk assessments and meeting standards and regulations.
- **Penetration tester**: with written permission, tests systems for weaknesses and reports them. Authorisation and a defined scope are what separate this from a crime.
- Many people arrive through **IT support, system administration or networking**, which is why this path teaches those foundations first.
- Entry-level certifications often mentioned by employers include CompTIA Security+ and, later, CySA+. Check each exam's current objectives on the vendor's site before choosing.

### In practice
- Read three real job postings for roles you like and list the skills that repeat. That list is your study plan.
- Build evidence of skill: a home lab, written incident reports and clear notes show employers how you think.

### Common mistakes
- Believing you must start as a hacker. Most security jobs are defensive and depend on strong IT basics.
- Collecting certifications without practice. Employers want people who can explain what they did and why.

### Key terms
- **SOC**: security operations centre, the team that monitors and responds to alerts.
- **GRC**: governance, risk and compliance.
- **Penetration test**: an authorised, scoped attempt to find weaknesses.
- **Escalation**: passing an issue to a more experienced person or team.

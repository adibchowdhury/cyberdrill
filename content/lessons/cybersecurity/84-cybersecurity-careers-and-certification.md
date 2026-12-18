# Module 84: Cybersecurity Careers and Certification

You now have the knowledge to start in a junior security role. This final module covers what those roles look like, which certifications are worth considering and what each one shows, how to turn your labs into a portfolio, how to prepare for interviews, and how to keep learning once you are working. It draws on everything before it, especially the SOC workflow (module 42), vulnerability management (module 47) and incident response (module 66). Certification details change, so always check the current exam objectives and prices on the vendor's own website before you commit.

## Lesson 1: The security job market and entry roles

Few people start as a "hacker". Most start in a supporting role and move across as they learn.

### Key ideas
- **Security operations (SOC) analyst, tier 1.** Watches alerts in a SIEM, triages them, escalates real incidents (modules 34 and 42). This is the most common entry-level security role.
- **IT support or systems administrator with security duties.** Patching, account management, hardening and logging. Many security professionals begin here, and your Windows, Linux and network skills count directly.
- **Vulnerability management analyst.** Runs scans, prioritises findings and tracks fixes (modules 47 to 49).
- **Junior security engineer.** Configures and maintains security tools such as firewalls, endpoint protection and email filtering.
- **GRC (governance, risk and compliance) analyst.** Works on policies, risk registers, audits and evidence (modules 78, 79, 81).
- **Incident response and digital forensics juniors**, and **junior penetration testers**, exist but are often second jobs after some operational experience. Pen testing is authorised testing under a written agreement and scope (module 53).
- Job titles vary widely between employers. Read the duties, not just the title.
- Skills employers repeatedly ask for: networking and operating system fundamentals, log reading, one scripting language, an understanding of common attacks and defences, clear writing and calm communication (module 82).
- Entry roles are competitive and hiring varies by region. Treat a first job in IT as a valid and common route into security, not a detour.

### In practice
Read ten current junior job postings in your region. List the duties and tools each asks for, count how often each appears, and compare the list with the topics you have studied. The gaps are your study plan; the overlaps go on your CV.

### Common mistakes
- Applying only to roles titled "security analyst" and ignoring IT roles with security duties.
- Aiming straight for senior or specialist roles with no operational base.
- Listing tools without being able to explain what they do.
- Ignoring communication and writing, which most postings mention.

### Key terms
- **SOC**: security operations centre, the team that monitors and responds to alerts.
- **GRC**: governance, risk and compliance.
- **Blue team / red team**: defenders and authorised attack testers.
- **Scope**: the written limits of what a test or task may touch.

## Lesson 2: Certifications and what each proves

A certification shows that you passed an exam against a published set of objectives. It can help you get past a CV filter, but it does not replace practice.

### Key ideas
- **CompTIA Security+** is a widely recognised entry-level certification covering core security concepts, threats, architecture, operations and governance. It is commonly named in junior job postings and in some government and defence requirements.
- **CompTIA CySA+** (Cybersecurity Analyst) is a step up focused on analyst work: monitoring, log and traffic analysis, vulnerability management and incident response.
- **(ISC)2 CISSP** is a senior, management-oriented certification. It requires several years of paid security experience, so it is not an entry target; those without the experience can usually become an associate member after passing the exam.
- Other common choices: **(ISC)2 SSCP** and **CC (Certified in Cybersecurity)** at entry level, **GIAC** certifications (such as GSEC) from SANS, which are well regarded but costly, **CompTIA Network+** and **A+** as foundations, **Microsoft SC-900 and SC-200** for Microsoft security work, and cloud vendor security certifications (module 61).
- **Offensive certifications** such as CEH or OSCP are aimed at penetration testing. Choose them only if that is your target role.
- Each certification has its own **exam objectives**, a public document listing what is tested. Read it before buying study material; it is the real syllabus.
- Most have a renewal rule, such as continuing education credits, so a certificate has a cost over time.
- Choose by target role, employer postings and budget. One well-chosen certification plus demonstrable labs beats a long list of entry-level badges.

### In practice
Map your target role to one certification and one date. For a SOC analyst target, a sensible order is Security+ first, then CySA+ once you have some analyst experience or deep lab practice. Download the objectives, tick off the topics this course covered, and note the gaps. Book the exam only when practice questions are consistently passing, and use official or reputable study resources rather than "exam dumps" (leaked questions), which breach exam rules and teach nothing.

### Common mistakes
- Collecting certifications without any hands-on evidence.
- Starting with an advanced certification whose experience requirement you cannot meet.
- Using exam dumps. This can get you banned and shows in interviews.
- Never checking the renewal requirements.

### Key terms
- **Exam objectives**: the published list of topics an exam covers.
- **Continuing education**: credits or activities needed to keep a certification valid.
- **Vendor-neutral**: not tied to one company's products.
- **Experience requirement**: work history needed before a certification is fully awarded.

## Lesson 3: Building a portfolio from labs and write-ups

A portfolio gives an employer something to judge. For junior candidates it often matters as much as a certification.

### Key ideas
- A **portfolio** is a small set of public or shareable pieces that show how you work: lab write-ups, scripts, detections, reports and hardening notes.
- Only use systems you own or that are built for practice: your own lab (module 8), the exercises in this course, and legal training platforms. Never publish material from a real employer or target, and never test systems you do not have written permission to test.
- Good portfolio items are small and complete: "Investigated a simulated phishing email and wrote the incident report", "Wrote a Sigma-style detection for repeated failed logons and tested it" (module 36), "Hardened a Windows Server and documented the changes against a CIS Benchmark" (module 11), or "Built a small Python script that parses authentication logs" (module 45).
- Write each item in a clear structure: goal, environment, what you did, what you found, what you would do differently. Include the evidence, such as screenshots with sensitive details removed.
- Quality beats volume. Four clear write-ups are stronger than twenty thin ones.
- Host the work where it is easy to read: a repository, a simple blog or a PDF. Keep it tidy and keep secrets out: never commit passwords, keys or real personal data (module 54).
- Show your communication skills. A clear incident report or board-style summary (module 82) is evidence of a skill many candidates lack.
- Keep your public footprint professional. Employers search for candidates online.

### In practice
List the projects you finished in this course. Pick three and turn each into a one-page write-up using the structure above. Remove any real names, addresses and tokens. Ask someone outside security to read one and say what is unclear, then fix it.

### Common mistakes
- Copying a walkthrough and presenting it as original work.
- Publishing screenshots that contain real credentials or internal addresses.
- Writing steps but never explaining why.
- Leaving projects half finished.

### Key terms
- **Portfolio**: a collection of work that shows your skills.
- **Write-up**: a structured account of a task, method and result.
- **Evidence**: screenshots, logs or output that support a claim.
- **Sanitise**: remove sensitive details before sharing.

## Lesson 4: Interview preparation

Security interviews mix technical questions, scenarios and questions about how you work and behave.

### Key ideas
- **Technical questions** test fundamentals. Expect questions such as: what happens when you type a web address into a browser; the difference between symmetric and asymmetric encryption (module 5); how a firewall differs from an IDS; what a SIEM does; what you would check first for a suspicious login.
- **Scenario questions** give a situation, for example "an analyst reports a user clicked a phishing link". Walk through the response lifecycle: identify, contain, investigate, eradicate, recover, learn (module 66). Say what you would check and why, and what you would escalate.
- **Behavioural questions** ask about past experience: a time you made a mistake, handled pressure or explained something technical. Use a simple structure: situation, task, action, result.
- It is fine to say "I do not know, but here is how I would find out". Bluffing is worse than admitting a gap.
- Know your own CV and portfolio in detail. Be ready to explain any tool or project listed.
- Research the employer: what they do, what data they protect and what rules apply to them, such as payment card or health data rules (module 79).
- Prepare questions for them: how the team handles alerts, what training is offered, how on-call works.
- Be ethical and professional. Describe attacker techniques only as far as needed to explain detection and defence, and never offer to test systems without authorisation.

### In practice
Write answers to these five questions and say them aloud: "Walk me through how you would triage a phishing report", "What is the difference between a vulnerability and a risk?", "Explain MFA to a non-technical manager", "Tell me about a technical problem you solved", "Why security?" Time yourself and keep each under two minutes. Practise with a friend or record yourself.

### Common mistakes
- Reciting definitions without showing how you would apply them.
- Claiming experience you do not have. Interviewers probe and it ends the conversation.
- Criticising a past employer or user.
- Having no questions at the end.

### Key terms
- **Scenario question**: a question that asks how you would handle a described situation.
- **STAR**: situation, task, action, result, a structure for behavioural answers.
- **Escalation**: passing an issue to someone with more authority or skill.
- **Due diligence**: researching an employer before the interview.

## Lesson 5: Planning continued learning

Security changes constantly. A first job is the start of learning, not the end.

### Key ideas
- Keep a **learning plan**: one or two goals for the next six months, each with a deliverable, such as "write ten detections", "pass CySA+" or "learn enough Python to automate report generation".
- Pick sources you can trust: vendor documentation, NIST publications, MITRE ATT&CK (module 40), CIS Benchmarks, OWASP, and the advisories of national bodies such as CISA or the NCSC. Check news and advisories regularly; they feed threat intelligence work (module 38).
- Practise in a lab. Skills fade without use. Rebuild your lab, replay old incidents and try new tools on systems you own.
- **Specialise gradually.** After a year or two, you will see which area suits you: detection engineering, incident response, cloud security (modules 61 to 64), application security (modules 50 to 52), GRC or forensics.
- Join the community in healthy ways: local meetups, online groups, conferences and mentors. Share what you learn, without sharing anything confidential from an employer.
- Keep ethics central. Security work involves access to sensitive data. Follow your employer's policies, the law and a professional code of conduct such as those published by certification bodies.
- Guard against burnout. Alert fatigue and incident pressure are real; set boundaries, rest, and ask for help.
- Review your plan every quarter and adjust it.

### In practice
Write a one-page plan: target role in 12 months, one certification with a date, three lab or portfolio pieces, two sources you will read weekly, and one person you will ask for mentoring. Put the review dates in your calendar.

### Common mistakes
- Trying to learn everything at once.
- Chasing every new tool instead of strengthening fundamentals.
- Studying only passively, with no lab practice.
- Sharing details of real incidents or employers in public.

### Key terms
- **Learning plan**: a written set of goals, deadlines and deliverables.
- **Specialisation**: focusing on one area of security.
- **Code of conduct**: a published set of professional ethical standards.
- **Mentor**: an experienced person who guides your development.

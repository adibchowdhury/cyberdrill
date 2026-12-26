---
title: How to become a SOC analyst: what the job is and how to get ready for it
description: What a security operations center analyst actually does all day, how a Tier 1 alert gets handled step by step, which skills and certifications matter, and a practical plan for getting ready.
date: 2026-12-29
topic: Careers
image: /blog/soc-analyst-lead.webp
imageAlt: A dark card titled "The alert queue" listing three alerts: many failed sign-ins, a new device on the network, and a blocked download, each with a status of open.
---

A SOC analyst watches for signs that a company is being attacked, works out which warnings are real, and acts on the real ones or hands them to someone who can. **SOC** stands for security operations center, the team that does this watching all day. You don't need to be a hacker to do it. You need to be curious, careful and good at reading evidence, and you need to know how ordinary computers and networks behave, because you can only spot "odd" when you know "normal".

Most people reach it through IT first. CompTIA says [many SOC analysts used to be network or systems administrators](https://www.comptia.org/en-gb/blog/your-next-move-security-operations-center-soc-analyst/), and the US Bureau of Labor Statistics says the same of information security analysts in general: [many have worked in an IT department](https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm), often as a network or systems administrator. That's good news if you're starting out, because it means there is a ladder, and its first rungs are jobs you can get.

## What a SOC analyst does all day

The SANS Institute, which trains security staff, [describes a typical day](https://www.sans.org/blog/how-to-become-a-soc-analyst) like this:

- Review the alerts and logs that came in overnight, looking for anything unusual.
- Judge how serious each suspicious thing is and what it could affect.
- If it's a real incident, follow the company's written response steps to contain it, remove it and recover.
- Write down what was found and what was done.

Two terms you'll hear all the time. A **log** is a record a system keeps of what happened, such as who signed in and when. A **SIEM** (security information and event management) tool collects logs from many systems into one place and raises an **alert** when something matches a rule. The analyst's job starts when the alert appears.

Most alerts turn out to be harmless: someone mistyped a password, or a scan the company itself scheduled. A large part of the work is telling those apart from the rare real one, quickly and without panic, and writing the reasoning down so the next person can follow it.

## The tiers: where you'd start

Many SOCs split the work into levels. SANS describes three, and says [responsibilities vary by company](https://www.sans.org/blog/how-to-become-a-soc-analyst), so treat this as a typical shape and not a rule:

| Level | Role | What they do |
|---|---|---|
| **Tier 1** | Triage | Monitor alerts and pass suspicious activity to Tier 2 |
| **Tier 2** | Incident responder | Collect more data, investigate, hunt for threats, build detections |
| **Tier 3** | Threat hunter | Study security trends and hunt for threats |

Tier 1 is the entry point. Notice that "pass it up" is part of the job description. Escalating a case with clear notes is doing the job well, not failing at it.

## A worked example: one alert, start to finish

The details below are invented for teaching. The address `203.0.113.50` is in a range [reserved for documentation](https://www.rfc-editor.org/rfc/rfc5737), so it belongs to nobody.

**The alert:** "20 failed sign-ins to one account in 3 minutes."

![Four steps in a row: read the alert, check the log, ask whether it is normal, then decide. Below them, the three possible decisions: close it, escalate it or contain it.](/blog/soc-triage-flow.webp "The triage loop. The notes at the end matter as much as the decision.")

**1. Read what the alert says.** Which account, which machine, which source address, what time? Write it down before you look at anything else.

**2. Check the raw log.** In Windows, a failed sign-in is recorded as [event 4625](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625), "An account failed to log on", and a successful one as [event 4624](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624). Two fields in them do a lot of work:

- **Logon type.** Type 3 is a sign-in over the network, and type 10 is Remote Desktop. Microsoft's table lists the rest.
- **Status.** The failure code. Microsoft's monitoring notes say `0xC000006A` means a bad password and `0xC0000064` means a username that doesn't exist, and that several of the second kind in a row [can be a sign of someone guessing account names](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625).

Suppose all 20 events show one real account, the status for a bad password, type 3, and source `203.0.113.50`, an address your company doesn't use.

**3. Ask whether it's normal.** Does that user ever sign in from that address? Is anything scheduled that would explain it? Here the answer is no and no.

**4. Look one step further.** The question that decides how serious this is: *did a sign-in succeed afterwards?* Search for a 4624 for the same account from the same address. Suppose there isn't one. Twenty failures and no success means someone tried and didn't get in.

**5. Decide and write it up.**

```
Alert:     20 failed sign-ins, account jsmith, 3 minutes
Source:    203.0.113.50 (not a company address)
Checked:   All events are 4625, bad password, logon type 3.
           No successful sign-in (4624) from that address.
Decision:  Escalate to Tier 2 as a possible password-guessing attempt.
           No evidence of a successful sign-in.
Suggested: Check whether jsmith's password was reused elsewhere;
           consider blocking the source address.
```

Had a 4624 followed the failures, the same alert would have become urgent: a guess may have worked, and the account needs to be locked down at once. Same alert, different next minute. That judgement is the skill.

Notice what the analyst didn't do: attack anything, run exploits or chase the source address across the internet. Defence is mostly reading, comparing and communicating.

## What to learn first

The role asks for [problem-solving, working under pressure, and keeping up with new threats](https://www.sans.org/blog/how-to-become-a-soc-analyst), plus [an eye for detail](https://www.comptia.org/en-gb/blog/your-next-move-security-operations-center-soc-analyst/). Turn that into things you can practise:

| Skill | You're ready when you can |
|---|---|
| **Networking basics** | Explain IP addresses, ports, DNS and what a firewall blocks |
| **Windows and accounts** | Say what a user, a group and a domain account are, and find a failed sign-in in Event Viewer |
| **Logs** | Read a log line and say who did what, when, from where |
| **Basic security ideas** | Describe phishing, password guessing and malware in plain words |
| **Writing** | Produce notes a stranger could act on at 3 a.m. |

If networking is your weak spot, the [troubleshooting routine with ping, ipconfig, nslookup and tracert](/blog/troubleshoot-network-problem-ping-ipconfig-nslookup-tracert) is a good first exercise.

## Degrees and certifications

Sources disagree, so here is what each actually says. CompTIA says [most employers seek a bachelor's degree](https://www.comptia.org/en-gb/blog/your-next-move-security-operations-center-soc-analyst/) in computer science, cybersecurity or a related field. The Bureau of Labor Statistics lists a bachelor's degree as the [typical entry education](https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm) for information security analysts, and adds that many employers prefer candidates with a security certification. Those are statements about the whole occupation. A particular Tier 1 posting near you may ask for less or more, so read real job ads in your area before deciding.

On certifications:

- **A starter such as Security+ or Network+** helps show you know the basics. Our comparison of [Network+ and Security+](/blog/network-plus-vs-security-plus) explains which to take first.
- **CompTIA CySA+** is the one CompTIA [points to for SOC work](https://www.comptia.org/en-gb/blog/your-next-move-security-operations-center-soc-analyst/). The current version, [CS0-004](https://www.comptia.org/en-us/certifications/cybersecurity-analyst/v4/), has up to 85 questions in 165 minutes. Its biggest section is Security Operations at 34%, followed by Vulnerability Management, Incident Response and Reporting. CompTIA recommends about four years in a SOC or vulnerability analyst role, so for most beginners it's a goal for after your first job, not the way in.

If you only afford one thing before applying, spend the time on practice, not on a third certificate.

## About the pay

The Bureau of Labor Statistics reports a [median of $129,180 a year in May 2025](https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm) for information security analysts, and expects 21 percent growth from 2025 to 2035, with about 14,100 openings a year. Read that carefully: it covers everyone in the occupation, including people with years of experience, and it is not a SOC starting salary. Entry-level pay differs by city and employer. Look at real postings near you.

## A plan you can start this week

This assumes an hour a day, and no step needs a job.

| Weeks | Do this |
|---|---|
| **1 to 3** | Learn networking and Windows accounts well enough to explain them aloud. HackLynx has a [Windows Administration path](/path) for the Windows side. |
| **4 to 5** | Open Event Viewer on your own computer (Windows Logs, then Security) and find your own sign-ins. Practise reading 4624 and 4625 entries. |
| **6 to 7** | Take five invented alerts and write each up like the example above: what it said, what you checked, what you decided. Keep them together. |
| **8** | Study for Security+ if postings near you ask for it, and apply to help desk and IT support roles as well as SOC ones. |

That last step is deliberate. Because so many analysts started in IT, an [IT support job](/blog/help-desk-job-no-experience) is a realistic route in, and nothing stops you applying to both.

## Common mistakes

- **Treating every alert as an attack.** Most aren't. Check before you escalate.
- **Treating every alert as nothing.** Alert fatigue is real. Use the same checklist every time so tiredness doesn't change your answer.
- **Stopping at the first log line.** The *next* question, such as whether a sign-in succeeded afterwards, is usually the one that matters.
- **Skipping the write-up.** If it isn't written down, the next person starts from zero.
- **Practising on systems you don't own.** Learn on your own machine, a lab or a simulator, and never test things against other people's systems.

## Your first step

Open Event Viewer on your own computer, go to Windows Logs, then Security, and look for event 4624, a successful sign-in. Find your own. Read its logon type and source. That is the first step of triage, and you've done it for real.

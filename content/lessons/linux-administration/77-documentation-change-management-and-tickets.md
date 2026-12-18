# Module 77: Documentation, Change Management and Tickets

A Linux administrator who can fix anything but cannot explain what they did is hard to work with. Servers outlive the people who built them, and the next person on call needs to know how a system works, what was changed and why. This module covers writing documentation people actually use, managing changes so they do not cause outages, writing and handling tickets, running a post-incident review, and explaining technical problems to staff who are not technical.

## Lesson 1: Documenting well

Good documentation is short, current and easy to find. Documentation that nobody trusts is worse than none, because people stop reading it.

### Key ideas
- Write for the person who will read it at 3 a.m. with a broken server: the on-call engineer, or yourself in six months.
- Keep the main kinds apart. A **runbook** gives steps for a task or fault. A **reference** records facts such as hostnames, IP addresses and versions. An **explanation** says why the design is the way it is.
- A good runbook states its purpose, what you need first, numbered steps with the exact commands, how to check it worked, and how to undo it.
- Store documents where they can be versioned and searched. Plain text or Markdown kept in Git gives a history of who changed what and when.
- Record **decisions**, not just settings. "We use `chrony` because it keeps time well on virtual machines that pause" helps the next person more than a list of config lines.
- Assign an owner and a last-reviewed date to every document. Review it when the system changes.
- Never put passwords, private keys or tokens in documentation. Point to the password manager or secrets vault instead.

### In practice
- Keep documents in a Git repository and commit changes with a clear message:

```bash
git clone git@git.example.com:it/runbooks.git
cd runbooks
git add web-server-restore.md
git commit -m "Add restore steps for web-01 and the check that it worked"
git push
```

- Track configuration changes under `/etc` automatically with `etckeeper`, which stores `/etc` in version control and commits before and after package changes:

```bash
sudo apt install etckeeper
sudo etckeeper init
sudo etckeeper commit "Baseline before hardening"
```

- Capture a terminal session as evidence with `script`, and note what you ran with `history | tail -n 20`:

```bash
script -a ~/change-1234.log
```

Type `exit` to stop recording.
- Put a short header comment in scripts and config files you change, with the date, your name and the ticket number.

### Common mistakes
- Pasting screenshots of terminals instead of text, which cannot be searched or copied.
- Writing steps that say "configure the service" without the actual command.
- Keeping the only copy of a runbook on the server that has failed.
- Never updating a document after the system changes, so it describes a server that no longer exists.

### Key terms
- **Runbook**: step-by-step instructions for a routine task or a known fault.
- **Reference documentation**: recorded facts about a system, such as addresses and versions.
- **Version control**: a system such as Git that records every change to a file and who made it.
- **etckeeper**: a tool that keeps `/etc` in version control.

## Lesson 2: Change management

A **change** is any addition, modification or removal that could affect a service. Change management exists to make changes safe, planned and reversible. Many outages follow a change that nobody reviewed.

### Key ideas
- **ITIL** is a widely used set of IT service management practices. Its change guidance asks you to assess risk, get authorisation proportionate to that risk, and record what happened. You do not need to know ITIL in depth for a junior role, but the vocabulary appears in job descriptions and in certifications such as the ITIL Foundation.
- Changes are commonly grouped into three types. A **standard change** is low risk and pre-approved, such as a routine password reset. A **normal change** needs assessment and approval, such as a kernel upgrade. An **emergency change** is made urgently to restore service, with review afterwards.
- A change request records: what will change, why, which systems and users are affected, the risk, the **test** done beforehand, the **implementation plan**, the **rollback plan**, and the time window.
- A **rollback plan** says exactly how to return to the previous state and how long that takes. If you cannot describe a rollback, the change is riskier than you think.
- Do changes in a **maintenance window** agreed with the people affected, and tell them before and after.
- A **change advisory board** (CAB) or a named approver reviews higher-risk changes. Approval does not remove your responsibility to test.
- Test first on a non-production system built like production.

### In practice
- Before a package update, record the starting state so you can prove what changed and, where possible, reverse it:

```bash
cat /etc/os-release
uname -r
rpm -qa | sort > /root/packages-before.txt     # RHEL family
dpkg -l > /root/packages-before.txt             # Debian and Ubuntu
```

- For configuration files, take a copy and show the difference:

```bash
sudo cp -p /etc/ssh/sshd_config /etc/ssh/sshd_config.bak-1234
sudo nano /etc/ssh/sshd_config
sudo sshd -t
diff -u /etc/ssh/sshd_config.bak-1234 /etc/ssh/sshd_config
```

- Validate before you reload. `sshd -t` checks the SSH configuration, and `nginx -t`, `apachectl configtest` and `visudo -c` do the same for other files.
- On a VM, take a snapshot before a risky change and delete it after the change is confirmed. On RHEL-family systems that use DNF, `dnf history` lists transactions and `dnf history undo <id>` can reverse one.
- Write the plan in the ticket as numbered steps with the commands in them, so a colleague could carry it out.

### Common mistakes
- Making an "urgent" change that is really a normal change, to skip approval.
- Writing a rollback plan that depends on the very thing the change might break, such as SSH access.
- Changing several things at once, so that if something fails you cannot tell which change caused it.
- Forgetting to tell the people affected, or closing the change without checking the service afterwards.

### Key terms
- **Change request**: a record of a proposed change, its risk, plan and rollback.
- **Standard, normal and emergency change**: the three usual change types, by pre-approval and urgency.
- **Rollback plan**: the steps to return to the previous working state.
- **Maintenance window**: an agreed time when changes may be made.

## Lesson 3: Ticket quality

A ticketing system, such as Jira Service Management, ServiceNow or Zammad, is the shared memory of the IT team. A good ticket lets anyone pick up the work and see its history.

### Key ideas
- A good ticket has a clear **title** that says what is wrong or needed ("web-01: nginx fails to start after update", not "server broken").
- Capture the **impact** (who and what is affected), the **urgency** (how soon it matters) and the **priority** that follows from both. The same fault can be low priority on a test server and critical on production.
- Record **steps to reproduce**, the exact **error messages**, the time it started, and what changed recently.
- Keep a running log in the ticket: what you tried, what you found and what you ruled out. Include commands and their output as text.
- Separate an **incident** (something is broken now, restore service), a **problem** (the underlying cause of one or more incidents) and a **request** (someone wants something, like a new account). They are handled differently.
- Set the status honestly: waiting for the user, waiting for a vendor, in progress. Say what you are waiting for.
- Close a ticket only when the user confirms it works, and write the resolution so the next person with the same fault can use it.

### In practice
- When you receive a vague ticket, ask specific questions: What were you doing? What did you expect? What happened instead? Since when? Is anyone else affected?
- Gather facts yourself before you reply. For a service fault, these are useful, and you can paste the output into the ticket:

```bash
systemctl status nginx --no-pager
journalctl -u nginx --since "1 hour ago" --no-pager
df -h
free -h
```

- Use the same format each time for your updates. For example: **Finding**, **Action**, **Next step**, **Time**.
- Link tickets to each other: related incidents, the change that caused them, and the problem record.
- Record time stamps with the time zone, ideally in UTC, and run `timedatectl` to check what the server uses.

### Common mistakes
- Updating the ticket after the fact, from memory, so times and commands are wrong.
- Closing the ticket with "fixed" and no description of the cause or the fix.
- Treating every ticket as urgent, or setting the priority by who asked rather than by impact.
- Posting passwords, keys or personal data in a ticket that many people can read.

### Key terms
- **Incident**: an unplanned interruption or reduction in the quality of a service.
- **Problem**: the underlying cause of one or more incidents.
- **Impact and urgency**: how much is affected and how soon it must be dealt with; together they set priority.
- **Resolution notes**: the final account of what fixed the issue.

## Lesson 4: Post-incident reviews

After a serious outage, the team holds a **post-incident review** (also called a post-mortem). Its purpose is to learn and to make the system safer, not to find someone to blame.

### Key ideas
- A **blameless** review assumes people acted sensibly with the information they had. It asks "how did our process let this happen?", not "who did this?".
- Hold the review soon after the incident, while memories are fresh, and include everyone who was involved.
- The written review contains: a summary, the **impact** (what failed, for how long, who was affected), a **timeline**, the **root cause**, what went well, what went badly, and **actions**.
- The **timeline** is a list of times and events: when the change started, when the first alert fired, when someone noticed, when service was restored. Use one time zone and take times from logs, not memory.
- **Root cause analysis** looks past the first symptom. A technique such as "five whys" asks why repeatedly until you reach something you can change. The first answer ("the patch broke the server") is rarely the real cause ("the change was not tested, and there was no rollback plan").
- Actions need an **owner**, a **due date** and a way to check they are done. "Be more careful" is not an action. "Add a pre-change snapshot step to the patching runbook, owner: Sam, due Friday" is.
- Work out the **detection time** and the **recovery time**. If users noticed before monitoring did, that is a gap to fix.

### In practice
- Rebuild the timeline from evidence on the server:

```bash
last -x | head -n 20
journalctl --since "2026-12-10 02:00" --until "2026-12-10 06:00" --no-pager
journalctl -b -1 -p err --no-pager
sudo grep -i "install\|upgrade" /var/log/dpkg.log      # Debian and Ubuntu
sudo dnf history                                       # RHEL family
```

- `journalctl -b -1` shows the previous boot, which is useful when a failed update ended in a reboot. Persistent journal storage is needed for this to survive reboots; check that `/var/log/journal` exists.
- Save monitoring graphs and alert history from the incident. Add the ticket and change numbers to the review.
- Share the finished review with the team and the people affected, and follow up on the actions at the next team meeting.

### Common mistakes
- Naming and blaming an individual, which teaches people to hide mistakes.
- Stopping at the first cause ("human error") and not asking what allowed it.
- Writing actions with no owner or date, so nothing changes.
- Writing the timeline from memory without checking logs.

### Key terms
- **Post-incident review**: a written examination of an incident to learn from it.
- **Blameless culture**: reviewing events to improve the system, not to punish people.
- **Root cause**: the underlying reason an incident happened, which you can fix.
- **Timeline**: the dated sequence of events during an incident.

## Lesson 5: Communicating with non-technical staff

Most of the people who depend on your servers are not Linux users. How you explain an outage, a delay or a security rule affects whether they trust the IT team.

### Key ideas
- Start with what matters to the reader: is the service working, what can they do, and when will it be fixed? Put the technical detail after that or leave it out.
- Avoid jargon. Say "the file server stopped responding" and not "the NFS mount hung". If you must use a technical term, explain it once.
- Be honest about what you do not know. "We are investigating and will update you at 2 p.m." is better than a guess.
- Give regular **status updates** at the time you promised, even if there is no news.
- During an incident, assign one person to communicate so that the person fixing the problem can concentrate.
- Say what you need from them ("please save your work and log out by 6 p.m.") in a clear sentence, with a date and time.
- After the incident, send a short summary: what happened, how long it lasted, what was done and what will change. Written for managers, it is two or three short paragraphs, not the full review.
- Be polite and patient when users are stressed. Do not blame users, and do not say "you should have".

### In practice
- A good outage notice has four parts:
  1. What is affected ("The shared drive is unavailable.")
  2. Who is affected ("All staff in the finance team.")
  3. What we are doing and what to do meanwhile ("We are restoring the server. Please use the local copies of your files.")
  4. When the next update is ("Next update by 2 p.m.")
- Before planned work, send a notice with the date, time, expected downtime and what staff must do.
- Use a message to the logged-in users on a server you are about to restart. The `wall` command sends a message to all terminals:

```bash
echo "web-01 will restart at 22:00 for security updates. Save your work." | wall
```

- Check your wording by asking: could my manager read this and know what to do?

### Common mistakes
- Replying with a command output or log extract and no explanation.
- Promising a fix time you cannot control. Give a time for the next update instead.
- Going silent while working on a fix, which makes people assume nothing is happening.
- Using vague words such as "should be fine" without saying what you checked.

### Key terms
- **Status update**: a short message on the state of an incident and when the next message will come.
- **Stakeholder**: a person or group who is affected by a system or a change.
- **Jargon**: technical language that the reader may not know.
- **Escalation**: passing a problem to someone with more experience or authority.

# Module 77: Documentation, Change Management and Tickets

A Linux administrator who can fix anything but cannot explain what they did is hard to work with. Servers outlive the people who built them, and the next person on call needs to know how a system works, what was changed and why. This module covers writing documentation people actually use, managing changes so they do not cause outages, writing and handling tickets, running a post-incident review, and explaining technical problems to staff who are not technical. One example runs through all five lessons: a web server called `web-01`, and a change to it recorded as ticket 1234.

## Lesson 1: Documenting well

It is 03:10 and an alert says the intranet is down. The engineer on call has never touched `web-01`. They can search the wiki, and they find a page called "Web server notes" that was last edited two years ago and mentions a server that was replaced last spring. They stop trusting it, and they start guessing. Good documentation prevents that night. By the end of this lesson you should be able to write a runbook someone could follow under pressure, decide where documents live, and keep them accurate.

### Write for the reader under pressure

The most useful way to decide what a document should say is to picture its reader. It is probably the on-call engineer, or yourself in six months with the details forgotten, and in both cases the reader is tired and something is broken. That reader does not want a story. They want the answer to one question quickly: what do I do now, or what is true about this system?

This is why documents work best when they are short, current and easy to find. A page that is long and out of date is worse than no page, because it looks authoritative and sends people in the wrong direction. Once people learn that the documentation is unreliable, they stop reading it, and then even the correct pages are wasted.

### Keep three kinds of document apart

Mixing everything into one page is the most common reason documents become hard to use. It helps to separate three kinds. A **runbook** gives the steps for a task or a known fault, such as "restore `web-01` from backup". A **reference** records facts, such as hostnames, IP addresses, software versions and who owns the server. An **explanation** says why the system is designed the way it is, such as why nginx sits in front of the application.

Each kind is read differently. During an incident a person reads a runbook, line by line, and never wants to scroll past three paragraphs of background first. When planning a change they look things up in the reference. When they are deciding whether to change the design, they read the explanation. Keeping them separate lets each one be short and lets you link between them.

### What a good runbook contains

A runbook should state its purpose in one sentence and what the reader needs before they begin, such as access to the backup server or a particular permission. Then come numbered steps, each with the exact command to type, because "configure the service" forces the reader to work out what you meant. After the steps comes a check that it worked, such as "`curl -I https://intranet.example.com` returns `200`", and finally how to undo it if it did not.

Compare two versions of the same step. "Restart the web server" leaves questions: which one, how, and how do I know it came back? "Run `sudo systemctl restart nginx`, then run `systemctl is-active nginx`, which should print `active`" answers all three. The extra words are worth it because the reader cannot ask you.

### Record decisions, not only settings

A configuration file shows what was chosen but never why. If the note says only "NTP: chrony", the next engineer may replace it with something else for no good reason. If it says "We use `chrony` because it keeps time accurately on virtual machines that pause", they can decide whether that reason still holds. Recording decisions is cheap when you make them and expensive to reconstruct afterwards. A few lines are enough: what the options were, which one you chose, and what would make you reconsider. That short note is what turns a pile of settings into an explanation the next engineer can argue with sensibly.

### Keeping documents true

Documents go wrong slowly. Nobody decides to leave a runbook inaccurate; a server is replaced, a command changes, and the page is forgotten. The most reliable defence is to tie the document to the work: the change request for any change to `web-01` includes the line "update the runbook", and the change is not closed until it is done. A second defence is to try the runbook. Once in a while, ask a colleague who has never seen it to follow it on a test server, and fix every place they get stuck. A runbook that has never been followed by anyone but its author is a guess.

### Where documents live and who owns them

Store documents where they can be searched and where their history is kept. Plain text or Markdown in a Git repository gives you both: every change records who made it, when, and in what words, and you can compare today's runbook with last year's. It also means the document is not stored only on the server it describes, which matters when that server has failed.

Give every document an owner and a last-reviewed date, and review it whenever the system it describes changes. A runbook that is checked as part of the change is likely to stay true. Finally, never put passwords, private keys or tokens in documentation, because many people can read it. Point to the company's password manager or secrets vault instead and say which entry to open.

### In practice

Keep runbooks in a Git repository and commit with a message that says what changed and why:

```bash
git clone git@git.example.com:it/runbooks.git
cd runbooks
git add web-server-restore.md
git commit -m "Add restore steps for web-01 and the check that it worked"
git push
```

Document the configuration of the server itself automatically with `etckeeper`. It stores `/etc` in version control and, when installed with a package manager such as apt, commits before and after package changes, so you can see what an update changed:

```bash
sudo apt install etckeeper
sudo etckeeper init
sudo etckeeper commit "Baseline before hardening"
```

Capture a terminal session as evidence with `script`, which saves everything shown on screen to a file. The `-a` option appends to an existing file. Type `exit` to stop recording:

```bash
script -a ~/change-1234.log
```

Put a short comment at the top of scripts and configuration files you change, with the date, your name and the ticket number.

### Common mistakes

- Pasting screenshots of terminals instead of text, which cannot be searched or copied.
- Writing steps that say "configure the service" without the actual command.
- Keeping the only copy of a runbook on the server that has failed.
- Never updating a document after the system changes, so it describes a server that no longer exists.

### Key ideas

- Write for the tired reader, who needs an answer quickly.
- Keep runbooks, references and explanations as separate documents.
- A runbook has a purpose, prerequisites, numbered steps with exact commands, a check and an undo.
- Record why decisions were made, store documents in version control, and give each an owner and a review date.
- Never store secrets in documents.

### Key terms

- **Runbook**: step-by-step instructions for a routine task or a known fault.
- **Reference documentation**: recorded facts about a system, such as addresses and versions.
- **Version control**: a system such as Git that records every change to a file and who made it.
- **etckeeper**: a tool that keeps `/etc` in version control.

## Lesson 2: Change management

On Tuesday afternoon an administrator updates the web server's configuration "just to tidy it up". The change looks tiny. By evening the intranet is down, the person who made the change has gone home, and nobody else knows that anything was edited. Many outages start like this, with a change nobody reviewed, tested or announced. Change management is the practice that makes changes safe, planned and reversible. After this lesson you should be able to describe the types of change, fill in a change request and write a rollback plan.

### What counts as a change

A **change** is any addition, modification or removal that could affect a service. Installing a package, editing a configuration file, opening a firewall port, renewing a certificate and retiring a server are all changes. The test is not how big the edit is but whether it could affect something users rely on. The reverse also holds: a large piece of work on a server nobody uses, such as rebuilding a lab machine, is barely a change in this sense because no service is at stake. A one-character edit in `sshd_config` can lock out every administrator.

### The vocabulary you will meet: ITIL

**ITIL** is a widely used set of IT service management practices. Its guidance on changes asks you to assess the risk, obtain approval in proportion to that risk, and record what happened. You do not need ITIL in depth for a junior role, but its vocabulary appears in job descriptions and in certifications such as ITIL Foundation, so it is worth knowing.

Changes are usually sorted into three types. A **standard change** is low risk, well understood and pre-approved, so it can be done without asking each time, such as creating a user account from an approved request. A **normal change** needs assessment and approval before it is done, such as upgrading the kernel on a production server. An **emergency change** is made urgently to restore a service, with approval compressed and a review afterwards. The three types exist so that the effort spent on approval matches the risk, which keeps routine work fast and gives risky work the scrutiny it needs.

### What a change request records

Back to the Tuesday afternoon change. A change request would have forced a few questions to be answered first. What exactly will change, and why? Which systems and users are affected? What is the risk if it goes wrong? What **test** was done beforehand? What is the **implementation plan**, the numbered steps and commands? And what is the **rollback plan**, the exact steps to return to the previous state, with an estimate of how long they take?

The rollback plan deserves special attention. If you cannot describe how to undo a change, it is riskier than you think. It must also not depend on the thing the change might break. A rollback that begins "SSH in and restore the file" is useless if the change was to SSH.

### Windows, approval and testing

Do changes in a **maintenance window** agreed with the people affected, and tell them before and after. A window outside business hours reduces the harm if something goes wrong, but a window in the middle of the night with nobody watching can make problems last longer. The right time depends on the service.

Higher-risk changes are reviewed by a named approver or by a **change advisory board** (CAB), a group that meets to assess them. Approval does not replace your responsibility to test. The best place to test is a non-production system built like production, so that you find the mistake there and not on the live server.

### Judging the risk

The approval a change needs depends on its risk, and you can judge that with two questions. How likely is it to go wrong, and how bad would it be if it did? Restarting a service that users reach through a second, identical server is unlikely to hurt and easy to recover from. Upgrading the kernel on the only database server is more likely to cause trouble, and the harm is large and slow to repair. Writing the answer in the change request, in a sentence, forces you to think it through, and it tells the approver where to look. For ticket 1234, "Low likelihood, because the same update ran on the test server last week; medium impact, because the intranet is unavailable for about two minutes during the restart" is a good answer.

### Change one thing at a time

When you make several changes at once and the service fails, you cannot tell which one caused it. Make one change, check the result, then make the next. This is slower on paper and faster in practice, because a failure points at exactly one change and the rollback is a single step. If you must bundle changes, order them so that you check the service after each one before starting the next, and say in the plan where you will stop and roll back if a check fails.

### In practice

Before a package update, record the starting state so you can prove what changed and, where possible, reverse it. The two package listings below are alternatives, one per family of distributions:

```bash
cat /etc/os-release
uname -r
rpm -qa | sort > /root/packages-before.txt     # RHEL family
dpkg -l > /root/packages-before.txt             # Debian and Ubuntu
```

For configuration files, copy the original, edit, validate, and show the difference. `cp -p` keeps the original permissions and timestamps, `sshd -t` checks the syntax without applying it, and `diff -u` prints what changed:

```bash
sudo cp -p /etc/ssh/sshd_config /etc/ssh/sshd_config.bak-1234
sudo nano /etc/ssh/sshd_config
sudo sshd -t
diff -u /etc/ssh/sshd_config.bak-1234 /etc/ssh/sshd_config
```

Validate before you reload. `sshd -t` checks the SSH configuration, and `nginx -t`, `apachectl configtest` and `visudo -c` do the same for other files. On a virtual machine, take a snapshot before a risky change and delete it once the change is confirmed. On RHEL-family systems that use DNF, `dnf history` lists transactions and `dnf history undo <id>` can reverse one. Write the plan in the ticket as numbered steps with the commands in them, so a colleague could carry it out.

### Common mistakes

- Making an "urgent" change that is really a normal change, to skip approval.
- Writing a rollback plan that depends on the very thing the change might break, such as SSH access.
- Changing several things at once, so that if something fails you cannot tell which change caused it.
- Forgetting to tell the people affected, or closing the change without checking the service afterwards.

### Key ideas

- A change is anything that could affect a service, whatever its size.
- Standard changes are pre-approved, normal changes are assessed, and emergency changes are made fast and reviewed afterwards.
- A change request records what, why, who is affected, risk, tests, plan, rollback and time window.
- A rollback plan must exist and must not depend on what the change might break.
- Test on a production-like system, change one thing at a time, and tell people before and after.

### Key terms

- **Change request**: a record of a proposed change, its risk, plan and rollback.
- **Standard, normal and emergency change**: the three usual change types, by pre-approval and urgency.
- **Rollback plan**: the steps to return to the previous working state.
- **Maintenance window**: an agreed time when changes may be made.

## Lesson 3: Ticket quality

A message arrives: "server broken, please fix asap". It does not say which server, what "broken" means, when it began, or who is affected. The first hour of work is spent finding out what should have been in the message. A ticketing system such as Jira Service Management, ServiceNow or Zammad is the IT team's shared memory, and the quality of each ticket decides whether that memory is useful. This lesson shows what a good ticket holds and how to keep one while you work.

### The title and the facts

A good ticket starts with a title that says what is wrong or needed: "web-01: nginx fails to start after update", not "server broken". The title is what people see in lists and search results, so it should let someone judge at a glance whether the ticket is theirs.

The body records the facts you will need again. What exactly happened, including the exact error message and not a paraphrase? When did it start? What changed recently? What are the steps to reproduce the problem? Facts written down at the start save the follow-up questions, and each round of questions costs a day if the user is busy.

### Impact, urgency and priority

Not every fault is equally important, and the ticket should say why. **Impact** is how much is affected: one user, a team, or the whole company. **Urgency** is how soon it matters: a printer fault can wait, a checkout failure cannot. Together they set the **priority** that decides the order of work. The same fault can be low priority on a test server and critical on production, so set priority from impact and urgency and not from who shouted loudest or how senior they are.

### Three kinds of ticket

It helps to tell three kinds apart, because they are handled differently. An **incident** is something broken now, and the goal is to restore service quickly, even with a workaround. A **problem** is the underlying cause of one or more incidents, and the goal is to find and remove that cause. A **request** is someone asking for something, such as a new account, and the goal is to deliver it as agreed. If the intranet goes down three times in a month, there are three incidents and one problem.

### Keep a running log

While you work, write in the ticket as you go: what you tried, what you found, what you ruled out. Paste commands and their output as text. This habit has two payoffs. A colleague can pick up the ticket when you finish your shift without calling you, and when it is time for a post-incident review, the timeline already exists with real times.

Keep the status honest. If you are waiting for the user or a vendor, say so and say what for, so the ticket does not look abandoned or stuck for no reason.

### One fault, two tickets

Compare two tickets for the same fault. The first reads: "Intranet not working. Please fix." The engineer must find the reporter, ask what "not working" means, learn that the home page loads but the search page shows an error, and discover that it began after the update on Tuesday night. That conversation takes an hour of waiting for replies. The second reads: "Intranet search returns HTTP 502 since about 08:30 UTC on 2026-12-10. Home page works. All staff affected. Screenshot attached. The server was updated at 23:00 the night before." The engineer starts at once on the search service of `web-01`. Nothing in the second ticket required technical skill, only the habit of recording what was seen, when, and how many people were affected. When you write tickets for others, or help users to write them, teach them that habit.

### Closing well

Close a ticket only when the user confirms that it works, and write the resolution so the next person with the same fault can use it. Confirming matters because a fix that works from the server's side may not work for the user, for example when a cached page or a saved login still points at the old behaviour. "Fixed" helps nobody. "Disk was full because the logs were not rotated; removed old logs, added a `logrotate` rule, disk now at 41 percent" can be searched for months later, and it may save the next person an hour.

### In practice

When a ticket is vague, ask specific questions: What were you doing? What did you expect? What happened instead? Since when? Is anyone else affected? Then gather facts yourself before you reply, because it saves the user's time. For a service fault, these commands show the service state, its recent log entries, disk space and memory, and you can paste the output into the ticket:

```bash
systemctl status nginx --no-pager
journalctl -u nginx --since "1 hour ago" --no-pager
df -h
free -h
```

Use the same format for each update, for example **Finding**, **Action**, **Next step** and **Time**. Link related tickets: the incidents, the change that caused them and the problem record. Record times in one time zone, ideally UTC, and run `timedatectl` to check which one the server uses.

### Common mistakes

- Updating the ticket after the fact, from memory, so times and commands are wrong.
- Closing the ticket with "fixed" and no description of the cause or the fix.
- Treating every ticket as urgent, or setting the priority by who asked rather than by impact.
- Posting passwords, keys or personal data in a ticket that many people can read.

### Key ideas

- A clear title and exact facts (error messages, start time, recent changes) save time later.
- Priority comes from impact and urgency together.
- Incidents restore service, problems remove causes, requests deliver something.
- Keep a running log with commands and output as text, and set the status honestly.
- Close only on confirmation, with a resolution another person can reuse.

### Key terms

- **Incident**: an unplanned interruption or reduction in the quality of a service.
- **Problem**: the underlying cause of one or more incidents.
- **Impact and urgency**: how much is affected and how soon it must be dealt with; together they set priority.
- **Resolution notes**: the final account of what fixed the issue.

## Lesson 4: Post-incident reviews

On Wednesday the intranet was down for forty minutes. Service is back, ticket 1234 is closed, and everyone is tempted to move on. If they do, the same thing will happen again, because nothing about the way the team works has changed. A **post-incident review**, also called a post-mortem, is the meeting and the written record that turn an outage into improvement. This lesson explains how to run one and what it should contain.

### Why it must be blameless

The purpose of a review is to learn and to make the system safer, not to find someone to blame. A **blameless** review starts from the assumption that people acted sensibly with the information they had at the time. It asks "how did our process let this happen?" and not "who did this?".

The reason is practical. If people expect to be punished, they hide mistakes, delay reporting and leave out details, and the team loses the information it needs. If the review treats a mistake as a symptom of a gap, such as a missing test or a risky command with no confirmation, the gap can be fixed, and the next person is protected as well.

### What the written review contains

Hold the review soon after the incident, while memories are fresh, and include everyone who was involved. The written record should have a summary; the **impact**, meaning what failed, for how long and for whom; a timeline; the root cause; what went well; what went badly; and the actions.

The **timeline** is a list of times and events: when the change started, when the first alert fired, when someone noticed, when the cause was found and when service was restored. Use one time zone and take the times from logs and ticket updates, not from memory, since people remember the order of events wrongly and the length of them even more so. From the timeline you can work out the **detection time** (from the start of the fault until someone knew) and the **recovery time** (from the start until service returned). If users noticed before the monitoring did, that is a gap worth fixing.

### Writing the impact honestly

The impact statement is the part managers read, so make it factual and measurable. "The intranet was unavailable from 23:05 to 23:45 UTC, 40 minutes, outside business hours; no data was lost; about 30 night-shift staff could not open the rota" says what failed, for how long, and who was affected. Avoid words such as "major" or "minor" that mean different things to different readers, and do not leave out the good news: if a backup was restored successfully, say so, because it shows the investment in backups paid off.

### Finding the root cause

The first explanation is rarely the real one. "The patch broke the server" describes what happened but gives you nothing to change. The **root cause** is the underlying reason, something you can fix. A technique called "five whys" helps: ask why, take the answer, ask why again, and repeat until you reach something the team controls. Why did the server fail? The update replaced a configuration file. Why did that cause an outage? Nobody checked the file before reloading. Why not? The change had no test step. Why not? The change template does not ask for one. Now there is something to change: the template.

### Running the meeting

Keep the meeting short and structured, about an hour for a serious incident. Start by reading out the timeline and correcting it, because people notice errors when they hear them. Then go through what went well, because the things that worked, such as a runbook that was accurate or an alert that fired early, should be kept deliberately. Then look at what went badly, and apply the repeated "why" questions to each item. Someone other than the person most involved should facilitate, so that the facilitator can keep the tone blameless and nobody feels they are being questioned. End by agreeing the actions in the room, so that the owner has said yes and is not surprised by an email afterwards.

### Actions that get done

An action must have an **owner**, a **due date** and a way to check that it is done. "Be more careful" is not an action, because nobody can tell if it happened. "Add a pre-change snapshot step to the patching runbook, owner: Sam, due Friday" is. Share the finished review with the team and the people affected, and follow up on the actions at the next team meeting. A review whose actions are never checked is only a story, and a team that sees reviews produce no change soon stops attending them.

### In practice

Rebuild the timeline from evidence on the server. `last -x` shows logins, reboots and shutdowns, `journalctl` can be limited to a time window, and the package logs show what was installed:

```bash
last -x | head -n 20
journalctl --since "2026-12-10 02:00" --until "2026-12-10 06:00" --no-pager
journalctl -b -1 -p err --no-pager
sudo grep -i "install\|upgrade" /var/log/dpkg.log      # Debian and Ubuntu
sudo dnf history                                       # RHEL family
```

`journalctl -b -1` shows the previous boot, which is useful when a failed update ended in a reboot. It works only if the journal is stored on disk, so check that `/var/log/journal` exists. Save monitoring graphs and the alert history from the incident, and add the ticket and change numbers to the review.

### Common mistakes

- Naming and blaming an individual, which teaches people to hide mistakes.
- Stopping at the first cause ("human error") and not asking what allowed it.
- Writing actions with no owner or date, so nothing changes.
- Writing the timeline from memory without checking logs.

### Key ideas

- A blameless review improves the system and encourages honest reporting.
- Hold it soon after, with everyone involved, and write down impact, timeline, root cause, good, bad and actions.
- Build the timeline from logs and measure detection time and recovery time.
- Use repeated "why" questions to reach a cause you can fix.
- Every action needs an owner, a due date and follow-up.

### Key terms

- **Post-incident review**: a written examination of an incident to learn from it.
- **Blameless culture**: reviewing events to improve the system, not to punish people.
- **Root cause**: the underlying reason an incident happened, which you can fix.
- **Timeline**: the dated sequence of events during an incident.

## Lesson 5: Communicating with non-technical staff

When `web-01` goes down, the finance team does not want to hear that nginx failed to bind a port. They want to know whether they can work, what to do in the meantime, and when it will be back. How you explain an outage, a delay or a security rule affects whether people trust the IT team, and that trust decides whether they report problems early and follow instructions. This lesson shows how to write messages that people understand and act on.

### Lead with what matters to the reader

A technical person's instinct is to describe the cause first, because that is what they have been working on. The reader's questions are different: is the service working, what can I do, and when will it be fixed? Answer those at the top of the message, and put technical detail after that, or leave it out. A manager reading on a phone between meetings may read only the first two lines. Compare "The shared drive is unavailable and we expect it back by 3 p.m.; use your local copies meanwhile" with "A disk controller fault caused the file server's storage to go read-only; we are replacing it." The first tells the reader what they can do. The second describes your afternoon.

### Choose plain words

Say "the file server stopped responding" and not "the NFS mount hung". Jargon is not wrong, but it only works when the reader shares it. If you must use a technical term, explain it once in a few words. A useful check is to ask whether your manager could read the message and know what to do. If the answer is no, rewrite it. Analogies from everyday life are fine when they are accurate and short, such as comparing a backup to a spare key kept in another building, but do not stretch them: a long analogy gives the reader something new to misunderstand.

### Be honest about what you do not know

During an incident you often do not know the cause, and you rarely know exactly when it will be fixed. It is tempting to give an optimistic time to calm people down. If that time passes, you have lost their trust at the worst moment. Instead say what you know, say what you are doing, and promise the one thing you control: when the next update will come. "We are investigating and will update you at 2 p.m." is better than a guess. Then send the update at 2 p.m., even if the news is "no change yet". Silence makes people assume nothing is happening.

### One voice during an incident

When several people are fixing a problem, each of them may be asked for news by different managers, and the answers drift apart. Assign one person to communicate, so that the people fixing the problem can concentrate and everyone outside gets a consistent message. On a small team the communicator may be whoever is not typing commands. The communicator also protects the engineers from interruptions. When a manager phones the person fixing the problem, the answer should be "the update will come from the incident channel at 2 p.m.", not a ten-minute explanation that delays the fix. The communicator in turn needs facts, so the engineers should post short, honest notes of what they know as they go.

### Say what you need from them

If staff must do something, say it in one clear sentence with a date and time: "Please save your work and log out by 6 p.m." Vague requests such as "please be aware of the upcoming maintenance" get ignored. Be patient when people are stressed. Do not blame users for a problem, and avoid "you should have". After the incident, send a short summary written for managers: what happened, how long it lasted, what was done and what will change. Two or three short paragraphs are enough. The full review stays with the team.

### Summarising afterwards for managers

When service is back, the people who were affected still want closure. A good summary of the `web-01` incident for managers reads like this: "On Wednesday night the intranet was unavailable for 40 minutes. A software update replaced a configuration file and the web server could not start. We restored the previous file and the service returned. We are adding a test step before updates so that this is caught before it reaches the live server." It is four sentences: what happened, how long, what fixed it, and what will change. It says nothing about who ran the update, and it contains no command.

### In practice

A good outage notice has four parts: what is affected ("The shared drive is unavailable."), who is affected ("All staff in the finance team."), what we are doing and what to do meanwhile ("We are restoring the server. Please use the local copies of your files."), and when the next update is ("Next update by 2 p.m.").

Before planned work, send a notice with the date, time, expected downtime and what staff must do. For people logged in to a Linux server you are about to restart, the `wall` command writes a message to all terminals:

```bash
echo "web-01 will restart at 22:00 for security updates. Save your work." | wall
```

### Common mistakes

- Replying with a command output or log extract and no explanation.
- Promising a fix time you cannot control. Give a time for the next update instead.
- Going silent while working on a fix, which makes people assume nothing is happening.
- Using vague words such as "should be fine" without saying what you checked.

### Key ideas

- Start with whether the service works, what the reader can do and when it will be fixed.
- Use plain language and explain any necessary term once.
- Be honest about unknowns, and promise the time of the next update, not a fix time.
- Send updates when promised and use one communicator during an incident.
- State what you need from people, with a date and time, and send managers a short summary afterwards.

### Key terms

- **Status update**: a short message on the state of an incident and when the next message will come.
- **Stakeholder**: a person or group who is affected by a system or a change.
- **Jargon**: technical language that the reader may not know.
- **Escalation**: passing a problem to someone with more experience or authority.

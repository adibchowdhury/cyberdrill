# Module 78: Capstone: Build and Operate a Production Server

This module pulls the whole path together. You take a request for a new production web server and carry it from requirements to handover: plan it, build and harden it, deploy the services, monitor and back it up, and document it for the people who will run it. The commands here use a Debian or Ubuntu server running nginx as the example, and each step has an equivalent on RHEL-family systems that earlier modules covered. The last lesson maps what you have learned to the entry-level roles and certifications it prepares you for.

## Lesson 1: Requirements and planning

A server that is built before anyone agrees what it is for tends to be rebuilt later. Planning is the cheapest part of the job.

### Key ideas
- Start with the **requirements**: what the application does, who uses it, how many users, how much data, the hours it must be available, and how long a loss of service or data is acceptable (**RTO** and **RPO**).
- Turn those into a **design**: operating system and version, CPU, memory, disk layout, network and IP address, DNS name, ports that must be open, and the services to install.
- Choose a supported distribution release with a long support period, so you can keep it patched.
- Decide the **security baseline** the server must meet, such as the company's hardening standard or a published benchmark like the CIS Benchmarks.
- Plan for operation: how it will be patched, monitored, backed up, accessed and eventually retired.
- Put the plan in a change request or ticket and get approval before you build.
- List **assumptions and risks** in writing. If a dependency is unknown, such as who issues the TLS certificate, ask early.

### In practice
- Write the requirements as a checklist you can tick off later. For example: "Serve the intranet app over HTTPS; allow SSH only from the admin network; patch monthly; back up nightly with a tested restore; alert if disk use passes 85 percent."
- Check the capacity of the platform before you build. On a virtualisation host or in the cloud, confirm that CPU, memory and disk are available:

```bash
nproc
free -h
lsblk
df -h
```

- Record the plan in one place, such as a Markdown file in Git, with the hostname, IP address, owner, support contact and the change ticket number.

### Common mistakes
- Starting to build before requirements are agreed, then changing the design midway.
- Sizing the server by guesswork and not by measurement of the application's needs.
- Leaving security, backup and monitoring to "later".
- Forgetting who will own and support the server after you hand it over.

### Key terms
- **Requirements**: what the system must do and the limits it must work within.
- **Baseline**: the agreed minimum security and configuration standard.
- **RTO and RPO**: the longest acceptable time to recover and the longest acceptable span of lost data.
- **Handover**: passing a finished system, with its documentation, to the team that will run it.

## Lesson 2: Build and harden

Build the server in a way that can be repeated, then reduce its attack surface before it carries real traffic.

### Key ideas
- **Automate the build.** Use a kickstart or preseed file, an image or `cloud-init`, then configuration management such as Ansible, so the server can be rebuilt the same way. A server built by hand cannot be proven correct.
- Install a **minimal** set of packages. Every extra package is more to patch and more to attack.
- **Patch first**, then configure: apply all available updates before the server goes anywhere near the network that matters.
- **Harden SSH**: key authentication, no direct root login, and no password logins where policy allows.
- Create **named accounts** for admins, give them `sudo` through a group, and leave no shared logins.
- Set a **default-deny firewall** and open only the ports in the plan.
- Keep **SELinux** enforcing on RHEL-family systems, or **AppArmor** active on Ubuntu and Debian. Do not turn them off to make a service start; fix the policy.
- Remove or disable services you do not use, set sensible file permissions, and make sure time sync and logging are running.
- Enable automatic security updates if policy allows, and set up **auditing** for important events.

### In practice
- Update and install the minimum:

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y nginx ufw fail2ban chrony unattended-upgrades
```

- Harden SSH in a drop-in file, validate it, then reload. Keep your current session open and test a second login before you close it:

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
EOF
sudo sshd -t && sudo systemctl reload ssh
```

On RHEL-family systems the service is named `sshd`.
- Allow the ports from the plan and nothing else. Add the SSH rule before you enable the firewall so you do not lock yourself out:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 192.0.2.0/24 to any port 22 proto tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

- Check what is listening and which units are enabled:

```bash
sudo ss -tulpn
systemctl list-unit-files --state=enabled
```

- Check the mandatory access control status with `getenforce` on RHEL-family systems or `sudo aa-status` on Ubuntu.
- Review the result against your baseline. A scanner such as OpenSCAP or Lynis can give a report, and you must understand each finding before you act on it.

### Common mistakes
- Hardening a remote server over SSH without keeping a way back in, then locking yourself out.
- Disabling SELinux or AppArmor because a service fails, instead of reading the denial in the audit log or journal.
- Opening a firewall port "temporarily" and leaving it open.
- Making changes by hand that are not in the automation, so the next rebuild is different.

### Key terms
- **Hardening**: reducing a system's attack surface by removing, restricting and securing what it does not need.
- **Attack surface**: all the ways an attacker could try to reach or abuse a system.
- **Default deny**: a firewall policy that blocks everything not explicitly allowed.
- **Idempotent**: safe to run repeatedly, with the same result each time, as automation should be.

## Lesson 3: Deploy services

With a hardened base, you install the application's services and make sure they start reliably, run as the right user and are reachable only as planned.

### Key ideas
- Run each service under its **own unprivileged user**, not root. Most packages create one for you.
- Manage services with **systemd**: enable them so they start at boot and check that they are healthy.
- Put **TLS** in front of anything users reach, with a certificate from the company's certificate authority or a public one such as Let's Encrypt. Plain HTTP should only redirect to HTTPS.
- Keep **configuration** in version control, and keep **secrets** out of it.
- Put application data on its own filesystem or logical volume so that a full data disk does not stop the operating system.
- Test configuration before you reload a service, and check **logs** for errors straight after a change.
- Verify from outside the server, not just from the server itself. A service that works on `localhost` may be blocked by the firewall.

### In practice
- Create a dedicated volume for application data and mount it with options that suit the data. These commands assume `/dev/vdb` is a new, empty disk, so check with `lsblk` first:

```bash
sudo pvcreate /dev/vdb
sudo vgcreate vg_app /dev/vdb
sudo lvcreate -n lv_data -L 20G vg_app
sudo mkfs.xfs /dev/vg_app/lv_data
sudo mkdir -p /srv/app
echo '/dev/vg_app/lv_data /srv/app xfs defaults,nodev,nosuid 0 0' | sudo tee -a /etc/fstab
sudo mount -a
```

- Test and apply the web server configuration, then confirm the service is running:

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl enable --now nginx
systemctl status nginx --no-pager
journalctl -u nginx --since "10 minutes ago" --no-pager
```

- Check the certificate and the response from another machine:

```bash
curl -I https://intranet.example.com
openssl s_client -connect intranet.example.com:443 -servername intranet.example.com </dev/null 2>/dev/null | openssl x509 -noout -dates -subject
```

- Where the application is a custom program, write a systemd unit with `User=`, `Restart=on-failure` and sandboxing options such as `ProtectSystem=strict`, and check its security score with `systemd-analyze security <unit>`.

### Common mistakes
- Running an application as root because it was easier.
- Putting passwords or API keys inside unit files or in Git.
- Forgetting `enable`, so the service works until the first reboot and then does not return.
- Testing only from the server itself, not from a client on the user network.

### Key terms
- **Unit**: a systemd configuration object that describes a service, mount or other resource.
- **TLS certificate**: a signed file that proves a server's identity and enables encrypted connections.
- **Least privilege**: giving a service or user only the access it needs.
- **Logical volume**: a flexible block of storage managed by LVM.

## Lesson 4: Monitor and back up

A production server needs to tell you when it is unwell, and it needs a backup that you have proven you can restore. Monitoring and backups are the two things people regret skipping.

### Key ideas
- Monitor the **service** (is the website answering?) as well as the **host** (CPU, memory, disk, load). Users care about the first.
- Alert on conditions someone must act on, with enough lead time, such as a disk over 85 percent full or a failed backup. Too many alerts lead people to ignore them.
- Collect **logs** centrally, so they survive if the server fails, and keep them for the period policy requires. Use **log rotation** so logs do not fill the disk.
- A **backup** is only valid once you have **restored** from it. Test restores on a schedule and write down how long they take.
- Follow the **3-2-1 rule**: three copies of the data, on two different kinds of media, with one copy off site.
- Back up **data and configuration**: the application data, `/etc`, the database dump, and the automation repository.
- Protect backups with encryption and access controls. A backup is a copy of your data and must be as well protected as the original.

### In practice
- Check that the journal persists and logs rotate:

```bash
sudo mkdir -p /var/log/journal
sudo systemctl restart systemd-journald
sudo logrotate --debug /etc/logrotate.conf
```

- Run a simple health check from cron or a systemd timer, and send results to your monitoring system. The exit code tells the monitoring tool pass or fail:

```bash
curl --fail --silent --max-time 10 https://intranet.example.com/health >/dev/null
echo $?
```

- Check disk, memory and failed units yourself while you set up the alerts:

```bash
df -h /srv/app
free -h
systemctl --failed
```

- Make an encrypted, deduplicated backup with a tool such as `restic` or `borg`, then list the snapshots and restore a test file. Run these as root (or with `sudo -E`), because the password file is in `/root`:

```bash
export RESTIC_REPOSITORY=sftp:backup@backup01.example.com:/backups/web-01
export RESTIC_PASSWORD_FILE=/root/.restic-pass
restic init            # once, to create the repository
restic backup /srv/app /etc
restic snapshots
restic restore latest --target /tmp/restore-test --include /etc/nginx
```

- Rehearse a restore to a fresh server and write down the time it took. Compare it with the RTO you agreed in the plan.

### Common mistakes
- Believing a backup works because the job reports success, without ever restoring from it.
- Keeping backups on the same server or the same storage array as the data.
- Alerts that go to one person's mailbox, or to nobody.
- Storing the backup password or key only on the server being backed up.

### Key terms
- **Monitoring**: collecting and checking metrics, logs and service status over time.
- **Alert**: a notification that something needs human attention.
- **3-2-1 rule**: three copies, two media types, one off site.
- **Restore test**: recovering data from a backup to prove it works and to measure how long it takes.

## Lesson 5: Handover documentation and certification map

The job is not finished when the server works. It is finished when the people who will support it can operate it without you, and you can show what you have learned to an employer.

### Key ideas
- A **handover pack** gives the support team what it needs: an overview and diagram, the hostname, IP addresses and DNS names, the software and versions, how it was built (a link to the automation), how to patch, monitor and back it up, how to restore, who to contact, and a list of known risks.
- Include the **runbooks** from the module on documentation: restart a service, renew a certificate, restore from backup and handle a full disk.
- Include a **checklist of the requirements** with the evidence that each was met, such as the baseline report, a screenshot of the monitoring dashboard and the restore test result.
- Walk the support team through it, and let them try a runbook. Their questions show where the documents are unclear.
- Close the change in the ticket system, record the final state and agree the day the server enters **support**.
- Review the server again after a short period of running to catch anything missed.

### In practice
- Collect facts for the pack from the server itself, so the document matches reality:

```bash
hostnamectl
ip -br addr
cat /etc/os-release
systemctl list-unit-files --state=enabled --no-pager
sudo ufw status verbose
crontab -l; systemctl list-timers --no-pager
```

- Commit the pack to Git with the Ansible repository, and link the ticket.
- Map your skills to the market. This path matches the knowledge areas of the common entry-level Linux certifications:
  - **CompTIA Linux+**: system management, security, scripting and containers, and troubleshooting.
  - **LPIC-1** (Linux Professional Institute): the shell, files, permissions, packages, boot and networking.
  - **RHCSA** (Red Hat Certified System Administrator): users, storage and LVM, systemd, networking, SELinux and containers, in a hands-on exam on RHEL.
  - **LFCS** (Linux Foundation Certified System Administrator): a hands-on exam covering operations, networking, storage and services.
  - Cloud certifications such as **AWS Cloud Practitioner** or **Azure Fundamentals** build on the cloud modules, and **RHCE** builds on automation with Ansible.
- Match the work to entry-level roles such as **Linux system administrator**, **junior systems engineer**, **IT support engineer** with Linux duties, and **junior DevOps or site reliability engineer**. Exam objectives change, so check the current list on the vendor's website before you start studying.
- Prepare your story for interviews: pick the capstone, a project and a fault you solved, and describe the problem, what you did, what you checked and what you would do differently.

### Common mistakes
- Handing over a server with documentation that only its builder understands.
- Skipping the walkthrough, so the first real incident is also the first time anyone reads the runbook.
- Choosing a certification by its name and not by checking its exam objectives against the job you want.
- Describing a project in interviews as "I installed Linux" instead of the problem, decisions and result.

### Key terms
- **Handover pack**: the documents and evidence that let another team run a system.
- **Exam objectives**: the published list of skills a certification tests.
- **Evidence**: output, reports and test results that show a requirement was met.
- **Support transition**: the point where responsibility for a system passes to the support team.

## Lesson 6: A live game day: resolve an injected failure and write it up

Building a server is half the job. The other half is fixing it when it breaks, calmly, and leaving a record. A game day is a planned exercise where someone breaks a system on purpose so the team can practise.

### Key ideas
- Run a game day only on a lab or a staging copy. Agree the **scope** (which server, which failures are allowed), a **time box** and a **stop signal** that ends the exercise, before anything is broken.
- There are three roles. The **facilitator** injects the failure and answers questions. The **responder** diagnoses and fixes it. The **scribe** writes down what happens, with times.
- Responders use a fixed order: confirm the symptom, check the recent change, look at the logs, form one hypothesis, change one thing, check again. Write down each step as you go.
- **Restore service first, find the root cause second.** A temporary fix is fine if you say so and note the follow-up.
- Common injected failures: a service stopped or disabled, a typo in a configuration file, a full disk or no free inodes, a changed file permission or SELinux or AppArmor denial, a firewall rule that blocks a port, and a full or missing mount.
- End with a **blameless write-up**: it describes what happened and what the system allowed, not who made a mistake.

### In practice
- Start by checking the user's view and the service:

```bash
curl -I http://localhost/
systemctl status nginx --no-pager
sudo ss -tlnp | grep -E ':80|:443'
```

- Read the logs for the last few minutes, errors first:

```bash
sudo journalctl -u nginx -p err --since "15 min ago" --no-pager
sudo tail -n 30 /var/log/nginx/error.log
```

- Test a configuration before reloading it. `nginx -t` names the file and line of a mistake:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

- Check the usual resource causes:

```bash
df -h
df -i
sudo du -xh /var --max-depth=2 | sort -h | tail -n 10
ls -ld /var/www/app && sudo ufw status verbose
```

- Confirm the fix the way a user would, then look again a few minutes later. Keep the write-up short and use real times from your notes:

```text
Game day: web01, 2026-12-18
Impact: site returned 502 for 14 minutes (lab, no users)
Timeline (UTC)
10:02 Facilitator injected the failure
10:03 curl returned 502; nginx active, application service inactive
10:06 journalctl showed the app failing to write to a full /var/log
10:11 Removed an oversized log, restarted the app, curl returned 200
10:16 Added a logrotate rule and a disk alert at 80 percent
Root cause: log file grew without rotation
What worked: the runbook's first-ten-minutes checklist
What did not: no alert for disk usage
Actions: alert at 80 percent (owner, date); add this case to the runbook
```

### Common mistakes
- Changing several things at once, so nobody knows which change fixed it.
- Fixing the symptom and never asking why it happened or how it would be noticed next time.
- Skipping the scribe, then writing the timeline from memory.
- Running an exercise on a server that real users depend on.
- Writing the report as blame, which teaches people to hide mistakes.

### Key terms
- **Game day**: a planned exercise that breaks a system on purpose for practice.
- **Fault injection**: deliberately causing a failure to test detection and recovery.
- **Time box**: a fixed limit on how long the exercise may run.
- **Blameless write-up**: an incident report that focuses on causes and fixes, not on individuals.

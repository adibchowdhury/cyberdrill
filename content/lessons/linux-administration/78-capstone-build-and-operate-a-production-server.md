# Module 78: Capstone: Build and Operate a Production Server

This module pulls the whole path together. You take a request for a new production web server and carry it from requirements to handover: plan it, build and harden it, deploy the services, monitor and back it up, document it for the people who will run it, and finally practise fixing it when it breaks. The commands use a Debian or Ubuntu server running nginx as the example, and each step has an equivalent on RHEL-family systems that earlier modules covered. One example runs through every lesson: a server called `web-01` that hosts a company intranet at `intranet.example.com`. The fifth lesson maps what you have learned to entry-level roles and certifications, and the sixth is a practice exercise in resolving a failure.

## Lesson 1: Requirements and planning

A colleague walks over and says, "We need a server for the new intranet by Friday." It is tempting to open a terminal at once, but that sentence does not say what the server must do, who will use it, or what happens if it goes down. Planning is the cheapest part of the job, because a mistake on paper costs minutes and the same mistake in a built server costs a rebuild. By the end of this lesson you should be able to turn a vague request into written requirements, a design and an approved plan, and say what could go wrong before you start.

### Turning a request into requirements

A **requirement** is a statement of what the system must do, or of a limit it must work within. The request above hides many of them, so your first job is to ask questions until they are written down. What does the application do, and who uses it? How many people use it at once, and how much data will it hold? During which hours must it be available? And the two questions that surprise newcomers: how long may the service be down, and how much recent data may be lost?

Those last two have names. The **RTO** (recovery time objective) is the longest outage the business accepts. The **RPO** (recovery point objective) is the longest span of recent data it can afford to lose. For `web-01`, suppose the intranet owner says, "We can live without it for four hours, and losing a day of edits is acceptable." That gives an RTO of four hours and an RPO of 24 hours. Those two numbers decide a lot later: a 24-hour RPO is met by a nightly backup, while an RPO of five minutes would need continuous replication, which is a different and more expensive design.

Good requirements are specific enough to be tested. "The server should be secure" cannot be ticked off. "SSH is reachable only from the admin network 192.0.2.0/24, and the site is served only over HTTPS" can. Writing requirements as a checklist also gives you something to point at during handover, which is where this module ends.

### Turning requirements into a design

A **design** answers how you will meet the requirements. For `web-01` it names the operating system and release, the CPU and memory, the disk layout, the IP address and DNS name, the ports that must be open, and the software to install. Choose a distribution release that is still supported for years to come, so that you can keep receiving security fixes. Ubuntu LTS and RHEL-family releases publish their support dates, and a server on a release that is about to end support is a problem you have chosen to inherit.

Size the machine from evidence. If the application vendor documents a minimum, start there. If a similar service already runs, look at how much CPU and memory it really uses. Guessing in either direction wastes money or causes slowness, and on a virtual machine you can usually resize later, so a modest start with room to grow is reasonable. Disk layout deserves thought now: giving application data its own volume, as the third lesson shows, is far easier to plan than to retrofit.

Also decide the **security baseline**, the agreed minimum standard the server must meet. Many companies have their own hardening document. Others adopt a published one such as the CIS Benchmarks, which list recommended settings for each operating system. Having a baseline means that "is it hardened enough?" has an answer other than opinion.

### Planning for the whole life of the server

A server does not end when it is built. Before you start, decide how it will be patched, monitored, backed up, accessed and eventually retired. These are the same questions the later lessons answer, and writing them in the plan makes sure someone owns each. A plan that says "monthly patching by the platform team, nightly backups to `backup01`, alerts to the on-call rota" is far more useful than one that says "we will look after it".

Dependencies are the other thing to settle early. Who issues the TLS certificate for `intranet.example.com`? Who creates the DNS record? Who opens the firewall between the user network and the server? Each of those is another person or team, with their own queue, and a build can sit idle for a week waiting on one of them. Ask on day one.

### Getting approval and recording risks

Put the plan in a change request or ticket, as the module on change management taught, and get it approved before you build. The approval is not bureaucracy for its own sake. It means the people who will be affected, and the people who will support the server, have seen the plan and had the chance to object while objecting is still cheap.

Finish the plan with a short list of **assumptions and risks**. An assumption is something you are treating as true without having confirmed it, such as "the application runs on Linux without modification". A risk is something that might go wrong, such as "the vendor has not yet confirmed which database versions it supports". Writing these down protects you: if the assumption turns out to be false, the plan already said you were relying on it.

### In practice

Write the requirements as a checklist you can tick later. For `web-01`: "Serve the intranet over HTTPS; allow SSH only from 192.0.2.0/24; patch monthly; back up nightly with a tested restore; alert when disk use passes 85 percent; RTO four hours, RPO 24 hours."

Check what the platform really gives you before you rely on it. On a virtualisation host or a cloud instance, confirm the numbers. `nproc` prints the number of CPUs, `free -h` shows memory in readable units, `lsblk` lists block devices such as disks and their partitions, and `df -h` shows how full the mounted filesystems are:

```bash
nproc
free -h
lsblk
df -h
```

Record the plan in one place, such as a Markdown file in Git, with the hostname, IP address, owner, support contact and change ticket number. Everything you build in the next lessons refers back to it.

### Common mistakes

- Starting to build before requirements are agreed, then changing the design midway.
- Sizing the server by guesswork and not by measurement of the application's needs.
- Leaving security, backup and monitoring to "later", when they are the parts hardest to add.
- Forgetting who will own and support the server after you hand it over.

### Key ideas

- A request becomes testable **requirements**: what the system does, for whom, when it must be available, and the RTO and RPO.
- The **design** turns requirements into an operating system, sizing, disk layout, network details, ports and services, using a supported release.
- A **security baseline** such as a company standard or the CIS Benchmarks defines what "hardened" means.
- The plan also covers patching, monitoring, backup, access and retirement, and names the dependencies on other teams.
- Get approval in a change ticket and write down assumptions and risks before you build.

### Key terms

- **Requirements**: what the system must do and the limits it must work within.
- **Baseline**: the agreed minimum security and configuration standard.
- **RTO and RPO**: the longest acceptable time to recover and the longest acceptable span of lost data.
- **Handover**: passing a finished system, with its documentation, to the team that will run it.

## Lesson 2: Build and harden

The plan is approved and you have an empty virtual machine. You could install the operating system by hand, click through the installer, and fix problems as you meet them. The result would work, but nobody, including you in six months, could say exactly what was done. This lesson shows how to build `web-01` so that it can be repeated, and then how to harden it, meaning to reduce what an attacker could reach, before it carries real traffic.

### Build it so it can be rebuilt

A server built by hand cannot be proved correct, because the only record of its setup is its current state. A server built by automation can be rebuilt identically after a failure, and a second one can be created in minutes. The earlier modules gave you the tools. An unattended installer file (kickstart on RHEL-family systems, preseed on Debian, autoinstall on Ubuntu) or a machine image answers the installer's questions in advance. On a cloud platform, `cloud-init` applies first-boot settings such as users and SSH keys. Configuration management such as Ansible then brings the server to its intended state.

The key property is that this automation should be **idempotent**, meaning that running it again changes nothing if the server already matches. That lets you run it as a check as well as a build. The rule that follows is the most important habit in this lesson: if you change something by hand, put the same change in the automation, or the next rebuild will quietly differ from the server you tested.

### Patch first, install only what you need

Start from a minimal installation. Each extra package is more software to patch and more code an attacker could find a flaw in, so install what the plan calls for and nothing else. For `web-01` that is nginx for the web server, a firewall tool, `fail2ban` (which watches logs and blocks addresses that repeatedly fail to log in), `chrony` for time synchronisation, and `unattended-upgrades` so security fixes install automatically.

Apply all available updates before anything else. A machine image may be months old, and a server left unpatched for even a few days on a reachable network can already be exposed to known flaws. Updating first means every configuration you make afterwards sits on current software.

### Lock down access

Most real attacks on a new Linux server begin with its login service, so harden SSH early. Use key authentication instead of passwords, because a password can be guessed and a private key cannot. Forbid direct root login, so that an attacker must compromise a named account and then also gain `sudo`. Create a named account for each administrator and give it administrative rights through a group, so that the logs show who did what and nobody shares a login.

On Ubuntu and Debian, the main file `/etc/ssh/sshd_config` includes the files in `/etc/ssh/sshd_config.d/`, which lets you keep your changes in a separate small file. There is a detail that causes confusion: the SSH daemon uses the first value it finds for each setting, and it reads those files in alphabetical order. A file named `10-hardening.conf` is therefore read before `50-cloud-init.conf`, so your settings win. A file named `99-hardening.conf` might lose to an earlier file that sets the opposite.

### Close the doors you do not use

A firewall with a **default-deny** policy blocks everything unless a rule allows it. This is safer than the reverse, because forgetting a rule leaves a service unreachable, which you notice, instead of leaving it exposed, which you do not. On Ubuntu the friendly front end is `ufw`. Open only the ports in your plan: here SSH from the admin network and HTTPS from everyone. When you build a rule set over SSH, add the SSH rule before you switch the firewall on, or you will cut off your own connection.

Mandatory access control is a second layer. SELinux on RHEL-family systems and AppArmor on Ubuntu and Debian confine each program to the files and actions its policy allows, so a compromised web server cannot read everything on the disk. When a service fails to start under one of them, the correct response is to read the denial in the log and adjust the policy or file labels. Turning the protection off removes the confinement for every service on the machine.

Finally, check what is actually listening and what starts at boot, and disable what the plan does not need. Then compare the result with your baseline. A scanner such as OpenSCAP or Lynis can produce a report, but a scanner finding is a question, not an order: understand each one before you change anything.

### In practice

Update and install the minimum on Ubuntu:

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y nginx ufw fail2ban chrony unattended-upgrades
```

Harden SSH in a drop-in file, test it with `sshd -t` (which checks the configuration without applying it), and only then reload. Keep your current session open and confirm a second login works before you close it:

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
EOF
sudo sshd -t && sudo systemctl reload ssh
```

The service is called `ssh` on Ubuntu and Debian and `sshd` on RHEL-family systems. Allow the ports from the plan and nothing else:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow proto tcp from 192.0.2.0/24 to any port 22
sudo ufw allow 443/tcp
sudo ufw enable
```

Check what is listening (`ss -tulpn` lists TCP and UDP listeners with their programs) and which unit files are enabled to start at boot:

```bash
sudo ss -tulpn
systemctl list-unit-files --state=enabled
```

Check the access-control status with `getenforce` on RHEL-family systems, which prints Enforcing, Permissive or Disabled, or with `sudo aa-status` on Ubuntu.

### Common mistakes

- Hardening a remote server over SSH without keeping a way back in, then locking yourself out.
- Disabling SELinux or AppArmor because a service fails, instead of reading the denial in the audit log or journal.
- Opening a firewall port "temporarily" and leaving it open.
- Making changes by hand that are not in the automation, so the next rebuild is different.

### Key ideas

- Automate the build with an installer file, an image or `cloud-init`, then configuration management, so the server can be rebuilt and checked.
- Install a minimal set of packages and apply updates before configuring.
- Harden SSH: keys, no root login, named `sudo` accounts. Drop-in files are read alphabetically and the first value wins.
- Use a default-deny firewall, add the SSH rule before enabling it, and keep SELinux or AppArmor active.
- Verify what listens and what starts at boot, and compare the result with the baseline.

### Key terms

- **Hardening**: reducing a system's attack surface by removing, restricting and securing what it does not need.
- **Attack surface**: all the ways an attacker could try to reach or abuse a system.
- **Default deny**: a firewall policy that blocks everything not explicitly allowed.
- **Idempotent**: safe to run repeatedly, with the same result each time, as automation should be.

## Lesson 3: Deploy services

`web-01` now has a patched, hardened base, but it does not yet do anything for the company. This lesson installs and configures the service users will actually reach, and does it so that the service starts reliably after every reboot, runs with no more power than it needs, encrypts its traffic, and stays reachable only as planned.

### Run each service with the least power it needs

A web server is exposed to the network, so assume it will one day be attacked. If the process runs as root, whoever takes it over owns the machine. If it runs as a dedicated unprivileged user, such as `www-data` for nginx on Debian and Ubuntu, they gain only what that user may touch. This is the principle of **least privilege**: give a service or person only the access needed for the job. Packages usually create the service account for you. A custom application needs one made on purpose, along with a systemd unit that names it.

systemd also offers sandboxing options for a unit that limit what the process can see. `ProtectSystem=strict` makes most of the file system read-only to it, and `Restart=on-failure` brings it back if it crashes. The command `systemd-analyze security <unit>` scores a unit's exposure so you can see which options are still missing.

### Serve the application through nginx

For the intranet, nginx plays one of two roles. It may serve static files straight from disk, or it may act as a **reverse proxy**: it accepts the user's HTTPS connection, handles the encryption, and passes the request on to the application, which listens only on `localhost` and so cannot be reached directly from the network. The proxy arrangement is common because the application then needs no TLS code of its own, and the firewall needs to open only port 443. In either case the nginx configuration lives in a small file for the site, and the redirect from port 80 is a short server block that answers every request with a permanent redirect to the same address on HTTPS.

### Put application data on its own volume

Imagine the intranet stores uploaded files and one day a user uploads far more than expected. If those files share a disk with the operating system, the disk fills, logging stops, services fail to write, and the machine can stop working altogether. Giving the data its own filesystem confines the damage to the application. With LVM, which you met in the storage modules, you create a logical volume in a volume group, format it, mount it at `/srv/app`, and record it in `/etc/fstab` so that it returns after a reboot. Mount options also help: `nodev` stops the volume from holding device files and `nosuid` stops set-user-ID programs on it from taking effect, which removes tricks an attacker with write access might try.

### Encrypt what users send

Traffic to an intranet carries sign-ins and internal data, so it must be encrypted. **TLS** does that, using a **certificate**, a signed file that proves the server really is `intranet.example.com` and lets the browser set up an encrypted connection. A certificate comes from a certificate authority. Companies often run an internal one that their devices already trust, and public sites commonly use Let's Encrypt, which issues certificates automatically through a tool such as `certbot`. For intranet pages, which are used only inside the company, the internal authority is usually the answer, and that is one of the dependencies you should have asked about during planning.

Plain HTTP on port 80 should do nothing except send visitors to HTTPS, using a redirect in nginx's configuration. Certificates expire, commonly after months, so renewal must be automated or put in a runbook with an owner. An expired certificate is one of the most common causes of an outage that nobody predicted.

### Change safely and verify from outside

Two habits prevent most deployment accidents. First, test a configuration before you apply it. `nginx -t` checks the syntax and prints the file and line of an error, and `nginx` then keeps running the old configuration until you reload, so a typo cannot take the site down. Second, read the logs right after a change, while you still remember what you changed.

The second habit is to test from the user's side. From the server itself, `curl localhost` may succeed even though the firewall blocks everyone else. After every deployment, request the site from a different machine on the network that users are on. Keep configuration in version control so every change has an author and a date, and keep secrets such as passwords and API keys out of it, in a secrets store or a protected file that only the service reads.

### In practice

A minimal redirect for port 80 in nginx looks like this. `$host` and `$request_uri` are variables that nginx fills in with the name and path the visitor asked for, so a request for `http://intranet.example.com/wiki` is answered with a pointer to the same page over HTTPS:

```nginx
server {
    listen 80;
    server_name intranet.example.com;
    return 301 https://$host$request_uri;
}
```

Create a dedicated volume. These commands assume `/dev/vdb` is a new, empty disk, so confirm that with `lsblk` first, because `pvcreate` and `mkfs` destroy what is on the device:

```bash
sudo pvcreate /dev/vdb
sudo vgcreate vg_app /dev/vdb
sudo lvcreate -n lv_data -L 20G vg_app
sudo mkfs.xfs /dev/vg_app/lv_data
sudo mkdir -p /srv/app
echo '/dev/vg_app/lv_data /srv/app xfs defaults,nodev,nosuid 0 0' | sudo tee -a /etc/fstab
sudo mount -a
```

`mount -a` mounts everything in `fstab`, so a typo shows up now and not at the next reboot. Test and apply the web server configuration, then confirm the service runs:

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl enable --now nginx
systemctl status nginx --no-pager
journalctl -u nginx --since "10 minutes ago" --no-pager
```

`enable --now` starts the service immediately and also at every boot. From another machine, check the response and the certificate's dates and subject:

```bash
curl -I https://intranet.example.com
openssl s_client -connect intranet.example.com:443 -servername intranet.example.com </dev/null 2>/dev/null | openssl x509 -noout -dates -subject
```

The first prints the response headers, where `HTTP/2 200` means success. The second connects, fetches the certificate and prints when it starts and expires.

### Common mistakes

- Running an application as root because it was easier.
- Putting passwords or API keys inside unit files or in Git.
- Forgetting `enable`, so the service works until the first reboot and then does not return.
- Testing only from the server itself, not from a client on the user network.

### Key ideas

- Run services as their own unprivileged users and sandbox custom units, following least privilege.
- Give application data its own filesystem or logical volume, mounted through `/etc/fstab` with restrictive options.
- Use TLS with a certificate from a trusted authority, redirect HTTP to HTTPS, and plan certificate renewal.
- Test configuration before reloading, read the logs afterwards, and enable services so they survive reboots.
- Verify from a user's network, and keep secrets out of version control.

### Key terms

- **Unit**: a systemd configuration object that describes a service, mount or other resource.
- **TLS certificate**: a signed file that proves a server's identity and enables encrypted connections.
- **Least privilege**: giving a service or user only the access it needs.
- **Logical volume**: a flexible block of storage managed by LVM.

## Lesson 4: Monitor and back up

Three weeks after launch, the intranet's disk fills up on a Sunday night and the site stops answering. Nobody notices until Monday morning, and then it turns out that the only backup is on the same disk. Two missing pieces, monitoring and tested backups, caused both problems. This lesson covers how to make `web-01` tell you when it is unwell and how to be sure you can bring it back.

### Monitor the service first, then the host

There are two things to watch. **Host metrics** describe the machine: CPU, memory, disk space, load and whether any systemd units have failed. **Service checks** describe what users experience: does `https://intranet.example.com/health` return a success within a few seconds? Start with the second, because a server can look perfectly healthy while the application on it is broken, and users only care about the application. Host metrics then explain why a check failed and warn you before it does.

Monitoring tools, which earlier modules discussed, collect these numbers on a schedule and keep a history. The history matters as much as the alert: knowing that the disk grew 2 GB a day for a month turns "the disk is full" from a surprise into something you predicted.

### Alert on what a person must act on

An **alert** is a message that a human must respond to. Good alerts have lead time, so the threshold should fire while there is still room to fix the problem. "Disk above 85 percent" gives you days; "disk full" gives you minutes. Failed backups and expiring certificates are in the same category.

Too many alerts are as bad as too few. If a channel gets fifty messages a day and forty-nine need no action, people stop reading it, and the fiftieth, the real one, is missed. For each alert, ask who receives it, what they should do, and whether anyone would be woken for it. An alert addressed to one person's mailbox has no answer when that person is on holiday, so send it to a team rota.

### Keep logs where they survive

Logs are your evidence after something goes wrong, and a failing server may take its own logs with it. Send logs to a central collector so they outlive the machine, and keep them for however long your policy requires. Locally, **log rotation** compresses and removes old log files on a schedule. Without it, a log file grows until it fills the disk. That is the Sunday-night failure from the start of this lesson, and it is common enough that the sixth lesson uses it as an exercise. The systemd journal can be made persistent so that it survives a reboot, rather than living only in memory.

### Back up, then prove you can restore

A **backup** is a copy of data kept so you can recover after loss. The rule that matters most is that a backup is only valid once you have restored from it. A backup job that reports "success" tells you the program ran. It does not tell you the files are complete, readable, or decryptable with a password you still have. People find out at the worst moment.

The **3-2-1 rule** gives a sensible shape: keep three copies of the data, on two different kinds of storage, with one copy off site. A backup on the same disk as the data protects against deleted files but not a failed disk. A backup in the same room protects against neither fire nor theft. For `web-01`, back up the application data in `/srv/app`, the configuration in `/etc`, any database dump, and the automation repository, which together are what you need to rebuild.

Encrypt backups and restrict who may read them, because a backup holds a complete copy of your data and an attacker who steals it has everything. That creates a different risk: if the only copy of the encryption password lives on the server being backed up, losing the server loses the backups too. Store it separately, in the company's password manager or vault.

A restore test has two parts worth separating. The first is getting the data back: can you list the snapshots, find last night's, and write a file to a scratch directory? The second is getting the service back: if `web-01` were lost completely, could a new machine be built from the automation, the data restored onto it, and the site answering again? Test the second on a schedule too, because it is the one that the RTO describes and it depends on things a file restore never touches, such as DNS, certificates and the backup password.

Finally, schedule restore tests and time them. If the plan promised an RTO of four hours and a full restore takes six, you have found a problem on a quiet day rather than during an incident.

### In practice

Make the journal persistent and check that rotation is configured. Creating `/var/log/journal` lets journald store logs on disk (with its default `Storage=auto` setting), and `logrotate --debug` shows what it would do without changing any files:

```bash
sudo mkdir -p /var/log/journal
sudo systemctl restart systemd-journald
sudo logrotate --debug /etc/logrotate.conf
```

Run a health check from cron or a systemd timer and report the result to your monitoring system. `--fail` makes `curl` exit with an error on an HTTP failure, and `echo $?` prints the exit code, where 0 means success:

```bash
curl --fail --silent --max-time 10 https://intranet.example.com/health >/dev/null
echo $?
```

Check disk, memory and failed units yourself while you set up the alerts:

```bash
df -h /srv/app
free -h
systemctl --failed
```

Create an encrypted, deduplicated backup with a tool such as `restic`, then list snapshots and restore one folder to a test location. Run these as root, because the password file is in `/root`. `restic init` is needed only once, to create the repository:

```bash
export RESTIC_REPOSITORY=sftp:backup@backup01.example.com:/backups/web-01
export RESTIC_PASSWORD_FILE=/root/.restic-pass
restic init
restic backup /srv/app /etc
restic snapshots
restic restore latest --target /tmp/restore-test --include /etc/nginx
```

Then rehearse restoring to a fresh server and write down how long it took. Compare that with the RTO in your plan.

### Common mistakes

- Believing a backup works because the job reports success, without ever restoring from it.
- Keeping backups on the same server or the same storage array as the data.
- Alerts that go to one person's mailbox, or to nobody.
- Storing the backup password or key only on the server being backed up.

### Key ideas

- Monitor the service as users see it and the host's resources, and keep history so you can see trends.
- Alert only on conditions a person must act on, with enough lead time, and send them to a team.
- Collect logs centrally and rotate them so they do not fill the disk.
- Apply the 3-2-1 rule, cover data and configuration, and encrypt backups with a key stored elsewhere.
- Test restores on a schedule and compare the time they take with the RTO.

### Key terms

- **Monitoring**: collecting and checking metrics, logs and service status over time.
- **Alert**: a notification that something needs human attention.
- **3-2-1 rule**: three copies, two media types, one off site.
- **Restore test**: recovering data from a backup to prove it works and to measure how long it takes.

## Lesson 5: Handover documentation and certification map

`web-01` works, it is hardened, monitored and backed up, and you know exactly how all of it fits together. That knowledge sits in your head, which is the problem. The job is finished only when the people who will support the server can operate it without you, and you can show what you have learned to an employer. This lesson covers the handover and then turns to your career.

### What a handover pack contains

A **handover pack** is the set of documents and evidence that lets another team run a system. Put yourself in the position of a support engineer who gets an alert at 03:00 for a server they have never seen. What do they need? They need an overview and a simple diagram showing what the server is for and what it connects to. They need the hostname, IP addresses and DNS names, the installed software and versions, and a link to the automation that built it. They need to know how it is patched, monitored and backed up, how to restore it, who owns it, and who to contact.

Add the **runbooks** you wrote in the documentation module, which are step-by-step procedures for recurring tasks: restarting a service, renewing a certificate, restoring from backup and handling a full disk. Finish with a list of known risks and open items, such as "certificate renewal is manual until the automation ticket is done". Being honest here helps the support team far more than a pack that makes everything sound finished.

### Evidence that the requirements were met

In the first lesson you wrote the requirements as a checklist. Now go back through it and attach **evidence** to each item: the baseline scan report for hardening, a screenshot of the monitoring dashboard for alerts, and the output of the restore test with its timing for backups. Evidence turns "I believe it is done" into something a reviewer can check. It also protects you: if someone later asks whether the server met the plan, you can show that it did on the day you handed it over.

### Walk the team through it

A document nobody has tried is a guess. Sit with the support team, walk through the pack, and have someone follow a runbook for real, such as restarting nginx or restoring one file. Their questions show where your writing assumed knowledge they lack. Fix those places while you still remember what you meant.

Then close the loop formally. Update the change ticket with the final state, agree the date on which the server enters **support**, meaning responsibility passes to the support team, and plan a short review a few weeks later to catch what only real use reveals.

### From capstone to career

This path was built to match what entry-level Linux roles ask for, and a capstone like this is the material for an interview answer. Roles that use these skills include Linux system administrator, junior systems engineer, IT support engineer with Linux duties, and junior DevOps or site reliability engineer.

Certifications give employers a standard way to compare candidates. **CompTIA Linux+** (version 8 at the time of writing) covers system management, services and user management, security, automation and scripting, and troubleshooting. **LPIC-1** from the Linux Professional Institute is two exams, 101 and 102, covering system architecture, installation and package management, commands and the shell, filesystems, administrative tasks, essential system services, networking and security. **RHCSA**, the Red Hat Certified System Administrator, is a hands-on exam on Red Hat Enterprise Linux (version 10 at the time of writing) covering users and groups, storage, systemd, networking and SELinux. **LFCS**, the Linux Foundation Certified System Administrator, is also hands-on, across operations deployment, networking, storage, essential commands, and users and groups. Cloud certifications such as AWS Cloud Practitioner or Azure Fundamentals build on the cloud modules, and Red Hat's Ansible-based engineer credential, which requires RHCSA, builds on automation.

Treat the capstone as a lab for any of these. Each objective list asks you to do things such as configure a firewall, manage storage with LVM, set file permissions, schedule jobs, and fix a service that will not start. You have now done each of those on `web-01`, so rebuild it from your notes on a fresh virtual machine and time yourself. Where you have to look something up, you have found the topic to revise. The hands-on exams, RHCSA and LFCS, reward this kind of practice in particular, because they test whether you can complete tasks on a live system and not whether you recognise an answer.

Choose by reading each exam's published objectives against the jobs you want, not by name. Objectives change from version to version, so check the vendor's current list before you start studying.

### In practice

Gather the facts for the pack from the server itself, so the document matches reality and not memory. `hostnamectl` prints the name and operating system, `ip -br addr` gives a short table of addresses, and the last command lists scheduled jobs and timers:

```bash
hostnamectl
ip -br addr
cat /etc/os-release
systemctl list-unit-files --state=enabled --no-pager
sudo ufw status verbose
crontab -l; systemctl list-timers --no-pager
```

Commit the pack to Git beside the Ansible repository and link the ticket.

For interviews, prepare a short story from this capstone, one project and one fault you solved. Describe the problem, what you did, what you checked and what you would do differently. "I installed Linux" tells an interviewer little. "I built a hardened web server to a written baseline, proved a restore against a four-hour target, and handed it over with runbooks" tells them a lot.

### Common mistakes

- Handing over a server with documentation that only its builder understands.
- Skipping the walkthrough, so the first real incident is also the first time anyone reads the runbook.
- Choosing a certification by its name and not by checking its exam objectives against the job you want.
- Describing a project in interviews as "I installed Linux" instead of the problem, decisions and result.

### Key ideas

- A handover pack gives the support team an overview, addresses, versions, the automation, procedures, contacts and known risks.
- Include runbooks, and attach evidence to each requirement from the plan.
- Walk the support team through it and let them try a runbook before you close the change.
- Certifications such as Linux+, LPIC-1, RHCSA and LFCS map to this path. Check current exam objectives before studying.
- Describe your work in interviews as a problem, your decisions and the result.

### Key terms

- **Handover pack**: the documents and evidence that let another team run a system.
- **Exam objectives**: the published list of skills a certification tests.
- **Evidence**: output, reports and test results that show a requirement was met.
- **Support transition**: the point where responsibility for a system passes to the support team.

## Lesson 6: A live game day: resolve an injected failure and write it up

Building a server is half the job. The other half is fixing it when it breaks, calmly and in order, and leaving a record that makes the next failure shorter. The best way to learn that is to practise it on purpose. A **game day** is a planned exercise in which someone breaks a system deliberately so the team can find and fix the fault under realistic conditions, without real users harmed. This lesson shows how to run one on a copy of `web-01` and how to write it up.

### Set up the exercise safely

Run a game day only on a lab or a staging copy, never on a server real users depend on. Before anything is broken, agree three things in writing. The **scope** says which server and which kinds of failure are allowed. The **time box** is a fixed limit on how long the exercise may run. The **stop signal** is a word or message that ends it at once if something unexpected happens.

There are three roles. The **facilitator** injects the failure and answers questions the responder asks, but does not give the answer away. The **responder** diagnoses and fixes. The **scribe** writes down what happens with real times, because a timeline written afterwards from memory is always wrong in the details. On a small team one person may play two roles, but the scribe is worth a separate person.

### A fixed order for diagnosis

Under stress, people jump to a fix. A fixed order stops that. First, confirm the symptom yourself: reproduce what the user reported with `curl` and see what you get. Second, ask what changed recently, because most faults follow a change. Third, read the logs. Fourth, form one hypothesis, a specific guess such as "the application cannot write because the disk is full". Fifth, change one thing to test it. Sixth, check again. Writing each step down as you go keeps you honest and gives the scribe something to record.

Changing one thing at a time matters more than speed. If you change three settings and the problem disappears, you do not know which one fixed it, and you may have left two harmless-looking mistakes behind.

### Restore service first, then find the cause

When users are affected, the priority is to get them working again. Digging for the root cause while the site is down serves your curiosity and not them. A temporary fix is acceptable if you say that it is temporary and note the follow-up, for example deleting an oversized log to free space now and fixing the rotation after the service is back. Once service is restored, return to the question of why it happened and what would have caught it sooner.

### Common injected failures

A facilitator can choose from faults that real servers suffer from. A service stopped or disabled. A typo in a configuration file, which `nginx -t` finds. A full disk, or a disk with free space but no free **inodes** (the records that track files, which can run out when there are millions of tiny files). A changed file permission, or an SELinux or AppArmor denial after files were moved. A firewall rule that blocks a port. A mount missing after a reboot, so the application writes to the wrong disk. Each one has a quick check in the commands below, which is why practising them builds skill.

### Make the exercise realistic but fair

A good injected failure is one that real servers suffer from and that can be found with the tools the team already has. It should not be a trick or a puzzle with a hidden answer. The facilitator should also have a way back: before breaking `web-01`, note the exact change made, so that if the responder is stuck at the end of the time box, the facilitator can undo it and walk through the diagnosis together. A game day that ends in "we never found it" and no explanation teaches nothing. One that ends with the facilitator showing the cause and the quickest way to find it teaches a great deal.

### Write it up without blame

End with a written account of what happened. A **blameless write-up** describes the sequence of events, the impact, the cause, and what the system and the process allowed, and it does not name a person as the problem. The reason is practical. If people are punished for mistakes, they hide them, and the organisation never learns. If the report asks "why did our setup allow this?", the answers are things you can fix: a missing alert, an untested runbook, a log with no rotation.

A useful write-up has a short summary of the impact, a timeline with real times, the root cause, what worked, what did not, and a list of actions with an owner and a date each. An action without an owner is a wish.

### In practice

Start with the user's view and the service. `curl -I` fetches only the headers, `systemctl status` shows whether the unit is running, and `ss -tlnp` lists listening TCP ports with their processes:

```bash
curl -I http://localhost/
systemctl status nginx --no-pager
sudo ss -tlnp | grep -E ':80|:443'
```

Read recent errors from the journal and from nginx's own log:

```bash
sudo journalctl -u nginx -p err --since "15 min ago" --no-pager
sudo tail -n 30 /var/log/nginx/error.log
```

Test the configuration before reloading it. `nginx -t` names the file and line of a mistake:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

Check the usual resource causes. `df -h` shows space, `df -i` shows inodes, `du` finds what is using the space, and the last line checks permissions and the firewall:

```bash
df -h
df -i
sudo du -xh /var --max-depth=2 | sort -h | tail -n 10
ls -ld /var/www/app && sudo ufw status verbose
```

Confirm the fix the way a user would, then check again after a few minutes. Keep the write-up short and use real times from the scribe's notes:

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

### Key ideas

- Agree scope, a time box and a stop signal first, and run game days only on a lab or staging copy.
- Use three roles: facilitator, responder and scribe.
- Diagnose in order: confirm the symptom, check recent changes, read logs, form one hypothesis, change one thing, check again.
- Restore service first and find the root cause second, noting any temporary fix.
- Finish with a blameless write-up that has a timeline, the cause and actions with owners.

### Key terms

- **Game day**: a planned exercise that breaks a system on purpose for practice.
- **Fault injection**: deliberately causing a failure to test detection and recovery.
- **Time box**: a fixed limit on how long the exercise may run.
- **Blameless write-up**: an incident report that focuses on causes and fixes, not on individuals.

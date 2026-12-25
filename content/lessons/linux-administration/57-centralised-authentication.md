# Module 57: Centralised Authentication

Creating a local account on every server does not scale. People join and leave, passwords change, and an account forgotten on one server stays a way in. Centralised authentication keeps users and groups in one directory and lets every server ask it who may log in. This module covers LDAP and Kerberos, the SSSD service that connects Linux to them, and how to join a server to a directory with `realmd`. One example runs through all five lessons: a company with the domain `example.com`, a directory server, and a Linux server `app01` that must let an employee called Alice log in.

## Lesson 1: Why central identity

A new employee, Alice, joins the company and needs to log in to twelve Linux servers. With local accounts someone signs in to each server, runs `useradd`, sets a password and adds her to the right groups, twelve times. Months later she changes teams, then leaves, and the same twelve visits are needed to change and finally remove her access. Any visit that is forgotten leaves a working account behind. This lesson explains what goes wrong with local accounts as a fleet grows, what a central directory is, and how a Linux server decides where an account comes from. By the end you can describe the two jobs a login system does and find out which of them is failing on a given server.

### The trouble with local accounts

Every Linux server keeps its own list of users in `/etc/passwd`, password hashes in `/etc/shadow`, and groups in `/etc/group`. These files know nothing about other servers. That causes three practical problems.

The first is work and delay. Each change must be repeated on every server, and when an employee leaves, the time between their last day and the removal of their last account is a security gap. The second is inconsistency: the same person can have different passwords, group memberships and even different numbers on different machines. Linux identifies the owner of a file by a number, the **user ID (UID)**, not by name. If Alice is UID 1001 on `app01` and UID 1004 on `files01`, then a shared file system mounted on both shows her files as belonging to a different person on one of them. The third is a lack of one place to look: to answer "who can log in to our servers?" you would have to collect the files from all of them.

### What a directory is

A **directory** is a central database of users, groups and other objects such as computers, which servers query over the network instead of reading local files. Three products are common. Microsoft Active Directory is the standard in Windows-based companies. FreeIPA, sold by Red Hat as Identity Management, is a directory built for Linux. OpenLDAP is a general-purpose directory server that you assemble yourself. With one of these in place, Alice's account exists once. Disabling it there removes her from all twelve servers at the next lookup, and her UID is the same everywhere because the directory stores it.

### Two jobs: who is this, and is the proof valid

A login actually involves two separate questions, and Linux answers them with different parts. **Identity** answers "who is this user, and what groups are they in?". It supplies the user's UID, home directory, shell and group list. **Authentication** answers "is the password, or other proof, that this person supplied valid?". A directory can do both, but the server asks them separately, which is useful when you diagnose problems: a user who is found by the identity lookup but still cannot log in has an authentication problem, and one who is not found has not even reached that stage.

### How a Linux server chooses where to look

Identity lookups go through the **Name Service Switch (NSS)**. Programs such as `ls -l`, which turns a UID into a name, ask the C library for the user, and the library consults `/etc/nsswitch.conf` to decide which sources to ask and in what order. A line in that file reads:

```
passwd: files sss
```

This means: look in the local files first, and if the user is not found there, ask **SSSD** (`sss`), the System Security Services Daemon, which you meet in lesson 3 and which talks to the directory. The `group:` line works the same way. Local accounts such as `root` are therefore always answered from files, even if the network is down.

Authentication goes through **PAM (Pluggable Authentication Modules)**. When you log in, the login program or `sshd` runs a stack of PAM modules listed in files under `/etc/pam.d/`. One of them, `pam_sss`, passes the password to SSSD, which checks it with the directory. So NSS answers "who", PAM answers "is it really them", and both end in SSSD.

### Look at it on a real server

You cannot see a directory user by reading `/etc/passwd`, because the account is not stored there. The command that follows the NSS configuration, and so sees every source, is `getent`:

```bash
getent passwd alice
id alice
grep -E '^(passwd|group|shadow):' /etc/nsswitch.conf
```

`getent passwd alice` prints the user in the same colon-separated format as `/etc/passwd`, whichever source supplied it. `id alice` prints her UID, primary group and all group memberships. The `grep` shows which sources the server is configured to use. If Alice is a directory user, `getent` and `id` find her while `grep alice /etc/passwd` finds nothing, and that is normal.

Keep one or two local administrator accounts on every server. If the directory or the network is unreachable, local files still work, and those accounts are how you log in to repair it.

### In practice

- A colleague says "Alice's account does not exist on `app01`" because `grep alice /etc/passwd` returned nothing. You run `getent passwd alice` and it shows her, so the account exists and the server is working as designed.
- Two servers disagree about who owns a shared directory. `ls -ln` (numeric IDs) shows the same number but the names differ, which tells you the two servers resolve that UID from different sources.
- While planning a migration, you decide to keep a local `breakglass` administrator on each server, with a long password in the team's password manager, in case the directory is down.

### Common mistakes

- Removing every local account, then being locked out when the directory or network is down.
- Reading `/etc/passwd` to check for a directory user. Use `getent passwd` instead.
- Letting UIDs differ for the same person across servers.
- Treating identity and authentication as one thing, which makes failures harder to diagnose.

### Key ideas

- Local accounts must be created, changed and removed on every server, which is slow, inconsistent and easy to forget.
- A directory holds users and groups once, and servers ask it, so one change reaches every server.
- Identity answers who the user is and which groups they have. Authentication checks the proof they supplied.
- NSS (`/etc/nsswitch.conf`) chooses the sources for identity lookups, and PAM chooses how logins are checked. SSSD serves both.
- `getent` and `id` show directory users, and local files do not.

### Key terms

- **Directory**: a central database of users, groups and other objects.
- **UID**: the number Linux uses to identify a user and the owner of files.
- **NSS**: the Name Service Switch, which decides where lookups are answered from.
- **PAM**: the framework that handles login authentication.
- **Identity provider**: the service that supplies user and group information.

## Lesson 2: LDAP concepts

When Alice's server asks "who is `alice`?", it needs a language for asking a directory, and a way to describe where in the directory the answer lives. That language is LDAP. You will rarely write LDAP by hand once a server is joined to a domain, but you will read it in logs and configuration files, and you will use it to test whether a directory answers at all. This lesson explains how a directory is organised, how to name an entry, how a client connects securely and how to ask a question with `ldapsearch`.

### A directory is a tree

LDAP, the Lightweight Directory Access Protocol, is the standard way to read and search a directory. Active Directory and FreeIPA both speak it, which is why Linux can use either. The data is shaped like a tree, similar to the folders on a disk. Each item is an **entry**: a person, a group, a computer, or a container that holds others. Companies usually make containers called organisational units, so that all people sit in one branch and all groups in another.

### Names, bases and attributes

Every entry has a unique **distinguished name (DN)**, which spells out its position from the leaf up to the root:

```
uid=alice,ou=People,dc=example,dc=com
```

Read it from the right. `dc=com` and `dc=example` are domain components, the top of the tree, built from the company's domain name `example.com`. `ou=People` is the organisational unit that holds people, and `uid=alice` names the entry. The top entry that a search starts from is the **base DN**, here `dc=example,dc=com`. A search limited to `ou=People,dc=example,dc=com` looks only in that branch, and a wrong base is the most common reason for an empty result.

An entry holds **attributes**, named values such as `uid` (the login name), `cn` (common name, her full name), `mail`, `uidNumber` (the Linux UID) and `memberOf` (the groups she belongs to). **Object classes**, such as `posixAccount`, define which attributes an entry must or may have. An entry of class `posixAccount` carries the UID, GID, home directory and shell that Linux needs, which is why Linux can build a normal account from it.

### Connecting, and keeping the password private

A client connects and then **binds**, meaning it authenticates to the directory. The bind can be anonymous, or use a DN and password. Many directories refuse anonymous searches, so a server usually binds as a low-privilege reader account, for example `cn=reader,dc=example,dc=com`.

A plain LDAP bind sends the password across the network in clear text, where anyone on the path can read it. LDAP uses TCP port 389 by default, and port 636 for LDAP wrapped in TLS, called **LDAPS**. A client can also connect on port 389 and then upgrade the connection with **StartTLS**. Use one of the two, always. The client must trust the certificate authority that signed the directory's certificate, otherwise the encrypted connection fails, so copy the authority's certificate to the server and point the client configuration to it.

### Searching with a filter

A search has a base, a scope (the entry only, one level, or the whole subtree below it, which is the default for `ldapsearch`), a **filter** that selects entries, and the attributes you want back. A filter is written in parentheses: `(uid=alice)` matches one person, `(objectClass=posixGroup)` matches every Unix group and `(&(uid=alice)(mail=*))` matches Alice only if she has a mail attribute.

The client tool is `ldapsearch`, in the `ldap-utils` package on Debian and Ubuntu and `openldap-clients` on RHEL-family systems:

```bash
ldapsearch -x -H ldaps://ldap.example.com \
  -D "cn=reader,dc=example,dc=com" -W \
  -b "dc=example,dc=com" "(uid=alice)" cn mail uidNumber
```

Each part has a purpose. `-x` selects simple authentication (a DN and password) instead of the SASL mechanisms. `-H` is the server's address. `-D` is the DN to bind as, and `-W` prompts you for its password. Do not use `-w`, which takes the password as an argument and exposes it in the process list and shell history. `-b` is the base to search from, the filter follows, and the names at the end limit which attributes are returned. A good result is an entry beginning `dn: uid=alice,ou=People,dc=example,dc=com` followed by the three attributes. If you get "Can't contact LDAP server", look at DNS, firewalls and the certificate. If you get a result of zero entries, check the base and the filter.

What LDAP does not do is single sign-on by itself. It stores and returns data, and a password check is done by binding as that user. Kerberos, in lesson 4, provides the ticket-based single sign-on.

### In practice

- Before joining `app01` to the directory, you run the `ldapsearch` above from it. It fails with a certificate error, so you install the company's certificate authority first. Joining without that test would have hidden the cause.
- A search for `(uid=alice)` returns no entries. Searching with the filter `(cn=Alice*)` finds her under a different branch, so the base DN in the configuration was too narrow.
- You find `-w 'Pa55word'` in a monitoring script. You change it to read the password from a file with `-y`, restricted to `600`, and change the password because it has been exposed.

### Common mistakes

- Sending a simple bind over plain `ldap://`, which exposes the password.
- Using the wrong base DN, so the search returns nothing.
- Forgetting that the client must trust the directory's certificate authority, or TLS fails.
- Putting the bind password on the command line with `-w`, where it is visible in the process list. Use `-W`.

### Key ideas

- A directory is a tree of entries, each named by a distinguished name that spells out its position.
- The base DN is where a search starts, and is usually built from the domain name.
- Attributes hold the data and object classes define which attributes an entry has.
- Binding authenticates to the directory. Always protect it with LDAPS on port 636 or StartTLS.
- `ldapsearch` tests a directory with a bind DN, a base and a filter.

### Key terms

- **DN**: the unique full name of a directory entry.
- **Base DN**: the entry a search starts from.
- **Attribute / objectClass**: a piece of data on an entry, and the type that defines which attributes it may have.
- **Bind**: authenticating to the directory.
- **StartTLS**: upgrading a plain LDAP connection to TLS.

## Lesson 3: SSSD

Alice's server `app01` now knows that a directory exists, but a program such as `sshd` does not speak LDAP. Something on the server has to translate "who is alice?" and "is this password right?" into directory requests, and keep working when the network is slow. That component is SSSD. This lesson explains what it does, how its configuration file is organised, how to switch the server over to it, and why a change you made in the directory may not show up at once.

### What SSSD does

SSSD, the System Security Services Daemon, runs on the Linux server and sits between the system and one or more remote directories: LDAP servers, Kerberos, FreeIPA and Active Directory. Programs ask the normal system way, through NSS and PAM from lesson 1, and SSSD answers from the directory. It also keeps a **cache** of recent lookups and, if you allow it, of password verification. Cached data means the server is quick, because most lookups never leave the machine. It also means a user who has logged in before can still log in for a while when the directory cannot be reached, which is called working offline.

### The configuration file

SSSD reads `/etc/sssd/sssd.conf`. For safety the file must be a regular file that only root (or the user SSSD runs as) can access, which in practice means owned by root with mode `600`. If it has any other permissions SSSD refuses to start. This is a common first failure when you create the file by hand.

The file is divided into sections. The `[sssd]` section lists the `services` SSSD should run (normally `nss, pam`) and the `domains` it should use. Each domain then has its own `[domain/<name>]` section. A minimal one for our company:

```ini
[sssd]
services = nss, pam
domains = example.com

[domain/example.com]
id_provider = ldap
auth_provider = ldap
ldap_uri = ldaps://ldap.example.com
ldap_search_base = dc=example,dc=com
cache_credentials = True
```

In a domain, three settings pick the back ends. `id_provider` says where identities come from (the identity job of lesson 1), `auth_provider` where passwords are checked (the authentication job), and `access_provider` who is allowed to log in at all. Identity providers include `ldap`, `ipa`, `ad` and `proxy`; authentication providers add `krb5`; and access providers add `permit`, `deny` and `simple`, a provider that allows or denies users from lists. The default access provider is `permit`. If you leave `auth_provider` out, SSSD uses the `id_provider` where it can, which is why Active Directory and FreeIPA configurations are short: the one provider does everything. The settings `ldap_uri` and `ldap_search_base` tell the LDAP provider where the directory is and where to search.

Two more options change how users look. `cache_credentials = True` stores a hash of each password after a successful login so the user can authenticate offline. `use_fully_qualified_names = True` makes users appear as `alice@example.com` instead of `alice`. The default in `sssd.conf` is `False`, except for trusted domains and subdomains, where it is `True`, because a forest can contain several domains with an `alice` each. A domain configured by `realm join` may already have it set, so read the generated file. Either is acceptable, but be consistent, since scripts and sudo rules will refer to whichever one you choose.

### Connecting the system to SSSD

Starting the daemon is not enough. The system's lookups and logins must be told to use it. That is the job of `nsswitch.conf` (an `sss` entry on the `passwd` and `group` lines) and of a PAM stack that includes `pam_sss`. You should not edit these by hand. On the RHEL family a tool called `authselect` selects a ready-made profile, and on Debian and Ubuntu installing `libnss-sss` and `libpam-sss` sets up NSS and PAM, and `pam-auth-update` manages the PAM files.

Home directories are the last piece. A directory user has no home on the server the first time they log in, and without one the login is poor or fails. The module `pam_mkhomedir` creates the directory at first login. On RHEL it is a feature of the `authselect` profile (`with-mkhomedir`), and on Debian and Ubuntu you enable it with `pam-auth-update --enable mkhomedir`.

On a RHEL-family server the whole sequence is:

```bash
sudo chown root:root /etc/sssd/sssd.conf
sudo chmod 600 /etc/sssd/sssd.conf
sudo authselect select sssd with-mkhomedir
sudo systemctl enable --now sssd
```

The `chown` and `chmod` give the file the ownership and mode SSSD insists on. `authselect select sssd with-mkhomedir` writes the NSS and PAM configuration, and the last command starts SSSD now and at every boot. Then test with `id alice`.

### Why a change does not show up at once

Suppose an administrator adds Alice to the `linux-admins` group in the directory, and she still cannot use sudo on `app01`. The server is not wrong: SSSD answered from its cache, which expires after a configured time. To make it fetch fresh data now, clear the cache:

```bash
sudo sss_cache -E
```

`-E` marks everything in the cache as expired, so the next lookup goes to the directory. You can invalidate only one user or group with `-u alice` or `-g linux-admins`. Clearing the cache is also the first thing to try when a user appears with old group memberships.

### In practice

- You write `sssd.conf` with your editor and `systemctl start sssd` fails. `journalctl -u sssd` says the file permissions are wrong, and `chmod 600` fixes it.
- A new group was created in the directory an hour ago but `getent group linux-admins` shows nothing. You run `sudo sss_cache -E` and look again.
- After editing the file to add a second domain you forget to restart SSSD, and nothing changes. `sudo systemctl restart sssd` loads it.

### Common mistakes

- Wrong permissions on `sssd.conf`, so the service fails at start.
- Editing the configuration and not restarting `sssd`.
- Expecting a directory change to show at once. SSSD returns cached data until it expires or you run `sss_cache`.
- Using plain `ldap://` without TLS.

### Key ideas

- SSSD connects NSS and PAM to remote directories and caches the answers, so logins can work offline.
- `/etc/sssd/sssd.conf` must be owned by root with mode `600`.
- A `[domain/<name>]` section names the identity, authentication and access providers.
- `authselect` (RHEL) and `libnss-sss`, `libpam-sss` and `pam-auth-update` (Debian and Ubuntu) connect the system to SSSD. Enable mkhomedir so first logins get a home.
- `sss_cache -E` makes the next lookup ask the directory.

### Key terms

- **SSSD**: the daemon that connects Linux login and lookups to remote directories.
- **id_provider / auth_provider**: where identities and passwords come from.
- **authselect**: the RHEL-family tool that selects NSS and PAM profiles.
- **Cache**: SSSD's local copy of recent lookups and credentials.

## Lesson 4: Joining a domain with realmd

In lesson 3 you wrote the SSSD configuration yourself. For Active Directory and FreeIPA that is a lot of detail to get right, because the server also has to be registered in the domain and given credentials of its own. The tool `realmd` does all of it with one command. This lesson first explains Kerberos, the ticket system a join sets up, then shows the join, the access rules to set afterwards and how to leave.

### Kerberos in one picture

**Kerberos** is the ticket-based authentication system used by Active Directory and FreeIPA. Alice proves who she is once, with her password, to a server called the **KDC (Key Distribution Center)**, which belongs to the domain. The KDC gives her a ticket-granting ticket. Whenever she then connects to a service, such as a file server or a database, her computer shows that ticket to the KDC and receives a small ticket for that service. The service trusts the ticket without ever seeing her password. This is why you type your password once in the morning and get access to many services, and why the password never travels to each of them.

Three practical rules follow from this design. A Kerberos domain is called a **realm** and is written in capitals, `EXAMPLE.COM`, in Kerberos commands. Tickets carry timestamps, so Kerberos is strict about time: by default a clock difference of more than five minutes between a client and the KDC makes authentication fail, and it appears as a confusing error. Keep the server's clock right with `chrony`. Finally, a server that joins a domain gets its own identity. The join creates a **machine account** in the directory and stores the server's secret in a **keytab** file, `/etc/krb5.keytab`, which lets the server prove who it is to the domain.

### Preparing the server

The join needs the right packages and the domain's DNS servers. Domain controllers advertise themselves through DNS, so a server that does not use the domain's DNS cannot find the domain at all. On Ubuntu the documented packages for Active Directory are:

```bash
sudo apt install sssd-ad sssd-tools realmd adcli
```

and on the RHEL family the equivalents are `realmd`, `sssd`, `adcli`, `oddjob`, `oddjob-mkhomedir` and `samba-common-tools`. Install them, set the server's DNS to the domain's servers, and check the clock with `chronyc tracking`. These packages bring the SSSD parts and Kerberos tools with them; `adcli` is the helper `realmd` uses to create the machine account in Active Directory, and `sssd-tools` provides maintenance commands for SSSD. Doing these three checks before the join takes a minute, and saves the most common failures, because a join that stops halfway can leave a half-created machine account behind.

### Discover, join and verify

The sequence has four steps:

```bash
realm discover example.com
sudo realm join --user=administrator example.com
realm list
id alice@example.com
```

`realm discover` looks up the domain's DNS records, contacts a domain controller, and prints what it found: the domain name, whether it is Active Directory or FreeIPA, and which packages and software `realmd` will use. If it finds nothing, stop here and fix DNS. `realm join` creates the machine account using the credentials of an account allowed to add computers, prompts for that account's password, writes the Kerberos configuration and `sssd.conf`, and starts SSSD. `realm list` shows the joined domain, the login format and the current access policy. `id alice@example.com` proves the identity lookup works end to end. On Ubuntu the join does not set up home directory creation, so run `sudo pam-auth-update --enable mkhomedir` afterwards.

For a FreeIPA domain, `ipa-client-install` is the FreeIPA-native alternative to `realm join` and is the better choice there.

### Decide who may log in

After a join, the default policy lets any account in the domain log in to the server. On a database server that is far more than you want. `realmd` can restrict this. First deny everyone, then permit one group:

```bash
sudo realm deny --all
sudo realm permit --groups 'linux-admins@example.com'
```

`realm deny --all` removes all domain users from the login list, and `realm permit --groups` adds the named group back. Check the result in `realm list`. Use `realm permit --withdraw` to remove a name later. This controls who may log in, not what they may do after that: sudo rights still come from `sudoers` or the directory.

### Getting a ticket by hand

Once joined, ticket handling is mostly automatic, but you can use it directly to test:

```bash
kinit alice@EXAMPLE.COM
klist
```

`kinit` asks for Alice's password and obtains her ticket-granting ticket. `klist` lists the tickets she holds, with their start and expiry times. If `kinit` fails with a clock skew error, fix the time first. Writing the realm in lower case here is a mistake, because realm names are case-sensitive in Kerberos. You rarely need `kinit` for ordinary logins, since SSSD obtains a ticket when the user logs in with a password. It is useful when you want to prove that Kerberos works on its own, separately from SSH or PAM, which cuts the troubleshooting in lesson 5 in half. `kdestroy` discards the tickets again.

### Leaving cleanly

To decommission a server or move it to another domain:

```bash
sudo realm leave example.com
```

This deconfigures the local machine, so SSSD stops using the domain and the local login settings for it are removed. By default it leaves the machine account in the directory. Add `--remove`, or give `--user` with an account allowed to delete computers (which implies `--remove`), and it also removes or disables the machine account, after prompting for a password. Do this before you delete a server, so the directory does not slowly collect accounts for machines that no longer exist, and so nobody later reuses the old name by accident. A server that was destroyed without leaving can still be cleaned up by deleting its computer object in the directory tools.

### In practice

- You build `app01`, run `realm discover example.com` and nothing comes back. The server was using the cloud provider's default DNS. You point it at the domain controller and the discover works.
- The join fails with a clock skew error because the server's time is eight minutes ahead. You fix chrony and rerun the join.
- Auditors ask who can log in to `app01`. `realm list` shows `permitted-groups: linux-admins@example.com`, which answers the question in one line.

### Common mistakes

- Using the wrong DNS server, so the domain is not found.
- A clock that is more than five minutes out, which makes `kinit` and the join fail.
- Writing the realm in lower case in Kerberos commands.
- Leaving every domain user able to log in to every server after a join. Use `realm permit` or an access control rule.

### Key ideas

- Kerberos issues tickets after one password check, so services never see the password. Its default tolerance for clock difference is five minutes.
- Joining creates a machine account and a keytab, and `realmd` also writes the Kerberos and SSSD configuration.
- `realm discover` needs the domain's DNS. Then `realm join` and `realm list` do and confirm the join.
- Restrict logins after joining with `realm deny --all` and `realm permit --groups`.
- `realm leave` removes the server cleanly, and `ipa-client-install` is the native route for FreeIPA.

### Key terms

- **realmd**: the tool that discovers and joins a domain.
- **Kerberos / KDC**: ticket-based authentication and the server that issues tickets.
- **Keytab**: a file holding the machine's Kerberos key.
- **Realm**: the Kerberos name of a domain, in capital letters.
- **Machine account**: the directory entry that represents a joined server.

## Lesson 5: Troubleshooting logins

On Monday morning Alice reports that she cannot log in to `app01`. The message she sees ("Permission denied") says almost nothing, and the cause could be the network, the clock, the directory, her password or a rule that blocks her. If you guess, you will change settings at random. This lesson gives you an order to check things in, so each test rules out a whole layer and you find the cause in a few minutes.

### Work from the bottom up

Think of the login as a chain: the server must reach the directory over the network and DNS, the clocks must agree, the server must find Alice's identity, her password or ticket must be accepted, and finally the rules must allow her in. A failure at one link makes every later link fail too, so start at the bottom and stop at the first thing that is wrong.

**Network and DNS.** Directory servers are located through DNS **SRV records**, which name the hosts that provide a service, such as `_ldap._tcp.example.com` and `_kerberos._tcp.example.com`. Check them with:

```bash
dig +short SRV _ldap._tcp.example.com
```

An empty answer means the server cannot find the domain, and nothing above it can work. Fix DNS first.

**Time.** Run `chronyc tracking`, or `timedatectl`, and look at the offset. Anything near five minutes will break Kerberos, and a virtual machine that was suspended or restored from a snapshot is a classic way to end up there. If the offset is large, fix time synchronisation before you touch anything else, because the same error can make every later check look like a different problem.

**Is SSSD up and online?** `sudo sssctl domain-status example.com` prints whether the domain is online, which server SSSD is using, and when it last connected. An offline domain means SSSD is serving cached data only, and points you back to the network. A domain that is online while the user still cannot log in tells you the network is fine and moves your attention up the chain.

### Identity before authentication

Now check that the server can see Alice at all:

```bash
getent passwd alice@example.com
id alice@example.com
```

If these return nothing, the identity lookup is failing, and her password is irrelevant: the server cannot even say who she is, so no password could be matched to her. Causes include the wrong search base, a missing `sss` entry in `nsswitch.conf`, a stale cache, or a user name form that does not match `use_fully_qualified_names` (try the other form). If they return her, move up a link: the identity works, so the problem is authentication or access.

### Authentication, then access

A user who exists but cannot log in has one of: a wrong or expired password, a locked or expired account, or a Kerberos problem such as a time error. Test it without opening a new SSH session, so a failure does not strand you:

```bash
su - alice@example.com
```

If the password is accepted here but SSH still refuses, look at access. Several independent rules can refuse a valid user: the `access_provider` in `sssd.conf`, the `realm permit` list, `sshd` settings such as `AllowGroups`, and SELinux denials. Check them one at a time. `realm list` shows the realm login policy, `sshd -T | grep -i allow` shows what the SSH daemon enforces, and in `journalctl` you will see lines naming the rule that refused her.

### Reading the logs

SSSD writes a log per component in `/var/log/sssd/`: `sssd_nss.log`, `sssd_pam.log` and one for each domain. By default they say little. In the domain section, set `debug_level = 6`, restart SSSD and repeat the failed login, and the domain log shows the directory conversation: which servers SSSD contacted, which search it sent and why it was refused. Reading the lines around the moment of the failed login is usually enough. Remember to lower it afterwards, because the logs grow quickly and may contain user names you would rather not keep long. For service-level errors such as a bad configuration file, read the journal:

```bash
sudo journalctl -u sssd --since "10 minutes ago"
```

### The whole sequence

The checks above, in order, as one block you can run on `app01`:

```bash
sudo sssctl domain-status example.com
getent passwd alice@example.com
dig +short SRV _ldap._tcp.example.com
chronyc tracking
sudo journalctl -u sssd --since "10 minutes ago"
```

The commands run roughly from the bottom of the chain up: the status of the domain, then the identity, the DNS records, the clock and finally the service's own messages. Because stale data is such a common cause, clear the cache with `sudo sss_cache -E` before you start digging into logs, especially if the user's group was changed recently. Finally, never change PAM files by hand while troubleshooting. A mistake can lock every user out, including you. Use `authselect` or `pam-auth-update`, and keep a root session open in a second window while you test.

### In practice

- Alice cannot log in. `sssctl domain-status` says the domain is offline, `dig` returns nothing, and you find that someone changed the server's DNS. You restore it, and her login works again without touching SSSD.
- `getent passwd alice@example.com` finds her but SSH still refuses. `sshd -T | grep allowgroups` shows only `ops`, so you add `linux-admins` to the `AllowGroups` line.
- A user was added to a group yesterday and has no access. After `sss_cache -E` the group appears.

### Common mistakes

- Changing PAM files by hand, which can lock every user out. Use `authselect` or `pam-auth-update`, and keep a root session open while testing.
- Blaming the password when the user lookup is the failing step.
- Forgetting the cache after changing a group on the server.
- Testing only from the console. Check SSH too, because `sshd` has its own rules.

### Key ideas

- A login is a chain: DNS and network, time, identity, authentication, then access. Test in that order and stop at the first failure.
- `dig` for SRV records, `chronyc tracking` and `sssctl domain-status` check the first links.
- If `getent` or `id` does not find the user, the problem is identity, not the password.
- A valid user can still be refused by `access_provider`, `realm permit`, `sshd` rules or SELinux.
- Raise `debug_level` temporarily, read `/var/log/sssd/` and the journal, and clear the cache with `sss_cache -E`.

### Key terms

- **SRV record**: a DNS record that points to the servers for a service.
- **sssctl**: the tool that reports the state of SSSD domains.
- **debug_level**: the SSSD setting that controls log detail.
- **Offline mode**: SSSD serving cached credentials when the directory is unreachable.

# Module 57: Centralised Authentication

Creating a local account on every server does not scale. People join and leave, passwords change, and an account forgotten on one server stays a way in. Centralised authentication keeps users and groups in one directory and lets every server ask it who may log in. This module covers LDAP and Kerberos, the SSSD service that connects Linux to them, and how to join a server to a directory with `realmd`.

## Lesson 1: Why central identity

Picture a company with forty Linux servers and a team of admins. On Monday a new administrator, Alice Reyes, starts work. On Friday a contractor, Bob, leaves. If every server keeps its own list of accounts, someone has to log in to forty machines to create Alice and forty machines to remove Bob, and any machine that gets missed becomes a quiet hole. A central identity system removes that work: every person gets one account, one password and one place where access is switched off. By the end of this lesson you should be able to explain what a local account is and where it lives, what changes when accounts move to a directory, and how Linux decides where to look a user up.

### How a Linux server knows its users

Every Linux server has a small built-in user database made of plain files. `/etc/passwd` lists each account with its user name, its numeric **user ID (UID)**, its primary group, its home directory and its login shell. `/etc/group` lists the groups and their members. `/etc/shadow` holds the password hashes and can be read only by root. When you log in, the system looks you up in these files, checks the password you typed against the hash, and starts a shell running with your UID.

The numbers matter more than the names. Files on disk do not store the name `alice`. They store the UID, and `ls -l` translates the number back into a name by looking it up. This is harmless on one machine. It becomes a problem as soon as machines share anything. Suppose `web01` created Alice as UID 1001 and `db01` created her as UID 1002. If both mount the same network share, a file Alice saved from `web01` appears on `db01` as owned by UID 1001, which on that server may be someone else entirely. Local accounts drift apart like this because each server hands out the next free number on its own.

### What a directory changes

A **directory** is a database built for looking things up: users, groups, computers and other objects stored in one place that many servers can query. Common products are Microsoft Active Directory, FreeIPA (Red Hat's identity management system) and OpenLDAP. Instead of forty copies of Alice's account there is one entry, and each server asks the directory about her when she tries to log in.

This gives you three things at once. Creating a user is done once, and every server can see her. Disabling Bob is done once, and he is refused everywhere the next time he tries. And the UID is stored in the directory, so it is the same on every server, which fixes the shared-storage problem above.

Two separate questions are involved when someone logs in, and Linux keeps them apart. **Identity** answers "who is this user, and which groups are they in?". **Authentication** answers "is the password or ticket this person presented valid?". A directory can answer both, but Linux asks them through different mechanisms, and when a login fails it helps to know which of the two failed. The rest of the module follows this split.

### Name Service Switch and PAM

The part of Linux that answers identity questions is the **Name Service Switch (NSS)**. Programs do not read `/etc/passwd` themselves. They call a library function, and NSS decides which sources to consult, in which order, according to `/etc/nsswitch.conf`. A line such as this one means "look in the local files first, then ask SSSD":

```
passwd: files sss
```

SSSD is the service you will meet in lesson 3. The same file has lines for `group` and `shadow`, and a user who exists only in the directory is found through the `sss` source, not in any file.

The part that answers authentication questions is **PAM (Pluggable Authentication Modules)**. When you run `ssh` or `sudo`, the program calls PAM, and PAM runs a stack of small modules listed in files under `/etc/pam.d/`. One of those modules, `pam_unix`, checks local passwords. Another, `pam_sss`, passes the password to SSSD, which checks it against the directory. Because the programs only talk to PAM, the same login works for SSH, the console and `sudo` without any of them knowing where the accounts live.

### Keep a way in when the directory is gone

Centralising has one cost: the directory is now something every login depends on. If the network between a server and the directory fails, or the directory itself is down, directory users cannot log in. For that reason, keep one or two local administrator accounts on each server, with strong passwords or SSH keys, that work without any directory. Admins sometimes call this a break-glass account. It is used rarely, but without it a directory outage can lock you out of the machines you need to repair it.

### In practice

- You suspect a user comes from the directory, not from a file. `getent` goes through NSS, so it asks every source in order, and shows you the answer the system itself would see:

```bash
getent passwd alice
id alice
grep -E '^(passwd|group|shadow):' /etc/nsswitch.conf
```

- A local user appears in `/etc/passwd` and in the `getent` output. A directory user appears in `getent passwd` and `id` but not in the file. If `grep alice /etc/passwd` finds nothing while `getent passwd alice` prints a line, the account comes from the directory.
- The output of `getent passwd` has seven fields separated by colons, for example `alice:*:10001:10001:Alice Reyes:/home/alice:/bin/bash`. The `*` stands in for the password, which the system never exposes this way. The third field is the UID, and it should be the same on every server.

### Common mistakes

- Removing every local account, then being locked out when the directory or network is down.
- Reading `/etc/passwd` to check for a directory user. Use `getent passwd` instead.
- Letting UIDs differ for the same person across servers, which breaks file ownership on shared storage.
- Treating identity and authentication as one thing, which makes failures harder to diagnose.

### Key ideas

- Local accounts live in `/etc/passwd`, `/etc/shadow` and `/etc/group` on each server, so each server has its own copy and its own UIDs.
- A directory keeps users and groups in one place, so adding or disabling a user is done once and UIDs agree everywhere.
- Identity (who is this, which groups) and authentication (is this credential valid) are separate questions that Linux answers through NSS and PAM.
- `/etc/nsswitch.conf` lists where identity lookups go. `files sss` means local files first, then SSSD.
- Keep a local administrator account as a way in when the directory is unreachable.

### Key terms

- **Directory**: a central database of users, groups and other objects.
- **UID**: the number that identifies a user on disk and in running processes.
- **NSS**: the Name Service Switch, which decides where lookups are answered from.
- **PAM**: the framework that handles login authentication through a stack of modules.
- **Identity provider**: the service that supplies user and group information.

## Lesson 2: LDAP concepts

When a server needs to find Alice in a directory, it needs a language to ask in. That language is LDAP, the Lightweight Directory Access Protocol, the standard way to read and search a directory. Active Directory and FreeIPA both speak it, and so does OpenLDAP. By the end of this lesson you should be able to read a directory entry, understand how its name is built, run a search against a server, and explain why the connection must be encrypted.

### A directory is a tree of entries

LDAP does not store data in tables the way a spreadsheet or a relational database does. It stores **entries** arranged in a tree, like folders on a disk. An entry could be a person, a group, a computer or a container that holds other entries. Alice's entry might sit inside a container called `People`, which sits inside the company's top-level entry.

Every entry has a **distinguished name (DN)**, which is its full path from the entry up to the root, written from the most specific part on the left. For Alice it could be `uid=alice,ou=People,dc=example,dc=com`. Read it from left to right as "the entry whose user ID is alice, in the organisational unit (`ou`) called People, in the domain `example.com`". The pieces are `dc` for domain component, `ou` for organisational unit, `uid` for user ID and `cn` for common name. The top of the tree is called the **base DN**, and it is usually built from the company's DNS name: `example.com` becomes `dc=example,dc=com`.

### What an entry holds

An entry carries data as **attributes**, each a name with one or more values. A user entry typically has `uid` (the login name), `cn` (the full name), `mail`, `uidNumber` and `gidNumber` (the numeric IDs Linux needs), `homeDirectory` and `loginShell`. A group entry has a list of its members. Every entry also has **object classes**, which define what kind of entry it is and which attributes it must or may have. An entry with the object class `posixAccount` is allowed to carry the Linux fields `uidNumber` and `homeDirectory`. This is why a directory can be shared by Linux and other systems: each system reads the attributes it understands.

When SSSD answers "who is alice?", it is reading these attributes and building the `passwd` line from them. The `uidNumber` becomes the UID, the `homeDirectory` becomes the home, and so on. Active Directory stores users a little differently and does not always hold Linux numbers, so an AD-aware SSSD can compute UIDs from the user's security identifier instead. Lesson 3 returns to this.

### Groups and membership

Linux decides what a user may do largely through groups, so the directory must carry them as well. A group is an entry too. It lists its members either as a set of `member` attributes holding each member's full DN (the style used by Active Directory) or as `memberUid` attributes holding plain login names (the older POSIX style). SSSD reads whichever your directory uses and builds the `group` lines that `id alice` shows. This is how `alice` ends up in `linux-admins` on all forty servers at once: someone adds her to one group entry and every server sees it the next time its cache refreshes.

### Connecting, binding and searching

A client talks to the server over TCP. Plain LDAP uses port 389. LDAP over TLS, called **LDAPS**, uses port 636 and encrypts from the first byte. A client may also connect on 389 and then switch to encryption with a command called **StartTLS**. Whichever you choose, use one of them. The first thing most clients do is a **bind**, which is LDAP's word for authenticating. A bind may be anonymous, or it may present a DN and a password. In a simple bind that password is sent as it is, so on an unencrypted connection anyone watching the network can read it. This is the most common LDAP mistake.

After binding, the client **searches**. A search has a base (where in the tree to start), a scope (just that entry, its direct children, or the whole subtree below it) and a **filter** that selects entries. The filter `(uid=alice)` matches entries whose `uid` is alice. Filters can be combined: `(&(objectClass=posixAccount)(uidNumber>=10000))` means "Linux accounts with a UID of at least 10000". The server returns the matching entries, usually in a text format called LDIF.

### What LDAP is not

LDAP stores and retrieves data. It does not give you single sign-on. If every server asks LDAP to check Alice's password each time, she still types it every time, and each check is a bind that carries her password to the directory. The ticket system in lesson 4, Kerberos, is what lets her prove who she is once and then reach many services without sending the password again. Many real directories use both: LDAP for the data, Kerberos for the proof. Keep the split in mind when you troubleshoot, because "the directory has her entry" and "she can sign in" are different facts.

### In practice

- Search a directory for one user over TLS. The client tool is in the package `ldap-utils` on Debian and Ubuntu, and `openldap-clients` on RHEL family systems:

```bash
ldapsearch -x -H ldaps://ldap.example.com \
  -D "cn=reader,dc=example,dc=com" -W \
  -b "dc=example,dc=com" "(uid=alice)" cn mail uidNumber
```

- `-x` selects simple authentication, `-H` gives the server address, `-D` is the DN to bind as, `-W` prompts for its password, and `-b` is the search base. The filter follows, and the names after it list the attributes to return, so the output stays short.
- The answer is LDIF, which looks like this. If it contains `numEntries: 0`, the filter or the base is wrong:

```
dn: uid=alice,ou=People,dc=example,dc=com
cn: Alice Reyes
mail: alice@example.com
uidNumber: 10001

# numEntries: 1
```

### Common mistakes

- Sending a simple bind over plain `ldap://`, which exposes the password.
- Using the wrong base DN, so the search returns nothing.
- Forgetting that the client must trust the certificate authority that signed the directory's certificate, or TLS fails.
- Putting the bind password on the command line with `-w`, where it is visible in the process list. Use `-W`.

### Key ideas

- A directory is a tree of entries. Each entry's DN is its full path, and the base DN is the top of the tree.
- Attributes hold the data and object classes say which attributes an entry may have. Linux reads attributes such as `uidNumber` and `homeDirectory`.
- LDAP uses port 389, port 636 for LDAPS, or StartTLS on 389. Always encrypt.
- A client binds, then searches with a base and a filter such as `(uid=alice)`.
- LDAP stores the data. It does not by itself give single sign-on.

### Key terms

- **DN**: the unique full name of a directory entry.
- **Base DN**: the entry a search starts from.
- **Attribute / objectClass**: a piece of data on an entry, and the type that defines which attributes it may have.
- **Bind**: authenticating to the directory.
- **StartTLS**: upgrading a plain LDAP connection to TLS.

## Lesson 3: SSSD

Linux does not speak LDAP or Kerberos on its own when you run `ls -l` or log in over SSH. It needs a service in the middle that talks to the directory, remembers recent answers and hands results to NSS and PAM. On modern distributions that service is SSSD, the System Security Services Daemon. By the end of this lesson you should be able to write a basic SSSD configuration, explain what each provider setting does, and wire SSSD into NSS and PAM so that directory users can log in.

### Why a daemon sits in the middle

You could configure each program to talk to the directory directly, but then every program would open its own connection and fail on its own when the directory was slow. SSSD is one background service that holds the connection, asks the server, and caches what it learns. NSS and PAM talk to SSSD on the local machine, and SSSD talks to the network. The cache has a big practical benefit. If a laptop leaves the office or a link drops, users who have logged in before can usually still log in, because SSSD can check their password against a stored copy. This is called working in **offline mode**, and it returns to normal when the directory is reachable again.

### The configuration file

SSSD is configured in `/etc/sssd/sssd.conf`. The file has strict rules: it must be owned by root with mode `600`, because it can contain a bind password, and SSSD refuses to start if the permissions are looser. It is organised in sections. The `[sssd]` section lists the services SSSD should run, usually `nss, pam`, and the `domains` it should use. Then there is one `[domain/<name>]` section for each directory.

Inside a domain section, three settings, called providers, say where each job is done. `id_provider` says where identities come from, `auth_provider` where passwords are checked, and `access_provider` who is allowed to log in. Typical values are `ldap` for a plain LDAP directory, `krb5` for Kerberos, `ipa` for FreeIPA, `ad` for Active Directory and `simple` for a list of allowed users and groups. The `ad` and `ipa` providers bundle the right settings for those products, so you write far less. Other useful settings are `ldap_uri` and `ldap_search_base`, which say where the directory is and where to search, and `cache_credentials = True`, which allows the offline logins described above.

### User names and IDs

With `use_fully_qualified_names = True`, directory users appear as `alice@example.com` and you type that full form. This avoids a clash when a local `alice` and a directory `alice` both exist. Setting it to `False` lets people use the short name. Many sites choose full names for safety and shorten them for users with a suffix setting or with the `ssh` client's configuration.

For Active Directory, the `ad` provider does not read UIDs from the directory by default. With ID mapping on (the default), SSSD computes a stable UID from each user's security identifier, so every server joined to the domain computes the same number for the same person. If the directory does store real Linux UIDs, you switch ID mapping off with `ldap_id_mapping = False` and SSSD reads them from the `uidNumber` attribute instead. Either way the goal is the same: one number per person, everywhere.

### What happens when Alice logs in

Putting the pieces together shows why each setting exists. Alice runs `ssh alice@web01.example.com`. The SSH daemon asks the system who `alice` is, and NSS passes the question to SSSD because `sss` is on the `passwd` line. SSSD looks in its cache, and if the answer is missing or too old it asks the directory and stores what comes back. Then `sshd` calls PAM to check the password. The `pam_sss` module hands it to SSSD, which asks the `auth_provider` to verify it, and consults the `access_provider` to see whether she may log in at all. If everything agrees, PAM creates the home directory if `mkhomedir` is enabled and `sshd` starts her shell. Each of those hand-offs is a place where a login can fail, which is exactly what lesson 5 uses.

### Wiring SSSD into NSS and PAM

SSSD does nothing for logins until NSS and PAM point at it. `/etc/nsswitch.conf` needs `sss` on its `passwd` and `group` lines, and the PAM stack must include `pam_sss`. Editing these by hand is error-prone, so use the distribution's tool. On RHEL family systems, `authselect` selects a ready-made profile that sets both. On Debian and Ubuntu, installing the packages `libnss-sss` and `libpam-sss` adds the NSS entries, and `pam-auth-update` manages the PAM stack.

A directory user has no home directory on a new server, so the first login would fail or land in `/`. Both families can create one on first login. On RHEL, add `with-mkhomedir` when selecting the profile and start the `oddjobd` service, which does the creating. On Debian and Ubuntu, run `pam-auth-update --enable mkhomedir`.

### In practice

- A minimal configuration for an LDAP directory in `/etc/sssd/sssd.conf`:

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

- Fix permissions, select the SSSD profile with home-directory creation (RHEL family), and start the services:

```bash
sudo chown root:root /etc/sssd/sssd.conf
sudo chmod 600 /etc/sssd/sssd.conf
sudo authselect select sssd with-mkhomedir
sudo systemctl enable --now oddjobd sssd
```

- After you create a user on the directory server, a server may still say the user does not exist, because SSSD is returning cached answers. Clear the cache and look again:

```bash
sudo sss_cache -E
getent passwd alice@example.com
```

### Common mistakes

- Wrong permissions or ownership on `sssd.conf`, so the service fails at start.
- Editing the configuration and not restarting `sssd`.
- Expecting a directory change to show at once. SSSD returns cached data until it expires or you run `sss_cache`.
- Using plain `ldap://` without TLS.

### Key ideas

- SSSD is one local service that talks to the directory, caches results and answers NSS and PAM.
- `sssd.conf` must be root-owned with mode `600`. It has an `[sssd]` section and a `[domain/<name>]` section per directory.
- `id_provider`, `auth_provider` and `access_provider` say where identities, passwords and access decisions come from.
- `cache_credentials = True` allows offline logins for users who have signed in before.
- NSS needs `sss` on its lines and PAM needs `pam_sss`. Use `authselect` or `pam-auth-update` to set this up, and enable home directory creation.

### Key terms

- **SSSD**: the daemon that connects Linux login and lookups to remote directories.
- **id_provider / auth_provider**: where identities and passwords come from.
- **authselect**: the RHEL-family tool that selects NSS and PAM profiles.
- **Cache**: SSSD's local copy of recent lookups and credentials.

## Lesson 4: Joining a domain with realmd

Setting up SSSD by hand means installing packages, configuring Kerberos, creating an account for the server in the directory, writing `sssd.conf` and editing NSS and PAM. A domain join is that whole checklist, and `realmd` does it in a single command. By the end of this lesson you should be able to explain what Kerberos is and why it needs correct time, join a Linux server to a domain, limit who may log in, and leave the domain again.

### How Kerberos proves who you are

Kerberos is the ticket-based authentication system that Active Directory and FreeIPA use. It solves a problem you have already seen: with plain LDAP, a service checks your password every time, and you type it for every service. In Kerberos you prove your identity once, to a trusted server called the **KDC (Key Distribution Center)**. The KDC gives you a **ticket-granting ticket (TGT)**, which is like a wristband you wear for the day. When you then want to reach a service such as SSH on `web01`, you show the TGT to the KDC and receive a small **service ticket** for that one service. The service accepts the ticket, and your password never crosses the network.

A Kerberos domain is called a **realm** and is written in capital letters by convention, for example `EXAMPLE.COM`. The names are case-sensitive, so `alice@example.com` and `alice@EXAMPLE.COM` are not the same thing in Kerberos commands. Tickets carry timestamps and are valid for a limited time, so Kerberos is strict about the clock. By default, if your server's clock differs from the KDC's by more than five minutes, authentication fails, usually with a message about clock skew. Running `chrony` for time synchronisation on every server is part of any domain join.

### What a join creates

When a server joins a domain, two things happen in the directory and on the server. The directory gets a **machine account** for the server, because in Kerberos computers have identities too. The server receives a **keytab**, a file at `/etc/krb5.keytab` that holds the machine's secret key. The keytab is how the server proves to the KDC that it really is `web01` and not an imposter, so protect it like a password.

Joining also needs DNS to be right. `realmd` finds the domain by asking DNS for **SRV records**, special records that say which servers provide a service, for example `_kerberos._tcp.example.com`. If the server uses a resolver that does not know the domain, discovery fails before it starts. For Active Directory, point the server at the domain's DNS servers.

### What the join does, step by step

It helps to know what the single command hides, because each step can fail on its own. First, `realm join` asks DNS for the domain's SRV records to find a domain controller. Second, it installs any missing packages, using `packagekit` where it can. Third, it uses the administrator account you named to create the computer's machine account in the directory. Fourth, it writes the keytab to `/etc/krb5.keytab`, so the server can authenticate later without a person. Fifth, it writes `/etc/sssd/sssd.conf` with the right provider settings, selects the SSSD profile for NSS and PAM, and starts the service. If a join stops halfway, the message usually names the step, and that tells you whether to look at DNS, the packages, the account's rights or the clock.

### Single sign-on with tickets

Once tickets exist, services can use them. When Alice logs in at a console of a joined server, SSSD obtains her TGT during login, so she can reach other Kerberos-enabled services without typing the password again. For SSH, enable `GSSAPIAuthentication` on the server and client and she can move from `web01` to `db01` with no prompt at all, because her ticket proves who she is. A TGT is valid for a limited time, commonly between ten and twenty-four hours, and `kinit` or a new login renews it.

### Joining with realmd

The sequence is short. First `realm discover` looks up the domain and tells you what it found and which packages it needs. Then `realm join` does the work, using an account allowed to add computers to the domain. The packages differ by family. On RHEL family: `realmd`, `sssd`, `adcli`, `oddjob`, `oddjob-mkhomedir` and `samba-common-tools`. On Debian and Ubuntu: `realmd`, `sssd`, `sssd-tools`, `adcli`, `libnss-sss`, `libpam-sss` and `packagekit`. After a successful join, SSSD is configured and running and `/etc/sssd/sssd.conf` exists. For a FreeIPA domain, the FreeIPA-native tool `ipa-client-install` does the same job and is the usual choice.

### Controlling who may log in

By default, `realm join` allows every user in the domain to log in to the server. That is rarely what you want. A file server for the accounting team should not let the marketing team log in. `realm permit` and `realm deny` change this. The pattern is to deny everyone, then permit a named group, so that access is something you grant on purpose. These commands edit the access settings in `sssd.conf` for you, which is why they are safer than editing PAM. If a user is in the permitted group but still cannot log in, remember that SSSD may be holding a cached copy of the group, so the change reaches the server only after the cache expires or you clear it.

### In practice

- Find the domain, join it, check the result and test a lookup:

```bash
realm discover example.com
sudo realm join --user=administrator example.com
realm list
id alice@example.com
```

`realm discover` prints the realm name, the type of directory and the packages needed. `realm join` asks for the administrator's password. `realm list` shows `configured: kerberos-member` once joined.

- Allow only one group, and everyone else is refused:

```bash
sudo realm deny --all
sudo realm permit --groups 'linux-admins@example.com'
```

- Get a Kerberos ticket by hand to prove the realm and time are right, and look at it:

```bash
kinit alice@EXAMPLE.COM
klist
```

`klist` shows the ticket cache, the principal (`alice@EXAMPLE.COM`) and the TGT with its start and expiry times.

- Leave the domain cleanly, which also removes the server's configuration:

```bash
sudo realm leave example.com
```

### Common mistakes

- Using the wrong DNS server, so the domain is not found.
- A clock that is more than five minutes out, which makes `kinit` and the join fail.
- Writing the realm in lower case in Kerberos commands.
- Leaving every domain user able to log in to every server after a join. Use `realm permit` or an access control rule.

### Key ideas

- Kerberos issues a ticket-granting ticket once, then tickets for services, so passwords are not sent again.
- Realms are written in capitals. A clock difference of more than five minutes breaks authentication by default.
- A join creates a machine account in the directory and a keytab at `/etc/krb5.keytab` on the server.
- `realm discover` uses DNS SRV records, so the server must use the domain's DNS servers.
- After a join, every domain user can log in until you restrict it with `realm permit` and `realm deny`.

### Key terms

- **realmd**: the tool that discovers and joins a domain.
- **Kerberos / KDC**: ticket-based authentication and the server that issues tickets.
- **Keytab**: a file holding the machine's Kerberos key.
- **Realm**: the Kerberos name of a domain, in capital letters.

## Lesson 5: Troubleshooting logins

A directory user types the right password and is refused. Many parts could be at fault: the network, DNS, the clock, SSSD, the directory, PAM, SSH, or a rule that says the user may not log in here. Guessing wastes hours. This lesson gives you an order to work in, from the bottom of the stack to the top, so each check rules out a whole group of causes. By the end you should be able to tell a lookup failure from a password failure from an access refusal, and know which log to read for each.

### Work from the bottom up

A directory login passes through layers, and each layer depends on the one below. The network and DNS must work so SSSD can find the directory. The clock must be right so Kerberos accepts tickets. SSSD must find the user, which is an identity step. The password or ticket must then be accepted, which is the authentication step. Last, a rule must allow this user to reach this machine, which is the access step. If you check from the top, with the password, you may spend an hour on a problem that sits at the bottom. If you check from the bottom, the first failing layer is your answer.

### Network, DNS and time

Start with DNS, because SSSD and `realmd` find directory servers through SRV records such as `_ldap._tcp.example.com` and `_kerberos._tcp.example.com`. If `dig +short SRV _ldap._tcp.example.com` prints nothing, the server is probably using the wrong resolver. Then check the clock with `timedatectl` or `chronyc tracking`. A clock that has drifted more than five minutes makes Kerberos reject tickets, and a virtual machine restored from a snapshot is a classic cause. These two checks take seconds and explain a large share of "nobody can log in" reports.

### Identity: can the system see the user?

Next, ask the identity question directly: `getent passwd alice@example.com` or `id alice@example.com`. If nothing comes back, SSSD cannot find the user, and the password is irrelevant. Possible causes are that SSSD is offline, the search base is wrong, the user is not in the directory, or SSSD is returning an old answer from its cache. `sssctl domain-status example.com` tells you whether SSSD believes the domain is online. A user who exists in the directory but is missing locally often becomes visible after `sss_cache -E` clears stale data.

### Authentication and access

When the lookup works but login still fails, split the problem again. A user who exists but cannot authenticate has a wrong or expired password, a locked or disabled account, or a Kerberos problem. A user who authenticates but is still refused has hit an access rule. Rules can come from several places: the `access_provider` in the domain section of `sssd.conf`, a `realm permit` rule, the SSH setting `AllowGroups` in `/etc/ssh/sshd_config`, or an SELinux denial. The refusal usually shows in the logs rather than in the message the user sees. That is why a user told only "permission denied" cannot tell a wrong password from a deliberate refusal, and why you read the logs instead of repeating the attempt. Check SELinux last, with `sudo ausearch -m avc -ts recent`, and only when the other layers are clean.

### A worked example

Suppose Alice reports on Monday that her login to `web01` fails, while Bob still gets in. The first check, `getent passwd alice@example.com`, prints her entry, so identity works and the network and DNS are fine. Bob and Alice differ only in group membership, so the next suspect is access. `sudo realm list` shows that `web01` permits only `linux-admins@example.com`. Alice was added to that group in the directory this morning, but `id alice@example.com` on `web01` does not list it. SSSD is serving a cached group list. `sudo sss_cache -E` clears it, `id` now shows the group and her login works. The password was never the problem, and finding that took three commands because each one removed a whole layer from the search.

### Reading the logs

SSSD writes a log file for each component in `/var/log/sssd/`, for example `sssd_example.com.log` and `sssd_pam.log`. By default they hold only errors. To see more, set `debug_level` in the domain section, for example to `6`, restart `sssd`, reproduce the failure and read the log. Remember to set it back, because the logs grow quickly. `journalctl -u sssd` shows the service's own messages, such as a bad configuration file. On the SSH side, the authentication log (`/var/log/auth.log` on Debian and Ubuntu, `/var/log/secure` on RHEL family) shows what `sshd` decided.

### In practice

- A typical first pass for "alice@example.com cannot log in":

```bash
sudo sssctl domain-status example.com
getent passwd alice@example.com
dig +short SRV _ldap._tcp.example.com
chronyc tracking
sudo journalctl -u sssd --since "10 minutes ago"
```

- Read the result in order. An offline domain points to the network or DNS. A missing user points to the search base or the cache. A clock offset of many minutes points to time. Clean results on all five suggest an access rule.
- Test a login without opening a new SSH session, which also exercises PAM:

```bash
su - alice@example.com
```

### Common mistakes

- Changing PAM files by hand, which can lock every user out. Use `authselect` or `pam-auth-update`, and keep a root session open while testing.
- Blaming the password when the user lookup is the failing step.
- Forgetting the cache after changing a group on the server.
- Testing only from the console. Check SSH too, because `sshd` has its own rules.

### Key ideas

- Troubleshoot from the bottom up: network and DNS, then time, then identity, then authentication, then access.
- A failed `getent passwd` or `id` means a lookup problem, so look at SSSD, the search base and the cache before the password.
- Access can be refused by `access_provider`, `realm permit`, `sshd` settings or SELinux even when the password is right.
- SSSD logs are in `/var/log/sssd/`. Raise `debug_level` to see more, and `journalctl -u sssd` shows service errors.
- `sssctl domain-status` shows whether the domain is online, and `sss_cache -E` clears stale data.

### Key terms

- **SRV record**: a DNS record that points to the servers for a service.
- **sssctl**: the tool that reports the state of SSSD domains.
- **debug_level**: the SSSD setting that controls log detail.
- **Offline mode**: SSSD serving cached credentials when the directory is unreachable.

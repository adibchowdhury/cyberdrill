# Module 51: Centralised Authentication

Creating a local account on every server does not scale. People join and leave, passwords change, and an account forgotten on one server stays a way in. Centralised authentication keeps users and groups in one directory and lets every server ask it who may log in. This module covers LDAP and Kerberos, the SSSD service that connects Linux to them, and how to join a server to a directory with `realmd`.

## Lesson 1: Why central identity

A central identity system gives every person one account, one password and one place to disable access.

### Key ideas
- With local accounts, each server has its own `/etc/passwd`, `/etc/shadow` and `/etc/group`. Adding or removing a user means touching every server, and UIDs can disagree between servers, which breaks file ownership on shared storage.
- A **directory** stores users, groups and other objects in one place. Common choices are Microsoft Active Directory, FreeIPA (Red Hat Identity Management), and OpenLDAP.
- Two jobs are involved. **Identity** answers "who is this user, and which groups are they in?". **Authentication** answers "is this password or ticket valid?". Linux separates them, so a directory can supply both.
- Linux looks up identities through the Name Service Switch, set in `/etc/nsswitch.conf`. A line such as `passwd: files sss` means "check local files first, then SSSD".
- Linux checks credentials through PAM (Pluggable Authentication Modules). The SSSD PAM module passes the login to the directory.
- Keep one or two local administrator accounts so you can still log in if the directory is unreachable.

### In practice
- See where a user comes from and which source answers:

```bash
getent passwd alice
id alice
grep -E '^(passwd|group|shadow):' /etc/nsswitch.conf
```

- Local users appear in `/etc/passwd`. Directory users appear only through `getent` and `id`, because they are not in the file.

### Common mistakes
- Removing every local account, then being locked out when the directory or network is down.
- Reading `/etc/passwd` to check for a directory user. Use `getent passwd` instead.
- Letting UIDs differ for the same person across servers.
- Treating identity and authentication as one thing, which makes failures harder to diagnose.

### Key terms
- **Directory**: a central database of users, groups and other objects.
- **NSS**: the Name Service Switch, which decides where lookups are answered from.
- **PAM**: the framework that handles login authentication.
- **Identity provider**: the service that supplies user and group information.

## Lesson 2: LDAP concepts

LDAP (Lightweight Directory Access Protocol) is the standard way to read and search a directory. Active Directory and FreeIPA both speak it.

### Key ideas
- A directory is a tree of **entries**. Each entry has a **distinguished name** (DN) that gives its full path, for example `uid=alice,ou=People,dc=example,dc=com`.
- The top of the tree is the **base DN**, usually built from the domain name: `example.com` becomes `dc=example,dc=com`.
- An entry has **attributes**, such as `uid`, `cn`, `mail` and `memberOf`, and **object classes** such as `posixAccount` that say which attributes it can have.
- LDAP uses TCP port 389, and port 636 for LDAP over TLS (LDAPS). A client can also start on 389 and upgrade with **StartTLS**. Always encrypt: a plain bind sends the password in clear text.
- A client connects by **binding**, either anonymously or with a DN and password. Searches use a **filter** such as `(uid=alice)`.
- LDAP stores the data. It does not by itself give single sign-on.

### In practice
- Search a directory for one user over TLS (the client tool is in `ldap-utils` on Debian and Ubuntu, and `openldap-clients` on RHEL):

```bash
ldapsearch -x -H ldaps://ldap.example.com \
  -D "cn=reader,dc=example,dc=com" -W \
  -b "dc=example,dc=com" "(uid=alice)" cn mail uidNumber
```

- `-x` uses simple authentication, `-D` is the bind DN, `-W` prompts for the password, `-b` is the search base.

### Common mistakes
- Sending a simple bind over plain `ldap://`, which exposes the password.
- Using the wrong base DN, so the search returns nothing.
- Forgetting that the client must trust the directory's certificate authority, or TLS fails.
- Putting the bind password on the command line with `-w`, where it is visible in the process list. Use `-W`.

### Key terms
- **DN**: the unique full name of a directory entry.
- **Base DN**: the entry a search starts from.
- **Attribute / objectClass**: a piece of data on an entry, and the type that defines which attributes it may have.
- **Bind**: authenticating to the directory.
- **StartTLS**: upgrading a plain LDAP connection to TLS.

## Lesson 3: SSSD

SSSD, the System Security Services Daemon, is the service that connects Linux to LDAP, Kerberos, FreeIPA and Active Directory. It caches results, so users can still log in briefly if the directory is unreachable.

### Key ideas
- SSSD is configured in `/etc/sssd/sssd.conf`. The file must be owned by root with mode `600`, or SSSD refuses to start.
- The file has a `[sssd]` section listing `domains` and `services` (usually `nss, pam`), and one `[domain/<name>]` section per directory.
- In a domain section, `id_provider` says where identities come from, `auth_provider` where passwords are checked, and `access_provider` who may log in. Values include `ldap`, `krb5`, `ipa`, `ad` and `simple`.
- `cache_credentials = True` lets users who have logged in before authenticate offline.
- `use_fully_qualified_names = True` makes users appear as `alice@example.com`. `False` allows the short name.
- `/etc/nsswitch.conf` needs `sss` on its passwd and group lines, and PAM must include `pam_sss`. On RHEL-family systems `authselect` sets both. On Debian and Ubuntu the `libnss-sss` and `libpam-sss` packages do, and `pam-auth-update` manages PAM.
- To create home directories on first login, enable the mkhomedir feature (`authselect ... with-mkhomedir` on RHEL, `pam-auth-update --enable mkhomedir` on Debian).

### In practice
- A minimal LDAP domain in `/etc/sssd/sssd.conf`:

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

- Fix permissions, enable the service and select the SSSD profile (RHEL family):

```bash
sudo chown root:root /etc/sssd/sssd.conf
sudo chmod 600 /etc/sssd/sssd.conf
sudo authselect select sssd with-mkhomedir
sudo systemctl enable --now sssd
```

- Clear the cache after changing users on the server side:

```bash
sudo sss_cache -E
```

### Common mistakes
- Wrong permissions on `sssd.conf`, so the service fails at start.
- Editing the configuration and not restarting `sssd`.
- Expecting a directory change to show at once. SSSD returns cached data until it expires or you run `sss_cache`.
- Using plain `ldap://` without TLS.

### Key terms
- **SSSD**: the daemon that connects Linux login and lookups to remote directories.
- **id_provider / auth_provider**: where identities and passwords come from.
- **authselect**: the RHEL-family tool that selects NSS and PAM profiles.
- **Cache**: SSSD's local copy of recent lookups and credentials.

## Lesson 4: Joining a domain with realmd

`realmd` discovers a domain and does the whole join in one command: it sets up Kerberos, creates the machine account and writes the SSSD configuration.

### Key ideas
- **Kerberos** is the ticket-based authentication system used by Active Directory and FreeIPA. A user proves their identity once to the **KDC** (Key Distribution Center) and receives a ticket-granting ticket, then gets tickets for services without sending a password again.
- A Kerberos **realm** is written in capital letters, such as `EXAMPLE.COM`. Kerberos is strict about time: by default a clock difference of more than five minutes breaks authentication, so run `chrony`.
- Joining creates a **machine account** and a **keytab** (`/etc/krb5.keytab`) that proves the server's identity to the domain.
- `realm discover` finds the domain using DNS service records, so the server must use the domain's DNS servers.
- The package set differs. On RHEL family: `realmd`, `sssd`, `adcli`, `oddjob`, `oddjob-mkhomedir`, `samba-common-tools`. On Debian and Ubuntu: `realmd`, `sssd`, `sssd-tools`, `adcli`, `libnss-sss`, `libpam-sss`, `packagekit`.
- By default, any domain user may log in after a join. Restrict that with `realm permit`.
- For FreeIPA domains, `ipa-client-install` is the FreeIPA-native alternative to `realm join`.

### In practice
- Discover, join and verify:

```bash
realm discover example.com
sudo realm join --user=administrator example.com
realm list
id alice@example.com
```

- Allow only one group, and then everyone else is denied:

```bash
sudo realm deny --all
sudo realm permit --groups 'linux-admins@example.com'
```

- Get and inspect a Kerberos ticket:

```bash
kinit alice@EXAMPLE.COM
klist
```

- Leave the domain cleanly:

```bash
sudo realm leave example.com
```

### Common mistakes
- Using the wrong DNS server, so the domain is not found.
- A clock that is more than five minutes out, which makes `kinit` and the join fail.
- Writing the realm in lower case in Kerberos commands.
- Leaving every domain user able to log in to every server after a join. Use `realm permit` or an access control rule.

### Key terms
- **realmd**: the tool that discovers and joins a domain.
- **Kerberos / KDC**: ticket-based authentication and the server that issues tickets.
- **Keytab**: a file holding the machine's Kerberos key.
- **Realm**: the Kerberos name of a domain, in capital letters.

## Lesson 5: Troubleshooting logins

When a directory user cannot log in, work from the bottom up: network, time, identity, then authentication, then access.

### Key ideas
- Check **DNS** first. Directory services are found with SRV records, such as `_ldap._tcp.example.com` or `_kerberos._tcp.example.com`.
- Check the **clock** with `timedatectl` or `chronyc tracking`. Kerberos tolerates only a small difference.
- Check **identity**: if `id alice` or `getent passwd alice` returns nothing, SSSD cannot find the user, and authentication is not the problem.
- Check **authentication**: a user who exists but cannot log in has a wrong password, an expired account or a Kerberos problem.
- Check **access**: an `access_provider`, `realm permit` rule, `sshd` setting (`AllowGroups`) or SELinux denial can refuse a valid user.
- SSSD logs are in `/var/log/sssd/`. Raising `debug_level` in the domain section (for example to `6`) shows detail, and `journalctl -u sssd` shows service errors.
- Stale cache is a common cause. `sss_cache -E` clears it, and `sssctl domain-status <domain>` reports whether the domain is online.

### In practice
- A typical sequence:

```bash
sudo sssctl domain-status example.com
getent passwd alice@example.com
dig +short SRV _ldap._tcp.example.com
chronyc tracking
sudo journalctl -u sssd --since "10 minutes ago"
```

- Test a login without opening a new SSH session:

```bash
su - alice@example.com
```

### Common mistakes
- Changing PAM files by hand, which can lock every user out. Use `authselect` or `pam-auth-update`, and keep a root session open while testing.
- Blaming the password when the user lookup is the failing step.
- Forgetting the cache after changing a group on the server.
- Testing only from the console. Check SSH too, because `sshd` has its own rules.

### Key terms
- **SRV record**: a DNS record that points to the servers for a service.
- **sssctl**: the tool that reports the state of SSSD domains.
- **debug_level**: the SSSD setting that controls log detail.
- **Offline mode**: SSSD serving cached credentials when the directory is unreachable.

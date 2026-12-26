---
title: What is DNS, and how does it work?
description: DNS turns names like example.com into the numbers computers use. Learn what happens in a lookup, the record types you will meet, and how to check DNS yourself with nslookup.
date: 2026-12-30
topic: Networking
image: /blog/dns-name-to-number.webp
imageAlt: The name example.com on the left, an arrow, and the documentation address 203.0.113.25 on the right, with the caption "You type a name. Your computer needs a number."
---

DNS, the Domain Name System, turns a name you can remember, like `example.com`, into the numeric address a computer needs to reach that site. It is the phone book of the internet: you look up a name and get a number back.

If you want an IT job, DNS is worth knowing well. When a ping to an address works but the website will not load, DNS is a prime suspect. This guide explains what happens in a lookup, what the main record types mean, and how to check DNS yourself.

![One lookup, step by step: your computer asks a resolver, which asks a root server, then a .com server, then the authoritative server for the name.](/blog/dns-lookup-steps.webp "The four steps of a lookup when nothing is cached yet.")

## Why we need DNS at all

Computers find each other by IP address, a number like `203.0.113.25`. People are bad at remembering numbers, and the number behind a website can change. DNS lets us use names, and lets the owner of a name change the number behind it without telling anyone.

The original design document, [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034), describes the pieces of the system. **Name servers** are "server programs which hold information about the domain tree's structure and set information." **Resolvers** are "programs that extract information from name servers in response to client requests." Those two roles are the whole idea: some machines know the answers, and others go and ask for them.

## What happens when you type a name

Say you open `example.com` and nothing is saved yet. This is the usual path:

1. **Your computer checks its own cache.** Windows keeps a resolver cache. Microsoft's documentation says it holds [entries preloaded from the local Hosts file and any recently obtained resource records](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig), and that it is used to answer quickly before the computer queries its configured DNS servers.
2. **It asks a recursive resolver.** This is the DNS server your computer is set to use, often at your internet provider, your router or your company. "Recursive" means it does the work of finding the answer for you.
3. **The resolver asks a root server.** The root does not know the address. It points to the servers for the top-level domain, here `.com`. IANA says the root is configured as [13 named authorities, a.root-servers.net through m.root-servers.net](https://www.iana.org/domains/root/servers), backed by a network of hundreds of servers in many countries.
4. **The resolver asks a `.com` server,** which points to the servers responsible for `example.com`.
5. **The resolver asks that authoritative server.** "Authoritative" means it holds the real records for the name. It returns the address.
6. **The resolver caches the answer and passes it to your computer,** which connects to the site.

Each answer comes with a **TTL**, time to live. RFC 1034 defines it as ["a time limit on how long an RR can be kept in a cache"](https://www.rfc-editor.org/rfc/rfc1034). That is why a DNS change can seem to take a while to reach everyone: some resolvers keep the old answer until its TTL runs out.

## The record types you will meet

DNS stores facts as **resource records**. Most of these type names come from [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), which describes each in a few words:

| Type | Meaning in RFC 1035 | What you use it for |
|---|---|---|
| A | a host address | The IPv4 address for a name |
| AAAA | (not in RFC 1035; added later) | The IPv6 address for a name |
| CNAME | the canonical name for an alias | Makes one name point to another name |
| MX | mail exchange | Where email for the domain goes |
| NS | an authoritative name server | Which servers are responsible for the domain |
| TXT | text strings | Free text, often used to prove you own a domain |
| PTR | a domain name pointer | Looks up the name for an IP address |

Microsoft's [nslookup page](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup) uses AAAA as the way to ask for IPv6 addresses.

## Try it yourself with nslookup

`nslookup` is built into Windows and is the standard first tool for DNS checks. Microsoft describes it as a tool that [displays information you can use to diagnose DNS infrastructure](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup). Open Command Prompt or PowerShell and try these. They only ask questions and change nothing.

```
nslookup example.com
```

The first parameter is the name to look up. Per Microsoft, if you leave out the second parameter, nslookup uses your default DNS server. To ask a different server, add it:

```
nslookup example.com 1.1.1.1
```

If the two answers differ, your default server may be returning something stale or wrong. To ask for one record type, use `-type`:

```
nslookup -type=MX example.com
nslookup -type=AAAA example.com
```

To go from an address back to a name, give nslookup the address. For an A or PTR query on an IP address, [the name of the computer is returned](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup).

### Reading the errors

Microsoft lists nslookup's error messages. The ones you will meet most:

- **Nonexistent domain:** the name does not exist. Check the spelling first.
- **No records:** the name is valid but has no records of the type you asked for. You may have asked for the wrong type.
- **timed out** or **No response from server:** the server did not answer, or no DNS server is running there. Suspect the server or the path to it, not the name.
- **Server failure** and **Refused:** the server hit an internal problem, or would not serve your request.

### Clearing your own cache

If a name changed but your computer still goes to the old place, clear the Windows resolver cache. Microsoft says `ipconfig /flushdns` [flushes and resets the contents of the DNS client resolver cache](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig), and that `ipconfig /displaydns` shows what is in it:

```
ipconfig /displaydns
ipconfig /flushdns
```

This only affects your own computer. It will not fix a wrong record on the server.

## A support-desk example

Imagine a caller says the intranet page will not open. You check:

1. `ping 8.8.8.8` works, so the network path is fine.
2. `ping intranet` fails with a name error, so you suspect DNS.
3. `nslookup intranet` says "Nonexistent domain" from the default server, so that server does not have the name.
4. You confirm with the team that owns DNS, and escalate with those notes.

Three commands and a clear note beat "the internet is broken". For the full routine, see our guide to [troubleshooting a network problem](/blog/troubleshoot-network-problem-ping-ipconfig-nslookup-tracert). (This example is made up to show the method.)

## Common mistakes

- **Blaming "the network" when it is the name.** If pinging an IP address works and the name does not, test DNS before anything else.
- **Forgetting the cache.** Your computer and the resolver both cache answers, so a fix on the server may not show at once.
- **Asking for the wrong record type.** A name with no MX record has no mail route even if its A record is fine.
- **Experimenting on a live domain.** Practise on a lab or a domain you own, never on someone else's.

## Where to go next

HackLynx's Network Engineering path has a module on DNS, so you can work through it in order. The habit that sticks is running `nslookup` against real names until the output stops looking strange.

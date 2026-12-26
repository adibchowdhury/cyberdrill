---
title: How to troubleshoot a network problem with ping, ipconfig, nslookup and tracert
description: A six-step routine for working out why a computer can't get online, using four built-in Windows commands, with what each result means and what to try next.
date: 2026-12-28
topic: How-to
image: /blog/network-troubleshooting-lead.webp
imageAlt: A dark card that says "My internet is down. Now what?" above a command prompt listing ping 127.0.0.1, ipconfig, ping your gateway, nslookup a website and tracert a website.
---

When "the internet is down", don't guess. Run the same six checks in the same order, from your own computer outward, and **stop at the first one that fails**. That failure tells you which part of the chain is broken: this computer, the local network, the connection to the wider internet, or name lookup. You need nothing installed. Everything below is built into Windows, and you type it into Command Prompt or PowerShell.

This is also the routine help desk and network support staff use all day, and it's what the troubleshooting questions on exams like Network+ are really asking. If you're heading that way, our guide to [getting a help desk job with no experience](/blog/help-desk-job-no-experience) shows where it fits.

## The idea: check one link at a time

A web page reaches you through a chain: your computer, your router, your internet provider, the wider internet, and a server at the other end. Plus a lookup step in the middle, because computers connect to numbers (IP addresses), not names like `example.com`.

If you test the far end first and it fails, you learn almost nothing, because any link could be the cause. If you test the nearest link first and then move one step out each time, the first failure points at the culprit.

![Six numbered steps from ping 127.0.0.1 through ipconfig, ping the gateway, ping a public IP address, nslookup, and tracert, each with the question it answers.](/blog/network-troubleshooting-ladder.webp "The ladder. Work down it and stop where it first fails.")

Before you start, open a terminal: press the Windows key, type `cmd` and press Enter.

## What each command does

Microsoft documents all four, and these are the descriptions we're relying on:

- [`ping`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping) checks IP-level connectivity to another computer by sending ICMP echo request messages and showing the replies and round-trip times. Microsoft calls it the primary TCP/IP command for troubleshooting connectivity, reachability and name resolution.
- [`ipconfig`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig) shows your current TCP/IP settings. With no options it lists the IPv4 and IPv6 addresses, subnet mask and default gateway for every adapter.
- [`nslookup`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup) displays information you can use to diagnose DNS, the system that turns names into addresses.
- [`tracert`](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert) finds the path to a destination by sending messages with a steadily increasing time to live (TTL), so each router along the way reveals itself.

## Step 1: Ping yourself

```
ping 127.0.0.1
```

`127.0.0.1` is the **loopback address**. [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122) defines it as an internal host loopback address that must not appear outside a host, so this test never leaves your computer.

- **Replies come back:** the network software on this machine is working. Go on to step 2.
- **It fails:** the problem is inside the computer (the network driver, a security program, a damaged network stack). Nothing outside matters yet. Restarting the computer, or disabling and re-enabling the adapter, is the usual first try.

## Step 2: Look at your own settings

```
ipconfig
```

Find the adapter you're using (usually "Wireless LAN adapter Wi-Fi" or "Ethernet adapter Ethernet") and read three lines:

- **IPv4 Address**, for example `192.168.1.42`
- **Subnet Mask**
- **Default Gateway**, which is normally your router

Three outcomes matter:

1. **A normal address and a gateway.** Good. Write the gateway down for step 3.
2. **An address starting `169.254` and no gateway.** The computer asked for an address, got no answer, and gave itself one. That's a **link-local address**. [RFC 3927](https://www.rfc-editor.org/rfc/rfc3927) says these in the `169.254/16` range are valid only for talking to devices on the same link, not beyond it. You're effectively on an island. Look for the cause of the missing answer: a bad cable, Wi-Fi not really connected, or the router not handing out addresses. Then ask for a fresh one with `ipconfig /release` followed by `ipconfig /renew` (both are options Microsoft lists for `ipconfig`).
3. **"Media disconnected" or no address at all.** The adapter has no connection. Check the cable, Wi-Fi, or airplane mode.

## Step 3: Ping your gateway

```
ping 192.168.1.1
```

Use the Default Gateway you found in step 2, not this example.

- **Replies come back:** your computer can talk to your router. The local network is fine.
- **Timeouts:** the break is between you and the router. Ping from another device on the same network. If it also fails, suspect the router itself; if only this device fails, suspect its Wi-Fi connection or cable.

A timeout isn't proof by itself. The "Request timed out" message just means no reply arrived within the wait time, which Microsoft's page gives as 4 seconds by default. Some devices are configured not to answer pings at all, so ping something you know normally answers, and run it more than once.

## Step 4: Ping a public IP address

```
ping 1.1.1.1
```

Any public address you know is reachable works; this one is just an example. You're using a number on purpose, so name lookup can't be the thing that fails.

- **Replies come back:** you can reach the internet. If websites still won't load, go to step 5.
- **Timeouts, even though step 3 worked:** your router can't reach the outside world. Restart the router, check the cable or light that shows the connection to your provider, and if it's still dead, it's likely a provider problem. At work, that's when you escalate with your results.

## Step 5: Check name lookup

Pinging by number works but websites don't open? Suspect DNS.

```
nslookup example.com
```

- **You get an address back:** DNS is answering. The problem is elsewhere, so go to step 6, or look at the website or browser.
- **"Can't find" or a timeout:** the DNS server your computer uses isn't answering or doesn't know the name. `ipconfig /all` shows which DNS server you're using. Microsoft notes that if you can ping an IP address but not the computer's name, you may have a name resolution problem. Try `ipconfig /flushdns`, which clears the local DNS cache, and then check whether the router or your provider's DNS is down. Changing the DNS server in your adapter settings is a common test, but only do it on your own devices.

## Step 6: Trace the path

```
tracert example.com
```

`tracert` lists every router between you and the destination, one per line (a **hop**), with three timing readings each. It's most useful when a site is slow or unreachable and everything above passed. Look for **where the output stops or the delay jumps**:

- Stops at hop 1 or 2: the problem is in your own network or at your provider's door.
- Runs for a while, then stops: the trouble is further along the route, often outside anything you can fix. Note which hop and report it.

Don't panic about `* * *` lines. Microsoft's documentation says some routers don't return the message `tracert` depends on and are invisible to it, so a row of asterisks in the middle doesn't automatically mean a fault. What matters is whether the trace reaches the destination, or where it consistently dies. Adding `/d` stops `tracert` looking up names for each router and makes it faster.

## A worked example

Suppose a colleague says "I can't get to anything":

1. `ping 127.0.0.1` replies. The machine's network software is fine.
2. `ipconfig` shows `169.254.17.9` and an empty gateway. That's the island.
3. You skip further pings, since there's no gateway to try. Their Wi-Fi shows connected but the router isn't handing out addresses.
4. You ask them to reconnect to the Wi-Fi, run `ipconfig /release` and `ipconfig /renew`, and `ipconfig` now shows `192.168.1.42` with a gateway.
5. Step 3 and the rest pass, and the problem is solved in five minutes with no guessing.

(The addresses are made up for the example.)

## Common mistakes

- **Starting at the end.** Opening ten websites tells you less than one `ipconfig`.
- **Treating one timeout as the answer.** Repeat the test, and ping something else.
- **Skipping the notes.** Write down each result. In a job, those notes are what you hand over when you escalate.
- **Changing several things at once.** Change one thing, test, and only then change the next.
- **Running commands you don't understand on other people's networks.** Use these on your own devices or at work with permission.

## Practice it

Reading about it is the easy part. The real skill is recognising the pattern when the output is in front of you, and the only way to build it is to run the commands and see the failures. If you want somewhere to practise network ideas in a safe environment, [HackLynx's Network Engineering path](/path) covers addressing, DNS and troubleshooting, and you can also try the commands on your own home network, where nothing is at stake.

## Key terms

- **IP address:** the number that identifies a device on a network.
- **Default gateway:** the router your computer sends traffic to when the destination is outside its own network.
- **DNS:** the system that turns names into IP addresses.
- **ICMP:** the message type `ping` and `tracert` use.
- **TTL (time to live):** a counter on a packet that routers reduce by one; at zero the packet is dropped.
- **Hop:** one router on the path to a destination.

## Sources

- Microsoft Learn: [ping](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping), [ipconfig](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig), [nslookup](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup), [tracert](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert)
- IETF: [RFC 1122, Requirements for Internet Hosts](https://www.rfc-editor.org/rfc/rfc1122) and [RFC 3927, Dynamic Configuration of IPv4 Link-Local Addresses](https://www.rfc-editor.org/rfc/rfc3927)

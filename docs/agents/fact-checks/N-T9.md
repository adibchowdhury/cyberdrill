# Fact check: Network Engineering module 9 (DNS)

Date: 2026-12-23. Checked by network-sim (Ravi).

## Pages opened

- Lesson 1: RFC 1034 and RFC 1035 (name tree, labels, TC bit, truncation and retry over TCP); RFC 7766 (DNS over TCP, implementations must support both UDP and TCP); Microsoft Learn `Get-DnsClientCache`, `Clear-DnsClientCache` (equivalent to `ipconfig /flushdns`) and `ipconfig` references.
- Lesson 2: RFC 1034 section 3.6.2 (a CNAME node holds no other data); RFC 8305 (Happy Eyeballs, clients prefer IPv6 when it works); Microsoft Learn `Resolve-DnsName` reference (record types A, AAAA, MX, NS, PTR, SOA, SRV, TXT accepted by `-Type`).
- Lesson 3: RFC 1995 (IXFR may use UDP and falls back to TCP); RFC 1996 (NOTIFY); RFC 5936 (AXFR over TCP); Microsoft Learn `Add-DnsServerResourceRecordA` reference.
- Lesson 4: RFC 2308 (negative caching taken from the SOA); Microsoft Learn `Set-DnsServerForwarder` (overwrites the existing forwarder list; `UseRootHint` controls fallback to iterative queries), `Clear-DnsServerCache` (asks for confirmation unless `-Force`).
- Lesson 5: Microsoft Learn `ipconfig` and `Resolve-DnsName` references; BIND `dig(1)` manual (`+trace` makes iterative queries from the root servers and follows referrals; `-x`, `+short`, `@server`).

## Corrections

- Lesson 3: "both AXFR and IXFR use TCP port 53" was wrong for IXFR. RFC 1995 lets an IXFR query and answer travel over UDP when they fit in one packet, with TCP as the fallback. The text now says a full copy always uses TCP and an incremental update may start over UDP.
- Lesson 1: "zone transfers also use TCP" now says "full zone transfers".
- Lesson 4: "tried in order" removed from the `Set-DnsServerForwarder` explanation; the Microsoft page confirms the list is replaced but does not state the order.
- Lesson 5: "dig +trace ignores your own resolver's cache" reworded. The manual confirms it follows referrals itself, but it still asks the configured resolver for the root server list, so a blanket claim about the cache was too strong.

## Not confirmed

- `Resolve-DnsName 8.8.8.8 -Type PTR` (lesson 2): the cmdlet page does not describe how an IP address passed as `-Name` is handled. The example is widely used, but its exact output was not confirmed.
- The Active Directory SRV record name `_ldap._tcp.dc._msdcs.<domain>` and the statement that a Windows DNS server with no forwarder uses its root hints: the Microsoft Learn pages for these returned no readable text. The cmdlet page confirms root hints are used when `UseRootHint` is true.
- Typical `nslookup` output layout (lesson 5) and the Windows `nslookup -type=` option: the Microsoft `nslookup` page did not load readable text.
- The statement that SPF, DKIM and DMARC are published as TXT records, and that mail servers commonly check PTR records: not opened this run.

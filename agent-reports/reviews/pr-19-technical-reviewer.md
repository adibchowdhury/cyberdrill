[technical-reviewer] verdict: PASS
commit: df933e2dd9bb5a0604009626f6e6c537348e7dfd

Reviewed `content/lessons/network-engineering/09-dns.md` against `lib/path/curricula/network-engineering.json` (module 9).

Curriculum fit
- File name `09-dns.md` and heading `# Module 9: DNS` are correct. All five lessons are present, in order, with exact JSON titles.
- Each lesson has the intro, Key ideas, In practice, Common mistakes and Key terms sections. No `{{visual:...}}` embeds, so nothing to register. Only the backlog tick changed outside the lesson.

Accuracy (Microsoft Learn DnsServer and DnsClient module docs; RFC 1034/1035, RFC 2308)
- The cmdlets and parameters are correct. These are the ones the PR flagged as unsure: `Set-DnsServerForwarder -IPAddress`, `Get-DnsServerForwarder`, `Clear-DnsServerCache`, `Add-DnsServerResourceRecordA -ZoneName -Name -IPv4Address`, `Get-DnsServerZone` and `Get-DnsServerResourceRecord -ZoneName`.
- The client-side commands are also correct: `Get-DnsClientServerAddress -AddressFamily IPv4`, `Get-DnsClientCache`, `Clear-DnsClientCache` (equivalent to `ipconfig /flushdns`) and `Resolve-DnsName -Type MX/TXT/PTR/NS`.
- DNS facts are correct: UDP and TCP port 53, CNAME rules, MX preference (lower is tried first), PTR zones `in-addr.arpa` and `ip6.arpa`, NS delegation, SRV records for AD, negative caching from the SOA (RFC 2308), and the NOERROR, NXDOMAIN and SERVFAIL meanings.
- The `dig` and `nslookup` syntax is correct, and so is the "Non-authoritative answer" explanation.

Unsure-about answers
- The cmdlet parameters are confirmed as above.
- Length of about 1,860 words is over the 1,100 to 1,500 guideline. This is a style point, not an error, and it does not block.

Optional, non-blocking
- Lesson 5 says nslookup is "built into" Linux. It usually ships in the bind-utils or dnsutils package and may need installing. Consider "available on Windows and most Linux systems".

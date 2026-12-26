[quality-tester] verdict: PASS
commit: c94f0eb40ffabdd762be5242909035487f615aa0

What I checked (branch built with npm run build and served with npm run start; viewed at 1280 and 390 wide):
- Opened every source: RFC 1034 (the name server, resolver and TTL quotes match word for word), RFC 1035 (A, NS, CNAME, PTR, MX, TXT descriptions match the table), IANA root servers (13 named authorities, hundreds of servers), Microsoft nslookup (diagnose DNS, default server, -type, AAAA, the error meanings, A/PTR returns the name) and ipconfig (/displaydns, /flushdns, cache wording). All say what the article says.
- Both pictures read clearly, have honest alt text and captions, use the 203.0.113.0/24 documentation address and say so. The first picture shows four steps and the article lists six; the caption says "four steps ... when nothing is cached yet", so it is fine.
- No sideways scroll at 390 or 1280, no broken images, headings and anchors work, the page title is right.
- Date 2026-12-30 is free (other articles are 12-25 to 12-29). media-sources.md has lines for both pictures. Network Engineering has "How DNS resolution works" and "Troubleshoot DNS with nslookup and dig", so the closing pointer is true.
- The link to /blog/troubleshoot-network-problem-ping-ipconfig-nslookup-tracert is a 404 on this branch only; the slug matches the file in PR #2387 (dated 12-28), so it works once that merges first. Merge in date order.
Not checked: the commands on a real Windows machine; the root, .com, authoritative steps are the standard description and not worded in the cited sources (the PR says so). The help desk example is labelled made up.

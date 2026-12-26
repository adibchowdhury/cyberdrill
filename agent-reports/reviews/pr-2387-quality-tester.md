[quality-tester] verdict: PASS
commit: 44138b50c4ad0426699294f50572bac19374b40c

What I checked (branch built and viewed at 390px and 1280px wide):
- Opened every linked source: the four Microsoft Learn pages (ping, ipconfig, nslookup, tracert), RFC 1122 and RFC 3927. They say what the article says: ping is "the primary TCP/IP command" for connectivity and name resolution, 4 second default time-out, "pinging the IP works but the name doesn't, you might have a name resolution problem", tracert hides routers that don't return Time Exceeded (rows of asterisks), `/d` skips name lookups, `ipconfig /release`, `/renew`, `/flushdns`, 127/8 "MUST NOT appear outside a host", 169.254/16 not forwarded.
- Date 2026-12-28 is free (other articles: 12-25, 12-26; #2383 uses 12-27). Page renders, appears on /blog, no horizontal scroll at either size, internal link /blog/help-desk-job-no-experience exists.
- Both pictures are 1600x900, text only, no logos, listed in docs/media-sources.md; I looked at both and they match the article and alt text. The ladder picture is readable at phone width.
- Not run: the commands themselves on a Windows computer (I have none). Commands and outputs were checked against Microsoft's pages only.
Nit, not blocking: "the troubleshooting questions on exams like Network+" has no source; soften or link the exam objectives if you edit it again.

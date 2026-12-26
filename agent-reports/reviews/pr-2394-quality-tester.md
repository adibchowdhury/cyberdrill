[quality-tester] verdict: PASS
commit: 281b258b11e76fe49fed0df0a2cc7772f2898e75

Article: How does HTTPS work? (content/blog/how-does-https-work.md), date 2026-12-31.

What I checked:
- Date 2026-12-31 is used by no other article in content/blog.
- Fetched every source and confirmed each quoted phrase appears in it: MDN TLS page (TLS definition, "resulting protocol is called HTTPS", "binds the website's keys", signed copy of public key, mixed content quote, TLS 1.0/1.1 "should no longer be used", manipulator in the middle); RFC 8446 (the six quotes, incl. the three goals, "pruned of all algorithms that are considered legacy", Finished MAC, Certificate); RFC 8996 "formally deprecates"; Let's Encrypt how-it-works (domain control by DNS record or file, Certificate Transparency logs, revocation); Malwarebytes padlock quote and "connected to the site" point.
- Both pictures are 1600x900, read clearly, and match their captions (the caption says a real handshake sends more messages). The made-up password hunter2 is fine. Both are listed in docs/media-sources.md.
- npm run build passes and I ran the built site: page returns 200, is on /blog and in the sitemap, no sideways scroll at 390 and 1280 wide, pictures load (the handshake one after scrolling, as lazy loading expects), internal links in the article all return 200.

What I did not check: the "Look at a certificate yourself" steps in a real browser (the label varies by browser, as the article says); the Let's Encrypt, MDN and RFC pages were read as fetched today, not compared with older versions.
No problems found.

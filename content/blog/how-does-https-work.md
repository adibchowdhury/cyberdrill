---
title: How does HTTPS work? TLS, certificates and the padlock explained
description: What happens in the first moments of an HTTPS connection, what a certificate proves, and why the padlock does not mean a website is safe.
date: 2026-12-31
topic: Security
image: /blog/https-scrambled.webp
imageAlt: A browser holding the password hunter2 on the left, a server receiving hunter2 on the right, and between them an encrypted pipe showing scrambled characters. An eavesdropper below sees only the scrambled characters.
---

HTTPS is ordinary web traffic (HTTP) sent through an encrypted tunnel. The tunnel is built by a protocol called TLS, Transport Layer Security. MDN describes TLS as [a protocol which enables a client to communicate securely with a server across an untrusted network](https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security), and says its most notable use is securing HTTP, "the resulting protocol is called HTTPS."

That tunnel does three jobs. It keeps the conversation private, it stops anyone changing it on the way, and it lets your browser check that it is talking to the site it asked for. This guide shows how each job is done, what a certificate really proves, and the one thing the padlock does not tell you.

![A browser and a server joined by an encrypted pipe. A password typed by the user crosses the pipe as scrambled characters, so someone watching the network sees only noise.](/blog/https-scrambled.webp "What an eavesdropper sees on an HTTPS connection: noise, not your password.")

## The three promises of TLS

The current version, TLS 1.3, is defined in [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446). It says the protocol is "designed to prevent eavesdropping, tampering, and message forgery." Its introduction turns that into three goals:

| Goal | What RFC 8446 says | In plain words |
|---|---|---|
| **Authentication** | "The server side of the channel is always authenticated; the client side is optionally authenticated." | You can tell you reached the real site. The site usually does not check who you are. |
| **Confidentiality** | "Data sent over the channel after establishment is only visible to the endpoints." | Only your browser and the server can read the traffic. |
| **Integrity** | "Data sent over the channel after establishment cannot be modified by attackers without detection." | If someone changes a byte on the way, it is noticed. |

The attack this defends against is called a manipulator-in-the-middle (MITM) attack: someone sitting between you and the site, such as on shared Wi-Fi, reading or changing what passes. Without HTTPS, a page and the password you type into it cross that network in a form anyone on the path could read.

## What happens when you open an HTTPS site

Before any page is sent, your browser and the server run a **handshake**. RFC 8446 names the messages, and four of them tell the story:

1. **ClientHello.** Your browser goes first. Per the RFC it carries a random value, the protocol versions it supports, the encryption options it can use, and its half of a key agreement (a "key share").
2. **ServerHello.** The server replies with its choices from that list, and its half of the key agreement. Now both sides can work out the same secret keys without ever sending those keys across the network.
3. **Certificate.** The server sends its certificate, which the RFC describes as carrying "the certificate of the endpoint." This is how it proves who it is. The next section explains it.
4. **Finished.** Each side sends a check value that the RFC calls "a MAC (Message Authentication Code) over the entire handshake." It confirms both sides ended up with the same keys, and that nobody tampered with the handshake.

![The TLS handshake as four arrows between a browser and a server: ClientHello, ServerHello, Certificate, Finished. After them a bar labelled encrypted web page.](/blog/https-handshake.webp "A simplified TLS 1.3 handshake. Real connections send a few more messages than these four.")

After that, the page and everything else travels encrypted with the agreed keys.

TLS 1.3 also cleaned house. The RFC says its list of encryption algorithms [has been "pruned of all algorithms that are considered legacy"](https://www.rfc-editor.org/rfc/rfc8446). Older versions are retired too: [RFC 8996](https://www.rfc-editor.org/rfc/rfc8996) "formally deprecates" TLS 1.0 and 1.1. MDN agrees those two should no longer be used. If you ever audit a server, an old TLS version is a finding.

## What a certificate proves

Encryption alone is not enough. If you encrypt a conversation with an attacker, it is still an attacker. You need to know the other end really is `example.com`.

That is the certificate's job. MDN explains that a website needs a digital certificate, [which contains a digitally signed copy of the public key](https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security) that goes with the site's private key, and that this "binds the website's keys to their domain name." Only the server holds the private key, so only the real server can complete the handshake.

Who signed the certificate matters. A **certificate authority** (CA) is an organization browsers trust to sign certificates only after checking the requester. [Let's Encrypt](https://letsencrypt.org/how-it-works/), a free CA, explains its check: the person asking has to prove they control the domain, for example by placing a particular record in DNS or a file on the website, and only then does the CA issue a certificate for that name. It also submits each certificate to public Certificate Transparency logs, so wrongly issued ones can be spotted. If a certificate has to be cancelled, the CA publishes revocation information so that, in Let's Encrypt's words, browsers know they should not accept it.

Your browser comes with a list of CAs it trusts. In short, it accepts a site's certificate when it was signed by one of them (sometimes through a short chain of intermediate certificates), the name matches the site you typed, and the certificate has not expired.

## What the padlock does not tell you

Here is the catch most beginners miss. A certificate proves you reached the domain in the address bar, and that nobody is listening. It says nothing about whether the people running that domain are honest.

MDN's description of HTTPS covers only the connection: privacy, integrity and server identity. Nothing in it says the site is trustworthy. A writer at Malwarebytes put it this way: [the padlock "simply means that traffic to and from the website is encrypted"](https://www.malwarebytes.com/blog/news/2018/05/https-why-the-green-padlock-is-not-enough). The only thing you can be sure of, they add, is that your computer is connected to the site you see in the address bar.

So a phishing site can have a perfectly valid certificate. The fix is a habit, not a tool:

- **Read the domain**, not the padlock. `paypal.com.account-check.example` belongs to whoever owns `account-check.example`.
- **Reach important sites from a bookmark** or by typing the address, not from a link in an email.
- **Treat "https" as the minimum**, not a reason to trust.

If you work help desk, this is an answer you will give often: "Yes, it has the padlock, but that only means the connection is private. Let's check whose site it is."

## Look at a certificate yourself

You can see all this on any HTTPS site:

1. Open a site you use, such as your bank or a news site.
2. Click the icon at the left of the address bar. The exact label varies by browser.
3. Choose the connection or certificate details.
4. Find who the certificate was issued to, who issued it, and the dates it is valid between.

Notice the issuer, the domain name it lists and the expiry date. These are the three things behind most "your connection is not private" warnings: an untrusted issuer, a name that does not match, or a certificate that has expired.

## Common problems and what they mean

| What you see | Usual cause |
|---|---|
| Certificate expired | The owner forgot to renew. The site is not necessarily attacked. |
| Name does not match | The certificate was issued for a different domain than the one you typed. |
| Not trusted | Signed by an issuer your device does not trust, or a missing intermediate on the server. |
| Mixed content | The page loads over HTTPS but pulls some files over plain HTTP. MDN says those files ["don't get the protection that HTTPS offers."](https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security) |

On a work network, you may also see a warning because the company deliberately inspects traffic with its own certificate. Ask your IT team before clicking through anything.

## Questions beginners ask

**Is HTTP without the S ever fine?** For a page with nothing private on it, the content is not secret, but anyone on the path can still change it. For anything with a login, a form or a payment, no.

**Is it the same as SSL?** SSL is the older name, and people still say "SSL certificate". The protocol in use today is TLS.

## Where to go next

Know the handshake, what a certificate binds, and the padlock caveat, and you can explain HTTPS to anyone from a worried customer to an interviewer. To practise the surrounding skills, [the free HackLynx projects](/projects) let you work through network problems the way a help desk does.

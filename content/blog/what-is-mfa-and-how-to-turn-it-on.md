---
title: What is multi-factor authentication, and how do you turn it on?
description: MFA asks for a second proof that it's you, so a stolen password isn't enough. Here's how it works, which kind to pick, and which accounts to protect first.
date: 2026-12-27
topic: Security basics
image: /blog/mfa-three-factors.webp
imageAlt: Three cards under the heading Multi-factor authentication. Something you know, a password or PIN. Something you have, your phone or a key. Something you are, a fingerprint or your face.
---

Multi-factor authentication (MFA) means signing in with two or more separate proofs of who you are, not just a password. The US Cybersecurity and Infrastructure Security Agency (CISA) [describes it](https://www.cisa.gov/secure-our-world/turn-mfa) as requiring "two or more ways to verify a user's identity", and says to turn it on for every account or app that offers it.

The point is simple. If a scammer learns your password, the password alone no longer gets them in. They would also need your phone, your key or your fingerprint. This guide explains the three kinds of proof, which type to choose, and what to switch on first.

## The three kinds of proof

CISA [groups the proofs](https://www.cisa.gov/MFA) into three categories:

- **Something you know**, such as a password or PIN.
- **Something you have**, such as your phone or a physical security key.
- **Something you are**, such as a fingerprint or your face.

![Three cards: something you know, something you have, something you are.](/blog/mfa-three-factors.webp "Real MFA mixes categories. A password plus a code from your phone uses two of the three.")

The categories matter because MFA only helps when the proofs are different. Two passwords are still both "something you know", so a scammer who gets one can usually get the other.

## Does it really help?

CISA says people who use MFA are ["significantly less likely to get hacked"](https://www.cisa.gov/MFA), and that "any MFA is better than no MFA". Note that CISA gives no percentage on that page, so be wary of articles that quote a precise number without linking to where it came from.

## The common types, from the user's side

CISA's [guidance for the public](https://www.cisa.gov/secure-our-world/turn-mfa) lists three everyday options:

| Type | What it looks like |
|---|---|
| **Codes by text or email** | A number arrives on your phone or in your inbox, and you type it in |
| **Authenticator app** | An app on your phone shows a code that changes every 30 to 60 seconds |
| **Biometrics** | Your fingerprint or face unlocks the sign-in |

There is a fourth kind, **passkeys and security keys**, which are the strongest option, as the next section explains.

## Why some kinds are stronger

Here's the weakness in any code you type in yourself. A scammer sends you a link to a fake copy of your bank's sign-in page. You type your password and then the code. The scammer types both into the real site at the same moment, and they're in.

CISA calls this out and says phishing-resistant MFA is ["the standard all industry leaders should strive for"](https://www.cisa.gov/MFA). It adds that the only widely available phishing-resistant option is **FIDO/WebAuthn**, which is the technology behind passkeys and security keys. It blocks the login if you've been tricked into using a fake website.

![Two boxes compare a typed-in code and a passkey on a fake page. The code is handed to the scammer. The passkey sees the wrong address and sends nothing.](/blog/mfa-fake-page.webp "Why passkeys and security keys are called phishing-resistant.")

The US standards body NIST agrees on the principle. Its [digital identity guidelines (SP 800-63B)](https://pages.nist.gov/800-63-4/sp800-63b.html) say codes that you type in by hand "SHALL NOT be considered phishing-resistant", and that using the phone network for delivering codes, which includes text messages, is "restricted". Those rules are written for organisations that build sign-in systems, but they tell you what experts think of each method.

Does that mean text codes are useless? No. A text code still stops a scammer who only has your password. Take the stronger option when a site offers it, and don't skip MFA because you can't.

## Which accounts to protect first

CISA doesn't give a ranked list, only examples: email, banking, online shopping, social media, healthcare and work accounts. Here's a sensible order, which is our advice rather than CISA's:

1. **Your main email.** Most "forgot my password" links land here, so whoever controls your email can often take over everything else.
2. **Banking and payment accounts.**
3. **Work accounts.** If your employer has MFA, use it.
4. **Social media and shopping.**
5. **Everything else that offers it.**

## How to turn it on

The screens differ between sites, but the steps are nearly always the same:

1. Sign in and open **Security**, **Account** or **Privacy** settings.
2. Look for **Two-step verification**, **Two-factor authentication** or **MFA**.
3. Pick a method. Choose a passkey or security key if offered. Otherwise choose an authenticator app, and use text messages if that's all there is.
4. Follow the prompts. For an app, you'll scan a QR code and type in the first code to prove it works.
5. **Save your backup codes.** Most sites give you a set of one-time codes to use if you lose your phone. Store them somewhere safe and not on that phone, such as a password manager or a printed copy in a drawer.
6. Sign out and back in once to check it works.

## Mistakes to avoid

- **Telling anyone the code.** No real company will ring or message you and ask for it. If someone does, it's a scam, and the code is the thing they're after.
- **Approving a prompt you didn't ask for.** If your phone asks "Is this you?" and you weren't signing in, say no and change your password. Many apps now use number matching, where you type in a number shown on the sign-in screen so you can't approve by reflex, and [CISA recommends it](https://www.cisa.gov/MFA) for organisations that can't yet use phishing-resistant MFA.
- **No backup plan.** A lost phone with no backup codes can lock you out for days.
- **Stopping at one account.** Email first is right, but don't stop there.

## What this means if you work in IT

MFA is one of the first things you'll be asked about in a help desk or security job. People get locked out, get new phones and get suspicious prompts, and you'll be the one who sorts it out. Understanding why a passkey beats a text code is the sort of answer that stands out in an interview.

The short version for today: turn on MFA for your email account, save the backup codes, and then do the next account on the list.

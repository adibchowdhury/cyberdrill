# C-T6 fact check: Cybersecurity module 6, Identity, Authentication and Access Control

Date: 2026-12-23. Checked by cyber-sim.

## Pages opened
- Lessons 1 and 2: NIST SP 800-63B-4 (pages.nist.gov/800-63-4/sp800-63b.html), password requirements; Microsoft Learn, Get-LocalUser; Microsoft Learn, whoami (`/all`); Microsoft Learn, event 4625; Have I Been Pwned API v3 documentation (Pwned Passwords range search).
- Lesson 3: RFC 6238 (TOTP); Microsoft Learn, number matching for Authenticator; CISA, "Implementing Phishing-Resistant MFA" fact sheet; W3C Web Authentication Level 3 (credentials scoped to a relying party).
- Lesson 4: Microsoft Learn, Get-LocalGroupMember and icacls; Ubuntu manual page for sudo (`sudo -l`).
- Lesson 5: Microsoft Learn, Revoke-MgUserSignInSession; Microsoft Learn, "Maximum lifetime for user ticket"; RFC 6749 (OAuth 2.0).

## Confirmed
- NIST SP 800-63B-4: at least 15 characters for a single-factor password, at least 8 when used only inside multi-factor authentication, verifiers should allow a maximum of at least 64 characters, no other composition rules, no periodic change unless compromise is evidenced, new passwords compared against a blocklist.
- Pwned Passwords range search sends only the first 5 characters of a SHA-1 (or NTLM) hash.
- TOTP default time step is 30 seconds (RFC 6238).
- CISA urges system administrators and other high-value targets to use phishing-resistant MFA.
- Kerberos maximum lifetime for a user ticket: 10 hours in the Default Domain Policy and as the effective default on domain controllers.
- Revoke-MgUserSignInSession invalidates a user's refresh tokens and browser session cookies.
- `whoami /all`, `sudo -l`, Get-LocalGroupMember and icacls exist as described. Event 4625 is "An account failed to log on".
- WebAuthn credentials are scoped to a relying party.

## Corrections
- Lesson 2 claimed one modern graphics card tries "billions of guesses per second" against NTLM. No page opened gives that figure, so the sentence now says guesses are tested at enormous speed with nothing to slow the attacker.
- Lesson 4 introduced `getent group sudo` as the Linux way to see who can use sudo. The group is named `sudo` on Ubuntu; the text now says Ubuntu.

## Could not confirm
- `net accounts` output (Lesson 2): Microsoft Learn has no page for this command at the addresses tried, so its output lines are unchecked.
- `LastLogon` property of Get-LocalUser (Lesson 1): not listed on the cmdlet page.
- That the SSH service unit is `ssh` on Ubuntu and `sshd` on Red Hat family systems (Lesson 2): not opened this run.
- Microsoft Authenticator number-matching behaviour was only confirmed at the level of the page title, not the detailed flow.

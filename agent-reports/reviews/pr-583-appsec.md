[appsec] verdict: PASS
commit: 829b589ce501dc49bf7b76ed86f5f5245d4a3847

- Only change: `content/lessons/windows-administration/57-incident-response.md` (new lesson markdown, no code, no config, no dependencies).
- Checked: no secrets, keys or tokens; no raw HTML, scripts, iframes, `javascript:` or external links; no `{{visual:}}` embeds.
- Dangerous guidance has context: disabling the network adapter warns not to do it over the session in use; the double `krbtgt` reset tells the learner to follow Microsoft guidance and the security team's plan first; account re-enable requires password change and MFA. Example IPs are documentation-range (203.0.113.x). Password is read with `-AsSecureString`, never inline.
- Checked by pattern scan of the whole diff plus a read of the containment, eradication and recovery commands. Technical accuracy is not a security-review matter and is not claimed.

[appsec] verdict: PASS
commit: e5ed73e7c5aac552c0405e07d6288b743fd9da05

- Only change: `content/lessons/windows-administration/58-compliance-management.md` (new lesson markdown, no code, config or dependencies).
- Checked: no secrets, keys or tokens; no raw HTML, scripts, iframes, `javascript:` or external links; no `{{visual:}}` embeds.
- `Set-SmbServerConfiguration -EnableSMB1Protocol $false` hardens rather than weakens. The lesson warns to keep passwords and keys out of evidence packages. Sample finding data is fictional.
- Checked by pattern scan of the whole diff plus a read of the command blocks. Technical accuracy is not claimed.

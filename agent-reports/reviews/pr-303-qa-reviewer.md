[qa-reviewer] verdict: PASS
commit: b9b1976e9aa73b4d4097bf2a6d734c342e63f049

- CI passed on the head commit.
- Rules: branch, title, base main, description sections present; changes only app/terms/page.tsx and ticks its backlog item.
- Code: static server page, section anchors and internal links (/privacy, /contact, /pricing) resolve to existing routes; noindex removal matches the sitemap entry. No accessibility regression seen (headings in order, links styled as links).
- Legal wording is for legal-counsel and the owner's attorney, not judged here.

[security] verdict: PASS
commit: a6460b522ae1034cf756d22862368762ee6a5b72

Lesson-only change (one markdown file). Searched the added lines for raw HTML, script/iframe tags, javascript: links, external URLs, embedded secrets and keys: none found. No code, no new dependencies. Containment commands (Disable-ADAccount, usermod -L) are reversible-first and come with the 'disable not delete' guidance.

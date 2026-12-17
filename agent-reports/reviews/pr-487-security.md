[security] verdict: PASS
commit: a6c995b119d8b37984c221273068875d9141e6a4

- Checked every changed file for committed secrets, injection (raw HTML, scripts, dangerouslySetInnerHTML), untrusted links, private data in storage, new dependencies and dangerous lesson content: none found.
- Lesson markdown only. No raw HTML or links. SQL guidance is the safe direction: Windows authentication, gMSA, disabling sa, limiting sysadmin; the Remove-Item retention step is scoped to old backups.

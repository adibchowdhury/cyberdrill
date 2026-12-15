[technical-reviewer] verdict: PASS
commit: b14335b54d803dfdcad8e6809c75b9db987a4b66

Windows module 14, Software Management (re-review after a rebase). The lesson file `content/lessons/windows-administration/14-software-management.md` is byte-identical to the version I passed at 25c7a51; only the branch base changed. The earlier review stands: titles and structure match the JSON, and msiexec switches and exit codes, uninstall registry keys, WinGet and Group Policy software installation statements are accurate (Microsoft Learn).
Optional nits from before: Group Policy software installation also accepts .zap files for user-published software; the Server 2025 parenthetical in Lesson 2 repeats the same path.

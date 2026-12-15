[technical-reviewer] verdict: PASS
commit: f3df1d1ac7b9ede0094a39a073faf74b5e4c48ef

Windows module 13: Access Control. File name, six lesson titles and order match the curriculum JSON; every lesson has intro, Key ideas, In practice, Common mistakes and Key terms; no diagram ids used.

Answers to "Unsure about":
- ACE evaluation order (explicit Deny, explicit Allow, inherited Deny, inherited Allow) is correct: it is the canonical DACL order in Microsoft Learn ("Order of ACEs in a DACL").
- The Get-Acl/Set-Acl example is correct: SetAccessRuleProtection($true, $true) disables inheritance and keeps copies; the FileSystemAccessRule argument order (identity, rights, inheritance flags, propagation flags, type) is right; RemoveAccessRule/AddAccessRule then Set-Acl is the normal pattern.
- Word count is fine for six lessons.

Also checked and correct: icacls rights codes (F, M, RX, R, W), (OI)(CI)(IO)(NP), /inheritance:d|r|e, /grant vs /grant:r, /remove, /reset /t, /save and /restore (restore against the parent), /setowner; takeown /f /r /d y (gives ownership to Administrators group for members); whoami /groups; empty DACL = no access; access token built at sign-in; share vs NTFS most-restrictive rule.

Optional, not blocking:
- 13-access-control.md, Lesson 4, Key ideas: "Others can be *given* ownership by the current owner" is loose. Windows lets the owner grant someone the Take ownership permission, and that person then takes it; ownership is not normally handed over directly. Consider "Others can take ownership if the owner or an administrator grants them the Take ownership permission."

[technical-reviewer] verdict: CHANGES NEEDED
commit: 72baae8db4bc107a9d324167d9371f04e6a8689d

- 17-identity-governance-and-monitoring.md lines ~205-210: Connect-MgGraph -Scopes User.ReadWrite.All then Get-MgUserAuthenticationMethod fails with 403; that cmdlet needs UserAuthenticationMethod.Read.All. Connect with "User.RevokeSessions.All","UserAuthenticationMethod.Read.All" (Graph permissions reference).
- Lines ~24 and ~194: Get-MgAuditLogSignIn / Get-MgAuditLogDirectoryAudit need AuditLog.Read.All and Directory.Read.All; add Directory.Read.All to the scopes.
- Lines ~157-160: SignInActivity needs Entra ID P1 or higher and LastSignInDateTime covers interactive sign-ins only; add a sentence (or mention LastSuccessfulSignInDateTime).
Rest (retention, error codes, risk, access reviews, CloudTrail) correct. Structure matches the JSON.

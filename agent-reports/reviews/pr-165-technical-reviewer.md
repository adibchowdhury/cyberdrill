[technical-reviewer] verdict: PASS
commit: aaf815f461c5dda1c12e187f662bee33214554cb

- Re-review. The earlier findings are fixed: Get-MgAuditLogSignIn/DirectoryAudit now connect with AuditLog.Read.All plus Directory.Read.All, the revoke/authentication-methods example uses User.RevokeSessions.All and UserAuthenticationMethod.Read.All, and the SignInActivity note states the Entra ID P1 requirement and the LastSignInDateTime vs LastSuccessfulSignInDateTime difference (Microsoft Graph permissions reference).

# Fact check: Cybersecurity module 9 (Social Engineering and Insider Threats)

Date: 2026-12-23. Checked by cyber-writer with each page open.

## Pages opened

- Lesson 1 (Initial Access and Credential Access): MITRE ATT&CK pages for tactic TA0001 Initial Access and tactic TA0006 Credential Access.
- Lesson 2 (phishing, vishing, SPF, DKIM, DMARC, `Get-MessageTraceV2`): MITRE ATT&CK T1566 Phishing and sub-technique T1566.004 Spearphishing Voice; RFC 7208 (SPF), RFC 6376 (DKIM), RFC 7489 (DMARC), which all load; Microsoft Learn, `Get-MessageTraceV2` (parameters `-SenderAddress`, `-StartDate`, `-EndDate`) and `Get-MessageTrace` (page says it is replaced by `Get-MessageTraceV2` and will eventually be deprecated).
- Lesson 3 (leavers and inactive accounts): Microsoft Learn, `Search-ADAccount` (`-AccountInactive`, `-TimeSpan`, `-UsersOnly`), `Disable-ADAccount`, `Get-ADUser`; Microsoft Learn, event 4724 "An attempt was made to reset an account's password" (Subject is the account that made the attempt, Target Account the account reset).
- Lesson 4 (verification, least privilege, technical controls): no product claims beyond SPF, DKIM and DMARC above.
- Lesson 5 (reporting): Microsoft Learn pages on user-reported messages and submissions in Defender for Office 365; CISA and NCSC pages on reporting phishing.

## Corrections

- Lesson 5: the lesson said forwarding an email normally "rewrites" the headers. No official page opened says so. It now says to forward as an attachment or use the organisation's report button, and that a normal forward can change or drop headers.

## Confirmed

- `Get-MessageTraceV2 -SenderAddress ... -StartDate ... -EndDate ...` is valid, and `Get-MessageTrace` is being replaced by it.
- `Search-ADAccount -AccountInactive -UsersOnly -TimeSpan 90.00:00:00` is valid, as is `Disable-ADAccount -Identity`.
- Event 4724 records an attempt to reset another account's password, with the subject and target accounts.
- Initial Access and Credential Access are ATT&CK tactics; spearphishing by voice is T1566.004.
- SPF, DKIM and DMARC are defined in RFC 7208, 6376 and 7489.

## Could not confirm in official documentation

- That forwarding a suspicious email as an attachment preserves the headers while a normal forward does not: widely taught practice, but none of the pages opened states it.
- The `Authentication-Results` example block is illustrative (uses a `.test` domain); its field names follow RFC 8601, which was not opened.

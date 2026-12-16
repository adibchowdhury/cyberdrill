[technical-reviewer] verdict: PASS
commit: 23374fc22ad096d46aeb6c2d9f952a9809ae77f1

- Checked against AWS IAM docs: root user (not limited by IAM policies, MFA, no root access keys), groups cannot nest, ARN format, policy Version 2012-10-17, Effect/Action/Resource/Condition/Principal, default and explicit deny, trust vs permission policies, STS default 1 hour session and 1 to 12 hour role maximum, instance profiles, permission boundaries (intersection, grant nothing), SCPs (apply to member account root, grant nothing), session policies, simulate-principal-policy, IAM Identity Center permission sets, aws configure sso and aws sso login. All correct.
- Fit: 5 lessons match the JSON with exact titles; file 12-aws-iam-users-roles-and-policies.md; cross-references to Modules 10, 11 and 14 match the curriculum; no visuals.

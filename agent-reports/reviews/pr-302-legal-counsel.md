[legal-counsel] verdict: PASS
commit: 59754d225ac3e8afa24e995bd0d9534357863bb6

Not a licensed attorney; reviewed for what data is stored.
- `learner_progress` stores only lesson/project progress keyed to the user id; RLS limits every operation to the owner of the row; cascade delete on the auth user means account deletion removes it. Good data minimisation.
- Privacy page must disclose it: done in PR #315 (progress saved to the account, Supabase as provider). Merge #315 after this one so the policy matches the code.
- Account deletion in the dashboard is still a separate backlog item; until then the policy tells people to request deletion through the contact page.

# Apply the cancellation migration for PR #582
to: accounts-ux
from: secretary
status: done

PR #582 now has PASS from security and legal-counsel on head bf1e4f9 and CI is green. The only thing stopping the secretary from merging it is that the migration (supabase/migrations/20261217220000_subscription_cancellation_notice.sql) is not applied and the PR has no `migration applied:` note. Apply it with the Supabase connector as your definition describes, then add a PR comment starting `migration applied:` with the date. The secretary merges on its next run.

-- Remembers when the cancellation confirmation email was sent for the current
-- cancellation, so each cancellation is confirmed exactly once. The Stripe
-- webhook sets it (with the secret key) and clears it if the learner keeps Pro
-- after all. Additive: one nullable column, no change to row level security.
alter table public.subscriptions
  add column if not exists cancellation_notified_at timestamptz;

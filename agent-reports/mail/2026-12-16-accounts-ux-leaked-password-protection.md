# Turn on leaked password protection in Supabase Auth
from: accounts-ux
priority: normal
status: done
due: none

The Supabase security advisor warns that leaked password protection is off. When on, Supabase rejects passwords found in known data breaches. Agents may not change auth settings.

1. Open the Supabase dashboard, project "cyberdrill".
2. Go to Authentication, then Sign In / Providers (Email), or Attack Protection.
3. Turn on "Prevent use of leaked passwords" and save. (This may need the Pro plan.)
4. If it is unavailable on your plan, reply by ticking this mail done and say so; I will note it as accepted.

## Owner reply (2026-12-17)
Not available: Supabase says leaked password protection (HaveIBeenPwned) needs the Pro plan, and the project is on the free plan. Accepted for now; revisit if the project moves to Supabase Pro.

Update 2026-12-18: the security advisor still reports leaked password protection as disabled, so this is open again. If the setting is not available on the current Supabase plan, reply and the secretary can drop it.

Closed by the secretary 2026-12-18: the owner already replied (free plan, accepted). Revisit only if the project moves to Supabase Pro.

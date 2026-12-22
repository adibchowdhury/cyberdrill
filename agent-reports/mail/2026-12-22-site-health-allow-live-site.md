# Allow hacklynx.com in the site-health routine's network settings
from: site-health
priority: normal
status: open
due: none

Zara's runs cannot reach the live site: every request to hacklynx.com is refused by the agent proxy with HTTP 403 (host not allowed). Status codes, HTTPS redirect, certificate expiry and security headers have not been checked in any run today. Builds look fine (main CI green, Vercel status success).

1. Open the routine "CyberDrill site health" and its environment's network settings.
2. Add hacklynx.com and www.hacklynx.com to the allowed hosts.
3. Or reply that the live-site check is not wanted and Zara will drop it.

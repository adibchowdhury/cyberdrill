# Module 44: Web Application Defences

Module 42 showed where web applications break. This module is about the controls that make them harder to break and easier to watch: layered defences, security headers, safe cookies and sessions, a web application firewall (WAF) and rate limiting, and finally how to prove the defences work. The examples use the invented host `portal.example.com` and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24). Configuration is shown for the web server and WAF you would run yourself; only ever change and test systems you own or have written permission to work on.

## Lesson 1: Layers of web defence

No single control stops every attack on a web application, so defenders stack several that fail in different ways.

### Key ideas
- **Defence in depth** means layering controls so that when one fails, another still holds. For a web application the layers run from the edge to the code: network and TLS, a WAF and rate limits, the web server's headers and configuration, the application's own checks, and the database's permissions.
- **Fix the cause in the code first.** Parameterised queries, output encoding and proper access checks (module 42) remove the flaw. Everything else in this module is a second line that reduces the damage or the odds when the first line has a gap.
- **Input validation** checks data on the server before using it. Prefer an **allow list** (accept only what is known to be good, such as digits for an order number, with a length limit) over a block list (try to list everything bad). Validation is not a replacement for encoding output or parameterising queries, because some legitimate input, such as a name like O'Brien, has to be accepted.
- **Output encoding** turns characters that have special meaning in the page (such as `<`) into harmless text before they are shown, which is what stops stored and reflected cross-site scripting.
- **Rate limiting** caps how many requests one client can make in a period. It slows password guessing, scraping and some denial of service, and it gives you something to alert on.
- **Least privilege** applies here too: the application's database account should be able to do only what the application needs, and the web server should run as an unprivileged user.
- Each layer has a different job. Prevent (validation, encoding, headers, cookies), **detect** (WAF logs, alerts) and **limit** (rate limits, least privilege). A good design has all three.

### In practice
- Draw the layers for the portal and write one control against each: TLS 1.2 or higher at the edge, a WAF in front of the web server, security headers on every response, parameterised queries in the code, a database account with no administrator rights.
- For each control, note who owns it (network team, web team, developers) and where its log goes, so an alert has somewhere to land (modules 28 and 32).
- Sort a list of controls into prevent, detect and limit and look for an empty column. A site with a WAF and nothing else has detection but little prevention.

### Common mistakes
- Treating a WAF as a substitute for fixing the code. It buys time, it does not remove the flaw.
- Validating only in the browser. Anyone can send requests without the page, so the server must check again.
- Building a block list of bad strings. Attackers vary the encoding and the list is never complete.
- Running the application with a database account that can drop tables or read every schema.

### Key terms
- **Defence in depth**: several overlapping controls, so one failure is not a breach.
- **Allow list**: accepting only input that matches a strict description of what is valid.
- **Output encoding**: making data safe to show in a page by escaping special characters.
- **Rate limiting**: restricting how often a client may make requests.
- **Least privilege**: giving an account only the access it needs.

## Lesson 2: Security headers: CSP, HSTS and friends

Response headers let the server give the browser rules for how to treat the page. A few lines of configuration close whole classes of attack.

### Key ideas
- **Strict-Transport-Security (HSTS)** tells the browser to use only HTTPS for this site for a set time, so a downgrade to plain HTTP or an intercepted first request is refused. `max-age` is in seconds, and `includeSubDomains` extends the rule to every subdomain.
- **Content-Security-Policy (CSP)** tells the browser which sources of scripts, styles, images and frames are allowed. A strict policy limits the damage of cross-site scripting, because injected script from an unlisted source will not run.
- **X-Content-Type-Options: nosniff** stops the browser guessing a file's type, so an uploaded file cannot be treated as a script just because it looks like one.
- **Referrer-Policy** controls how much of the page address is sent to other sites when a user follows a link. `strict-origin-when-cross-origin` sends only the site name to other sites and is a sensible default.
- **Permissions-Policy** switches off browser features the page does not use, such as the camera, microphone and geolocation.
- **Clickjacking** hides your page in a frame on a hostile site so users click it without knowing. The modern control is the CSP directive `frame-ancestors`; the older `X-Frame-Options: DENY` header is still sent for old browsers.
- **Old headers.** `X-XSS-Protection` is obsolete and removed from modern browsers; do not rely on it. Remove headers that tell the world your software and version, such as `Server` details or `X-Powered-By`, because they help an attacker pick a target.
- Headers are defence in depth, not a cure for the underlying bug. CSP in particular can break a site that uses inline scripts, so it must be introduced carefully.

### In practice
A reasonable starting set, shown as the response headers a browser should receive:

```http
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

The same set in an nginx server block (the `always` keyword adds the headers to error responses too):

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
server_tokens off;
```

- Roll out CSP in **report-only** mode first. Send `Content-Security-Policy-Report-Only` with the same policy and watch what would have been blocked, then fix the site and switch to the enforcing header.
- Roll out HSTS with a short `max-age` such as 300 seconds, check that every subdomain serves HTTPS, then raise it to a year. Only add `includeSubDomains` once you are sure of every subdomain, and treat the HSTS preload list as a one-way decision that is hard to undo.
- Set headers once, at the web server or load balancer, rather than in every application.

### Common mistakes
- Adding `script-src 'unsafe-inline'` or `*` to make a CSP stop breaking the site. That removes most of the protection; move inline scripts to files or use nonces instead.
- Turning on HSTS with a year-long `max-age` before every subdomain works over HTTPS, locking users out.
- Setting headers on the home page only, and missing the login, API and error pages.
- Believing a green score from a header scanner means the application is secure.

### Key terms
- **HSTS**: a header that makes browsers use HTTPS only for a site.
- **CSP**: a header that lists the sources the browser may load content from.
- **Clickjacking**: tricking users into clicking a page hidden in a frame.
- **Report-only mode**: a policy that logs violations without enforcing them.
- **Nonce**: a one-time random value that marks a specific script as allowed.

## Lesson 3: Cookies and session management

After login, the session cookie is the user. Protecting it, and managing the session around it, is one of the highest-value jobs in web defence.

### Key ideas
- A session identifier must be **long, random and unpredictable**, generated by the framework's well-tested code, not by hand. The cookie should hold only that identifier, never the user's details or role.
- Cookie flags control how the browser treats the cookie:
  - **`Secure`**: send it only over HTTPS.
  - **`HttpOnly`**: scripts in the page cannot read it, so a cross-site scripting flaw cannot simply steal it.
  - **`SameSite`**: limits sending the cookie on requests started by other sites. `Lax` sends it on ordinary top-level navigation but not on cross-site form posts and embedded requests, and `Strict` withholds it from nearly all cross-site requests. Both reduce **cross-site request forgery (CSRF)**.
  - **`Path`, `Domain`, `Max-Age`/`Expires`**: scope and lifetime. Do not set `Domain` unless you must, so the cookie is not shared with sibling subdomains.
- A **`__Host-`** prefix on the cookie name makes the browser accept it only if it is `Secure`, has `Path=/` and has no `Domain`, which stops other subdomains overwriting it.
- **Session fixation** is where an attacker gets a victim to use a session ID the attacker already knows. The defence is to **issue a new session ID at login** (and when privileges change), never keep the one from before.
- **Timeouts.** Set an **idle timeout** (for example 15 to 30 minutes for a sensitive application) and an **absolute timeout** (for example a working day), and make **logout** destroy the session on the server, not just delete the cookie in the browser.
- **Anti-CSRF tokens** add a secret per-session value to state-changing requests (the server rejects a `POST` without it). `SameSite` cookies and tokens work together.
- Keep session identifiers out of URLs, where logs, browser history and the `Referer` header leak them, and never log them in full.
- Strong login (module 6) matters as much as the cookie: multi-factor authentication, and checking that a stolen session cannot be used from a wildly different place or device where that makes sense.

### In practice
A well-set session cookie as the browser receives it:

```http
Set-Cookie: __Host-sid=7f3c9a1e5b2d4c88a0e6b1d9f4c2a773; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=1800
```

- Check every cookie the application sets, not just the session cookie, in the browser developer tools (the Application or Storage tab lists each cookie with its flags).
- Test the lifecycle on your own application: log in and note the session ID, log in again and confirm it changed, log out and confirm the old ID no longer works when replayed.
- Look for the failure signs in logs: one session ID used from several unrelated addresses in a short time, or a burst of `403` responses on `POST` requests that may mean missing or invalid CSRF tokens.

### Common mistakes
- Forgetting `HttpOnly` or `Secure` on the session cookie because the site works without them.
- Keeping the same session ID before and after login.
- Logging out only on the client, so a copied cookie keeps working until it expires.
- Putting a user's role or an `isAdmin` flag in a cookie the user can edit.
- Setting `SameSite=None` without a reason; it removes the protection and needs `Secure`.

### Key terms
- **Session identifier**: the random value that links requests to a signed-in user.
- **`HttpOnly`, `Secure`, `SameSite`**: cookie flags that restrict script access, transport and cross-site sending.
- **Session fixation**: forcing a user onto a session ID the attacker knows.
- **CSRF**: tricking a signed-in user's browser into sending an unwanted request.
- **Absolute timeout**: the longest a session can last, however active.

## Lesson 4: Web application firewalls and rules

A WAF sits in front of the application and inspects HTTP traffic, blocking or logging requests that look like attacks.

### Key ideas
- A **web application firewall (WAF)** understands HTTP, unlike a network firewall that works with addresses and ports. It reads the path, parameters, headers and body of each request and compares them with rules.
- It can run in a **reverse proxy** in front of the server, as a module inside the web server (for example ModSecurity), or as a managed cloud service from your cloud or content delivery provider.
- The **OWASP Core Rule Set (CRS)** is a free, maintained set of generic detection rules for common attacks, usable with ModSecurity and compatible engines. It uses **anomaly scoring**: each matching rule adds points, and the request is blocked only when the total passes a threshold. That reduces the chance that one weak signal blocks a legitimate user.
- **Detection-only mode** logs what would be blocked without blocking it. Start there, review the logs, tune out **false positives** (legitimate requests that match a rule, such as a support form where users paste code), and only then switch to blocking.
- A WAF is strongest for **virtual patching**: a rule that blocks the specific request pattern of a newly published flaw while developers prepare the real fix.
- Limits: a WAF cannot understand your business logic (it will not notice that user 1042 is reading user 1043's order, a broken access control flaw), encrypted traffic must be decrypted before it can be inspected, and a determined attacker can try to evade generic rules.
- WAF logs are valuable detection data. Send them to the SIEM (module 31) and watch for spikes in blocked requests, a single source probing many paths, and requests that scan for admin pages.

### In practice
Switching ModSecurity to log-only while you tune, and a simple local rule that blocks the admin path from anywhere except the office range (local rule IDs 1 to 99999 are reserved for your own rules):

```text
# modsecurity.conf
SecRuleEngine DetectionOnly

# Local rule: the admin console is for the office network only
SecRule REQUEST_URI "@beginsWith /admin" \
  "id:10001,phase:1,deny,status:403,log,msg:'Admin path from outside the office',chain"
  SecRule REMOTE_ADDR "!@ipMatch 198.51.100.0/24"
```

- Move to `SecRuleEngine On` only after a week or two of logs shows that legitimate traffic is not being matched. Keep the rule and CRS versions under change control so a rule update is tested, not a surprise.
- For a legitimate false positive, write a narrow exclusion for that one rule on that one path rather than turning the rule off everywhere.
- Add a rate limit on the login path, as shown next, so password guessing is both slowed and logged.

For rate limiting at the web server, nginx can allow five requests a minute per client address to the login path and answer extra requests with `429 Too Many Requests`:

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;

location = /login {
    limit_req zone=login burst=5 nodelay;
    limit_req_status 429;
    proxy_pass http://app_backend;
}
```

### Common mistakes
- Putting a WAF in blocking mode on day one and breaking the business, or leaving it in detection-only mode forever and believing it protects.
- Never reading the WAF's logs, so nobody notices the probing it blocks.
- Whitelisting a whole address range or path to silence a false positive.
- Leaving the origin server reachable directly from the internet, so attackers simply go around the WAF.
- Rate limiting by address alone for sites where many users share one address (an office or mobile network), which blocks real customers.

### Key terms
- **WAF**: a firewall that inspects web requests and responses.
- **Core Rule Set (CRS)**: OWASP's free generic ruleset for WAFs.
- **Anomaly scoring**: blocking based on the combined score of several rule matches.
- **Virtual patching**: a WAF rule that blocks a known flaw until it is fixed in code.
- **False positive**: a legitimate request wrongly flagged as an attack.

## Lesson 5: Verifying the defences work

A control you have not tested is an assumption. Verification gives you evidence for the change record and a baseline to compare after the next release.

### Key ideas
- **Verify from outside, as a client sees it.** Check what the browser actually receives, not what the configuration file says: a proxy, a CDN or an application framework can add, drop or change headers.
- Verification has three parts: **headers** (are they present on every kind of page?), **cookies** (flags, lifetime and regeneration), and **WAF and rate limits** (do they block what they should and allow normal use?).
- Run **before-and-after checks** and keep both. The before result justifies the change, and the after result is the proof the requester asked for.
- Scanners and online header checkers give a quick view and a score, but a score is not a security assessment. Read the individual findings.
- Test only systems you own or are authorised to test, and tell the operations team before you trigger WAF blocks or rate limits, so your tests are not mistaken for an attack. Use a test account and a test environment where you can.
- **Regression**: defences can disappear with a new release or server change. Add the header and cookie checks to the build pipeline or a scheduled job so a missing header raises a ticket.
- Record **what you could not verify** (for example headers on an old subdomain) as an open item, not as a pass.

### In practice
Check the response headers of your own site with `curl` (`-I` sends a `HEAD` request and prints the headers):

```bash
curl -sI https://portal.example.com/ | grep -iE 'strict-transport|content-security|x-content-type|referrer-policy|permissions-policy|server|x-powered-by'
```

Check the cookie flags the login sets, using a test account (the `-i` option includes the response headers, and the password is read from a variable rather than typed in the command):

```bash
curl -si -X POST https://portal.example.com/login \
  -d "user=test.user" --data-urlencode "password=$TEST_PASSWORD" | grep -i '^set-cookie'
```

Confirm that the rate limit works by sending a handful of failed logins from a test machine and checking the status codes change from `401` to `429`:

```bash
for i in $(seq 1 8); do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST https://portal.example.com/login \
    -d "user=test.user&password=wrong-$i"
done
```

Then record the results in a simple table for the change ticket:

| Check | Before | After |
|---|---|---|
| `Strict-Transport-Security` | Missing | `max-age=31536000; includeSubDomains` |
| `Content-Security-Policy` | Missing | Enforcing, no `unsafe-inline` |
| Session cookie flags | None | `Secure; HttpOnly; SameSite=Lax` |
| Session ID changes at login | No | Yes |
| 8 wrong logins in a minute | All `401` | `401` then `429` |

- Open the browser developer tools Console while using the site: CSP violations appear there, which is how you find what a new policy would break.
- Check the WAF log for the test requests you sent, to confirm detection works end to end and to see the entries your team will see when a real scan arrives.

### Common mistakes
- Checking only the home page and declaring the headers fixed.
- Testing from inside the network, where the WAF or CDN is bypassed, and getting different results from users.
- Running rate-limit tests against a production login with real accounts, locking customers out.
- Treating a perfect header score as proof that the application's logic is safe.
- Not keeping the before evidence, so the improvement cannot be shown.

### Key terms
- **Verification**: checking from the client's side that a control is in effect.
- **Baseline**: a recorded starting state to compare future checks against.
- **Regression**: a protection lost by a later change.
- **Before-and-after evidence**: the recorded results that show a change worked.
- **HTTP status `429`**: the response that tells a client it has sent too many requests.

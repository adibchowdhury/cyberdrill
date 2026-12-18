# Module 52: Web Application Defences

Module 50 showed how web applications fail and module 51 how to build them more safely. This module is about the defences you add around a web application that is already running: security headers that tell the browser how to behave, cookies and sessions that keep logins safe, a **web application firewall** (WAF) that filters requests, and rate limits that slow abuse. No single layer is enough, so the last lesson shows how to check that each one really works. Examples use the invented site `portal.example.com`, the documentation address range 192.0.2.0/24 and only your own systems: never test a site you are not authorised to test.

## Lesson 1: Layers of web defence

A good defence assumes that any one layer will sometimes fail.

### Key ideas
- **Defence in depth** (modules 1 and 22) means stacking controls so that a failure in one does not mean a breach. A web application has several places to put them: the code, the browser, the session, the server and the network edge.
- The main layers, from the inside out:
  - **Input validation and output encoding** in the code. Check that data has the expected type, length and format, accept only what is allowed (an **allowlist**), use parameterised queries for databases and encode data before it is shown in a page.
  - **Security headers** sent with every response, which switch on protections inside the browser.
  - **Cookies and session management**, which decide who the application thinks the user is.
  - **A web application firewall**, which inspects HTTP requests before they reach the application.
  - **Rate limiting and monitoring**, which slow down abuse and make attacks visible in logs (module 30).
- Validation in the browser is for convenience only. An attacker can send requests without using the page at all, so the **server** must always validate again.
- A WAF is a **compensating control**: it can block known bad patterns while a real fix is prepared (sometimes called **virtual patching**), but it does not remove the flaw. Attackers can sometimes rephrase a request to get past a rule.
- Each layer should be tested, logged and owned by someone. A header nobody checks drifts away after a redeploy.

### In practice
- When asked to "harden" a site, list what exists in each layer first. Gaps are easier to see in a table than in your head.
- Ask developers which fixes belong in code and which can only be done at the server or edge. Headers and WAF rules are quick wins; input handling needs a code change.
- Start with the layers that cost least and protect most: HTTPS everywhere, secure cookies and a handful of headers.

```text
Layer              Owner        Present?   Notes
Input validation   Developers   Partial    Search box not validated
Security headers   Web team     Partial    No CSP, no HSTS
Cookies/sessions   Developers   Weak       Cookie missing Secure and HttpOnly
WAF                Network      None       -
Rate limiting      Web team     None       Login unlimited
```

### Common mistakes
- Relying on a WAF alone and leaving flaws in the code.
- Validating only in the browser.
- Making a list of defences but never testing that they work.

### Key terms
- **Defence in depth**: several independent layers of protection.
- **Allowlist**: a rule that accepts only values known to be good.
- **WAF**: a web application firewall that inspects and filters HTTP requests.
- **Virtual patching**: a rule that blocks attacks on a known flaw until the code is fixed.
- **Compensating control**: a control that reduces risk when the ideal fix is not yet possible.

## Lesson 2: Security headers: CSP, HSTS and friends

Headers are instructions that the server sends with each response and the browser obeys.

### Key ideas
- A **security header** is an HTTP response header that asks the browser to enforce a protection. They are cheap to add and work for every visitor.
- **`Strict-Transport-Security`** (HSTS) tells the browser to use only HTTPS for this site for a set time. It stops a visitor being tricked onto plain HTTP and defeats simple downgrade attacks. `max-age` is in seconds; 31536000 is one year. `includeSubDomains` applies it to subdomains. The `preload` option puts the domain in browsers' built-in lists and is hard to undo, so use it only when sure.
- **`Content-Security-Policy`** (CSP) lists where the page may load scripts, styles, images and frames from. A good policy limits the damage of **cross-site scripting** (module 50) because injected script from an unlisted source will not run. Useful directives: `default-src`, `script-src`, `object-src 'none'`, `base-uri 'self'` and `frame-ancestors`. Avoid `'unsafe-inline'` for scripts where you can; nonces or hashes are safer.
- **`X-Content-Type-Options: nosniff`** stops the browser guessing a file's type, which can turn an uploaded file into running script.
- **`Referrer-Policy`** limits how much of the page address is sent to other sites. `strict-origin-when-cross-origin` is a sensible choice.
- **`Permissions-Policy`** switches off browser features the page does not use, such as camera or geolocation.
- **Clickjacking** (loading your page in a hidden frame) is stopped by CSP's `frame-ancestors`. `X-Frame-Options` is the older header with the same purpose, still sent for old browsers.
- CSP can break a working site. Start with **`Content-Security-Policy-Report-Only`**, which reports violations without blocking, fix what it shows and then enforce.
- Headers must be on **every** response, including error pages, not only the home page.

### In practice
- Set headers once at the web server or proxy so applications do not each need to remember. An example for nginx:

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" always;
```

- Start with a short HSTS `max-age` (such as 300) and raise it once everything works over HTTPS.
- Open the browser's developer tools console to see CSP violations while you tune the policy.

### Common mistakes
- Copying a policy from the internet without testing. It may block the site's own scripts.
- Adding `'unsafe-inline'` and `*` to make errors disappear, which removes the protection.
- Setting headers on one page only.
- Turning on `preload` before every subdomain supports HTTPS.

### Key terms
- **HSTS**: a header that forces browsers to use HTTPS for a site.
- **CSP**: a header that lists the sources a page may load content from.
- **Clickjacking**: tricking a user into clicking a page loaded invisibly in a frame.
- **nonce**: a one-time random value that marks a script as allowed.
- **Report-only mode**: a policy that logs violations without blocking.

## Lesson 3: Cookies and session management

A session cookie is a temporary key to an account, so it needs protecting like a password.

### Key ideas
- HTTP has no memory. After login the server gives the browser a **session identifier**, usually in a **cookie**, and the browser sends it back with each request. Whoever holds that identifier is treated as the logged-in user. Stolen cookies lead to **session hijacking**.
- Cookie attributes that protect it:
  - **`Secure`**: the cookie is sent only over HTTPS.
  - **`HttpOnly`**: scripts cannot read the cookie, so cross-site scripting cannot steal it directly.
  - **`SameSite`**: limits sending the cookie on requests started from other sites. `Lax` is a good default; `Strict` is tighter; `None` (which requires `Secure`) allows cross-site use and is rarely needed. It helps against **cross-site request forgery** (CSRF), but a CSRF token is still good practice for actions that change data.
  - **`Path`, `Domain` and expiry**: keep the scope small. A cookie name with the **`__Host-`** prefix is accepted only if it is `Secure`, has `Path=/` and has no `Domain`, which locks it to one host.
- An example of a well-set header:

```text
Set-Cookie: __Host-session=9f2c...e1; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600
```

- Session handling rules (OWASP Session Management Cheat Sheet):
  - Use long, **random** identifiers from the framework, never ones built from a username or a counter.
  - Issue a **new** identifier at login so an attacker cannot plant a known one (**session fixation**).
  - Set an **idle timeout** (for example 15 to 30 minutes) and an **absolute timeout**, shorter for sensitive systems.
  - On logout, **destroy the session on the server**, not only in the browser.
  - Never put session identifiers in URLs, where they end up in logs and the Referer header.
- Combine with **multi-factor authentication** (module 6) so a stolen password alone is not enough, and ask for the password again before sensitive actions.

### In practice
- In the browser's developer tools, open the Application (or Storage) tab and check each cookie's flags.
- Check the server's own session settings. Many frameworks have one switch for secure defaults.
- Look in logs for one session identifier used from two countries or two very different browsers.

### Common mistakes
- Setting `HttpOnly` but forgetting `Secure`.
- Keeping the same session identifier before and after login.
- Long sessions that never expire.
- Storing sensitive data (such as a role) in a cookie the user can edit, instead of on the server.

### Key terms
- **Session**: the period during which the server treats requests as one user.
- **Session hijacking**: using a stolen session identifier to act as the user.
- **Session fixation**: forcing a user to log in with an identifier the attacker knows.
- **SameSite**: a cookie attribute that limits cross-site sending.
- **CSRF**: tricking a logged-in browser into sending an unwanted request.

## Lesson 4: Web application firewalls and rules

A WAF reads each request and decides whether it looks safe.

### Key ideas
- A **web application firewall** works at the HTTP level (layer 7, module 4). A network firewall (module 20) looks at addresses and ports; a WAF looks at URLs, headers, cookies and request bodies, so it can notice an injection attempt in a form field.
- WAFs run as a cloud service in front of the site, as a **reverse proxy**, or as a module in the web server. **ModSecurity** with the **OWASP Core Rule Set** (CRS) is a widely used open-source example; cloud providers sell their own.
- Two common approaches: a **negative model** blocks known bad patterns, and a **positive model** allows only known good requests. The CRS uses **anomaly scoring**: each suspicious feature adds points, and a request is blocked when the total passes a threshold.
- **False positives** (good requests blocked) and **false negatives** (bad requests allowed) are the main trade-off. A rule that blocks real customers is a business problem.
- Safe rollout: run in **detection-only** mode first, read the logs, add **exceptions** for legitimate traffic, then switch to blocking. In ModSecurity, `SecRuleEngine DetectionOnly` logs without blocking and `SecRuleEngine On` blocks.
- Custom rules suit specific problems. This rule denies the admin area to anyone outside the office range:

```text
SecRule REQUEST_URI "@beginsWith /admin" \
    "id:10001,phase:1,deny,status:403,log,msg:'Admin area from outside office range',chain"
    SecRule REMOTE_ADDR "!@ipMatch 192.0.2.0/24"
```

- **Rate limiting** limits requests per client per time period. It slows password guessing on login forms (module 6), scraping and some denial-of-service. A refused request should return status **429 Too Many Requests**, with a `Retry-After` header. Limit by account as well as by address, as attackers spread requests over many addresses.
- Send WAF logs to the SIEM (module 34). Repeated blocked requests from one client are a useful alert (module 36).

### In practice
- Put the WAF in detection-only mode, collect a week of logs, then review the top rules that fired and decide which are real attacks and which are false alarms.
- Document every exception with who asked for it and why, in the same way as vulnerability exceptions (module 47).
- Keep the rule set updated; new releases track new attack patterns.

### Common mistakes
- Switching straight to blocking mode and breaking the site.
- Treating the WAF as the fix and leaving the code flaw open.
- Disabling a noisy rule completely instead of adding a narrow exception.
- Forgetting that traffic must go through the WAF: if the origin server is reachable directly, attackers can bypass it.

### Key terms
- **WAF**: a firewall that understands and filters HTTP requests.
- **Reverse proxy**: a server that receives requests on behalf of the real application.
- **Anomaly scoring**: blocking when the combined score of suspicious features passes a threshold.
- **False positive**: a legitimate request that is wrongly blocked.
- **Rate limiting**: restricting how many requests a client may make in a period.

## Lesson 5: Verifying the defences work

A defence you have not tested is only an assumption.

### Key ideas
- **Verification** means checking, with evidence, that each control is in place and behaves as intended. It supports the audit trail (module 7) and catches settings lost in a redeploy.
- Only test systems you own or are **authorised** to test, with the owner's agreement (module 53 covers authorisation). Checking your own headers is safe; running attack tools against someone else's site is not.
- **Headers**: request the response headers and read them. `curl -I` sends a HEAD request and prints the headers.

```bash
curl -sI https://portal.example.com/ | grep -i -E "strict-transport|content-security|x-content-type|referrer|permissions"
```

- **Cookies**: `curl -sI` also shows `Set-Cookie`; confirm `Secure`, `HttpOnly` and `SameSite` are present.
- **Online and built-in checkers**: tools such as Mozilla Observatory give a grade and list what is missing. Browser developer tools show CSP violations.
- **Scanners** (module 48): OWASP ZAP can run a **baseline scan**, which watches a site passively and reports missing headers and cookie flags without attacking it. Run it against a test copy of your own site first.
- **WAF**: confirm in your own test environment that a deliberately harmless test request that should trigger a rule appears in the WAF log as blocked or flagged. Check that normal customer traffic is not blocked.
- **Rate limiting**: send a controlled number of requests from a test machine and confirm that the limit returns 429 and normal use is unaffected.
- Record **before and after**: the same check run before the change and after it, with dates. This is the evidence for the ticket and for an auditor.
- Re-run the checks on a schedule and in the release pipeline (module 51), so a missing header fails the build instead of reaching users.

### In practice
- Save the output of each check in the change ticket as proof.
- Test both a normal user path (login, search, checkout) and the protected paths, so you notice if a defence broke the application.
- Report what could not be fixed, with the reason and the compensating control, rather than leaving it out.

```text
Check                     Before                 After
Strict-Transport-Security Missing                max-age=31536000
Content-Security-Policy   Missing                Report-Only, then enforced
Session cookie flags      none                   Secure; HttpOnly; SameSite=Lax
Login rate limit          None                   5 per minute per account, 429
WAF mode                  None                   Detection-only, then blocking
```

### Common mistakes
- Checking only the home page. Test login, error and API paths too.
- Testing only that the defence is present, not that the site still works.
- Running tools against systems without written permission.
- Reporting "done" without saved evidence.

### Key terms
- **Verification**: showing with evidence that a control works.
- **Baseline scan**: a passive scan that looks for common weaknesses without attacking.
- **Before-and-after evidence**: matching results from before and after a change.
- **Regression**: a protection that stops working after a later change.

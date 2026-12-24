# Module 52: Web Application Defences

Module 50 showed how web applications fail and module 51 how to build them more safely. This module is about the defences you add around a web application that is already running: security headers that tell the browser how to behave, cookies and sessions that keep logins safe, a **web application firewall** (WAF) that filters requests, and rate limits that slow abuse. No single layer is enough, so the last lesson shows how to check that each one really works. Examples use the invented site `portal.example.com`, the documentation address range 192.0.2.0/24 and only your own systems: never test a site you are not authorised to test.

## Lesson 1: Layers of web defence

Picture the login page of `portal.example.com`. A developer forgot to check one form field, so an attacker can slip a harmful script into it. If that were the only protection, the site would be broken. In a well-defended site, other layers catch the mistake: the browser refuses to run the script, the firewall in front of the site blocks the request, and the logs show someone trying. By the end of this lesson you should be able to name the layers of web defence, say what each one is for, and explain why you want more than one.

### Why one layer is never enough

**Defence in depth** (modules 1 and 22) means stacking controls so that a failure in one does not mean a breach. Every control fails sometimes. Developers make mistakes, rules have gaps, settings are lost when a server is rebuilt. If the site's safety depends on a single control working perfectly forever, it will eventually be unsafe. A web application gives you several places to put controls, such as the code, the browser, the session, the server and the network edge, and the rest of this module covers them one at a time.

### The layers, from the inside out

The innermost layer is the application code. **Input validation** checks that data has the expected type, length and format before the application uses it. The strongest form is an **allowlist**, which accepts only values known to be good, such as "exactly six digits" for a code, instead of trying to list every bad value. Databases should be queried with parameterised queries so that input can never be treated as a command, and any data shown in a page should be encoded so that it is displayed as text and never run as script. Module 50 explained why those mistakes matter, and module 51 shows how to avoid them.

The next layer is the browser. The server can send **security headers** with each response that switch on protections inside the visitor's browser (lesson 2). The **cookies and session management** layer decides who the application believes the user is (lesson 3). Further out, a **web application firewall** inspects HTTP requests before they reach the application (lesson 4). Finally, **rate limiting** and **monitoring** slow abuse and make attacks visible in logs (module 30), so that you notice an attacker even when every other layer holds.

### Where each layer is fixed

Different layers belong to different people, which is why a list helps. Input handling is a code change, so it belongs to developers and takes a release. Headers and WAF rules are changes to the web server or the network edge, so they are quick wins that the web or network team can make without touching the application. Cookie settings are usually a mix, often one framework setting that developers own. Knowing this lets you split the work sensibly and ask the right person.

Two ideas to hold on to. First, validation in the browser, such as a form that refuses letters in a phone number field, is only for the visitor's convenience. An attacker does not need your page: they can send requests with their own tools, so the **server** must always validate again. Second, a WAF is a **compensating control**. It can block known bad patterns while a proper fix is prepared, which is called **virtual patching**, but it does not remove the flaw, and a determined attacker can sometimes rephrase a request to slip past a rule. Never let "we have a WAF" close a code flaw ticket.

### Starting a hardening review

When you are asked to harden a site, first list what exists in each layer. Gaps are easier to see in a table than in your head:

```text
Layer              Owner        Present?   Notes
Input validation   Developers   Partial    Search box not validated
Security headers   Web team     Partial    No CSP, no HSTS
Cookies/sessions   Developers   Weak       Cookie missing Secure and HttpOnly
WAF                Network      None       -
Rate limiting      Web team     None       Login unlimited
```

This table says that the site has some validation but not everywhere, some headers but not the two that matter most, a session cookie that can be stolen more easily than it should, and nothing to stop someone guessing passwords all night. The order to fix them is the one that costs least and protects most: serve everything over HTTPS, fix the cookie flags, add a handful of headers, and set a rate limit on the login. The deeper code changes follow, and the WAF can cover the gap meanwhile. Each layer should also be tested, logged and owned by a named person, because a header that nobody checks quietly disappears after the next redeploy.

### In practice

- A colleague says the site "is secure because it has a WAF". You ask for the list of layers and find that headers and cookie flags were never set, which the WAF would not have caught.
- You ask developers which of the findings need a code change and which can be done at the server. The headers go to the web team this week, and the search box fix goes into the next release.
- You write the layer table into the ticket, with an owner for each row, so progress can be seen at a glance.

### Common mistakes

- Relying on a WAF alone and leaving flaws in the code.
- Validating only in the browser.
- Making a list of defences but never testing that they work.

### Key ideas

- Defence in depth means several independent layers, because any single one will sometimes fail.
- The layers are code, headers, cookies and sessions, a WAF, and rate limiting with monitoring.
- The server must always validate input again, whatever the browser did.
- A WAF is a compensating control that buys time, never a replacement for a fix.
- Each layer needs an owner and a test.

### Key terms

- **Defence in depth**: several independent layers of protection.
- **Allowlist**: a rule that accepts only values known to be good.
- **WAF**: a web application firewall that inspects and filters HTTP requests.
- **Virtual patching**: a rule that blocks attacks on a known flaw until the code is fixed.
- **Compensating control**: a control that reduces risk when the ideal fix is not yet possible.

## Lesson 2: Security headers: CSP, HSTS and friends

Every time your browser loads a page, the server first sends a few lines of instructions called **headers**, then the page itself. Some headers describe the content. A **security header** asks the browser to switch on a protection. They cost almost nothing to add, they work for every visitor and they close whole classes of attack. This lesson explains the important ones, what each stops, and how to add them without breaking your own site.

### HSTS: always use HTTPS

Suppose a visitor types `portal.example.com` into a café's Wi-Fi network. The browser first tries plain HTTP, and the site redirects it to HTTPS. In that short first step, an attacker on the same network could intercept the connection and show a fake page. The **`Strict-Transport-Security`** header (HSTS) closes that gap. Once the browser has seen it, it remembers for a set time to use only HTTPS for this site, and upgrades even a typed `http://` link before sending anything.

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

`max-age` is how long the browser remembers, in seconds, and 31536000 is one year. `includeSubDomains` applies the rule to every subdomain too, so it is safe only when all of them work over HTTPS. The `preload` option asks browsers to ship your domain in a built-in list, which protects even the first visit, but it requires a max-age of at least a year, `includeSubDomains` and the `preload` word itself, and it is hard to undo, so use it only when you are certain. Start with a short max-age such as 300 seconds and raise it once you have seen that everything works.

### CSP: say where content may come from

Cross-site scripting (module 50) works when an attacker gets their script to run inside your page. The **`Content-Security-Policy`** header (CSP) defeats much of the damage by listing where the page may load scripts, styles, images and frames from. A script from a source that is not on the list simply does not run, even if the attacker managed to inject it.

```text
Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

Read this one directive at a time. `default-src 'self'` says that, unless another directive overrides it, content may only come from the site's own origin. `object-src 'none'` forbids old plug-in content. `base-uri 'self'` stops an attacker changing the address that relative links resolve against. `frame-ancestors 'none'` stops any other site from putting yours inside a frame, which defeats **clickjacking**, where a victim is tricked into clicking something on your page that is loaded invisibly under a decoy. If you need scripts from elsewhere, add them with `script-src`, and avoid `'unsafe-inline'` where you can, because it allows exactly the injected script the policy is meant to stop. Safer options are a **nonce**, a random one-time value the server puts on each allowed script tag, or a hash of the script.

A policy that is too strict breaks a working site, so do not switch it on blindly. Send **`Content-Security-Policy-Report-Only`** first. It reports what would have been blocked without blocking anything, you fix what it shows, and only then you enforce the policy.

### The smaller headers

**`X-Content-Type-Options: nosniff`** stops the browser guessing a file's type. Without it, a browser might decide that an uploaded file labelled as an image is really a script and run it. **`Referrer-Policy`** limits how much of the page address is sent to other sites when a visitor clicks a link, which matters when addresses contain private details. `strict-origin-when-cross-origin` is a sensible choice. **`Permissions-Policy`** switches off browser features your page does not use, such as the camera or geolocation. The older **`X-Frame-Options`** header does the same job as `frame-ancestors`, and is still sent for old browsers.

These four headers are a sensible starting set for most sites, and each can be tuned later as you learn what your pages need. Headers only help if they arrive, so they must be on **every** response, including error pages and API replies, not just the home page. The easiest way is to set them once at the web server or reverse proxy, so no application has to remember. For nginx:

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" always;
```

The word `always` makes nginx add the header to error responses as well as successful ones. Because the headers are set in one place, a later change is one edit instead of a change to every application behind the proxy, and a check on the proxy covers all of them. Note that this CSP will block any inline script or third-party script the site uses today, which is why you test it in report-only mode first.

### In practice

- You open the browser's developer tools console while tuning the policy. Every blocked item appears as a message naming the rule, so you can add the one source you genuinely need.
- You start HSTS with `max-age=300`, confirm that every page and subdomain works over HTTPS, and then raise it step by step to a year.
- A scan reports a missing header on `/api/` only. The proxy rule was applied to the main site and not the API, so you move it to a place that covers both.

### Common mistakes

- Copying a policy from the internet without testing. It may block the site's own scripts.
- Adding `'unsafe-inline'` and `*` to make errors disappear, which removes the protection.
- Setting headers on one page only.
- Turning on `preload` before every subdomain supports HTTPS.

### Key ideas

- Security headers ask the browser to enforce protections, and cost little to add.
- HSTS forces HTTPS, CSP limits where content may load from, and `frame-ancestors` stops clickjacking.
- `nosniff`, `Referrer-Policy` and `Permissions-Policy` close smaller gaps.
- Test CSP in report-only mode before enforcing, and send headers on every response.

### Key terms

- **HSTS**: a header that forces browsers to use HTTPS for a site.
- **CSP**: a header that lists the sources a page may load content from.
- **Clickjacking**: tricking a user into clicking a page loaded invisibly in a frame.
- **nonce**: a one-time random value that marks a script as allowed.
- **Report-only mode**: a policy that logs violations without blocking.

## Lesson 3: Cookies and session management

When you log in to `portal.example.com`, you type your password once, not on every page. That works because the server gives your browser a small piece of data after login, and the browser sends it back with each request. This data is the session cookie, and for as long as it is valid it works like a temporary key to your account. This lesson shows how that works, how attackers steal or plant such keys, and which settings protect them.

### How a session works

HTTP has no memory: each request is separate, and the server does not know that two requests come from the same person. After a successful login the server creates a **session**, which is its record that this user is logged in, and gives the browser a long random **session identifier**, usually in a **cookie**. The browser sends the cookie with every later request, and the server looks it up. Whoever presents the identifier is treated as the logged-in user. So if an attacker gets hold of it, by stealing it from the browser or intercepting it on the network, they can act as the user without knowing the password. This is **session hijacking**.

### The cookie attributes that protect it

A cookie is set with a header, and several attributes control how the browser handles it. The **`Secure`** attribute means the cookie is sent only over HTTPS, so it cannot be read from plain traffic. The **`HttpOnly`** attribute stops scripts on the page from reading the cookie, so a cross-site scripting flaw cannot simply copy it. The **`SameSite`** attribute limits sending the cookie on requests started from other sites. `Lax` is a good default, `Strict` is tighter, and `None` (which requires `Secure`) allows cross-site use and is rarely needed. `SameSite` helps against **cross-site request forgery** (CSRF), where a page on another site makes your logged-in browser send an unwanted request. A CSRF token for actions that change data is still good practice.

Why does the scope matter? A cookie set with `Domain=example.com` is sent to every subdomain, including a forgotten test site or a blog run by another team. If any of them has a flaw, the session cookie of the main portal is exposed to it. Keeping the cookie to a single host removes that risk, and a short expiry limits how long a copied cookie stays useful.

Keep the scope small with `Path`, `Domain` and an expiry. A cookie name with the **`__Host-`** prefix gets a strong guarantee: the browser accepts it only if it is `Secure`, has `Path=/` and has no `Domain` attribute, which locks it to one host. A well-set session cookie looks like this:

```text
Set-Cookie: __Host-session=9f2c...e1; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600
```

### Rules for the session itself

Settings on the cookie are half of it. The OWASP Session Management Cheat Sheet describes the rules for the server's side. Use long, **random** identifiers produced by the framework, never ones built from a username, a date or a counter, because those can be guessed. Issue a **new** identifier at login. If you keep the one the visitor had before logging in, an attacker who planted a known identifier in their browser will be logged in too once they sign in, which is **session fixation**.

Set an **idle timeout**, after which an unused session ends, for example 15 to 30 minutes, and an **absolute timeout**, after which it ends however active the user is, shorter for sensitive systems. When the user logs out, **destroy the session on the server**. Deleting the cookie in the browser is not enough, because a copy of the identifier would still work. Never put identifiers in URLs, where they end up in logs and in the `Referer` header sent to other sites. Keep sensitive data, such as a user's role, on the server, not in a cookie the user can edit.

Here is a short example of why renewal matters. An attacker visits the login page and receives identifier `abc123`. They find a way to make a victim's browser use that identifier, for example through a link or a flaw on a sister site. The victim logs in, and if the server keeps `abc123` as the logged-in identifier, the attacker, who already knows it, is now logged in as the victim. If the server issues a fresh identifier at login, `abc123` is worthless. The fix costs one line in most frameworks, and many have it switched on by default, which is why you check it instead of assuming.

Finally, assume cookies will sometimes be stolen anyway. **Multi-factor authentication** (module 6) means a stolen password alone is not enough, and asking for the password again before sensitive actions, such as changing an email address or paying, limits what a stolen session can do.

### In practice

- You open the browser's developer tools, go to the Application tab (Storage in some browsers) and look at each cookie's flags. A session cookie without `Secure` or `HttpOnly` becomes a ticket for the developers.
- You check the framework's session settings. Many have one switch for secure defaults, which is far better than hand-built cookie code.
- You search the logs for one session identifier used from two countries within a minute, a strong sign of hijacking (module 36 covers writing that detection).

### Common mistakes

- Setting `HttpOnly` but forgetting `Secure`.
- Keeping the same session identifier before and after login.
- Long sessions that never expire.
- Storing sensitive data, such as a role, in a cookie the user can edit instead of on the server.

### Key ideas

- A session cookie works like a key to an account, so whoever holds it is treated as the user.
- `Secure`, `HttpOnly` and `SameSite` are the key cookie attributes, and `__Host-` locks a cookie to one host.
- Use random identifiers, renew them at login, set idle and absolute timeouts and destroy sessions on logout.
- Multi-factor authentication and re-asking for the password limit the damage of a stolen session.

### Key terms

- **Session**: the period during which the server treats requests as one user.
- **Session hijacking**: using a stolen session identifier to act as the user.
- **Session fixation**: forcing a user to log in with an identifier the attacker knows.
- **SameSite**: a cookie attribute that limits cross-site sending.
- **CSRF**: tricking a logged-in browser into sending an unwanted request.

## Lesson 4: Web application firewalls and rules

Suppose that on a Monday morning your logs show someone sending the same strange text, full of quote marks and SQL words, to the search box of `portal.example.com`, hundreds of times a minute. A network firewall (module 20) cannot help much, because the traffic is a normal web request to the right address and port. A web application firewall reads what is inside the request and decides whether it looks safe. This lesson explains how one works, how to roll it out without hurting customers, and how it fits with rate limiting.

### What a WAF sees that a network firewall does not

A **web application firewall** works at the HTTP level, layer 7 in the model from module 4. A network firewall looks at addresses and ports. A WAF reads the URL, the headers, the cookies and the request body, so it can notice an injection attempt hidden in a form field. It can run as a cloud service in front of the site, as a **reverse proxy**, which is a server that receives requests on behalf of the real application, or as a module inside the web server. **ModSecurity** with the **OWASP Core Rule Set** (CRS) is a widely used open-source example, and cloud providers sell their own.

### How it decides

There are two broad approaches. A **negative model** blocks requests that match known bad patterns. A **positive model** allows only requests known to be good, for instance "this field is digits only", which is stronger but needs more work to set up. The CRS takes a middle path called **anomaly scoring**. Each suspicious feature of a request, such as an SQL keyword or an odd character sequence, adds points, and the request is blocked only when the total passes a threshold. One odd feature does not block a customer. Several together do.

Every WAF faces the same trade-off. A **false positive** is a good request that gets blocked, and a **false negative** is a bad request that gets through. Tighten the rules and you block more real customers. Loosen them and attackers pass. A rule that blocks paying customers is a business problem, and teams that suffer from it often switch the WAF off, so tuning is a necessary part of the job.

### Rolling it out safely

The safe order is: run in **detection-only** mode first, read the logs, add **exceptions** for legitimate traffic, then switch to blocking. In ModSecurity, the setting `SecRuleEngine DetectionOnly` logs matches without blocking, and `SecRuleEngine On` blocks. Collect a week of normal traffic, review which rules fired most, and decide which hits were real attacks and which were false alarms. Then handle each false alarm with a narrow exception, such as "ignore this rule for this parameter on this page", not by disabling the rule everywhere.

You can also write rules for specific problems. This one denies the admin area to anyone outside the office range:

```text
SecRule REQUEST_URI "@beginsWith /admin" \
    "id:10001,phase:1,deny,status:403,log,msg:'Admin area from outside office range',chain"
    SecRule REMOTE_ADDR "!@ipMatch 192.0.2.0/24"
```

The first line matches requests whose path starts with `/admin`. `chain` ties it to the second line, so the rule fires only when both are true: the path is under `/admin` and the client address is not inside 192.0.2.0/24 (the `!` means "not"). When it fires, the WAF returns 403 and writes a log entry with the message. It runs in phase 1, early, before the body is read.

### Rate limiting and logs

**Rate limiting** restricts how many requests a client may make in a period. It slows password guessing on login forms (module 6), scraping and some denial-of-service. A refused request should return status **429 Too Many Requests**. The response may also carry a `Retry-After` header saying how long to wait before trying again. Limit by account as well as by address, because attackers spread requests across many addresses.

Send WAF logs to the SIEM (module 34). Repeated blocked requests from one client make a useful alert (module 36), and the logs show which attacks your site actually faces. A WAF also gives you information for free. Every blocked request shows what attackers try against your site: which pages, which payloads and from where. If the same address tries a hundred injection strings in a minute, that is both a reason to block it at the edge and a reason to ask the developers whether any of those strings might work against the real code. Treat the log as a source of intelligence, not as noise. Document every exception with who asked for it and why, in the same way as vulnerability exceptions (module 47), and keep the rule set updated, because new releases track new attack patterns.

### In practice

- You put the WAF in detection-only mode, wait a week and review the five rules that fired most. Three hits are a customer-support form containing the word "select". You add a narrow exception for that field and keep the rule elsewhere.
- You test from the internet that the origin server's address does not answer directly. If it did, attackers could skip the WAF entirely.
- You add a login rate limit of five attempts a minute per account, and check that the response is 429 and normal users are not affected.

### Common mistakes

- Switching straight to blocking mode and breaking the site.
- Treating the WAF as the fix and leaving the code flaw open.
- Disabling a noisy rule completely instead of adding a narrow exception.
- Forgetting that traffic must go through the WAF: if the origin server is reachable directly, attackers can bypass it.

### Key ideas

- A WAF reads HTTP requests, which a network firewall does not, so it can spot attacks inside form fields.
- Anomaly scoring blocks a request only when its suspicious features add up past a threshold.
- Start in detection-only mode, add narrow exceptions, then block.
- Rate limiting returns 429 and should work per account as well as per address.
- Send WAF logs to the SIEM, and make sure the origin cannot be reached directly.

### Key terms

- **WAF**: a firewall that understands and filters HTTP requests.
- **Reverse proxy**: a server that receives requests on behalf of the real application.
- **Anomaly scoring**: blocking when the combined score of suspicious features passes a threshold.
- **False positive**: a legitimate request that is wrongly blocked.
- **Rate limiting**: restricting how many requests a client may make in a period.

## Lesson 5: Verifying the defences work

Teams often announce that a site has been "hardened", and months later a check finds the headers gone, because a redeploy replaced the server configuration. A defence you have not tested is only an assumption. This lesson shows how to check each layer from the earlier lessons, in a safe and legal way, and how to keep the evidence that proves it.

### Test only what you are allowed to

**Verification** means checking, with evidence, that each control is in place and behaves as intended. It supports the audit trail (module 7) and catches settings lost in a redeploy. But a first rule applies to all of it: only test systems you own or are **authorised** to test, with the owner's agreement (module 53 covers authorisation). Reading the headers of your own site is safe. Running attack tools against someone else's site is not, even if you mean well, and can be a crime.

### Checking headers and cookies

The simplest check is to ask for the headers and read them. `curl -I` sends a request that returns only the headers, and `-s` hides the progress bar:

```bash
curl -sI https://portal.example.com/ | grep -i -E "strict-transport|content-security|x-content-type|referrer|permissions"
```

The `grep` keeps only the lines you care about. `-i` ignores upper and lower case, because header names are not case sensitive, and `-E` allows the `|` to mean "or". If a header you expect is missing from the output, it is missing from the response. The same command also shows any `Set-Cookie` lines, so you can confirm `Secure`, `HttpOnly` and `SameSite` are present on the session cookie. Reading the output matters as much as running the command. A header can be present but wrong, for example a `max-age=0`, which switches HSTS off, or a CSP containing `*`, which allows content from anywhere. Compare each value with what you intended, not just with whether the line exists. Be careful to check more than the home page: run it against the login page, an error page and an API address, because a header applied in one place may be missing in another.

For a quick grade, online and built-in checkers such as Mozilla Observatory list what is missing, and the browser's developer tools show CSP violations. To go further, a scanner (module 48) such as OWASP ZAP can run a **baseline scan**. It crawls the site for a short time (one minute by default), then reports what passive checks found, such as missing headers and cookie flags. It sends no attacks, which makes it suitable for a build pipeline. Run it against a test copy of your own site first.

### Checking the WAF and the rate limit

For the WAF, work in your own test environment. Send a deliberately harmless test request that should trigger a rule, for example a search term containing a made-up marker the rule is configured to catch, and confirm that it appears in the WAF log as blocked or flagged. Then do the opposite check and confirm that ordinary customer actions, such as logging in, searching and paying, are not blocked.

For rate limiting, send a controlled number of requests from a test machine, just over the limit, and confirm that the extra ones receive status 429 while normal use is unaffected. The goal is to prove the control works, not to push the system over, so agree the time and the volume with the site's owner first, and avoid peak hours.

### Keeping evidence and repeating the checks

Think about what a result tells you. A passed header check proves only that headers are sent, not that the CSP is good, and a quiet WAF log might mean no attacks, or a WAF that is not in the path. Add a deliberate test for each control, such as the harmless marker above, so a silent result is explained. Record **before and after**: the same check run before the change and after it, with dates. This is the evidence for the ticket and for an auditor, and it shows the improvement in plain terms:

```text
Check                     Before                 After
Strict-Transport-Security Missing                max-age=31536000
Content-Security-Policy   Missing                Report-Only, then enforced
Session cookie flags      none                   Secure; HttpOnly; SameSite=Lax
Login rate limit          None                   5 per minute per account, 429
WAF mode                  None                   Detection-only, then blocking
```

Verification should not be a one-off. A **regression**, a protection that stops working after a later change, is the usual way defences disappear. Re-run the checks on a schedule and in the release pipeline (module 51), so that a missing header fails the build instead of reaching users. And report honestly what could not be fixed, with the reason and the compensating control, rather than leaving it out of the report.

### In practice

- You save the output of each check in the change ticket. Six months later an auditor asks how you know the cookies were secure, and the answer is a dated entry.
- You test a normal user path, such as login, search and checkout, as well as the protected paths, so you notice if a defence broke the application.
- A release removes the HSTS header from a proxy file. The pipeline's header check fails, and the release is stopped before any visitor sees the change.

### Common mistakes

- Checking only the home page. Test login, error and API paths too.
- Testing only that the defence is present, not that the site still works.
- Running tools against systems without written permission.
- Reporting "done" without saved evidence.

### Key ideas

- Verification means showing with evidence that each control is present and works.
- Only test systems you own or are authorised to test.
- `curl -sI` shows headers and cookies, and a ZAP baseline scan checks them passively.
- Test the WAF and rate limit in a test environment, and confirm normal use still works.
- Keep before-and-after evidence and repeat the checks in the pipeline to catch regressions.

### Key terms

- **Verification**: showing with evidence that a control works.
- **Baseline scan**: a passive scan that looks for common weaknesses without attacking.
- **Before-and-after evidence**: matching results from before and after a change.
- **Regression**: a protection that stops working after a later change.

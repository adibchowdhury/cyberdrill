# Module 50: Web Application Security for Defenders

Most of what a company shows the world is a web application: the customer portal, the shop, the booking form, the staff intranet. Web applications accept input from anyone, talk to databases and hold sensitive data, so they are among the most attacked systems there are. This module covers how a web application works and where it breaks, the OWASP Top 10, how injection is prevented, how access control and login flaws are prevented, and how to test your own applications safely. Everything is taught from the defender's side: what the flaw is, how to spot it in a design or a log, and how to fix it. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and testing is only ever done on systems you own or have written permission to test.

## Lesson 1: How web applications work and where they break

You cannot defend a web application until you can describe what happens between a click and a page.

### Key ideas
- A browser sends an **HTTP request** (a method such as `GET` or `POST`, a path, headers and sometimes a body) over **HTTPS** to a web server. The server runs application code, often reads or writes a **database**, and sends back a **response** with a status code and content.
- Common status codes: `200` OK, `301` and `302` redirects, `401` not authenticated, `403` not allowed, `404` not found and `500` server error. A burst of `404`s or `500`s in a log is a signal worth looking at.
- HTTP has no memory. To remember who you are after login, the server issues a **session identifier**, usually in a **cookie**, and the browser sends it with every later request. Whoever holds that cookie is treated as you (module 6).
- A typical application has **tiers**: the browser (the client), the web or application server, and the database and other back-end services. Each tier is a place to defend.
- **Never trust the client.** Everything the browser sends (form fields, cookies, headers, hidden fields, URLs) can be changed by the person using it. Checks done only in the browser's JavaScript are a convenience, not a control. The server must check everything again.
- Where applications break: at every **input** (forms, URL parameters, file uploads, headers, APIs), at every **trust decision** (who may see this record?), in how **sessions** are created and ended, in the **components** they are built from, and in how they are **configured**.
- An **API** is the same idea without a page: a program sends requests and gets structured data (often JSON) back. Mobile apps and single-page sites use APIs, and they need the same defences as pages.

### In practice
- Draw the request path for your application: browser, load balancer or web application firewall (WAF), web server, application code, database. Mark where users are authenticated and where input first enters.
- Read a web server access log line and name each part:

```text
203.0.113.25 - - [17/Dec/2026:09:14:02 +0000] "GET /orders?id=1042 HTTP/1.1" 200 5123 "-" "Mozilla/5.0"
```

- Source address, time, method, path and query, protocol, status code, response size and user agent. This is the raw material for detection (modules 30 and 36).

### Common mistakes
- Believing a hidden form field, a disabled button or JavaScript validation stops anyone. They only stop honest users.
- Defending only the login page and forgetting the API behind it.
- Putting secrets, such as keys or passwords, in client-side code or in a URL, where logs and browser history keep them.

### Key terms
- **HTTP and HTTPS**: the request and response protocol of the web, and its encrypted form.
- **Cookie**: a small value a browser stores and sends back, often holding a session identifier.
- **Session**: the server's record that a series of requests belong to one signed-in user.
- **API**: an interface that programs use to request and exchange data.
- **WAF**: a web application firewall that filters web traffic before it reaches the application.

## Lesson 2: The OWASP Top 10

A shared list of the most common serious risks gives developers, testers and defenders one vocabulary.

### Key ideas
- The **Open Worldwide Application Security Project (OWASP)** is a non-profit that publishes free security guidance. Its **Top 10** is an awareness document listing the most critical web application security risks, built from data and community input and updated every few years. It is a starting point, not a complete standard.
- The 2021 edition, still widely used in courses, audits and job interviews, lists:

| Number | Risk | In one line |
|---|---|---|
| A01 | Broken Access Control | Users can do or see what they should not |
| A02 | Cryptographic Failures | Sensitive data is not protected in transit or at rest |
| A03 | Injection | Untrusted input is run as a command or query |
| A04 | Insecure Design | The design lacks the controls, so no code fix can add them |
| A05 | Security Misconfiguration | Defaults, extras and open settings left in place |
| A06 | Vulnerable and Outdated Components | Libraries and servers with known flaws |
| A07 | Identification and Authentication Failures | Weak login, passwords and session handling |
| A08 | Software and Data Integrity Failures | Updates, pipelines and data trusted without checking |
| A09 | Security Logging and Monitoring Failures | Attacks happen and nobody sees them |
| A10 | Server-Side Request Forgery (SSRF) | The server is tricked into fetching an attacker's chosen address |

- OWASP has published a newer edition that reorders some entries and adds or merges others. The ideas are the same, so learn the risks first and check the current list at owasp.org/Top10 when you write a report.
- Read the list as a **checklist of questions**: who can reach this data (A01)? Is it encrypted (A02)? What happens to input (A03)? Was security designed in (A04)? Is anything left at defaults (A05)? What do we run, and is it patched (A06)? How do people prove who they are (A07)? What do we trust without checking (A08)? Would we notice an attack (A09)? Can the server be made to call somewhere it should not (A10)?
- Related OWASP resources: the **Application Security Verification Standard (ASVS)** lists detailed requirements to test against, and the **Cheat Sheet Series** gives short, practical fixes for each topic.

### In practice
- Use the list to structure a review: for each risk, write where the application is exposed, the evidence, and the fix. That table is the deliverable of this module's project.
- Map findings from scanners (module 48) to Top 10 categories so a manager sees patterns rather than a flat list.
- Several categories are **design and process** problems (A04, A06, A08, A09). A scanner finds few of them, so they need questions and reading, not only tools.

### Common mistakes
- Treating the Top 10 as a pass mark. An application can avoid all ten and still have serious flaws.
- Fixing one reported example of a flaw and not the whole class of it.
- Quoting an old edition's numbers in a report without saying which edition.

### Key terms
- **OWASP**: the open community that publishes the Top 10 and related guidance.
- **OWASP Top 10**: a ranked awareness list of critical web application risks.
- **ASVS**: OWASP's detailed list of verification requirements for applications.
- **SSRF**: server-side request forgery, making a server send requests for an attacker.

## Lesson 3: Injection and how input handling prevents it

Injection happens when an application mixes data and commands, so data is executed.

### Key ideas
- **Injection** means untrusted input is sent to an interpreter (a database, an operating system shell, a directory query, a template engine) as part of a command, and the interpreter cannot tell where the programmer's command ends and the user's data begins.
- **SQL injection** is the best-known kind. If code builds a query by joining strings, input can change the meaning of the query and expose or alter data. The same idea applies to operating system commands, LDAP queries and others.
- **Cross-site scripting (XSS)** is injection into a web page: input is shown to other users without being made safe, so their browsers run a script they did not expect. Impact includes stolen sessions and actions taken as the victim. In the 2021 list, XSS sits under Injection.
- The root fix is **separation of data from code**:
  - **Parameterised queries** (prepared statements): the query's shape is fixed first and values are supplied separately, so they can never become part of the command.
  - **Output encoding**: turn characters that mean something in HTML, JavaScript or a URL into harmless text when displaying data.
  - **Allow-list input validation**: accept only what is expected (a number, a date, a known list), and reject the rest. It reduces risk but is not a substitute for parameterisation.
  - **Least privilege** for the database account: the web application should not connect as an administrator.
- Defence in depth: a **Content Security Policy (CSP)** header limits where scripts may load from, `HttpOnly` cookies stop scripts reading the session cookie, and a WAF may block known patterns. These reduce damage but do not replace fixing the code.

### In practice
- A code reviewer looks for the unsafe pattern. This is the shape of the flaw (a fictional line, shown so you can recognise it in review):

```python
# Unsafe: user input is joined into the query text
query = "SELECT * FROM orders WHERE id = " + request_id
```

- And the fix: the value is passed separately from the query.

```python
# Safe: a parameterised query keeps data out of the command
cursor.execute("SELECT * FROM orders WHERE id = %s", (request_id,))
```

- In logs, injection attempts often show as unusual characters or keywords in parameters, a rise in `500` errors from the same path, or one source trying many variations. A sample search for a SIEM (module 36), adapt the field names to yours:

```text
status=500 | stats count by src_ip, uri_path | where count > 50
```

- Make error pages generic. Detailed database errors shown to users help attackers and should only go to logs.

### Common mistakes
- Relying on a blocklist of "bad" characters. Attackers find encodings and variants that slip through.
- Using parameterised queries in most places and string-building in one forgotten report page.
- Validating input in the browser only.
- Giving the application's database account full administrator rights.

### Key terms
- **Injection**: untrusted input being executed as part of a command or query.
- **SQL injection**: injection into a database query.
- **XSS**: cross-site scripting, injection of script into pages other users view.
- **Parameterised query**: a query where values are passed separately from the command text.
- **Output encoding**: making data safe for the place it is shown.

## Lesson 4: Broken access control and authentication flaws

The most common serious web flaw is not clever: the application simply forgets to check who is asking.

### Key ideas
- **Access control** decides what an authenticated user may do. **Broken access control** is the top risk in the 2021 list because it is easy to get wrong and hard for scanners to detect: only someone who knows the business rules can tell that a request is wrong.
- Typical forms:
  - **Insecure direct object reference (IDOR)**: the application trusts an identifier from the request, such as `/invoices/1042`, without checking the invoice belongs to the signed-in user. A customer who changes the number sees someone else's record.
  - **Missing function-level checks**: an admin page or API is hidden, not protected. Anyone who knows or guesses the address can call it.
  - **Privilege escalation**: a user changes a field, such as `role=admin`, that the server should set itself.
  - Weak controls on **file access**, **cross-origin settings** and **tokens**.
- The fixes follow the principles of module 6: **deny by default**, enforce checks on the **server** for every request, check the **object** and not only the page, use **least privilege**, and log access failures. Prefer a single, central access check over copies scattered through the code.
- **Authentication flaws** (A07) are weaknesses in proving identity: allowing weak or breached passwords, no limit on repeated attempts (enabling credential stuffing and brute force, module 6), no **multi-factor authentication (MFA)**, predictable or long-lived session identifiers, session IDs that stay the same after login, and password reset flows that leak whether an account exists or can be taken over.
- Defences: MFA, a minimum length with a breached-password check (NIST SP 800-63B recommends screening and discourages forced periodic changes and composition rules), rate limiting and temporary lockout, secure password storage with a slow, salted hash designed for passwords (such as Argon2id, bcrypt or scrypt), new session identifiers after login, short idle timeouts, and full logout that ends the session on the server.
- Cookies should carry the attributes `Secure` (HTTPS only), `HttpOnly` (not readable by scripts) and `SameSite` (limits sending in cross-site requests, which reduces **cross-site request forgery**).

### In practice
- For each page and API, ask three questions: who is allowed here, where does the server check that, and what happens if someone who is not allowed asks anyway? Write the answers in a table. Test the answers with two ordinary test accounts of different roles.
- Detect trouble in logs: one account requesting a long run of sequential record numbers, many `403` responses from one source, or a normal user reaching admin paths.

```text
status=403 | stats count by src_ip, user | where count > 20
```

- Check response headers on your own application with a standard request and read the `Set-Cookie` line:

```bash
curl -sI https://portal.example.com/login | grep -i -E 'set-cookie|strict-transport'
```

### Common mistakes
- Hiding a link and calling the page protected.
- Checking permissions on the page that shows a list but not on the request that fetches one item.
- Storing passwords with a fast hash such as plain SHA-256, or without a salt.
- Telling the user whether the username or the password was wrong, which helps attackers find real accounts.

### Key terms
- **Access control**: rules deciding what each user may see or do.
- **IDOR**: using a changed identifier to reach another user's data because ownership was not checked.
- **Privilege escalation**: gaining more access than was granted.
- **MFA**: proving identity with more than one kind of factor.
- **Session fixation**: forcing a known session identifier on a user. Prevented by issuing a new identifier at login.

## Lesson 5: Testing your own applications safely

Finding your own flaws first is the point; doing it without permission is a crime in most countries.

### Key ideas
- **Authorisation comes first.** Only test systems you own or where you hold **written permission** that states scope, dates and what is off limits (modules 1 and 8). Laws such as the UK Computer Misuse Act and the US Computer Fraud and Abuse Act apply even to "well-meant" testing.
- Test in a **non-production environment** with test data wherever you can. If testing production is agreed, schedule it, warn the people who monitor it, and avoid anything that could damage data or availability.
- Mix methods. **Design review and threat modelling** find insecure design. **Code review** and **SAST** (static analysis of source) find flaws before running. **DAST** (dynamic analysis of a running application) and **dependency scanning** find others. **Manual testing** finds business-logic and access control flaws that tools miss. Penetration tests are a skilled, scoped, authorised version of all of these.
- Tools used defensively against your own test instance include an intercepting proxy such as OWASP ZAP, a vulnerability scanner (module 48), and dependency checkers. Run them with the narrowest scope and settings that answer the question, and read the results by hand: tools produce **false positives** and miss things.
- OWASP's **Web Security Testing Guide (WSTG)** is a free, structured list of what to test and how. Use it as a plan, with ASVS as the bar to test against.
- **Report so the fix is clear**: the risk in plain words, where it is, how to reproduce it using the safe test account (steps, not a weaponised exploit), the impact, the fix and the Top 10 category. Rank by risk (module 49), not by how interesting the flaw was.
- Practise legally: use deliberately vulnerable training applications in your own isolated lab (module 8), not live sites. Many organisations also run a **vulnerability disclosure policy**; if you find a flaw in someone else's site by accident, report it through that policy and do not keep probing.

### In practice
- A small, safe first scan of your own staging site with ZAP's baseline mode, which only passively checks and does not attack (check the current command and image name in OWASP's documentation):

```bash
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com
```

- Keep a **test log**: what was tested, when, from which address, with which account. It protects you and helps the monitoring team separate your testing from a real attack.
- Re-test after each fix, and add a regression test in the project's automated tests so the flaw cannot come back unnoticed.

### Common mistakes
- Testing "just a quick check" with no written permission.
- Running an aggressive scan against production during business hours.
- Handing over a raw tool report with hundreds of unranked findings.
- Fixing the single URL in the report instead of the shared code behind it.

### Key terms
- **SAST**: static application security testing, analysing source code without running it.
- **DAST**: dynamic application security testing, probing a running application.
- **Penetration test**: an authorised, scoped attempt to find and prove weaknesses.
- **Scope**: the systems, methods and dates a test is allowed to cover.
- **Regression test**: an automated check that a fixed flaw stays fixed.

## Lesson 6: API security and the OWASP API Top 10

Behind most modern web and mobile applications sits an API. It has no page to hide behind, so its defences must be in the API itself.

### Key ideas
- An **API** (lesson 1) lets programs request and send data, usually as JSON over HTTPS. Mobile apps, single-page sites, partners and internal services all use one. Every endpoint is a door, and the person calling it can send anything, not only what your own app would send.
- APIs need their own list. OWASP publishes the **API Security Top 10**, with a 2023 edition that is current at the time of writing (check owasp.org/API-Security for updates):

| Number | Risk | In one line |
|---|---|---|
| API1 | Broken Object Level Authorization | Changing an id in a request reaches another user's record |
| API2 | Broken Authentication | Weak or missing sign-in, tokens or key handling |
| API3 | Broken Object Property Level Authorization | A user can read or change fields they should not (such as `role`) |
| API4 | Unrestricted Resource Consumption | No limits on requests, size or cost, so the API can be exhausted or run up bills |
| API5 | Broken Function Level Authorization | An ordinary user can call administrative endpoints |
| API6 | Unrestricted Access to Sensitive Business Flows | A legitimate flow such as buying or signing up is abused at scale |
| API7 | Server Side Request Forgery | The API fetches an address chosen by the caller |
| API8 | Security Misconfiguration | Open defaults, verbose errors, missing security headers |
| API9 | Improper Inventory Management | Old versions and forgotten endpoints stay live and unpatched |
| API10 | Unsafe Consumption of APIs | Trusting data that comes back from third-party APIs |

- **Object level authorization (API1) is the most common serious flaw.** It is the IDOR from lesson 4: the API checks that you are signed in, but not that the order or account you asked for is yours. The fix is a check on every request that the signed-in user owns or may access that object. Random identifiers make guessing harder but are not a substitute for the check.
- **Authenticate every call.** Use a standard such as OAuth 2.0 or OpenID Connect rather than inventing a scheme. Give tokens short lives and the **narrowest scope**, validate them on every request (signature, expiry, audience), and never put them in URLs.
- **Return only what is needed.** Do not send the whole database row and rely on the client to hide fields (lesson 1). Build responses from an explicit list of fields, and accept only an explicit list of fields on input so a caller cannot set `isAdmin` by adding it.
- **Limit consumption.** Apply **rate limits** per user and per key, cap page sizes and request body sizes, set timeouts, and watch cost-bearing calls such as SMS or email sending.
- **Validate input against a schema.** An OpenAPI description lets you reject unexpected fields, types and sizes before your code runs (lesson 3).
- **Keep an inventory.** Know every API, version and environment that is exposed. Retire old versions, and keep test and staging APIs off the internet.
- **Log and monitor** (module 30): who called what, with which id, and the result. Signals worth alerting on are one account requesting many different object ids, a spike of `401`, `403` or `404` replies, and requests to endpoints nobody normally uses.

### In practice
- Spot an API1 attempt in a log: one authenticated user, many different ids in a short time.

```text
203.0.113.25 "GET /api/v1/orders/1041" 200 user=u-77
203.0.113.25 "GET /api/v1/orders/1042" 403 user=u-77
203.0.113.25 "GET /api/v1/orders/1043" 403 user=u-77
203.0.113.25 "GET /api/v1/orders/1044" 200 user=u-77
```

  The `200` responses for orders that may belong to other people are the ones to check, because they suggest the ownership test is missing.
- Review one endpoint against the table: who can call it, which object does it return, which fields, what limits apply and what is logged.
- Add API checks to the tests you run on your own applications (lesson 5), using test accounts and a non-production environment.

### Common mistakes
- Protecting the web pages but leaving the matching API endpoints open.
- Checking only that the caller is signed in, not that the object belongs to them.
- Returning full objects and trusting the app to hide sensitive fields.
- Leaving an old API version running because a few clients still use it.
- Putting an API key in a mobile app or in front-end code, where anyone can extract it.

### Key terms
- **OWASP API Security Top 10**: OWASP's list of the most critical API risks.
- **BOLA**: broken object level authorization, the API form of IDOR.
- **Scope**: the limit of what a token allows its holder to do.
- **Rate limit**: a cap on how many requests a caller may make in a period.
- **OpenAPI**: a standard description of an API that tools can use to validate requests.

# Module 50: Web Application Security for Defenders

Most of what a company shows the world is a web application: the customer portal, the shop, the booking form, the staff intranet. Web applications accept input from anyone, talk to databases and hold sensitive data, so they are among the most attacked systems there are. This module covers how a web application works and where it breaks, the OWASP Top 10, how injection is prevented, how access control and login flaws are prevented, how to test your own applications safely, and how to secure the APIs behind modern applications. Everything is taught from the defender's side: what the flaw is, how to spot it in a design or a log, and how to fix it. Examples use invented names and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24), and testing is only ever done on systems you own or have written permission to test.

## Lesson 1: How web applications work and where they break

You cannot defend a web application until you can describe what happens between a click and a page. This lesson follows one request from a customer's browser to a database and back, using an invented online bookshop, Harbour Books, whose customers sign in at `portal.example.com` to see their orders. Along the way it shows where the application accepts input, where it makes decisions about who may see what, and therefore where it can break. By the end you should be able to draw the path of a request, read a web server log line and explain why the server can never trust what the browser sends.

### What happens when a customer opens a page

A customer types the address into a browser. The browser opens an encrypted connection (HTTPS, the web's protocol wrapped in the encryption from module 5) to a web server and sends an **HTTP request**. A request has a **method** that says what is wanted, such as `GET` to fetch something or `POST` to submit a form, a **path** such as `/orders`, optional extra values in the address such as `?id=1042`, **headers** that carry details like the browser's name and cookies, and sometimes a **body** holding submitted form data.

The web server passes the request to the **application code**, the program Harbour Books wrote. That code decides what to do. To show an order it asks a **database**, a separate system that stores the shop's data, for the order with number 1042, builds an HTML page from the answer and returns it as an **HTTP response**. The response starts with a **status code**, a number that says how it went. `200` means success, `301` and `302` mean "look somewhere else", `401` means the request did not say who is asking, `403` means the server knows who is asking and refuses, `404` means nothing exists at that path and `500` means the application failed. In logs, an unusual run of `404` or `500` replies is often the first visible sign that someone is probing the application.

This layout has **tiers**: the browser, the web and application server, and the database and any other back-end services. Each tier is a separate place that needs defending, and the data passes through all of them.

### Sessions: how the server remembers you

HTTP has no memory. Each request arrives as if from a stranger, so the server cannot tell that the request for `/orders` comes from the same person who signed in a minute ago. To solve this, after a successful login the server creates a **session** (its record that a series of requests belong to one signed-in user) and gives the browser a random **session identifier**, usually stored in a **cookie**, which is a small value the browser keeps and sends back with every later request to that site.

The consequence is important. Whoever presents the cookie is treated as the user. If an attacker steals it, or guesses it because it was predictable, they are signed in as the customer without ever knowing the password. That is why sessions, their lifetimes and how they end are a large part of web security (module 6 covered the identity side).

### Never trust the client

Everything the browser sends can be changed by the person using it: form fields, cookies, headers, hidden fields and the address. A shop might hide the price in a form field, grey out a button for non-administrators, or check in JavaScript that a quantity is a positive number. These help honest users, and they stop nobody who deliberately edits a request with a browser's developer tools or a proxy. So every check that matters must be done again **on the server**, where the user cannot reach it. If a field is not checked on the server, assume it can contain anything.

The same rule covers data that comes from other places. A file name in an upload, a value in a header and a reply from a partner's service are all input to your application, and all need checking before use.

### Where applications break

Seen this way, the places where web applications fail fall into a handful of groups, and the rest of the module takes them in turn:

| Where it breaks | What goes wrong | Where this module covers it |
| --- | --- | --- |
| Inputs (forms, URLs, uploads, headers) | Input is treated as a command, so data runs as code | Lesson 3 |
| Trust decisions | The server does not check that this user may see this record | Lesson 4 |
| Sessions and login | Weak passwords, predictable or never-ending sessions | Lesson 4 |
| Components | Libraries and servers with known flaws are left in place | Lesson 2 |
| Configuration | Defaults, debug pages and open settings stay on | Lesson 2 |
| APIs | The same flaws, with no page to hide behind | Lesson 6 |

An **API** (application programming interface) is the same idea without the page. A program, such as the bookshop's mobile app, sends requests and receives structured data, often in a format called JSON, instead of a formatted page. Mobile apps, single-page sites and partner integrations all use APIs, and every API endpoint is a door that needs the same defences as a page.

### In practice

- Draw the request path for your application: browser, load balancer or web application firewall (WAF, a filter that inspects web traffic before it reaches the application), web server, application code, database. Mark where users are authenticated and where input first enters.
- Read a web server access log line and name each part:

```text
203.0.113.25 - - [17/Dec/2026:09:14:02 +0000] "GET /orders?id=1042 HTTP/1.1" 200 5123 "-" "Mozilla/5.0"
```

- From left to right this shows the source address, the time, the method, the path and query, the protocol version, the status code (`200`, success), the size of the response in bytes and the browser's user agent. This is the raw material for detection (modules 30 and 36).
- To see what a response tells the client, run `curl -I https://portal.example.com/` against your own site. The `-I` option asks for the headers only, so you can read the status line and any cookies without downloading the page.

### Common mistakes

- Believing a hidden form field, a disabled button or JavaScript validation stops anyone. They only stop honest users.
- Defending only the login page and forgetting the API behind it.
- Putting secrets, such as keys or passwords, in client-side code or in a URL, where logs and browser history keep them.

### Key ideas

- A request carries a method, a path, headers and sometimes a body; the response carries a status code and content.
- Applications have tiers (browser, server, database), and each needs defending.
- A session identifier in a cookie is how the server remembers a user, so whoever holds it is treated as that user.
- The client is never trusted: every check must be repeated on the server.
- Applications break at inputs, trust decisions, sessions, components and configuration, and APIs have the same weaknesses as pages.

### Key terms

- **HTTP and HTTPS**: the request and response protocol of the web, and its encrypted form.
- **Cookie**: a small value a browser stores and sends back, often holding a session identifier.
- **Session**: the server's record that a series of requests belong to one signed-in user.
- **API**: an interface that programs use to request and exchange data.
- **WAF**: a web application firewall that filters web traffic before it reaches the application.

## Lesson 2: The OWASP Top 10

Web applications fail in a small number of recurring ways, and security people have agreed a list of the most common serious ones so that developers, testers and defenders can speak about them in the same words. This lesson explains what the OWASP Top 10 is and is not, walks through each of its ten risks with a plain example, notes how the 2021 and 2025 editions differ, and shows how to use the list as a set of questions about your own application. By the end you should be able to name the ten categories, give an example of each and use them to structure a review.

### What the list is, and who makes it

The **Open Worldwide Application Security Project (OWASP)** is a non-profit community that publishes free security guidance. Its **Top 10** is an awareness document, built from data that organisations contribute about the flaws found in real applications, plus a community survey, and updated every few years. The most recent edition is **2025**, and the 2021 edition is still widely used in courses, audits and job interviews, so you will meet both. The list is a starting point and a shared vocabulary. It is not a complete standard, and an application can avoid all ten and still have serious flaws.

The two editions share most of their ideas. The table shows the 2025 list, with the 2021 position of each risk where it changed. (The 2025 list was checked against owasp.org; check the site for any later edition when you write a report.)

| 2025 | Risk | In one line | 2021 |
| --- | --- | --- | --- |
| A01 | Broken Access Control | Users can do or see what they should not | A01 |
| A02 | Security Misconfiguration | Defaults, extras and open settings left in place | A05 |
| A03 | Software Supply Chain Failures | Components, build tools and updates that are compromised or unchecked | A06 (widened) |
| A04 | Cryptographic Failures | Sensitive data is not protected in transit or at rest | A02 |
| A05 | Injection | Untrusted input is run as a command or query | A03 |
| A06 | Insecure Design | The design lacks the controls, so no code fix can add them | A04 |
| A07 | Authentication Failures | Weak login, passwords and session handling | A07 |
| A08 | Software or Data Integrity Failures | Updates, pipelines and data trusted without checking | A08 |
| A09 | Security Logging and Alerting Failures | Attacks happen and nobody sees them | A09 |
| A10 | Mishandling of Exceptional Conditions | Errors and failures handled in ways that expose data or fail open | new |

In the 2021 edition, "Vulnerable and Outdated Components" was A06 and server-side request forgery (SSRF) was its own entry, A10. In 2025 SSRF is counted within Broken Access Control. Learn the risks first; the numbering matters less than being able to say which edition a report uses.

### The ten risks, one at a time

**Broken access control** is the server failing to check what a signed-in user is allowed to do. If Harbour Books lets any customer view `/orders?id=1043` by changing the number, access control is broken. It has been first on both lists, and lesson 4 covers it in detail.

**Security misconfiguration** means settings that are left unsafe: a default administrator password, a debug page left switched on, a storage folder open to everyone, detailed error messages shown to visitors, or a service nobody needs still running. It is common because modern applications have thousands of settings.

**Software supply chain failures** (called "vulnerable and outdated components" in 2021) are about everything your application is built from. Harbour Books's code uses libraries written by others, runs on a web server and a framework, and is assembled by build tools. A known flaw in any of them is a flaw in the shop, which links this risk to the vulnerability management of module 47, and an attacker who poisons a library or a build step reaches every application that uses it.

**Cryptographic failures** are about protecting data with encryption badly or not at all: sending logins over plain HTTP, storing card numbers unencrypted, using outdated algorithms or weak keys (module 5).

**Injection** is untrusted input being executed as part of a command or query, so that data becomes code. Lesson 3 explains it.

**Insecure design** is the absence of a control that the design should have contained. If a password reset can be requested a million times without limit, no single line of code is wrong; the design left out a limit. Such flaws are found by asking "how could this be abused?" at design time, which is called threat modelling, rather than by scanning.

**Authentication failures** are weaknesses in proving who someone is: weak or breached passwords, no limit on guessing, no second factor, sessions that never expire. Lesson 4 covers them.

**Software or data integrity failures** happen when an application trusts code or data without checking where it came from, for example installing an update that is not signed or loading a script from a third-party site the shop does not control.

**Security logging and alerting failures** mean attacks happen and nobody sees them, because events are not recorded, the records are not kept, or nobody is alerted. Logging is the detection side of everything in this module (modules 30 and 36).

**Mishandling of exceptional conditions** is new in 2025. It covers what an application does when something goes wrong: an error that reveals internal details, a failed security check that lets the request through ("fails open"), or a crash that leaves data half-updated. A defender asks, for each check, what happens if the check itself fails.

### Using the list as questions

A list of names is easy to memorise and hard to use, so turn each risk into a question about the application in front of you: who can reach this data? Is it encrypted? What happens to input? Was security designed in? Is anything left at defaults? What do we run, and is it patched? How do people prove who they are? What do we trust without checking? Would we notice an attack? What happens when something fails? Going through those ten questions for one application, and writing down where it is exposed, the evidence and the fix, produces a review that a manager can read.

Two related OWASP resources help. The **Application Security Verification Standard (ASVS)** lists detailed requirements you can test an application against, and the **Cheat Sheet Series** gives short, practical fixes for each topic.

### In practice

- Use the list to structure a review: for each risk, write where the application is exposed, the evidence and the fix. That table is the deliverable of this module's project.
- Map findings from scanners (module 48) to Top 10 categories so a manager sees patterns rather than a flat list.
- Several categories are design and process problems (insecure design, supply chain, integrity, logging). A scanner finds few of them, so they need questions and reading, not only tools.
- Say which edition you use in a report, for example "OWASP Top 10:2025, A01".

### Common mistakes

- Treating the Top 10 as a pass mark. An application can avoid all ten and still have serious flaws.
- Fixing one reported example of a flaw and not the whole class of it.
- Quoting an old edition's numbers in a report without saying which edition.

### Key ideas

- The OWASP Top 10 is an awareness list of the most critical web application risks, built from real data and updated every few years.
- The 2025 edition is current; the 2021 edition is still widely quoted, and most risks appear in both.
- The ten risks cover access control, misconfiguration, supply chain, cryptography, injection, design, authentication, integrity, logging and exceptional conditions.
- Some risks are code flaws and some are design and process flaws, which tools find poorly.
- Turn each risk into a question about your own application, and name the edition in reports.

### Key terms

- **OWASP**: the open community that publishes the Top 10 and related guidance.
- **OWASP Top 10**: a ranked awareness list of critical web application risks.
- **ASVS**: OWASP's detailed list of verification requirements for applications.
- **SSRF**: server-side request forgery, making a server send requests for an attacker.
- **Threat modelling**: asking at design time how a system could be abused, and what stops it.

## Lesson 3: Injection and how input handling prevents it

Injection is one of the oldest and most damaging web flaws, and one of the most preventable. It happens when an application mixes data and commands, so data supplied by a user is carried out as if the programmer had written it. This lesson explains why that happens, shows the pattern in code so you can recognise it in a review, and teaches the defences in the order they matter: keep data out of commands, make output safe, validate input, limit what the application can do, and add layers around it. It also shows what an attempt looks like in a log.

### The problem: data that becomes a command

Harbour Books lets a customer look up an order. The code needs to ask the database for the order whose number the customer typed. A database is controlled by commands, and the language for relational databases is **SQL**. A command to fetch order 1042 reads `SELECT * FROM orders WHERE id = 1042`. The easy way for a programmer to build this is to glue the customer's input into the command text:

```python
# Unsafe: user input is joined into the query text
query = "SELECT * FROM orders WHERE id = " + request_id
```

For an honest customer, `request_id` is `1042` and everything works. But the database receives one long string and cannot tell where the programmer's command ends and the customer's data begins. If `request_id` contains text that is itself valid SQL, the database runs that text too, and the attacker has changed what the query does. They might read other people's orders, or change or delete records. The same idea applies wherever an application hands text to an **interpreter**, which is any program that carries out commands written as text: a database, the operating system's shell, a directory service (module 6) or a template engine. This weakness is **injection**, and it is a category of its own in the OWASP Top 10.

### Cross-site scripting

**Cross-site scripting (XSS)** is the same mistake in a different place: the page itself. Suppose Harbour Books shows customer reviews, and a review containing a snippet of JavaScript is placed into the page exactly as typed. Every visitor's browser now runs that script, as if the shop had written it, with the access that the shop's pages have. The script can read what the page shows, act as the visitor, or steal the session cookie from lesson 1, and the visitor sees nothing unusual. Stored in the database it harms every viewer; reflected from a search box it can harm anyone who follows a prepared link. In the OWASP lists XSS is part of Injection.

### The root fix: keep data out of the command

All forms of injection are cured at the same point: the program must keep data and code separate so that data can never be interpreted as a command.

**Parameterised queries** (also called prepared statements) do this for databases. The programmer writes the shape of the query with placeholders, and passes the values separately. The database receives the structure and the values through different channels, so a value is never read as part of the command, whatever characters it contains:

```python
# Safe: a parameterised query keeps data out of the command
cursor.execute("SELECT * FROM orders WHERE id = %s", (request_id,))
```

Look carefully at how this differs from the first example. Nothing is joined together. The `%s` is a placeholder, and the value travels as a separate argument. Using the programming language's own database interface in this way is the single most effective defence against SQL injection. Frameworks that build queries for you usually do it by default, but most of them also offer a way to write raw SQL, and that is where unsafe joining comes back.

**Output encoding** is the equivalent for pages. When data is displayed, characters that mean something in HTML, such as `<` and `>`, are converted into harmless text that the browser shows rather than executes. The right conversion depends on where the data lands: inside an HTML page, inside a JavaScript block, inside an attribute or in a URL each have their own rules, so use the encoding functions of your framework rather than writing your own.

### Supporting defences

**Allow-list validation** accepts only input of the expected form. An order number must be digits, a date must be a date, and a country must come from the known list, and anything else is rejected. This reduces risk and gives better error messages, but it is not a substitute for parameterising: some fields, like a name or a review, legitimately contain odd characters. It is also the right tool for the parts of a query that cannot be parameterised, such as a table name, a column name or a sort direction: map the user's choice to a fixed list of values the application owns, and reject anything else. Do not try to escape special characters by hand to build queries; the rules differ between databases, and OWASP strongly discourages it.

**Least privilege** limits the damage when something goes wrong. The database account the web application uses should be able to do what the application needs, such as read and write orders, and nothing more. If it can also create users or drop tables, a single injection flaw becomes a disaster.

Further layers reduce harm without replacing the fix. A **Content Security Policy (CSP)** is a response header that tells the browser which sources of scripts it may run, which can stop an injected script from working, though it complements input handling and output encoding and does not replace them. Marking the session cookie `HttpOnly` stops scripts reading it. A **web application firewall** may block known attack patterns. Treat these as seatbelts: they help in a crash, but you still fix the steering.

### Spotting injection in logs

Attempts leave traces. A parameter that should hold a number contains quote marks, keywords or long strings. One source tries many variations on the same path. Server errors (`500`) rise because the injected text broke the query. A search like the following, for a SIEM (module 36) and adapted to your field names, finds paths that return many errors from one source:

```text
status=500 | stats count by src_ip, uri_path | where count > 50
```

Read it in three parts. `status=500` selects the failed requests, `stats count by src_ip, uri_path` counts them for each source address and path, and `where count > 50` keeps only the busy ones. The threshold of 50 is an example to tune against your normal traffic.

### In practice

- A code reviewer searches for the unsafe pattern: queries built with `+`, string formatting or template strings that include request values.
- Make error pages generic. Detailed database errors shown to users help attackers, and should go only to logs.
- Check that the application's database account is not an administrator, and list what it can do.
- After a fix, test the same input again and search the code for the same pattern elsewhere, because one forgotten report page is enough.

### Common mistakes

- Relying on a blocklist of "bad" characters. Attackers find encodings and variants that slip through.
- Using parameterised queries in most places and string-building in one forgotten report page.
- Validating input in the browser only.
- Giving the application's database account full administrator rights.

### Key ideas

- Injection happens when untrusted input is placed into a command that an interpreter runs, so data becomes code.
- SQL injection targets database queries; cross-site scripting puts script into pages that other users view.
- The root fix is to keep data separate from code: parameterised queries for databases, output encoding for pages.
- Allow-list validation and least privilege reduce risk and damage but do not replace the root fix.
- CSP, `HttpOnly` cookies and a WAF are extra layers, and logs show attempts as unusual input and bursts of errors.

### Key terms

- **Injection**: untrusted input being executed as part of a command or query.
- **SQL injection**: injection into a database query.
- **XSS**: cross-site scripting, injection of script into pages other users view.
- **Parameterised query**: a query where values are passed separately from the command text.
- **Output encoding**: making data safe for the place it is shown.

## Lesson 4: Broken access control and authentication flaws

The most common serious web flaw is not clever: the application simply forgets to check who is asking, or what they are allowed to do. This lesson covers the two linked problems that follow from that. Authentication is proving who someone is, and access control is deciding what that person may do. You will learn how each fails in a typical application, how the failures show up in logs, and the defences that prevent them, including how passwords should be stored and how session cookies should be set.

### Access control: what a signed-in user may do

When a customer of Harbour Books signs in, the application knows who they are. **Access control** is the set of checks that then decide, for every request, whether that user may see or change the thing they asked for. **Broken access control** is when those checks are missing or wrong. It tops the OWASP list because it is easy to get wrong and hard for scanners to detect: only someone who knows the business rules can see that a particular response should not have been allowed.

Here are the common forms. In an **insecure direct object reference (IDOR)** the application takes an identifier from the request, such as `/invoices/1042`, and returns that invoice without checking that it belongs to the signed-in customer. A customer who changes 1042 to 1043 sees a stranger's invoice. With **missing function-level checks**, an administrator page or API is hidden, not protected: it has no link in the menu, but anyone who knows or guesses the address can use it. In **privilege escalation** a user changes a field, such as `role=admin` in a profile update, that the server should have decided on its own. Weak controls on file access, cross-origin settings and tokens are further forms.

The defences follow the principles of module 6. **Deny by default**: if no rule allows an action, it is refused. **Enforce on the server, for every request**, because the client can be changed. **Check the object, not only the page**: every request that names a record must test that this user may access that record. Use **least privilege**, so roles carry only the permissions they need. Prefer one central access check that all code calls over copies scattered through the code, because scattered copies get forgotten. Log failures, since a run of refusals is a signal.

To see the difference in practice, compare two ways Harbour Books could write the order page. In the weak version the code reads the order number from the address and fetches that order. In the sound version it first looks up who is signed in from the session, then fetches the order only if it belongs to that customer, and otherwise returns a refusal that reveals nothing about whether the order exists. The weak version looks identical to a customer who only ever opens their own orders, which is exactly why it survives testing by honest users and is found only when someone tries a number that is not theirs.

### Authentication: proving who you are

**Authentication flaws** are weaknesses in how identity is proved or kept. Typical ones are letting people choose weak or already-breached passwords, putting no limit on repeated attempts (which allows **brute force** guessing and **credential stuffing**, where passwords leaked from other sites are tried against yours, module 6), having no **multi-factor authentication (MFA)**, using predictable or long-lived session identifiers, keeping the same session identifier before and after login (so an attacker who planted it is signed in too, called **session fixation**), and password reset flows that reveal whether an account exists or can be taken over.

The defences are well known:

1. **MFA**, so a stolen password alone is not enough.
2. **Strong password rules based on length**, with a check against lists of breached passwords. NIST SP 800-63B (revision 4) requires verifiers to compare new passwords against a blocklist of common and compromised passwords, and says they must not impose composition rules such as "one capital and one symbol" or require periodic changes (a change is forced only when there is evidence of compromise).
3. **Rate limiting and temporary lockout**, so guessing is slow. Lock for a short time rather than for ever, or the lockout becomes a way to disable real accounts.
4. **Secure password storage.** The application never stores the password itself. It stores the result of a slow, salted **hash** designed for passwords, such as Argon2id (OWASP's first choice), scrypt or, where those are not available, bcrypt (module 5). Use your language's well-known library, which creates the salt for you. A **salt** is a random value added to each password so identical passwords give different hashes. A fast hash such as plain SHA-256 is wrong here, because attackers can test billions of guesses a second against a stolen database.
5. **New session identifiers after login**, short idle timeouts, and a logout that really ends the session on the server instead of only deleting the cookie in the browser, because a copy of the identifier that was stolen would otherwise still work.
6. **Neutral messages.** "Username or password is incorrect" does not tell an attacker which part was wrong.

### Cookie settings

Because the session cookie is the key to the account, it should carry three attributes. `Secure` means the browser sends it only over HTTPS. `HttpOnly` means scripts on the page cannot read it, which limits what an XSS flaw (lesson 3) can steal. `SameSite` limits sending the cookie on requests that start from other sites, which reduces **cross-site request forgery (CSRF)**, an attack where a malicious page makes the visitor's browser send a request to the shop using the visitor's own session.

### Finding problems in logs

Access control failures leave patterns. One account requests a long run of sequential record numbers, many `403` responses come from one source, or an ordinary user reaches administrator paths. A search such as the next one, adapted to your SIEM, lists sources with many refusals (the threshold is an example):

```text
status=403 | stats count by src_ip, user | where count > 20
```

For authentication, look for many failed logins across many accounts from one address, or many addresses against one account, and for successful logins from unusual places soon after failures. The second pattern, a successful login soon after a run of failures, matters most, because it may mean a guess finally worked. Alerting on it, and forcing a password reset or a second factor for that account, turns a quiet compromise into a short incident.

### In practice

- For each page and API, ask three questions: who is allowed here, where does the server check that, and what happens if someone who is not allowed asks anyway? Write the answers in a table, and test them with two ordinary test accounts of different roles.
- Check cookie attributes on your own application. This command fetches only the headers of the login page and keeps the lines about cookies and transport security:

```bash
curl -sI https://portal.example.com/login | grep -i -E 'set-cookie|strict-transport'
```

  Here `-s` hides progress output and `-I` requests headers only. Read the `Set-Cookie` line for `Secure`, `HttpOnly` and `SameSite`, and look for a `Strict-Transport-Security` header, which tells browsers to use HTTPS only.
- Compare how an administrator and an ordinary user can reach the same function, and confirm the ordinary user is refused by the server, not just shown no button.

### Common mistakes

- Hiding a link and calling the page protected.
- Checking permissions on the page that shows a list but not on the request that fetches one item.
- Storing passwords with a fast hash such as plain SHA-256, or without a salt.
- Telling the user whether the username or the password was wrong, which helps attackers find real accounts.

### Key ideas

- Broken access control means the server does not check that this user may do this thing to this object; IDOR is the classic case.
- Defend by denying by default, checking on the server for every request and every object, and using least privilege and one central check.
- Authentication flaws include weak passwords, unlimited guessing, no MFA and poor session handling.
- Store passwords with a slow, salted hash such as Argon2id, bcrypt or scrypt, and issue a new session identifier at login.
- Set `Secure`, `HttpOnly` and `SameSite` on session cookies, and watch logs for runs of refusals or sequential ids.

### Key terms

- **Access control**: rules deciding what each user may see or do.
- **IDOR**: using a changed identifier to reach another user's data because ownership was not checked.
- **Privilege escalation**: gaining more access than was granted.
- **MFA**: proving identity with more than one kind of factor.
- **Session fixation**: forcing a known session identifier on a user. Prevented by issuing a new identifier at login.

## Lesson 5: Testing your own applications safely

Finding your own flaws before an attacker does is the point of security testing. Doing it without permission is a crime in most countries, and doing it carelessly can take a live service down. This lesson teaches how defenders test web applications: getting authorisation, choosing where to test, combining several methods, using tools sensibly, reporting so that the fix is clear, and practising legally. It shows the process on Harbour Books's own test copy of its shop.

### Permission comes first

Before any test, you need **written permission** from whoever owns the system, stating the **scope** (which systems, addresses and methods may be tested), the dates and times, and what is off limits, such as customer data or denial-of-service tests (modules 1 and 8). Verbal agreement is not enough, because later nobody can show what was allowed. Laws such as the UK Computer Misuse Act and the US Computer Fraud and Abuse Act apply to unauthorised access even when the person meant well. If a colleague says "just have a look at it", get it in writing first: it protects you as much as the company.

### Where to test

Test a **non-production environment**, a staging copy of the application with made-up data, wherever possible. Testing against the live shop risks slowing it down, filling the database with junk or locking real accounts. If testing production is agreed, schedule it for a quiet time, tell the people who monitor the system so they do not raise a false incident, and avoid anything that could damage data or availability. Never use real customers' data in a test copy; generate fake records instead.

### Several methods, because no one method finds everything

Different methods find different problems, so mature teams combine them:

| Method | What it examines | Finds well | Misses |
| --- | --- | --- | --- |
| Design review and threat modelling | The plan, before code exists | Insecure design, missing controls | Mistakes in the finished code |
| Code review and SAST | Source code, without running it | Unsafe patterns like string-built queries | Problems that appear only at run time |
| DAST | A running application, from outside | Missing headers, some injection, exposed paths | Business rules, access control |
| Dependency scanning | Libraries the application uses | Known flaws in components | Flaws in your own code |
| Manual testing | A person using the application | Access control and business logic flaws | Breadth: it is slow |

**SAST** stands for static application security testing (reading code without running it) and **DAST** for dynamic application security testing (probing the running application). A **penetration test** is a skilled, authorised and scoped combination of these done by people who then report what they could prove.

Access control and business logic need people, because a scanner does not know that customer A should not see customer B's invoice. The practical way to test this is to create two ordinary test accounts and try, as the first, to reach things belonging to the second.

### Tools, used carefully

Useful free tools include an intercepting proxy such as **OWASP ZAP**, which sits between your browser and the application so you can read and modify requests, and a vulnerability scanner (module 48). Run them against your own test instance, with the narrowest scope and gentlest settings that answer your question, and always read the results by hand. Tools produce **false positives**, reports of flaws that are not real, and miss real ones. OWASP's **Web Security Testing Guide (WSTG)** is a free, structured list of what to test and how, and works well as a test plan, with the Application Security Verification Standard (lesson 2) as the bar to test against.

### Reporting so the fix is clear

A finding that is not understood does not get fixed. A good report entry says the risk in plain words, where it is, how to reproduce it using the safe test account (the steps, not a weaponised exploit), the impact on the business, the recommended fix and the Top 10 category. Rank findings by risk (module 49), not by how interesting they were to find. Group findings with the same cause, because ten pages with the same missing check need one fix in one place. Write for the person who will fix it, who may not be a security specialist and may read the report weeks later. Say which account you used and what you saw, so they can repeat the steps on the test copy and confirm the problem before they change anything.

After the fix, test again, and add an automated **regression test** to the project's own test suite. A regression test is a check that a flaw stays fixed, so a later change cannot quietly bring it back.

### Learning without breaking the law

To practise, use deliberately vulnerable training applications in your own isolated lab (module 8), never live websites. If you find a flaw in someone else's site by accident, do not keep probing. Look for the organisation's **vulnerability disclosure policy**, which says where to report and what testing it allows, and report through it. Many organisations publish a short file called `security.txt` on their site with a contact address for this purpose. Report what you saw, when and how you came across it, without copying any data you were not meant to see, and then stop. Keeping notes of exactly what you did, and nothing more, protects the person who reported it, and gives the organisation what it needs to fix the problem.

### In practice

- A small, safe first scan of your own staging site with ZAP's baseline mode, which passively checks the site and does not attack it (confirm the current command in ZAP's documentation, as the image name and options can change):

```bash
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com
```

  The command runs ZAP in a temporary container (`--rm` removes it afterwards), starts the baseline script and points it at the target given with `-t`. The output lists each check as pass, warning or failure, with a short description of what it found.
- Keep a **test log**: what was tested, when, from which address, with which account. It protects you and helps the monitoring team separate your testing from a real attack.
- Re-test after each fix, and add a regression test in the project's automated tests so the flaw cannot come back unnoticed.

### Common mistakes

- Testing "just a quick check" with no written permission.
- Running an aggressive scan against production during business hours.
- Handing over a raw tool report with hundreds of unranked findings.
- Fixing the single URL in the report instead of the shared code behind it.

### Key ideas

- Test only with written permission that states scope, dates and limits.
- Prefer a non-production copy with fake data, and warn the monitoring team if production is tested.
- Combine threat modelling, code review and SAST, DAST, dependency scanning and manual testing, because each finds different flaws.
- Tools give false positives and miss things, so read results by hand; manual tests are needed for access control.
- Report with clear steps, impact and fix, rank by risk, and add regression tests.

### Key terms

- **SAST**: static application security testing, analysing source code without running it.
- **DAST**: dynamic application security testing, probing a running application.
- **Penetration test**: an authorised, scoped attempt to find and prove weaknesses.
- **Scope**: the systems, methods and dates a test is allowed to cover.
- **Regression test**: an automated check that a fixed flaw stays fixed.

## Lesson 6: API security and the OWASP API Top 10

Behind most modern web and mobile applications sits an API. It has no page to hide behind, so its defences must be in the API itself. This lesson explains what an API is and why it is attacked in its own way, walks through OWASP's API Security Top 10, and teaches the habits that prevent the most serious flaws: checking ownership on every object, authenticating every call, returning only what is needed, limiting consumption and keeping an inventory. It ends with how to spot a probe in a log.

### Why APIs need their own attention

An **API** (lesson 1) lets programs request and send data, usually as JSON over HTTPS. When Harbour Books's mobile app shows a customer's orders, it does not load a web page. It calls an address such as `/api/v1/orders/1042` and receives the order as data, and the app turns it into a screen. Single-page websites, partner systems and internal services work the same way.

For attackers this is attractive. There is no page layout to follow and no hidden button to skip, just a list of addresses that accept requests. Anyone can call an endpoint directly with any value, not only the values your own app would send. Assume that every endpoint is public knowledge, because the mobile app contains its addresses and anyone can watch the traffic. Security therefore has to be in the API, not in the app that uses it.

OWASP maintains a separate **API Security Top 10**. Its 2023 edition was the most recent version listed at owasp.org when this lesson was written; check owasp.org/API-Security for updates.

| Number | Risk | In one line |
| --- | --- | --- |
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

### Object level authorization: the most common serious flaw

API1 is the insecure direct object reference from lesson 4, in API form. The customer signed in as `u-77` asks for `/api/v1/orders/1043`. The API checks that the token is valid, so the caller is a real, signed-in customer, and then returns the order, without asking whether order 1043 belongs to `u-77`. The fix is a check on **every request** that this user owns or may access this particular object. A check that only asks "is the caller logged in?" is not enough. Using long random identifiers instead of sequential numbers makes guessing harder, but it is not a substitute for the check, because identifiers leak in logs, emails and shared links.

The same idea applies one level lower, to the fields of an object (API3), and to whole operations (API5). A customer should not be able to read an internal `cost_price` field in an order, change their own `role` by adding it to an update request, or call the `/api/v1/admin/refund` endpoint at all.

### Authentication, data returned and limits

**Authenticate every call.** Use a standard such as OAuth 2.0 or OpenID Connect instead of inventing a scheme. Tokens should be short-lived and carry the **narrowest scope**, meaning they permit only the actions the client needs. The API must validate each token on every request: its signature, its expiry and that it was issued for this API. Never put tokens in URLs, because URLs end up in logs and browser history.

**Return only what is needed.** A common shortcut is to fetch the whole database row and send it, relying on the app to hide the sensitive fields. But the app is not the security boundary, because a caller reads the raw response. Build responses from an explicit list of fields. In the same way, accept only an explicit list of fields on input, so a caller cannot set `isAdmin` by adding it to the request. This is called avoiding mass assignment.

**Limit consumption.** Apply **rate limits** per user and per key, cap page sizes and request body sizes, and set timeouts. Take special care with calls that cost money or can be abused, such as sending an SMS or email, creating accounts or applying vouchers. Without limits, one client can exhaust the service for everyone, run up the cloud bill, or abuse a legitimate business flow at scale, such as buying all the stock of a popular book.

**Validate input against a schema.** An OpenAPI description states the fields, types and sizes each endpoint accepts. A gateway or the code can reject anything that does not match before it reaches the logic, which complements the input handling in lesson 3.

### Inventory, logging and the third parties you call

**Keep an inventory** of every API, version and environment that is exposed (API9). The old `/api/v1` that a few customers still use, a forgotten test API on the internet, and an undocumented endpoint are all places where fixes were never applied. Retire old versions on a schedule and keep test and staging APIs off the public internet.

**Log and monitor** (module 30): who called what, with which object id, and what the result was. Useful alerts are one account requesting many different object ids, a rise in `401`, `403` or `404` replies, and calls to endpoints nobody normally uses. Finally, treat data from other APIs you call with the same suspicion as user input (API10), because a compromised or sloppy partner service can send you something harmful.

### In practice

- Spot an API1 attempt in a log: one authenticated user, many different ids in a short time.

```text
203.0.113.25 "GET /api/v1/orders/1041" 200 user=u-77
203.0.113.25 "GET /api/v1/orders/1042" 403 user=u-77
203.0.113.25 "GET /api/v1/orders/1043" 403 user=u-77
203.0.113.25 "GET /api/v1/orders/1044" 200 user=u-77
```

  The `403` replies show the check working for some orders. The `200` responses for orders that may belong to other people are the ones to check, because they suggest the ownership test is missing for them. Compare each id with the user's real orders.
- Review one endpoint against the table: who can call it, which object does it return, which fields, what limits apply and what is logged.
- Add API checks to the tests you run on your own applications (lesson 5), using test accounts and a non-production environment.

### Common mistakes

- Protecting the web pages but leaving the matching API endpoints open.
- Checking only that the caller is signed in, not that the object belongs to them.
- Returning full objects and trusting the app to hide sensitive fields.
- Leaving an old API version running because a few clients still use it.
- Putting an API key in a mobile app or in front-end code, where anyone can extract it.

### Key ideas

- An API has no page to hide behind, so every endpoint must enforce its own security, and every caller can send any value.
- The most common serious flaw is missing object level authorization: check ownership on every request.
- Authenticate every call with a standard, short-lived, narrowly scoped token that is validated each time.
- Return and accept explicit lists of fields only.
- Limit rates and sizes, validate input against a schema, keep an inventory of versions and log object access.

### Key terms

- **API**: an interface that programs use to request and exchange data.
- **BOLA**: broken object level authorization, reaching another user's object by changing an identifier.
- **Token**: a value that proves a caller's identity and permissions to an API.
- **Rate limiting**: restricting how many requests a caller may make in a period.
- **OpenAPI**: a standard way of describing an API's endpoints, fields and types.

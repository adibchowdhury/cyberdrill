# Module 46: Python for Security Automation

Analysts look up the same things all day: is this address known to be bad, who owns this account, what department is this user in. A script can do those lookups in seconds and attach the answers to the alert before anyone opens it. This module builds on module 45 and covers calling REST APIs safely, parsing JSON and enriching alerts, writing a small tool with tests, handling secrets and rate limits, and packaging scripts so a SOAR platform can run them (module 44). Examples use Python 3, invented hosts such as `intel.example.com` and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24). Only query services you are allowed to use, and never send sensitive internal data to an outside service you have not approved.

## Lesson 1: Calling REST APIs safely

Most security tools you will automate, from threat intelligence services to your ticketing system, offer a way for programs to ask them questions. A script that uses that interface badly can hang forever, leak a key into a log or flood the service until it blocks you. By the end of this lesson you should be able to write a short, careful API call in Python and explain why each line of it is there.

### What a REST API is

When you open a web page, your browser sends an HTTP request and gets a page back. A **REST API** works the same way, except the client is your script and the reply is structured data instead of a page. Suppose your team uses a threat intelligence service at `intel.example.com`, and you want to know what it knows about the address `203.0.113.25`. Instead of typing the address into a search box, your script requests a URL such as `https://intel.example.com/api/v1/ip/203.0.113.25` and receives a block of text in a format called JSON (the next lesson covers it) describing that address.

Every request has four parts. The **method** says what you want to do: `GET` reads something, `POST` sends data to create something or run a search. The **URL** says which resource you mean. **Headers** carry extra information, including how you prove who you are. An optional **body** carries data you send, usually as JSON. The reply has a **status code**, a number that says how it went, and usually a body of its own. Each URL that does one job, such as "look up an address", is called an **endpoint**.

Before you write any code, read the vendor's API documentation. It tells you the base URL, how to authenticate, which parameters each endpoint accepts, what fields come back and what limits apply. Guessing at these is how scripts end up sending a key to the wrong place. A good habit is to try one call with `curl` first, so you see the real reply before building code around it.

### Making the call in Python

The widely used `requests` library turns a call into a few lines. This example carries on with the lookup of `203.0.113.25`:

```python
import os
import requests

session = requests.Session()
session.headers["Authorization"] = f"Bearer {os.environ['INTEL_API_KEY']}"

resp = session.get(
    "https://intel.example.com/api/v1/ip/203.0.113.25",
    timeout=(3.05, 10),
)
resp.raise_for_status()
data = resp.json()
```

Take it a line at a time. A `Session` is an object that remembers settings and reuses the network connection across calls, so you set the identity header once instead of on every request, and repeated lookups are faster. The header `Authorization: Bearer <key>` is a common way to prove who is calling: a **bearer token** is a secret value that gives access to whoever presents it. The key is read from an environment variable, not typed into the script, for reasons lesson 4 explains.

The `timeout` argument is the line people forget, and the `requests` documentation says that nearly all production code should set it. Without a timeout, a connection that stalls makes your script wait indefinitely, and one stuck lookup can freeze an entire queue of alerts. The pair `(3.05, 10)` means "wait up to 3.05 seconds to connect, and up to 10 seconds between bytes of the reply". The connect value is a little over a multiple of three because the library's own documentation suggests that, to match the usual TCP retransmission timing; the exact number matters less than having one.

### Reading the answer honestly

A reply is only useful if it worked, so look at the status code before you use the body. `200` means success. `401` means the service does not know who you are, and `403` means it knows you but you are not allowed. `404` means it found nothing for that request. `429` means you are sending requests faster than it permits. Codes from `500` upwards mean the service itself has a problem. Calling `raise_for_status()` turns every `4xx` and `5xx` reply into a Python error, so a failure cannot slip through and have an error page parsed as if it were data.

Keep certificate checking switched on. When you request an `https://` URL, `requests` checks that the service really is who it says it is. If you see a certificate error, the fix is to find out why, for example an internal certificate authority your machine does not trust yet. Setting `verify=False` makes the error disappear by removing the very check that stops someone on the network from impersonating the service and reading your key.

Finally, treat everything that comes back as **untrusted data**, even from a service you trust. A field may be missing, a number may arrive as text, and values such as hostnames, URLs and user agents were often chosen by an attacker somewhere upstream. Your script should read them, not obey them: never put them into a shell command or a database query as if they were your own code.

### In practice

- You are asked to check twenty addresses from last night's alerts. You first call the service once with `curl -s -H "Authorization: Bearer $INTEL_API_KEY" https://intel.example.com/api/v1/ip/203.0.113.25` to see the fields, then wrap the same call in a loop with a timeout and a status check.
- Your log line reads `GET /api/v1/ip/203.0.113.25 -> 200` and nothing else. It records what was called and how it went, and leaves the key and the full headers out.
- A `403` appears for every address. That points to the key's permissions, not to the addresses, so you stop and ask for the right access instead of retrying.

### Common mistakes

- No timeout, so one slow reply stalls the whole alert queue.
- Ignoring the status code and parsing an error page as if it were data.
- Setting `verify=False` to get rid of certificate errors.
- Pasting an API key into the script or into the URL, where it ends up in logs and browser history.

### Key ideas

- A REST API call is an HTTP request with a method, a URL, headers and sometimes a JSON body; the reply carries a status code and usually JSON.
- Read the vendor's documentation first and test one call with `curl`.
- Always set a timeout, and always check the status code.
- Keep HTTPS certificate checking on, and send credentials in a header, never in the URL.
- Everything in a reply is untrusted data.

### Key terms

- **REST API**: an interface where programs request and exchange data over HTTP.
- **Endpoint**: one URL of an API that does one job.
- **Timeout**: the longest time a script waits before giving up.
- **Status code**: the number in an HTTP reply that says whether it worked.
- **Bearer token**: a secret value sent in a header that proves who is calling.

## Lesson 2: Parsing JSON and enriching alerts

An alert on its own says only "something happened at this address". An analyst then spends minutes opening other tools to learn where the address is, who owns it and whether the user involved is an administrator. Doing that automatically is called enrichment, and the data that makes it possible arrives as JSON. In this lesson you will learn to read JSON safely, add context to an alert without damaging it, and know what not to send out.

### What JSON looks like in Python

The reply from the lookup in lesson 1 might look like this:

```json
{
  "ip": "203.0.113.25",
  "reputation_score": 87,
  "country": "NL",
  "asn": 64500,
  "tags": ["scanner", "ssh-bruteforce"]
}
```

**JSON** is plain text built from a few pieces: objects written `{"key": "value"}`, lists written `[1, 2]`, strings, numbers, `true`, `false` and `null`. When you call `resp.json()`, or `json.loads(text)` from the standard library, Python converts the text into the matching Python values: objects become dictionaries, lists become lists, and `null` becomes `None`. After that you work with it like any other dictionary, so `data["country"]` gives `"NL"`. Each named value, such as `country`, is a **field**. The `asn` field is an autonomous system number, which identifies the network that owns the address, and the meaning of the score (higher is worse or better) is defined by the vendor, so you read their documentation instead of assuming.

### Why replies cannot be trusted to be complete

Real replies are messier than the example. A field can be missing, can be `null`, or can have an unexpected type. A service might return an empty object when it knows nothing about an address, or an error body with no `reputation_score` at all. If your script writes `data["reputation_score"]` and the field is absent, Python raises a `KeyError` and the script stops, often in the middle of a queue of alerts.

The safer habit is `data.get("reputation_score")`, which returns `None` when the field is absent, or `data.get("country", "unknown")`, which returns a default you choose. Then your code decides what to do with the gap. For nested data, take one step at a time instead of chaining `data["result"]["score"]`, because either level can be missing. Check types where it matters: a score that arrives as the string `"87"` will break a comparison such as `score > 80`, because Python refuses to compare text with a number. A short check such as `isinstance(score, (int, float))` before the comparison, with a clear fallback when it fails, costs one line and saves a crashed run.

### Adding context without losing the original

**Enrichment** means adding facts from other sources to an alert. For an address, useful facts are its reputation, country, owning network and whether it appears in your own threat intelligence (module 38). For a user, they are the department, the manager, whether the account is privileged and when it last signed in, which come from your directory (module 55 covers Active Directory). Suppose an alert says user `jsmith` connected from `203.0.113.25`. Enrichment turns that into "jsmith, finance department, not privileged, connected from an address that two feeds tag as an SSH brute-force scanner", and that is a very different thing to read at 02:00.

One rule keeps the result trustworthy: leave the original alert unchanged and put your additions under their own key, so you can always see what the source said and what you added. This function shows the pattern:

```python
alert = {"id": "A-1042", "src_ip": "203.0.113.25", "user": "jsmith"}

def enrich(alert, intel, directory):
    out = dict(alert)  # a copy: the original stays unchanged
    out["enrichment"] = {
        "ip_reputation": intel.get("reputation_score"),
        "ip_country": intel.get("country", "unknown"),
        "user_department": directory.get("department", "unknown"),
        "user_is_privileged": bool(directory.get("is_admin", False)),
        "source": "intel.example.com",
        "looked_up_at": "2026-12-23T02:04:11Z",
    }
    return out
```

The function takes the alert and the two replies as arguments and returns a new dictionary. It also records the **source** and the **time**. Intelligence goes stale (module 38), so an analyst reading the alert tomorrow needs to know which service said it and when.

### What enrichment can and cannot decide

Enrichment informs a decision; it does not make it. A low reputation score is a hint, not proof that an address is harmless, because new attacker infrastructure has no history yet. A high score on an address owned by a large cloud provider may describe a different customer who used it last week. Show the score with its source and let a person, or a playbook rule you wrote and tested, weigh it.

Be careful what you send out. Looking up a public address on an external service reveals only that you are interested in that address. Looking up an internal hostname or a user name tells an outside company about your network. Send public addresses and public domains only to outside services, and answer questions about your own users and machines from internal sources such as the directory and the asset inventory. Lesson 3 shows how to check that a value is a public address before it leaves.

### In practice

- Your alert queue fills with failed sign-ins from one address. A script that adds country, owner and reputation to each alert lets you close the ones from a known scanner in bulk and keep the odd one for a human.
- You test the function with a reply that has a field missing and with an empty one (`{}`), and confirm it returns `"unknown"` instead of crashing.
- You pull only the four fields you need from a large reply and ignore the rest, so your stored alerts stay small.

### Common mistakes

- Writing `data["result"]["score"]` and crashing the script on the first reply without a `result`.
- Overwriting the original alert fields with enrichment values.
- Sending internal user names and hostnames to a public lookup service.
- Showing a reputation score without saying which service gave it or when.

### Key ideas

- JSON is text made of objects, lists, strings, numbers, true, false and null, and Python turns it into dictionaries and lists.
- Fields can be missing, null or the wrong type, so use `get` with a default and check types.
- Enrichment adds context under its own key and records the source and time.
- Enrichment informs a decision and never makes it alone.
- Send only public data to outside services.

### Key terms

- **Enrichment**: adding context from other sources to an alert.
- **JSON**: a text format for structured data.
- **Field**: one named value inside a JSON object.
- **ASN**: autonomous system number, which identifies the network that owns an address.
- **Null**: JSON's way of saying a value is empty.

## Lesson 3: Writing a small enrichment tool with tests

A script that crashes is annoying. A script that quietly gives wrong answers is dangerous, because analysts will believe it. The way to trust your own tool is to build it from small pieces and prove each piece works with automatic tests. This lesson builds the enrichment tool from lessons 1 and 2 in that style and shows how to test it without touching the real service.

### Small functions with the network at the edge

A beginner's script is often one long block: call the service, pull out fields, print. It works until it does not, and then nothing in it can be checked on its own. Split it into functions that each do one job: one fetches, one extracts the fields, one builds the enriched alert, one formats the result. A function that takes data in and returns data out, like `enrich` in lesson 2, is easy to test, because you hand it a dictionary and compare what comes back.

Keep the network calls at the edge. Put the code that talks to the API in a single function, and let everything else work on plain dictionaries. Then almost all of your tool can be tested with no network at all, and the one function that touches the network stays short enough to read in a glance.

### Checking input before you use it

Input is wrong more often than you expect: a blank field, an address with a stray space, a hostname where an address should be. Python's standard `ipaddress` module checks that a value really is an IP address, and it can tell you whether the address is public. That second check protects you in two ways. You never send an internal address such as `10.0.0.5` to a public service, and you do not waste a request on a value that cannot have a reputation.

```python
import ipaddress

def is_public_ip(value):
    try:
        ip = ipaddress.ip_address(value.strip())
    except ValueError:
        return False
    return ip.is_global
```

`ip_address` raises `ValueError` when the text is not an address, and the function turns that into `False`. The `is_global` property is true for addresses that are routable on the public internet. It is false for private ranges, loopback, and the reserved documentation ranges such as `203.0.113.0/24`. That last point matters for testing, as the next section shows.

### Testing with `pytest`

A **unit test** runs one function with known input and checks the output. Python's standard `unittest` module works, and `pytest` is a popular alternative that needs less code. A test file for the function above looks like this:

```python
# test_enrich.py, run with: pytest
from enrich import is_public_ip

def test_private_address_is_not_looked_up():
    assert is_public_ip("10.0.0.5") is False

def test_garbage_is_rejected():
    assert is_public_ip("not-an-ip") is False

def test_public_address_is_accepted():
    assert is_public_ip("8.8.8.8") is True

def test_documentation_address_counts_as_non_public():
    assert is_public_ip("203.0.113.25") is False
```

Running `pytest` in that folder prints one dot per passing test and a clear message for each failure. The last test teaches something worth knowing: the lesson's example address `203.0.113.25` is reserved for documentation, so the function rightly refuses it. In real tests, use a clearly public address such as `8.8.8.8` for the "accepted" case, and keep the documentation addresses for places where they are only examples.

Tests must never call the real service. They would fail whenever the network or the key is down, cost you quota, and could put real data into your repository. Instead, use **fixtures**, which are saved sample replies stored next to the tests, or a **mock**, which is a stand-in that replaces the network function during the test and returns whatever reply you choose. With a mock you can test the replies that are hard to get on demand, such as a `404`, a `429` or a timeout.

### Fail clearly and stay read-only

Test the normal case and then the bad cases: a field missing, an empty list, a `404`, a `429`, a timeout and an invalid address. Most real problems live in those. Decide in advance what the tool does when enrichment cannot be done. A good answer is to record an `enrichment_error` field on the alert and carry on, so one bad alert never stops the others and no alert is silently dropped.

A useful side effect of this structure is speed of feedback. When a colleague reports that the tool gave a strange answer for one alert, you can save that alert as a fixture, write a test that reproduces the mistake, fix the function and keep the test, so the same mistake cannot return unnoticed. Over a few months the test file becomes a record of every surprise the tool has met.

Keep the first version of the tool **read-only**: it looks things up and writes notes, nothing else. A script that only reads is safe to run on every alert. A script that blocks addresses or disables accounts can hurt the business when it is wrong, so it needs approval, careful testing and a way to undo it (module 44).

### In practice

- Before you change the tool, you run `pytest` and see all tests pass. After the change, one fails, and that tells you exactly which behaviour you broke.
- You save one real reply with the secrets removed as `tests/fixtures/ip_203.json` and write a test that feeds it to `enrich`.
- You write a mock for the fetch function that raises a timeout, and check the alert comes out with `enrichment_error` set instead of the script crashing.

### Common mistakes

- One long script with no functions, which cannot be tested.
- Tests that call the live service, so they fail when the network or the key does.
- Testing only the happy path.
- Letting one bad alert raise an error that stops all the others.

### Key ideas

- Small functions that take data in and return data out are easy to test.
- Keep network calls in one place at the edge of the tool.
- Validate input with the `ipaddress` module before using it, and never send private addresses out.
- Test normal and bad cases using fixtures or mocks, never the live service.
- Fail clearly, keep going, and start read-only.

### Key terms

- **Unit test**: a small automatic check of one function.
- **Mock**: a stand-in that replaces a real service in a test.
- **Fixture**: saved sample data used by tests.
- **Validation**: checking that input has the expected form before using it.
- **Idempotent**: safe to run more than once with the same result.

## Lesson 4: Handling secrets and rate limits

Two things take most automation down. One is a leaked key, which gives an attacker the same access your script has. The other is a service that answers "slow down" and then stops answering at all. Both are predictable, so you can plan for them from the start. This lesson shows how to store and use secrets safely, and how to behave politely when a service limits you.

### Why a key is a password for a program

An **API key** or token is a password that a program uses. Anyone who holds a copy can act as your script: read what it can read and do what it can do. The harm depends on what the key allows, which is why the rule of **least privilege** applies here too. An enrichment script that only looks things up should have a key that can only read. If that key leaks, the damage is a few lookups, not a deleted dataset.

Secrets leak in boring ways. They get typed into a script and committed to a repository, pasted into a ticket, printed in a log line or passed on a command line, where other users on the machine can read them in the process list. Public repositories are scanned by attackers for exactly these strings, often within minutes of a push (module 54). A key that has appeared in a repository, even briefly, should be treated as leaked.

### Where the secret lives instead

The simplest improvement is to keep the secret outside the code and read it from an **environment variable** when the script starts. This script stops with a clear message if the variable is missing, instead of failing later with a confusing `401`:

```python
import os, sys

key = os.environ.get("INTEL_API_KEY")
if not key:
    sys.exit("INTEL_API_KEY is not set")
```

Better still is a **secrets manager**, such as a cloud provider's vault or the credential store of your SOAR platform. It stores the secret encrypted, lets you say exactly which program may read it, and keeps a record of each access. Whichever you use, plan for **rotation**, which means replacing the secret with a new one on a schedule or after a leak. If the key is read from outside the code, rotating it means changing one setting and no code at all. If a key leaks, do it in this order: revoke the old key straight away, create and deploy a new one, and then read the service's logs for requests you do not recognise.

### What a rate limit looks like

Services protect themselves by limiting how many requests you can make per minute or per day. This is a **rate limit**. When you go over it, the service replies `429 Too Many Requests`, and it often adds a `Retry-After` header telling you how long to wait. Keep going and you may be blocked for longer or lose the key.

Your script should behave politely in three ways. First, slow down: do not fire a thousand requests in a loop when ten per second is the limit. Second, **cache** answers you already have. The reputation of one address does not change in five minutes, so look it up once and reuse the answer for every alert that mentions it. Third, **retry with backoff**: when a request fails for a temporary reason, wait, try again, and wait longer after each failure, with a fixed maximum number of tries so the script cannot loop forever.

```python
import time

for attempt in range(4):
    resp = session.get(url, timeout=(3.05, 10))
    if resp.status_code not in (429, 500, 502, 503, 504):
        break
    wait = int(resp.headers.get("Retry-After", 2 ** attempt))
    time.sleep(wait)
```

The loop makes up to four attempts. It retries only on `429` and on server-side errors, which are temporary. It does not retry on `401` or `404`, because trying again will not change those answers. If the service sends `Retry-After`, the loop waits that many seconds; otherwise it waits 1, 2, 4 and then 8 seconds, doubling each time, which is the backoff. One caution: the HTTP standard (RFC 9110) allows `Retry-After` to be either a number of seconds or a date, so a production script should handle both forms, and the `int()` above would fail on a date.

### Retrying only what is safe

Retrying a lookup is harmless, because asking twice gives the same answer. Retrying an action that changes something may not be. If "disable this account" times out, you do not know whether it worked, and doing it twice, or blocking an address that someone has already unblocked on purpose, can cause real problems. Retry reads freely. For actions that change things, check the current state first, or leave the retry to a person. Ask of each step: if this ran twice, would anything be worse?

### In practice

- A colleague pastes a working script into the team chat, and it contains a key. You treat it as leaked: revoke it, issue a new one, and move the new one to the environment.
- Your log shows many `429` replies at the start of each hour, when a batch of alerts arrives. You add a small cache and a short pause between requests and the errors stop.
- You check your daily usage against the service's quota page, so you know before the limit is reached, not after.

### Common mistakes

- Committing a `.env` file or a key in a script to a repository.
- Printing the full request, including its headers, in a log message.
- Retrying instantly in a tight loop, which makes the rate limit worse.
- Using one all-powerful key for every script.

### Key ideas

- An API key is a password for a program, so keep it out of code, repositories, tickets, logs and command lines.
- Read secrets from the environment or a secrets manager, and give each key the least privilege it needs.
- Plan for rotation, and if a key leaks, revoke it first.
- Respect rate limits: slow down, cache, and retry with backoff and a maximum number of tries.
- Retry only what is safe to repeat.

### Key terms

- **Secret**: a value that grants access, such as a key, token or password.
- **Secrets manager**: a service that stores secrets and controls who can read them.
- **Rate limit**: the number of requests a service allows in a period of time.
- **Backoff**: waiting longer between each retry.
- **Rotation**: replacing a secret with a new one on a schedule or after a leak.

## Lesson 5: Packaging scripts for SOAR

A script on one analyst's laptop helps one analyst, and only while that person remembers to run it. Packaged properly, the same code can run on every alert, with logging, in one place the whole team can see. Module 44 introduced SOAR platforms; this lesson shows how to shape your Python so a platform can run it reliably and how to keep it safe once it runs without you watching.

### How a platform runs your code

A **SOAR** platform (security orchestration, automation and response) runs **playbooks**: defined sequences of steps that fire when an alert arrives. A typical playbook might read the alert, look up the address, look up the user, add the results to the case and then ask an analyst to approve a block. Many platforms let you add your own step by running a Python script, which they call an **action** or a **custom function**. The required layout differs from product to product, so follow your platform's documentation for the details. What stays the same is the shape of good code.

Design the script as a function with clear inputs and outputs: take an address, return a dictionary. The platform is responsible for deciding when to run it and what to do with the answer, and your code does one job well. Return **structured output** with an explicit result field, for example `{"status": "ok", "reputation": 12}` or `{"status": "error", "reason": "timeout"}`, so that later playbook steps can branch on it without parsing prose. A script that prints a sentence for humans is hard to chain, because the next step would have to guess where the answer is inside it.

Think about what the platform does when your code fails. If the script raises an unexplained error, the playbook may stop, retry or carry on with empty data, depending on how it is configured. Catch the failures you expect, such as a timeout or a `429`, and turn them into an `error` result with a short reason. Then the playbook can send the case to a person with a useful note, instead of a stack trace nobody on the night shift can read.

This version runs from the command line and can also be imported by a platform:

```python
import json, sys

def run(ip):
    # fetch and enrich here, then return a plain dictionary
    return {"ip": ip, "status": "ok", "reputation": 12}

if __name__ == "__main__":
    print(json.dumps(run(sys.argv[1])))
```

The `if __name__ == "__main__":` line means the last two lines run only when you start the file directly, such as `python enrich.py 8.8.8.8`. When another program imports the file, only the function is loaded, so the platform can call `run` itself and your tests can call it too.

### Making it repeatable

A script that works today and fails next month usually fails because something around it changed. List your **dependencies**, the libraries your script needs, in a `requirements.txt` file with exact versions, such as `requests==2.34.2`, so it installs the same way everywhere. Keep the list short, and treat each library as a supply chain risk that you check and update on purpose (module 54).

Use the platform's own **credential store** for secrets instead of a file of your own, and use its logging so that what the script did is recorded where analysts and auditors can find it. Because platforms retry failed steps, make the script safe to run twice. A lookup is naturally safe. A step that creates a ticket should first check whether the ticket already exists, otherwise a retry produces two.

### Treating it as production code

Once a script runs on live alerts it is production code with real access, so manage it like production code. Keep it under **version control** such as Git, which records every change, who made it and why. Review changes before they are deployed, and run your tests automatically before each deployment, so a broken change is caught before it reaches an alert.

Start **read-only**, as lesson 3 recommended. When you later add an action that changes something, such as blocking an address or disabling an account, put a human approval step in front of it in the playbook, log who approved, and make sure there is a documented way to undo it. A wrong automatic block at 03:00 can cut off real users, and nobody is awake to notice.

Last, write for the person who inherits it. Add a short `README.md` that says what the script does, what it needs, what its error messages mean and who owns it. A typical layout is small:

```text
enrich-alert/
  enrich.py
  requirements.txt
  tests/test_enrich.py
  README.md
```

### In practice

- The playbook for suspicious sign-ins calls your `run` function, receives `{"status": "ok", ...}`, adds it to the case and asks the on-call analyst to approve before anything is blocked.
- A library releases a new version overnight that changes its output. Because your versions are fixed in `requirements.txt`, the playbook keeps working until you test and update on purpose.
- A new analyst reads the README, finds the owner's team name, and fixes a rate limit setting without having to guess what the script does.

### Common mistakes

- Hard-coding values that differ between test and production.
- Leaving dependencies unpinned, so a new library version breaks the playbook overnight.
- Automatic blocking with no approval step and no way back.
- No owner and no documentation, so nobody dares touch the script a year later.

### Key ideas

- A SOAR platform runs your Python as an action inside a playbook, so write it as a function with clear inputs and structured output.
- Pin dependencies with exact versions, and use the platform's credential store and logging.
- Make steps safe to run twice because platforms retry.
- Treat the script as production code: version control, review, automatic tests.
- Start read-only, add human approval before any change, and document who owns it.

### Key terms

- **SOAR**: a platform that automates security workflows.
- **Playbook**: a defined sequence of automated and manual steps for a type of alert.
- **Action**: one step a playbook can run, such as a lookup.
- **Dependency**: a library your script needs in order to run.
- **Version control**: a system such as Git that records every change to code.

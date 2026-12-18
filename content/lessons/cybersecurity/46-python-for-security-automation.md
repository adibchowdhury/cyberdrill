# Module 46: Python for Security Automation

Analysts look up the same things all day: is this address known to be bad, who owns this account, what department is this user in. A script can do those lookups in seconds and attach the answers to the alert before anyone opens it. This module builds on module 45 and covers calling REST APIs safely, parsing JSON and enriching alerts, writing a small tool with tests, handling secrets and rate limits, and packaging scripts so a SOAR platform can run them (module 44). Examples use Python 3, invented hosts such as `intel.example.com` and the documentation address ranges (192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24). Only query services you are allowed to use, and never send sensitive internal data to an outside service you have not approved.

## Lesson 1: Calling REST APIs safely

Most security tools expose a **REST API**: you send an HTTP request and get structured data back. A script that calls one badly can hang, leak a key or hammer the service.

### Key ideas
- A REST API call is an HTTP request: a method (`GET` to read, `POST` to create or search), a URL, headers (including how you prove who you are) and sometimes a JSON body. The reply has a status code and usually a JSON body.
- Read the vendor's API documentation first: base URL, authentication method, parameters, response fields and limits. Do not guess.
- Always set a **timeout**. Without one, a stalled connection can freeze your script forever.
- Always check the **status code**. `200` means success. `401` and `403` mean your credentials or permissions are wrong, `404` means nothing was found, `429` means you are sending too fast and `5xx` means the service has a problem.
- Use **HTTPS** and leave certificate checking on. Turning it off to "make the error go away" removes the protection that stops someone impersonating the service.
- Send credentials in a header, not in the URL. URLs end up in logs and browser history.
- Prefer a **session** so connections are reused and a common header is set once.
- Treat everything that comes back as **untrusted data**: it may be missing, malformed, or contain text an attacker controls (a hostname, a URL, a user agent).

### In practice
- A careful lookup with the widely used `requests` library:

```python
import os
import requests

session = requests.Session()
session.headers["Authorization"] = f"Bearer {os.environ['INTEL_API_KEY']}"

resp = session.get(
    "https://intel.example.com/api/v1/ip/203.0.113.25",
    timeout=(3.05, 10),   # connect timeout, read timeout in seconds
)
resp.raise_for_status()   # raises an error on 4xx and 5xx
data = resp.json()
```

- Try the call first with a command-line tool such as `curl` to see the real response before writing code around it.
- Log what you called and the status code, but not the key.

### Common mistakes
- No timeout, so one slow reply stalls an entire alert queue.
- Ignoring the status code and parsing an error page as if it were data.
- Setting `verify=False` to skip certificate errors.
- Pasting an API key into the script or the URL.

### Key terms
- **REST API**: an interface where programs request and exchange data over HTTP.
- **Endpoint**: one URL of an API that does one job.
- **Timeout**: the longest time a script waits before giving up.
- **Status code**: the number in an HTTP reply that says whether it worked.
- **Bearer token**: a secret value sent in a header that proves who is calling.

## Lesson 2: Parsing JSON and enriching alerts

An alert on its own says "something happened at this address". **Enrichment** adds the context an analyst would otherwise look up by hand.

### Key ideas
- **JSON** is text made of objects (`{"key": "value"}`), lists (`[1, 2]`), strings, numbers, true, false and null. Python's `json` module and `resp.json()` turn it into dictionaries and lists.
- Fields can be **missing, null or the wrong type**. Use `dict.get("field")` with a default instead of `dict["field"]` when the field is optional, and check types before using a value.
- **Enrichment** means adding facts from other sources to an alert: for an address, its reputation score, country, owner (ASN) and whether it appears in your threat intelligence (module 38); for a user, their department, manager, whether the account is privileged and when they last signed in.
- Keep the **original alert unchanged** and add enrichment under its own key, so you can always see what the source said and what you added.
- Record the **source and time** of each enrichment. Intelligence goes stale (module 38), and an analyst needs to know where a value came from.
- Enrichment informs a decision; it does not make it. A low reputation score is a hint, not proof that an address is harmless, and a high one on a shared cloud address may be a false alarm.
- Be careful what you send out. An internal hostname or a user name looked up on a public service tells that service about your network. Look up public addresses only, and use internal sources (the directory, the asset inventory) for internal data.

### In practice
- An alert and its enriched form:

```python
alert = {"id": "A-1042", "src_ip": "203.0.113.25", "user": "jsmith"}

def enrich(alert, intel, directory):
    out = dict(alert)  # copy, original stays unchanged
    out["enrichment"] = {
        "ip_reputation": intel.get("reputation_score"),   # may be None
        "ip_country": intel.get("country", "unknown"),
        "user_department": directory.get("department", "unknown"),
        "user_is_privileged": bool(directory.get("is_admin", False)),
    }
    return out
```

- Pull only the fields you need from a large response and ignore the rest.
- Test the code with a response that has a field missing, and one that is empty.

### Common mistakes
- Writing `data["result"]["score"]` and crashing the whole script on the first reply without a `result`.
- Overwriting the original alert fields with enrichment values.
- Sending internal user names and hostnames to a public lookup service.
- Presenting a reputation score without saying which service it came from.

### Key terms
- **Enrichment**: adding context from other sources to an alert.
- **JSON**: a text format for structured data.
- **Field**: one named value inside a JSON object.
- **ASN**: autonomous system number, which identifies the network that owns an address.
- **Null**: JSON's way of saying a value is empty.

## Lesson 3: Writing a small enrichment tool with tests

A script that quietly gives wrong answers is worse than one that crashes. Small, tested pieces let you trust the result.

### Key ideas
- Split the work into **small functions** that each do one job: fetch, parse, enrich, format. A function that takes data in and returns data out is easy to test.
- Keep **network calls at the edge**. Put the code that calls the API in one place, and keep the rest as pure functions that work on dictionaries.
- A **unit test** runs one function with known input and checks the output. Python's standard `unittest` works, and `pytest` is a popular, shorter alternative.
- Tests should never call the real service. Use **fake data** (a saved example response) or a **mock** that replaces the network call. That makes tests fast, free and repeatable, and keeps real data out of the repository.
- Test the **normal case and the bad cases**: a field missing, an empty list, a `404`, a `429`, a timeout, and an invalid address.
- **Validate input** before using it. The standard `ipaddress` module checks that a value really is an address and can tell you if it is private, so you never send `10.0.0.5` to a public service.
- Fail clearly. If enrichment cannot be done, record `enrichment_error` on the alert and carry on; do not drop the alert.
- Keep the tool **read-only** at first. A script that only looks things up is safe to run; one that disables accounts needs approval and extra care (module 44).

### In practice
- A function and its tests:

```python
import ipaddress

def is_public_ip(value):
    try:
        ip = ipaddress.ip_address(value)
    except ValueError:
        return False
    return ip.is_global
```

```python
# test_enrich.py, run with: pytest
from enrich import is_public_ip

def test_private_address_is_not_looked_up():
    assert is_public_ip("10.0.0.5") is False

def test_garbage_is_rejected():
    assert is_public_ip("not-an-ip") is False
```

- Note that documentation ranges such as `203.0.113.25` are not globally routable, so `is_global` returns `False` for them. When you write tests, use a clearly public example address, or test the function with the result of a mock.
- Run the tests every time you change the script, and again before you deploy it.

### Common mistakes
- One long script with no functions, which cannot be tested.
- Tests that call the live service, so they fail when the network or the key does.
- Only testing the happy path.
- Letting one bad alert raise an error that stops all the others.

### Key terms
- **Unit test**: a small automatic check of one function.
- **Mock**: a stand-in that replaces a real service in a test.
- **Fixture**: saved sample data used by tests.
- **Validation**: checking that input has the expected form before using it.
- **Idempotent**: safe to run more than once with the same result.

## Lesson 4: Handling secrets and rate limits

Two things take most automation down: a leaked key and a service that says "slow down".

### Key ideas
- An **API key** or token is a password for a program. Anyone who holds it can act as your script.
- **Never put secrets in code, in a repository, in a ticket, in a log or on a command line** (where other users can see it in the process list). Public repositories are scanned by attackers for exactly this (module 54).
- Read secrets from the **environment** or, better, from a **secrets manager** (such as a cloud vault or your SOAR platform's credential store) that controls who may read each secret and records access.
- Give each key the **least privilege** it needs. An enrichment script needs read access only.
- Plan for **rotation**: keys should be easy to replace without editing code. If one leaks, revoke it at once, then replace it.
- A **rate limit** is the number of requests a service allows per minute or day. Going over gives a `429 Too Many Requests` reply, often with a `Retry-After` header saying how long to wait. Persistent abuse can get your key blocked.
- Handle limits politely: slow your requests down, **cache** answers you already have (the same address does not change in the next five minutes), and **retry with backoff**, waiting longer after each failure, with a maximum number of tries.
- Only retry what is safe to repeat. Retrying a read is fine; retrying "disable this account" may not be.

### In practice
- Reading a secret and failing clearly if it is missing:

```python
import os, sys

key = os.environ.get("INTEL_API_KEY")
if not key:
    sys.exit("INTEL_API_KEY is not set")
```

- Retry on `429` and `5xx` with a delay, and give up after a few tries:

```python
import time

for attempt in range(4):
    resp = session.get(url, timeout=(3.05, 10))
    if resp.status_code not in (429, 500, 502, 503, 504):
        break
    wait = int(resp.headers.get("Retry-After", 2 ** attempt))
    time.sleep(wait)
```

- Keep an eye on your own usage so you know when you are close to a daily quota.
- If a key may have leaked, treat it as leaked: revoke, replace and check the service's logs for use you do not recognise.

### Common mistakes
- Committing a `.env` file or a key in a script to a repository.
- Printing the full request, including its headers, in a log message.
- Retrying instantly in a tight loop, which makes the rate limit worse.
- Using one all-powerful key for every script.

### Key terms
- **Secret**: a value that grants access, such as a key, token or password.
- **Secrets manager**: a service that stores secrets and controls who can read them.
- **Rate limit**: the number of requests a service allows in a period of time.
- **Backoff**: waiting longer between each retry.
- **Rotation**: replacing a secret with a new one on a schedule or after a leak.

## Lesson 5: Packaging scripts for SOAR

A script on one analyst's laptop helps one analyst. Packaged properly, it can run on every alert, with logging, in one place.

### Key ideas
- **SOAR** (security orchestration, automation and response, module 44) platforms run **playbooks** that chain steps, and many can run your Python as an **action** or **custom function**. Each platform has its own required layout, so follow its documentation.
- Design the script as a **function with clear inputs and outputs**: for example, take an address and return a dictionary. The platform handles the alert, and your code does one job.
- Return **structured output** (JSON) with a clear success or error field, so later playbook steps can decide what to do next.
- Declare **dependencies** with exact versions in a `requirements.txt` file, so the script runs the same everywhere. Keep them few, and check them like any other supply chain risk (module 54).
- Use the platform's **credential store** for secrets rather than your own file. Use the platform's logging so that actions are recorded where analysts can see them.
- Make the script **safe to run twice**, because platforms retry. A lookup is naturally safe; a ticket-creating step should check whether the ticket already exists.
- Put the code under **version control** (Git), review changes like any other code, and run your tests in a pipeline before deployment. Treat a SOAR script as production code with real access.
- **Start read-only and add a human approval step** before any action that changes something, such as blocking an address or disabling an account.

### In practice
- A script that can run both on the command line and inside a platform:

```python
import json, sys

def run(ip):
    # fetch and enrich here, return a plain dictionary
    return {"ip": ip, "status": "ok", "reputation": 12}

if __name__ == "__main__":
    print(json.dumps(run(sys.argv[1])))
```

- A minimal project layout:

```text
enrich-alert/
  enrich.py
  requirements.txt
  tests/test_enrich.py
  README.md
```

- Write the README for the analyst on call at 03:00: what the script does, what it needs, what its errors mean and who owns it.

### Common mistakes
- Hard-coding values that differ between test and production.
- Unpinned dependencies, so a new library version breaks the playbook overnight.
- Automatic blocking with no approval step and no way back.
- No owner and no documentation, so nobody dares touch the script a year later.

### Key terms
- **SOAR**: a platform that automates security workflows.
- **Playbook**: a defined sequence of automated and manual steps for a type of alert.
- **Action**: one step a playbook can run, such as a lookup.
- **Dependency**: a library your script needs in order to run.
- **Version control**: a system such as Git that records every change to code.

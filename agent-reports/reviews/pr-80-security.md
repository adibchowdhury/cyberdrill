[security] verdict: PASS
commit: 29f0e0862a7bc01a1efb264277ec83d7a505f4be

- Share-image routes render text only from public curriculum data via next/og; no user input, secrets, raw HTML or new dependency.
- Info: the lesson image route is not behind the academy sign-in, but it shows only the lesson and module titles already in the public curriculum.

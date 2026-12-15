[security] verdict: PASS
commit: 3aae8f951bbcb34234ee90bf26f56af45b61f0f8

- The new PowerShell pipeline in lib/sim runs in the browser as a tokenizer and interpreter over simulated state. No eval, Function, innerHTML or network access found.
- Tests added. No secrets, no auth code, no dependencies.

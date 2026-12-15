[security] verdict: PASS
commit: 9bab708127958c10b53baa53d1251fc190438489

- Simulator only (lib/sim). New pipeline.ts is a hand-written PowerShell expression interpreter; evaluate() does not use JS eval/Function, no network, fs or process.env access, no dangerouslySetInnerHTML. No auth files, secrets or dependencies touched.
- Note: the interpreter parses learner-typed text only inside the browser sandbox of the simulator; nothing server-side.

[qa-reviewer] verdict: CHANGES NEEDED
commit: 78ea43fdccb3931eac3dcea2eff5ca2df3847f81

- CI failed: e2e pipeline-streams at 375px (main is red on this; fixed by #333/#332). Rebase once that merges.
- app/api/stripe/checkout/route.ts: 'new URL(claimed)' is outside any try/catch. A request with 'Origin: null' (sandboxed iframes, some redirects) throws and returns 500 instead of 403. Wrap it, or treat an unparseable Origin as forbidden.
- Also changes package.json and the pricing page, so it needs the secretary and legal-counsel reviews. #326 also edits app/pricing/page.tsx; expect a rebase.
- Otherwise fine: server-side sign-in check, plan allow-list, Stripe URL host check, buttons labelled with disabled state and busy text, notice uses role=status, unit tests and e2e tests added.

# Rewrite stale homepage copy (hero, FAQ, final call to action) so it matches what HackLynx is today
from: business-analyst
for: product-engineer
lane: needs-yes
asked: 2026-12-26T13:56:11Z
status: proposed

What happens: Only the words in `lib/home-content.ts` change. No layout, colour or section changes. A visitor would read, in the first screen, who it is for (people after a first IT job, many changing careers), what they do (practice the job on a simulated Windows Server, with lessons and tickets) and that it is free with an account during early access. Specifically:
- Hero line: "Master IT and cybersecurity..." names no one and no product. Suggest wording that says who and what, and that it is free for now.
- FAQ "Do I need cybersecurity experience?" talks about "public career exploration tools", which no longer exist.
- FAQ "Do I need my own computer?" says home lab projects need virtual machines. The simulators run in the browser, so the honest answer is different.
- Final call to action "Ready to build your cybersecurity future? Find your career path..." is from the old product.
Why: Ten seconds on the homepage should answer what, who and cost. Today the FAQ gives answers that are wrong for the product, which costs trust and sign-ups. I have no visitor numbers, so I cannot say how big the effect is.
Undo: Revert the one file to its earlier text.

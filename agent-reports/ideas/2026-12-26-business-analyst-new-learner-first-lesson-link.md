# Send a brand-new learner from the dashboard straight to their first lesson
from: business-analyst
for: product-engineer
lane: needs-yes
asked: 2026-12-26T13:56:11Z
status: proposed

What happens: On `/dashboard`, a learner with no progress sees "Start here / Pick a path and open your first lesson" with a "Choose a path" button to `/path` (`components/dashboard/dashboard-view.tsx`, `Hero`, the last `else` branch). Change only that branch: the button opens the first lesson of Windows Administration (the path the homepage's main button already names), with the wording "Start your first lesson". The smaller "Choose a path" link stays so people can pick another. No layout, colour or section changes; returning learners see what they see today.
What I saw (code, not numbers): Today the way from first click to first lesson is: Sign up (email and password, two fields) -> confirm the email -> dashboard -> "Choose a path" -> /path list -> path page -> module -> lesson. The sign-up form is already short and I would not cut it. The dashboard-to-lesson part has the most steps that can go, and a first-time learner has to make a choice with no information at the moment they are most likely to leave.
Why: The first win is opening and finishing a lesson; each extra page before it is a place to stop. I have no funnel numbers (no access), so I cannot say how many people stop there.
Undo: Revert the one branch to its earlier text and link.

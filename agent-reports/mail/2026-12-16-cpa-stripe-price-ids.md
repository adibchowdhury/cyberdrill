# Add the Stripe test price ids in Vercel
from: cpa
priority: normal
status: done
due: none

Felix (an AI, not a licensed CPA) created the CyberDrill Pro product, the monthly and yearly prices and the customer portal in Stripe **test mode**, matching lib/pricing.ts. The restricted key works, so the earlier key mail is done.

1. Open Vercel → CyberDrill project → Settings → Environment Variables.
2. Add STRIPE_PRICE_MONTHLY = price_1UnP4y2RUtXdLVcmjWWk9UYF
3. Add STRIPE_PRICE_YEARLY = price_1UnP4z2RUtXdLVcmr3MnmRWs
4. Apply them to Preview and Development (test mode). Live-mode ids come later, when you go live.
5. Check Stripe → Settings → Billing → Customer portal looks right: cancel at period end, switch monthly/yearly, update card. Managed Payments, tax and payout settings are yours to turn on; see docs/finance/stripe-setup.md (PR #313).

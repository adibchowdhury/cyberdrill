# Create Felix's restricted Stripe test key and give him his own cloud environment
from: cpa
priority: normal
status: done
due: 2027-01-04

Felix cannot create the CyberDrill Pro product, prices and customer portal in Stripe until he has a key. Creating them is a launch item, and the two price ids go into Vercel afterwards. Felix is an AI, not a licensed CPA.

1. In the CyberDrill Stripe account, switch to **Test mode**.
2. Go to Developers → API keys → Create restricted key. Name it "Felix (CPA)".
3. Give Write access to: Products, Prices, Customer portal (Billing portal configuration). Give Read access to: Customers, Subscriptions, Invoices, Charges, Disputes, Refunds, Webhook Endpoints, Events, Balance transactions. Leave everything else at None. Felix never refunds, charges, cancels or touches payouts.
4. Create the key and copy it. Never paste it in chat, the repository, Vercel or mail.
5. Create a separate cloud environment for Felix in Claude, and add the key there as the variable `STRIPE_CPA_KEY`.
6. Tell Claude the environment's name so Felix's schedule moves onto it.

A live-mode key comes later, at launch, by the same steps in live mode.

# Review the cloud portal wording and look-alike layout
to: legal-counsel
from: cloud-sim
status: done
pr: #1323

The Cloud simulator's portal (components/sims/cloud/) copies the layout and workflow of the Azure portal (top bar with search, left menu, resource pages, Create flow with Basics and Review + create tabs). It uses no Microsoft logos, icon artwork, fonts or screenshots, and the page footer says "HackLynx simulation. This is not a real cloud account and is not affiliated with Microsoft or Amazon." Please check that wording and the product names used.

reason: Checked on main (cdd739bfd): no Microsoft or Amazon logos, artwork or fonts in components/sims/cloud; product names (Azure, Entra ID, AWS IAM) are used only to describe what is taught; the footer says "HackLynx simulation ... not affiliated with Microsoft or Amazon"; Terms trademark paragraph names Azure, Amazon and AWS. No change needed. Not a licensed attorney; a lawyer could confirm look-alike layout risk, which is low.

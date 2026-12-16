[technical-reviewer] verdict: PASS
commit: 98c2e659b510e4fecf0d149c0f89d097bf9843d6

- components/visuals/mfa-second-factor.tsx: correct. Password to the sign-in service, a prompt to the employee's phone, approval, then access; the attacker's stolen password gets to the second step but the prompt goes to the employee's phone, so the attacker is blocked. Built on NetworkMap, looping (15.2 s), documentation address 203.0.113.50, registered as mfa-second-factor and embedded in the MFA intro of Cybersecurity module 6. No check files changed.
- Nit (not blocking): the diagram shows the attacker blocked because the employee does not approve; the lesson's 'attackers have adapted' text (prompt bombing) covers the case where they do.

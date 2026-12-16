[technical-reviewer] verdict: PASS
commit: c6e480921c9d5089e8fe52423794704d1f5e6214

Diagram certificate-chain (Cybersecurity module 5): registered, embedded once in 05-cryptography-basics.md. NetworkMap; browser requests over HTTPS, server sends its certificate chain, browser validates name, dates and signatures against a root already in its local trust store. The Root CA is correctly placed in the Your computer zone (no network trip to the root), and the chain server cert -> intermediate -> root is right. Minor, non-blocking: revocation checking is not shown, which is fine for an intro. Checks files not changed. Re-reviewed on the new head commit.

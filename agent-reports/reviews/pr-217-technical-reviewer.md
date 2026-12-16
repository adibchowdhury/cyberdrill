[technical-reviewer] verdict: PASS
commit: ebd04aa9cfc05342e94d0b9a4fbd538152fc024f

- Diagram built on NetworkMap, registered as address-and-port, embedded in Cloud module 5 lesson 1. Real layout, looping traffic, no step text; port 22 allowed and 3389 blocked by a firewall is technically right. Addresses are private (10.0.0.0/16, 10.0.1.4).
- Nit (not blocking): the VM shows only its private address; reaching it from the internet needs a public IP or NAT, which the lesson text covers.

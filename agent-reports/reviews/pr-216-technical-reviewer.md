[technical-reviewer] verdict: PASS
commit: 94e2ae69c06640a7d397daa90244014f7caa2379

- Cloud module 4 diagram. Availability zones are physically separate locations in one region with independent power, cooling and networking; a zone-redundant load balancer keeps sending traffic to the healthy zone when one zone fails (Microsoft Learn: availability zones, Standard Load Balancer). Correct.
- NetworkMap, two-dimensional layout, looping flows with the failed zone dropped, no step text or controls, registered, embedded once, check files untouched.
